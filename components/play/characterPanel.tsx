"use client";

// The player's panel in play: who they are, armour and the Danger Level, the
// three pools with their Scars, skills and gear. Everything the player changes
// goes through onChange as a new PlayState.

import { useState } from "react";
import { GiCheckedShield, GiDeathSkull, GiRun, GiWeight } from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { characterArmour, skillsByPool, type Build, type Rulebook } from "@/lib/rules/character";
import { useDict } from "@/lib/i18n/client";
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
import type { Tables } from "@/lib/types/database.types";
import ActionDialog, { type PoolAction } from "./actionDialog";
import { usePlay } from "./playStore";
import Pouch from "./pouch";
import { ItemActions, MiniStepper } from "./itemControls";
import { isConsumable } from "@/lib/rules/purse";
import { itemName } from "@/lib/rules/equipment";
import PoolCard from "./poolCard";
import { RollButton, useDice, type RollOption } from "./dice/diceTray";
import {
  dyingRollSetup,
  parseDamage,
  skillRoll,
  versatileDamage,
  weaponClasses,
  type RollSetup,
} from "@/lib/rules/dice";
import { GiRollingDices } from "react-icons/gi";
import Button from "@/components/ui/button";
import { Overline } from "@/components/ui/typography";
import Alert from "@/components/ui/alert";
import NumberStepper from "@/components/ui/numberStepper";
import Segmented from "@/components/ui/segmented";
import Modal from "@/components/ui/modal";
import Surface from "@/components/ui/surface";

type Tab = "pools" | "skills" | "gear";

const Tile: React.FC<{ icon: React.ReactNode; label: string; children: React.ReactNode; hint?: string }> = ({
  icon,
  label,
  children,
  hint,
}) => (
  <div className="flex flex-col items-center gap-0.5 rounded-xl border border-line bg-zinc-950/60 px-2 py-2 text-center" title={hint}>
    <span className="text-zinc-400">{icon}</span>
    <span className="text-xl font-semibold tabular-nums leading-tight">{children}</span>
    <Overline tone="dark" className="text-[10px]">{label}</Overline>
  </div>
);

/** A column's heading, only when the tabs are columns */
const ColumnHead: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="hidden text-sm font-semibold text-zinc-300 @3xl:block">{children}</h2>
);

