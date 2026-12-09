"use client";

// The dice tray: a modal with the dice picker on the side and the 3D tray
// (or plain numbers) beside it. Anything in play opens it through useDice()
// with the dice and bonus already set: a skill, a weapon, a dying roll.

import type DiceBox from "@3d-dice/dice-box";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { GiRollingDices } from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import Button from "@/components/ui/button";
import { DieFace, DieIcon, type DieSides } from "@/components/ui/dice";
import Modal from "@/components/ui/modal";
import NumberStepper from "@/components/ui/numberStepper";
import Segmented from "@/components/ui/segmented";
import { Overline } from "@/components/ui/typography";
import { useDict } from "@/lib/i18n/client";
import {
  baseDice,
  DIE_SIZES,
  emptySetup,
  evaluate,
  groupsOf,
  notationOf,
  throwPlain,
  type Edge,
  type RollKind,
  type RollResult,
  type RollSetup,
} from "@/lib/rules/dice";
import { readTheme, THEME_SWATCH } from "@/lib/theme";
import { usePlay } from "../playStore";
import { loadDiceBox, mountDiceBox, throwDice, unmountDiceBox } from "./diceBox";

export type RollOption = { label: string; setup: RollSetup };
type OpenOptions = {
  /** Other ways to roll the same thing, e.g. a weapon's attack and damage */
  options?: RollOption[];
  /** Called once per roll with the result, e.g. to record a dying roll */
  onResult?: (result: RollResult, setup: RollSetup) => void;
};
type DiceApi = { open: (setup?: RollSetup, opts?: OpenOptions) => void };

const DiceContext = createContext<DiceApi>({ open: () => {} });
export const useDice = () => useContext(DiceContext);

/** The bonus dice's colour; the kind's own dice take the theme's accent */
const EXTRA_COLOUR = "#b8913f";

type BoxState = "off" | "loading" | "ready" | "failed";

export const DiceProvider: React.FC<{
  children: React.ReactNode;
  /** 3D dice; off shows plain numbers */
  animate?: boolean;
}> = ({ children, animate = true }) => {
  const [open, setOpen] = useState(false);
  const [setup, setSetup] = useState<RollSetup>(emptySetup);
  const [opts, setOpts] = useState<OpenOptions>({});
  const api: DiceApi = {
    open: (s, o = {}) => {
      setSetup(s ?? emptySetup());
      setOpts(o);
      setOpen(true);
    },
  };
  return (
    <DiceContext.Provider value={api}>
      {children}
      <DiceTray
        animate={animate}
        isOpen={open}
        onClose={() => setOpen(false)}
        setup={setup}
        onSetup={setSetup}
        options={opts.options ?? []}
        onResult={opts.onResult}
      />
    </DiceContext.Provider>
  );
};

/** A small die button for a row: a skill, a weapon */
export const RollButton: React.FC<{ label: string; onClick: () => void; className?: string }> = ({
  label,
  onClick,
  className,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className={twMerge(
      "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-transparent p-0 text-zinc-300 hover:border-dnd-red hover:bg-zinc-800 hover:text-dnd-red",
      className,
    )}
  >
    <GiRollingDices className="h-4 w-4" />
  </button>
);

/** The dice tray for a seat in play, with the player's 3D setting */
export const PlayDiceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <DiceProvider animate={usePlay().settings.diceAnimation}>{children}</DiceProvider>
);

