"use client";

// What the player changes in play, shared by the character panel and the
// journal, so either can manage it: pools and Scars, the purse, Material and
// the items. Kept in the browser for now (see the play test page).

import { createContext, useContext } from "react";
import type { PlayState } from "@/lib/rules/play";
import type { Tables } from "@/lib/types/database.types";

type Row = Tables<"character_items">;

export type PlayStore = {
  state: PlayState;
  set: (next: PlayState) => void;
  items: Row[];
  coins: number;
  material: number;
  roundSilver: boolean;
};

const Context = createContext<PlayStore | null>(null);

export const PlayStoreProvider = Context.Provider;

/** The store and what can be done with it */
export const usePlay = () => {
  const store = useContext(Context);
  if (!store) throw new Error("usePlay outside PlayStoreProvider");
  const { state, set, items } = store;
  const patch = (p: Partial<PlayState>) => set({ ...state, ...p });
  const mapItem = (id: number, f: (r: Row) => Row | null) =>
    patch({ items: items.flatMap((r) => (r.id === id ? (f(r) ?? []) : [r])) });
  return {
    ...store,
    setCoins: (coins: number) => patch({ coins }),
    setMaterial: (material: number) => patch({ material: Math.max(0, material) }),
    setRoundSilver: (roundSilver: boolean) => patch({ roundSilver }),
    /** One more or one fewer; never below 0 */
    adjust: (id: number, delta: number) => mapItem(id, (r) => ({ ...r, quantity: Math.max(0, r.quantity + delta) })),
    /** Scar the item (it breaks), or mark it repaired */
    toggleBroken: (id: number) => mapItem(id, (r) => ({ ...r, broken: !r.broken })),
    toggleCarried: (id: number) => mapItem(id, (r) => ({ ...r, carried: !r.carried })),
    remove: (id: number) => mapItem(id, () => null),
  };
};
