// The table's layout: which tab is open (the journal, the map, or the table
// with its applets), where each applet lies on the table's board, where the
// board is scrolled to, and the roll log's place. Plain data, shared by the
// server page (which reads it from the account, so the first render matches)
// and the table.
//
// The board is larger than the screen and pans; applets lie on it at fixed
// places, snapped to its dot grid. The log floats over every tab instead,
// anchored to its nearest corner of the screen so it stays put when the
// window changes size.

import { readScene, type Participant } from "@/lib/rules/scene";

export const GRID = 20;
/** The board, the only space the table shows; zoomed out, it fills the screen */
export const BOARD = { w: 4800, h: 3000 };

export type Tab = "journal" | "map" | "table";
export const TABS: Tab[] = ["journal", "map", "table"];

/** Applets with a fixed id: the open character's, and the table's */
export const APPLETS = ["vitals", "skills", "gear", "perks", "situation", "initiative", "rules"] as const;
export type FixedApplet = (typeof APPLETS)[number];

/**
 * The DM's applets about one character, `<kind>:<character id>`: everything
 * the Situation lets them change, only the pools, only the purse, the inventory, or the perks
 */
export const CHARACTER_KINDS = ["char", "pools", "purse", "items", "perks"] as const;
export type CharacterKind = (typeof CHARACTER_KINDS)[number];
/** A note from anyone's journal in the campaign, `note:<note id>` */
export type NoteApplet = `note:${number}`;
/** A wiki entry known at this table, `wiki:<entry id>` */
export type WikiApplet = `wiki:${number}`;
/** A wiki entry's stat block in play, the DM's only, `stat:<entry id>` */
export type StatApplet = `stat:${number}`;
/** A character's companion, unit, network, organization or ritual item, `asset:<asset id>` */
export type AssetApplet = `asset:${number}`;
export type AppletId = FixedApplet | `${CharacterKind}:${number}` | NoteApplet | WikiApplet | StatApplet | AssetApplet;