const CharacterPanel: React.FC<{
  rb: Rulebook;
  character: Tables<"characters">;
  build: Build;
}> = ({ rb, character, build }) => {
  const play = usePlay();
  const { state, set: onChange, items: inventory } = play;
  const dict = useDict();
  const t = dict.play;
  const name = (p: Pool) => resourceName(p, dict.lang);
  const [tab, setTab] = useState<Tab>("pools");
  const [acting, setActing] = useState<Pool | null>(null);
  const [healing, setHealing] = useState<Scar | null>(null);
  const [resting, setResting] = useState(false);

  const sizes: Record<Pool, number> = { body: build.body, soul: build.soul, charisma: build.charisma };
  const views = Object.fromEntries(POOLS.map((p) => [p, poolView(state, p, sizes[p])])) as Record<
    Pool,
    ReturnType<typeof poolView>
  >;

  // Armour from carried, unbroken pieces; Bison skin stands in when none is worn
  const armour = characterArmour(rb, build, inventory);
  const { rating, bison } = armour;
  const weapons = armour.arms;

  const race = rb.races.find((r) => r.id === build.raceId);
  const classes = rb.classes.filter((c) => build.classes[c.id]);

  const apply = (pool: Pool, action: PoolAction) => {
    let next = state;
    if (action.kind !== "scar") next = exhaust(next, pool, sizes[pool], action.amount).state;
    if (action.kind !== "exhaust")
      next = takeScar(next, pool, sizes[pool], action.level, action.note).state;
    onChange(next);
  };

  const dice = useDice();
  const td = dict.dice;
  const className = (id: string) => rb.classes.find((c) => c.id === id)?.name ?? id;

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
    if (twoHanded) options.push(at(`${td.damage} (${td.twoHanded})`, { kind: "sum", dice: parseDamage(twoHanded), bonus: level }));
    dice.open(options[0].setup, { options });
  };

  // A tab's content: shown when it's the open tab, always when the panel is wide enough for columns
  const column = (which: Tab, gap: string) =>
    twMerge(
      "flex-col",
      gap,
      tab === which ? "flex" : "hidden",
      // As columns, each is a card of its own
      "@3xl:flex @3xl:rounded-2xl @3xl:border @3xl:border-line @3xl:bg-zinc-950/40 @3xl:p-4",
    );

  const skills = skillsByPool(rb, build);
  const nameOf = (r: Tables<"character_items">) => r.name ?? itemName(rb.items, r.item_id ?? "");
  const supplies = inventory.filter(
    (r) => r.carried && isConsumable(r.item_id, rb.items.find((i) => i.id === r.item_id)?.category),
  );

  return (
    // A container: when the panel is wide (a tablet, with the journal in its own view), the tabs become columns
    <Surface className="@container flex h-full min-h-0 w-full flex-col gap-4 overflow-y-auto overscroll-contain p-4 font-sans">
      {/* Who */}
      <header className="flex items-center gap-3">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-line bg-zinc-800">
          {character.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={character.image_url} alt="" className="h-full w-full object-cover object-top" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-semibold">{character.name}</h1>
          <p className="truncate text-xs text-zinc-400">
            {[race?.name, ...classes.map((c) => `${c.name} ${build.classes[c.id]}`)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Button size="icon" variant="dark" onClick={() => dice.open()} aria-label={td.open} title={td.open}>
          <GiRollingDices className="h-5 w-5" />
        </Button>
        <span className="rounded-lg border border-line bg-zinc-800 px-2 py-1 text-xs tabular-nums" title={t.levelTitle}>
          {t.level} {character.level}
        </span>
      </header>

      {/* At a glance */}
      <div className="grid grid-cols-3 gap-2">
        <Tile
          icon={<GiCheckedShield />}
          label={t.armour}
          hint={bison ? t.bisonSkin : t.protection(armour.protection)}
        >
          {rating}
        </Tile>
        <Tile icon={<GiWeight />} label={t.burden} hint={t.burdenHint}>
          {armour.encumbrance ? `${armour.encumbrance}` : "—"}
        </Tile>
        <Tile icon={<GiRun />} label={t.speed}>
          {race ? `${race.speed} m` : "—"}
        </Tile>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-line bg-zinc-950/60 px-3 py-2">
        <div className="flex items-center gap-2">
          <GiDeathSkull className="text-zinc-400" />
          <span className="text-sm font-medium">{t.dangerLevel}</span>
        </div>
        <NumberStepper tone="dark"
          value={state.dangerLevel}
          onChange={(dangerLevel) => onChange({ ...state, dangerLevel })}
          min={1}
          max={10}
          label={t.dangerLevel}
        />
      </div>

      <div className="rounded-xl border border-line bg-zinc-950/60 px-3 py-2">
        <Overline tone="dark" className="mb-1.5 block">{t.pouch}</Overline>
        <Pouch />
      </div>

      <Segmented<Tab> tone="dark"
        value={tab}
        onChange={setTab}
        options={[
          { value: "pools", label: t.tabs.pools },
          { value: "skills", label: t.tabs.skills },
          { value: "gear", label: t.tabs.gear },
        ]}
        className="self-stretch @3xl:hidden [&>button]:flex-1"
      />

      {/* One tab at a time; when the panel is wide, Resources and Skills side by side and Equipment across the full width below */}
      <div className="flex flex-col gap-4 @3xl:grid @3xl:grid-cols-2 @3xl:gap-6">
      <div className={column("pools", "gap-4")}>
          <ColumnHead>{t.tabs.pools}</ColumnHead>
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
              <Overline tone="dark">{t.scars}</Overline>
              <ul className="mt-1 divide-y divide-line">
                {state.scars.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 py-1.5 text-sm">
                    <span className={RESOURCE_STYLES[s.pool].text}>{RESOURCE_STYLES[s.pool].icon}</span>
                    <span className="tabular-nums text-zinc-400">L{s.level}</span>
                    <span className="flex-1 truncate">{s.note || <em className="text-zinc-500">{t.unnamed}</em>}</span>
                    <Button size="sm" variant="dark-ghost" onClick={() => setHealing(s)}>
                      {t.heal}
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Button variant="dark" onClick={() => setResting(true)}>{t.poorRest}</Button>
            <Button variant="dark" onClick={() => onChange(qualityRest(state))}>{t.qualityRest}</Button>
          </div>
      </div>

        <div className={column("skills", "gap-3")}>
          <ColumnHead>{t.tabs.skills}</ColumnHead>
          {POOLS.map((p) => {
            const list = skills[p];
            return (
              <div key={p}>
                <Overline tone="dark" className={RESOURCE_STYLES[p].text}>{name(p)}</Overline>
                <ul className="mt-1">
                  {list.map(({ skill, level }) => (
                    <li key={skill.id} className="flex items-center gap-2 py-0.5 text-sm">
                      <span className="flex-1">{skill.name}</span>
                      <span className="tabular-nums font-semibold">+{level}</span>
                      <RollButton
                        label={td.rollThis(skill.name)}
                        onClick={() =>
                          dice.open(skillRoll(skill.name, level, `${className(skill.class_id)} ${level}`))
                        }
                      />
                    </li>
                  ))}
                  {list.length === 0 && <li className="py-1 text-sm text-zinc-500">{t.none}</li>}
                </ul>
              </div>
            );
          })}
        </div>

        <div className={twMerge(column("gear", "gap-2"), "@3xl:col-span-2")}>
          <ColumnHead>{t.tabs.gear}</ColumnHead>
          {supplies.length > 0 && (
            <>
              <Overline tone="dark">{t.supplies}</Overline>
              <ul className="divide-y divide-line rounded-lg border border-line bg-zinc-950/60 px-3">
                {supplies.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 py-1.5 text-sm">
                    <span className="flex-1 truncate">{nameOf(r)}</span>
                    <MiniStepper value={r.quantity} label={nameOf(r)} onChange={(d) => play.adjust(r.id, d)} />
                  </li>
                ))}
              </ul>
            </>
          )}
          <Overline tone="dark">{t.weapons}</Overline>
          {weapons.length === 0 && <p className="text-sm text-zinc-500">{t.noWeapons}</p>}
          {weapons.map((w) => (
            <div key={w.id} className="rounded-lg border border-line bg-zinc-950/60 px-3 py-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="flex-1 font-medium">{w.name}</span>
                <span className="tabular-nums text-zinc-300">{w.damage ?? dict.manoeuvres.defense}</span>
                {w.damage && <RollButton label={td.rollThis(w.name)} onClick={() => rollWeapon(w)} />}
              </div>
              {w.properties && <p className="text-xs text-zinc-400">{propertiesText(w.properties, dict.lang)}</p>}
            </div>
          ))}
          <Overline tone="dark" className="mt-2">{t.armour}</Overline>
          <p className="text-sm text-zinc-300">
            {t.armourLine(armour.protection, rating, bison, armour.burden, armour.encumbrance)}
          </p>
          <Overline tone="dark" className="mt-2">{t.allItems}</Overline>
          <ul className="divide-y divide-line">
            {inventory.map((r) => (
              <li
                key={r.id}
                className={twMerge(
                  "flex items-center gap-2 py-1.5 text-sm",
                  (r.broken || !r.carried || r.quantity === 0) && "text-zinc-500",
                )}
              >
                <span className={twMerge("min-w-0 flex-1 truncate", r.broken && "line-through")}>{nameOf(r)}</span>
                <ItemActions row={r} name={nameOf(r)} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      <ActionDialog
        pool={acting}
        view={acting ? views[acting] : null}
        dangerLevel={state.dangerLevel}
        armourRating={rating}
        onClose={() => setActing(null)}
        onApply={apply}
      />

      <Modal size="sm" tone="dark" bodyClassName="flex flex-col gap-4"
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
        {healing && (
          <Alert tone="dark">
            {t.healNote(healing.level * HEAL_POINTS_PER_LEVEL, healing.level)}
          </Alert>
        )}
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
    </Surface>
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
    <Modal size="sm" tone="dark" bodyClassName="flex flex-col gap-4"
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
          <NumberStepper tone="dark"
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

export default CharacterPanel;
