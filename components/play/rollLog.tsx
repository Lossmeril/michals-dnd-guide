"use client";

// The table's roll log: every roll made in the campaign, newest first, live
// for everyone at the table. The dice tray posts to it on its own (through
// useRollLog); the DM can roll behind the screen, and clear the log.

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { FaEyeSlash, FaTrash } from "react-icons/fa6";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import { addRoll, clearRolls, fetchRolls } from "@/lib/endpoints/play";
import { useDict } from "@/lib/i18n/client";
import { notationOf, type RollKind, type RollResult, type RollSetup } from "@/lib/rules/dice";
import type { Json, Tables } from "@/lib/types/database.types";
import { createClient } from "@/utils/supabase/client";
import { verdictOf } from "./dice/verdict";

type Row = Tables<"campaign_rolls">;

/** What a roll keeps of its setup and result: enough to show it again */
export type LoggedRoll = {
  kind: RollKind;
  notation: string;
  bonus: number;
  source?: string;
  dice: { sides: number; value: number; kept: boolean; base: boolean }[];
  total: number;
  outcome: RollResult["outcome"];
};

const readLogged = (j: Json): LoggedRoll | null => {
  if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  const r = j as unknown as LoggedRoll;
  return Array.isArray(r.dice) && typeof r.total === "number" ? r : null;
};

/** Who rolls from here: a character, or the DM for themselves */
export type Roller = { who: string; characterId: number | null };

type LogApi = {
  /** Newest first */
  rolls: Row[];
  /** The newest roll that was already there when the table opened: later ones are new */
  baseline: number;
  isDm: boolean;
  /** The DM's next rolls go behind the screen */
  hidden: boolean;
  setHidden: (h: boolean) => void;
  post: (roller: Roller, setup: RollSetup, result: RollResult) => void;
  clear: () => void;
};

const LogContext = createContext<LogApi | null>(null);

/** The log, or null outside the table (the dice tray then just rolls) */
export const useRollLog = () => useContext(LogContext);

const KEEP = 100;

