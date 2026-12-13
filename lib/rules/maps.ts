// The geometry of a map: positions are in the picture's own pixels, a grid of
// squares lies over it at an offset, tokens sit in the middle of their squares,
// and walls are straight segments (kept now for sight and fog of war later).

export type Wall = [number, number, number, number];

export type Grid = { size: number; x: number; y: number };

/** Walls from the database, dropping anything that isn't four numbers */
export const readWalls = (value: unknown): Wall[] =>
  Array.isArray(value)
    ? value.filter((w): w is Wall => Array.isArray(w) && w.length === 4 && w.every((n) => typeof n === "number" && Number.isFinite(n)))
    : [];

/**
 * Where a token of `size` squares lands when dropped at (x, y): the middle of
 * the nearest square, or for an even size, the nearest grid corner
 */
export const snapToken = (x: number, y: number, size: number, grid: Grid) => {
  const span = Math.max(1, Math.round(size));
  const half = span % 2 === 0 ? 0 : 0.5;
  const snap = (v: number, o: number) => o + (Math.round((v - o) / grid.size - half) + half) * grid.size;
  return { x: snap(x, grid.x), y: snap(y, grid.y) };
};

/** A wall's end snapped to the nearest grid corner, when it's close enough (a third of a square) */
export const snapCorner = (x: number, y: number, grid: Grid) => {
  const cx = grid.x + Math.round((x - grid.x) / grid.size) * grid.size;
  const cy = grid.y + Math.round((y - grid.y) / grid.size) * grid.size;
  return Math.hypot(cx - x, cy - y) <= grid.size / 3 ? { x: cx, y: cy } : { x, y };
};

/** How far a point is from a wall, for picking the wall to erase */
export const distanceToWall = (px: number, py: number, [x1, y1, x2, y2]: Wall) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len)) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
};

/** The grid's lines across a picture */
export const gridLines = (width: number, height: number, grid: Grid) => {
  const xs: number[] = [];
  const ys: number[] = [];
  if (grid.size < 4) return { xs, ys };
  for (let x = grid.x - Math.floor(grid.x / grid.size) * grid.size; x <= width; x += grid.size) xs.push(x);
  for (let y = grid.y - Math.floor(grid.y / grid.size) * grid.size; y <= height; y += grid.size) ys.push(y);
  return { xs, ys };
};

/** Token colours the DM picks from */
export const TOKEN_COLOURS = ["#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#0891b2", "#2563eb", "#7c3aed", "#db2777", "#52525b"];
