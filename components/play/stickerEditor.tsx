"use client";

// Stickers on the journal's cover. The cover stands where the book was, with
// the sticker bar beside it. Drag a sticker in (or click it); drag, resize
// and turn it with the handles (react-moveable); click it for a toolbar to
// duplicate, flip, move up or down, or delete. Everything is kept in the
// cover's own units (COVER_W × COVER_H), so it looks the same at any size.
// Loaded only when opened: the handles' library stays out of the play page.

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Moveable from "react-moveable";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import { LuArrowDown, LuArrowUp, LuCopy, LuFlipHorizontal2, LuTrash2 } from "react-icons/lu";
import { useDict } from "@/lib/i18n/client";
import { COVER_H, COVER_W, MAX_STICKERS, type BookCover, type Sticker } from "@/lib/rules/playerSettings";
import CoverFace, { coverText, stickerBox, StickerImage } from "./bookCover";
import StickerBar, { STICKER_DRAG, type StickerDrop } from "./stickerBar";

/** A new sticker's width, in cover units (a bit over a quarter of the cover) */
const NEW_WIDTH = 110;

const newId = () => crypto.randomUUID().slice(0, 8);

const ToolButton: React.FC<{ label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }> = ({
  label,
  onClick,
  disabled,
  danger,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={label}
    aria-label={label}
    className={twMerge(
      "flex size-8 items-center justify-center rounded-md bg-transparent p-0 text-zinc-200 hover:bg-zinc-700",
      danger && "hover:bg-red-700",
    )}
  >
    {children}
  </button>
);

const StickerEditor: React.FC<{
  cover: BookCover;
  defaults: { title: string; subtitle: string };
  onDone: (stickers: Sticker[]) => void;
  onCancel: () => void;
}> = ({ cover, defaults, onDone, onCancel }) => {
  const dict = useDict();
  const t = dict.play.journal.cover.stickers;
  const [stickers, setStickers] = useState<Sticker[]>(cover.stickers);
  const [selected, setSelected] = useState<string | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const moveable = useRef<Moveable>(null);
  const text = coverText(cover, defaults);
  const index = stickers.findIndex((s) => s.id === selected);

  /** Cover units per screen pixel, right now */
  const unit = () => COVER_W / (layer.current?.clientWidth || COVER_W);

  const patch = (id: string, change: Partial<Sticker>) =>
    setStickers((list) => list.map((s) => (s.id === id ? { ...s, ...change } : s)));

  const add = (d: StickerDrop, at?: { x: number; y: number }) => {
    if (stickers.length >= MAX_STICKERS) {
      toast.error(t.tooMany(MAX_STICKERS));
      return;
    }
    const w = NEW_WIDTH;
    const h = w / d.ratio;
    // Clicked in: the middle, nudged a little so a second one doesn't hide the first
    const centre = at ?? { x: COVER_W / 2 + (Math.random() - 0.5) * 60, y: COVER_H / 2 + (Math.random() - 0.5) * 60 };
    const s: Sticker = { id: newId(), src: d.src, ratio: d.ratio, w, x: centre.x - w / 2, y: centre.y - h / 2, r: 0, flip: false };
    setStickers((list) => [...list, s]);
    setSelected(s.id);
  };

  const duplicate = () => {
    const s = stickers[index];
    if (!s) return;
    if (stickers.length >= MAX_STICKERS) return void toast.error(t.tooMany(MAX_STICKERS));
    const copy = { ...s, id: newId(), x: s.x + 16, y: s.y + 16 };
    setStickers((list) => [...list.slice(0, index + 1), copy, ...list.slice(index + 1)]);
    setSelected(copy.id);
  };
  const remove = () => {
    setStickers((list) => list.filter((s) => s.id !== selected));
    setSelected(null);
  };
  /** One step up (towards the top) or down in the pile */
  const restack = (step: 1 | -1) => {
    const to = index + step;
    if (index < 0 || to < 0 || to >= stickers.length) return;
    setStickers((list) => {
      const next = [...list];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });
  };

  // The handles follow the sticker when React moves it (flip, restack, undo)
  useEffect(() => {
    moveable.current?.updateRect();
  }, [stickers, selected]);

  // Delete or Backspace removes the selected sticker; Escape lets go of it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected || (e.target as HTMLElement).closest("input, textarea")) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        setStickers((list) => list.filter((s) => s.id !== selected));
        setSelected(null);
      } else if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-3 lg:flex-row">
      {/* The cover, as large as the room allows; the toolbar sits above it */}
      <div className="flex min-h-0 min-w-0 flex-1 justify-center [container-type:size]">
        <div className="relative mt-12 w-[min(100cqw,calc((100cqh-3rem)*2/3))] self-start">
          <div className="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 items-center gap-0.5 rounded-lg border border-line bg-zinc-900 p-0.5 shadow-lg">
            <ToolButton label={t.duplicate} onClick={duplicate} disabled={!selected}>
              <LuCopy aria-hidden />
            </ToolButton>
            <ToolButton
              label={t.flip}
              onClick={() => selected && patch(selected, { flip: !stickers[index]?.flip })}
              disabled={!selected}
            >
              <LuFlipHorizontal2 aria-hidden />
            </ToolButton>
            <ToolButton label={t.up} onClick={() => restack(1)} disabled={!selected || index === stickers.length - 1}>
              <LuArrowUp aria-hidden />
            </ToolButton>
            <ToolButton label={t.down} onClick={() => restack(-1)} disabled={!selected || index <= 0}>
              <LuArrowDown aria-hidden />
            </ToolButton>
            <span className="mx-0.5 h-5 w-px bg-line" />
            <ToolButton label={t.delete} onClick={remove} disabled={!selected} danger>
              <LuTrash2 aria-hidden />
            </ToolButton>
          </div>

          <CoverFace cover={cover} title={text.title} subtitle={text.subtitle} hideStickers className="w-full" />

          {/* The stickers, clipped to the cover; a click on bare leather lets go */}
          <div
            ref={layer}
            className="absolute inset-0 overflow-hidden rounded-l-md rounded-r-xl"
            onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes(STICKER_DRAG)) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
              }
            }}
            onDrop={(e) => {
              const raw = e.dataTransfer.getData(STICKER_DRAG);
              if (!raw) return;
              e.preventDefault();
              const box = e.currentTarget.getBoundingClientRect();
              const k = unit();
              add(JSON.parse(raw) as StickerDrop, { x: (e.clientX - box.left) * k, y: (e.clientY - box.top) * k });
            }}
          >
            {stickers.map((s) => (
              <div
                key={s.id}
                data-sticker={s.id}
                className="absolute cursor-move touch-none"
                style={stickerBox(s)}
                onPointerDown={(e) => {
                  if (selected === s.id) return;
                  // Select it and start dragging in the same press
                  flushSync(() => setSelected(s.id));
                  moveable.current?.dragStart(e.nativeEvent);
                }}
              >
                <StickerImage sticker={s} />
              </div>
            ))}
          </div>

          {/* Outside the clipped layer, so the handles show past the edge */}
          {selected && (
            <Moveable
              ref={moveable}
              target={`[data-sticker="${selected}"]`}
              draggable
              resizable
              keepRatio
              rotatable
              origin={false}
              renderDirections={["nw", "ne", "sw", "se"]}
              rotationPosition="top"
              onDrag={(e) => {
                e.target.style.left = `${e.left}px`;
                e.target.style.top = `${e.top}px`;
              }}
              onDragEnd={({ lastEvent }) => {
                if (!lastEvent) return;
                const k = unit();
                patch(selected, { x: lastEvent.left * k, y: lastEvent.top * k });
              }}
              onResize={(e) => {
                e.target.style.width = `${e.width}px`;
                e.target.style.height = `${e.height}px`;
                e.target.style.left = `${e.drag.left}px`;
                e.target.style.top = `${e.drag.top}px`;
              }}
              onResizeEnd={({ lastEvent }) => {
                if (!lastEvent) return;
                const k = unit();
                patch(selected, { w: lastEvent.width * k, x: lastEvent.drag.left * k, y: lastEvent.drag.top * k });
              }}
              onRotate={(e) => {
                e.target.style.transform = `rotate(${e.rotation}deg)`;
              }}
              onRotateEnd={({ lastEvent }) => {
                if (lastEvent) patch(selected, { r: Math.round(lastEvent.rotation * 10) / 10 });
              }}
            />
          )}
        </div>
      </div>

      <div className="flex min-h-0 shrink-0 flex-col gap-2 max-lg:max-h-[45%] lg:w-80">
        <StickerBar onAdd={(d) => add(d)} dragWidth={() => NEW_WIDTH / unit()} className="min-h-0 flex-1" />
        <div className="flex shrink-0 justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-lg bg-zinc-800 px-3 text-sm text-zinc-100 hover:bg-zinc-700"
          >
            {dict.play.cancel}
          </button>
          <button
            type="button"
            onClick={() => onDone(stickers)}
            className="h-9 rounded-lg bg-zinc-100 px-4 text-sm font-medium text-zinc-900 hover:bg-white"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
};

export default StickerEditor;
