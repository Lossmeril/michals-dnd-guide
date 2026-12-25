"use client";

// An applet's window: a thin title bar to drag it by, a corner to resize it
// from, and the applet's one job inside. It snaps to the dot grid and to its
// area's and other windows' edges. On the table's board it lies at a fixed
// place; the roll log over every tab is anchored to its nearest corner of
// the screen instead (layout.ts). Double-click the bar to fold it.

import { useRef, useState } from "react";
import { FaXmark } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { useDict } from "@/lib/i18n/client";
import { snapBox, toAnchored, type Anchored, type Box, type Place } from "./layout";

/** The title bar's height; a folded applet is just this */
export const BAR_H = 36;

/** Where the other windows lie, read from the area they share */
const othersOf = (self: HTMLElement): Box[] =>
  Array.from(self.parentElement?.querySelectorAll<HTMLElement>("[data-applet]") ?? [])
    .filter((el) => el !== self && el.offsetParent)
    .map((el) => ({ left: el.offsetLeft, top: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }));

const isAnchored = (r: Place | Anchored): r is Anchored => "ax" in r;

/** A place on the board, or an anchored rect kept inside the screen without measuring it, as CSS */
const styleOf = (r: Place | Anchored): React.CSSProperties => {
  if (!isAnchored(r)) return { left: r.x, top: r.y, width: r.w, height: r.folded ? BAR_H : r.h };
  const w = `min(${r.w}px, 100%)`;
  const h = r.folded ? `${BAR_H}px` : `min(${r.h}px, 100%)`;
  const along = (offset: number, size: string) => `max(0px, min(${offset}px, calc(100% - ${size})))`;
  return {
    width: w,
    height: h,
    [r.ax === "l" ? "left" : "right"]: along(r.x, w),
    [r.ay === "t" ? "top" : "bottom"]: along(r.y, h),
  };
};

const AppletFrame = <R extends Place | Anchored>({
  title,
  label,
  icon,
  rect,
  z,
  onTop,
  onChange,
  onFocus,
  onClose,
  actions,
  variant = "panel",
  getScale,
  className,
  bodyClassName,
  children,
}: {
  title: React.ReactNode;
  /** The title as plain text, for screen readers and buttons */
  label: string;
  icon?: React.ReactNode;
  /** A place on the board, or a corner of the screen */
  rect: R;
  z: number;
  onTop: boolean;
  onChange: (rect: R) => void;
  onFocus: () => void;
  onClose: () => void;
  /** Buttons in the title bar, before the close button */
  actions?: React.ReactNode;
  /** The roll log: a see-through terminal rather than a panel */
  variant?: "panel" | "terminal";
  /** How far the board is zoomed: a pointer's move on the screen is this much larger than on the board */
  getScale?: () => number;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) => {
  const t = useDict().play.table;
  const ref = useRef<HTMLElement>(null);
  // While dragging or resizing, the box follows the pointer here; on release it's anchored and saved
  const [live, setLive] = useState<Box | null>(null);

  const start = (e: React.PointerEvent, resizing: boolean) => {
    const el = ref.current;
    const desk = el?.parentElement;
    if (!el || !desk || e.button !== 0) return;
    if (!resizing && (e.target as HTMLElement).closest("button")) return;
    e.preventDefault();
    e.stopPropagation();
    onFocus();
    const from = { left: el.offsetLeft, top: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    const others = othersOf(el);
    const deskW = desk.clientWidth;
    const deskH = desk.clientHeight;
    const scale = getScale?.() ?? 1;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture(e.pointerId);
    let last = from;

    const move = (ev: PointerEvent) => {
      const dx = (ev.clientX - x0) / scale;
      const dy = (ev.clientY - y0) / scale;
      const moved = resizing
        ? { ...from, w: from.w + dx, h: rect.folded ? from.h : from.h + dy }
        : { ...from, left: from.left + dx, top: from.top + dy };
      last = snapBox(moved, others, deskW, deskH, resizing);
      if (rect.folded) last = { ...last, h: from.h };
      setLive(last);
    };
    const end = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", end);
      target.removeEventListener("pointercancel", end);
      if (last !== from) {
        const h = rect.folded ? rect.h : last.h;
        onChange(
          (isAnchored(rect)
            ? toAnchored(last, deskW, deskH, h, rect.folded)
            : { x: last.left, y: last.top, w: last.w, h, ...(rect.folded ? { folded: true } : {}) }) as R,
        );
      }
      setLive(null);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
  };

  const fold = () => onChange({ ...rect, folded: !rect.folded });
  const terminal = variant === "terminal";

  return (
    <section
      ref={ref}
      data-applet
      aria-label={label}
      onPointerDownCapture={() => !onTop && onFocus()}
      style={{ zIndex: z, ...(live ? { left: live.left, top: live.top, width: live.w, height: live.h, right: "auto", bottom: "auto" } : styleOf(rect)) }}
      className={twMerge(
        // What changes inside a window never makes the browser lay out or paint the others; off screen it isn't drawn at all
        "absolute flex flex-col overflow-hidden rounded-2xl border font-sans shadow-xl shadow-black/40 [content-visibility:auto]",
        terminal ? "border-line/60 bg-zinc-950/75" : "border-line bg-zinc-900/95",
        live && "select-none",
        className,
      )}
    >
      <header
        onPointerDown={(e) => start(e, false)}
        onDoubleClick={(e) => !(e.target as HTMLElement).closest("button") && fold()}
        title={t.dragHint}
        className={twMerge(
          "flex shrink-0 cursor-grab touch-none items-center gap-2 pl-4 pr-2 active:cursor-grabbing",
          terminal ? "bg-transparent" : "border-b border-line bg-zinc-950/40",
          rect.folded && "border-b-0",
        )}
        style={{ height: BAR_H }}
      >
        {icon && <span className="shrink-0 text-sm text-zinc-500" aria-hidden>{icon}</span>}
        <h2 className="min-w-0 flex-1 truncate text-xs font-semibold uppercase tracking-wider text-zinc-400">{title}</h2>
        {actions}
        <button
          type="button"
          onClick={onClose}
          title={t.close}
          aria-label={`${t.close}: ${label}`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100"
        >
          <FaXmark className="h-3 w-3" aria-hidden />
        </button>
      </header>
      {!rect.folded && (
        <div className={twMerge("min-h-0 flex-1 overflow-y-auto overscroll-contain text-xs text-zinc-200", terminal ? "px-4 pb-3" : "p-4 text-[13px]", bodyClassName)}>
          {children}
        </div>
      )}
      {!rect.folded && (
        <span
          onPointerDown={(e) => start(e, true)}
          aria-hidden
          className="absolute bottom-1.5 right-1.5 h-3.5 w-3.5 cursor-nwse-resize touch-none"
        >
          <svg viewBox="0 0 14 14" className="h-full w-full text-zinc-600">
            <path d="M13 5 5 13M13 9 9 13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </span>
      )}
    </section>
  );
};

/** A small icon button for an applet's title bar */
export const BarButton: React.FC<{ label: string; onClick: () => void; active?: boolean; children: React.ReactNode }> = ({
  label,
  onClick,
  active,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    aria-pressed={active}
    className={twMerge(
      "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100",
      active && "text-dnd-red",
    )}
  >
    {children}
  </button>
);

export default AppletFrame;
