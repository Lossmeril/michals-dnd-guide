"use client";

// Maps, straight from the browser (they move live, so no server round trip):
// the DM's library of maps and folders, the campaign's shown map, and its
// tokens. The database decides who may do what (the maps migration):
// owners keep their library, the DM lays and removes tokens, everyone at the
// table moves them.

import { createClient } from "@/utils/supabase/client";
import type { Tables, TablesInsert } from "@/lib/types/database.types";
import type { StoredWall } from "@/lib/rules/maps";
import type { FogOp } from "@/lib/rules/fog";
import type { Lighting } from "@/lib/rules/light";

export type MapRow = Tables<"maps">;
export type MapFolder = Tables<"map_folders">;
export type Token = Tables<"map_tokens">;
export type Fog = Tables<"map_fog">;
export type TemplateRow = Tables<"map_templates">;
/** Who moves tokens: everyone, players only their own character, or only the DM */
export type MapMoves = "all" | "own" | "none";

const BUCKET = "maps";
const db = () => createClient();

const userId = async () => {
  const { data } = await db().auth.getUser();
  if (!data.user) throw new Error("Not logged in");
  return data.user.id;
};

/** A map's picture */
export const mapImage = (path: string) => db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

// The library ----------------------------------------------------------------

export const fetchLibrary = async () => {
  const uid = await userId();
  const [maps, folders] = await Promise.all([
    db().from("maps").select("*").eq("owner", uid).order("name"),
    db().from("map_folders").select("*").eq("owner", uid).order("name"),
  ]);
  if (maps.error) throw maps.error;
  if (folders.error) throw folders.error;
  return { maps: maps.data, folders: folders.data };
};

export const createFolder = async (name: string) => {
  const { data, error } = await db().from("map_folders").insert({ name }).select().single();
  if (error) throw error;
  return data;
};

export const renameFolder = async (id: number, name: string) => {
  const { error } = await db().from("map_folders").update({ name }).eq("id", id);
  if (error) throw error;
};

/** Its maps stay, unsorted */
export const deleteFolder = async (id: number) => {
  const { error } = await db().from("map_folders").delete().eq("id", id);
  if (error) throw error;
};

/** A picture already shrunk to WebP, and its size */
export const uploadMap = async (file: File, size: { width: number; height: number }, name: string, folderId: number | null) => {
  const path = `${await userId()}/${crypto.randomUUID()}.webp`;
  const up = await db().storage.from(BUCKET).upload(path, file, { contentType: "image/webp", cacheControl: "31536000" });
  if (up.error) throw up.error;
  const { data, error } = await db()
    .from("maps")
    .insert({ name, image_path: path, width: size.width, height: size.height, folder_id: folderId })
    .select()
    .single();
  if (error) {
    await db().storage.from(BUCKET).remove([path]);
    throw error;
  }
  return data;
};

export type MapPatch = Partial<Pick<MapRow, "name" | "folder_id" | "grid_size" | "grid_x" | "grid_y" | "grid_shown">> & {
  walls?: StoredWall[];
};

export const updateMap = async (id: number, patch: MapPatch) => {
  const { data, error } = await db().from("maps").update(patch).eq("id", id).select().single();
  if (error) throw error;
  return data;
};

export const deleteMap = async (map: MapRow) => {
  const { error } = await db().from("maps").delete().eq("id", map.id);
  if (error) throw error;
  await db().storage.from(BUCKET).remove([map.image_path]);
};

// The campaign's map ---------------------------------------------------------

export const fetchShownMap = async (campaignId: number) => {
  const { data, error } = await db().from("campaigns").select("map_id, map_moves, map_hidden").eq("id", campaignId).single();
  if (error) throw error;
  return { map: data.map_id ? await fetchMap(data.map_id) : null, moves: data.map_moves as MapMoves, hidden: data.map_hidden };
};

/** The DM: who may move tokens */
export const setMapMoves = async (campaignId: number, moves: MapMoves) => {
  const { error } = await db().from("campaigns").update({ map_moves: moves }).eq("id", campaignId);
  if (error) throw error;
};

export const fetchMap = async (id: number) => {
  const { data, error } = await db().from("maps").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
};

