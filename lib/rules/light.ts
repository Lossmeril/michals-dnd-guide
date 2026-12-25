// Light on the map, optional. Each light is a circle cut short by the walls,
// like sight. In the dark, a character sees what's lit as far as the party's
// sight reaches, and the rest only as far as their night vision. An outside
// light fills all the open space round it, and that takes the sky's light: lit by day, dark at night, and in mist lit
// but seen only so far.

import { fadeCurve, inPolygon } from "./fog";

/** `outside` has no reach of its own: it fills everything up to the walls */
export const LIGHT_KINDS = ["candle", "torch", "lantern", "campfire", "outside"] as const;
export type LightKind = (typeof LIGHT_KINDS)[number];

/** How far each shines, in squares (torch and lantern: 5E's bright light at 5 ft = 1 m), and its colour */
export const LIGHTS: Record<LightKind, { r: number; color: string }> = {
  candle: { r: 2, color: "#ffc070" },
  torch: { r: 4, color: "#ff9a3c" },
  lantern: { r: 6, color: "#ffcf80" },
  campfire: { r: 10, color: "#ff7a2a" },
  outside: { r: 1, color: "#ffe08a" },
};

export const isLightKind = (v: unknown): v is LightKind => LIGHT_KINDS.includes(v as LightKind);

/** A light standing on the map; `r` in squares, the rest in the picture's pixels */
export type MapLight = { id: number; kind: LightKind; x: number; y: number; r: number; on: boolean };
export const SKIES = ["day", "night", "mist"] as const;
export type Sky = (typeof SKIES)[number];

export type Lighting = {
  on: boolean;
  sky: Sky;
  /** How far anything outside is seen in mist, in squares */
  mist: number;
  /** How far characters see in the dark, in squares */
  night: number;
  lights: MapLight[];
};

export const MAX_LIGHTS = 60;
const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

export const readLighting = (value: unknown): Lighting => {
  const v = (value && typeof value === "object" ? value : {}) as Partial<Record<keyof Lighting, unknown>>;
  return {
    on: v.on === true,
    sky: SKIES.find((s) => s === v.sky) ?? "day",
    // The rules' fog: nothing seen beyond 20 m
    mist: num(v.mist, 1, 60, 20),
    night: num(v.night, 1, 60, 2),
    lights: (Array.isArray(v.lights) ? v.lights : [])
      .filter((l): l is MapLight => !!l && isLightKind(l.kind) && [l.id, l.x, l.y].every((n) => typeof n === "number" && Number.isFinite(n)))
      .slice(0, MAX_LIGHTS)
      .map((l) => ({ id: l.id, kind: l.kind, x: l.x, y: l.y, r: num(l.r, 1, 60, LIGHTS[l.kind].r), on: l.on !== false })),
  };
};

/** How far the sky shines in through an open door or window, in squares, and its colour */
export const SKYLIGHT: Record<Sky, { r: number; color: string } | null> = {
  day: { r: 8, color: "#e6eeff" },
  mist: { r: 4, color: "#cbd5dc" },
  night: null,
};

/** A light as it shines: its radius in pixels, and what it reaches past the walls */
export type Lamp = { x: number; y: number; r: number; color: string; poly: number[] };

/** How well a place `d` from a light is lit, for being seen: fully, but for the last square */
export const lampClearness = (d: number, r: number, square: number) => {
  const edge = Math.min(square, r / 2);
  return 1 - fadeCurve(d - (r - edge), edge);
};

export const isLit = (x: number, y: number, lamps: Lamp[], square: number) =>
  lamps.some((l) => {
    const d = Math.hypot(x - l.x, y - l.y);
    return d < l.r && lampClearness(d, l.r, square) >= 0.5 && inPolygon(x, y, l.poly);
  });

/**
 * Everything open to the sky: from each start (`x, y`) it spreads over the
 * free pixels of a `w` × `h` picture until it meets a taken one (a wall).
 */
export const fillFrom = (starts: { x: number; y: number }[], taken: (i: number) => boolean, w: number, h: number) => {
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let n = 0;
  const visit = (i: number) => {
    if (seen[i] || taken(i)) return;
    seen[i] = 1;
    stack[n++] = i;
  };
  for (const s of starts) {
    const x = Math.floor(s.x);
    const y = Math.floor(s.y);
    if (x >= 0 && y >= 0 && x < w && y < h) visit(y * w + x);
  }
  while (n) {
    const i = stack[--n];
    const x = i % w;
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * (h - 1)) visit(i + w);
  }
  return seen;
};

/** Over how many squares mist closes in, up to the farthest seen */
export const MIST_EDGE = 3;
/** How clearly something outside is seen `d` away in mist */
export const mistClearness = (d: number, r: number, square: number) => {
  const edge = Math.min(MIST_EDGE * square, r / 2);
  return 1 - fadeCurve(d - (r - edge), edge);
};
