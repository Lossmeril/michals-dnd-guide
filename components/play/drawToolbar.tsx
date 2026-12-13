"use client";

// The toolbar under the book in drawing mode: the tools (pen, highlighter,
// eraser, stickers), the pen's and highlighter's colour and size, Undo, and
// Save or Cancel. With a sticker selected on a page, its own actions
// (duplicate, flip, up, down, delete) take the place of the colours.

import { twMerge } from "tailwind-merge";
import {
  LuArrowDown,
  LuArrowUp,
  LuCopy,
  LuEraser,
  LuFlipHorizontal2,
  LuHighlighter,
  LuPen,
  LuSticker,
  LuTrash2,
  LuUndo2,
} from "react-icons/lu";
import { useDict } from "@/lib/i18n/client";
import { HIGHLIGHTER_COLOURS, PEN_COLOURS, SIZES, type InkTool, type Tool } from "@/lib/rules/journalMarks";

const ICONS: Record<Tool, React.ReactNode> = {
  pen: <LuPen aria-hidden />,
  highlighter: <LuHighlighter aria-hidden />,
  eraser: <LuEraser aria-hidden />,
  stickers: <LuSticker aria-hidden />,
};

const IconButton: React.FC<{
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}> = ({ label, onClick, active, disabled, danger, children }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={label}
    aria-label={label}
    aria-pressed={active}
    className={twMerge(
      "flex size-9 items-center justify-center rounded-lg bg-transparent p-0 text-lg text-zinc-200 hover:bg-zinc-700",
      active && "bg-dnd-red text-white hover:bg-dnd-red",
      danger && "hover:bg-red-700",
    )}
  >
    {children}
  </button>
);

const Divider = () => <span className="mx-1 h-6 w-px shrink-0 bg-line" />;

export type StickerActions = {
  duplicate: () => void;
  flip: () => void;
  up: (() => void) | null;
  down: (() => void) | null;
  remove: () => void;
};

const DrawToolbar: React.FC<{
  tool: Tool;
  onTool: (t: Tool) => void;
  colour: Record<InkTool, string>;
  onColour: (tool: InkTool, c: string) => void;
  size: Record<InkTool, number>;
  onSize: (tool: InkTool, i: number) => void;
  canUndo: boolean;
  onUndo: () => void;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
  /** A sticker is selected on a page */
  sticker: StickerActions | null;
}> = ({ tool, onTool, colour, onColour, size, onSize, canUndo, onUndo, saving, onSave, onCancel, sticker }) => {
  const dict = useDict();
  const t = dict.play.journal.draw;
  const ts = dict.play.journal.cover.stickers;
  const ink = tool === "pen" || tool === "highlighter" ? tool : null;
  const colours = ink === "pen" ? PEN_COLOURS : HIGHLIGHTER_COLOURS;
  return (
    <div className="flex max-w-full shrink-0 flex-wrap items-center justify-center gap-0.5 self-center rounded-xl border border-line bg-zinc-900 p-1 shadow-lg">
      {(["pen", "highlighter", "eraser", "stickers"] as const).map((k) => (
        <IconButton key={k} label={t.tools[k]} active={tool === k} onClick={() => onTool(k)}>
          {ICONS[k]}
        </IconButton>
      ))}
      {ink && (
        <>
          <Divider />
          {colours.map((c, i) => (
            <button
              key={c}
              type="button"
              onClick={() => onColour(ink, c)}
              title={t.colour(i + 1)}
              aria-label={t.colour(i + 1)}
              aria-pressed={colour[ink] === c}
              className="flex size-8 items-center justify-center rounded-full bg-transparent p-0 hover:bg-zinc-700"
            >
              <span
                className={twMerge(
                  "size-5 rounded-full ring-offset-2 ring-offset-zinc-900",
                  colour[ink] === c && "ring-2 ring-white",
                )}
                style={{ backgroundColor: c }}
              />
            </button>
          ))}
          <Divider />
          {SIZES[ink].map((w, i) => (
            <IconButton key={w} label={t.size(i)} active={size[ink] === i} onClick={() => onSize(ink, i)}>
              <span
                className="rounded-full bg-current"
                style={{ width: Math.min(18, 4 + i * 5), height: Math.min(18, 4 + i * 5) }}
              />
            </IconButton>
          ))}
        </>
      )}
      {tool === "stickers" && sticker && (
        <>
          <Divider />
          <IconButton label={ts.duplicate} onClick={sticker.duplicate}>
            <LuCopy aria-hidden />
          </IconButton>
          <IconButton label={ts.flip} onClick={sticker.flip}>
            <LuFlipHorizontal2 aria-hidden />
          </IconButton>
          <IconButton label={ts.up} onClick={() => sticker.up?.()} disabled={!sticker.up}>
            <LuArrowUp aria-hidden />
          </IconButton>
          <IconButton label={ts.down} onClick={() => sticker.down?.()} disabled={!sticker.down}>
            <LuArrowDown aria-hidden />
          </IconButton>
          <IconButton label={ts.delete} onClick={sticker.remove} danger>
            <LuTrash2 aria-hidden />
          </IconButton>
        </>
      )}
      <Divider />
      <IconButton label={t.undo} onClick={onUndo} disabled={!canUndo}>
        <LuUndo2 aria-hidden />
      </IconButton>
      <button
        type="button"
        onClick={onCancel}
        className="h-9 rounded-lg bg-zinc-800 px-3 text-xs text-zinc-100 hover:bg-zinc-700"
      >
        {t.cancel}
      </button>
      <button
        type="button"
        onClick={onSave}
        disabled={saving}
        className="h-9 rounded-lg bg-dnd-red px-3 text-xs font-medium text-white hover:bg-dnd-red-dark"
      >
        {saving ? t.saving : t.save}
      </button>
    </div>
  );
};

export default DrawToolbar;
