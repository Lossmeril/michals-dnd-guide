// Rolls as the rules read them: what to throw for a skill check, a challenge
// or a dying roll, which dice count, and what the result means. Pure, so the
// dice tray can throw the dice however it likes (3D or plain numbers).

export const DIE_SIZES = [4, 6, 8, 10, 12, 20] as const;
export type DieSize = (typeof DIE_SIZES)[number];

/**
 * sum: every die plus the bonus (damage, anything free-form)
 * skill: 2d6 + bonus, success on 9 or more; double 6 is a critical hit
 * challenge: d20 + bonus against the other side's roll; a natural 20 is critical
 * dying: a d20 with no bonus; 10 or more saves, 20 counts twice, 1 fails twice
 */
export type RollKind = "sum" | "skill" | "challenge" | "dying";
export type Edge = "none" | "advantage" | "disadvantage";

export type RollSetup = {
  kind: RollKind;
  /** Dice thrown besides the kind's own: damage dice, a bonus die */
  dice: Partial<Record<DieSize, number>>;
  bonus: number;
  edge: Edge;
  /** What is rolled, e.g. "Acrobatics" or "Longsword: damage" */
  label?: string;
  /** Where the bonus comes from, e.g. "Juggler 3" */
  source?: string;
};

export const SKILL_TARGET = 9;
export const DYING_TARGET = 10;

export const emptySetup = (): RollSetup => ({ kind: "sum", dice: {}, bonus: 0, edge: "none" });

/** The kind's own dice: 2d6 for a skill check (3 with an edge), d20 otherwise (2 with an edge) */
export const baseDice = (setup: Pick<RollSetup, "kind" | "edge">): { sides: DieSize; qty: number } | null => {
  const extra = setup.edge === "none" ? 0 : 1;
  switch (setup.kind) {
    case "skill":
      return { sides: 6, qty: 2 + extra };
    case "challenge":
      return { sides: 20, qty: 1 + extra };
    case "dying":
      return { sides: 20, qty: 1 };
    default:
      return null;
  }
};

/** Groups to throw, in order: the kind's own dice first, then the rest by size */
export const groupsOf = (setup: RollSetup) => {
  const groups: { sides: DieSize; qty: number; base: boolean }[] = [];
  const base = baseDice(setup);
  if (base) groups.push({ ...base, base: true });
  for (const sides of DIE_SIZES) {
    const qty = setup.dice[sides] ?? 0;
    if (qty > 0) groups.push({ sides, qty, base: false });
  }
  return groups;
};

/** "2d6 + 1d4 + 3" */
export const notationOf = (setup: RollSetup, lang: "en" | "cs" = "en") => {
  const d = lang === "cs" ? "k" : "d";
  const parts = groupsOf(setup).map((g) => `${g.qty}${d}${g.sides}`);
  if (setup.kind !== "dying" && setup.bonus) parts.push(String(Math.abs(setup.bonus)));
  return parts.join(" + ").replace(/\+ (\d+)$/, setup.bonus < 0 ? "− $1" : "+ $1");
};

export type ThrownDie = { sides: number; value: number; base: boolean };
export type Outcome =
  | { kind: "success" | "failure"; critical: boolean }
  | { kind: "dying"; successes: number; failures: number }
  | null;

export type RollResult = {
  dice: (ThrownDie & { kept: boolean })[];
  total: number;
  outcome: Outcome;
};

/** Advantage keeps the best of the kind's own dice, disadvantage the worst; the rest all count */
export const evaluate = (setup: RollSetup, thrown: ThrownDie[]): RollResult => {
  const base = thrown.filter((d) => d.base);
  const keep = setup.kind === "skill" ? 2 : 1;
  const order = [...base.keys()].sort((a, b) =>
    setup.edge === "disadvantage" ? base[a].value - base[b].value : base[b].value - base[a].value,
  );
  const keptBase = new Set(order.slice(0, keep));
  let i = -1;
  const dice = thrown.map((d) => (d.base ? { ...d, kept: keptBase.has(++i) } : { ...d, kept: true }));
  const sum = dice.filter((d) => d.kept).reduce((n, d) => n + d.value, 0);
  const total = setup.kind === "dying" ? sum : sum + setup.bonus;
  const keptValues = dice.filter((d) => d.base && d.kept).map((d) => d.value);

  let outcome: Outcome = null;
  if (setup.kind === "skill")
    outcome = {
      kind: total >= SKILL_TARGET ? "success" : "failure",
      critical: keptValues.length === 2 && keptValues.every((v) => v === 6),
    };
  // A challenge has no target here, the other side's roll decides: only a natural 20 is worth saying
  if (setup.kind === "challenge" && keptValues[0] === 20) outcome = { kind: "success", critical: true };
  if (setup.kind === "dying") {
    const v = keptValues[0];
    outcome = { kind: "dying", successes: v === 20 ? 2 : v >= DYING_TARGET ? 1 : 0, failures: v === 1 ? 2 : v < DYING_TARGET ? 1 : 0 };
  }
  return { dice, total, outcome };
};

/** Plain random dice, for when there's no 3D tray (or the player turned it off) */
export const throwPlain = (setup: RollSetup): ThrownDie[] => {
  const rand = (sides: number) => {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return 1 + (a[0] % sides);
  };
  return groupsOf(setup).flatMap((g) =>
    Array.from({ length: g.qty }, () => ({ sides: g.sides, value: rand(g.sides), base: g.base })),
  );
};

// ----- Presets for the play panel -----

export type Rollable = { name: string; level: number };

export const skillRoll = (name: string, level: number, source?: string): RollSetup => ({
  kind: "skill",
  dice: {},
  bonus: level,
  edge: "none",
  label: name,
  source,
});

export const dyingRollSetup = (label: string): RollSetup => ({ kind: "dying", dice: {}, bonus: 0, edge: "none", label });

/** "1d8" → { 8: 1 }; "2d6" → { 6: 2 } */
export const parseDamage = (damage: string | null | undefined): Partial<Record<DieSize, number>> => {
  const dice: Partial<Record<DieSize, number>> = {};
  for (const m of (damage ?? "").matchAll(/(\d*)[dk](\d+)/g)) {
    const sides = Number(m[2]) as DieSize;
    if (DIE_SIZES.includes(sides)) dice[sides] = (dice[sides] ?? 0) + (Number(m[1]) || 1);
  }
  return dice;
};

/**
 * The class whose level a weapon adds: firearms the Alchemist's, ammunition
 * weapons the Hunter's, finesse and thrown weapons the better of Fighter and
 * Juggler, everything else the Fighter's. (Monsters, fiends and undead take
 * the Ranger's or Witcher's instead: the player changes the bonus by hand.)
 */
export const weaponClasses = (weapon: { category: string | null; properties: string | null }) => {
  const p = weapon.properties ?? "";
  if (weapon.category === "firearm") return ["alchemist"];
  if (/Ammunition/.test(p)) return ["hunter"];
  if (/Finesse|Thrown/.test(p)) return ["fighter", "juggler"];
  return ["fighter"];
};

/** "Versatile (1d10)" → "1d10" */
export const versatileDamage = (properties: string | null | undefined) =>
  properties?.match(/Versatile \((\d*d\d+)\)/)?.[1] ?? null;
