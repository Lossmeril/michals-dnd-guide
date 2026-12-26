"use client";

// The party as the DM's table sees it: every player character's play and
// purse and items, kept live, and the controls to change them (exhaustion,
// Scars, Danger Level, coins, Material, the inventory), for the Situation and one-character windows.

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { GiDeathSkull } from "react-icons/gi";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { fetchCharacterBuild } from "@/lib/endpoints/character_build";
import {
  addInventoryRows,
  deleteInventoryRow,
  fetchCampaignPlayStates,
  fetchPlaySeats,
  savePlayState,
  setPurse,
  updateInventoryRow,
  type Seat,
} from "@/lib/endpoints/play";
import { fetchRulebook } from "@/lib/endpoints/rulebook";
import { useDict } from "@/lib/i18n/client";
import { backgroundVariant, type Build, type Rulebook } from "@/lib/rules/character";
import { formatCoins, resourceName } from "@/lib/rules/format";
import {
  exhaust,
  healScar,
  playStateChanges,
  playStateFromRow,
  POOLS,
  poolView,
  restore,
  takeScar,
  type PlayState,
  type Pool,
} from "@/lib/rules/play";
import { clampDanger } from "@/lib/rules/scene";
import { changeCoins, COIN_VALUE, splitCoins } from "@/lib/rules/purse";
import type { Tables } from "@/lib/types/database.types";
import { joinLive } from "@/lib/liveChannel";
import CoinIcon from "../coinIcon";
import { MiniStepper } from "../itemControls";
import { Box } from "../poolCard";
import type { CharacterKind } from "./layout";
import { ItemsProvider, type ItemsApi } from "../playStore";
import { InventoryList } from "./inventoryList";
import { PerksList } from "./perksList";

type Item = Tables<"character_items">;

export type Member = {
  seat: Seat;
  character: Tables<"characters">;
  build: Build;
  state: PlayState;
  coins: number;
  material: number;
  items: Item[];
};

type PartyApi = {
  loading: boolean;
  members: Member[];
  /** For the perks and inventory applets */
  rb: Rulebook | null;
  setState: (id: number, next: PlayState) => void;
  setPurse: (id: number, coins: number, material: number) => void;
  setDanger: (ids: number[], level: number) => void;
  /** One character's items, to change */
  itemsOf: (id: number) => ItemsApi;
};

const PartyContext = createContext<PartyApi | null>(null);
export const useParty = () => useContext(PartyContext);

const sizesOf = (b: Build): Record<Pool, number> => ({ body: b.body, soul: b.soul, charisma: b.charisma });

