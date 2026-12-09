"use client";

// Exhausting or scarring one pool. The player types how much to exhaust or
// what level the Scar is; for Body, armour comes off on its own when the
// points avert a hit, or when the Scar comes from a hit's damage.

import { useState } from "react";
import { RESOURCE_NAMES } from "@/lib/rules/format";
import {
  exhaustCost,
  SCAR_POINTS,
  scarLevelFromHit,
  type Pool,
  type PoolView,
} from "@/lib/rules/play";
import Button from "@/components/ui/button";
import { Overline } from "@/components/ui/typography";
import Alert from "@/components/ui/alert";
import NumberStepper from "@/components/ui/numberStepper";
import Segmented from "@/components/ui/segmented";
import Modal from "@/components/ui/modal";

type Mode = "exhaust" | "scar";

export type PoolAction =
  | { kind: "exhaust"; amount: number }
  | { kind: "exhaust-and-scar"; amount: number; level: number; note: string }
  | { kind: "scar"; level: number; note: string };

const ActionDialog: React.FC<{
  pool: Pool | null;
  view: PoolView | null;
  dangerLevel: number;
  armourRating: number;
  onClose: () => void;
  onApply: (pool: Pool, action: PoolAction) => void;
}> = ({ pool, view, ...rest }) =>
  pool && view ? (
    // Keyed so every opening starts from the defaults
    <Form key={pool} pool={pool} view={view} {...rest} />
  ) : null;

const Form: React.FC<{
  pool: Pool;
  view: PoolView;
  dangerLevel: number;
  armourRating: number;
  onClose: () => void;
  onApply: (pool: Pool, action: PoolAction) => void;
}> = ({ pool, view, dangerLevel, armourRating, onClose, onApply }) => {
  const isBody = pool === "body";
  const [mode, setMode] = useState<Mode>("exhaust");
  // Exhaust
  const [amount, setAmount] = useState(dangerLevel);
  const [hit, setHit] = useState(false);
  // Scar
  const [fromHit, setFromHit] = useState(false);
  const [level, setLevel] = useState(1);
  const [damage, setDamage] = useState(4);
  const [note, setNote] = useState("");

  const name = RESOURCE_NAMES[pool];
  const cost = exhaustCost(amount, armourRating, isBody && hit);
  const missing = Math.max(0, cost - view.fresh);
  // One Scar covers the rest: each level gives 2 points
  const coverLevel = Math.ceil(missing / SCAR_POINTS);
  const scarLevel = isBody && fromHit ? scarLevelFromHit(damage, armourRating) : level;
  const overflows = (lvl: number) => lvl > view.open;

  const apply = (action: PoolAction) => {
    onApply(pool, action);
    onClose();
  };

  return (
    <Modal size="sm" tone="dark" bodyClassName="flex flex-col gap-4"
      isOpen
      onClose={onClose}
      title={name}
      description={`${view.fresh} of ${view.size} points left · Danger Level ${dangerLevel}`}
      footer={
        <>
          <Button variant="dark-ghost" onClick={onClose}>
            Cancel
          </Button>
          {mode === "exhaust" ? (
            missing > 0 ? (
              <Button
                variant="danger"
                onClick={() =>
                  apply({ kind: "exhaust-and-scar", amount: view.fresh, level: coverLevel, note })
                }
              >
                Exhaust {view.fresh}, Scar {coverLevel}
              </Button>
            ) : (
              <Button variant="light" onClick={() => apply({ kind: "exhaust", amount: cost })} disabled={cost === 0}>
                Exhaust {cost}
              </Button>
            )
          ) : (
            <Button
              variant={scarLevel > 0 ? "danger" : "dark"}
              onClick={() => apply({ kind: "scar", level: scarLevel, note })}
              disabled={scarLevel === 0}
            >
              {scarLevel > 0 ? `Take a level-${scarLevel} Scar` : "Absorbed"}
            </Button>
          )}
        </>
      }
    >
      <Segmented<Mode> tone="dark"
        value={mode}
        onChange={setMode}
        options={[
          { value: "exhaust", label: "Exhaust" },
          { value: "scar", label: "Scar" },
        ]}
        className="self-start"
      />

      {mode === "exhaust" ? (
        <>
          <div className="flex items-center justify-between">
            <Overline tone="dark">Points to exhaust</Overline>
            <NumberStepper tone="dark" value={amount} onChange={setAmount} min={0} max={20} label="Points to exhaust" />
          </div>
          {isBody && (
            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input type="checkbox" checked={hit} onChange={(e) => setHit(e.target.checked)} className="accent-zinc-100" />
              Averting a hit (armour −{armourRating}, at least 1)
            </label>
          )}
          {cost !== amount && <Alert tone="dark">Armour takes it down to {cost}.</Alert>}
          {missing > 0 && (
            <Alert tone="dark" kind={overflows(coverLevel) ? "danger" : "warning"}>
              {view.fresh} left, {missing} short. A level-{coverLevel} Scar gives {coverLevel * SCAR_POINTS}{" "}
              points to cover the rest; anything over is lost.
              {overflows(coverLevel) && " It's bigger than the boxes left: the pool overflows and dying begins."}
            </Alert>
          )}
        </>
      ) : (
        <>
          {isBody && (
            <Segmented<"level" | "hit"> tone="dark"
              value={fromHit ? "hit" : "level"}
              onChange={(v) => setFromHit(v === "hit")}
              options={[
                { value: "level", label: "By level" },
                { value: "hit", label: "From a hit" },
              ]}
              className="self-start"
            />
          )}
          {isBody && fromHit ? (
            <>
              <div className="flex items-center justify-between">
                <Overline tone="dark">Damage roll</Overline>
                <NumberStepper tone="dark" value={damage} onChange={setDamage} min={0} max={40} label="Damage roll" />
              </div>
              <Alert tone="dark">
                ({damage} − armour {armourRating}) ÷ 2, rounded up ={" "}
                {scarLevel > 0 ? `a level-${scarLevel} Scar` : "absorbed, no Scar"}.
              </Alert>
            </>
          ) : (
            <div className="flex items-center justify-between">
              <Overline tone="dark">Scar level</Overline>
              <NumberStepper tone="dark" value={level} onChange={setLevel} min={1} max={20} label="Scar level" />
            </div>
          )}
          <Alert tone="dark">Taken to avert a failure, it gives {SCAR_POINTS} points to spend at once.</Alert>
          {overflows(scarLevel) && (
            <Alert tone="dark" kind="danger">
              Only {view.open} {view.open === 1 ? "box is" : "boxes are"} open: the Scar overflows the pool and
              dying begins.
            </Alert>
          )}
        </>
      )}

      {(mode === "scar" || missing > 0) && (
        <label className="flex flex-col gap-1">
          <Overline tone="dark">What happened</Overline>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={pool === "body" ? "Slashed arm" : pool === "soul" ? "Nightmares" : "Mocked in the square"}
            className="h-9 rounded-lg border border-white/10 bg-zinc-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-2 focus:outline-zinc-400"
          />
        </label>
      )}
    </Modal>
  );
};

export default ActionDialog;
