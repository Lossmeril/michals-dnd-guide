"use client";

// Ink and stickers on a journal page: a layer over the page's text that
// scrolls with it. Read-only while browsing; in drawing mode it takes the
// pointer (mouse, finger or pen): the pen and the highlighter draw
// (perfect-freehand turns the points into a stroke, with a pen's real
// pressure), the eraser removes whole strokes it touches, and with the
// stickers tool a sticker is moved by dragging, resized from its corner and
// turned by the handle above it. Two fingers scroll a long page instead.
// Positions are in the page's own units: the pointer's screen position is
// divided by the book's scale.

import { useLayoutEffect, useRef, useState } from "react";
import { getStroke } from "perfect-freehand";
import { twMerge } from "tailwind-merge";
import type { Sticker } from "@/lib/rules/playerSettings";
import { MAX_POINTS, MAX_STROKES, touches, type InkTool, type PageMarks, type Stroke, type Tool } from "@/lib/rules/journalMarks";
import { StickerImage } from "./bookCover";
import { TEXT_X, TEXT_Y } from "./bookSize";
import { STICKER_DRAG, type StickerDrop } from "./stickerBar";

/** How a stroke is drawn: a pen thins with pressure, a highlighter is flat and even */
const strokeOptions = (s: Pick<Stroke, "tool" | "size" | "pressure">) =>
  s.tool === "pen"
    ? { size: s.size, thinning: 0.6, smoothing: 0.5, streamline: 0.45, simulatePressure: !s.pressure }
    : {
        size: s.size,
        thinning: 0,
        smoothing: 0.5,
        streamline: 0.55,
        simulatePressure: false,
        start: { cap: false },
        end: { cap: false },
      };

