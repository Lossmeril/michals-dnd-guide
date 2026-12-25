// The Situation: who is in the scene right now, for the DM. Player characters,
// their companions and units, and NPCs (from the wiki, or just a name), each
// with what they rolled for initiative. Plain data, kept in the DM's table
// layout; who the participants are is looked up when it's shown.

/** An NPC's points gone in play: Body lost, Soul, Charisma and Fate spent, abilities used this round */
export type NpcState = { lost: number; soul: number; charisma: number; fate: number; used: string[] };
export const FRESH_NPC_STATE: NpcState = { lost: 0, soul: 0, charisma: 0, fate: 0, used: [] };

export const readNpcState = (v: unknown): NpcState => {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.round(x)) : 0);
  return {
    lost: n(o.lost),
    soul: n(o.soul),
    charisma: n(o.charisma),
    fate: n(o.fate),
    used: Array.isArray(o.used) ? o.used.filter((x): x is string => typeof x === "string").slice(0, 100) : [],
  };
};

export type SceneNpc = {
  /** Its wiki entry, or null for just a name */
  entry: number | null;
  name: string;
  /**
   * A second guard from the same entry keeps its own points here; the first
   * shares them with the entry's stat block applet
   */
  own?: NpcState;
};

export type Participant = {
  /** `char:<character id>`, `asset:<asset id>` or `npc:<anything unique>` */
  key: string;
  /** What they rolled for initiative */
  init?: number;
  /** A companion's own Danger Level; without it, its master's */
  danger?: number;
  npc?: SceneNpc;
};

export const MAX_PARTICIPANTS = 100;
export const clampDanger = (v: number) => Math.min(20, Math.max(1, Math.round(v)));
export const clampInit = (v: number) => Math.min(99, Math.max(-9, Math.round(v)));

/** The saved scene, checked; null means every player character. It used to be a list of character ids */
export const readScene = (v: unknown): Participant[] | null => {
  if (!Array.isArray(v)) return null;
  const seen = new Set<string>();
  return v
    .flatMap((x): Participant[] => {
      if (typeof x === "number") return [{ key: `char:${x}` }];
      if (!x || typeof x !== "object" || typeof x.key !== "string") return [];
      const { key, init, danger, npc } = x as Participant;
      const base: Participant = {
        key,
        ...(typeof init === "number" && Number.isFinite(init) ? { init: clampInit(init) } : {}),
        ...(typeof danger === "number" && Number.isFinite(danger) ? { danger: clampDanger(danger) } : {}),
      };
      if (/^(char|asset):\d+$/.test(key)) return [base];
      if (!/^npc:\w+$/.test(key) || !npc || typeof npc.name !== "string") return [];
      return [
        {
          ...base,
          npc: {
            entry: typeof npc.entry === "number" ? npc.entry : null,
            name: npc.name.slice(0, 80),
            ...(npc.own ? { own: readNpcState(npc.own) } : {}),
          },
        },
      ];
    })
    .filter((p) => !seen.has(p.key) && !!seen.add(p.key))
    .slice(0, MAX_PARTICIPANTS);
};

/** An NPC joins: a name already taken gets the next number, and another one from the same entry its own points */
export const addNpc = (scene: Participant[], entry: number | null, name: string): Participant[] => {
  const taken = new Set(scene.flatMap((p) => (p.npc ? [p.npc.name] : [])));
  const base = name.trim().slice(0, 74);
  let free = base;
  for (let n = 2; taken.has(free); n++) free = `${base} ${n}`;
  const again = entry !== null && scene.some((p) => p.npc?.entry === entry && !p.npc.own);
  const key = `npc:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  return [...scene, { key, npc: { entry, name: free, ...(again ? { own: FRESH_NPC_STATE } : {}) } }].slice(0, MAX_PARTICIPANTS);
};

/** Highest roll first; whoever hasn't rolled yet last, in the order they joined */
export const byInitiative = <P extends { init?: number }>(list: P[]): P[] =>
  [...list].sort((a, b) => (b.init ?? -Infinity) - (a.init ?? -Infinity) || 0);

/** Squares across for a token, from a stat block's size word (English or Czech) */
export const tokenSize = (subtitle: string | undefined) => {
  const s = (subtitle ?? "").toLowerCase();
  if (/gargantuan|gigantic|kolosáln/.test(s)) return 4;
  if (/\bhuge|obrovsk/.test(s)) return 3;
  if (/\blarge|velk/.test(s)) return 2;
  if (/\btiny|drobn/.test(s)) return 0.5;
  return 1;
};
