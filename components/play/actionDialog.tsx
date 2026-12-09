"use client";

// Exhausting or scarring one pool. The player types how much to exhaust or
// what level the Scar is; for Body, armour comes off on its own when the
// points avert a hit, or when the Scar comes from a hit's damage.

import { useState } from "react";
import { useDict } from "@/lib/i18n/client";
import { resourceName } from "@/lib/rules/format";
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
  const dict = useDict();
  const t = dict.play.dialog;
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

  const name = resourceName(pool, dict.lang);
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
      description={`${dict.play.pointsLeft(view.fresh, view.size)} · ${dict.play.dangerLevel} ${dangerLevel}`}
      footer={
        <>
          <Button variant="dark-ghost" onClick={onClose}>
            {dict.play.cancel}
          </Button>
          {mode === "exhaust" ? (
            missing > 0 ? (
              <Button
                variant="danger"
                onClick={() =>
                  apply({ kind: "exhaust-and-scar", amount: view.fresh, level: coverLevel, note })
                }
              >
                {t.exhaustAndScar(view.fresh, coverLevel)}
              </Button>
            ) : (
              <Button variant="light" onClick={() => apply({ kind: "exhaust", amount: cost })} disabled={cost === 0}>
                {t.exhaustN(cost)}
              </Button>
            )
          ) : (
            <Button
              variant={scarLevel > 0 ? "danger" : "dark"}
              onClick={() => apply({ kind: "scar", level: scarLevel, note })}
              disabled={scarLevel === 0}
            >
              {scarLevel > 0 ? t.takeScar(scarLevel) : t.absorbed}
            </Button>
          )}
        </>
      }
    >
      <Segmented<Mode> tone="dark"
        value={mode}
        onChange={setMode}
        options={[
          { value: "exhaust", label: t.exhaust },
          { value: "scar", label: t.scar },
        ]}
        className="self-start"
      />

      {mode === "exhaust" ? (
        <>
          <div className="flex items-center justify-between">
            <Overline tone="dark">{t.pointsToExhaust}</Overline>
            <NumberStepper tone="dark" value={amount} onChange={setAmount} min={0} max={20} label={t.pointsToExhaust} />
          </div>
          {isBody && (
            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input type="checkbox" checked={hit} onChange={(e) => setHit(e.target.checked)} className="accent-zinc-100" />
              {t.avertingHit(armourRating)}
            </label>
          )}
          {cost !== amount && <Alert tone="dark">{t.armourTakes(cost)}</Alert>}
          {missing > 0 && (
            <Alert tone="dark" kind={overflows(coverLevel) ? "danger" : "warning"}>
              {t.short(view.fresh, missing, coverLevel, coverLevel * SCAR_POINTS)}
              {overflows(coverLevel) && t.overflowsToo}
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
                { value: "level", label: t.byLevel },
                { value: "hit", label: t.fromHit },
              ]}
              className="self-start"
            />
          )}
          {isBody && fromHit ? (
            <>
              <div className="flex items-center justify-between">
                <Overline tone="dark">{t.damageRoll}</Overline>
                <NumberStepper tone="dark" value={damage} onChange={setDamage} min={0} max={40} label={t.damageRoll} />
              </div>
              <Alert tone="dark">
                {t.hitMaths(damage, armourRating, scarLevel)}
              </Alert>
            </>
          ) : (
            <div className="flex items-center justify-between">
              <Overline tone="dark">{t.scarLevel}</Overline>
              <NumberStepper tone="dark" value={level} onChange={setLevel} min={1} max={20} label={t.scarLevel} />
            </div>
          )}
          <Alert tone="dark">{t.scarPoints(SCAR_POINTS)}</Alert>
          {overflows(scarLevel) && (
            <Alert tone="dark" kind="danger">
              {t.overflow(view.open)}
            </Alert>
          )}
        </>
      )}

      {(mode === "scar" || missing > 0) && (
        <label className="flex flex-col gap-1">
          <Overline tone="dark">{t.whatHappened}</Overline>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t.placeholders[pool]}
            className="h-9 rounded-lg border border-white/10 bg-zinc-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-2 focus:outline-zinc-400"
          />
        </label>
      )}
    </Modal>
  );
};

export default ActionDialog;