const DiceTray: React.FC<{
  animate: boolean;
  isOpen: boolean;
  onClose: () => void;
  setup: RollSetup;
  onSetup: (s: RollSetup) => void;
  options: RollOption[];
  onResult?: OpenOptions["onResult"];
}> = ({ animate, isOpen, onClose, setup, onSetup, options, onResult }) => {
  const dict = useDict();
  const t = dict.dice;
  const trayRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<DiceBox | null>(null);
  const [boxState, setBoxState] = useState<BoxState>("off");
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<RollResult | null>(null);
  const [recorded, setRecorded] = useState(false);
  // Each throw's number: a throw cut short by closing the tray reports nothing
  const throwRef = useRef(0);

  // The 3D world joins the tray while it's open, and goes back to its holder after
  useEffect(() => {
    if (!isOpen || !animate) return;
    let live = true;
    loadDiceBox().then((box) => {
      if (!live) return;
      if (!box || !trayRef.current) return setBoxState("failed");
      boxRef.current = box;
      mountDiceBox(box, trayRef.current);
      setBoxState("ready");
    });
    return () => {
      live = false;
      // A counter, not an element: bumping it voids a throw still in flight
      // eslint-disable-next-line react-hooks/exhaustive-deps
      throwRef.current++;
      setRolling(false);
      if (boxRef.current) unmountDiceBox(boxRef.current);
      boxRef.current = null;
      setBoxState("off");
    };
  }, [isOpen, animate]);

  const change = (patch: Partial<RollSetup>) => {
    onSetup({ ...setup, ...patch });
    setResult(null);
    setRecorded(false);
  };

  const groups = groupsOf(setup);
  const canRoll = groups.length > 0 && !rolling;
  const threeD = animate && boxState === "ready" && boxRef.current;
  // Until the world reports in, it's still loading
  const status: BoxState = animate && boxState === "off" ? "loading" : boxState;

  const roll = async () => {
    if (!canRoll) return;
    setRolling(true);
    setResult(null);
    setRecorded(false);
    const mine = ++throwRef.current;
    try {
      const accent = THEME_SWATCH[readTheme(document.documentElement.dataset.theme)];
      const thrown =
        threeD && boxRef.current
          ? await throwDice(
              boxRef.current,
              groups.map((g) => ({ ...g, themeColor: g.base || setup.kind === "sum" ? accent : EXTRA_COLOUR })),
            )
          : throwPlain(setup);
      if (mine !== throwRef.current) return;
      const r = evaluate(setup, thrown);
      setResult(r);
      if (onResult) {
        onResult(r, setup);
        setRecorded(setup.kind === "dying");
      }
    } catch (e) {
      // The tray closed mid-roll, or the world failed: nothing to report
      console.warn(e);
    } finally {
      if (mine === throwRef.current) setRolling(false);
    }
  };

  const kinds: RollKind[] = setup.kind === "dying" ? ["dying"] : ["sum", "skill", "challenge"];
  const base = baseDice(setup);

  return (
    <Modal
      tone="dark"
      isOpen={isOpen}
      onClose={onClose}
      title={setup.label ? t.rollThis(setup.label) : t.tray}
      description={[notationOf(setup, dict.lang), setup.source].filter(Boolean).join(" · ") || undefined}
      className="w-[min(72rem,calc(100vw-2rem))]"
      bodyClassName="p-0 sm:p-0"
    >
      <div className="flex flex-col md:h-[min(70vh,40rem)] md:flex-row">
        {/* The picker */}
        <aside className="flex shrink-0 flex-col border-b border-line md:w-72 md:border-b-0 md:border-r">
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          {options.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {options.map((o) => (
                <Button
                  key={o.label}
                  size="sm"
                  variant={o.label === setup.label ? "light" : "dark"}
                  onClick={() => change(o.setup)}
                >
                  {o.label.split(": ").pop()}
                </Button>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <Overline tone="dark">{t.kind}</Overline>
            <Segmented<RollKind>
              tone="dark"
              value={setup.kind}
              onChange={(kind) => change({ kind, edge: kind === "sum" ? "none" : setup.edge })}
              options={kinds.map((k) => ({ value: k, label: t.kinds[k] }))}
              className="self-stretch [&>button]:flex-1 [&>button]:px-1.5 [&>button]:text-xs"
            />
            <p className="text-xs text-zinc-400">{t.kindHints[setup.kind]}</p>
          </div>

          {(setup.kind === "skill" || setup.kind === "challenge") && (
            <div className="flex flex-col gap-1.5">
              <Overline tone="dark">{t.edge}</Overline>
              <Segmented<Edge>
                tone="dark"
                value={setup.edge}
                onChange={(edge) => change({ edge })}
                options={(["none", "advantage", "disadvantage"] as const).map((e) => ({ value: e, label: t.edges[e] }))}
                className="self-stretch [&>button]:flex-1 [&>button]:px-1.5 [&>button]:text-xs"
              />
            </div>
          )}

          <div className="flex flex-col gap-1">
            <Overline tone="dark">{t.dice}</Overline>
            {base && (
              <p className="mb-1 flex items-center gap-2 rounded-lg bg-zinc-800 px-2 py-1.5 text-sm">
                <DieIcon sides={base.sides as DieSides} className="h-5 w-5" />
                <span className="font-semibold tabular-nums">
                  {base.qty}
                  {dict.lang === "cs" ? "k" : "d"}
                  {base.sides}
                </span>
                <span className="text-xs text-zinc-400">{t.kinds[setup.kind]}</span>
              </p>
            )}
            {setup.kind !== "sum" && setup.kind !== "dying" && (
              <p className="text-xs text-zinc-500">{t.bonusDiceHint}</p>
            )}
            {/* A dying roll takes no bonuses: just its d20 */}
            <ul className={twMerge("flex flex-col", setup.kind === "dying" && "hidden")}>
              {DIE_SIZES.map((sides) => (
                <li key={sides} className="flex items-center gap-2 py-0.5">
                  <DieIcon
                    sides={sides}
                    className={twMerge("h-6 w-6", (setup.dice[sides] ?? 0) === 0 && "text-zinc-500")}
                  />
                  <span className="w-10 text-sm tabular-nums text-zinc-300">
                    {dict.lang === "cs" ? "k" : "d"}
                    {sides}
                  </span>
                  <span className="ml-auto">
                    <NumberStepper
                      tone="dark"
                      value={setup.dice[sides] ?? 0}
                      min={0}
                      max={20}
                      label={`d${sides}`}
                      onChange={(n) => change({ dice: { ...setup.dice, [sides]: n } })}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {setup.kind !== "dying" && (
            <div className="flex items-center justify-between">
              <Overline tone="dark">{t.bonus}</Overline>
              <NumberStepper
                tone="dark"
                value={setup.bonus}
                min={-20}
                max={30}
                label={t.bonus}
                onChange={(bonus) => change({ bonus })}
              />
            </div>
          )}

          </div>
          <div className="flex gap-2 border-t border-line p-4">
            <Button
              variant="dark-ghost"
              className={setup.kind === "dying" ? "hidden" : undefined}
              onClick={() => change({ dice: {}, bonus: setup.kind === "dying" ? 0 : setup.bonus, edge: "none" })}
            >
              {t.clear}
            </Button>
            <Button variant="primary" className="flex-1" disabled={!canRoll} onClick={roll}>
              <GiRollingDices className="h-5 w-5" />
              {rolling ? t.rolling : result ? t.rollAgain : t.roll}
            </Button>
          </div>
        </aside>

        {/* The tray */}
        <section className="relative min-h-80 flex-1 overflow-hidden bg-[radial-gradient(ellipse_at_center,#27272a_0%,#09090b_80%)]">
          <div ref={trayRef} className="absolute inset-0" />
          {status === "loading" && <Notice>{t.loading}</Notice>}
          {(!animate || status === "failed") && !result && (
            <Notice>{groups.length ? t.noAnimation : t.noDice}</Notice>
          )}
          {result && <ResultPanel setup={setup} result={result} recorded={recorded} />}
        </section>
      </div>
    </Modal>
  );
};

const Notice: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 px-6 text-center text-sm text-zinc-500">{children}</p>
);

const ResultPanel: React.FC<{ setup: RollSetup; result: RollResult; recorded: boolean }> = ({
  setup,
  result,
  recorded,
}) => {
  const t = useDict().dice;
  const o = result.outcome;
  let verdict: { text: string; tone: string } | null = null;
  if (o?.kind === "success" || o?.kind === "failure") {
    const crit = o.critical ? (setup.kind === "challenge" ? t.criticalChallenge : t.critical) : null;
    verdict =
      setup.kind === "challenge"
        ? { text: crit ?? "", tone: "text-amber-300" }
        : {
            text: [o.kind === "success" ? t.success : t.failure, crit].filter(Boolean).join(" · "),
            tone: o.kind === "success" ? "text-emerald-300" : "text-red-300",
          };
  }
  if (o?.kind === "dying")
    verdict = {
      text: t.dyingResult(o.successes, o.failures),
      tone: o.successes ? "text-emerald-300" : "text-red-300",
    };

  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-line bg-zinc-950/85 px-4 py-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {result.dice.map((d, i) => (
          <DieFace
            key={i}
            sides={d.sides as DieSides}
            value={d.value}
            dropped={!d.kept}
            className={twMerge("h-9 w-9", d.base || setup.kind === "sum" ? "bg-zinc-100" : "bg-amber-300")}
          />
        ))}
        {setup.kind !== "dying" && setup.bonus !== 0 && (
          <span className="ml-1 text-lg font-semibold tabular-nums text-zinc-300">
            {setup.bonus > 0 ? `+ ${setup.bonus}` : `− ${-setup.bonus}`}
          </span>
        )}
      </div>
      <div className="ml-auto flex items-baseline gap-3">
        {verdict?.text && <span className={twMerge("text-sm font-semibold", verdict.tone)}>{verdict.text}</span>}
        <span className="text-xs uppercase tracking-wider text-zinc-400">{t.total}</span>
        <span className="text-4xl font-bold tabular-nums leading-none text-zinc-50">{result.total}</span>
      </div>
      {recorded && <p className="w-full text-xs text-zinc-400">{t.recorded}</p>}
    </div>
  );
};
