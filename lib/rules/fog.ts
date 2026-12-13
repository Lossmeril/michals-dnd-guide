// Fog of war, worked out the same way on every screen: the DM's brush strokes
// (reveal or hide, in order), and the party's sight, a circle round each
// player character's token, cut short by the walls.
//
// Positions are in the map picture's pixels, like everything else on a map.

import type { Wall } from "./maps";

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

/** Is a point out of the fog: painted open (the last stroke over it wins), or in someone's sight */
export const isRevealed = (x: number, y: number, ops: FogOp[], sight: number[][]) => {
  if (sight.some((poly) => inPolygon(x, y, poly))) return true;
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
