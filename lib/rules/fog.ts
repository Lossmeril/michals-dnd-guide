// Fog of war, worked out the same way on every screen: the DM's brush strokes
// (reveal or hide, in order), and the party's sight, a circle round each
// player character's token, cut short by the walls.
//
// Positions are in the map picture's pixels, like everything else on a map.

import { cutoffSides, distanceToWall, type Cutoff, type Wall } from "./maps";

/** One brush stroke (a flat list of points), or "reveal everything" */
export type FogOp = { m: "r" | "h"; r: number; p: number[] } | { m: "all" };

export const readFogOps = (value: unknown): FogOp[] =>
  Array.isArray(value)
    ? value.filter(
        (o): o is FogOp =>
          !!o &&
          typeof o === "object" &&
          ((o as FogOp).m === "all" ||
            (((o as FogOp).m === "r" || (o as FogOp).m === "h") &&
              typeof (o as { r: unknown }).r === "number" &&
              Array.isArray((o as { p: unknown }).p) &&
              (o as { p: unknown[] }).p.length >= 2 &&
              (o as { p: unknown[] }).p.every((n) => typeof n === "number"))),
      )
    : [];

/** After "reveal all", the strokes before it no longer matter */
export const addFogOp = (ops: FogOp[], op: FogOp): FogOp[] => (op.m === "all" ? [op] : [...ops, op]);

const cross = (ax: number, ay: number, bx: number, by: number) => ax * by - ay * bx;

/**
 * What can be seen from (ox, oy) within `radius`: a polygon (flat points)
 * made by casting rays towards every wall end nearby and round the circle,
 * each stopped by the first wall it meets.
 */
export const sightPolygon = (ox: number, oy: number, radius: number, walls: Wall[]): number[] => {
  const near = walls.filter(
    ([x1, y1, x2, y2]) =>
      Math.min(x1, x2) <= ox + radius &&
      Math.max(x1, x2) >= ox - radius &&
      Math.min(y1, y2) <= oy + radius &&
      Math.max(y1, y2) >= oy - radius,
  );
  const angles: number[] = [];
  const STEPS = 96;
  for (let i = 0; i < STEPS; i++) angles.push((i / STEPS) * Math.PI * 2 - Math.PI);
  for (const [x1, y1, x2, y2] of near) {
    for (const [x, y] of [
      [x1, y1],
      [x2, y2],
    ]) {
      if (Math.hypot(x - ox, y - oy) > radius) continue;
      const a = Math.atan2(y - oy, x - ox);
      angles.push(a - 0.0001, a, a + 0.0001);
    }
  }
  angles.sort((a, b) => a - b);

  const points: number[] = [];
  for (const a of angles) {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let t = radius;
    for (const [x1, y1, x2, y2] of near) {
      const sx = x2 - x1;
      const sy = y2 - y1;
      const denom = cross(dx, dy, sx, sy);
      if (Math.abs(denom) < 1e-9) continue;
      const qx = x1 - ox;
      const qy = y1 - oy;
      const hit = cross(qx, qy, sx, sy) / denom;
      const u = cross(qx, qy, dx, dy) / denom;
      if (hit > 0 && hit < t && u >= 0 && u <= 1) t = hit;
    }
    points.push(ox + dx * t, oy + dy * t);
  }
  return points;
};

const seen = new WeakMap<Wall[], Map<string, number[]>>();
/** `sightPolygon`, remembered while the walls stay the same: when one token moves, the others needn't be worked out again */
export const sightFrom = (ox: number, oy: number, radius: number, walls: Wall[]) => {
  let known = seen.get(walls);
  if (!known) seen.set(walls, (known = new Map()));
  const key = `${ox},${oy},${radius}`;
  let poly = known.get(key);
  if (!poly) {
    // A long drag leaves many places behind: start over rather than keep them all
    if (known.size >= 200) known.clear();
    known.set(key, (poly = sightPolygon(ox, oy, radius, walls)));
  }
  return poly;
};

export const inPolygon = (x: number, y: number, poly: number[]) => {
  let inside = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i];
    const yi = poly[i + 1];
    const xj = poly[j];
    const yj = poly[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

const nearStroke = (x: number, y: number, r: number, p: number[]) => {
  if (p.length === 2) return Math.hypot(x - p[0], y - p[1]) <= r;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [x1, y1, x2, y2] = [p[i], p[i + 1], p[i + 2], p[i + 3]];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len)) : 0;
    if (Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) <= r) return true;
  }
  return false;
};

