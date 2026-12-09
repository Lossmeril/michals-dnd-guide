"use client";

// One resource pool as a row of boxes: fresh, exhausted (one stroke), and
// Scars (crossed out), each Scar drawn as one unit that heals as one unit.
// A Scar bigger than the boxes it has left overflows the pool: the part that
// doesn't fit shows as see-through boxes above the bar, still part of that
// Scar and healed with it.

import { twMerge } from "tailwind-merge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { useDict } from "@/lib/i18n/client";
import { resourceName } from "@/lib/rules/format";
import {
  type DyingSaves,
  type Pool,
  type PoolView,
  type Scar,
} from "@/lib/rules/play";
import Button from "@/components/ui/button";

const FILL: Record<Pool, string> = {
  body: "bg-body/80",
  soul: "bg-soul/80",
  charisma: "bg-charisma/80",
};

export const Box: React.FC<{ pool: Pool; kind: "fresh" | "exhausted" | "scarred" | "overflow" }> = ({ pool, kind }) => (
  <span
    className={twMerge(
      "relative block h-5 w-5 rounded-[5px] border",
      RESOURCE_STYLES[pool].border,
      kind === "fresh" && FILL[pool],
      kind === "exhausted" && "bg-zinc-800",
      kind === "scarred" && "border-zinc-600 bg-zinc-950",
      kind === "overflow" && "border-dashed border-red-400/70 bg-red-500/15 opacity-60",
    )}
  >
    {kind !== "fresh" && (
      <svg viewBox="0 0 20 20" className="absolute inset-0 h-full w-full" aria-hidden>
        <path d="M4 16 16 4" className="stroke-zinc-300" strokeWidth="2" strokeLinecap="round" />
        {kind === "scarred" && (
          <path d="M4 4 16 16" className="stroke-zinc-300" strokeWidth="2" strokeLinecap="round" />
        )}
      </svg>
    )}
  </span>
);

const Circles: React.FC<{ filled: number; tone: string; label: string }> = ({ filled, tone, label }) => (
  <span className="flex items-center gap-1" aria-label={`${label}: ${filled}/3`}>
    {[0, 1, 2].map((i) => (
      <span
        key={i}
        className={twMerge("h-3 w-3 rounded-full border", i < filled ? tone : "border-zinc-600")}
      />
    ))}
  </span>
);

const PoolCard: React.FC<{
  pool: Pool;
  view: PoolView;
  scars: Scar[];
  dying?: DyingSaves;
  onAct: () => void;
  onScarClick: (scar: Scar) => void;
  onRestore: () => void;
  onDyingRoll: () => void;
}> = ({ pool, view, scars, dying, onAct, onScarClick, onRestore, onDyingRoll }) => {
  const dict = useDict();
  const t = dict.play;
  const style = RESOURCE_STYLES[pool];
  // A Scar draws its boxes inside the pool, and what overflows separately
  const shown = scars.map((s, i) => {
    const before = scars.slice(0, i).reduce((sum, x) => sum + x.level, 0);
    const boxes = Math.max(0, Math.min(s.level, view.size - before));
    return { scar: s, boxes, extra: s.level - boxes };
  });
  const overflowing = shown.filter((s) => s.extra > 0);
  const settled = dying && (dying.successes >= 3 || dying.failures >= 3);

  return (
    <div
      className={twMerge(
        "rounded-xl border bg-zinc-950/60 p-3",
        dying ? "border-red-500/60" : "border-white/10",
      )}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className={twMerge("text-lg", style.text)}>{style.icon}</span>
        <span className="font-semibold">{resourceName(pool, dict.lang)}</span>
        <span className="ml-auto text-sm tabular-nums text-zinc-400">
          <span className="text-lg font-semibold text-zinc-100">{view.fresh}</span> / {view.size}
        </span>
      </div>

      {overflowing.length > 0 && (
        <div className="mb-1 flex flex-wrap justify-end gap-1">
          {overflowing.map(({ scar, extra }) => (
            <button
              key={scar.id}
              type="button"
              onClick={() => onScarClick(scar)}
              title={t.scarTitle(scar.level, scar.note)}
              className="flex gap-1 rounded-md bg-transparent p-0 hover:bg-zinc-800"
            >
              {Array.from({ length: extra }, (_, i) => (
                <Box key={i} pool={pool} kind="overflow" />
              ))}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-start gap-1">
        {Array.from({ length: view.fresh }, (_, i) => (
          <Box key={`f${i}`} pool={pool} kind="fresh" />
        ))}
        {Array.from({ length: view.exhausted }, (_, i) => (
          <Box key={`e${i}`} pool={pool} kind="exhausted" />
        ))}
        {shown.filter((s) => s.boxes > 0).map(({ scar, boxes }) => (
          <button
            key={scar.id}
            type="button"
            onClick={() => onScarClick(scar)}
            title={t.scarTitle(scar.level, scar.note)}
            className="flex flex-col items-center gap-0.5 rounded-md bg-transparent p-0 hover:bg-zinc-800"
          >
            <span className="flex gap-1">
              {Array.from({ length: boxes }, (_, i) => (
                <Box key={i} pool={pool} kind="scarred" />
              ))}
            </span>
            <span className="h-1 w-full rounded-full bg-zinc-600" />
          </button>
        ))}
      </div>

      {dying && (
        <div className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-red-200">{t.dying(t.dyingNames[pool])}</span>
            {settled ? (
              <span className="text-sm font-semibold text-zinc-100">
                {dying.successes >= 3 ? t.stabilised : t.lost}
              </span>
            ) : (
              <Button size="sm" variant="danger" onClick={onDyingRoll}>
                {t.rollD20}
              </Button>
            )}
          </div>
          <div className="mt-2 flex gap-4 text-xs text-zinc-300">
            <span className="flex items-center gap-2">
              {t.saved} <Circles filled={dying.successes} tone="border-emerald-400 bg-emerald-400" label={t.saved} />
            </span>
            <span className="flex items-center gap-2">
              {t.failed} <Circles filled={dying.failures} tone="border-red-400 bg-red-400" label={t.failed} />
            </span>
          </div>
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="light" className="flex-1" onClick={onAct}>
          {t.act}
        </Button>
        <Button size="sm" variant="dark-ghost" onClick={onRestore} disabled={view.exhausted === 0} title={t.restoreOne}>
          +1
        </Button>
      </div>
    </div>
  );
};

export default PoolCard;
