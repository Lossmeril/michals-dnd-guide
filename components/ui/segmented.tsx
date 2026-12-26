"use client";

import { twMerge } from "tailwind-merge";

/** A row of options with one selected, like shadcn's Tabs: on parchment or a dark surface */
const Segmented = <T extends string>({
  value,
  options,
  onChange,
  tone = "paper",
  className,
}: {
  value: T;
  options: { value: T; label: React.ReactNode }[];
  onChange: (v: T) => void;
  tone?: "paper" | "dark";
  className?: string;
}) => (
  <div
    role="tablist"
    className={twMerge(
      "inline-flex gap-1 rounded-lg p-1 font-sans",
      tone === "dark" ? "bg-zinc-800" : "bg-dnd-ink/10",
      className,
    )}
  >
    {options.map((o) => {
      const on = o.value === value;
      return (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={on}
          onClick={() => onChange(o.value)}
          className={twMerge(
            "h-7 flex-1 rounded-md px-3 py-0 whitespace-nowrap text-xs font-medium transition-colors duration-150",
            tone === "dark"
              ? on
                ? "bg-zinc-100 text-zinc-900 hover:bg-zinc-100"
                : "bg-transparent text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100"
              : on
                ? "bg-dnd-field text-dnd-red-dark shadow-sm hover:bg-dnd-field"
                : "bg-transparent text-dnd-ink/70 hover:bg-dnd-field/60 hover:text-dnd-ink",
          )}
        >
          {o.label}
        </button>
      );
    })}
  </div>
);

export default Segmented;
