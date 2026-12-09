"use client";

// Small controls for things that change in play: a compact − n + counter, and
// an item's actions (one more, one fewer, scar it, leave it behind, remove).
// The same controls sit in the dark panel and on the journal's parchment.

import { FaMinus, FaPlus, FaTrashCan } from "react-icons/fa6";
import { GiBrokenShield, GiKnapsack } from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import { useDict } from "@/lib/i18n/client";
import type { Tables } from "@/lib/types/database.types";
import { usePlay } from "./playStore";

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

/** Quantity, scar, carried and remove for one inventory row */
export const ItemActions: React.FC<{ row: Tables<"character_items">; name: string; tone?: Tone; className?: string }> = ({
  row,
  name,
  tone = "dark",
  className,
}) => {
  const t = useDict().play;
  const play = usePlay();
  return (
    <span className={twMerge("inline-flex shrink-0 items-center gap-1 no-underline", className)}>
      <MiniStepper value={row.quantity} onChange={(d) => play.adjust(row.id, d)} tone={tone} label={name} />
      <button
        type="button"
        className={iconButton(tone, row.broken)}
        onClick={() => play.toggleBroken(row.id)}
        title={row.broken ? t.repairItem : t.breakItem}
        aria-label={`${row.broken ? t.repairItem : t.breakItem}: ${name}`}
        aria-pressed={row.broken}
      >
        <GiBrokenShield />
      </button>
      <button
        type="button"
        className={iconButton(tone, !row.carried)}
        onClick={() => play.toggleCarried(row.id)}
        title={t.leaveBehind}
        aria-label={`${t.leaveBehind}: ${name}`}
        aria-pressed={!row.carried}
      >
        <GiKnapsack />
      </button>
      <button
        type="button"
        className={iconButton(tone)}
        onClick={() => play.remove(row.id)}
        title={t.removeItem}
        aria-label={`${t.removeItem}: ${name}`}
      >
        <FaTrashCan />
      </button>
    </span>
  );
};
