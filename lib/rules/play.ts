// A character's state in play: what's exhausted and scarred in each pool, the
// Danger Level, and dying. Pure functions only, shared by the play view and
// later the DM's tools.
//
// A pool is a row of boxes. A Scar crosses out boxes as one unit and heals as
// one unit. It crosses exhausted boxes first, so the points still left stay
// available. A Scar bigger than the boxes not yet scarred overflows the pool:
// the whole pool is blocked and the character is dying.

export type Pool = "body" | "soul" | "charisma";
export const POOLS: Pool[] = ["body", "soul", "charisma"];

export type Scar = {
  id: string;
  pool: Pool;
  level: number;
  /** What happened: a slashed arm, banished from town */
  note: string;
};

export type DyingSaves = { successes: number; failures: number };

export type PlayState = {
  /** Exhausted boxes in each pool, among those not scarred */
  exhausted: Record<Pool, number>;
  scars: Scar[];
  dangerLevel: number;
  /** Per pool, while it's overflowing */
  dying: Partial<Record<Pool, DyingSaves>>;
};

export const emptyPlayState = (): PlayState => ({
  exhausted: { body: 0, soul: 0, charisma: 0 },
  scars: [],
  dangerLevel: 3,
  dying: {},
});

export const DEFAULT_DANGER = 3;

/** Boxes crossed out by Scars, never more than the pool */
export const scarredIn = (state: PlayState, pool: Pool, size: number) =>
  Math.min(
    size,
    state.scars.filter((s) => s.pool === pool).reduce((sum, s) => sum + s.level, 0),
  );

/** What a pool looks like now */
export const poolView = (state: PlayState, pool: Pool, size: number) => {
  const scarred = scarredIn(state, pool, size);
  const exhausted = Math.min(state.exhausted[pool], size - scarred);
  return {
    size,
    scarred,
    exhausted,
    /** Points that can still be spent */
    fresh: size - scarred - exhausted,
    /** Boxes a new Scar can still go into */
    open: size - scarred,
    dying: !!state.dying[pool],
  };
};

export type PoolView = ReturnType<typeof poolView>;

/**
 * What exhausting costs after armour. Only Body spent to avert a hit gets the
 * armour rating off; averting always costs at least 1.
 */
export const exhaustCost = (amount: number, armourRating: number, avertingHit: boolean) =>
  avertingHit ? Math.max(1, amount - armourRating) : amount;

/** Exhausts up to the points left; returns the new state and what couldn't be paid */
export const exhaust = (state: PlayState, pool: Pool, size: number, amount: number) => {
  const view = poolView(state, pool, size);
  const paid = Math.min(amount, view.fresh);
  return {
    state: {
      ...state,
      exhausted: { ...state.exhausted, [pool]: view.exhausted + paid },
    },
    paid,
    missing: amount - paid,
  };
};

/** The level of a Scar from a hit: (damage − armour) ÷ 2, rounded up; 0 means absorbed */
export const scarLevelFromHit = (damage: number, armourRating: number) =>
  Math.max(0, Math.ceil((damage - armourRating) / 2));

/** A Scar taken to avert a failure gives this many points to spend at once */
export const SCAR_POINTS = 2;

/**
 * Takes a Scar. It crosses out exhausted boxes first. A Scar bigger than the
 * boxes still open overflows the pool, and the character starts dying.
 */
export const takeScar = (
  state: PlayState,
  pool: Pool,
  size: number,
  level: number,
  note: string,
) => {
  const view = poolView(state, pool, size);
  const overflow = level > view.open;
  const scar: Scar = { id: crypto.randomUUID(), pool, level, note };
  // The boxes it takes come off the exhausted ones first
  const exhausted = Math.max(0, view.exhausted - level);
  return {
    state: {
      ...state,
      scars: [...state.scars, scar],
      exhausted: { ...state.exhausted, [pool]: exhausted },
      dying: overflow
        ? { ...state.dying, [pool]: state.dying[pool] ?? { successes: 0, failures: 0 } }
        : state.dying,
    },
    overflow,
  };
};

/** Healing a Scar costs 5 points per level, and one skill check per level */
export const HEAL_POINTS_PER_LEVEL = 5;

/** Heals one Scar as a whole. A pool that fits again stops dying. */
export const healScar = (state: PlayState, scarId: string, sizes: Record<Pool, number>) => {
  const scar = state.scars.find((s) => s.id === scarId);
  if (!scar) return state;
  const scars = state.scars.filter((s) => s.id !== scarId);
  const total = scars.filter((s) => s.pool === scar.pool).reduce((sum, s) => sum + s.level, 0);
  const dying = { ...state.dying };
  if (total <= sizes[scar.pool]) delete dying[scar.pool];
  return { ...state, scars, dying };
};

/** Restores exhausted points in one pool */
export const restore = (state: PlayState, pool: Pool, amount: number): PlayState => ({
  ...state,
  exhausted: { ...state.exhausted, [pool]: Math.max(0, state.exhausted[pool] - amount) },
});

/** A poor rest restores 3 exhausted points of the player's choice */
export const POOR_REST_POINTS = 3;

/** A quality rest restores every exhausted point; Scars stay */
export const qualityRest = (state: PlayState): PlayState => ({
  ...state,
  exhausted: { body: 0, soul: 0, charisma: 0 },
});

/** Dying rolls: 10+ succeeds, a natural 20 counts twice, a natural 1 fails twice */
export const dyingRoll = (saves: DyingSaves, roll: number): DyingSaves => {
  if (roll === 20) return { ...saves, successes: Math.min(3, saves.successes + 2) };
  if (roll === 1) return { ...saves, failures: Math.min(3, saves.failures + 2) };
  return roll >= 10
    ? { ...saves, successes: Math.min(3, saves.successes + 1) }
    : { ...saves, failures: Math.min(3, saves.failures + 1) };
};

/** A saved row as a PlayState; anything missing or malformed falls back to the default */
export const playStateFromRow = (
  row: { exhausted: unknown; scars: unknown; danger_level: number; dying: unknown } | null,
): PlayState => {
  const empty = emptyPlayState();
  if (!row) return empty;
  const obj = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
  const exhausted = obj(row.exhausted);
  return {
    exhausted: {
      body: Number(exhausted.body) || 0,
      soul: Number(exhausted.soul) || 0,
      charisma: Number(exhausted.charisma) || 0,
    },
    scars: Array.isArray(row.scars) ? (row.scars as Scar[]) : [],
    dangerLevel: row.danger_level || empty.dangerLevel,
    dying: obj(row.dying) as PlayState["dying"],
  };
};

/** The columns that differ between two states, ready to save */
export const playStateChanges = (before: PlayState, after: PlayState) => ({
  ...(before.exhausted !== after.exhausted && { exhausted: after.exhausted }),
  ...(before.scars !== after.scars && { scars: after.scars }),
  ...(before.dangerLevel !== after.dangerLevel && { danger_level: after.dangerLevel }),
  ...(before.dying !== after.dying && { dying: after.dying }),
});
