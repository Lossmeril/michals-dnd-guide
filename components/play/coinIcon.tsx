// Coins as the table knows them: copper a bronze triangle, silver a square
// with cut corners, round silver a big silver disc, gold a gold disc.

import type { Coin } from "@/lib/rules/purse";

const FILL: Record<Coin, { face: string; edge: string }> = {
  cp: { face: "#b87333", edge: "#7a4a1f" },
  sp: { face: "#d7dbe0", edge: "#8a9099" },
  rs: { face: "#d7dbe0", edge: "#8a9099" },
  gp: { face: "#f2c14e", edge: "#a87b12" },
};

const CoinIcon: React.FC<{ coin: Coin; size?: number; className?: string }> = ({ coin, size = 22, className }) => {
  const { face, edge } = FILL[coin];
  const common = { fill: face, stroke: edge, strokeWidth: 2 };
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden>
      {coin === "cp" && <polygon points="12,3 21.5,20 2.5,20" {...common} strokeLinejoin="round" />}
      {coin === "sp" && <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" {...common} />}
      {coin === "rs" && (
        <>
          <circle cx="12" cy="12" r="10" {...common} />
          <circle cx="12" cy="12" r="6" fill="none" stroke={edge} strokeWidth={1.2} />
        </>
      )}
      {coin === "gp" && (
        <>
          <circle cx="12" cy="12" r="8.5" {...common} />
          <circle cx="12" cy="12" r="5" fill="none" stroke={edge} strokeWidth={1} opacity={0.6} />
        </>
      )}
    </svg>
  );
};

export default CoinIcon;
