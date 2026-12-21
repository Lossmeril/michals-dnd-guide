// A player's options in one campaign (campaign_players.settings): things that
// would only clutter the book, and how the book's cover looks.

export const asObject = (json: unknown): Record<string, unknown> =>
  json && typeof json === "object" && !Array.isArray(json)
    ? (json as Record<string, unknown>)
    : {};

/** The leather's colours; brown is the photo as it is */
export const LEATHERS = [
  "brown",
  "black",
  "crimson",
  "green",
  "navy",
  "plum",
] as const;
export type Leather = (typeof LEATHERS)[number];

/** The leaf for the lettering, the frame and the symbol */
export const LEAVES = ["gold", "silver"] as const;
export type Leaf = (typeof LEAVES)[number];

/** Symbols above the title, drawn from public/img/new-web/symbols/<id>.svg */
export const SYMBOLS = ["sea-horse", "lion", "eagle", "cat", "drakkar", "chalice", "hammer", "compass-star"] as const;
export type CoverSymbol = (typeof SYMBOLS)[number];

/**
 * A sticker on the cover, in the cover's own units: the cover is always
 * COVER_W × COVER_H, whatever its size on screen. x and y are its box's top
 * left corner before rotation; it turns around its centre.
 */
export type Sticker = {
  id: string;
  src: string;
  x: number;
  y: number;
  w: number;
  /** width / height of the picture */
  ratio: number;
  /** degrees */
  r: number;
  flip: boolean;
};

export const COVER_W = 400;
export const COVER_H = 600;
/** Enough for a busy cover; it all goes in one settings row */
export const MAX_STICKERS = 80;

/** Only our own pictures and the stickers bucket, nothing from elsewhere */
export const stickerSource = (src: unknown) =>
  typeof src === "string" &&
  (/^\/img\/new-web\/stickers\/[\w/-]+\.webp$/.test(src) ||
    src.startsWith(`${process.env.SUPABASE_URL}/storage/v1/object/public/stickers/`));

export const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

const readSticker = (json: unknown): Sticker | null => {
  const s = asObject(json);
  if (!stickerSource(s.src)) return null;
  return {
    id: typeof s.id === "string" ? s.id.slice(0, 40) : Math.random().toString(36).slice(2),
    src: s.src as string,
    x: num(s.x, -COVER_W, COVER_W * 2, 0),
    y: num(s.y, -COVER_H, COVER_H * 2, 0),
    w: num(s.w, 4, COVER_W * 3, 100),
    ratio: num(s.ratio, 0.05, 20, 1),
    r: num(s.r, -36000, 36000, 0),
    flip: s.flip === true,
  };
};

export type BookCover = {
  leather: Leather;
  leaf: Leaf;
  /** null: the character's name; "": no title */
  title: string | null;
  /** null: level and race; "": no subtitle */
  subtitle: string | null;
  symbol: CoverSymbol | null;
  /** Bottom first */
  stickers: Sticker[];
};

export const DEFAULT_COVER: BookCover = {
  leather: "brown",
  leaf: "gold",
  title: null,
  subtitle: null,
  symbol: null,
  stickers: [],
};

export type PlayerSettings = {
  /** Count money in round silvers (10 sp) as well */
  roundSilver: boolean;
  /** Throw 3D dice in the dice tray; off shows plain numbers (for slow devices) */
  diceAnimation: boolean;
  cover: BookCover;
  /** How the journal's notes are ordered: by when they were written (oldest first), or by title */
  notesSort: NotesSort;
  /** Adventures whose entries the journal's Knowledge hides */
  hiddenAdventures: number[];
};

export const NOTES_SORTS = ["date", "title"] as const;
export type NotesSort = (typeof NOTES_SORTS)[number];

export const DEFAULT_SETTINGS: PlayerSettings = {
  roundSilver: false,
  diceAnimation: true,
  cover: DEFAULT_COVER,
  notesSort: "date",
  hiddenAdventures: [],
};

const oneOf = <T extends string>(
  list: readonly T[],
  v: unknown,
  fallback: T,
): T => (list.includes(v as T) ? (v as T) : fallback);

const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 120) : null);

export const readCover = (json: unknown): BookCover => {
  const c = asObject(json);
  return {
    leather: oneOf(LEATHERS, c.leather, DEFAULT_COVER.leather),
    leaf: oneOf(LEAVES, c.leaf, DEFAULT_COVER.leaf),
    title: text(c.title),
    subtitle: text(c.subtitle),
    symbol: SYMBOLS.includes(c.symbol as CoverSymbol)
      ? (c.symbol as CoverSymbol)
      : null,
    stickers: (Array.isArray(c.stickers) ? c.stickers : [])
      .slice(0, MAX_STICKERS)
      .flatMap((s) => readSticker(s) ?? []),
  };
};

/** Whatever is stored, read safely; unknown keys are kept for later */
export const readSettings = (json: unknown): PlayerSettings => {
  const s = asObject(json);
  return {
    roundSilver: s.roundSilver === true,
    diceAnimation: s.diceAnimation !== false,
    cover: readCover(s.cover),
    notesSort: oneOf(NOTES_SORTS, s.notesSort, DEFAULT_SETTINGS.notesSort),
    hiddenAdventures: (Array.isArray(s.hiddenAdventures) ? s.hiddenAdventures : [])
      .filter((n): n is number => Number.isInteger(n))
      .slice(0, 200),
  };
};
