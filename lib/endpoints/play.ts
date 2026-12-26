"use server";

// Play, saved: the seats a user can play or run, a character's state in a
// campaign, the purse, inventory changes, and each player's options.
// The database decides who may change what (see the play_state migration).

import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { requireUser } from "@/lib/auth";
import type { Json, TablesInsert, TablesUpdate } from "@/lib/types/database.types";
import { isEmpty, readMarks } from "@/lib/rules/journalMarks";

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

/** A character's personality and backstory, written from the journal; the database lets only the owner */
export const setCharacterStory = async (characterId: number, patch: { personality?: string; backstory?: string }) => {
  const { error } = await (await db()).from("characters").update(patch).eq("id", characterId);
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
  patch: Pick<TablesUpdate<"character_items">, "quantity" | "broken" | "carried" | "note">,
) => {
  const { error } = await (await db()).from("character_items").update(patch).eq("id", id);
  if (error) throw error;
};

/** New inventory rows (the DM handing items out in play); returns them as saved */
export const addInventoryRows = async (
  rows: Pick<TablesInsert<"character_items">, "character_id" | "item_id" | "name" | "quantity" | "note" | "bundle_id">[],
) => {
  const { data, error } = await (await db()).from("character_items").insert(rows).select();
  if (error) throw error;
  return data;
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

// -----------------------------------------------------------------------------
// The journal's notes: the player's own, for their character in a campaign.
// The database lets only the character's owner write them; everyone in the
// campaign reads them (any note can lie on the table as an applet).
// -----------------------------------------------------------------------------

export const fetchNotes = async (campaignId: number, characterId: number) => {
  const { data, error } = await (await db())
    .from("journal_notes")
    .select()
    .eq("campaign_id", campaignId)
    .eq("character_id", characterId)
    .order("created_at");
  if (error) throw error;
  return data;
};

/** Every note in a campaign, with whose it is and its category, for the table's notes applets */
export const fetchCampaignNotes = async (campaignId: number) => {
  const { data, error } = await (await db())
    .from("journal_notes")
    .select("*, character:characters(name, image_url), category:journal_note_categories(name)")
    .eq("campaign_id", campaignId)
    .order("created_at");
  if (error) throw error;
  return data;
};
export type CampaignNote = Awaited<ReturnType<typeof fetchCampaignNotes>>[number];

/** A new, empty note; returns it */
export const createNote = async (campaignId: number, characterId: number) => {
  const { data, error } = await (await db())
    .from("journal_notes")
    .insert({ campaign_id: campaignId, character_id: characterId })
    .select()
    .single();
  if (error) throw error;
  return data;
};

export const updateNote = async (
  id: number,
  patch: Pick<TablesUpdate<"journal_notes">, "title" | "body" | "category_id">,
) => {
  const { error } = await (await db()).from("journal_notes").update(patch).eq("id", id);
  if (error) throw error;
};

export const deleteNote = async (id: number) => {
  const { error } = await (await db()).from("journal_notes").delete().eq("id", id);
  if (error) throw error;
};

// Ink and stickers on the journal's pages, one row per page. The database
// lets only the character's owner write them; the DM reads.
// -----------------------------------------------------------------------------

/** Every page's marks, by page key */
export const fetchMarks = async (campaignId: number, characterId: number) => {
  const { data, error } = await (await db())
    .from("journal_marks")
    .select("page_key, marks")
    .eq("campaign_id", campaignId)
    .eq("character_id", characterId);
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.page_key, readMarks(r.marks)]));
};

/** One page's marks; an empty page's row is removed */
export const saveMarks = async (campaignId: number, characterId: number, pageKey: string, marks: unknown) => {
  const clean = readMarks(marks);
  const client = await db();
  const key = { campaign_id: campaignId, character_id: characterId, page_key: pageKey.slice(0, 120) };
  const { error } = isEmpty(clean)
    ? await client
        .from("journal_marks")
        .delete()
        .eq("campaign_id", key.campaign_id)
        .eq("character_id", key.character_id)
        .eq("page_key", key.page_key)
    : await client.from("journal_marks").upsert({ ...key, marks: clean as unknown as Json });
  if (error) throw error;
};

// The notes' categories, the player's own.
// -----------------------------------------------------------------------------

export const fetchNoteCategories = async (campaignId: number, characterId: number) => {
  const { data, error } = await (await db())
    .from("journal_note_categories")
    .select()
    .eq("campaign_id", campaignId)
    .eq("character_id", characterId)
    .order("created_at");
  if (error) throw error;
  return data;
};

export const createNoteCategory = async (campaignId: number, characterId: number, name: string) => {
  const { data, error } = await (await db())
    .from("journal_note_categories")
    .insert({ campaign_id: campaignId, character_id: characterId, name: name.trim().slice(0, 80) })
    .select()
    .single();
  if (error) throw error;
  return data;
};

export const renameNoteCategory = async (id: number, name: string) => {
  const { error } = await (await db())
    .from("journal_note_categories")
    .update({ name: name.trim().slice(0, 80) })
    .eq("id", id);
  if (error) throw error;
};

export const deleteNoteCategory = async (id: number) => {
  const { error } = await (await db()).from("journal_note_categories").delete().eq("id", id);
  if (error) throw error;
};

// The table's roll log. Everyone in the campaign reads it (hidden rolls only
// the DM); anyone rolls for their own character, the DM for anyone; the DM
// clears it.
// -----------------------------------------------------------------------------

/** The latest rolls, newest first */
export const fetchRolls = async (campaignId: number, limit = 100) => {
  const { data, error } = await (await db())
    .from("campaign_rolls")
    .select()
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
};

export const addRoll = async (roll: {
  campaignId: number;
  characterId: number | null;
  who: string;
  label: string | null;
  result: Json;
  hidden: boolean;
}) => {
  const { error } = await (await db()).from("campaign_rolls").insert({
    campaign_id: roll.campaignId,
    character_id: roll.characterId,
    who: roll.who.slice(0, 80) || "?",
    label: roll.label?.slice(0, 200) ?? null,
    result: roll.result,
    hidden: roll.hidden,
  });
  if (error) throw error;
};

export const clearRolls = async (campaignId: number) => {
  const { error } = await (await db()).from("campaign_rolls").delete().eq("campaign_id", campaignId);
  if (error) throw error;
};

/** The user's own table in a campaign (its layout), or null before they've arranged one */
export const fetchTableLayout = async (campaignId: number) => {
  const { data, error } = await (await db())
    .from("table_layouts")
    .select("layout")
    .eq("campaign_id", campaignId)
    .maybeSingle();
  if (error) throw error;
  return data?.layout ?? null;
};

/** Saves the user's own table in a campaign */
export const saveTableLayout = async (campaignId: number, layout: Json) => {
  const user = await requireUser();
  const { error } = await (await db())
    .from("table_layouts")
    .upsert({ user_id: user.id, campaign_id: campaignId, layout });
  if (error) throw error;
};
