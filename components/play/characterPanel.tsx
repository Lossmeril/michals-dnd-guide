"use client";

// The player's panel in play: who they are, armour and the Danger Level, the
// three pools with their Scars, skills and gear. Everything the player changes
// goes through onChange as a new PlayState.

import { useState } from "react";
import { GiCheckedShield, GiDeathSkull, GiRun, GiWeight } from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { armourTotals } from "@/lib/rules/armour";
import { heldPerkIds, type Build, type Rulebook } from "@/lib/rules/character";
import { RESOURCE_NAMES } from "@/lib/rules/format";
import {
  BISON_SKIN,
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
  type PlayState,
  type Pool,
  type Scar,
} from "@/lib/rules/play";
import type { Tables } from "@/lib/types/database.types";
import ActionDialog, { type PoolAction } from "./actionDialog";
import PoolCard from "./poolCard";
import { Btn, Label, Note, Segmented, Sheet, Stepper, Surface } from "./ui";

type Tab = "pools" | "skills" | "gear";

const Tile: React.FC<{ icon: React.ReactNode; label: string; children: React.ReactNode; hint?: string }> = ({
  icon,
  label,
  children,
  hint,
}) => (
  <div className="flex flex-col items-center gap-0.5 rounded-xl border border-white/10 bg-zinc-950/60 px-2 py-2 text-center" title={hint}>
    <span className="text-zinc-400">{icon}</span>
    <span className="text-xl font-semibold tabular-nums leading-tight">{children}</span>
    <Label className="text-[10px]">{label}</Label>
  </div>
);

