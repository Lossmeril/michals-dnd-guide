"use client";

// A map on screen: the picture, the grid over it, the walls (for the DM) and
// the tokens. Everything is laid out in the picture's own pixels and the whole
// layer is moved and scaled with one transform, so the map can be as big as
// it likes. Drag empty space to pan, the wheel or two fingers to zoom; drag a
// token to move it (it snaps to the grid when let go). In the editor the same
// canvas draws and erases walls; at the table the DM paints the fog with it.
//
// A chosen token shows how far it walks (and runs: twice as far) this turn,
// square by square, never through a wall; a dragged token shows how far it
// has gone. Templates (spell areas) lie over the map: drawn by dragging from
// their origin, chosen with a click, moved by their body and turned or
// resized by the handle at their end. Tokens inside one glow in its colour.
//
// The fog is a small canvas stretched over the map (soft at the edges for
// free): black, with the DM's reveal strokes and the party's sight cut out.
// Players see it solid and lose sight of creatures in it; the DM can see
// through it.

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { FaDoorClosed, FaDoorOpen, FaEyeSlash, FaMoon, FaSmog, FaSun } from "react-icons/fa6";
import { MdCurtains, MdCurtainsClosed } from "react-icons/md";
import { twMerge } from "tailwind-merge";
import { useDict } from "@/lib/i18n/client";
import { useBoxSize } from "@/lib/hooks/useBoxSize";
import { blockers, cutoffSides, distanceToWall, gridLines, reach, snapCorner, snapToken, snapToWall, squaresBetween, type Cutoff, type Grid, type Opening, type ReachView, type Wall } from "@/lib/rules/maps";
import { inTemplate, shapeFromDrag, templatePath, templateTip, type Template, type TemplateShape } from "@/lib/rules/templates";
import { addFogOp, extendStroke, FADE_SQUARES, fadeCurve, fadeFrom, inPolygon, isRevealed, OWN_SQUARES, ownClearness, sightFrom, sightPolygon, type Fade, type FogOp, type Sight } from "@/lib/rules/fog";
import { fillFrom, isLit, LIGHTS, lampClearness, mistClearness, SKYLIGHT, type Lamp, type LightKind, type MapLight, type Sky } from "@/lib/rules/light";
import { GiCampfire, GiCandleLight, GiLanternFlame, GiTorch } from "react-icons/gi";
import type { LiveEvent } from "./liveMap";

export type CanvasToken = {
  id: number;
  name: string;
  image: string | null;
  color: string;
  x: number;
  y: number;
  size: number;
  /** Marked with a dashed ring: a player's character */
  character?: boolean;
  /** Squares it walks in a turn, for its reach */
  speed?: number;
  /** Overrides the canvas's canMove for this token */
  movable?: boolean;
  /** Lifts the fog round it, like a player's character (an NPC the DM marked) */
  sight?: boolean;
  /** Hidden from the players: faded, with a crossed eye, and never sent live */
  hidden?: boolean;
  /** A light it carries */
  light?: LightKind | null;
  /** Someone else is dragging it right now: their name, and where it stood before */
  movedBy?: string;
  home?: { x: number; y: number };
};

export type CanvasTemplate = Template & {
  id: number;
  color: string;
  label: string | null;
  secret?: boolean;
  /** Whoever laid it, or the DM, can move and turn it */
  editable: boolean;
  /** Someone else's, being drawn or moved right now: shown, never clicked */
  ghost?: boolean;
};

/** What a new template will be, while the template tool is on */
export type TemplateDraft = { shape: TemplateShape; width: number; color: string };

/** "view" only pans and zooms: nothing on the map can be clicked (the table screen) */
export type Tool = "pan" | "view" | "teleport" | "wall" | "door" | "window" | "cut" | "erase" | "reveal" | "hide" | "template";

/** A template's origin: the nearest grid corner or square's middle, unless Alt is held */
const snapHalf = (x: number, y: number, grid: Grid, free: boolean) => {
  if (free || grid.size < 4) return { x, y };
  const h = grid.size / 2;
  return { x: grid.x + Math.round((x - grid.x) / h) * h, y: grid.y + Math.round((y - grid.y) / h) * h };
};

export type CanvasFog = {
  ops: FogOp[];
  /** How far the party sees, in the picture's pixels; null when sight is off */
  sight: number | null;
  /** 1 for players; less when the DM sees through it */
  opacity: number;
  /** Players lose sight of creatures in the fog */
  hideTokens: boolean;
  /** The brush's radius, in the picture's pixels */
  brush: number;
};

export type CanvasLight = {
  sky: Sky;
  /** How far anything outside is seen in mist, in the picture's pixels */
  mist: number;
  /** How far characters see without light, in the picture's pixels */
  night: number;
  lights: MapLight[];
};

const NO_LAMPS: Lamp[] = [];
const MIST = "rgba(203,213,220,0.38)";
/** Everything that's lit, for the fog: the lamps, the sky, and what's outside */
type Lit = { lamps: Lamp[]; sky: Sky; outside: Outside | null; walls: Wall[] };
/** What's outside, as a picture the size of the fog's */
type Outside = { picture: HTMLCanvasElement; has: (x: number, y: number) => boolean };
const LIGHT_ICONS = { candle: GiCandleLight, torch: GiTorch, lantern: GiLanternFlame, campfire: GiCampfire, outside: FaSun };
const SKY_ICONS = { day: FaSun, night: FaMoon, mist: FaSmog };
const DARKNESS = "rgba(6,9,26,0.62)";

const NO_OPENINGS: Opening[] = [];
const NO_CUTOFFS: Cutoff[] = [];
const CUTOFF_COLOUR = "#e879f9";
const OPENING_COLOUR = { door: "#34d399", window: "#38bdf8" };

const OpeningIcon: React.FC<{ opening: Opening }> = ({ opening: { kind, open } }) => {
  const Icon = kind === "door" ? (open ? FaDoorOpen : FaDoorClosed) : open ? MdCurtains : MdCurtainsClosed;
  return <Icon className="h-[62%] w-[62%]" />;
};

const FOG_COLOUR = "#0b0b0f";
/** The fog's longest side, in canvas pixels; stretched over the map, which also softens its edges */
const FOG_RES = 1024;

/** Steps in a fade: enough to look smooth */
const FADE_STEPS = 24;

const tracePolygon = (ctx: CanvasRenderingContext2D, poly: number[]) => {
  ctx.beginPath();
  ctx.moveTo(poly[0], poly[1]);
  for (let i = 2; i + 1 < poly.length; i += 2) ctx.lineTo(poly[i], poly[i + 1]);
  ctx.closePath();
};

const newCanvas = (w: number, h: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d");
};

/** How clear the map is for everyone standing in the same cutoffs, as a picture. Slow, so it's drawn once and kept */
const drawFade = (ctx: CanvasRenderingContext2D, { inside, outside, square }: Fade, width: number, height: number) => {
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, width, height);
  ctx.lineJoin = "round";
  // Bands along the sides, ever narrower and darker, each replacing what's under it
  ctx.beginPath();
  for (const c of [...inside, ...outside]) {
    ctx.moveTo(c[0], c[1]);
    for (let i = 2; i + 1 < c.length; i += 2) ctx.lineTo(c[i], c[i + 1]);
    ctx.closePath();
  }
  for (let i = FADE_STEPS - 1; i >= 0; i--) {
    ctx.lineWidth = (2 * FADE_SQUARES * square * (i + 1)) / FADE_STEPS;
    ctx.globalCompositeOperation = "destination-out";
    ctx.strokeStyle = "black";
    ctx.stroke();
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = `rgba(0,0,0,${fadeCurve(i + 0.5, FADE_STEPS)})`;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "destination-in";
  for (const area of inside) {
    tracePolygon(ctx, area);
    ctx.fill("evenodd");
  }
  ctx.globalCompositeOperation = "destination-out";
  for (const area of outside) {
    tracePolygon(ctx, area);
    ctx.fill("evenodd");
  }
};

