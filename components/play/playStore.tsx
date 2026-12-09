"use client";

// What changes in play, shared by the character panel and the journal so
// either can manage it: pools and Scars, the purse, Material, the items, and
// the player's options. Every change shows at once and is saved behind it;
// if a save fails, the change is rolled back and a toast says why.
//
// Changes made elsewhere (the DM, another tab) arrive live and replace what's
// shown, except while one of this screen's own saves of the same kind is on
// its way: then the later save wins, as anywhere else.
//
// Pools and Scars belong to the character in this campaign; the purse and
// the items to the character everywhere; the options to the player's seat.

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  deleteInventoryRow,
  fetchPlayState,
  savePlayState,
  setPlayerSettings,
  setPurse,
  updateInventoryRow,
  type Seat,
} from "@/lib/endpoints/play";
import { useDict } from "@/lib/i18n/client";
import { backgroundVariant, type Build, type Rulebook } from "@/lib/rules/character";
import { emptyPlayState, playStateChanges, playStateFromRow, type PlayState } from "@/lib/rules/play";
import { readSettings, type PlayerSettings } from "@/lib/rules/playerSettings";
import type { Tables } from "@/lib/types/database.types";
import { createClient } from "@/utils/supabase/client";

type Row = Tables<"character_items">;

const usePlaySession = ({
  seat,
  rb,
  build,
  character,
  inventory,
}: {
  seat: Seat;
  rb: Rulebook;
  build: Build;
  character: Tables<"characters">;
  inventory: Row[];
}) => {
  const t = useDict().play;
  const failed = (e: unknown) => toast.error(e instanceof Error ? `${t.saveFailed} ${e.message}` : t.saveFailed);

  // Saves still on their way, per kind; live changes of that kind wait for them
  const pending = useRef({ state: 0, purse: 0, items: 0 });
  const track = <T,>(kind: keyof typeof pending.current, saving: Promise<T>) => {
    pending.current[kind]++;
    return saving.finally(() => pending.current[kind]--);
  };

  // --- Pools, Scars, Danger Level, dying: this campaign's row ---------------
  const [state, setState] = useState<PlayState>(emptyPlayState);
  const [loaded, setLoaded] = useState(false);
  const stateRef = useRef(state);
  useEffect(() => {
    let live = true;
    fetchPlayState(seat.campaignId, seat.characterId).then(
      (row) => {
        if (!live) return;
        const s = playStateFromRow(row);
        stateRef.current = s;
        setState(s);
        setLoaded(true);
      },
      (e) => live && failed(e),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per seat
  }, [seat.campaignId, seat.characterId]);

  const set = (next: PlayState) => {
    const before = stateRef.current;
    const changes = playStateChanges(before, next);
    stateRef.current = next;
    setState(next);
    if (Object.keys(changes).length === 0) return;
    track("state", savePlayState(seat.campaignId, seat.characterId, changes)).catch((e) => {
      stateRef.current = before;
      setState(before);
      failed(e);
    });
  };

  // --- Purse and Material: the character's, everywhere ---------------------
  const variant = backgroundVariant(rb, build);
  const [purse, setPurseState] = useState({
    coins: character.coins_copper ?? variant?.coins_copper ?? 0,
    material: character.material ?? variant?.material ?? 0,
  });
  const purseRef = useRef(purse);
  const savePurse = (next: { coins: number; material: number }) => {
    const before = purseRef.current;
    purseRef.current = next;
    setPurseState(next);
    // Both go in, so the first change also fixes the starting purse in place
    track("purse", setPurse(character.id, next.coins, next.material)).catch((e) => {
      purseRef.current = before;
      setPurseState(before);
      failed(e);
    });
  };

  // --- Items: the character's, everywhere ----------------------------------
  const [items, setItems] = useState<Row[]>(inventory);
  const itemsRef = useRef(items);
  const changeItem = (id: number, f: (r: Row) => Row | null) => {
    const before = itemsRef.current;
    const row = before.find((r) => r.id === id);
    if (!row) return;
    const next = f(row);
    const list = before.flatMap((r) => (r.id === id ? (next ?? []) : [r]));
    itemsRef.current = list;
    setItems(list);
    const saving = next
      ? updateInventoryRow(id, { quantity: next.quantity, broken: next.broken, carried: next.carried })
      : deleteInventoryRow(id);
    track("items", saving).catch((e) => {
      itemsRef.current = before;
      setItems(before);
      failed(e);
    });
  };

  // --- The player's options in this campaign --------------------------------
  const [settings, setSettings] = useState<PlayerSettings>(() => readSettings(seat.settings));
  const changeSettings = (patch: Partial<PlayerSettings>) => {
    const before = settings;
    setSettings({ ...before, ...patch });
    // Only the player's own seat keeps them; a DM looking on changes their view only
    if (!seat.isMine) return;
    setPlayerSettings(seat.campaignId, patch).catch((e) => {
      setSettings(before);
      failed(e);
    });
  };

  // --- Live: what others change shows here --------------------------------
  useEffect(() => {
    const supabase = createClient();
    const { campaignId, characterId } = seat;
    const channel = supabase
      .channel(`play-${campaignId}-${characterId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "character_play_state", filter: `character_id=eq.${characterId}` },
        (e) => {
          const row = e.new as Tables<"character_play_state">;
          if (e.eventType === "DELETE" || row.campaign_id !== campaignId || pending.current.state) return;
          const s = playStateFromRow(row);
          stateRef.current = s;
          setState(s);
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "characters", filter: `id=eq.${characterId}` },
        (e) => {
          const row = e.new as Tables<"characters">;
          if (pending.current.purse) return;
          const next = {
            coins: row.coins_copper ?? purseRef.current.coins,
            material: row.material ?? purseRef.current.material,
          };
          purseRef.current = next;
          setPurseState(next);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "character_items", filter: `character_id=eq.${characterId}` },
        (e) => {
          if (pending.current.items) return;
          const list = itemsRef.current;
          let next: Row[];
          if (e.eventType === "DELETE") {
            next = list.filter((r) => r.id !== (e.old as Row).id);
          } else {
            const row = e.new as Row;
            next = list.some((r) => r.id === row.id) ? list.map((r) => (r.id === row.id ? row : r)) : [...list, row];
          }
          itemsRef.current = next;
          setItems(next);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [seat]);

  return {
    seat,
    loaded,
    state,
    set,
    /** A change worked out from the latest state, for results that land later (a die still rolling) */
    update: (change: (s: PlayState) => PlayState) => set(change(stateRef.current)),
    items,
    coins: purse.coins,
    material: purse.material,
    settings,
    roundSilver: settings.roundSilver,
    setCoins: (coins: number) => savePurse({ ...purseRef.current, coins: Math.max(0, coins) }),
    setMaterial: (material: number) => savePurse({ ...purseRef.current, material: Math.max(0, material) }),
    changeSettings,
    setRoundSilver: (roundSilver: boolean) => changeSettings({ roundSilver }),
    /** One more or one fewer; never below 0 */
    adjust: (id: number, delta: number) => changeItem(id, (r) => ({ ...r, quantity: Math.max(0, r.quantity + delta) })),
    /** Scar the item (it breaks), or mark it repaired */
    toggleBroken: (id: number) => changeItem(id, (r) => ({ ...r, broken: !r.broken })),
    toggleCarried: (id: number) => changeItem(id, (r) => ({ ...r, carried: !r.carried })),
    remove: (id: number) => changeItem(id, () => null),
  };
};

export type PlayStore = ReturnType<typeof usePlaySession>;

const Context = createContext<PlayStore | null>(null);

/** Loads a seat's play and shares it with everything inside */
export const PlaySession: React.FC<Parameters<typeof usePlaySession>[0] & { children: React.ReactNode }> = ({
  children,
  ...props
}) => {
  const store = usePlaySession(props);
  return <Context.Provider value={store}>{children}</Context.Provider>;
};

/** The store and what can be done with it */
export const usePlay = () => {
  const store = useContext(Context);
  if (!store) throw new Error("usePlay outside PlaySession");
  return store;
};
