"use server";

// Play, saved: the seats a user can play or run, a character's state in a
// campaign, the purse, inventory changes, and each player's options.
// The database decides who may change what (see the play_state migration).

import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { requireUser } from "@/lib/auth";
import type { Json, TablesUpdate } from "@/lib/types/database.types";

const db = async () => createClient(await cookies());

export type Seat = {
  campaignId: number;
  campaignName: string;
  characterId: number;
  characterName: string;
  /** The player sitting in it; their options live here */
  player: string;
  isMine: boolean;
  isDm: boolean;
  settings: Json;
};

/** Every seat with a character the user plays, or runs as the DM; in one campaign if given */
export const fetchPlaySeats = async (campaignId?: number): Promise<Seat[]> => {
  const user = await requireUser();
  let query = (await db())
    .from("campaign_players")
    .select("id, campaign_id, player, settings, character_id, campaigns!inner(name, dm), characters!inner(name)")
    .not("character_id", "is", null);
  if (campaignId !== undefined) query = query.eq("campaign_id", campaignId);
  const { data, error } = await query.order("campaign_id").order("id");
  if (error) throw error;
  return data
    .filter((r) => r.player === user.id || r.campaigns.dm === user.id)
    .map((r) => ({
      campaignId: r.campaign_id,
      campaignName: r.campaigns.name ?? "",
      characterId: r.character_id!,
      characterName: r.characters.name,
      player: r.player,
      isMine: r.player === user.id,
      isDm: r.campaigns.dm === user.id,
      settings: r.settings,
    }));
};

/** One seat, if the user may play or watch it */
export const fetchPlaySeat = async (campaignId: number, characterId: number) =>
  (await fetchPlaySeats(campaignId)).find((s) => s.characterId === characterId) ?? null;

export const fetchPlayState = async (campaignId: number, characterId: number) => {
  const { data, error } = await (await db())
    .from("character_play_state")
    .select()
    .eq("campaign_id", campaignId)
    .eq("character_id", characterId)
    .maybeSingle();
  if (error) throw error;
  return data;
};

/** Every saved state in a campaign, for the DM's table */
export const fetchCampaignPlayStates = async (campaignId: number) => {
  const { data, error } = await (await db()).from("character_play_state").select().eq("campaign_id", campaignId);
  if (error) throw error;
  return data;
};

/** Saves only the columns given; the row is made on the first save */
export const savePlayState = async (
  campaignId: number,
  characterId: number,
  patch: Pick<TablesUpdate<"character_play_state">, "exhausted" | "scars" | "danger_level" | "dying">,
) => {
  const { error } = await (await db())
    .from("character_play_state")
    .upsert({ campaign_id: campaignId, character_id: characterId, ...patch });
  if (error) throw error;
};

/** Money in copper and Material; leave one out to keep it */
export const setPurse = async (characterId: number, coinsCopper?: number, material?: number) => {
  const { error } = await (await db()).rpc("set_character_purse", {
    p_character_id: characterId,
    p_coins_copper: coinsCopper,
    p_material: material,
  });
  if (error) throw error;
};

export const updateInventoryRow = async (
  id: number,
  patch: Pick<TablesUpdate<"character_items">, "quantity" | "broken" | "carried">,
) => {
  const { error } = await (await db()).from("character_items").update(patch).eq("id", id);
  if (error) throw error;
};

export const deleteInventoryRow = async (id: number) => {
  const { error } = await (await db()).from("character_items").delete().eq("id", id);
  if (error) throw error;
};

/** Merges the keys into the user's own options in that campaign; returns them all */
export const setPlayerSettings = async (campaignId: number, settings: Record<string, Json>) => {
  const { data, error } = await (await db()).rpc("set_player_settings", {
    p_campaign_id: campaignId,
    p_settings: settings,
  });
  if (error) throw error;
  return data;
};