/** The DM puts a map on the table, or none; hidden, only the DM sees it (to prepare it) */
export const showMap = async (campaignId: number, mapId: number | null, hidden = false) => {
  const { error } = await db().from("campaigns").update({ map_id: mapId, map_hidden: hidden }).eq("id", campaignId);
  if (error) throw error;
};

// Tokens --------------------------------------------------------------------

export const fetchTokens = async (campaignId: number, mapId: number) => {
  const { data, error } = await db()
    .from("map_tokens")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("map_id", mapId)
    .order("id");
  if (error) throw error;
  return data;
};

export const addToken = async (token: Omit<TablesInsert<"map_tokens">, "id" | "created_at">) => {
  const { data, error } = await db().from("map_tokens").insert(token).select().single();
  if (error) throw error;
  return data;
};

/** A token's picture, already shrunk to WebP: in the DM's own folder of the maps bucket */
export const uploadTokenImage = async (file: File) => {
  const path = `${await userId()}/tokens/${crypto.randomUUID()}.webp`;
  const { error } = await db().storage.from(BUCKET).upload(path, file, { contentType: "image/webp", cacheControl: "31536000" });
  if (error) throw error;
  return mapImage(path);
};

/** The DM's changes: size, name, colour, picture, speed, hidden from the players */
export const changeToken = async (id: number, patch: Partial<Pick<Token, "size" | "name" | "color" | "kind" | "image_url" | "speed" | "sight" | "hidden" | "light">>) => {
  const { error } = await db().from("map_tokens").update(patch).eq("id", id);
  if (error) throw error;
};

/** Anyone at the table */
export const moveToken = async (id: number, x: number, y: number) => {
  const { error } = await db().rpc("move_map_token", { p_token_id: id, p_x: x, p_y: y });
  if (error) throw error;
};

export const removeToken = async (id: number) => {
  const { error } = await db().from("map_tokens").delete().eq("id", id);
  if (error) throw error;
};

// Fog of war ----------------------------------------------------------------

export const fetchFog = async (campaignId: number, mapId: number) => {
  const { data, error } = await db().from("map_fog").select("*").eq("campaign_id", campaignId).eq("map_id", mapId).maybeSingle();
  if (error) throw error;
  return data;
};

export type FogPatch = Partial<Pick<Fog, "enabled" | "vision" | "vision_radius">> & { ops?: FogOp[]; light?: Lighting };

/** The DM's changes; the row is made the first time */
export const saveFog = async (campaignId: number, mapId: number, patch: FogPatch) => {
  const { data, error } = await db()
    .from("map_fog")
    .upsert({ campaign_id: campaignId, map_id: mapId, ...patch }, { onConflict: "campaign_id,map_id" })
    .select()
    .single();
  if (error) throw error;
  return data;
};

// Templates -----------------------------------------------------------------

export const fetchTemplates = async (campaignId: number, mapId: number) => {
  const { data, error } = await db()
    .from("map_templates")
    .select("*")
    .eq("campaign_id", campaignId)
    .eq("map_id", mapId)
    .order("id");
  if (error) throw error;
  return data;
};

export const addTemplate = async (template: Omit<TemplateRow, "id" | "created_at" | "owner">) => {
  const { data, error } = await db().from("map_templates").insert(template).select().single();
  if (error) throw error;
  return data;
};

export type TemplatePatch = Partial<Pick<TemplateRow, "x" | "y" | "angle" | "size" | "width" | "color" | "label" | "secret">>;

/** Whoever laid it, or the DM */
export const changeTemplate = async (id: number, patch: TemplatePatch) => {
  const { error } = await db().from("map_templates").update(patch).eq("id", id);
  if (error) throw error;
};

export const removeTemplate = async (id: number) => {
  const { error } = await db().from("map_templates").delete().eq("id", id);
  if (error) throw error;
};

/** Every template on this map: the DM's clear-all */
export const clearTemplates = async (campaignId: number, mapId: number) => {
  const { error } = await db().from("map_templates").delete().eq("campaign_id", campaignId).eq("map_id", mapId);
  if (error) throw error;
};
