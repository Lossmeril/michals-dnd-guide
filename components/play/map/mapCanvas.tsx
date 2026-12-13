"use client";

// A map on screen: the picture, the grid over it, the walls (for the DM) and
// the tokens. Everything is laid out in the picture's own pixels and the whole
// layer is moved and scaled with one transform, so the map can be as big as
// it likes. Drag empty space to pan, the wheel or two fingers to zoom; drag a
// token to move it (it snaps to the grid when let go). In the editor the same
// canvas draws and erases walls; at the table the DM paints the fog with it.
//
// The fog is a small canvas stretched over the map (soft at the edges for
// free): black, with the DM's reveal strokes and the party's sight cut out.
// Players see it solid and lose sight of creatures in it; the DM can see
// through it.

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from "react";
import { twMerge } from "tailwind-merge";
import { useBoxSize } from "@/lib/hooks/useBoxSize";
import { distanceToWall, gridLines, snapCorner, snapToken, type Grid, type Wall } from "@/lib/rules/maps";
import { addFogOp, extendStroke, isRevealed, sightPolygon, type FogOp } from "@/lib/rules/fog";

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
};

export type Tool = "pan" | "wall" | "erase" | "reveal" | "hide";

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

const FOG_COLOUR = "#0b0b0f";
/** The fog's longest side, in canvas pixels; stretched over the map, which also softens its edges */
const FOG_RES = 1024;

