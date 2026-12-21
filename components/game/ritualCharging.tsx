// The part of an Incantor's ritual item a player works with on paper: the
// stored points to strike, and when the link to its owner must be renewed.
// Used by the ```ritual-item stat block and the printed character sheet.

import { twMerge } from "tailwind-merge";
import type { Dict } from "@/lib/i18n/dictionaries";
import { RITUAL_ITEM_MAX } from "@/lib/rules/statBlocks";

type T = Dict["statBlock"]["ritual"];

/** stored: the points held in play, filled in; left out on paper */
const RitualCharging: React.FC<{ t: T; stored?: number; className?: string }> = ({ t, stored, className }) => (
  <div className={twMerge("flex flex-col gap-2 text-xs leading-snug", className)}>
    {/* Stored points: strike in pencil */}
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="libre font-bold leading-tight text-dnd-red-dark">{t.stored}</p>
      <span className="inline-flex gap-2 px-1">
        {Array.from({ length: RITUAL_ITEM_MAX }, (_, i) => (
          <span
            key={i}
            className={twMerge("inline-block h-4 w-4 rotate-45 border-2 border-soul bg-white", stored !== undefined && i < stored && "bg-soul")}
          />
        ))}
      </span>
      {stored === undefined && <span className="italic text-dnd-ink/70">{t.storedNote}</span>}
    </div>
    <p className="text-[11px] italic text-dnd-ink/70">{t.renew}</p>
  </div>
);

export default RitualCharging;
