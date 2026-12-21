"use server";

// Companions, units, networks, organizations and ritual items on a character.
// The database lets only the DM of a campaign the character is put forward in
// (or an admin) add, change or remove them; anyone logged in reads them.

import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { fileFrom, toResult, type Result } from "@/lib/result";
import type { AssetState, CharacterAsset } from "@/lib/rules/assets";
import { uploadImage } from "@/lib/uploadImage";
import { createClient } from "@/utils/supabase/server";

const db = async () => createClient(await cookies());

export const fetchAssets = async (characterId: number): Promise<CharacterAsset[]> => {
  const { data, error } = await (await db())
    .from("character_assets")
    .select()
    .eq("character_id", characterId)
    .order("sort")
    .order("id");
  if (error) throw error;
  return data;
};

/** Whether the user may add and remove them: the character's DM, or an admin */
export const canManageAssets = async (characterId: number) => {
  const { data, error } = await (await db()).rpc("dms_character", { cid: characterId });
  if (error) throw error;
  return data;
};

export const addAsset = async (
  characterId: number,
  kind: string,
  body: string,
  nicknamable: boolean,
): Promise<Result<CharacterAsset>> =>
  toResult(async () => {
    const supabase = await db();
    const { count } = await supabase.from("character_assets").select("id", { count: "exact", head: true }).eq("character_id", characterId);
    const { data, error } = await supabase
      .from("character_assets")
      .insert({ character_id: characterId, kind, body, nicknamable, sort: count ?? 0 })
      .select()
      .single();
    if (error) throw error;
    return data;
  });

export const updateAsset = async (id: number, patch: { kind?: string; body?: string; nicknamable?: boolean }): Promise<Result<null>> =>
  toResult(async () => {
    const { error } = await (await db()).from("character_assets").update(patch).eq("id", id);
    if (error) throw error;
    return null;
  });

export const removeAsset = async (id: number): Promise<Result<null>> =>
  toResult(async () => {
    const { error } = await (await db()).from("character_assets").delete().eq("id", id);
    if (error) throw error;
    return null;
  });

/** The character's player names it, when the DM ticked it as nicknamable; empty takes the name away */
export const setAssetNickname = async (id: number, nickname: string): Promise<Result<null>> =>
  toResult(async () => {
    const { error } = await (await db()).rpc("set_asset_nickname", { p_asset_id: id, p_nickname: nickname });
    if (error) throw error;
    return null;
  });

/** A picture or coat of arms for a stat block, in the character's folder */
export const uploadAssetImage = async (characterId: number, formData: FormData): Promise<Result<string>> => {
  await requireUser();
  return toResult(async () => (await uploadImage(await db(), "characters", fileFrom(formData), String(characterId))).publicUrl);
};

/** What the retinue editor needs: the character's name, whether the user may change its retinue, and the retinue */
export const fetchRetinue = async (characterId: number) => {
  const supabase = await db();
  const [character, assets, canManage] = await Promise.all([
    supabase.from("characters").select("name").eq("id", characterId).maybeSingle(),
    fetchAssets(characterId),
    canManageAssets(characterId),
  ]);
  if (character.error) throw character.error;
  return { name: character.data?.name ?? null, assets, canManage };
};

/** Everything the characters put forward in a campaign have, for the table, with whose it is */
export const fetchCampaignAssets = async (campaignId: number) => {
  const supabase = await db();
  const [{ data: seats, error }, { data: auth }, { data: campaign }] = await Promise.all([
    supabase
      .from("campaign_players")
      .select("character_id, character:characters(name, owner)")
      .eq("campaign_id", campaignId)
      .not("character_id", "is", null),
    supabase.auth.getUser(),
    supabase.from("campaigns").select("dm").eq("id", campaignId).maybeSingle(),
  ]);
  if (error) throw error;
  const me = auth.user?.id;
  const isDm = !!me && campaign?.dm === me;
  const owners = new Map(seats.map((s) => [s.character_id!, s.character?.owner]));
  const ids = seats.map((s) => s.character_id!);
  if (!ids.length) return [];
  const { data, error: e2 } = await supabase.from("character_assets").select().in("character_id", ids).order("sort").order("id");
  if (e2) throw e2;
  const names = new Map(seats.map((s) => [s.character_id!, s.character?.name ?? "…"]));
  return data.map((a) => ({
    ...a,
    characterName: names.get(a.character_id) ?? "…",
    /** The character's player or the DM may spend and restore */
    canPlay: isDm || (!!me && owners.get(a.character_id) === me),
  }));
};

/** What's spent of a companion's, unit's … tracks, Bond and Fate, or a ritual item's stored points */
export const setAssetState = async (id: number, state: AssetState): Promise<Result<null>> =>
  toResult(async () => {
    const { error } = await (await db()).rpc("set_asset_state", { p_asset_id: id, p_state: state });
    if (error) throw error;
    return null;
  });
