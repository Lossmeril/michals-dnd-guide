"use client";

// The character's applets on the table, each one job: Vitals (pools, Scars,
// the Danger Level, armour), Skills (with their rolls), Gear (the purse,
// weapons and items) and Perks. The journal tab shows the same four in a
// panel beside the book. SeatSession loads the character once and shares it
// with them, the journal and the options.

import { createContext, useContext, useState } from "react";
import { GiCheckedShield, GiDeathSkull, GiRun, GiWeight } from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import { useCharacterSheet } from "@/app/(app)/characters/[id]/useCharacterSheet";
import { RESOURCE_STYLES } from "@/components/game/resources";
import Alert from "@/components/ui/alert";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import NumberStepper from "@/components/ui/numberStepper";
import type { Seat } from "@/lib/endpoints/play";
import { useDict } from "@/lib/i18n/client";
import { characterArmour, skillsByPool, type Build, type Rulebook } from "@/lib/rules/character";
import {
  dyingRollSetup,
  parseDamage,
  skillRoll,
  versatileDamage,
  weaponClasses,
  type RollSetup,
} from "@/lib/rules/dice";
import { itemName } from "@/lib/rules/equipment";
import { propertiesText, resourceName } from "@/lib/rules/format";
import {
  dyingRoll,
  exhaust,
  healScar,
  HEAL_POINTS_PER_LEVEL,
  POOLS,
  POOR_REST_POINTS,
  poolView,
  qualityRest,
  restore,
  takeScar,
  type Pool,
  type Scar,
} from "@/lib/rules/play";
import { isConsumable } from "@/lib/rules/purse";
import type { Tables } from "@/lib/types/database.types";
import ActionDialog, { type PoolAction } from "../actionDialog";
import { GiRollingDices } from "react-icons/gi";
import { PlayDiceProvider, RollButton, useDice, type RollOption } from "../dice/diceTray";
import { ItemActions, MiniStepper } from "../itemControls";
import OptionsDialog from "../optionsDialog";
import { PlaySession, usePlay } from "../playStore";
import { AddItemButton } from "../addItemDialog";
import PoolCard from "../poolCard";
import Pouch from "../pouch";
import Journal from "../journal";
import { spreadFits } from "../bookSize";
import { PerksList } from "./perksList";
import { useBoxSize } from "@/lib/hooks/useBoxSize";
import AssetCard from "../assetCard";
import { useCampaignRetinue } from "./textApplets";

type Sheet = { rb: Rulebook; character: Tables<"characters">; build: Build };
const SheetContext = createContext<Sheet | null>(null);

/** The character open at the table, or null while it loads (or when there's none) */
export const useSheet = () => useContext(SheetContext);

/**
 * Loads the seat's character and shares its play with everything inside: the
 * journal, the character's applets, the options. Until it's loaded, the rest
 * of the table works already; only the character's parts wait.
 */
export const SeatSession: React.FC<{
  seat: Seat | null;
  optionsOpen: boolean;
  onOptionsClose: () => void;
  children: React.ReactNode;
}> = ({ seat, ...rest }) =>
  seat ? <LoadedSeat key={`${seat.campaignId}:${seat.characterId}`} seat={seat} {...rest} /> : <>{rest.children}</>;

const LoadedSeat: React.FC<{ seat: Seat; optionsOpen: boolean; onOptionsClose: () => void; children: React.ReactNode }> = ({
  seat,
  optionsOpen,
  onOptionsClose,
  children,
}) => {
  const { sheet } = useCharacterSheet(seat.characterId);
  if (!sheet) return <SheetContext.Provider value={null}>{children}</SheetContext.Provider>;
  const { rb, character, build, inventory } = sheet;
  return (
    <PlaySession seat={seat} rb={rb} build={build} character={character} inventory={inventory}>
      <SheetContext.Provider value={{ rb, character, build }}>
        <PlayDiceProvider>
          {children}
          <OptionsDialog isOpen={optionsOpen} onClose={onOptionsClose} />
        </PlayDiceProvider>
      </SheetContext.Provider>
    </PlaySession>
  );
};

