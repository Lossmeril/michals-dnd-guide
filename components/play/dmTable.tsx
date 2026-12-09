"use client";

// The DM's table: every character in the campaign at a glance, with their
// pools, Scars, dying and Danger Level, updating live. The Danger Level can
// be set here, for one or for everyone; the rest is done in play.

import Link from "next/link";
import { useEffect, useState } from "react";
import { twMerge } from "tailwind-merge";
import { toast } from "sonner";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { buttonClass } from "@/components/ui/button";
import NumberStepper from "@/components/ui/numberStepper";
import Surface from "@/components/ui/surface";
import { fetchCharacterBuild } from "@/lib/endpoints/character_build";
import { fetchCampaignPlayStates, fetchPlaySeats, savePlayState } from "@/lib/endpoints/play";
import { useLoad } from "@/lib/hooks/useLoad";
import { useDict } from "@/lib/i18n/client";
import { resourceName } from "@/lib/rules/format";
import { POOLS, playStateFromRow, poolView, type PlayState } from "@/lib/rules/play";
import { createClient } from "@/utils/supabase/client";
import { Box } from "./poolCard";

const DmTable: React.FC<{ campaignId: number }> = ({ campaignId }) => {
  const dict = useDict();
  const t = dict.campaigns;
  const tp = dict.play;

  const { data, loading } = useLoad(async () => {
    const [seats, rows] = await Promise.all([fetchPlaySeats(campaignId), fetchCampaignPlayStates(campaignId)]);
    const builds = await Promise.all(seats.map((s) => fetchCharacterBuild(s.characterId)));
    return {
      seats: seats.flatMap((seat, i) => (builds[i] ? [{ seat, ...builds[i] }] : [])),
      states: Object.fromEntries(rows.map((r) => [r.character_id, playStateFromRow(r)])) as Record<number, PlayState>,
    };
  }, [campaignId]);

  // Saved states, kept up to date live
  const [states, setStates] = useState<Record<number, PlayState>>({});
  const [synced, setSynced] = useState(data);
  if (data !== synced) {
    setSynced(data);
    setStates(data?.states ?? {});
  }

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`table-${campaignId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "character_play_state", filter: `campaign_id=eq.${campaignId}` },
        (e) => {
          if (e.eventType === "DELETE") return;
          const row = e.new as Parameters<typeof playStateFromRow>[0] & { character_id: number };
          setStates((all) => ({ ...all, [row.character_id]: playStateFromRow(row) }));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [campaignId]);

  if (loading) return <p className="text-sm text-zinc-400">{tp.loading}</p>;
  const seats = data?.seats ?? [];
  if (seats.length === 0) return <p className="text-sm text-zinc-400">{t.noCharactersYet}</p>;

  const stateOf = (id: number) => states[id] ?? playStateFromRow(null);

  const setDanger = (ids: number[], dangerLevel: number) => {
    const before = states;
    setStates((all) => ({ ...all, ...Object.fromEntries(ids.map((id) => [id, { ...stateOf(id), dangerLevel }])) }));
    Promise.all(ids.map((id) => savePlayState(campaignId, id, { danger_level: dangerLevel }))).catch((e) => {
      setStates(before);
      toast.error(e instanceof Error ? `${tp.saveFailed} ${e.message}` : tp.saveFailed);
    });
  };

  const levels = seats.map((s) => stateOf(s.seat.characterId).dangerLevel);
  const shared = levels.every((l) => l === levels[0]) ? levels[0] : Math.max(...levels);

  return (
    <div className="flex flex-col gap-4 font-sans">
      <Surface className="flex flex-wrap items-center gap-4 p-4">
        <div className="flex flex-col">
          <span className="font-semibold">
            {tp.dangerLevel}: {t.everyone}
          </span>
          <span className="text-xs text-zinc-400">{t.everyoneHint}</span>
        </div>
        <div className="ml-auto">
          <NumberStepper
            tone="dark"
            value={shared}
            min={1}
            max={20}
            onChange={(v) => setDanger(seats.map((s) => s.seat.characterId), v)}
          />
        </div>
      </Surface>

      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {seats.map(({ seat, character, build }) => {
          const state = stateOf(seat.characterId);
          const sizes = { body: build.body, soul: build.soul, charisma: build.charisma };
          return (
            <Surface
              key={seat.characterId}
              className={twMerge(
                "flex flex-col gap-3 p-4",
                Object.keys(state.dying).length > 0 && "border-red-500/60",
              )}
            >
              <div className="flex items-center gap-3">
                {character.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- small portrait from storage
                  <img src={character.image_url} alt="" className="h-12 w-9 rounded-md object-cover object-top" />
                ) : (
                  <span className="h-12 w-9 rounded-md bg-zinc-800" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{character.name}</p>
                  <p className="text-xs text-zinc-400">{tp.dangerLevel}</p>
                </div>
                <NumberStepper
                  tone="dark"
                  value={state.dangerLevel}
                  min={1}
                  max={20}
                  onChange={(v) => setDanger([seat.characterId], v)}
                />
              </div>

              {POOLS.map((pool) => {
                const view = poolView(state, pool, sizes[pool]);
                const dying = state.dying[pool];
                return (
                  <div key={pool} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 text-sm">
                      <span className={RESOURCE_STYLES[pool].text}>{RESOURCE_STYLES[pool].icon}</span>
                      <span>{resourceName(pool, dict.lang)}</span>
                      <span className="ml-auto tabular-nums text-zinc-400">
                        <span className="font-semibold text-zinc-100">{view.fresh}</span> / {view.size}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {Array.from({ length: view.fresh }, (_, i) => (
                        <Box key={`f${i}`} pool={pool} kind="fresh" />
                      ))}
                      {Array.from({ length: view.exhausted }, (_, i) => (
                        <Box key={`e${i}`} pool={pool} kind="exhausted" />
                      ))}
                      {Array.from({ length: view.scarred }, (_, i) => (
                        <Box key={`s${i}`} pool={pool} kind="scarred" />
                      ))}
                    </div>
                    {dying && (
                      <p className="text-xs font-semibold text-red-300">
                        {tp.dying(tp.dyingNames[pool])} · ✓ {dying.successes} ✗ {dying.failures}
                      </p>
                    )}
                  </div>
                );
              })}

              <div className="flex flex-col gap-1 text-xs">
                {state.scars.length === 0 ? (
                  <span className="text-zinc-500">{t.noScars}</span>
                ) : (
                  state.scars.map((s) => (
                    <span key={s.id} className="flex gap-2">
                      <span className={twMerge("font-semibold tabular-nums", RESOURCE_STYLES[s.pool].text)}>
                        {s.level}
                      </span>
                      <span className="text-zinc-300">{s.note || resourceName(s.pool, dict.lang)}</span>
                    </span>
                  ))
                )}
              </div>

              <Link
                href={`/campaigns/${campaignId}/play/${seat.characterId}`}
                className={buttonClass("dark", "sm", "mt-auto self-start")}
              >
                {t.openInPlay}
              </Link>
            </Surface>
          );
        })}
      </div>
    </div>
  );
};

export default DmTable;
