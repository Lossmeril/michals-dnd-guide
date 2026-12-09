// Ink and stickers on the journal's pages (table journal_marks): one record
// per page, keyed by the page's key. Everything is in the page's text area's
// own units: the book is laid out once at a fixed size, so the text area is
// always INK_W wide, and y runs down the page's whole text, however long it
// scrolls. A pointer's position is divided by the book's scale on the way in.

import { asObject, num, stickerSource, type Sticker } from "./playerSettings";

/** The text area's width (a page is 460 wide; the text area is inset 6% a side) */
export const INK_W = 404.8;
/** How far down a long page marks can go */
const MAX_Y = 40000;

export const TOOLS = ["pen", "highlighter", "eraser", "stickers"] as const;
export type Tool = (typeof TOOLS)[number];
export type InkTool = "pen" | "highlighter";

/** Ink: dark, as a pen on parchment */
export const PEN_COLOURS = ["#2b2420", "#9b1c1c", "#1e3a8a", "#166534", "#5b21b6", "#92400e"] as const;
/** Markers: bright, see-through over the text */
export const HIGHLIGHTER_COLOURS = ["#facc15", "#4ade80", "#f472b6", "#60a5fa", "#fb923c"] as const;
/** Three sizes each, thin to thick */
export const SIZES: Record<InkTool, readonly number[]> = { pen: [2, 3.5, 6], highlighter: [12, 18, 26] };

export type Stroke = {
  id: string;
  tool: InkTool;
  colour: string;
  size: number;
  /** Points, flat: x, y, pressure, x, y, pressure, … */
  points: number[];
  /** The pressure came from a pen; otherwise it's faked from the speed */
  pressure: boolean;
};

export type PageMarks = { strokes: Stroke[]; stickers: Sticker[] };

export const EMPTY_MARKS: PageMarks = { strokes: [], stickers: [] };
export const isEmpty = (m: PageMarks) => m.strokes.length === 0 && m.stickers.length === 0;

/** Enough for a busy page; past it, older work stays and new marks are refused */
export const MAX_STROKES = 1500;
export const MAX_POINTS = 3000;
export const MAX_PAGE_STICKERS = 60;

const COLOURS = new Set<string>([...PEN_COLOURS, ...HIGHLIGHTER_COLOURS]);
const round = (n: number) => Math.round(n * 10) / 10;

const readStroke = (json: unknown): Stroke | null => {
  const s = asObject(json);
  const tool = s.tool === "pen" || s.tool === "highlighter" ? s.tool : null;
  if (!tool || typeof s.colour !== "string" || !COLOURS.has(s.colour) || !Array.isArray(s.points)) return null;
  const raw = s.points.slice(0, MAX_POINTS * 3);
  const points: number[] = [];
  for (let i = 0; i + 2 < raw.length; i += 3) {
    points.push(
      round(num(raw[i], -50, INK_W + 50, 0)),
      round(num(raw[i + 1], -50, MAX_Y, 0)),
      Math.round(num(raw[i + 2], 0, 1, 0.5) * 100) / 100,
    );
  }
  if (!points.length) return null;
  return {
    id: typeof s.id === "string" ? s.id.slice(0, 40) : Math.random().toString(36).slice(2),
    tool,
    colour: s.colour,
    size: num(s.size, 0.5, 60, SIZES[tool][1]),
    points,
    pressure: s.pressure === true,
  };
};

const readPageSticker = (json: unknown): Sticker | null => {
  const s = asObject(json);
  if (!stickerSource(s.src)) return null;
  return {
    id: typeof s.id === "string" ? s.id.slice(0, 40) : Math.random().toString(36).slice(2),
    src: s.src as string,
    x: num(s.x, -INK_W, INK_W * 2, 0),
    y: num(s.y, -200, MAX_Y, 0),
    w: num(s.w, 4, INK_W * 2, 100),
    ratio: num(s.ratio, 0.05, 20, 1),
    r: num(s.r, -36000, 36000, 0),
    flip: s.flip === true,
  };
};

/** Read and check a page's marks from the database or the client */
export const readMarks = (json: unknown): PageMarks => {
  const m = asObject(json);
  return {
    strokes: (Array.isArray(m.strokes) ? m.strokes : []).slice(0, MAX_STROKES).flatMap((s) => readStroke(s) ?? []),
    stickers: (Array.isArray(m.stickers) ? m.stickers : [])
      .slice(0, MAX_PAGE_STICKERS)
      .flatMap((s) => readPageSticker(s) ?? []),
  };
};

/** The distance from p to the segment a–b */
const toSegment = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

/** Whether the eraser (a circle of radius r at x, y) touches the stroke */
export const touches = (s: Stroke, x: number, y: number, r: number) => {
  const reach = r + s.size / 2;
  const p = s.points;
  if (p.length === 3) return Math.hypot(x - p[0], y - p[1]) <= reach;
  for (let i = 0; i + 5 < p.length; i += 3) {
    if (toSegment(x, y, p[i], p[i + 1], p[i + 3], p[i + 4]) <= reach) return true;
  }
  return false;
};
