"use client";

// Small controls for things that change in play: a compact − n + counter, and
// an item's actions (one more, one fewer, a note, scar it, leave it behind, remove).
// The same controls sit in the dark panel and on the journal's parchment.

import { useState } from "react";
import { FaMinus, FaPen, FaPlus, FaTrashCan } from "react-icons/fa6";
import { GiBrokenShield, GiKnapsack } from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import { useDict } from "@/lib/i18n/client";
import type { Tables } from "@/lib/types/database.types";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { useItems } from "./playStore";

type Tone = "dark" | "paper";

const iconButton = (tone: Tone, active = false) =>
  twMerge(
    "inline-flex h-6 w-6 items-center justify-center rounded-md p-0 text-[11px] transition-colors disabled:opacity-30",
    tone === "dark"
      ? "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
      : "bg-transparent text-dnd-ink/70 hover:bg-dnd-ink/10 hover:text-dnd-ink",
    active && (tone === "dark" ? "bg-red-900/70 text-red-100 hover:bg-red-900" : "text-dnd-red"),
  );

export const MiniStepper: React.FC<{
  value: number;
  onChange: (delta: number) => void;
  canDecrease?: boolean;
  tone?: Tone;
  label: string;
  className?: string;
}> = ({ value, onChange, canDecrease = value > 0, tone = "dark", label, className }) => {
  const t = useDict().play;
  return (
    <span className={twMerge("inline-flex items-center gap-1", className)}>
      <button type="button" className={iconButton(tone)} disabled={!canDecrease} onClick={() => onChange(-1)} aria-label={`${t.oneFewer}: ${label}`}>
        <FaMinus />
      </button>
      <span className="min-w-7 text-center font-semibold tabular-nums">{value}</span>
      <button type="button" className={iconButton(tone)} onClick={() => onChange(1)} aria-label={`${t.oneMore}: ${label}`}>
        <FaPlus />
      </button>
    </span>
  );
};

/** The item's note: a weapon's name, where it was found; empty removes it */
const NoteDialog: React.FC<{ row: Tables<"character_items">; name: string; onClose: () => void }> = ({ row, name, onClose }) => {
  const t = useDict().play;
  const items = useItems();
  const [text, setText] = useState(row.note ?? "");
  const save = () => {
    if (text.trim() !== (row.note ?? "")) items.setItemNote(row.id, text);
    onClose();
  };
  return (
    <Modal
      isOpen
      size="sm"
      tone="dark"
      onClose={onClose}
      title={name}
      description={t.itemNoteHint}
      footer={
        <>
          <Button variant="dark-ghost" onClick={onClose}>
            {t.cancel}
          </Button>
          <Button variant="light" onClick={save}>
            {t.itemNoteSave}
          </Button>
        </>
      }
    >
      <input
        autoFocus
        value={text}
        maxLength={200}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && save()}
        placeholder={t.itemNotePlaceholder}
        aria-label={t.itemNote}
        className="h-9 w-full rounded-lg border border-line bg-zinc-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-2 focus:outline-zinc-400"
      />
    </Modal>
  );
};

/** Quantity, note, scar, carried and remove for one inventory row */
export const ItemActions: React.FC<{ row: Tables<"character_items">; name: string; tone?: Tone; className?: string }> = ({
  row,
  name,
  tone = "dark",
  className,
}) => {
  const t = useDict().play;
  const items = useItems();
  const [noting, setNoting] = useState(false);
  return (
    <span className={twMerge("inline-flex shrink-0 items-center gap-1 no-underline", className)}>
      <MiniStepper value={row.quantity} onChange={(d) => items.adjust(row.id, d)} tone={tone} label={name} />
      <button type="button" className={iconButton(tone)} onClick={() => setNoting(true)} title={t.itemNote} aria-label={`${t.itemNote}: ${name}`}>
        <FaPen />
      </button>
      {noting && <NoteDialog row={row} name={name} onClose={() => setNoting(false)} />}
      <button
        type="button"
        className={iconButton(tone, row.broken)}
        onClick={() => items.toggleBroken(row.id)}
        title={row.broken ? t.repairItem : t.breakItem}
        aria-label={`${row.broken ? t.repairItem : t.breakItem}: ${name}`}
        aria-pressed={row.broken}
      >
        <GiBrokenShield />
      </button>
      <button
        type="button"
        className={iconButton(tone, !row.carried)}
        onClick={() => items.toggleCarried(row.id)}
        title={t.leaveBehind}
        aria-label={`${t.leaveBehind}: ${name}`}
        aria-pressed={!row.carried}
      >
        <GiKnapsack />
      </button>
      <button
        type="button"
        className={iconButton(tone)}
        onClick={() => items.remove(row.id)}
        title={t.removeItem}
        aria-label={`${t.removeItem}: ${name}`}
      >
        <FaTrashCan />
      </button>
    </span>
  );
};