/**
 * How sight fades towards the cutoffs: only points inside the ones the viewer
 * stands in and outside the others are seen, fading towards every side. That
 * part is the same for everyone in the same place (`key`), so it's drawn once.
 * Close to a side, the viewer's own surroundings stay clear (`own`).
 */
export type Fade = { key: string; inside: Cutoff[]; outside: Cutoff[]; sides: Wall[]; square: number; own: { x: number; y: number } | null };
/** What one token sees: its polygon, its fade when a cutoff is near, and with lighting (lib/rules/light.ts) what it sees without light, and outside in mist */
export type Sight = { poly: number[]; fade: Fade | null; night?: number[]; mist?: { x: number; y: number; r: number; poly: number[] } };

/** Squares over which sight fades into a cutoff */
export const FADE_SQUARES = 2;
/** How far round a viewer close to a side it stays clear, thinning out from half a square on */
export const OWN_SQUARES = 1.5;

/** The fade for someone at (x, y) who sees `radius` far; null when no cutoff is near enough to matter */
export const fadeFrom = (x: number, y: number, radius: number, cutoffs: Cutoff[], square: number): Fade | null => {
  const full = FADE_SQUARES * square;
  let nearest = Infinity;
  const sides = cutoffs.flatMap(cutoffSides).filter((line) => {
    const d = distanceToWall(x, y, line);
    nearest = Math.min(nearest, d);
    return d < radius + full;
  });
  if (!sides.length) return null;
  const at = cutoffs.map((c) => inPolygon(x, y, c));
  return {
    key: at.map(Number).join(""),
    inside: cutoffs.filter((_, i) => at[i]),
    outside: cutoffs.filter((_, i) => !at[i]),
    sides,
    square,
    own: nearest < full + OWN_SQUARES * square ? { x, y } : null,
  };
};

/** From 0 at the cutoff to 1 where the fade ends, eased at both */
export const fadeCurve = (d: number, width: number) => {
  if (d <= 0) return 0;
  if (d >= width) return 1;
  const t = d / width;
  return t * t * (3 - 2 * t);
};

/** How clearly a viewer's own surroundings are seen, `d` away from them */
export const ownClearness = (d: number, square: number) => 1 - fadeCurve(d - square / 2, (OWN_SQUARES - 0.5) * square);

/** How clearly a point is seen through the fade, 0 to 1 */
export const clearness = (x: number, y: number, fade: Fade | null) => {
  if (!fade) return 1;
  const { inside, outside, sides, square, own } = fade;
  if (!inside.every((c) => inPolygon(x, y, c)) || outside.some((c) => inPolygon(x, y, c))) return 0;
  const c = fadeCurve(Math.min(...sides.map((line) => distanceToWall(x, y, line))), FADE_SQUARES * square);
  return own ? 1 - (1 - c) * (1 - ownClearness(Math.hypot(x - own.x, y - own.y), square)) : c;
};

/** Is a point out of the fog: painted open (the last stroke over it wins), or in someone's sight and not mostly faded */
export const isRevealed = (x: number, y: number, ops: FogOp[], sight: Sight[], lit?: (x: number, y: number, viewer: Sight) => boolean) => {
  const sees = (s: Sight) => (inPolygon(x, y, s.poly) && (!lit || lit(x, y, s))) || (!!s.night && inPolygon(x, y, s.night));
  if (sight.some((s) => sees(s) && clearness(x, y, s.fade) >= 0.5)) return true;
  let open = false;
  for (const op of ops) {
    if (op.m === "all") open = true;
    else if (nearStroke(x, y, op.r, op.p)) open = op.m === "r";
  }
  return open;
};

/** A stroke's next point, only once the brush has moved a quarter of its size: keeps strokes small */
export const extendStroke = (p: number[], x: number, y: number, r: number) => {
  const lx = p[p.length - 2];
  const ly = p[p.length - 1];
  return Math.hypot(x - lx, y - ly) >= r / 4 ? [...p, Math.round(x), Math.round(y)] : p;
};