/** Shows its children once the character has loaded */
export const SheetGate: React.FC<{ children: (sheet: Sheet) => React.ReactNode }> = ({ children }) => {
  const sheet = useSheet();
  const t = useDict().play;
  return sheet ? <>{children(sheet)}</> : <p className="text-zinc-500">{t.loading}</p>;
};

const Label: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <h3 className={twMerge("mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500", className)}>{children}</h3>
);

const Stat: React.FC<{ icon: React.ReactNode; label: string; value: React.ReactNode; hint?: string }> = ({
  icon,
  label,
  value,
  hint,
}) => (
  <div
    className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-line bg-zinc-950/50 px-2 py-2 text-center"
    title={hint ?? label}
  >
    <span className="text-base text-zinc-400" aria-hidden>
      {icon}
    </span>
    <span className="text-lg font-semibold leading-tight tabular-nums text-zinc-100">{value}</span>
    <span className="max-w-full truncate text-[10px] uppercase tracking-wider text-zinc-500">{label}</span>
  </div>
);

// Vitals
// -----------------------------------------------------------------------------

const Vitals: React.FC<Sheet> = ({ rb, build }) => {
  const play = usePlay();
  const { state, set: onChange, items } = play;
  const dict = useDict();
  const t = dict.play;
  const dice = useDice();
  const [acting, setActing] = useState<Pool | null>(null);
  const [healing, setHealing] = useState<Scar | null>(null);
  const [resting, setResting] = useState(false);

  const sizes: Record<Pool, number> = { body: build.body, soul: build.soul, charisma: build.charisma };
  const views = Object.fromEntries(POOLS.map((p) => [p, poolView(state, p, sizes[p])])) as Record<
    Pool,
    ReturnType<typeof poolView>
  >;
  const armour = characterArmour(rb, build, items);
  const race = rb.races.find((r) => r.id === build.raceId);

  const apply = (pool: Pool, action: PoolAction) => {
    let next = state;
    if (action.kind !== "scar") next = exhaust(next, pool, sizes[pool], action.amount).state;
    if (action.kind !== "exhaust") next = takeScar(next, pool, sizes[pool], action.level, action.note).state;
    onChange(next);
  };

  // The dying roll goes through the dice tray; its result is written to the track
  const rollDying = (pool: Pool) => {
    if (!state.dying[pool]) return;
    dice.open(dyingRollSetup(t.dyingNames[pool]), {
      onResult: (r) => {
        const die = r.dice.find((d) => d.base);
        if (!die) return;
        play.update((s) => {
          const saves = s.dying[pool];
          return saves ? { ...s, dying: { ...s.dying, [pool]: dyingRoll(saves, die.value) } } : s;
        });
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        <Stat
          icon={<GiCheckedShield />}
          label={t.armour}
          value={armour.rating}
          hint={armour.bison ? t.bisonSkin : t.protection(armour.protection)}
        />
        <Stat icon={<GiWeight />} label={t.burden} value={armour.encumbrance || "—"} hint={t.burdenHint} />
        <Stat icon={<GiRun />} label={t.speed} value={race ? `${race.speed}` : "—"} />
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-line bg-zinc-950/50 px-3 py-2">
        <GiDeathSkull className="text-zinc-500" aria-hidden />
        <span className="text-xs font-semibold">{t.dangerLevel}</span>
        <MiniStepper
          className="ml-auto"
          value={state.dangerLevel}
          canDecrease={state.dangerLevel > 1}
          onChange={(d) => onChange({ ...state, dangerLevel: Math.min(10, Math.max(1, state.dangerLevel + d)) })}
          label={t.dangerLevel}
        />
      </div>

      {POOLS.map((p) => (
        <PoolCard
          key={p}
          pool={p}
          view={views[p]}
          scars={state.scars.filter((s) => s.pool === p)}
          dying={state.dying[p]}
          onAct={() => setActing(p)}
          onScarClick={setHealing}
          onRestore={() => onChange(restore(state, p, 1))}
          onDyingRoll={() => rollDying(p)}
        />
      ))}

      {state.scars.length > 0 && (
        <div>
          <Label>{t.scars}</Label>
          <ul className="divide-y divide-line">
            {state.scars.map((s) => (
              <li key={s.id} className="flex items-center gap-1.5 py-1">
                <span className={RESOURCE_STYLES[s.pool].text}>{RESOURCE_STYLES[s.pool].icon}</span>
                <span className="tabular-nums text-zinc-500">L{s.level}</span>
                <span className="flex-1 truncate">{s.note || <em className="text-zinc-500">{t.unnamed}</em>}</span>
                <button
                  type="button"
                  onClick={() => setHealing(s)}
                  className="h-6 rounded bg-transparent px-2 text-[11px] text-zinc-300 hover:bg-zinc-800"
                >
                  {t.heal}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => setResting(true)} className="h-9 rounded-xl bg-zinc-800 text-xs font-semibold text-zinc-100 hover:bg-zinc-700">
          {t.poorRest}
        </button>
        <button type="button" onClick={() => onChange(qualityRest(state))} className="h-9 rounded-xl bg-zinc-800 text-xs font-semibold text-zinc-100 hover:bg-zinc-700">
          {t.qualityRest}
        </button>
      </div>

      <ActionDialog
        pool={acting}
        view={acting ? views[acting] : null}
        dangerLevel={state.dangerLevel}
        armourRating={armour.rating}
        onClose={() => setActing(null)}
        onApply={apply}
      />

      <Modal
        size="sm"
        tone="dark"
        bodyClassName="flex flex-col gap-4"
        isOpen={!!healing}
        onClose={() => setHealing(null)}
        title={healing ? t.healTitle(healing.level) : ""}
        description={healing?.note || undefined}
        footer={
          <>
            <Button variant="dark-ghost" onClick={() => setHealing(null)}>
              {t.cancel}
            </Button>
            <Button
              variant="light"
              onClick={() => {
                if (healing) onChange(healScar(state, healing.id, sizes));
                setHealing(null);
              }}
            >
              {t.healed}
            </Button>
          </>
        }
      >
        {healing && <Alert tone="dark">{t.healNote(healing.level * HEAL_POINTS_PER_LEVEL, healing.level)}</Alert>}
      </Modal>

      {resting && (
        <PoorRest
          views={views}
          onClose={() => setResting(false)}
          onRest={(amounts) => {
            onChange(POOLS.reduce((s, p) => restore(s, p, amounts[p]), state));
            setResting(false);
          }}
        />
      )}
    </div>
  );
};

/** A poor rest: 3 exhausted points back, wherever the player likes */
const PoorRest: React.FC<{
  views: Record<Pool, ReturnType<typeof poolView>>;
  onClose: () => void;
  onRest: (amounts: Record<Pool, number>) => void;
}> = ({ views, onClose, onRest }) => {
  const dict = useDict();
  const t = dict.play;
  const [amounts, setAmounts] = useState<Record<Pool, number>>({ body: 0, soul: 0, charisma: 0 });
  const used = amounts.body + amounts.soul + amounts.charisma;
  return (
    <Modal
      size="sm"
      tone="dark"
      bodyClassName="flex flex-col gap-4"
      isOpen
      onClose={onClose}
      title={t.poorRest}
      description={t.poorRestHint(POOR_REST_POINTS, POOR_REST_POINTS - used)}
      footer={
        <>
          <Button variant="dark-ghost" onClick={onClose}>
            {t.cancel}
          </Button>
          <Button variant="light" onClick={() => onRest(amounts)} disabled={used === 0}>
            {t.rest}
          </Button>
        </>
      }
    >
      {POOLS.map((p) => (
        <div key={p} className="flex items-center justify-between">
          <span className={twMerge("flex items-center gap-2 text-sm font-medium", RESOURCE_STYLES[p].text)}>
            {RESOURCE_STYLES[p].icon} {resourceName(p, dict.lang)}
            <span className="text-xs text-zinc-500">{t.exhaustedCount(views[p].exhausted)}</span>
          </span>
          <NumberStepper
            tone="dark"
            value={amounts[p]}
            onChange={(v) => setAmounts({ ...amounts, [p]: v })}
            min={0}
            max={Math.min(views[p].exhausted, amounts[p] + POOR_REST_POINTS - used)}
            label={resourceName(p, dict.lang)}
          />
        </div>
      ))}
    </Modal>
  );
};

// Skills
// -----------------------------------------------------------------------------

const Skills: React.FC<Sheet> = ({ rb, build }) => {
  const dict = useDict();
  const t = dict.play;
  const dice = useDice();
  const skills = skillsByPool(rb, build);
  const classes = rb.classes.filter((c) => build.classes[c.id]);
  const className = (id: string) => rb.classes.find((c) => c.id === id)?.name ?? id;
  return (
    <div className="flex flex-col gap-2.5">
      {POOLS.map((p) => (
        <div key={p}>
          <Label className={RESOURCE_STYLES[p].text}>{resourceName(p, dict.lang)}</Label>
          <ul>
            {skills[p].map(({ skill, level }) => (
              <li key={skill.id} className="flex items-center gap-1.5 py-px">
                <span className="flex-1 truncate">{skill.name}</span>
                <span className="tabular-nums font-semibold text-zinc-300">+{level}</span>
                <RollButton
                  className="h-5 w-5 rounded [&>svg]:h-3 [&>svg]:w-3"
                  label={dict.dice.rollThis(skill.name)}
                  onClick={() => dice.open(skillRoll(skill.name, level, `${className(skill.class_id)} ${level}`))}
                />
              </li>
            ))}
            {skills[p].length === 0 && <li className="text-zinc-500">{t.none}</li>}
          </ul>
        </div>
      ))}
      {classes.length > 0 && (
        <div>
          <Label>{t.journal.classes}</Label>
          <div className="flex flex-col gap-1.5">
            {classes.map((c) => {
              const level = build.classes[c.id];
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => dice.open(skillRoll(c.name, level, `${c.name} ${level}`))}
                  title={t.journal.classRollHint}
                  className="flex h-8 items-center justify-start gap-2 rounded-lg border border-line bg-transparent px-2.5 text-left text-xs font-semibold text-zinc-200 hover:border-dnd-red hover:bg-zinc-800 hover:text-dnd-red"
                >
                  <GiRollingDices className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="flex-1 truncate">{t.journal.classRoll(c.name, level)}</span>
                  <span className="tabular-nums text-zinc-400">+{level}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

// Gear
// -----------------------------------------------------------------------------

const Gear: React.FC<Sheet> = ({ rb, build, character }) => {
  const play = usePlay();
  const inventory = play.items;
  const dict = useDict();
  const t = dict.play;
  const td = dict.dice;
  const dice = useDice();
  const armour = characterArmour(rb, build, inventory);
  const className = (id: string) => rb.classes.find((c) => c.id === id)?.name ?? id;
  const nameOf = (r: Tables<"character_items">) => r.name ?? itemName(rb.items, r.item_id ?? "");
  const supplies = inventory.filter(
    (r) => r.carried && isConsumable(r.item_id, rb.items.find((i) => i.id === r.item_id)?.category),
  );

  // A weapon: attack (challenge or undefended), damage, and two-handed damage when versatile
  const rollWeapon = (w: Tables<"items">) => {
    const [classId, level] = weaponClasses(w)
      .map((id) => [id, build.classes[id] ?? 0] as const)
      .sort((a, b) => b[1] - a[1])[0];
    const source = level ? `${className(classId)} ${level}` : undefined;
    const at = (label: string, s: Omit<RollSetup, "label" | "source" | "edge">): RollOption => ({
      label: `${w.name}: ${label}`,
      setup: { ...s, edge: "none", label: `${w.name}: ${label}`, source },
    });
    const options = [
      at(td.attack, { kind: "challenge", dice: {}, bonus: level }),
      at(td.undefended, { kind: "skill", dice: {}, bonus: level }),
      at(td.damage, { kind: "sum", dice: parseDamage(w.damage), bonus: level }),
    ];
    const twoHanded = versatileDamage(w.properties);
    if (twoHanded)
      options.push(at(`${td.damage} (${td.twoHanded})`, { kind: "sum", dice: parseDamage(twoHanded), bonus: level }));
    dice.open(options[0].setup, { options });
  };

  // A weapon's notes, e.g. its name, stand by its numbers too
  const notesOf = (id: string) => inventory.flatMap((r) => (r.item_id === id && r.carried && !r.broken && r.note ? [r.note] : []));
  return (
    <div className="flex flex-col gap-2.5">
      <div>
        <Label>{t.pouch}</Label>
        <Pouch className="[&_li]:text-xs [&_span.text-sm]:text-xs" />
      </div>

      {supplies.length > 0 && (
        <div>
          <Label>{t.supplies}</Label>
          <ul className="divide-y divide-line">
            {supplies.map((r) => (
              <li key={r.id} className="flex items-center gap-1.5 py-1">
                <span className="flex-1 truncate">{nameOf(r)}</span>
                <MiniStepper value={r.quantity} label={nameOf(r)} onChange={(d) => play.adjust(r.id, d)} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between gap-2">
          <Label>{t.weapons}</Label>
          <AddItemButton rb={rb} characterName={character.name} />
        </div>
        {armour.arms.length === 0 && <p className="text-zinc-500">{t.noWeapons}</p>}
        <ul className="divide-y divide-line">
          {armour.arms.map((w) => (
            <li key={w.id} className="py-1">
              <div className="flex items-center gap-1.5">
                <span className="flex-1 truncate font-semibold">{w.name}</span>
                <span className="tabular-nums text-zinc-300">{w.damage ?? dict.manoeuvres.defense}</span>
                {w.damage && (
                  <RollButton
                    className="h-5 w-5 rounded [&>svg]:h-3 [&>svg]:w-3"
                    label={td.rollThis(w.name)}
                    onClick={() => rollWeapon(w)}
                  />
                )}
              </div>
              {notesOf(w.id).map((n, i) => (
                <p key={i} className="text-[11px] text-zinc-400 italic">
                  {n}
                </p>
              ))}
              {w.properties && <p className="text-[11px] text-zinc-500">{propertiesText(w.properties, dict.lang)}</p>}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <Label>{t.armour}</Label>
        <p className="text-zinc-300">
          {t.armourLine(armour.protection, armour.rating, armour.bison, armour.burden, armour.encumbrance)}
        </p>
      </div>

      <div>
        <Label>{t.allItems}</Label>
        <ul className="divide-y divide-line">
          {inventory.map((r) => (
            <li
              key={r.id}
              className={twMerge(
                "flex items-center gap-1.5 py-1",
                (r.broken || !r.carried || r.quantity === 0) && "text-zinc-500",
              )}
            >
              <span className="min-w-0 flex-1" title={r.note ?? undefined}>
                <span className={twMerge("block truncate", r.broken && "line-through")}>{nameOf(r)}</span>
                {r.note && <span className="block truncate text-[11px] text-zinc-400 italic">{r.note}</span>}
              </span>
              <ItemActions row={r} name={nameOf(r)} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export const VitalsApplet = () => <SheetGate>{(s) => <Vitals {...s} />}</SheetGate>;
export const PerksApplet = () => <SheetGate>{(s) => <PerksList rb={s.rb} build={s.build} />}</SheetGate>;
export const SkillsApplet = () => <SheetGate>{(s) => <Skills {...s} />}</SheetGate>;
export const GearApplet = () => <SheetGate>{(s) => <Gear {...s} />}</SheetGate>;

// The journal tab: the book, with the character's panel beside it
// -----------------------------------------------------------------------------

type PanelTab = "vitals" | "skills" | "gear" | "perks" | "asset";

/** The panel beside the book: who, then vitals, skills, gear or perks, one at a time */
const SidePanel: React.FC<Sheet> = (sheet) => {
  const { rb, character, build } = sheet;
  const dict = useDict();
  const t = dict.play;
  const dice = useDice();
  const [tab, setTab] = useState<PanelTab>("vitals");
  const race = rb.races.find((r) => r.id === build.raceId);
  const classes = rb.classes.filter((c) => build.classes[c.id]);
  const retinue = useCampaignRetinue().filter((a) => a.character_id === character.id);
  const tabs: PanelTab[] = ["vitals", "skills", "gear", "perks", ...(retinue.length ? (["asset"] as const) : [])];
  const shown = tab === "asset" && !retinue.length ? "vitals" : tab;
  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface font-sans text-xs text-zinc-200">
      <header className="flex shrink-0 items-center gap-2.5 border-b border-line p-3">
        <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-line bg-zinc-800">
          {character.image_url && (
            // eslint-disable-next-line @next/next/no-img-element -- small portrait from storage
            <img src={character.image_url} alt="" className="h-full w-full object-cover object-top" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-zinc-100">{character.name}</span>
          <span className="block truncate text-[11px] text-zinc-400">
            {[`${t.level} ${character.level}`, race?.name, ...classes.map((c) => `${c.name} ${build.classes[c.id]}`)]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <RollButton label={dict.dice.open} onClick={() => dice.open()} />
      </header>
      <div role="tablist" className="flex shrink-0 gap-0.5 border-b border-line px-2 py-1">
        {tabs.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={shown === id}
            onClick={() => setTab(id)}
            className={twMerge(
              "h-6 flex-1 rounded bg-transparent px-1.5 text-[11px] font-semibold text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100",
              shown === id && "bg-zinc-800 text-zinc-100",
            )}
          >
            {t.table.applets[id]}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
        {shown === "vitals" && <Vitals {...sheet} />}
        {shown === "skills" && <Skills {...sheet} />}
        {shown === "gear" && <Gear {...sheet} />}
        {shown === "perks" && <PerksList rb={rb} build={build} />}
        {shown === "asset" && (
          <div className="flex flex-col gap-2">
            {retinue.map((a) => (
              <AssetCard key={a.id} asset={a} editable={a.canPlay} characterName={character.name} collapsible />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/** The panel's width beside the book, and the gap between them */
const PANEL_W = 320;
const GAP = 16;

/**
 * The journal tab: the panel beside the book when the book's two pages still
 * fit beside it at a readable size; otherwise a switch shows one or the
 * other. Measured, not guessed from the screen.
 */
const JournalWithPanel: React.FC<Sheet> = (sheet) => {
  const t = useDict().play;
  const [area, box] = useBoxSize(true);
  const narrow = !!box && !spreadFits(box.w - PANEL_W - GAP, box.h);
  const [view, setView] = useState<"character" | "journal">("journal");
  const shows = (which: typeof view) => !narrow || view === which;
  return (
    <div ref={area} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      {narrow && (
        <div className="flex shrink-0 self-start rounded-lg border border-line bg-surface p-0.5">
          {(["character", "journal"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={twMerge(
                "h-7 rounded-md bg-transparent px-3 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100",
                view === v && "bg-zinc-100 text-zinc-900 hover:bg-white hover:text-zinc-900",
              )}
            >
              {t.views[v]}
            </button>
          ))}
        </div>
      )}
      <div className="flex min-h-0 flex-1 gap-4">
        <div className={twMerge("min-h-0 shrink-0", narrow ? "w-full" : "w-80", !shows("character") && "hidden")}>
          <SidePanel {...sheet} />
        </div>
        <div className={twMerge("flex min-h-0 min-w-0 flex-1", !shows("journal") && "hidden")}>
          <Journal rb={sheet.rb} build={sheet.build} character={sheet.character} />
        </div>
      </div>
    </div>
  );
};

export const JournalTab = () => <SheetGate>{(s) => <JournalWithPanel {...s} />}</SheetGate>;