/** A retinue applet's asset, or null */
export const assetApplet = (id: AppletId): number | null => {
  const m = /^asset:(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
};

/** A stat block applet's entry, or null */
export const statApplet = (id: AppletId): number | null => {
  const m = /^stat:(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
};

/** A wiki applet's entry, or null */
export const wikiApplet = (id: AppletId): number | null => {
  const m = /^wiki:(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
};

/** A note applet's note, or null */
export const noteApplet = (id: AppletId): number | null => {
  const m = /^note:(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
};

/** A one-character applet's kind and character, or null for a fixed one */
export const characterApplet = (id: AppletId): { kind: CharacterKind; characterId: number } | null => {
  const m = /^(char|pools|purse|items|perks):(\d+)$/.exec(id);
  return m ? { kind: m[1] as CharacterKind, characterId: Number(m[2]) } : null;
};

/** An applet's place on the board */
export type Place = { x: number; y: number; w: number; h: number; folded?: boolean };

/** A window anchored to a corner of the screen: x and y are its distances from that corner's edges */
export type Anchored = { ax: "l" | "r"; ay: "t" | "b"; x: number; y: number; w: number; h: number; folded?: boolean };

export type TableLayout = {
  tab: Tab;
  /** Open applets, bottom first: the last one lies on top */
  open: { id: AppletId; place: Place }[];
  /** The board's point at the top left of the screen, and the zoom */
  view: View;
  log: { open: boolean; rect: Anchored };
  /** Who is in the DM's Situation; null means every player character */
  scene: Participant[] | null;
};

/** The board's point at the top left of the screen (in board units) and how far it's zoomed */
export type View = { x: number; y: number; z: number };
export const ZOOM = { min: 0.3, max: 2 };

/** Where an older version kept the layout; read once as the starting point */
export const tableCookie = (campaignId: number) => `table-${campaignId}`;

export const MIN_SIZE = { w: 200, h: 120 };

const SIZES: Record<FixedApplet, { w: number; h: number }> = {
  vitals: { w: 320, h: 560 },
  skills: { w: 320, h: 420 },
  gear: { w: 340, h: 520 },
  perks: { w: 360, h: 520 },
  situation: { w: 360, h: 540 },
  initiative: { w: 340, h: 420 },
  rules: { w: 480, h: 600 },
};

const NOTE_SIZE = { w: 380, h: 460 };
const STAT_SIZE = { w: 340, h: 560 };

const CHARACTER_SIZES: Record<CharacterKind, { w: number; h: number }> = {
  char: { w: 320, h: 520 },
  pools: { w: 300, h: 400 },
  purse: { w: 300, h: 170 },
  items: { w: 360, h: 520 },
  perks: { w: 360, h: 520 },
};

/** Where a newly opened applet goes: near the top left of what's in view, a step further for each one open */
export const placeFor = (id: AppletId, view: { x: number; y: number }, count: number): Place => {
  const one = characterApplet(id);
  const size = one
    ? CHARACTER_SIZES[one.kind]
    : statApplet(id) !== null
      ? STAT_SIZE
      : noteApplet(id) !== null || wikiApplet(id) !== null || assetApplet(id) !== null
        ? NOTE_SIZE
        : SIZES[id as FixedApplet];
  const step = (count % 6) * GRID * 2;
  const snap = (v: number) => Math.round(v / GRID) * GRID;
  return {
    x: Math.max(0, Math.min(BOARD.w - size.w, snap(view.x + GRID * 2 + step))),
    y: Math.max(0, Math.min(BOARD.h - size.h, snap(view.y + GRID * 2 + step))),
    ...size,
  };
};

export const DEFAULT_LOG: Anchored = { ax: "l", ay: "b", x: 12, y: 12, w: 440, h: 200 };

export const isApplet = (id: unknown): id is AppletId =>
  typeof id === "string" &&
  ((APPLETS as readonly string[]).includes(id) || characterApplet(id as AppletId) !== null || noteApplet(id as AppletId) !== null || wikiApplet(id as AppletId) !== null || statApplet(id as AppletId) !== null || assetApplet(id as AppletId) !== null);

/** Who may open what: the open character's applets only with one; the Situation, the initiative and one-character applets only for the DM; notes and rules for everyone */
export const appletAllowed = (id: AppletId, hasSeat: boolean, isDm: boolean) => {
  if (id === "vitals" || id === "skills" || id === "gear" || id === "perks") return hasSeat;
  if (id === "situation" || id === "initiative" || characterApplet(id) || statApplet(id) !== null) return isDm;
  return true;
};

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

const readPlace = (v: unknown, fallback: Place): Place => {
  if (!v || typeof v !== "object") return fallback;
  const p = v as Partial<Place>;
  const w = num(p.w, MIN_SIZE.w, BOARD.w, fallback.w);
  const h = num(p.h, MIN_SIZE.h, BOARD.h, fallback.h);
  return {
    x: num(p.x, 0, BOARD.w - w, fallback.x),
    y: num(p.y, 0, BOARD.h - h, fallback.y),
    w,
    h,
    ...(p.folded ? { folded: true } : {}),
  };
};

const readAnchored = (v: unknown, fallback: Anchored): Anchored => {
  if (!v || typeof v !== "object") return fallback;
  const r = v as Partial<Anchored>;
  return {
    ax: r.ax === "r" ? "r" : "l",
    ay: r.ay === "t" ? "t" : "b",
    x: num(r.x, 0, 4000, fallback.x),
    y: num(r.y, 0, 4000, fallback.y),
    w: num(r.w, MIN_SIZE.w, 2000, fallback.w),
    h: num(r.h, MIN_SIZE.h, 2000, fallback.h),
    ...(r.folded ? { folded: true } : {}),
  };
};

/**
 * The first table. Players start in the journal, where their panel sits
 * beside the book; their table starts empty. The DM starts at the table, with
 * the Situation and the rules.
 */
export const firstLayout = (hasSeat: boolean, isDm: boolean): TableLayout => {
  const open: TableLayout["open"] = [];
  const add = (id: FixedApplet, x: number) => open.push({ id, place: { x, y: GRID * 2, ...SIZES[id] } });
  if (isDm) {
    add("situation", GRID * 2);
    add("rules", GRID * 2 + 380);
  }
  return {
    tab: isDm || !hasSeat ? "table" : "journal",
    open,
    view: { x: 0, y: 0, z: 1 },
    log: { open: false, rect: DEFAULT_LOG },
    scene: null,
  };
};

/** The saved layout, checked; an applet asked for in the address (?open=rules) is opened on the table */
export const resolveLayout = (saved: string | undefined, hasSeat: boolean, isDm: boolean, asked: string | null) => {
  let parsed: Partial<TableLayout> | null = null;
  try {
    parsed = saved ? (JSON.parse(saved) as Partial<TableLayout>) : null;
  } catch {
    parsed = null;
  }
  const first = firstLayout(hasSeat, isDm);
  const layout: TableLayout =
    parsed && Array.isArray(parsed.open) && parsed.open.every((o) => o && "place" in o)
      ? {
          tab: TABS.includes(parsed.tab as Tab) && (parsed.tab !== "journal" || hasSeat) ? (parsed.tab as Tab) : first.tab,
          open: parsed.open
            .map((o) => (typeof o?.id === "string" && o.id.startsWith("pc:") ? { ...o, id: `char:${o.id.slice(3)}` as AppletId } : o))
            .filter((o) => isApplet(o.id) && appletAllowed(o.id, hasSeat, isDm))
            .filter((o, i, all) => all.findIndex((x) => x.id === o.id) === i)
            .map((o, i) => ({ id: o.id, place: readPlace(o.place, placeFor(o.id, { x: 0, y: 0 }, i)) })),
          view: {
            x: num(parsed.view?.x, -BOARD.w, BOARD.w, 0),
            y: num(parsed.view?.y, -BOARD.h, BOARD.h, 0),
            z: typeof parsed.view?.z === "number" && Number.isFinite(parsed.view.z) ? Math.min(ZOOM.max, Math.max(ZOOM.min, parsed.view.z)) : 1,
          },
          log: { open: !!parsed.log?.open, rect: readAnchored(parsed.log?.rect, DEFAULT_LOG) },
          scene: readScene(parsed.scene),
        }
      : first;
  if (asked && isApplet(asked) && appletAllowed(asked, hasSeat, isDm)) {
    const existing = layout.open.find((o) => o.id === asked);
    layout.tab = "table";
    layout.open = [
      ...layout.open.filter((o) => o.id !== asked),
      { id: asked, place: existing ? { ...existing.place, folded: false } : placeFor(asked, layout.view, layout.open.length) },
    ];
    if (!existing) layout.view = { ...layout.view, x: Math.max(0, layout.open.at(-1)!.place.x - GRID * 2), y: Math.max(0, layout.open.at(-1)!.place.y - GRID * 2) };
  }
  return layout;
};

// Geometry
// -----------------------------------------------------------------------------

export type Box = { left: number; top: number; w: number; h: number };

/** A box on the screen, anchored to its nearest corner */
export const toAnchored = (b: Box, areaW: number, areaH: number, fullH: number, folded?: boolean): Anchored => {
  const right = areaW - b.left - b.w;
  const bottom = areaH - b.top - b.h;
  const ax = b.left <= right ? "l" : "r";
  const ay = b.top <= bottom ? "t" : "b";
  return {
    ax,
    ay,
    x: Math.max(0, Math.round(ax === "l" ? b.left : right)),
    y: Math.max(0, Math.round(ay === "t" ? b.top : bottom)),
    w: Math.round(b.w),
    h: Math.round(fullH),
    ...(folded ? { folded: true } : {}),
  };
};

const SNAP = 10;

/**
 * Snaps a moving box: to the area's edges and the other windows' edges when
 * close, otherwise to the grid. A drag moves the whole box; a resize from the
 * corner only its right and bottom edges.
 */
export const snapBox = (b: Box, others: Box[], areaW: number, areaH: number, resizing: boolean): Box => {
  const xs = [0, areaW, ...others.flatMap((o) => [o.left, o.left + o.w])];
  const ys = [0, areaH, ...others.flatMap((o) => [o.top, o.top + o.h])];
  const near = (v: number, lines: number[]) => {
    let best: number | null = null;
    for (const l of lines) if (Math.abs(l - v) <= SNAP && (best === null || Math.abs(l - v) < Math.abs(best - v))) best = l;
    return best;
  };
  const grid = (v: number) => Math.round(v / GRID) * GRID;
  if (resizing) {
    const r = near(b.left + b.w, xs);
    const bt = near(b.top + b.h, ys);
    const w = Math.max(MIN_SIZE.w, (r ?? grid(b.left + b.w)) - b.left);
    const h = Math.max(MIN_SIZE.h, (bt ?? grid(b.top + b.h)) - b.top);
    return { ...b, w: Math.min(w, areaW - b.left), h: Math.min(h, areaH - b.top) };
  }
  const l = near(b.left, xs);
  const r = near(b.left + b.w, xs);
  const t = near(b.top, ys);
  const bt = near(b.top + b.h, ys);
  const left = l ?? (r !== null ? r - b.w : grid(b.left));
  const top = t ?? (bt !== null ? bt - b.h : grid(b.top));
  return {
    ...b,
    left: Math.max(0, Math.min(left, areaW - b.w)),
    top: Math.max(0, Math.min(top, areaH - b.h)),
  };
};
