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

/** Whether two segments cross (touching ends count) */
const crosses = (ax: number, ay: number, bx: number, by: number, [cx, cy, dx, dy]: Wall) => {
  const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (d === 0) return false;
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
};

/** One square a token can reach, and in how many moves (each square, diagonals too, costs 1 m) */
export type ReachCell = { i: number; j: number; d: number };

/**
 * The squares a token at (x, y) reaches in `steps` squares, stepping to any of
 * the eight neighbours (a diagonal costs 1, as in 5E) and never through a
 * wall. Counted from the square its centre sits in.
 */
export const reach = (x: number, y: number, steps: number, grid: Grid, walls: Wall[], width: number, height: number): ReachCell[] => {
  const g = grid.size;
  const max = Math.floor(steps);
  if (g < 4 || max < 1) return [];
  const si = Math.floor((x - grid.x) / g);
  const sj = Math.floor((y - grid.y) / g);
  const minI = Math.floor(-grid.x / g);
  const minJ = Math.floor(-grid.y / g);
  const maxI = Math.ceil((width - grid.x) / g) - 1;
  const maxJ = Math.ceil((height - grid.y) / g) - 1;
  const cx = (i: number) => grid.x + (i + 0.5) * g;
  const cy = (j: number) => grid.y + (j + 0.5) * g;
  const span = (max + 1) * g;
  const near = walls.filter(
    ([x1, y1, x2, y2]) =>
      Math.max(x1, x2) >= x - span && Math.min(x1, x2) <= x + span && Math.max(y1, y2) >= y - span && Math.min(y1, y2) <= y + span,
  );
  const seen = new Map<string, number>([[`${si},${sj}`, 0]]);
  const out: ReachCell[] = [{ i: si, j: sj, d: 0 }];
  let frontier = [[si, sj]];
  for (let d = 1; d <= max && frontier.length; d++) {
    const next: number[][] = [];
    for (const [i, j] of frontier) {
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          if (!di && !dj) continue;
          const ni = i + di;
          const nj = j + dj;
          if (ni < minI || nj < minJ || ni > maxI || nj > maxJ) continue;
          const key = `${ni},${nj}`;
          if (seen.has(key)) continue;
          const ax = cx(i);
          const ay = cy(j);
          const bx = cx(ni);
          const by = cy(nj);
          if (near.some((w) => crosses(ax, ay, bx, by, w))) continue;
          seen.set(key, d);
          out.push({ i: ni, j: nj, d });
          next.push([ni, nj]);
        }
    }
    frontier = next;
  }
  return out;
};

/** How many squares apart two points are, as a token walks (diagonals cost 1) */
export const squaresBetween = (ax: number, ay: number, bx: number, by: number, grid: Grid) =>
  Math.round(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) / grid.size);

/** What's drawn round the chosen token: where it walks and runs, and how far it throws or shoots (normal and long, in metres) */
export type ReachView = { walk: boolean; run: boolean; range: { normal: number; long: number } | null };

/** The ranges of the weapon table, normal and long in metres */
export const WEAPON_RANGES = {
  thrown: { normal: 4, long: 12 },
  javelin: { normal: 6, long: 24 },
  pistole: { normal: 10, long: 40 },
  shortbow: { normal: 16, long: 64 },
  heavyCrossbow: { normal: 20, long: 80 },
  longbow: { normal: 30, long: 120 },
} as const;
export type WeaponRange = keyof typeof WEAPON_RANGES;