/** The fog over the map: solid, with reveal strokes and sight cut out, hide strokes painted back */
const FogLayer: React.FC<{ width: number; height: number; ops: FogOp[]; sight: number[][]; opacity: number }> = ({
  width,
  height,
  ops,
  sight,
  opacity,
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const scale = Math.min(1, FOG_RES / Math.max(width, height));
  const cw = Math.max(1, Math.round(width * scale));
  const ch = Math.max(1, Math.round(height * scale));
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = FOG_COLOUR;
    ctx.strokeStyle = FOG_COLOUR;
    ctx.fillRect(0, 0, cw, ch);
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
    ctx.globalCompositeOperation = "destination-out";
    for (const poly of sight) {
      if (poly.length < 6) continue;
      ctx.beginPath();
      ctx.moveTo(poly[0], poly[1]);
      for (let i = 2; i + 1 < poly.length; i += 2) ctx.lineTo(poly[i], poly[i + 1]);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }, [ops, sight, cw, ch, scale, width, height]);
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
  onPaint?: (op: FogOp) => void;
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
  onPaint,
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
  const pinch = useRef<{ dist: number; view: View; mx: number; my: number } | null>(null);

  // A token being dragged, and the wall line being drawn
  const [dragging, setDragging] = useState<{ id: number; x: number; y: number; dx: number; dy: number } | null>(null);
  const [chain, setChain] = useState<{ x: number; y: number } | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  // A fog stroke being painted
  const [stroke, setStroke] = useState<{ m: "r" | "h"; r: number; p: number[] } | null>(null);
  const painting = tool === "reveal" || tool === "hide";

  // The party's sight: from each character's token (where it's being dragged, too), cut by the walls
  const dragX = dragging?.x;
  const dragY = dragging?.y;
  const dragId = dragging?.id;
  const sightRadius = fog?.sight ?? null;
  const sight = useMemo(
    () =>
      sightRadius
        ? tokens
            .filter((t) => t.character)
            .map((t) => (t.id === dragId && dragX !== undefined && dragY !== undefined ? { ...t, x: dragX, y: dragY } : t))
            .map((t) => sightPolygon(t.x, t.y, sightRadius, walls))
        : [],
    [sightRadius, tokens, walls, dragId, dragX, dragY],
  );
  const baseOps = fog?.ops;
  const fogOps = useMemo(() => (baseOps ? (stroke ? addFogOp(baseOps, stroke) : baseOps) : []), [baseOps, stroke]);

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
      setChain(null);
      return;
    }
    // Right-click ends a wall line; the middle or right button always pans
    if (e.button === 2 && chain) {
      setChain(null);
      return;
    }
    const drawing = e.button === 0 ? tool : "pan";
    if (drawing === "wall") {
      const p = toMap(e.clientX, e.clientY);
      const at = e.altKey ? p : snapCorner(p.x, p.y, grid);
      if (chain && (chain.x !== at.x || chain.y !== at.y)) onAddWall?.([chain.x, chain.y, at.x, at.y]);
      setChain(at);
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
      let bestD = 12 / view.z;
      walls.forEach((w, i) => {
        const d = distanceToWall(p.x, p.y, w);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      });
      if (best >= 0) onEraseWall?.(best);
      return;
    }
    onSelect?.(null);
    const l = local(e);
    pan.current = { sx: l.x, sy: l.y, view: view };
  };

  const onMoveAny = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, local(e));
    if (dragging) {
      const p = toMap(e.clientX, e.clientY);
      setDragging({ ...dragging, x: p.x - dragging.dx, y: p.y - dragging.dy });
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
      setView({ ...v0, x: v0.x + l.x - sx, y: v0.y + l.y - sy });
      return;
    }
    if (painting) {
      const p = toMap(e.clientX, e.clientY);
      setHover(p);
      if (stroke) setStroke({ ...stroke, p: extendStroke(stroke.p, p.x, p.y, stroke.r) });
      return;
    }
    if (tool === "wall" && chain) {
      const p = toMap(e.clientX, e.clientY);
      setHover(e.altKey ? p : snapCorner(p.x, p.y, grid));
    }
  };

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) pan.current = null;
    if (stroke) {
      onPaint?.(stroke);
      setStroke(null);
    }
    if (dragging) {
      const t = tokens.find((x) => x.id === dragging.id);
      if (t) {
        const at = snapToken(dragging.x, dragging.y, t.size, grid);
        if (at.x !== t.x || at.y !== t.y) onMove(t.id, at.x, at.y);
      }
      setDragging(null);
    }
  };

  const onTokenDown = (e: React.PointerEvent, t: CanvasToken) => {
    if (tool !== "pan" || e.button !== 0) return;
    e.stopPropagation();
    onSelect?.(t.id);
    if (!canMove) return;
    area.current?.setPointerCapture(e.pointerId);
    const p = toMap(e.clientX, e.clientY);
    setDragging({ id: t.id, x: t.x, y: t.y, dx: p.x - t.x, dy: p.y - t.y });
  };

  const { xs, ys } = gridShown ? gridLines(width, height, grid) : { xs: [], ys: [] };
  // Creatures in the fog are hidden from players; the party's own tokens never are
  const visibleTokens =
    fog?.hideTokens && fog.opacity >= 1
      ? tokens.filter((t) => t.character || isRevealed(t.x, t.y, fog.ops, sight))
      : tokens;
  const lineWidth = 1;

  return (
    <div
      ref={area}
      className={twMerge(
        "relative h-full w-full touch-none overflow-hidden select-none",
        tool === "wall" ? "cursor-crosshair" : tool === "erase" ? "cursor-cell" : painting ? "cursor-none" : "cursor-grab active:cursor-grabbing",
        className,
      )}
      onPointerDown={onBackgroundDown}
      onPointerMove={onMoveAny}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerLeave={() => setHover(null)}
      onDoubleClick={() => setChain(null)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => e.key === "Escape" && setChain(null)}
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
          {showWalls &&
            walls.map((w, i) => (
              <g key={i}>
                <line x1={w[0]} y1={w[1]} x2={w[2]} y2={w[3]} stroke="black" strokeOpacity={0.6} strokeWidth={6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                <line x1={w[0]} y1={w[1]} x2={w[2]} y2={w[3]} stroke="#f59e0b" strokeWidth={3} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
          {tool === "wall" && chain && (
            <>
              {hover && (
                <line x1={chain.x} y1={chain.y} x2={hover.x} y2={hover.y} stroke="#f59e0b" strokeDasharray="6 4" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              )}
              <circle cx={chain.x} cy={chain.y} r={5 / view.z} fill="#f59e0b" />
            </>
          )}
        </svg>
        {fog && <FogLayer width={width} height={height} ops={fogOps} sight={sight} opacity={fog.opacity} />}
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
        {visibleTokens.map((t) => {
          const at = dragging?.id === t.id ? dragging : t;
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
              )}
              style={{ left: at.x - d / 2, top: at.y - d / 2, width: d, height: d }}
            >
              <div
                className="h-full w-full overflow-hidden rounded-full bg-zinc-800 shadow-[0_2px_8px_rgba(0,0,0,0.6)]"
                style={{
                  border: `${ring}px ${t.character ? "double" : "solid"} ${t.color}`,
                  outline: selected === t.id ? `${ring}px solid white` : undefined,
                  outlineOffset: selected === t.id ? ring / 2 : undefined,
                }}
              >
                {t.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a token's small picture
                  <img src={t.image} alt="" draggable={false} className="pointer-events-none h-full w-full object-cover object-top" />
                ) : (
                  <span
                    className="flex h-full w-full items-center justify-center font-sans font-bold text-white"
                    style={{ fontSize: d * 0.34, background: t.color }}
                  >
                    {initials(t.name)}
                  </span>
                )}
              </div>
              <span
                className={twMerge(
                  "pointer-events-none absolute top-full left-1/2 -translate-x-1/2 rounded-md bg-black/75 px-1.5 font-sans font-semibold whitespace-nowrap text-white opacity-0 group-hover:opacity-100",
                  selected === t.id && "opacity-100",
                )}
                style={{ fontSize: Math.max(9, grid.size * 0.2), marginTop: ring }}
              >
                {t.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MapCanvas;
