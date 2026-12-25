"use client";

// A wiki stat block's state in play (wiki_stat_states), one copy for the whole
// table: the stat block applet and the Situation show and change the same
// points. Saved a moment after a change, also when nothing shows it any more.

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { fetchStatState, saveStatState } from "@/lib/endpoints/wiki";
import { FRESH_NPC_STATE, readNpcState, type NpcState } from "@/lib/rules/scene";

type Snap = { state: NpcState; loaded: boolean };
type Slot = { snap: Snap; subs: Set<() => void>; timer: ReturnType<typeof setTimeout> | null; loading: boolean; saving: number };
const EMPTY: Snap = { state: FRESH_NPC_STATE, loaded: false };
const slots = new Map<string, Slot>();

const slotOf = (key: string) => {
  let slot = slots.get(key);
  if (!slot) slots.set(key, (slot = { snap: EMPTY, subs: new Set(), timer: null, loading: false, saving: 0 }));
  return slot;
};
const put = (slot: Slot, snap: Snap) => {
  slot.snap = snap;
  slot.subs.forEach((f) => f());
};

/** Points kept somewhere else: an NPC in the Situation with its own */
export type OwnState = { state: NpcState; onChange: (next: (s: NpcState) => NpcState) => void };

export const useStatState = (campaignId: number, entryId: number | null | undefined, own?: OwnState) => {
  const key = entryId == null || own ? null : `${campaignId}:${entryId}`;
  const snap = useSyncExternalStore(
    useCallback(
      (f) => {
        if (!key) return () => {};
        const { subs } = slotOf(key);
        subs.add(f);
        return () => subs.delete(f);
      },
      [key],
    ),
    () => (key ? slotOf(key).snap : EMPTY),
    () => EMPTY,
  );

  useEffect(() => {
    if (!key || entryId == null) return;
    const slot = slotOf(key);
    // What's here is newer than what's saved while a change waits
    if (slot.loading || slot.timer || slot.saving) return;
    slot.loading = true;
    const before = slot.snap;
    fetchStatState(campaignId, entryId)
      .then(
        // A change made meanwhile wins
        (s) => put(slot, slot.snap === before ? { state: readNpcState(s), loaded: true } : { ...slot.snap, loaded: true }),
        () => put(slot, { ...slot.snap, loaded: true }),
      )
      .finally(() => (slot.loading = false));
  }, [key, campaignId, entryId]);

  const change = (next: (s: NpcState) => NpcState) => {
    if (own) return own.onChange(next);
    if (!key || entryId == null) return;
    const slot = slotOf(key);
    put(slot, { state: next(slot.snap.state), loaded: true });
    if (slot.timer) clearTimeout(slot.timer);
    slot.timer = setTimeout(() => {
      slot.timer = null;
      slot.saving++;
      saveStatState(campaignId, entryId, slot.snap.state)
        .catch((e) => toast.error((e as Error).message))
        .finally(() => slot.saving--);
    }, 400);
  };
  return own ? ([own.state, change, true] as const) : ([snap.state, change, snap.loaded] as const);
};
