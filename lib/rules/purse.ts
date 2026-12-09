// The coin pouch and consumables in play. Money is kept as one number in
// copper; the pouch shows it in coins and changes hands across them on its
// own: a copper spent with none left breaks a silver, ten coppers make one.
//
// 1 gp = 100 sp, 1 sp = 10 cp. At the table some groups use a "round silver",
// a big silver coin worth 10 sp, so nobody carries a hundred little ones.

export type Coin = "gp" | "rs" | "sp" | "cp";

export const COIN_VALUE: Record<Coin, number> = { gp: 1000, rs: 100, sp: 10, cp: 1 };

/** The coins in use, largest first */
export const coinsInUse = (roundSilver: boolean): Coin[] =>
  roundSilver ? ["gp", "rs", "sp", "cp"] : ["gp", "sp", "cp"];

/** A sum in copper as the fewest coins: gold has no cap, the rest stay below the next coin up */
export const splitCoins = (copper: number, roundSilver: boolean): Record<Coin, number> => {
  let rest = Math.max(0, Math.floor(copper));
  const out: Record<Coin, number> = { gp: 0, rs: 0, sp: 0, cp: 0 };
  for (const c of coinsInUse(roundSilver)) {
    out[c] = Math.floor(rest / COIN_VALUE[c]);
    rest -= out[c] * COIN_VALUE[c];
  }
  return out;
};

/** Adds (or takes, if negative) coins of one kind; null if there isn't enough money */
export const changeCoins = (copper: number, coin: Coin, delta: number) => {
  const next = copper + delta * COIN_VALUE[coin];
  return next < 0 ? null : next;
};

/**
 * Items that get used up, so the play view shows them with a counter:
 * ammunition and supplies. Everything else is counted too, but these come first.
 */
export const CONSUMABLES = new Set([
  "arrows",
  "bolts",
  "sling-bullets",
  "powder-and-shot",
  "rations",
  "torch",
  "oil-flask",
  "linen-bandages",
  "splints",
  "parchment",
  "ink",
  "coloured-inks",
  "sealing-wax",
  "blank-seals",
  "bowstring-wax",
  "fletching-feathers",
  "fabric-scraps",
  "cosmetics",
  "hair-dye",
]);

export const isConsumable = (itemId: string | null, category?: string | null) =>
  !!itemId && (CONSUMABLES.has(itemId) || (category === "ammunition" && !["quiver", "powder-flask"].includes(itemId)));
