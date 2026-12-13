"use client";

// The Situation: the DM's list of who is in the scene, replacing the DM
// table. One line per character (pools, Danger Level, Scars, dying); open a
// line to change their exhaustion, Scars, Danger Level, coins and Material;
// undock it to keep that character in a small window of their own. Live: what
// the players change shows here, and back.

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { FaChevronDown, FaUpRightFromSquare, FaXmark, FaBookOpen } from "react-icons/fa6";
import { GiDeathSkull } from "react-icons/gi";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { fetchCharacterBuild } from "@/lib/endpoints/character_build";
import { fetchCampaignPlayStates, fetchPlaySeats, savePlayState, setPurse, type Seat } from "@/lib/endpoints/play";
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
import { changeCoins, COIN_VALUE, splitCoins } from "@/lib/rules/purse";
import type { Tables } from "@/lib/types/database.types";
import { createClient } from "@/utils/supabase/client";
import CoinIcon from "../coinIcon";
import { MiniStepper } from "../itemControls";
import { Box } from "../poolCard";
import type { CharacterKind } from "./layout";
import { PerksList } from "./perksList";

export type Member = {
  seat: Seat;
  character: Tables<"characters">;
  build: Build;
  state: PlayState;
  coins: number;
  material: number;
};

type PartyApi = {
  loading: boolean;
  members: Member[];
  /** For the perks applet */
  rb: Rulebook | null;
  setState: (id: number, next: PlayState) => void;
  setPurse: (id: number, coins: number, material: number) => void;
  setDanger: (ids: number[], level: number) => void;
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
  const put = (next: Member[]) => {
    ref.current = next;
    setMembers(next);
  };

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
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
            },
          ];
        }),
      );
      setLoading(false);
      const ids = seats.map((s) => s.characterId);
      channel = supabase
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
        channel = channel.on(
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
        );
      channel.subscribe();
    })().catch((e) => {
      console.warn(e);
      if (live) setLoading(false);
    });
    return () => {
      live = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, [campaignId, enabled]);

  const failed = (before: Member[]) => (e: unknown) => {
    put(before);
    toast.error(e instanceof Error ? `${tp.saveFailed} ${e.message}` : tp.saveFailed);
  };

  const api: PartyApi = {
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

const clampDanger = (v: number) => Math.min(20, Math.max(1, v));

/** A character's line: who, their pools at a glance, the Danger Level */
const Summary: React.FC<{ m: Member }> = ({ m }) => {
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

/** The Situation applet: who's in the scene, and everything about them a line away */
export const SituationApplet: React.FC<{
  scene: number[] | null;
  onScene: (scene: number[]) => void;
  undocked: number[];
  onUndock: (id: number) => void;
  onOpenJournal: (id: number) => void;
}> = ({ scene, onScene, undocked, onUndock, onOpenJournal }) => {
  const party = useParty();
  const dict = useDict();
  const tp = dict.play;
  const t = tp.table;
  const [open, setOpen] = useState<number | null>(null);
  if (!party) return null;
  if (party.loading) return <p className="text-zinc-500">{tp.loading}</p>;

  const all = party.members;
  const ids = scene ?? all.map((m) => m.seat.characterId);
  const inScene = all.filter((m) => ids.includes(m.seat.characterId));
  const outside = all.filter((m) => !ids.includes(m.seat.characterId));
  const levels = inScene.map((m) => m.state.dangerLevel);
  const shared = levels.length ? Math.max(...levels) : 3;

  const iconButton =
    "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 rounded-xl border border-line bg-zinc-950/50 px-3 py-2">
        <span className="font-semibold">{tp.dangerLevel}</span>
        <span className="text-[11px] text-zinc-500">{t.everyone}</span>
        <MiniStepper
          className="ml-auto"
          value={shared}
          canDecrease={shared > 1}
          onChange={(d) => party.setDanger(inScene.map((m) => m.seat.characterId), clampDanger(shared + d))}
          label={`${tp.dangerLevel}: ${t.everyone}`}
        />
      </div>

      {inScene.length === 0 && <p className="text-zinc-500">{t.sceneEmpty}</p>}
      <ul className="flex flex-col gap-1">
        {inScene.map((m) => {
          const id = m.seat.characterId;
          const expanded = open === id;
          return (
            <li key={id} className="group rounded-xl border border-line bg-zinc-950/40">
              <div className="flex items-center gap-1 pr-1">
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : id)}
                  aria-expanded={expanded}
                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-transparent px-3 py-2 text-left hover:bg-zinc-800/50"
                >
                  <Summary m={m} />
                  <span className="shrink-0 rounded bg-zinc-800 px-1.5 text-[11px] tabular-nums text-zinc-300" title={tp.dangerLevel}>
                    {m.state.dangerLevel}
                  </span>
                  <FaChevronDown className={twMerge("h-2.5 w-2.5 shrink-0 text-zinc-500", expanded && "rotate-180")} aria-hidden />
                </button>
                <span className="flex opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                  <button type="button" className={iconButton} title={t.openJournal} aria-label={t.openJournal} onClick={() => onOpenJournal(id)}>
                    <FaBookOpen className="h-3 w-3" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={twMerge(iconButton, undocked.includes(id) && "text-dnd-red")}
                    title={t.undock}
                    aria-label={t.undock}
                    onClick={() => onUndock(id)}
                  >
                    <FaUpRightFromSquare className="h-3 w-3" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    title={t.removeFromScene}
                    aria-label={t.removeFromScene}
                    onClick={() => onScene(ids.filter((x) => x !== id))}
                  >
                    <FaXmark className="h-3 w-3" aria-hidden />
                  </button>
                </span>
              </div>
              {expanded && (
                <div className="border-t border-line px-2 py-2">
                  <MemberControls m={m} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {outside.length > 0 && (
        <select
          value=""
          onChange={(e) => e.target.value && onScene([...ids, Number(e.target.value)])}
          aria-label={t.addToScene}
          className="h-7 w-full rounded border border-dashed border-line bg-transparent px-2 py-0 text-[11px] text-zinc-400"
        >
          <option value="">{t.addToScene}</option>
          {outside.map((m) => (
            <option key={m.seat.characterId} value={m.seat.characterId}>
              {m.character.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
};

/** One character in a window of their own: everything, or only their pools, purse or perks */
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