/** Everyone in the campaign, their play and purse, kept live; for the DM only */
export const PartyProvider: React.FC<{ campaignId: number; enabled: boolean; children: React.ReactNode }> = ({
  campaignId,
  enabled,
  children,
}) => {
  const tp = useDict().play;
  const [loading, setLoading] = useState(enabled);
  const [members, setMembers] = useState<Member[]>([]);
  const [rulebook, setRulebook] = useState<Rulebook | null>(null);
  const ref = useRef(members);
  // Item saves on their way, per character; live changes of those items wait for them
  const pendingItems = useRef(new Map<number, number>());
  const put = (next: Member[]) => {
    ref.current = next;
    setMembers(next);
  };
  const putItems = (id: number, change: (list: Item[]) => Item[]) =>
    put(ref.current.map((m) => (m.seat.characterId === id ? { ...m, items: change(m.items) } : m)));

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    let leave: (() => void) | null = null;
    (async () => {
      const [seats, rows, rb] = await Promise.all([
        fetchPlaySeats(campaignId),
        fetchCampaignPlayStates(campaignId),
        fetchRulebook(),
      ]);
      const builds = await Promise.all(seats.map((s) => fetchCharacterBuild(s.characterId)));
      if (!live) return;
      setRulebook(rb);
      const states = new Map(rows.map((r) => [r.character_id, playStateFromRow(r)]));
      put(
        seats.flatMap((seat, i) => {
          const found = builds[i];
          if (!found) return [];
          const variant = backgroundVariant(rb, found.build);
          return [
            {
              seat,
              character: found.character,
              build: found.build,
              state: states.get(seat.characterId) ?? playStateFromRow(null),
              coins: found.character.coins_copper ?? variant?.coins_copper ?? 0,
              material: found.character.material ?? variant?.material ?? 0,
              items: found.inventory,
            },
          ];
        }),
      );
      setLoading(false);
      const ids = seats.map((s) => s.characterId);
      leave = joinLive((supabase) => {
        let channel = supabase
          .channel(`situation:${campaignId}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "character_play_state", filter: `campaign_id=eq.${campaignId}` },
            (e) => {
              if (e.eventType === "DELETE") return;
              const row = e.new as Parameters<typeof playStateFromRow>[0] & { character_id: number };
              put(ref.current.map((m) => (m.seat.characterId === row.character_id ? { ...m, state: playStateFromRow(row) } : m)));
            },
          );
        if (ids.length)
          channel = channel
            .on(
              "postgres_changes",
              { event: "UPDATE", schema: "public", table: "characters", filter: `id=in.(${ids.join(",")})` },
              (e) => {
                const row = e.new as Tables<"characters">;
                put(
                  ref.current.map((m) =>
                    m.seat.characterId === row.id
                      ? { ...m, coins: row.coins_copper ?? m.coins, material: row.material ?? m.material }
                      : m,
                  ),
                );
              },
            )
            .on(
              "postgres_changes",
              { event: "*", schema: "public", table: "character_items", filter: `character_id=in.(${ids.join(",")})` },
              (e) => {
                const gone = e.eventType === "DELETE";
                const row = (gone ? e.old : e.new) as Item;
                if (pendingItems.current.get(row.character_id)) return;
                putItems(row.character_id, (list) =>
                  gone
                    ? list.filter((r) => r.id !== row.id)
                    : list.some((r) => r.id === row.id)
                      ? list.map((r) => (r.id === row.id ? row : r))
                      : [...list, row],
                );
              },
            );
        return channel;
      });
    })().catch((e) => {
      console.warn(e);
      if (live) setLoading(false);
    });
    return () => {
      live = false;
      leave?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- putItems only reads refs
  }, [campaignId, enabled]);

  const failed = (before: Member[]) => (e: unknown) => {
    put(before);
    toast.error(e instanceof Error ? `${tp.saveFailed} ${e.message}` : tp.saveFailed);
  };

  const trackItems = <T,>(id: number, saving: Promise<T>) => {
    const pending = pendingItems.current;
    pending.set(id, (pending.get(id) ?? 0) + 1);
    return saving.finally(() => pending.set(id, (pending.get(id) ?? 1) - 1));
  };
  const itemsOf = (id: number): ItemsApi => {
    const itemsFailed = (e: unknown) => toast.error(e instanceof Error ? `${tp.saveFailed} ${e.message}` : tp.saveFailed);
    /** Changes one row, or removes it with null; only the items go back if saving fails */
    const change = (rowId: number, f: (r: Item) => Item | null) => {
      const before = ref.current.find((m) => m.seat.characterId === id)?.items ?? [];
      const row = before.find((r) => r.id === rowId);
      if (!row) return;
      const next = f(row);
      putItems(id, (list) => list.flatMap((r) => (r.id === rowId ? (next ?? []) : [r])));
      const saving = next
        ? updateInventoryRow(rowId, { quantity: next.quantity, broken: next.broken, carried: next.carried, note: next.note })
        : deleteInventoryRow(rowId);
      trackItems(id, saving).catch((e) => {
        putItems(id, () => before);
        itemsFailed(e);
      });
    };
    return {
      adjust: (rowId, delta) => change(rowId, (r) => ({ ...r, quantity: Math.max(0, r.quantity + delta) })),
      toggleBroken: (rowId) => change(rowId, (r) => ({ ...r, broken: !r.broken })),
      toggleCarried: (rowId) => change(rowId, (r) => ({ ...r, carried: !r.carried })),
      setItemNote: (rowId, note) => change(rowId, (r) => ({ ...r, note: note.trim() || null })),
      remove: (rowId) => change(rowId, () => null),
      addItems: async (rows) => {
        try {
          const saved = await trackItems(id, addInventoryRows(rows.map((r) => ({ ...r, character_id: id }))));
          putItems(id, (list) => [...list.filter((r) => !saved.some((n) => n.id === r.id)), ...saved]);
          return true;
        } catch (e) {
          itemsFailed(e);
          return false;
        }
      },
    };
  };

  const api: PartyApi = {
    itemsOf,
    loading,
    members,
    rb: rulebook,
    setState: (id, next) => {
      const before = ref.current;
      const m = before.find((x) => x.seat.characterId === id);
      if (!m) return;
      const changes = playStateChanges(m.state, next);
      put(before.map((x) => (x === m ? { ...x, state: next } : x)));
      savePlayState(campaignId, id, changes).catch(failed(before));
    },
    setPurse: (id, coins, material) => {
      const before = ref.current;
      put(before.map((x) => (x.seat.characterId === id ? { ...x, coins, material } : x)));
      setPurse(id, coins, material).catch(failed(before));
    },
    setDanger: (ids, level) => {
      const before = ref.current;
      put(before.map((x) => (ids.includes(x.seat.characterId) ? { ...x, state: { ...x.state, dangerLevel: level } } : x)));
      Promise.all(ids.map((id) => savePlayState(campaignId, id, { danger_level: level }))).catch(failed(before));
    },
  };

  return <PartyContext.Provider value={enabled ? api : null}>{children}</PartyContext.Provider>;
};

/** A character's line: who, their pools at a glance, the Danger Level */
export const Summary: React.FC<{ m: Member }> = ({ m }) => {
  const sizes = sizesOf(m.build);
  const dying = Object.keys(m.state.dying).length > 0;
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2">
      {m.character.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- small portrait from storage
        <img src={m.character.image_url} alt="" className="h-7 w-5 shrink-0 rounded-sm object-cover object-top" />
      ) : (
        <span className="h-7 w-5 shrink-0 rounded-sm bg-zinc-800" />
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1">
          <span className="truncate font-semibold text-zinc-100">{m.character.name}</span>
          {dying && <GiDeathSkull className="shrink-0 text-red-400" aria-hidden />}
        </span>
        <span className="flex gap-2 text-[11px] tabular-nums">
          {POOLS.map((p) => {
            const v = poolView(m.state, p, sizes[p]);
            return (
              <span key={p} className={twMerge("flex items-center gap-0.5", RESOURCE_STYLES[p].text)}>
                {RESOURCE_STYLES[p].icon}
                <span className="text-zinc-200">{v.fresh}</span>
                <span className="text-zinc-600">/{v.size}</span>
              </span>
            );
          })}
          {m.state.scars.length > 0 && <span className="text-zinc-500">· {m.state.scars.length}×</span>}
        </span>
      </span>
    </span>
  );
};

const NewScar: React.FC<{ onAdd: (pool: Pool, level: number, note: string) => void }> = ({ onAdd }) => {
  const dict = useDict();
  const t = dict.play.table;
  const [pool, setPool] = useState<Pool>("body");
  const [level, setLevel] = useState(1);
  const [note, setNote] = useState("");
  return (
    <form
      className="flex flex-wrap items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        onAdd(pool, level, note.trim());
        setNote("");
        setLevel(1);
      }}
    >
      <select
        value={pool}
        onChange={(e) => setPool(e.target.value as Pool)}
        aria-label={t.scarPool}
        className="h-6 w-auto rounded border border-line bg-zinc-950 px-1 py-0 text-[11px] text-zinc-100"
      >
        {POOLS.map((p) => (
          <option key={p} value={p}>
            {resourceName(p, dict.lang)}
          </option>
        ))}
      </select>
      <MiniStepper value={level} canDecrease={level > 1} onChange={(d) => setLevel(Math.max(1, level + d))} label={t.scarLevel} />
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={t.scarNote}
        className="h-6 min-w-0 flex-1 rounded border border-line bg-zinc-950 px-1.5 py-0 text-[11px] text-zinc-100"
      />
      <button type="submit" className="h-6 rounded bg-zinc-100 px-2 text-[11px] font-semibold text-zinc-900 hover:bg-white">
        {t.addScar}
      </button>
    </form>
  );
};

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{children}</span>
);

/** A character's Danger Level, pools and Scars, for the DM to change */
export const MemberPools: React.FC<{ m: Member }> = ({ m }) => {
  const party = useParty();
  const dict = useDict();
  const tp = dict.play;
  const t = tp.table;
  if (!party) return null;
  const id = m.seat.characterId;
  const sizes = sizesOf(m.build);
  const set = (next: PlayState) => party.setState(id, next);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="font-semibold">{tp.dangerLevel}</span>
        <MiniStepper
          className="ml-auto"
          value={m.state.dangerLevel}
          canDecrease={m.state.dangerLevel > 1}
          onChange={(d) => party.setDanger([id], clampDanger(m.state.dangerLevel + d))}
          label={tp.dangerLevel}
        />
      </div>

      {POOLS.map((p) => {
        const v = poolView(m.state, p, sizes[p]);
        const saves = m.state.dying[p];
        return (
          <div key={p} className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              <span className={RESOURCE_STYLES[p].text}>{RESOURCE_STYLES[p].icon}</span>
              <span>{resourceName(p, dict.lang)}</span>
              <span className="ml-auto text-[11px] text-zinc-500">{t.fresh}</span>
              <MiniStepper
                value={v.fresh}
                canDecrease={v.fresh > 0}
                onChange={(d) => set(d < 0 ? exhaust(m.state, p, sizes[p], 1).state : restore(m.state, p, 1))}
                label={resourceName(p, dict.lang)}
              />
            </div>
            <div className="flex flex-wrap gap-0.5">
              {Array.from({ length: v.fresh }, (_, i) => (
                <Box key={`f${i}`} pool={p} kind="fresh" small />
              ))}
              {Array.from({ length: v.exhausted }, (_, i) => (
                <Box key={`e${i}`} pool={p} kind="exhausted" small />
              ))}
              {Array.from({ length: v.scarred }, (_, i) => (
                <Box key={`s${i}`} pool={p} kind="scarred" small />
              ))}
            </div>
            {saves && (
              <span className="text-[11px] font-semibold text-red-300">
                {tp.dying(tp.dyingNames[p])} · ✓ {saves.successes} ✗ {saves.failures}
              </span>
            )}
          </div>
        );
      })}

      <div className="flex flex-col gap-1">
        <Label>{tp.scars}</Label>
        {m.state.scars.length === 0 && <span className="text-zinc-500">{t.noScars}</span>}
        {m.state.scars.map((s) => (
          <span key={s.id} className="flex items-center gap-1.5">
            <span className={RESOURCE_STYLES[s.pool].text}>{RESOURCE_STYLES[s.pool].icon}</span>
            <span className="tabular-nums text-zinc-500">L{s.level}</span>
            <span className="min-w-0 flex-1 truncate">{s.note || <em className="text-zinc-500">{tp.unnamed}</em>}</span>
            <button
              type="button"
              onClick={() => set(healScar(m.state, s.id, sizes))}
              className="h-5 rounded bg-transparent px-1.5 text-[11px] text-zinc-300 hover:bg-zinc-800"
            >
              {tp.heal}
            </button>
          </span>
        ))}
        <NewScar onAdd={(pool, level, note) => set(takeScar(m.state, pool, sizes[pool], level, note).state)} />
      </div>
    </div>
  );
};

/** A character's coins and Material, for the DM to change */
export const MemberPurse: React.FC<{ m: Member }> = ({ m }) => {
  const party = useParty();
  const dict = useDict();
  const tp = dict.play;
  if (!party) return null;
  const id = m.seat.characterId;
  const coin = (c: "gp" | "sp" | "cp", d: number) => {
    const next = changeCoins(m.coins, c, d);
    if (next !== null) party.setPurse(id, next, m.material);
  };
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-baseline gap-2">
        <Label>{tp.pouch}</Label>
        <span className="ml-auto text-[11px] text-zinc-400">{formatCoins(m.coins, dict.lang)}</span>
      </span>
      <div className="grid grid-cols-2 gap-1.5">
        {(["gp", "sp", "cp"] as const).map((c) => (
          <span key={c} className="flex items-center justify-between gap-1 rounded-lg border border-line bg-zinc-950/40 py-1 pr-1 pl-2">
            <CoinIcon coin={c} />
            <MiniStepper
              value={splitCoins(m.coins, false)[c]}
              canDecrease={m.coins >= COIN_VALUE[c]}
              onChange={(d) => coin(c, d)}
              label={tp.coins[c]}
            />
          </span>
        ))}
        <span className="flex items-center justify-between gap-1 rounded-lg border border-line bg-zinc-950/40 py-1 pr-1 pl-2">
          <span className="text-base text-zinc-300" aria-hidden>
            {RESOURCE_STYLES.material.icon}
          </span>
          <MiniStepper
            value={m.material}
            onChange={(d) => party.setPurse(id, m.coins, Math.max(0, m.material + d))}
            label={tp.material}
          />
        </span>
      </div>
    </div>
  );
};

/** Everything the DM can change about one character, compact */
export const MemberControls: React.FC<{ m: Member }> = ({ m }) => (
  <div className="flex flex-col gap-4">
    <MemberPools m={m} />
    <MemberPurse m={m} />
  </div>
);

/** A character's inventory, for the DM to look through and change */
export const MemberItems: React.FC<{ m: Member }> = ({ m }) => {
  const party = useParty();
  if (!party?.rb) return null;
  return (
    <ItemsProvider value={party.itemsOf(m.seat.characterId)}>
      <InventoryList rb={party.rb} inventory={m.items} characterName={m.character.name} />
    </ItemsProvider>
  );
};

/** One character in a window of their own: everything, or only their pools, purse, inventory or perks */
export const MemberApplet: React.FC<{ id: number; kind: CharacterKind }> = ({ id, kind }) => {
  const party = useParty();
  const tp = useDict().play;
  const m = party?.members.find((x) => x.seat.characterId === id);
  if (!party || party.loading) return <p className="text-zinc-500">{tp.loading}</p>;
  if (!m) return <p className="text-zinc-500">{tp.notFound}</p>;
  switch (kind) {
    case "pools":
      return <MemberPools m={m} />;
    case "purse":
      return <MemberPurse m={m} />;
    case "items":
      return <MemberItems m={m} />;
    case "perks":
      return party.rb ? <PerksList rb={party.rb} build={m.build} /> : null;
    default:
      return (
        <div className="flex flex-col gap-4">
          <Summary m={m} />
          <MemberControls m={m} />
        </div>
      );
  }
};

/** A member's name for a one-character window's title */
export const useMemberName = (id: number) => useParty()?.members.find((m) => m.seat.characterId === id)?.character.name;