export const RollLogProvider: React.FC<{ campaignId: number; isDm: boolean; children: React.ReactNode }> = ({
  campaignId,
  isDm,
  children,
}) => {
  const dict = useDict();
  const t = dict.play.rollLog;
  const [rolls, setRolls] = useState<Row[]>([]);
  const [hidden, setHidden] = useState(false);
  const [baseline, setBaseline] = useState(Infinity);
  const seen = useRef(new Set<number>());

  const take = (rows: Row[]) =>
    setRolls((list) => {
      const fresh = rows.filter((r) => !seen.current.has(r.id));
      fresh.forEach((r) => seen.current.add(r.id));
      if (!fresh.length) return list;
      return [...fresh, ...list].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id).slice(0, KEEP);
    });

  useEffect(() => {
    let live = true;
    fetchRolls(campaignId, KEEP).then(
      (rows) => {
        if (!live) return;
        take(rows);
        setBaseline(rows.reduce((max, r) => Math.max(max, r.id), 0));
      },
      (e) => {
        console.warn(e);
        if (live) setBaseline(0);
      },
    );
    const supabase = createClient();
    const channel = supabase
      .channel(`rolls:${campaignId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "campaign_rolls", filter: `campaign_id=eq.${campaignId}` },
        (e) => {
          if (e.eventType === "INSERT") take([e.new as Row]);
          if (e.eventType === "DELETE") {
            const id = (e.old as Row).id;
            setRolls((list) => list.filter((r) => r.id !== id));
          }
        },
      )
      .subscribe();
    return () => {
      live = false;
      supabase.removeChannel(channel);
    };
  }, [campaignId]);

  const api: LogApi = {
    rolls,
    baseline,
    isDm,
    hidden: isDm && hidden,
    setHidden,
    post: (roller, setup, result) => {
      const logged: LoggedRoll = {
        kind: setup.kind,
        notation: notationOf(setup, dict.lang),
        bonus: setup.kind === "dying" ? 0 : setup.bonus,
        source: setup.source,
        dice: result.dice.map((d) => ({ sides: d.sides, value: d.value, kept: d.kept, base: d.base })),
        total: result.total,
        outcome: result.outcome,
      };
      addRoll({
        campaignId,
        characterId: roller.characterId,
        who: roller.who,
        label: setup.label ?? null,
        result: logged as unknown as Json,
        hidden: isDm && hidden,
      }).catch((e) => {
        console.warn(e);
        toast.error(t.saveFailed);
      });
    },
    clear: () => {
      const before = rolls;
      setRolls([]);
      clearRolls(campaignId).then(
        () => toast.success(t.cleared),
        (e) => {
          console.warn(e);
          setRolls(before);
          toast.error(t.clearFailed);
        },
      );
    },
  };

  return <LogContext.Provider value={api}>{children}</LogContext.Provider>;
};

const time = (iso: string, lang: string) =>
  new Date(iso).toLocaleTimeString(lang === "cs" ? "cs-CZ" : "en-GB", { hour: "2-digit", minute: "2-digit" });

/** One roll as a line of the terminal: time, who, what, the dice, the total, what it means */
export const RollLine: React.FC<{ row: Row; className?: string }> = ({ row, className }) => {
  const dict = useDict();
  const r = readLogged(row.result);
  if (!r) return null;
  const verdict = verdictOf(r.kind, r, dict.dice);
  const what = [row.label, r.source].filter(Boolean).join(" · ");
  return (
    <p
      className={twMerge("leading-snug", row.hidden && "opacity-60", className)}
      title={[r.notation, what].filter(Boolean).join(" · ")}
    >
      <span className="text-zinc-600">{time(row.created_at, dict.lang)} </span>
      {row.hidden && <FaEyeSlash className="mr-1 inline h-2.5 w-2.5 text-zinc-500" aria-label={dict.play.rollLog.hidden} />}
      <span className="font-semibold text-dnd-red">{row.who}</span>
      {row.label && <span className="text-zinc-400"> · {row.label}</span>}
      <span className="text-zinc-500">
        {" "}
        [
        {r.dice.map((d, i) => (
          <span key={i} className={twMerge(i > 0 && "ml-1", d.kept ? "text-zinc-300" : "text-zinc-600 line-through")}>
            {d.value}
          </span>
        ))}
        ]{r.bonus !== 0 && (r.bonus > 0 ? ` +${r.bonus}` : ` −${-r.bonus}`)} ={" "}
      </span>
      <span className="font-bold text-zinc-50">{r.total}</span>
      {verdict?.text && <span className={twMerge("ml-1.5", verdict.tone)}>{verdict.text}</span>}
    </p>
  );
};

/** The log as a terminal: oldest at the top, the newest at the bottom, kept in view */
export const RollTerminal: React.FC = () => {
  const t = useDict().play.rollLog;
  const log = useRollLog();
  const end = useRef<HTMLDivElement>(null);
  const newest = log?.rolls[0]?.id;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [newest]);
  if (!log) return null;
  return (
    <div className="flex flex-col gap-0.5 font-mono text-[11px]">
      {log.rolls.length === 0 && <p className="text-zinc-500">{t.empty}</p>}
      {[...log.rolls].reverse().map((r) => (
        <RollLine key={r.id} row={r} />
      ))}
      <div ref={end} />
    </div>
  );
};

/** The log's clear button, for the DM, in its title bar */
export const ClearLogButton: React.FC = () => {
  const t = useDict().play.rollLog;
  const log = useRollLog();
  if (!log?.isDm || log.rolls.length === 0) return null;
  return (
    <button
      type="button"
      onClick={log.clear}
      title={t.clear}
      aria-label={t.clear}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100"
    >
      <FaTrash className="h-2.5 w-2.5" aria-hidden />
    </button>
  );
};

/** The DM's switch in the dice tray: roll behind the screen */
export const HiddenToggle: React.FC = () => {
  const t = useDict().play.rollLog;
  const log = useRollLog();
  if (!log?.isDm) return null;
  return (
    <label className="flex cursor-pointer items-start gap-2 text-sm text-zinc-300">
      <input
        type="checkbox"
        checked={log.hidden}
        onChange={(e) => log.setHidden(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-dnd-red"
      />
      <span>
        <span className="font-semibold">{t.hidden}</span>
        <span className="block text-xs text-zinc-500">{t.hiddenHint}</span>
      </span>
    </label>
  );
};
