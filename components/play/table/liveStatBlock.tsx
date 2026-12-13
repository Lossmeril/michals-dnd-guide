"use client";

// A wiki entry's stat block in play, on the DM's table: Body as a number to
// take damage off and heal, Soul, Charisma and Fate as boxes to click spent,
// and each ability as a line to click used this round. The state is kept per
// campaign (wiki_stat_states, the DM's only) and saved a moment after a change.

import { useEffect, useRef, useState } from "react";
import { FaCheck, FaRotateLeft } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { toast } from "sonner";
import { RESOURCE_STYLES } from "@/components/game/resources";
import MarkdownText from "@/components/ui/markdownText";
import { fetchStatState, saveStatState } from "@/lib/endpoints/wiki";
import { useDict } from "@/lib/i18n/client";
import { fieldOf, numberOf, parseStatBlock } from "@/lib/rules/statBlocks";
import type { KnownEntry } from "@/lib/rules/wiki";

type State = { lost: number; soul: number; charisma: number; fate: number; used: string[] };
const FRESH: State = { lost: 0, soul: 0, charisma: 0, fate: 0, used: [] };

const readState = (v: unknown): State => {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.round(x)) : 0);
  return {
    lost: n(o.lost),
    soul: n(o.soul),
    charisma: n(o.charisma),
    fate: n(o.fate),
    used: Array.isArray(o.used) ? o.used.filter((x): x is string => typeof x === "string").slice(0, 100) : [],
  };
};

/** A section's paragraphs: abilities (`***Name.*** text`) to tick, and plain text */
const paragraphsOf = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const m = /^\*\*\*(.+?)\*\*\*\s*([\s\S]*)$/.exec(p);
      return m ? { ability: m[1].replace(/\.\s*$/, "").trim(), text: m[2] } : { ability: null, text: p };
    });

/** Boxes for a small track: click one to spend up to it, click the last spent to take it back */
const Boxes: React.FC<{ total: number; spent: number; className: string; onChange: (spent: number) => void; label: string }> = ({
  total,
  spent,
  className,
  onChange,
  label,
}) => (
  <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
    {Array.from({ length: total }, (_, i) => {
      const gone = i < spent;
      return (
        <button
          key={i}
          type="button"
          aria-label={`${label} ${i + 1}`}
          aria-pressed={gone}
          onClick={() => onChange(gone && i === spent - 1 ? i : i + 1)}
          className={twMerge(
            "relative h-5 w-5 rounded-[4px] border-2 bg-transparent p-0",
            className,
            gone && "opacity-40 after:absolute after:inset-0 after:m-auto after:h-[2px] after:w-[130%] after:-translate-x-[12%] after:rotate-45 after:bg-current after:content-['']",
          )}
        />
      );
    })}
  </div>
);

