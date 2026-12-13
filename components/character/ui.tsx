"use client";

// The character editor's and sheet's building blocks: one text size (text-sm)
// for everything read, text-xs only for meta, sans-serif on the dark app.
// Tips fold away to one line; lists are rows, not big cards.

import { useState } from "react";
import { FaCheck, FaChevronDown, FaLock } from "react-icons/fa6";
import { GiScrollQuill } from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import { Box } from "@/components/play/poolCard";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { useDict } from "@/lib/i18n/client";
import { resourceName } from "@/lib/rules/format";
import type { Pool } from "@/lib/rules/play";

/**
 * Advice in the DM's voice, folded to one line until opened. For intros,
 * notices and anything a player reads once and then wants out of the way.
 */
export const Tip: React.FC<{
  title?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}> = ({ title, children, defaultOpen = false, className }) => {
  const t = useDict().cc;
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={twMerge("text-xs text-zinc-400", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 bg-transparent p-0 font-medium text-zinc-400 hover:bg-transparent hover:text-zinc-100"
      >
        <GiScrollQuill aria-hidden className="text-sm text-dnd-red" />
        {title ?? t.howItWorks}
        <FaChevronDown aria-hidden className={twMerge("text-[9px] transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="mt-2 max-w-prose whitespace-pre-line border-l-2 border-dnd-red/50 pl-3 leading-relaxed text-zinc-300">
          {children}
        </div>
      )}
    </div>
  );
};

/** A part of a step or a tab: a small heading, a count or status on its right, an optional tip */
export const Block: React.FC<{
  title: React.ReactNode;
  meta?: React.ReactNode;
  /** Shown under the heading, folded */
  tip?: React.ReactNode;
  tipTitle?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ title, meta, tip, tipTitle, children, className }) => (
  <section className={twMerge("flex flex-col gap-3", className)}>
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
        {meta && <div className="text-xs text-zinc-400">{meta}</div>}
      </div>
      {tip && <Tip title={tipTitle}>{tip}</Tip>}
    </div>
    {children}
  </section>
);

export type RowState = "selected" | "open" | "dimmed" | "locked";

/**
 * One choice in a list: a small picture, a name, a line under it, and
 * something on the right (a level, a status). Clicking it selects or opens it.
 */
export const Row: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  image?: string | null;
  /** Square picture (perks, items) instead of a portrait */
  square?: boolean;
  right?: React.ReactNode;
  state?: RowState;
  /** The row is the one shown in the detail pane */
  active?: boolean;
  onClick?: () => void;
  className?: string;
}> = ({ title, subtitle, image, square = false, right, state = "open", active = false, onClick, className }) => {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={twMerge(
        "group flex w-full items-center gap-3 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-left font-normal text-zinc-100",
        onClick && "hover:bg-zinc-800/70",
        active && "border-line bg-zinc-800 hover:bg-zinc-800",
        state === "dimmed" && "opacity-60",
        state === "locked" && "opacity-45",
        className,
      )}
    >
      {image !== undefined && (
        <span
          className={twMerge(
            "relative shrink-0 overflow-hidden rounded-md bg-skeleton",
            square ? "h-9 w-9" : "h-11 w-9",
            state === "locked" && "grayscale",
          )}
        >
          {image && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover object-top" />
          )}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-center gap-1.5 truncate text-sm font-medium">
          {state === "selected" && <FaCheck aria-hidden className="shrink-0 text-xs text-dnd-red" />}
          {state === "locked" && <FaLock aria-hidden className="shrink-0 text-[10px] text-zinc-500" />}
          <span className="truncate">{title}</span>
        </span>
        {subtitle && <span className="truncate text-xs text-zinc-400">{subtitle}</span>}
      </span>
      {right && <span className="shrink-0 text-xs text-zinc-400">{right}</span>}
    </Tag>
  );
};

/** A small label with a value, e.g. "1d8 slashing" or "Light" */
export const Chip: React.FC<{ children: React.ReactNode; tone?: "plain" | "accent" | "warn"; className?: string }> = ({
  children,
  tone = "plain",
  className,
}) => (
  <span
    className={twMerge(
      "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-px text-[11px] leading-4",
      tone === "plain" && "border-line bg-zinc-800/60 text-zinc-300",
      tone === "accent" && "border-dnd-red/40 bg-dnd-red/10 text-dnd-red",
      tone === "warn" && "border-amber-500/40 bg-amber-500/10 text-amber-400",
      className,
    )}
  >
    {children}
  </span>
);

/** A number with its label under it: armour, speed, encumbrance */
export const Stat: React.FC<{ label: string; value: React.ReactNode; hint?: string; icon?: React.ReactNode }> = ({
  label,
  value,
  hint,
  icon,
}) => (
  <div className="flex min-w-16 flex-col items-center rounded-lg border border-line bg-zinc-950/40 px-3 py-1.5" title={hint}>
    <span className="flex items-center gap-1 text-base font-semibold tabular-nums text-zinc-100">
      {icon && <span className="text-sm text-zinc-400">{icon}</span>}
      {value}
    </span>
    <span className="text-[11px] text-zinc-400">{label}</span>
  </div>
);

/** A pool's name and its points as boxes, as in the play panel */
export const PoolLine: React.FC<{ pool: Pool; value: number; control?: React.ReactNode }> = ({ pool, value, control }) => {
  const lang = useDict().lang;
  const style = RESOURCE_STYLES[pool];
  return (
    <div className="flex items-center gap-3">
      <span className={twMerge("flex w-24 shrink-0 items-center gap-1.5 text-sm font-semibold", style.text)}>
        <span aria-hidden>{style.icon}</span>
        {resourceName(pool, lang)}
      </span>
      {control}
      <span className="w-5 text-right text-sm font-semibold tabular-nums text-zinc-100">{value}</span>
      <span className="flex min-w-0 flex-wrap gap-1" aria-hidden>
        {Array.from({ length: value }, (_, i) => (
          <Box key={i} pool={pool} kind="fresh" />
        ))}
      </span>
    </div>
  );
};

/** Opens and closes a part of a row */
export const Disclosure: React.FC<{
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ label, children, className }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 bg-transparent p-0 text-xs font-medium text-zinc-400 hover:bg-transparent hover:text-zinc-100"
      >
        {label}
        <FaChevronDown aria-hidden className={twMerge("text-[9px] transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
};

/** The list and the detail of the picked entry beside it; stacked on narrow screens */
export const MasterDetail: React.FC<{ list: React.ReactNode; children: React.ReactNode; listClassName?: string }> = ({
  list,
  children,
  listClassName,
}) => (
  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
    <div className={twMerge("flex flex-col gap-0.5 lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto", listClassName)}>
      {list}
    </div>
    <div className="min-w-0">{children}</div>
  </div>
);

/** A small heading inside a list: "Basic classes" */
export const ListLabel: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <p className={twMerge("px-2 pt-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-zinc-500 first:pt-0", className)}>
    {children}
  </p>
);
