// What a roll's result means, in words and a colour: shared by the dice tray
// and the table's roll log.

import type { Dict } from "@/lib/i18n/dictionaries";
import type { RollKind, RollResult } from "@/lib/rules/dice";

/** What a result means, in words and a colour: success, failure, a critical hit, dying saves */
export const verdictOf = (
  kind: RollKind,
  result: Pick<RollResult, "outcome">,
  t: Dict["dice"],
): { text: string; tone: string } | null => {
  const o = result.outcome;
  if (o?.kind === "success" || o?.kind === "failure") {
    const crit = o.critical ? (kind === "challenge" ? t.criticalChallenge : t.critical) : null;
    if (kind === "challenge") return crit ? { text: crit, tone: "text-amber-300" } : null;
    return {
      text: [o.kind === "success" ? t.success : t.failure, crit].filter(Boolean).join(" · "),
      tone: o.kind === "success" ? "text-emerald-300" : "text-red-300",
    };
  }
  if (o?.kind === "dying")
    return { text: t.dyingResult(o.successes, o.failures), tone: o.successes ? "text-emerald-300" : "text-red-300" };
  return null;
};