const LiveStatBlock: React.FC<{ entry: KnownEntry | undefined; campaignId: number }> = ({ entry, campaignId }) => {
  const dict = useDict();
  const t = dict.play.table.stat;
  const labels = dict.statBlock.labels as Record<string, string>;
  const [state, setState] = useState<State>(FRESH);
  const [loaded, setLoaded] = useState(false);
  const [amount, setAmount] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const entryId = entry?.id;

  useEffect(() => {
    if (entryId === undefined) return;
    let live = true;
    fetchStatState(campaignId, entryId).then(
      (s) => {
        if (!live) return;
        setState(readState(s));
        setLoaded(true);
      },
      () => live && setLoaded(true),
    );
    return () => {
      live = false;
    };
  }, [campaignId, entryId]);

  const change = (next: (s: State) => State) =>
    setState((s) => {
      const n = next(s);
      if (timer.current) clearTimeout(timer.current);
      if (entryId !== undefined)
        timer.current = setTimeout(
          () => saveStatState(campaignId, entryId, n).catch((e) => toast.error((e as Error).message)),
          400,
        );
      return n;
    });

  if (!entry?.statBlock) return <p className="p-3 text-xs italic text-zinc-500">{t.none}</p>;
  const data = parseStatBlock("npc", entry.statBlock, dict.lang);
  const body = numberOf(fieldOf(data, "body")) ?? 0;
  const soul = numberOf(fieldOf(data, "soul")) ?? 0;
  const charisma = numberOf(fieldOf(data, "charisma")) ?? 0;
  const fate = numberOf(fieldOf(data, "fate")) ?? 0;
  const left = Math.max(0, body - state.lost);
  const tracks = new Set(["body", "soul", "charisma", "fate"]);
  const props = data.fields.filter(([k, v]) => !tracks.has(k) && v && !["image", "emblem", "allegiance"].includes(k));

  const hurt = (sign: 1 | -1) => {
    const n = Number.parseInt(amount, 10);
    if (!Number.isFinite(n) || n <= 0) return;
    change((s) => ({ ...s, lost: Math.max(0, Math.min(body, s.lost + sign * n)) }));
    setAmount("");
  };

  return (
    <div className={twMerge("flex flex-col gap-3 text-[13px] text-zinc-200", !loaded && "opacity-60")}>
      <div>
        <p className="text-base font-semibold leading-tight text-zinc-100">{data.name}</p>
        {data.subtitle && <p className="text-xs italic text-zinc-400">{data.subtitle}</p>}
      </div>

      {/* Body: what's left, a bar, and damage or healing */}
      {body > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between">
            <span className={twMerge("text-xs font-semibold", RESOURCE_STYLES.body.text)}>{dict.resources.body}</span>
            <span className={twMerge("tabular-nums font-semibold", left === 0 && "text-red-400")}>
              {left} / {body}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-body transition-[width]" style={{ width: `${(left / body) * 100}%` }} />
          </div>
          <form
            className="flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              hurt(1);
            }}
          >
            <input
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder={t.amount}
              aria-label={t.amount}
              className="h-8 w-20 min-w-0 flex-1 text-sm"
            />
            <button type="submit" className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white hover:bg-red-500">
              {t.damage}
            </button>
            <button
              type="button"
              onClick={() => hurt(-1)}
              className="h-8 rounded-lg border border-line bg-zinc-800 px-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700"
            >
              {t.heal}
            </button>
          </form>
        </div>
      )}

      {/* Soul, Charisma and Fate as boxes */}
      {(
        [
          ["soul", soul, RESOURCE_STYLES.soul.border + " " + RESOURCE_STYLES.soul.text, dict.resources.soul],
          ["charisma", charisma, RESOURCE_STYLES.charisma.border + " " + RESOURCE_STYLES.charisma.text, dict.resources.charisma],
          ["fate", fate, "border-zinc-300 text-zinc-300 rounded-full", labels.fate ?? "Fate"],
        ] as const
      )
        .filter(([, total]) => total > 0)
        .map(([key, total, cls, label]) => (
          <div key={key} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between">
              <span className={twMerge("text-xs font-semibold", key === "fate" ? "text-zinc-300" : RESOURCE_STYLES[key].text)}>{label}</span>
              <span className="tabular-nums text-xs text-zinc-400">
                {total - Math.min(total, state[key])} / {total}
              </span>
            </div>
            {total <= 30 ? (
              <Boxes total={total} spent={Math.min(total, state[key])} className={cls} label={label} onChange={(n) => change((s) => ({ ...s, [key]: n }))} />
            ) : null}
          </div>
        ))}

      {props.length > 0 && (
        <dl className="flex flex-col gap-0.5 border-t border-line pt-2 text-xs">
          {props.map(([k, v]) => (
            <div key={k}>
              <dt className="inline font-semibold text-zinc-400">{labels[k] ?? k.charAt(0).toUpperCase() + k.slice(1)}: </dt>
              <dd className="inline">
                <MarkdownText text={v} className="inline [&_p]:inline" />
              </dd>
            </div>
          ))}
        </dl>
      )}

      {/* Abilities: click one used for this round */}
      {data.sections.map((section) => (
        <div key={section.title} className="flex flex-col gap-1 border-t border-line pt-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{section.title}</p>
          {paragraphsOf(section.text).map((p, i) => {
            if (!p.ability) return <MarkdownText key={i} text={p.text} className="text-xs text-zinc-400" />;
            const key = `${section.title}/${p.ability}`;
            const used = state.used.includes(key);
            return (
              <button
                key={i}
                type="button"
                aria-pressed={used}
                onClick={() => change((s) => ({ ...s, used: used ? s.used.filter((u) => u !== key) : [...s.used, key] }))}
                className={twMerge(
                  "flex w-full items-start gap-2 rounded-lg border border-transparent bg-transparent p-1.5 text-left text-xs font-normal text-zinc-200 hover:border-line hover:bg-zinc-800/60",
                  used && "opacity-45",
                )}
                title={used ? t.unuse : t.use}
              >
                <span
                  className={twMerge(
                    "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-zinc-500 text-[9px]",
                    used && "border-dnd-red bg-dnd-red text-white",
                  )}
                >
                  {used && <FaCheck aria-hidden />}
                </span>
                <span className="min-w-0">
                  <strong className={twMerge("italic text-zinc-100", used && "line-through")}>{p.ability}.</strong>{" "}
                  <MarkdownText text={p.text} className="inline [&_p]:inline" />
                </span>
              </button>
            );
          })}
        </div>
      ))}

      <div className="flex gap-1.5 border-t border-line pt-2">
        <button
          type="button"
          disabled={!state.used.length}
          onClick={() => change((s) => ({ ...s, used: [] }))}
          className="h-8 flex-1 rounded-lg bg-zinc-100 px-2.5 text-xs font-medium text-zinc-900 hover:bg-white"
        >
          {t.newRound}
        </button>
        <button
          type="button"
          onClick={() => window.confirm(t.resetConfirm) && change(() => FRESH)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-zinc-800 px-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700"
        >
          <FaRotateLeft aria-hidden /> {t.reset}
        </button>
      </div>
    </div>
  );
};

export default LiveStatBlock;
