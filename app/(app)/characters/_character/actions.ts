"use server";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { requireUser } from "@/lib/auth";
import { fetchCharacterBuild } from "@/lib/endpoints/character_build";
import { fetchRulebook } from "@/lib/endpoints/rulebook";
import { getDict } from "@/lib/i18n/server";
import { backgroundEquipment, type Build } from "@/lib/rules/character";
import { startingItems } from "@/lib/rules/equipment";
import { armsAndMountItems } from "@/lib/rules/fortune";
import { uploadImage } from "@/lib/uploadImage";
import { check, fileFrom, type Result, toResult } from "@/lib/result";
import type { Tables } from "@/lib/types/database.types";

interface SaveCharacterInput {
  /** Omit to create a new character */
  characterId?: number;
  name: string;
  backstory: string;
  personality: string;
  clothes: string;
  /** Only used when creating; an existing character keeps its levels */
  startLevel: number;
  build: Build;
}

export async function saveCharacter(
  input: SaveCharacterInput,
): Promise<Result<number>> {
  const user = await requireUser();
  return toResult(async () => {
    const name = input.name.trim();
    if (!name) throw new Error((await getDict()).editor.errors.name);

    // Levels come from the stored character, never from the browser
    let level = input.startLevel;
    let startLevel = input.startLevel;
    if (input.characterId) {
      const existing = await fetchCharacterBuild(input.characterId);
      if (existing?.character.owner !== user.id) {
        throw new Error((await getDict()).editor.errors.notFound);
      }
      level = existing.character.level;
      startLevel = existing.character.start_level;
    }

    // An unfinished build saves too: the cards and the sheet flag it as not ready for play
    const rawRb = await fetchRulebook(true);

    const { build } = input;
    const supabase = createClient(await cookies());
    const { data, error } = await supabase.rpc("save_character_build", {
      p_character_id: input.characterId,
      p_name: name,
      p_backstory: input.backstory.trim() || undefined,
      p_race_id: build.raceId ?? undefined,
      p_background_id: build.backgroundId ?? undefined,
      p_languages: build.languages,
      p_equipment_picks: build.equipment,
      p_fortunes: build.fortunes,
      p_arms_picks: build.arms,
      // Resolved here from the checked picks, never sent by the browser
      // Raw, so notes keep both languages
      p_items: [
        ...armsAndMountItems(rawRb.items, build.arms, build.fortunes.mount),
        ...startingItems(rawRb.items, backgroundEquipment(rawRb, build), build.equipment),
      ],
      p_traits: build.traitIds,
      p_level: level,
      p_start_level: startLevel,
      p_body: build.body,
      p_soul: build.soul,
      p_charisma: build.charisma,
      p_classes: Object.entries(build.classes).map(([class_id, lvl]) => ({
        class_id,
        level: lvl,
      })),
      p_perks: build.perks.map((p) => ({
        perk_id: p.perkId,
        class_id: p.classId,
      })),
    });
    if (error) throw error;

    // Not part of the build function; the owner can update them directly
    const { error: personalityError } = await supabase
      .from("characters")
      .update({
        personality: input.personality.trim() || null,
        clothes: input.clothes.trim() || null,
      })
      .eq("id", data);
    if (personalityError) throw personalityError;
    return data;
  });
}

/** A player-written trait; it waits for the campaign DM's approval */
export async function createCustomTrait(input: {
  name: string;
  flavour: string;
  description: string;
  upside: string;
  downside: string;
}): Promise<Result<Tables<"traits">>> {
  await requireUser();
  return toResult(async () => {
    const [name, flavour, description, upside, downside] = [
      input.name,
      input.flavour,
      input.description,
      input.upside,
      input.downside,
    ].map((v) => v.trim());
    if (!name || !upside || !downside)
      throw new Error((await getDict()).editor.errors.trait);

    const supabase = createClient(await cookies());
    const { data, error } = await supabase
      .from("traits")
      .insert({
        name,
        flavour: flavour || null,
        description: description || null,
        upside,
        downside,
        is_custom: true,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  });
}

export async function uploadCharacterPortrait(
  characterId: number,
  formData: FormData,
): Promise<Result<string>> {
  const user = await requireUser();
  return toResult(async () => {
    const file = fileFrom(formData);
    const existing = await fetchCharacterBuild(characterId);
    if (existing?.character.owner !== user.id)
      throw new Error((await getDict()).editor.errors.notFound);

    const supabase = createClient(await cookies());
    const { publicUrl } = await uploadImage(
      supabase,
      "characters",
      file,
      String(characterId),
    );
    check(
      await supabase
        .from("characters")
        .update({ image_url: publicUrl })
        .eq("id", characterId),
    );
    return publicUrl;
  });
}

/**
 * The portrait or the coat of arms, from the character's page: the owner, or
 * the DM of a campaign the character is put forward in (the database checks)
 */
export async function setCharacterPicture(
  characterId: number,
  kind: "portrait" | "emblem",
  formData: FormData | null,
): Promise<Result<string | null>> {
  await requireUser();
  return toResult(async () => {
    const supabase = createClient(await cookies());
    let url: string | null = null;
    if (formData) {
      url = (await uploadImage(supabase, "characters", fileFrom(formData), String(characterId))).publicUrl;
    }
    check(await supabase.rpc("set_character_picture", { p_character_id: characterId, p_kind: kind, p_url: url }));
    return url;
  });
}

/**
 * The owner deletes the character: it's only unassigned from them and from
 * every campaign, so an admin can give it back with restoreCharacter
 */
export async function deleteCharacter(characterId: number): Promise<Result<null>> {
  const user = await requireUser();
  return toResult(async () => {
    const existing = await fetchCharacterBuild(characterId);
    if (existing?.character.owner !== user.id)
      throw new Error((await getDict()).editor.errors.notFound);
    const supabase = createClient(await cookies());
    check(await supabase.rpc("delete_character", { p_character_id: characterId }));
    return null;
  });
}

/** An admin gives a deleted character back to its former owner */
export async function restoreCharacter(characterId: number): Promise<Result<null>> {
  await requireUser();
  return toResult(async () => {
    const supabase = createClient(await cookies());
    // The database lets only admins do this
    check(await supabase.rpc("restore_character", { p_character_id: characterId }));
    return null;
  });
}

/** The players an admin can hand a character to; the database lets only admins list them */
export async function listPlayers(): Promise<Result<{ id: string; name: string; email: string }[]>> {
  await requireUser();
  return toResult(async () => {
    const supabase = createClient(await cookies());
    const { data, error } = await supabase.rpc("list_users");
    if (error) throw error;
    return data
      .map((u) => ({ id: u.id, name: u.display_name || u.email, email: u.email }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });
}

/** An admin hands a character (deleted or not) to another player */
export async function transferCharacter(characterId: number, newOwner: string): Promise<Result<null>> {
  await requireUser();
  return toResult(async () => {
    const supabase = createClient(await cookies());
    // The database lets only admins do this
    check(await supabase.rpc("transfer_character", { p_character_id: characterId, p_new_owner: newOwner }));
    return null;
  });
}