/** A viewer close to a cutoff still sees what's right round them, on their side of it */
const drawOwn = (ctx: CanvasRenderingContext2D, { poly, fade }: Sight, width: number, height: number) => {
  if (!fade?.own) return;
  const { inside, outside, square } = fade;
  const { x, y } = fade.own;
  ctx.save();
  for (const area of [poly, ...inside]) {
    tracePolygon(ctx, area);
    ctx.clip("evenodd");
  }
  for (const area of outside) {
    tracePolygon(ctx, area);
    ctx.rect(-width, -height, width * 3, height * 3);
    ctx.clip("evenodd");
  }
  const r = OWN_SQUARES * square;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (let i = 0; i <= FADE_STEPS; i++) gradient.addColorStop(i / FADE_STEPS, `rgba(0,0,0,${ownClearness((r * i) / FADE_STEPS, square)})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
};

/** The fog before anyone's sight: solid, with the DM's strokes */
const paintStrokes = (ctx: CanvasRenderingContext2D, ops: FogOp[], scale: number, width: number, height: number) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.fillStyle = FOG_COLOUR;
  ctx.strokeStyle = FOG_COLOUR;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const op of ops) {
    if (op.m === "all") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillRect(0, 0, width, height);
      continue;
    }
    ctx.globalCompositeOperation = op.m === "r" ? "destination-out" : "source-over";
    ctx.beginPath();
    if (op.p.length === 2) {
      ctx.arc(op.p[0], op.p[1], op.r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineWidth = op.r * 2;
      ctx.moveTo(op.p[0], op.p[1]);
      for (let i = 2; i + 1 < op.p.length; i += 2) ctx.lineTo(op.p[i], op.p[i + 1]);
      ctx.stroke();
    }
  }
};

/** Fills what a light reaches, each distance from it as `alpha` says */
const fillLamp = (ctx: CanvasRenderingContext2D, l: Omit<Lamp, "color">, rgb: string, alpha: (d: number) => number) => {
  if (l.poly.length < 6) return;
  const gradient = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
  for (let i = 0; i <= FADE_STEPS; i++) gradient.addColorStop(i / FADE_STEPS, `rgba(${rgb},${alpha((l.r * i) / FADE_STEPS)})`);
  ctx.fillStyle = gradient;
  tracePolygon(ctx, l.poly);
  ctx.fill();
};

/** Walls as lines `width` pixels thick on a canvas drawn at `scale` */
const strokeWalls = (ctx: CanvasRenderingContext2D, walls: Wall[], scale: number, width: number) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const w of walls) {
    ctx.moveTo(w[0] * scale, w[1] * scale);
    ctx.lineTo(w[2] * scale, w[3] * scale);
  }
  ctx.stroke();
};
/** The middle of a wall is never lit, or its lit far side would show as a bright line to someone on the near one */
const WALL_CORE = 2.5;

/** Everything open to the sky round the outside lights, up to the walls and round every corner. Slow (some 10 ms), so it's kept until a wall or a light changes */
const findOutside = (starts: { x: number; y: number }[], barriers: Wall[], solid: Wall[], width: number, height: number): Outside | null => {
  const scale = Math.min(1, FOG_RES / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const lines = newCanvas(w, h);
  const spread = newCanvas(w, h);
  if (!lines || !spread) return null;
  // Thick enough to close the hairline gaps between walls
  strokeWalls(lines, barriers, scale, 3);
  const pixels = lines.getImageData(0, 0, w, h);
  const open = fillFrom(starts.map((s) => ({ x: s.x * scale, y: s.y * scale })), (i) => pixels.data[i * 4 + 3] > 60, w, h);
  for (let i = 0; i < open.length; i++) pixels.data[i * 4 + 3] = open[i] * 255;
  lines.putImageData(pixels, 0, 0);
  // A little wider, to reach the walls again and across the doorways, but never through a wall
  for (const dx of [-2, 0, 2]) for (const dy of [-2, 0, 2]) spread.drawImage(lines.canvas, dx, dy);
  spread.globalCompositeOperation = "destination-out";
  strokeWalls(spread, solid, scale, WALL_CORE);
  return {
    picture: spread.canvas,
    has: (x, y) => !!open[Math.min(h - 1, Math.max(0, Math.floor(y * scale))) * w + Math.min(w - 1, Math.max(0, Math.floor(x * scale)))],
  };
};

const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(",");

/** The dark over the map, thinned out and warmed by each light; drawn again only when a light changes */
const LightLayer: React.FC<{ width: number; height: number; lit: Lit }> = ({ width, height, lit: { lamps, sky, outside } }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const scale = Math.min(1, FOG_RES / Math.max(width, height));
  const cw = Math.max(1, Math.round(width * scale));
  const ch = Math.max(1, Math.round(height * scale));
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "copy";
    ctx.fillStyle = DARKNESS;
    ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    // Bright for the near half, then dimmer to the edge
    ctx.globalCompositeOperation = "destination-out";
    for (const l of lamps) fillLamp(ctx, l, "0,0,0", (d) => 1 - fadeCurve(d - l.r * 0.4, l.r * 0.6));
    ctx.globalCompositeOperation = "source-over";
    for (const l of lamps) fillLamp(ctx, l, rgbOf(l.color), (d) => 0.2 * (1 - fadeCurve(d, l.r)));
    // Outside: clear by day, hazy in mist; at night as dark as anywhere
    if (sky !== "night" && outside) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(outside.picture, 0, 0, cw, ch);
      const haze = sky === "mist" ? newCanvas(cw, ch) : null;
      if (haze) {
        haze.drawImage(outside.picture, 0, 0, cw, ch);
        haze.globalCompositeOperation = "source-in";
        haze.fillStyle = MIST;
        haze.fillRect(0, 0, cw, ch);
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(haze.canvas, 0, 0);
      }
    }
  }, [lamps, sky, outside, cw, ch, scale]);
  return <canvas ref={ref} width={cw} height={ch} className="pointer-events-none absolute inset-0 h-full w-full" />;
};

/**
 * The fog over the map: solid, with reveal strokes and sight cut out, hide
 * strokes painted back. The strokes and the cutoffs' fades are kept as
 * pictures, so a moving token only costs its sight polygon. In the dark
 * (`light`), what's lit is one more picture, laid over everyone's sight.
 */
const FogLayer: React.FC<{ width: number; height: number; ops: FogOp[]; sight: Sight[]; cutoffs: Cutoff[]; light: Lit | null; square: number; opacity: number }> = ({
  width,
  height,
  ops,
  sight,
  cutoffs,
  light,
  square,
  opacity,
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<{ ctx: CanvasRenderingContext2D; ops: FogOp[] } | null>(null);
  const apart = useRef<CanvasRenderingContext2D | null>(null);
  const hazy = useRef<CanvasRenderingContext2D | null>(null);
  const lit = useRef<{ ctx: CanvasRenderingContext2D; light: Lit; square: number } | null>(null);
  const fades = useRef<{ cutoffs: Cutoff[]; made: Map<string, HTMLCanvasElement> } | null>(null);
  const scale = Math.min(1, FOG_RES / Math.max(width, height));
  const cw = Math.max(1, Math.round(width * scale));
  const ch = Math.max(1, Math.round(height * scale));
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const fits = (c: CanvasRenderingContext2D | null | undefined) => !!c && c.canvas.width === cw && c.canvas.height === ch;
    if (!fits(strokes.current?.ctx) || strokes.current?.ops !== ops) {
      const base = fits(strokes.current?.ctx) ? strokes.current!.ctx : newCanvas(cw, ch);
      if (!base) return;
      paintStrokes(base, ops, scale, width, height);
      strokes.current = { ctx: base, ops };
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(strokes.current!.ctx.canvas, 0, 0);
    ctx.globalCompositeOperation = "destination-out";

    if (light && (!fits(lit.current?.ctx) || lit.current?.light !== light || lit.current.square !== square)) {
      const l = fits(lit.current?.ctx) ? lit.current!.ctx : newCanvas(cw, ch);
      if (!l) return;
      l.setTransform(1, 0, 0, 1, 0, 0);
      l.clearRect(0, 0, cw, ch);
      l.setTransform(scale, 0, 0, scale, 0, 0);
      for (const lamp of light.lamps) fillLamp(l, lamp, "0,0,0", (d) => lampClearness(d, lamp.r, square));
      if (light.sky !== "night" && light.outside) {
        // Lit by day; in mist it's up to how far away each viewer stands (below)
        l.setTransform(1, 0, 0, 1, 0, 0);
        l.globalCompositeOperation = light.sky === "day" ? "source-over" : "destination-out";
        l.drawImage(light.outside.picture, 0, 0, cw, ch);
        l.globalCompositeOperation = "source-over";
      }
      l.globalCompositeOperation = "destination-out";
      strokeWalls(l, light.walls, scale, WALL_CORE);
      l.globalCompositeOperation = "source-over";
      lit.current = { ctx: l, light, square };
    }

    // Everyone in the same cutoffs shares one fade: their sight is put together, faded once, then cut out
    const groups = new Map<string, Sight[]>();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = "black";
    for (const s of sight) {
      if (s.poly.length < 6) continue;
      if (s.fade || light) {
        const key = s.fade ? `${s.fade.key} ${s.fade.square}` : "";
        groups.set(key, [...(groups.get(key) ?? []), s]);
        continue;
      }
      tracePolygon(ctx, s.poly);
      ctx.fill();
    }
    if (fades.current?.cutoffs !== cutoffs) fades.current = { cutoffs, made: new Map() };
    for (const [key, group] of groups) {
      const made = fades.current.made;
      const id = `${key} ${cw}×${ch}`;
      let fade = made.get(id);
      if (!fade && group[0].fade) {
        const fresh = newCanvas(cw, ch);
        if (!fresh) break;
        fresh.setTransform(scale, 0, 0, scale, 0, 0);
        drawFade(fresh, group[0].fade, width, height);
        made.set(id, (fade = fresh.canvas));
      }
      if (!fits(apart.current)) apart.current = newCanvas(cw, ch);
      const a = apart.current;
      if (!a) break;
      a.setTransform(1, 0, 0, 1, 0, 0);
      a.globalCompositeOperation = "source-over";
      a.clearRect(0, 0, cw, ch);
      a.setTransform(scale, 0, 0, scale, 0, 0);
      a.fillStyle = "black";
      for (const s of group) {
        tracePolygon(a, s.poly);
        a.fill();
      }
      if (light) {
        // Only what's lit, and round each viewer what they make out in the dark
        a.setTransform(1, 0, 0, 1, 0, 0);
        a.globalCompositeOperation = "destination-in";
        a.drawImage(lit.current!.ctx.canvas, 0, 0);
        a.setTransform(scale, 0, 0, scale, 0, 0);
        a.globalCompositeOperation = "source-over";
        for (const s of group) {
          if (!s.night || s.night.length < 6) continue;
          tracePolygon(a, s.night);
          a.fill();
        }
        if (light.sky === "mist" && light.outside) {
          if (!fits(hazy.current)) hazy.current = newCanvas(cw, ch);
          const m = hazy.current;
          if (m) {
            m.setTransform(1, 0, 0, 1, 0, 0);
            m.globalCompositeOperation = "source-over";
            m.clearRect(0, 0, cw, ch);
            m.setTransform(scale, 0, 0, scale, 0, 0);
            for (const s of group) if (s.mist) fillLamp(m, s.mist, "0,0,0", (d) => mistClearness(d, s.mist!.r, square));
            m.setTransform(1, 0, 0, 1, 0, 0);
            m.globalCompositeOperation = "destination-in";
            m.drawImage(light.outside.picture, 0, 0, cw, ch);
            a.setTransform(1, 0, 0, 1, 0, 0);
            a.drawImage(m.canvas, 0, 0);
          }
        }
      }
      if (fade) {
        a.setTransform(1, 0, 0, 1, 0, 0);
        a.globalCompositeOperation = "destination-in";
        a.drawImage(fade, 0, 0);
      }
      a.setTransform(scale, 0, 0, scale, 0, 0);
      a.globalCompositeOperation = "source-over";
      for (const s of group) drawOwn(a, s, width, height);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(a.canvas, 0, 0);
    }
    ctx.globalCompositeOperation = "source-over";
  }, [ops, sight, cutoffs, light, square, cw, ch, scale, width, height]);
  return (
    <canvas
      ref={ref}
      width={cw}
      height={ch}
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={{ opacity, transition: "opacity 150ms" }}
    />
  );
};

export type CanvasApi = {
  /** The middle of what's in view, in the picture's pixels */
  centre: () => { x: number; y: number };
  fit: () => void;
  zoom: (factor: number) => void;
};

type View = { x: number; y: number; z: number };
const MIN_Z = 0.05;
const MAX_Z = 6;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const MapCanvas: React.FC<{
  /** Changing it fits the new picture to the screen */
  mapKey: string | number;
  src: string;
  width: number;
  height: number;
  grid: Grid;
  gridShown: boolean;
  walls: Wall[];
  /** Doors and windows; the DM gets a button on each to open or close it */
  openings?: Opening[];
  onToggleOpening?: (index: number) => void;
  onEraseOpening?: (index: number) => void;
  /** Outlines nobody sees out of or into: sight fades towards their sides */
  cutoffs?: Cutoff[];
  onAddCutoff?: (cutoff: Cutoff) => void;
  onEraseCutoff?: (index: number) => void;
  showWalls: boolean;
  tokens: CanvasToken[];
  canMove: boolean;
  onMove: (id: number, x: number, y: number) => void;
  selected?: number | null;
  onSelect?: (id: number | null) => void;
  tool?: Tool;
  onAddWall?: (wall: Wall) => void;
  onEraseWall?: (index: number) => void;
  fog?: CanvasFog | null;
  /** Lighting; null when it's off */
  light?: CanvasLight | null;
  /** The DM's icons on the lights: a click chooses one, a drag moves it */
  selectedLight?: number | null;
  onSelectLight?: (id: number) => void;
  onMoveLight?: (id: number, x: number, y: number) => void;
  onPaint?: (op: FogOp) => void;
  /** What's drawn round the chosen token: walking, running, throwing or shooting */
  show?: ReachView | null;
  templates?: CanvasTemplate[];
  selectedTemplate?: number | null;
  onSelectTemplate?: (id: number | null) => void;
  onTemplateChange?: (id: number, patch: Partial<Template>) => void;
  draft?: TemplateDraft | null;
  /** With the teleport tool: the size of the token that will jump, and where a click sends it */
  teleportSize?: number;
  onTeleport?: (x: number, y: number) => void;
  /** The DM's new template will be secret: not shown to the others while drawn */
  draftSecret?: boolean;
  onTemplate?: (t: Template) => void;
  /** Reports things in motion, for the others at the table */
  onLive?: (e: LiveEvent) => void;
  api?: Ref<CanvasApi>;
  className?: string;
}> = ({
  mapKey,
  src,
  width,
  height,
  grid,
  gridShown,
  walls,
  openings = NO_OPENINGS,
  onToggleOpening,
  onEraseOpening,
  cutoffs = NO_CUTOFFS,
  onAddCutoff,
  onEraseCutoff,
  showWalls,
  tokens,
  canMove,
  onMove,
  selected,
  onSelect,
  tool = "pan",
  onAddWall,
  onEraseWall,
  fog,
  light = null,
  selectedLight = null,
  onSelectLight,
  onMoveLight,
  onPaint,
  show = null,
  templates = [],
  selectedTemplate = null,
  onSelectTemplate,
  onTemplateChange,
  draft,
  draftSecret,
  teleportSize = 1,
  onTeleport,
  onTemplate,
  onLive,
  api,
  className,
}) => {
  const [area, box] = useBoxSize<HTMLDivElement>(true);

  // The view: fitted to the screen until the user pans or zooms
  const [moved, setMoved] = useState<{ key: string | number; view: View } | null>(null);
  const fitted = (): View => {
    if (!box) return { x: 0, y: 0, z: 1 };
    const z = Math.max(MIN_Z, Math.min(MAX_Z, Math.min(box.w / width, box.h / height) * 0.95));
    return { x: (box.w - width * z) / 2, y: (box.h - height * z) / 2, z };
  };
  const view = moved && moved.key === mapKey ? moved.view : fitted();
  const setView = (v: View) => setMoved({ key: mapKey, view: v });

  const zoomAt = (factor: number, sx: number, sy: number) => {
    const v = view;
    const z = Math.max(MIN_Z, Math.min(MAX_Z, v.z * factor));
    const k = z / v.z;
    setView({ z, x: sx - (sx - v.x) * k, y: sy - (sy - v.y) * k });
  };

  useImperativeHandle(api, () => ({
    centre: () => {
      const v = view;
      const w = area.current?.clientWidth ?? 0;
      const h = area.current?.clientHeight ?? 0;
      return { x: (w / 2 - v.x) / v.z, y: (h / 2 - v.y) / v.z };
    },
    fit: () => setMoved(null),
    zoom: (factor) => zoomAt(factor, (area.current?.clientWidth ?? 0) / 2, (area.current?.clientHeight ?? 0) / 2),
  }));

  /** A pointer's place in the picture's pixels */
  const toMap = (clientX: number, clientY: number) => {
    const r = area.current!.getBoundingClientRect();
    const v = view;
    return { x: (clientX - r.left - v.x) / v.z, y: (clientY - r.top - v.y) / v.z };
  };

  // Pointers down on the background: one pans, two pinch
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pan = useRef<{ sx: number; sy: number; view: View } | null>(null);
  // A press with the teleport tool: a click sends the token there, a drag only pans
  const tap = useRef<{ sx: number; sy: number } | null>(null);
  const pinch = useRef<{ dist: number; view: View; mx: number; my: number } | null>(null);

  // A token being dragged, and the wall line being drawn
  const [dragging, setDragging] = useState<{ id: number; x: number; y: number; dx: number; dy: number } | null>(null);
  const [chain, setChain] = useState<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  // A fog stroke being painted
  const [stroke, setStroke] = useState<{ m: "r" | "h"; r: number; p: number[] } | null>(null);
  const painting = tool === "reveal" || tool === "hide";
  // A template being drawn (from its origin to the pointer), or moved or turned
  const [drawn, setDrawn] = useState<{ ox: number; oy: number; px: number; py: number } | null>(null);
  // A cutoff being drawn: the corners laid so far, flat
  const [outline, setOutline] = useState<number[]>([]);
  const [tdrag, setTdrag] = useState<{ id: number; mode: "move" | "tip"; t: Template; dx: number; dy: number; changed: boolean } | null>(null);
  const g = grid.size;
  const dict = useDict().play.map;
  const t = dict.openings;
  const lightNames = dict.light.kinds;
  const block = useMemo(() => blockers(walls, openings, cutoffs), [walls, openings, cutoffs]);
  // Laying walls, doors or windows from point to point
  const laying = tool === "wall" || tool === "door" || tool === "window";
  const layAt = (e: React.PointerEvent) => {
    const p = toMap(e.clientX, e.clientY);
    if (e.altKey) return p;
    return tool === "wall" ? snapCorner(p.x, p.y, grid) : snapToWall(p.x, p.y, walls, grid);
  };

  /** A cutoff's corner: the nearest grid corner, unless Alt is held */
  const cutoffCorner = (e: React.PointerEvent) => {
    const p = toMap(e.clientX, e.clientY);
    if (e.altKey || g < 4) return p;
    return { x: grid.x + Math.round((p.x - grid.x) / g) * g, y: grid.y + Math.round((p.y - grid.y) / g) * g };
  };

  const closeOutline = () => {
    if (outline.length >= 6) onAddCutoff?.(outline);
    setOutline([]);
  };

  // Templates as they stand on screen: with the one being drawn or dragged
  const shownTemplates: (CanvasTemplate & { draft?: boolean })[] = templates.map((tp) =>
    tdrag && tdrag.id === tp.id ? { ...tp, ...tdrag.t } : tp,
  );
  if (drawn && draft) {
    shownTemplates.push({
      id: -1,
      shape: draft.shape,
      x: drawn.ox,
      y: drawn.oy,
      width: draft.width,
      ...shapeFromDrag(draft.shape, drawn.ox, drawn.oy, drawn.px, drawn.py, g),
      color: draft.color,
      label: null,
      editable: true,
      draft: true,
    });
  }

  // The party's sight: from each character's token (where it's being dragged, too), cut by the walls
  const dragX = dragging?.x;
  const dragY = dragging?.y;
  const dragId = dragging?.id;
  const sightRadius = fog?.sight ?? null;
  const dark = !!light;
  const sky = light?.sky ?? "day";
  const night = dark ? light.night : null;
  // A light being dragged by the DM
  const [ldrag, setLdrag] = useState<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  // What each light reaches: those standing on the map, and those carried. Kept until one of them changes
  const spots = light?.lights;
  const carried = tokens
    .filter((t) => t.light)
    .map((t) => (t.id === dragId ? { x: dragX!, y: dragY!, kind: t.light! } : { x: t.x, y: t.y, kind: t.light! }));
  const carriedKey = JSON.stringify(carried);
  const flames = useMemo((): Lamp[] => {
    if (!dark || !spots) return NO_LAMPS;
    const lamp = (x: number, y: number, squares: number, kind: LightKind): Lamp => ({
      x,
      y,
      r: squares * g,
      color: LIGHTS[kind].color,
      poly: sightFrom(x, y, squares * g, block.sight),
    });
    return [
      ...spots.filter((l) => l.on && l.kind !== "outside").map((l) => (l.id === ldrag?.id ? lamp(ldrag.x, ldrag.y, l.r, l.kind) : lamp(l.x, l.y, l.r, l.kind))),
      // From the text, so the list is the same one until a carried light moves
      ...(JSON.parse(carriedKey) as typeof carried).map((c) => lamp(c.x, c.y, LIGHTS[c.kind].r, c.kind)),
    ];
  }, [dark, spots, carriedKey, ldrag, g, block.sight]);
  // The outside lights, as text so that nothing else that changes finds the outside anew
  const sunsKey = JSON.stringify(
    dark ? (spots ?? []).filter((l) => l.on && l.kind === "outside").map((l) => (l.id === ldrag?.id ? { x: ldrag.x, y: ldrag.y } : { x: l.x, y: l.y })) : [],
  );
  const outside = useMemo(() => {
    const suns = JSON.parse(sunsKey) as { x: number; y: number }[];
    // Doors and windows count even when open, or the house would be outside too
    return suns.length ? findOutside(suns, [...walls, ...openings.map((o) => o.line), ...cutoffs.flatMap(cutoffSides)], block.sight, width, height) : null;
  }, [sunsKey, walls, openings, cutoffs, block.sight, width, height]);
  // The sky shining in through every open door and window between outside and inside
  const skylight = useMemo((): Lamp[] => {
    const shine = SKYLIGHT[sky];
    if (!outside || !shine) return NO_LAMPS;
    const r = shine.r * g;
    return openings
      .filter((o) => o.open)
      .flatMap(({ line: [x1, y1, x2, y2] }) => {
        const length = Math.hypot(x2 - x1, y2 - y1) || 1;
        const nx = (-(y2 - y1) / length) * g * 0.4;
        const ny = ((x2 - x1) / length) * g * 0.4;
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const one = outside.has(mx + nx, my + ny);
        if (one === outside.has(mx - nx, my - ny)) return [];
        const side = one ? -0.1 : 0.1;
        // A wide gate shines along its whole width, not only from the middle
        const n = Math.min(6, Math.max(1, Math.round(length / (2 * g))));
        return Array.from({ length: n }, (_, i): Lamp => {
          const at = (i + 0.5) / n;
          const x = x1 + (x2 - x1) * at + nx * side;
          const y = y1 + (y2 - y1) * at + ny * side;
          return { x, y, r, color: shine.color, poly: sightFrom(x, y, r, block.sight) };
        });
      });
  }, [outside, sky, openings, block.sight, g]);
  const lamps = useMemo(() => (skylight.length ? [...flames, ...skylight] : flames), [flames, skylight]);
  const mist = sky === "mist" && outside && light ? light.mist : null;
  const allLit = useMemo((): Lit | null => (dark ? { lamps, sky, outside, walls: block.sight } : null), [dark, lamps, sky, outside, block.sight]);
  const lit = dark
    ? (x: number, y: number, viewer: Sight) => {
        if (sky !== "night" && outside?.has(x, y)) {
          const m = viewer.mist;
          return sky === "day" || (!!m && inPolygon(x, y, m.poly) && mistClearness(Math.hypot(x - m.x, y - m.y), m.r, g) >= 0.5);
        }
        return isLit(x, y, lamps, g);
      }
    : undefined;

  const sight = useMemo(
    () =>
      sightRadius
        ? tokens
            .filter((t) => t.character || t.sight)
            .map((t) => (t.id === dragId && dragX !== undefined && dragY !== undefined ? { ...t, x: dragX, y: dragY } : t))
            .map((t): Sight => ({
              ...(mist && { mist: { x: t.x, y: t.y, r: Math.min(mist, sightRadius), poly: sightFrom(t.x, t.y, Math.min(mist, sightRadius), block.sight) } }),
              poly: sightFrom(t.x, t.y, sightRadius, block.sight), fade: fadeFrom(t.x, t.y, sightRadius, cutoffs, g), ...(night && { night: sightFrom(t.x, t.y, Math.min(night, sightRadius), block.sight) }) }))
        : [],
    [sightRadius, night, mist, tokens, block.sight, cutoffs, g, dragId, dragX, dragY],
  );
  const baseOps = fog?.ops;
  const fogOps = useMemo(() => (baseOps ? (stroke ? addFogOp(baseOps, stroke) : baseOps) : []), [baseOps, stroke]);

  /** Whether a point is out of the fog for the players (always, with no fog) */
  const inSight = (x: number, y: number) => !fog || isRevealed(x, y, fogOps, sight, lit);
  const draftColour = draft?.color ?? "#ffffff";

  // The chosen token's reach: walking, and running (twice as far); from where it stood before a drag.
  // None for a creature the fog hides: its squares would show past the fog's edge
  const chosenToken = show ? tokens.find((t) => t.id === selected) : undefined;
  const reachFrom = chosenToken?.home ?? chosenToken;
  const reachHidden = !!chosenToken && !!reachFrom && !!fog?.hideTokens && !chosenToken.character && !chosenToken.sight && !inSight(reachFrom.x, reachFrom.y);
  const reachX = reachHidden ? undefined : reachFrom?.x;
  const reachY = reachHidden ? undefined : reachFrom?.y;
  const reachSpeed = chosenToken?.speed ?? 0;
  // Running alone still marks the squares it walks: they're part of the way
  const reachSteps = show?.run ? reachSpeed * 2 : show?.walk ? reachSpeed : 0;
  const reachCells = useMemo(
    () => (reachX === undefined || reachY === undefined || reachSteps <= 0 ? [] : reach(reachX, reachY, reachSteps, grid, block.walk, width, height)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the grid's numbers, not the object
    [reachX, reachY, reachSteps, grid.size, grid.x, grid.y, block.walk, width, height],
  );

  // How far it throws or shoots, from where it is right now, stopped by the walls.
  // Half a square more, so a square counts when its middle is in range
  const aimAt = dragging && dragging.id === chosenToken?.id ? dragging : chosenToken;
  const aimHidden = reachHidden || (!!aimAt && !!chosenToken && !!fog?.hideTokens && !chosenToken.character && !chosenToken.sight && !inSight(aimAt.x, aimAt.y));
  const aimX = aimHidden ? undefined : aimAt?.x;
  const aimY = aimHidden ? undefined : aimAt?.y;
  const normal = show?.range?.normal ?? 0;
  const long = show?.range?.long ?? 0;
  const ranges = useMemo(
    () =>
      aimX === undefined || aimY === undefined
        ? []
        : [long > normal ? long : 0, normal].map((m) => (m > 0 ? sightPolygon(aimX, aimY, (m + 0.5) * g, block.sight) : [])),
    [aimX, aimY, normal, long, g, block.sight],
  );

  const local = (e: React.PointerEvent) => {
    const r = area.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onBackgroundDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;
    area.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), view: view, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      pan.current = null;
      tap.current = null;
      setChain(null);
      // The first finger laid a corner: it wasn't meant to
      if (tool === "cut") setOutline(outline.slice(0, -2));
      return;
    }
    // Right-click takes back a cutoff's last corner
    if (e.button === 2 && tool === "cut" && outline.length) {
      setOutline(outline.slice(0, -2));
      return;
    }
    // Right-click ends a wall line; the middle or right button always pans
    if (e.button === 2 && chain) {
      setChain(null);
      return;
    }
    const drawing = e.button === 0 ? tool : "pan";
    if (laying && drawing !== "pan") {
      const at = layAt(e);
      const drew = !!chain && (chain.x !== at.x || chain.y !== at.y);
      if (chain && drew) onAddWall?.([chain.x, chain.y, at.x, at.y]);
      // A wall goes on from there; a door or a window is done
      setChain(drew && tool !== "wall" ? null : at);
      return;
    }
    if (drawing === "cut") {
      const p = cutoffCorner(e);
      const close = (i: number) => Math.hypot(outline[i] - p.x, outline[i + 1] - p.y) < 10 / view.z;
      // Back at the first corner closes it; the second click of a double-click lays nothing
      if (outline.length >= 6 && close(0)) closeOutline();
      else if (!outline.length || !close(outline.length - 2)) setOutline([...outline, p.x, p.y]);
      return;
    }
    if (drawing === "template" && draft) {
      const p = toMap(e.clientX, e.clientY);
      const o = snapHalf(p.x, p.y, grid, e.altKey);
      setDrawn({ ox: o.x, oy: o.y, px: o.x, py: o.y });
      return;
    }
    if ((drawing === "reveal" || drawing === "hide") && fog) {
      const p = toMap(e.clientX, e.clientY);
      setStroke({ m: drawing === "reveal" ? "r" : "h", r: Math.round(fog.brush), p: [Math.round(p.x), Math.round(p.y)] });
      return;
    }
    if (drawing === "erase") {
      const p = toMap(e.clientX, e.clientY);
      let best = -1;
      let bestOpening = -1;
      let bestD = 12 / view.z;
      walls.forEach((w, i) => {
        const d = distanceToWall(p.x, p.y, w);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      openings.forEach((o, i) => {
        const d = distanceToWall(p.x, p.y, o.line);
        if (d < bestD) {
          bestD = d;
          bestOpening = i;
        }
      });
      // A cutoff by its sides, when no wall is nearer
      let bestCutoff = -1;
      cutoffs.forEach((c, i) => {
        const d = Math.min(...cutoffSides(c).map((side) => distanceToWall(p.x, p.y, side)));
        if (d < bestD) {
          bestD = d;
          bestCutoff = i;
        }
      });
      if (bestCutoff >= 0) onEraseCutoff?.(bestCutoff);
      else if (bestOpening >= 0) onEraseOpening?.(bestOpening);
      else if (best >= 0) onEraseWall?.(best);
      return;
    }
    const l = local(e);
    if (tool === "teleport") {
      tap.current = e.button === 0 ? { sx: l.x, sy: l.y } : null;
    } else {
      onSelect?.(null);
      onSelectTemplate?.(null);
    }
    pan.current = { sx: l.x, sy: l.y, view: view };
  };

  const onMoveAny = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, local(e));
    if (drawn) {
      const p = toMap(e.clientX, e.clientY);
      setDrawn({ ...drawn, px: p.x, py: p.y });
      if (draft && onLive)
        onLive({
          kind: "template",
          id: null,
          t: { shape: draft.shape, x: drawn.ox, y: drawn.oy, width: draft.width, ...shapeFromDrag(draft.shape, drawn.ox, drawn.oy, p.x, p.y, g) },
          color: draftColour,
          secret: !!draftSecret,
        });
      return;
    }
    if (tdrag) {
      const p = toMap(e.clientX, e.clientY);
      let next: Template;
      if (tdrag.mode === "move") {
        const at = snapHalf(p.x - tdrag.dx, p.y - tdrag.dy, grid, e.altKey);
        next = { ...tdrag.t, x: at.x, y: at.y };
      } else {
        next = { ...tdrag.t, ...shapeFromDrag(tdrag.t.shape, tdrag.t.x, tdrag.t.y, p.x, p.y, g) };
      }
      setTdrag({ ...tdrag, t: next, changed: true });
      const src = templates.find((x) => x.id === tdrag.id);
      onLive?.({ kind: "template", id: tdrag.id, t: next, color: src?.color ?? "#ffffff", secret: !!src?.secret });
      return;
    }
    if (dragging) {
      const p = toMap(e.clientX, e.clientY);
      const x = p.x - dragging.dx;
      const y = p.y - dragging.dy;
      setDragging({ ...dragging, x, y });
      const t = tokens.find((tk) => tk.id === dragging.id);
      if (!t?.hidden) onLive?.({ kind: "token", id: dragging.id, x, y, hidden: !!t && !t.character && !t.sight && !inSight(x, y) });
      return;
    }
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const { dist, view: v0, mx, my } = pinch.current;
      const z = Math.max(MIN_Z, Math.min(MAX_Z, (v0.z * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, dist)));
      const nx = (a.x + b.x) / 2;
      const ny = (a.y + b.y) / 2;
      const k = z / v0.z;
      setView({ z, x: nx - (mx - v0.x) * k, y: ny - (my - v0.y) * k });
      return;
    }
    if (pan.current) {
      const l = local(e);
      const { sx, sy, view: v0 } = pan.current;
      // Still a click until it has moved a little
      if (tap.current) {
        if (Math.hypot(l.x - sx, l.y - sy) < 6) return;
        tap.current = null;
        setHover(null);
      }
      setView({ ...v0, x: v0.x + l.x - sx, y: v0.y + l.y - sy });
      return;
    }
    if (painting) {
      const p = toMap(e.clientX, e.clientY);
      setHover(p);
      if (stroke) {
        const next = { ...stroke, p: extendStroke(stroke.p, p.x, p.y, stroke.r) };
        setStroke(next);
        onLive?.({ kind: "stroke", op: next });
      }
      return;
    }
    if (tool === "teleport") {
      const p = toMap(e.clientX, e.clientY);
      setHover(snapToken(p.x, p.y, teleportSize, grid));
      return;
    }
    if (tool === "cut" && outline.length) setHover(cutoffCorner(e));
    if (laying && chain) setHover(layAt(e));
  };

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) pan.current = null;
    if (tap.current) {
      tap.current = null;
      if (tool === "teleport" && e.type === "pointerup") {
        const p = toMap(e.clientX, e.clientY);
        const at = snapToken(p.x, p.y, teleportSize, grid);
        setHover(null);
        onTeleport?.(at.x, at.y);
        return;
      }
    }
    if (stroke) {
      onPaint?.(stroke);
      onLive?.({ kind: "stroke-end", op: stroke });
      setStroke(null);
    }
    if (drawn && draft) {
      const made = shapeFromDrag(draft.shape, drawn.ox, drawn.oy, drawn.px, drawn.py, g);
      // A click without a drag lays nothing
      if (Math.hypot(drawn.px - drawn.ox, drawn.py - drawn.oy) >= g / 3)
        onTemplate?.({ shape: draft.shape, x: drawn.ox, y: drawn.oy, width: draft.width, ...made });
      // The draft's preview goes; the saved template takes its place
      onLive?.({ kind: "template-end", id: null, t: null, secret: !!draftSecret });
      setDrawn(null);
    }
    if (tdrag) {
      if (tdrag.changed) {
        const { x, y, angle, size } = tdrag.t;
        onTemplateChange?.(tdrag.id, tdrag.mode === "move" ? { x, y } : { angle, size });
        onLive?.({ kind: "template-end", id: tdrag.id, t: tdrag.t, secret: !!templates.find((x) => x.id === tdrag.id)?.secret });
      }
      setTdrag(null);
    }
    if (dragging) {
      const t = tokens.find((x) => x.id === dragging.id);
      if (t) {
        const at = snapToken(dragging.x, dragging.y, t.size, grid);
        if (at.x !== t.x || at.y !== t.y) onMove(t.id, at.x, at.y);
        if (!t.hidden) onLive?.({ kind: "token-end", id: t.id, x: at.x, y: at.y, hidden: !t.character && !t.sight && !inSight(at.x, at.y) });
      }
      setDragging(null);
    }
  };

  const onTokenDown = (e: React.PointerEvent, t: CanvasToken) => {
    if (tool !== "pan" || e.button !== 0) return;
    e.stopPropagation();
    onSelect?.(t.id);
    onSelectTemplate?.(null);
    if (!(t.movable ?? canMove)) return;
    area.current?.setPointerCapture(e.pointerId);
    const p = toMap(e.clientX, e.clientY);
    setDragging({ id: t.id, x: t.x, y: t.y, dx: p.x - t.x, dy: p.y - t.y });
  };

  const onTemplateDown = (e: React.PointerEvent, tp: CanvasTemplate, mode: "move" | "tip") => {
    if (tool !== "pan" || e.button !== 0) return;
    e.stopPropagation();
    onSelectTemplate?.(tp.id);
    onSelect?.(null);
    if (!tp.editable) return;
    area.current?.setPointerCapture(e.pointerId);
    const p = toMap(e.clientX, e.clientY);
    setTdrag({ id: tp.id, mode, t: tp, dx: p.x - tp.x, dy: p.y - tp.y, changed: false });
  };

  const { xs, ys } = gridShown ? gridLines(width, height, grid) : { xs: [], ys: [] };
  // Creatures in the fog are hidden from players; the party's own tokens never are
  const visibleTokens =
    fog?.hideTokens && fog.opacity >= 1
      ? tokens.filter((t) => t.character || t.sight || isRevealed(t.x, t.y, fogOps, sight, lit))
      : tokens;
  const lineWidth = 1;

  return (
    <div
      ref={area}
      className={twMerge(
        "relative h-full w-full touch-none overflow-hidden select-none",
        laying || tool === "cut" || tool === "template" || tool === "teleport" ? "cursor-crosshair" : tool === "erase" ? "cursor-cell" : painting ? "cursor-none" : "cursor-grab active:cursor-grabbing",
        className,
      )}
      onPointerDown={onBackgroundDown}
      onPointerMove={onMoveAny}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerLeave={() => setHover(null)}
      onDoubleClick={() => {
        setChain(null);
        if (tool === "cut") closeOutline();
      }}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        setChain(null);
        setOutline([]);
      }}
      tabIndex={-1}
      onWheel={(e) => {
        const r = area.current!.getBoundingClientRect();
        zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
      }}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width, height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a big map picture from storage, at its own size */}
        <img src={src} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full max-w-none" />
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 overflow-visible">
          {xs.map((x) => (
            <line key={`x${x}`} x1={x} y1={0} x2={x} y2={height} className="stroke-black/45" strokeWidth={lineWidth} vectorEffect="non-scaling-stroke" />
          ))}
          {ys.map((y) => (
            <line key={`y${y}`} x1={0} y1={y} x2={width} y2={y} className="stroke-black/45" strokeWidth={lineWidth} vectorEffect="non-scaling-stroke" />
          ))}
          {reachCells.map((c) => (
            <rect
              key={`r${c.i},${c.j}`}
              x={grid.x + c.i * g}
              y={grid.y + c.j * g}
              width={g}
              height={g}
              fill={c.d <= reachSpeed ? "rgba(56,189,248,0.32)" : "rgba(56,189,248,0.16)"}
              stroke={c.d <= reachSpeed ? "rgba(56,189,248,0.6)" : "rgba(56,189,248,0.4)"}
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {ranges.map(
            (poly, i) =>
              poly.length >= 6 && (
                <polygon
                  key={i ? "normal" : "long"}
                  points={poly.join(" ")}
                  fill={i ? "rgba(251,146,60,0.16)" : "rgba(251,146,60,0.07)"}
                  stroke="rgb(251,146,60)"
                  strokeOpacity={i ? 0.9 : 0.6}
                  strokeWidth={2}
                  strokeDasharray={i ? undefined : "8 6"}
                  vectorEffect="non-scaling-stroke"
                />
              ),
          )}
          {showWalls &&
            walls.map((w, i) => (
              <g key={i}>
                <line x1={w[0]} y1={w[1]} x2={w[2]} y2={w[3]} stroke="black" strokeOpacity={0.6} strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                <line x1={w[0]} y1={w[1]} x2={w[2]} y2={w[3]} stroke="#f59e0b" strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          {showWalls &&
            openings.map((o, i) => (
              <g key={`o${i}`}>
                <line x1={o.line[0]} y1={o.line[1]} x2={o.line[2]} y2={o.line[3]} stroke="black" strokeOpacity={0.6} strokeWidth={8} vectorEffect="non-scaling-stroke" />
                <line
                  x1={o.line[0]}
                  y1={o.line[1]}
                  x2={o.line[2]}
                  y2={o.line[3]}
                  stroke={OPENING_COLOUR[o.kind]}
                  strokeWidth={5}
                  strokeDasharray={o.open ? "4 5" : undefined}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            ))}
          {showWalls &&
            cutoffs.map((c, i) => (
              <g key={`c${i}`} fill="none" stroke={CUTOFF_COLOUR} strokeLinejoin="round">
                {/* The band where sight fades, on either side */}
                <polygon points={c.join(" ")} strokeOpacity={0.14} strokeWidth={FADE_SQUARES * 2 * g} />
                <polygon points={c.join(" ")} strokeWidth={3} strokeDasharray="12 6" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          {tool === "cut" && outline.length > 0 && (
            <>
              <polyline
                points={[...outline, ...(hover ? [hover.x, hover.y] : [])].join(" ")}
                fill="none"
                stroke={CUTOFF_COLOUR}
                strokeWidth={3}
                strokeDasharray="12 6"
                vectorEffect="non-scaling-stroke"
              />
              {/* The first corner, to click again and close it */}
              <circle cx={outline[0]} cy={outline[1]} r={7 / view.z} fill={CUTOFF_COLOUR} stroke="white" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            </>
          )}
          {laying && chain && (
            <>
              {hover && (
                <line x1={chain.x} y1={chain.y} x2={hover.x} y2={hover.y} stroke="#f59e0b" strokeDasharray="6 4" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              )}
              <circle cx={chain.x} cy={chain.y} r={5 / view.z} fill="#f59e0b" />
            </>
          )}
        </svg>
        {allLit && <LightLayer width={width} height={height} lit={allLit} />}
        {fog && <FogLayer width={width} height={height} ops={fogOps} sight={sight} cutoffs={cutoffs} light={allLit} square={g} opacity={fog.opacity} />}
        {tool === "teleport" && hover && (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 overflow-visible">
            <circle
              cx={hover.x}
              cy={hover.y}
              r={(teleportSize * g) / 2}
              fill="rgba(255,255,255,0.2)"
              stroke="white"
              strokeWidth={2}
              strokeDasharray="6 4"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        {painting && hover && fog && (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 overflow-visible">
            <circle
              cx={hover.x}
              cy={hover.y}
              r={fog.brush}
              fill={tool === "reveal" ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.25)"}
              stroke="white"
              strokeWidth={1.5}
              strokeDasharray={tool === "hide" ? "5 4" : undefined}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        {shownTemplates.length > 0 && (
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 overflow-visible">
            {shownTemplates.map((tp) => {
              const chosen = !tp.ghost && (tp.id === selectedTemplate || tp.draft || tdrag?.id === tp.id);
              const still = tp.draft || tp.ghost;
              const tip = templateTip(tp, g);
              const tipLen = Math.hypot(tip.x - tp.x, tip.y - tp.y) || 1;
              const tipDir = { x: (tip.x - tp.x) / tipLen, y: (tip.y - tp.y) / tipLen };
              const metres = tp.shape === "line" && tp.width !== 1 ? `${tp.size} × ${tp.width} m` : `${tp.size} m`;
              return (
                <g key={tp.ghost ? `ghost-${tp.id}` : tp.id}>
                  <path
                    d={templatePath(tp, g)}
                    fill={tp.color}
                    fillOpacity={tp.secret ? 0.12 : 0.22}
                    stroke={tp.color}
                    strokeWidth={chosen ? 3 : 2}
                    strokeDasharray={tp.secret ? "8 5" : undefined}
                    vectorEffect="non-scaling-stroke"
                    pointerEvents={tool === "pan" && !still ? "visiblePainted" : "none"}
                    className={tool === "pan" && !still ? (tp.editable ? "cursor-move" : "cursor-pointer") : undefined}
                    onPointerDown={(e) => onTemplateDown(e, tp, "move")}
                  />
                  {(tp.shape === "cone" || tp.shape === "line") && (
                    <line x1={tp.x} y1={tp.y} x2={tip.x} y2={tip.y} stroke={tp.color} strokeOpacity={0.6} strokeWidth={1} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                  )}
                  <circle cx={tp.x} cy={tp.y} r={4 / view.z} fill={tp.color} />
                  {chosen && tp.editable && !tp.draft && (
                    <circle
                      cx={tip.x}
                      cy={tip.y}
                      r={8 / view.z}
                      fill="white"
                      stroke={tp.color}
                      strokeWidth={3}
                      vectorEffect="non-scaling-stroke"
                      pointerEvents={tool === "pan" ? "all" : "none"}
                      className="cursor-crosshair"
                      onPointerDown={(e) => onTemplateDown(e, tp, "tip")}
                    />
                  )}
                  {(chosen || tp.ghost || tp.label) && (
                    <text
                      // Past the far end, clear of the handle: the origin is usually under a token
                      x={tip.x + (tipDir.x * 22) / view.z}
                      y={tip.y + (tipDir.y * 22) / view.z}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={13 / view.z}
                      fontWeight={700}
                      fill="white"
                      stroke="black"
                      strokeWidth={3 / view.z}
                      paintOrder="stroke"
                      className="font-sans"
                    >
                      {[tp.label, (chosen || tp.ghost) && metres].filter(Boolean).join(" · ")}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        {/* Doors and windows, for the DM to open and close */}
        {onToggleOpening &&
          openings.map((o, i) => {
            const size = Math.max(g * 0.4, 20 / view.z);
            const label = t[o.kind][o.open ? "close" : "open"];
            return (
              <button
                key={i}
                type="button"
                title={label}
                aria-label={label}
                onPointerDown={(e) => tool === "pan" && e.button === 0 && e.stopPropagation()}
                onClick={() => onToggleOpening(i)}
                className={twMerge(
                  "absolute flex items-center justify-center rounded-full bg-zinc-900 p-0 shadow-lg hover:bg-zinc-700",
                  o.open && "bg-zinc-900/60",
                  tool !== "pan" && "pointer-events-none",
                )}
                style={{
                  left: (o.line[0] + o.line[2] - size) / 2,
                  top: (o.line[1] + o.line[3] - size) / 2,
                  width: size,
                  height: size,
                  color: OPENING_COLOUR[o.kind],
                  border: `${size * 0.07}px ${o.open ? "dashed" : "solid"} ${OPENING_COLOUR[o.kind]}`,
                }}
              >
                <OpeningIcon opening={o} />
              </button>
            );
          })}
        {onSelectLight &&
          spots?.map((l) => {
            const at = ldrag?.id === l.id ? ldrag : l;
            const size = Math.max(g * 0.55, 18 / view.z);
            const Icon = l.kind === "outside" ? SKY_ICONS[sky] : LIGHT_ICONS[l.kind];
            const place = (e: React.PointerEvent) => {
              const p = toMap(e.clientX, e.clientY);
              return e.altKey ? p : snapToken(p.x, p.y, 1, grid);
            };
            return (
              <button
                key={`light-${l.id}`}
                type="button"
                title={lightNames[l.kind]}
                aria-label={lightNames[l.kind]}
                onPointerDown={(e) => {
                  if (tool !== "pan" || e.button !== 0) return;
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setLdrag({ id: l.id, x: l.x, y: l.y, moved: false });
                }}
                onPointerMove={(e) => {
                  if (ldrag?.id !== l.id) return;
                  const p = place(e);
                  if (p.x !== ldrag.x || p.y !== ldrag.y) setLdrag({ id: l.id, ...p, moved: true });
                }}
                onPointerUp={(e) => {
                  if (ldrag?.id !== l.id) return;
                  e.stopPropagation();
                  if (ldrag.moved) onMoveLight?.(l.id, ldrag.x, ldrag.y);
                  onSelectLight(l.id);
                  setLdrag(null);
                }}
                onPointerCancel={() => setLdrag(null)}
                className={twMerge(
                  "absolute flex items-center justify-center rounded-full border border-black/50 bg-zinc-900/80 p-0 hover:bg-zinc-800",
                  tool === "pan" ? "cursor-grab active:cursor-grabbing" : "pointer-events-none",
                  !l.on && "opacity-60 grayscale",
                )}
                style={{
                  left: at.x - size / 2,
                  top: at.y - size / 2,
                  width: size,
                  height: size,
                  color: LIGHTS[l.kind].color,
                  outline: selectedLight === l.id ? `${size * 0.08}px solid white` : undefined,
                }}
              >
                <Icon className="h-[70%] w-[70%]" aria-hidden />
              </button>
            );
          })}
        {visibleTokens.map((t) => {
          const at = dragging?.id === t.id ? dragging : t;
          const hit = shownTemplates.find((tp) => inTemplate(tp, at.x, at.y, g));
          // How far it has gone: while I drag it, or while someone else drags the one that's chosen
          const walked =
            dragging?.id === t.id
              ? squaresBetween(t.x, t.y, dragging.x, dragging.y, grid)
              : t.home && selected === t.id
                ? squaresBetween(t.home.x, t.home.y, t.x, t.y, grid)
                : null;
          const d = t.size * grid.size;
          const ring = Math.max(2, d * 0.06);
          return (
            <div
              key={t.id}
              onPointerDown={(e) => onTokenDown(e, t)}
              title={t.name}
              className={twMerge(
                "group absolute rounded-full",
                tool === "pan" && (canMove ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"),
                tool !== "pan" && "pointer-events-none",
                dragging?.id === t.id && "z-10 opacity-90",
                t.movedBy && "z-10 opacity-75 transition-[left,top] duration-75 ease-linear",
              )}
              style={{ left: at.x - d / 2, top: at.y - d / 2, width: d, height: d }}
            >
              <div
                className={twMerge("h-full w-full overflow-hidden rounded-full bg-zinc-800 shadow-[0_2px_8px_rgba(0,0,0,0.6)]", t.hidden && "opacity-50")}
                style={{
                  border: `${ring}px ${t.hidden ? "dashed" : t.character ? "double" : "solid"} ${t.color}`,
                  outline: selected === t.id ? `${ring}px solid white` : undefined,
                  outlineOffset: selected === t.id ? ring / 2 : undefined,
                  boxShadow: hit ? `0 0 0 ${ring * 1.5}px ${hit.color}, 0 0 ${d * 0.4}px ${hit.color}` : undefined,
                }}
              >
                {t.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a token's small picture
                  <img src={t.image} alt="" draggable={false} className="parchment pointer-events-none h-full w-full object-cover object-top" />
                ) : (
                  <span
                    className="flex h-full w-full items-center justify-center font-sans font-bold text-white"
                    style={{ fontSize: d * 0.34, background: t.color }}
                  >
                    {initials(t.name)}
                  </span>
                )}
              </div>
              {t.hidden && (
                <span
                  className="pointer-events-none absolute top-0 right-0 flex items-center justify-center rounded-full bg-zinc-900 text-sky-300"
                  style={{ width: Math.max(14, d * 0.36), height: Math.max(14, d * 0.36), fontSize: Math.max(9, d * 0.22) }}
                >
                  <FaEyeSlash aria-hidden />
                </span>
              )}
              <span
                className={twMerge(
                  "pointer-events-none absolute top-full left-1/2 -translate-x-1/2 rounded-md bg-black/75 px-1.5 font-sans font-semibold whitespace-nowrap text-white opacity-0 group-hover:opacity-100",
                  selected === t.id && "opacity-100",
                )}
                style={{ fontSize: Math.max(9, grid.size * 0.2), marginTop: ring }}
              >
                {t.name}
              </span>
              {t.movedBy && walked === null && (
                <span
                  className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 rounded-md bg-zinc-900/85 px-1.5 font-sans font-semibold whitespace-nowrap text-zinc-100"
                  style={{ fontSize: Math.max(10, grid.size * 0.22), marginBottom: ring * 2 }}
                >
                  {t.movedBy}
                </span>
              )}
              {walked !== null && (
                <span
                  className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 rounded-md bg-sky-500 px-1.5 font-sans font-bold whitespace-nowrap text-white"
                  style={{ fontSize: Math.max(10, grid.size * 0.24), marginBottom: ring * 2 }}
                >
                  {walked} m
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MapCanvas;