/** The outline as an SVG path (perfect-freehand's own recipe) */
const pathOf = (outline: number[][]) => {
  if (!outline.length) return "";
  const d = outline.reduce(
    (acc: (string | number)[], [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ["M", ...outline[0], "Q"],
  );
  d.push("Z");
  return d.map((v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v)).join(" ");
};

const triples = (p: number[]) => {
  const out: number[][] = [];
  for (let i = 0; i + 2 < p.length; i += 3) out.push([p[i], p[i + 1], p[i + 2]]);
  return out;
};

// A stroke's path, worked out once
const paths = new WeakMap<Stroke, string>();
const strokePath = (s: Stroke) => {
  let d = paths.get(s);
  if (d === undefined) {
    d = pathOf(getStroke(triples(s.points), { ...strokeOptions(s), last: true }));
    paths.set(s, d);
  }
  return d;
};

const StrokePaths: React.FC<{ strokes: Stroke[] }> = ({ strokes }) => (
  <>
    {/* Highlighters under the pen, blending into the paper like a marker */}
    <g style={{ mixBlendMode: "multiply" }} opacity={0.45}>
      {strokes.map((s) => s.tool === "highlighter" && <path key={s.id} d={strokePath(s)} fill={s.colour} />)}
    </g>
    {strokes.map((s) => s.tool === "pen" && <path key={s.id} d={strokePath(s)} fill={s.colour} />)}
  </>
);

/** A sticker's box on the page, in page units */
const box = (s: Sticker): React.CSSProperties => ({
  left: s.x,
  top: s.y,
  width: s.w,
  height: s.w / s.ratio,
  transform: s.r ? `rotate(${s.r}deg)` : undefined,
});

export type InkEditing = {
  tool: Tool;
  colour: string;
  size: number;
  /** A gesture starts: the journal keeps the page as it was, for Undo */
  onBegin: () => void;
  onChange: (marks: PageMarks) => void;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** A sticker dropped onto the page from the bar, at a point in page units */
  onDrop: (d: StickerDrop, at: { x: number; y: number }) => void;
  /** This page's key; a sticker dragged onto another page's layer is handed over to it */
  pageKey: string;
  /** Hand a sticker to another page, its middle at `centre` in that page's units */
  onTransfer: (id: string, toKey: string, centre: { x: number; y: number }) => void;
};

type Gesture =
  | { kind: "draw"; stroke: Stroke }
  | { kind: "erase" }
  | { kind: "pan"; y: number }
  | { kind: "move"; id: string; from: { x: number; y: number }; start: Sticker }
  | { kind: "resize"; id: string; dist: number; start: Sticker }
  | { kind: "turn"; id: string; angle: number; start: Sticker };

const newId = () => crypto.randomUUID().slice(0, 8);

const Ink: React.FC<{ marks: PageMarks; editing?: InkEditing }> = ({ marks, editing }) => {
  const layer = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  // The stroke being drawn, shown as it grows
  const [live, setLive] = useState<Stroke | null>(null);
  // The latest marks, for the pointer handlers between renders
  const current = useRef(marks);
  useLayoutEffect(() => {
    current.current = marks;
  }, [marks]);

  /** The pointer's position in page units */
  const toLocal = (e: { clientX: number; clientY: number }) => {
    const el = layer.current!;
    const r = el.getBoundingClientRect();
    const k = el.offsetWidth / (r.width || 1);
    // The layer spans the whole page; marks are measured from the text area's corner
    return { x: (e.clientX - r.left) * k - TEXT_X, y: (e.clientY - r.top) * k - TEXT_Y };
  };
  const scale = () => {
    const el = layer.current!;
    return el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1;
  };

  const erase = (at: { x: number; y: number }) => {
    if (!editing) return;
    const m = current.current;
    const kept = m.strokes.filter((s) => !touches(s, at.x, at.y, 6));
    if (kept.length !== m.strokes.length) editing.onChange({ ...m, strokes: kept });
  };

  const patchSticker = (id: string, change: Partial<Sticker>) => {
    if (!editing) return;
    const m = current.current;
    editing.onChange({ ...m, stickers: m.stickers.map((s) => (s.id === id ? { ...s, ...change } : s)) });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (!editing || (e.pointerType === "mouse" && e.button !== 0)) return;
    layer.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // A second finger: scroll the page instead, and drop the stroke begun by the first
    if (pointers.current.size === 2) {
      setLive(null);
      const ys = [...pointers.current.values()].map((p) => p.y);
      gesture.current = { kind: "pan", y: (ys[0] + ys[1]) / 2 };
      return;
    }
    if (pointers.current.size > 2 || gesture.current) return;
    const at = toLocal(e);
    if (editing.tool === "pen" || editing.tool === "highlighter") {
      if (current.current.strokes.length >= MAX_STROKES) return;
      const pressure = e.pointerType === "pen";
      const stroke: Stroke = {
        id: newId(),
        tool: editing.tool as InkTool,
        colour: editing.colour,
        size: editing.size,
        points: [at.x, at.y, pressure ? e.pressure || 0.5 : 0.5],
        pressure,
      };
      gesture.current = { kind: "draw", stroke };
      setLive(stroke);
    } else if (editing.tool === "eraser") {
      editing.onBegin();
      gesture.current = { kind: "erase" };
      erase(at);
    } else {
      // Stickers: a press on empty paper lets go of the selected one
      editing.onSelect(null);
    }
  };

  /** A press on a sticker or one of its handles, with the stickers tool */
  const onStickerDown = (e: React.PointerEvent, s: Sticker, kind: "move" | "resize" | "turn") => {
    if (!editing || editing.tool !== "stickers" || gesture.current) return;
    e.stopPropagation();
    layer.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    editing.onSelect(s.id);
    editing.onBegin();
    const at = toLocal(e);
    const c = { x: s.x + s.w / 2, y: s.y + s.w / s.ratio / 2 };
    gesture.current =
      kind === "move"
        ? { kind, id: s.id, from: at, start: s }
        : kind === "resize"
          ? { kind, id: s.id, dist: Math.max(1, Math.hypot(at.x - c.x, at.y - c.y)), start: s }
          : { kind, id: s.id, angle: Math.atan2(at.y - c.y, at.x - c.x), start: s };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || !editing) return;
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.kind === "pan") {
      if (pointers.current.size < 2) return;
      const ys = [...pointers.current.values()].map((p) => p.y);
      const y = (ys[0] + ys[1]) / 2;
      const scroller = layer.current?.closest(".page-scroll");
      if (scroller) scroller.scrollTop -= (y - g.y) / scale();
      g.y = y;
      return;
    }
    if (g.kind === "draw") {
      const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
      const points = [...g.stroke.points];
      for (const ev of events.length ? events : [e.nativeEvent]) {
        if (points.length >= MAX_POINTS * 3) break;
        const at = toLocal(ev);
        points.push(at.x, at.y, g.stroke.pressure ? ev.pressure || 0.5 : 0.5);
      }
      g.stroke = { ...g.stroke, points };
      setLive(g.stroke);
      return;
    }
    if (g.kind === "erase") return erase(toLocal(e));
    const at = toLocal(e);
    const s = g.start;
    const c = { x: s.x + s.w / 2, y: s.y + s.w / s.ratio / 2 };
    if (g.kind === "move") patchSticker(g.id, { x: s.x + at.x - g.from.x, y: s.y + at.y - g.from.y });
    else if (g.kind === "resize") {
      const w = Math.max(16, Math.min(800, (s.w * Math.hypot(at.x - c.x, at.y - c.y)) / g.dist));
      // From the centre, so it stays where it is
      patchSticker(g.id, { w, x: c.x - w / 2, y: c.y - w / s.ratio / 2 });
    } else {
      const turn = ((Math.atan2(at.y - c.y, at.x - c.x) - g.angle) * 180) / Math.PI;
      patchSticker(g.id, { r: Math.round(s.r + turn) });
    }
  };

  /**
   * A sticker let go of: over the other page, it moves there (each page is cut
   * at its edge, so it would vanish where it is); between the pages, it's
   * pulled back so its middle stays on its own page.
   */
  const settleSticker = (id: string, e: React.PointerEvent) => {
    if (!editing) return;
    const s = current.current.stickers.find((st) => st.id === id);
    if (!s) return;
    const at = toLocal(e);
    const h = s.w / s.ratio;
    const centre = { x: s.x + s.w / 2, y: s.y + h / 2 };
    const pageW = layer.current!.offsetWidth;
    if (centre.x >= -TEXT_X && centre.x <= pageW - TEXT_X) return;
    const other = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((el): el is HTMLElement => el instanceof HTMLElement && !!el.dataset.inkKey && el.dataset.inkKey !== editing.pageKey);
    if (other) {
      const r = other.getBoundingClientRect();
      const k = other.offsetWidth / (r.width || 1);
      const p = { x: (e.clientX - r.left) * k - TEXT_X, y: (e.clientY - r.top) * k - TEXT_Y };
      // The same grip on it as on the page it came from
      editing.onTransfer(id, other.dataset.inkKey!, { x: p.x + centre.x - at.x, y: p.y + centre.y - at.y });
      return;
    }
    const x = Math.min(pageW - TEXT_X - 1, Math.max(-TEXT_X + 1, centre.x));
    patchSticker(id, { x: x - s.w / 2 });
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pan") {
      // Both fingers up before anything else starts
      if (pointers.current.size === 0) gesture.current = null;
      return;
    }
    gesture.current = null;
    if (g.kind === "move" && editing && e.type !== "pointercancel") return settleSticker(g.id, e);
    if (g.kind === "draw" && editing) {
      setLive(null);
      if (e.type === "pointercancel") return;
      editing.onBegin();
      editing.onChange({ ...current.current, strokes: [...current.current.strokes, g.stroke] });
    }
  };

  const tool = editing?.tool;
  const stickering = tool === "stickers";
  return (
    <div
      ref={layer}
      data-ink-key={editing?.pageKey}
      aria-hidden
      className={twMerge(
        "absolute inset-0 z-10",
        editing ? "touch-none select-none" : "pointer-events-none",
        tool === "eraser" ? "cursor-cell" : tool && !stickering ? "cursor-crosshair" : undefined,
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDragOver={(e) => {
        if (stickering && e.dataTransfer.types.includes(STICKER_DRAG)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }
      }}
      onDrop={(e) => {
        const raw = e.dataTransfer.getData(STICKER_DRAG);
        if (!stickering || !raw || !editing) return;
        e.preventDefault();
        editing.onDrop(JSON.parse(raw) as StickerDrop, toLocal(e));
      }}
    >
      {/* Everything is placed from the text area's corner, and may run out to the page's edge */}
      <div className="absolute" style={{ left: TEXT_X, top: TEXT_Y, width: 0, height: 0 }}>
      {marks.stickers.map((s) => (
        <span
          key={s.id}
          className={twMerge("ink-sticker absolute", stickering && "pointer-events-auto cursor-move")}
          style={box(s)}
          onPointerDown={(e) => onStickerDown(e, s, "move")}
        >
          <StickerImage sticker={s} />
          {stickering && editing?.selected === s.id && (
            <>
              <span className="pointer-events-none absolute -inset-1 rounded-sm border-2 border-dashed border-sky-600" />
              {/* Turn: the handle above it */}
              <span
                className="absolute -top-7 left-1/2 size-4 -translate-x-1/2 cursor-grab rounded-full border-2 border-sky-600 bg-white"
                onPointerDown={(e) => onStickerDown(e, s, "turn")}
              />
              {/* Resize: the corner */}
              <span
                className="absolute -right-2.5 -bottom-2.5 size-4 cursor-nwse-resize rounded-sm border-2 border-sky-600 bg-white"
                onPointerDown={(e) => onStickerDown(e, s, "resize")}
              />
            </>
          )}
        </span>
      ))}
      <svg className="pointer-events-none absolute top-0 left-0 size-px overflow-visible">
        <StrokePaths strokes={live ? [...marks.strokes, live] : marks.strokes} />
      </svg>
      </div>
    </div>
  );
};

export default Ink;