const CharacterPanel: React.FC<{
  rb: Rulebook;
  character: Tables<"characters">;
  build: Build;
  inventory: Tables<"character_items">[];
  state: PlayState;
  onChange: (s: PlayState) => void;
}> = ({ rb, character, build, inventory, state, onChange }) => {
  const [tab, setTab] = useState<Tab>("pools");
  const [acting, setActing] = useState<Pool | null>(null);
  const [healing, setHealing] = useState<Scar | null>(null);
  const [resting, setResting] = useState(false);
  const [lastRoll, setLastRoll] = useState<string | null>(null);

  const sizes: Record<Pool, number> = { body: build.body, soul: build.soul, charisma: build.charisma };
  const views = Object.fromEntries(POOLS.map((p) => [p, poolView(state, p, sizes[p])])) as Record<
    Pool,
    ReturnType<typeof poolView>
  >;

  // Armour from carried, unbroken pieces; Bison skin stands in when none is worn
  const carried = inventory
    .filter((r) => r.carried && !r.broken)
    .map((r) => rb.items.find((i) => i.id === r.item_id))
    .filter((i) => i !== undefined);
  const armour = armourTotals(carried);
  const bison = armour.protection === 0 && heldPerkIds(rb, build).has(BISON_SKIN);
  const rating = bison ? 1 : armour.rating;
  const weapons = carried.filter((i) => i.kind === "weapon" || i.kind === "shield");

  const race = rb.races.find((r) => r.id === build.raceId);
  const classes = rb.classes.filter((c) => build.classes[c.id]);

  const apply = (pool: Pool, action: PoolAction) => {
    let next = state;
    if (action.kind !== "scar") next = exhaust(next, pool, sizes[pool], action.amount).state;
    if (action.kind !== "exhaust")
      next = takeScar(next, pool, sizes[pool], action.level, action.note).state;
    onChange(next);
  };

  // Called from a click, never while rendering
  const rollDying = (pool: Pool) => {
    const saves = state.dying[pool];
    if (!saves) return;
    // eslint-disable-next-line react-hooks/purity -- a die roll on click
    const roll = 1 + Math.floor(Math.random() * 20);
    const next = dyingRoll(saves, roll);
    setLastRoll(`${RESOURCE_NAMES[pool]}: rolled ${roll}`);
    onChange({ ...state, dying: { ...state.dying, [pool]: next } });
  };

  // Skills by pool, a skill several classes share keeps the best level
  const skills = new Map<string, { skill: Tables<"skills">; level: number }>();
  for (const s of rb.skills) {
    const level = build.classes[s.class_id];
    if (!level) continue;
    const seen = skills.get(s.name);
    if (!seen || level > seen.level) skills.set(s.name, { skill: s, level });
  }

  return (
    <Surface className="flex w-full flex-col gap-4 p-4 font-sans lg:w-[24rem] lg:shrink-0">
      {/* Who */}
      <header className="flex items-center gap-3">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-zinc-800">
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
        <span className="rounded-lg border border-white/10 bg-zinc-800 px-2 py-1 text-xs tabular-nums" title="Level">
          Lv {character.level}
        </span>
      </header>

      {/* At a glance */}
      <div className="grid grid-cols-3 gap-2">
        <Tile
          icon={<GiCheckedShield />}
          label="Armour"
          hint={bison ? "Bison skin" : `Protection ${armour.protection}`}
        >
          {rating}
        </Tile>
        <Tile icon={<GiWeight />} label="Burden" hint="Body to exhaust before hindered activities">
          {armour.encumbrance ? `${armour.encumbrance}` : "—"}
        </Tile>
        <Tile icon={<GiRun />} label="Speed">
          {race ? `${race.speed} m` : "—"}
        </Tile>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-950/60 px-3 py-2">
        <div className="flex items-center gap-2">
          <GiDeathSkull className="text-zinc-400" />
          <span className="text-sm font-medium">Danger Level</span>
        </div>
        <Stepper
          value={state.dangerLevel}
          onChange={(dangerLevel) => onChange({ ...state, dangerLevel })}
          min={1}
          max={10}
          label="Danger Level"
        />
      </div>

      <Segmented<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: "pools", label: "Pools" },
          { value: "skills", label: "Skills" },
          { value: "gear", label: "Gear" },
        ]}
        className="self-stretch [&>button]:flex-1"
      />

      {tab === "pools" && (
        <>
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
          {lastRoll && <p className="text-center text-xs text-zinc-400">{lastRoll}</p>}

          {state.scars.length > 0 && (
            <div>
              <Label>Scars</Label>
              <ul className="mt-1 divide-y divide-white/5">
                {state.scars.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 py-1.5 text-sm">
                    <span className={RESOURCE_STYLES[s.pool].text}>{RESOURCE_STYLES[s.pool].icon}</span>
                    <span className="tabular-nums text-zinc-400">L{s.level}</span>
                    <span className="flex-1 truncate">{s.note || <em className="text-zinc-500">Unnamed</em>}</span>
                    <Btn size="sm" variant="ghost" onClick={() => setHealing(s)}>
                      Heal
                    </Btn>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <Btn onClick={() => setResting(true)}>Poor rest</Btn>
            <Btn onClick={() => onChange(qualityRest(state))}>Quality rest</Btn>
          </div>
        </>
      )}

      {tab === "skills" && (
        <div className="flex flex-col gap-3">
          {POOLS.map((p) => {
            const list = [...skills.values()]
              .filter((s) => s.skill.resource === p)
              .sort((a, b) => b.level - a.level || a.skill.name.localeCompare(b.skill.name));
            return (
              <div key={p}>
                <Label className={RESOURCE_STYLES[p].text}>{RESOURCE_NAMES[p]}</Label>
                <ul className="mt-1">
                  {list.map(({ skill, level }) => (
                    <li key={skill.id} className="flex justify-between py-1 text-sm">
                      <span>{skill.name}</span>
                      <span className="tabular-nums font-semibold">+{level}</span>
                    </li>
                  ))}
                  {list.length === 0 && <li className="py-1 text-sm text-zinc-500">None</li>}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {tab === "gear" && (
        <div className="flex flex-col gap-2">
          <Label>Weapons</Label>
          {weapons.length === 0 && <p className="text-sm text-zinc-500">None carried.</p>}
          {weapons.map((w) => (
            <div key={w.id} className="rounded-lg border border-white/10 bg-zinc-950/60 px-3 py-2 text-sm">
              <div className="flex justify-between gap-2">
                <span className="font-medium">{w.name}</span>
                <span className="tabular-nums text-zinc-300">{w.damage ?? "Defense"}</span>
              </div>
              {w.properties && <p className="text-xs text-zinc-400">{w.properties}</p>}
            </div>
          ))}
          <Label className="mt-2">Armour</Label>
          <p className="text-sm text-zinc-300">
            Protection {armour.protection} → rating {rating}
            {bison && " (Bison skin)"}; Burden {armour.burden}
            {armour.encumbrance ? ` → ${armour.encumbrance} Body to attempt` : ""}
          </p>
        </div>
      )}

      <ActionDialog
        pool={acting}
        view={acting ? views[acting] : null}
        dangerLevel={state.dangerLevel}
        armourRating={rating}
        onClose={() => setActing(null)}
        onApply={apply}
      />

      <Sheet
        open={!!healing}
        onClose={() => setHealing(null)}
        title={healing ? `Heal a level-${healing.level} Scar` : ""}
        description={healing?.note || undefined}
        footer={
          <>
            <Btn variant="ghost" onClick={() => setHealing(null)}>
              Cancel
            </Btn>
            <Btn
              variant="primary"
              onClick={() => {
                if (healing) onChange(healScar(state, healing.id, sizes));
                setHealing(null);
              }}
            >
              Healed
            </Btn>
          </>
        }
      >
        {healing && (
          <Note>
            Healing costs {healing.level * HEAL_POINTS_PER_LEVEL} points from any pools, healers, substances or Material,
            {" "}{healing.level} successful skill {healing.level === 1 ? "check" : "checks"}, and dealing with the cause.
            Mark it healed once that&apos;s done; it comes off as a whole.
          </Note>
        )}
      </Sheet>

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
  const [amounts, setAmounts] = useState<Record<Pool, number>>({ body: 0, soul: 0, charisma: 0 });
  const used = amounts.body + amounts.soul + amounts.charisma;
  return (
    <Sheet
      open
      onClose={onClose}
      title="Poor rest"
      description={`Restore ${POOR_REST_POINTS} exhausted points, wherever you like. ${POOR_REST_POINTS - used} left.`}
      footer={
        <>
          <Btn variant="ghost" onClick={onClose}>
            Cancel
          </Btn>
          <Btn variant="primary" onClick={() => onRest(amounts)} disabled={used === 0}>
            Rest
          </Btn>
        </>
      }
    >
      {POOLS.map((p) => (
        <div key={p} className="flex items-center justify-between">
          <span className={twMerge("flex items-center gap-2 text-sm font-medium", RESOURCE_STYLES[p].text)}>
            {RESOURCE_STYLES[p].icon} {RESOURCE_NAMES[p]}
            <span className="text-xs text-zinc-500">{views[p].exhausted} exhausted</span>
          </span>
          <Stepper
            value={amounts[p]}
            onChange={(v) => setAmounts({ ...amounts, [p]: v })}
            min={0}
            max={Math.min(views[p].exhausted, amounts[p] + POOR_REST_POINTS - used)}
            label={RESOURCE_NAMES[p]}
          />
        </div>
      ))}
    </Sheet>
  );
};

export default CharacterPanel;
