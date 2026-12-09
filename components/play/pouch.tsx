"use client";

// The coin pouch: gold, (round silver,) silver and copper, and Material. One
// sum underneath, so a copper spent with none left breaks a silver, and ten
// coppers turn into a silver on their own.

import { twMerge } from "tailwind-merge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { useDict } from "@/lib/i18n/client";
import { formatCoins } from "@/lib/rules/format";
import { changeCoins, COIN_VALUE, coinsInUse, splitCoins } from "@/lib/rules/purse";
import CoinIcon from "./coinIcon";
import { MiniStepper } from "./itemControls";
import { usePlay } from "./playStore";

const Pouch: React.FC<{ tone?: "dark" | "paper"; className?: string }> = ({ tone = "dark", className }) => {
  const dict = useDict();
  const t = dict.play;
  const play = usePlay();
  const counts = splitCoins(play.coins, play.roundSilver);
  const dark = tone === "dark";

  return (
    <section className={twMerge("flex flex-col gap-2", className)} aria-label={t.pouch}>
      <ul className="grid grid-cols-1 gap-1">
        {coinsInUse(play.roundSilver).map((c) => (
          <li key={c} className="flex items-center gap-2">
            <CoinIcon coin={c} />
            <span className={twMerge("flex-1", dark ? "text-sm text-zinc-300" : "")}>{t.coins[c]}</span>
            <MiniStepper
              tone={tone}
              value={counts[c]}
              label={t.coins[c]}
              canDecrease={play.coins >= COIN_VALUE[c]}
              onChange={(d) => {
                const next = changeCoins(play.coins, c, d);
                if (next !== null) play.setCoins(next);
              }}
            />
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span className={twMerge("inline-flex w-[22px] justify-center text-xl", dark ? "text-zinc-300" : "text-dnd-ink")} aria-hidden>
            {RESOURCE_STYLES.material.icon}
          </span>
          <span className={twMerge("flex-1", dark ? "text-sm text-zinc-300" : "")}>{t.material}</span>
          <MiniStepper tone={tone} value={play.material} label={t.material} onChange={(d) => play.setMaterial(play.material + d)} />
        </li>
      </ul>
      <div className={twMerge("flex flex-wrap items-center justify-between gap-2 text-xs", dark ? "text-zinc-400" : "text-dnd-ink/70")}>
        <span>
          {t.total}: {formatCoins(play.coins, dict.lang)}
        </span>
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={play.roundSilver}
            onChange={(e) => play.setRoundSilver(e.target.checked)}
            className={dark ? "accent-zinc-100" : "accent-dnd-red"}
          />
          {t.roundSilver}
        </label>
      </div>
    </section>
  );
};

export default Pouch;
