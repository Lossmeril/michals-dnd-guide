"use server";

// The wiki: adventures, their entries and who knows them. The database
// decides who may read and write (see the wiki migration): the adventure's DM
// writes everything; a character's player, and everyone at a table where the
// character plays, read what the character knows.

import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { fileFrom, toResult } from "@/lib/result";
import { uploadImage } from "@/lib/uploadImage";
import { fillSecrets, splitSecrets, type KnownEntry, type WikiCategory, type WikiEntry } from "@/lib/rules/wiki";
import type { Json, TablesUpdate } from "@/lib/types/database.types";

type Db = Awaited<ReturnType<typeof db>>;
type RawEntry = WikiEntry & { adventure: KnownEntry["adventure"] };
import { createClient } from "@/utils/supabase/server";

const db = async () => createClient(await cookies());

const ENTRY_WITH_ADVENTURE = "*, adventure:adventures(id, name, icon_url)";

/**
 * Entries as one table reads them: the hidden portions this campaign has
 * learned put in, what this party knows, and the stat block (which the
 * database gives only to the DM)
 */
const forTable = async (supabase: Db, entries: RawEntry[], campaignId: number): Promise<KnownEntry[]> => {
  if (!entries.length) return [];
  const ids = entries.map((e) => e.id);
  const [reveals, secrets, notes, blocks] = await Promise.all([
    supabase.from("wiki_reveals").select("entry_id, secret_id").eq("campaign_id", campaignId).in("entry_id", ids),
    supabase.from("wiki_secrets").select("entry_id, id, body").in("entry_id", ids),
    supabase.from("wiki_party_notes").select("entry_id, body").eq("campaign_id", campaignId).in("entry_id", ids),
    supabase.from("wiki_stat_blocks").select("entry_id, body").in("entry_id", ids),
  ]);
  for (const r of [reveals, secrets, notes, blocks]) if (r.error) throw r.error;
  const learned = new Set((reveals.data ?? []).map((r) => `${r.entry_id}:${r.secret_id}`));
  return entries.map((e) => {
    const portions = new Map(
      (secrets.data ?? []).filter((x) => x.entry_id === e.id && learned.has(`${e.id}:${x.id}`)).map((x) => [x.id, x.body]),
    );
    return {
      ...e,
      body: fillSecrets(e.body, portions),
      partyNote: (notes.data ?? []).find((n) => n.entry_id === e.id)?.body.trim() || null,
      statBlock: (blocks.data ?? []).find((b) => b.entry_id === e.id)?.body.trim() || null,
    };
  });
};

/** What a character knows, as read at one campaign's table */
export const fetchKnowledge = async (characterId: number, campaignId: number): Promise<KnownEntry[]> => {
  const supabase = await db();
  const { data, error } = await supabase
    .from("wiki_knowledge")
    .select(`entry:wiki_entries(${ENTRY_WITH_ADVENTURE})`)
    .eq("character_id", characterId);
  if (error) throw error;
  return forTable(supabase, data.flatMap((k) => (k.entry ? [k.entry as RawEntry] : [])), campaignId);
};

/**
 * The entries a table can lay out: everything any character in the campaign
 * knows, and for the campaign's DM every entry of their own adventures
 */
export const fetchCampaignWiki = async (campaignId: number): Promise<KnownEntry[]> => {
  const supabase = await db();
  const user = await requireUser();
  const [{ data: seats, error: e1 }, { data: campaign, error: e2 }] = await Promise.all([
    supabase.from("campaign_players").select("character_id").eq("campaign_id", campaignId),
    supabase.from("campaigns").select("dm").eq("id", campaignId).maybeSingle(),
  ]);
  if (e1) throw e1;
  if (e2) throw e2;
  const characters = seats.flatMap((s) => (s.character_id ? [s.character_id] : []));
  const [known, own] = await Promise.all([
    characters.length
      ? supabase.from("wiki_knowledge").select(`entry:wiki_entries(${ENTRY_WITH_ADVENTURE})`).in("character_id", characters)
      : Promise.resolve({ data: [], error: null }),
    campaign?.dm === user.id
      ? supabase.from("wiki_entries").select(`${ENTRY_WITH_ADVENTURE}, adventures!inner(dm)`).eq("adventures.dm", user.id)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (known.error) throw known.error;
  if (own.error) throw own.error;
  const all = [
    ...(known.data ?? []).flatMap((k) => ((k as { entry: RawEntry | null }).entry ? [(k as { entry: RawEntry }).entry] : [])),
    ...((own.data ?? []) as RawEntry[]),
  ];
  return forTable(supabase, [...new Map(all.map((e) => [e.id, e])).values()], campaignId);
};

// The DM's editor ----------------------------------------------------------------

/** The user's own adventures, newest first, with how many entries each has */
export const fetchMyAdventures = async () => {
  const user = await requireUser();
  const { data, error } = await (await db())
    .from("adventures")
    .select("*, entries:wiki_entries(count)")
    .eq("dm", user.id)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data.map((a) => ({ ...a, entryCount: (a.entries as unknown as { count: number }[])[0]?.count ?? 0 }));
};

/**
 * One adventure, for its DM: each entry with its hidden portions back in the
 * text, who knows it, which portions each campaign has learned, what each
 * party knows, and its stat block
 */
export const fetchAdventure = async (id: number) => {
  const { data, error } = await (await db())
    .from("adventures")
    .select(
      `*, entries:wiki_entries(*, knowledge:wiki_knowledge(character_id), secrets:wiki_secrets!wiki_secrets_entry_id_fkey(id, body),
        reveals:wiki_reveals(secret_id, campaign_id), partyNotes:wiki_party_notes(campaign_id, body),
        statBlock:wiki_stat_blocks(body), creature:creatures(id))`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    ...data,
    entries: data.entries.map(({ secrets, statBlock, creature, ...e }) => ({
      ...e,
      // An entry written by the admin bestiary: its text is edited there
      creatureId: ((Array.isArray(creature) ? creature[0]?.id : (creature as { id: string } | null)?.id) ?? null) as string | null,
      body: fillSecrets(e.body, new Map(secrets.map((x) => [x.id, x.body])), true),
      statBlock: (Array.isArray(statBlock) ? statBlock[0]?.body : (statBlock as { body: string } | null)?.body) ?? "",
    })),
  };
};
export type AdventureWithEntries = NonNullable<Awaited<ReturnType<typeof fetchAdventure>>>;

export const createAdventure = async (name: string) => {
  const { data, error } = await (await db()).from("adventures").insert({ name }).select().single();
  if (error) throw error;
  return data;
};

export const updateAdventure = async (id: number, patch: Pick<TablesUpdate<"adventures">, "name" | "icon_url">) => {
  const { error } = await (await db()).from("adventures").update(patch).eq("id", id);
  if (error) throw error;
};

export const deleteAdventure = async (id: number) => {
  const { error } = await (await db()).from("adventures").delete().eq("id", id);
  if (error) throw error;
};

export const createEntry = async (adventureId: number, category: WikiCategory, title: string) => {
  const { data, error } = await (await db())
    .from("wiki_entries")
    .insert({ adventure_id: adventureId, category, title })
    .select()
    .single();
  if (error) throw error;
  return data;
};

/**
 * Saves an entry. A text with hidden portions is split: the entry keeps empty
 * placeholders and each portion goes to wiki_secrets; portions taken out of
 * the text are deleted (and with them, what campaigns had learned of them).
 */
export const updateEntry = async (
  id: number,
  patch: Pick<TablesUpdate<"wiki_entries">, "title" | "category" | "image_url" | "body">,
) => {
  const supabase = await db();
  const split = patch.body === undefined ? null : splitSecrets(patch.body);
  const { error } = await supabase
    .from("wiki_entries")
    .update(split ? { ...patch, body: split.body } : patch)
    .eq("id", id);
  if (error) throw error;
  if (!split) return;
  if (split.secrets.length) {
    const { error: e1 } = await supabase
      .from("wiki_secrets")
      .upsert(split.secrets.map((x) => ({ entry_id: id, id: x.id, body: x.body })));
    if (e1) throw e1;
  }
  const keep = split.secrets.map((x) => x.id);
  let gone = supabase.from("wiki_secrets").delete().eq("entry_id", id);
  if (keep.length) gone = gone.not("id", "in", `(${keep.join(",")})`);
  const { error: e2 } = await gone;
  if (e2) throw e2;
};

/** A campaign learns a hidden portion of an entry, or forgets it again */
export const setReveal = async (entryId: number, secretId: string, campaignId: number, learned: boolean) => {
  const supabase = await db();
  const { error } = learned
    ? await supabase
        .from("wiki_reveals")
        .upsert({ entry_id: entryId, secret_id: secretId, campaign_id: campaignId }, { ignoreDuplicates: true })
    : await supabase
        .from("wiki_reveals")
        .delete()
        .eq("entry_id", entryId)
        .eq("secret_id", secretId)
        .eq("campaign_id", campaignId);
  if (error) throw error;
};

/** What one party knows of an entry; an empty text removes it */
export const setPartyNote = async (entryId: number, campaignId: number, body: string) => {
  const supabase = await db();
  const { error } = body.trim()
    ? await supabase.from("wiki_party_notes").upsert({ entry_id: entryId, campaign_id: campaignId, body })
    : await supabase.from("wiki_party_notes").delete().eq("entry_id", entryId).eq("campaign_id", campaignId);
  if (error) throw error;
};

/** An entry's stat block, for the DM only; an empty one removes it */
export const setStatBlock = async (entryId: number, body: string) => {
  const supabase = await db();
  const { error } = body.trim()
    ? await supabase.from("wiki_stat_blocks").upsert({ entry_id: entryId, body })
    : await supabase.from("wiki_stat_blocks").delete().eq("entry_id", entryId);
  if (error) throw error;
};

export const deleteEntry = async (id: number) => {
  const { error } = await (await db()).from("wiki_entries").delete().eq("id", id);
  if (error) throw error;
};

/** Who knows an entry: shares it with these characters and takes it back from those */
export const setKnowledge = async (entryId: number, add: number[], remove: number[]) => {
  const supabase = await db();
  if (add.length) {
    const { error } = await supabase
      .from("wiki_knowledge")
      .upsert(add.map((character_id) => ({ entry_id: entryId, character_id })), { ignoreDuplicates: true });
    if (error) throw error;
  }
  if (remove.length) {
    const { error } = await supabase.from("wiki_knowledge").delete().eq("entry_id", entryId).in("character_id", remove);
    if (error) throw error;
  }
};

/** The characters the DM can share entries with: everyone put forward in their campaigns, by campaign */
export const fetchDmTables = async () => {
  const user = await requireUser();
  const { data, error } = await (await db())
    .from("campaigns")
    .select("id, name, players:campaign_players(character:characters(id, name, image_url))")
    .eq("dm", user.id)
    .order("id", { ascending: false });
  if (error) throw error;
  return data.map((c) => ({
    id: c.id,
    name: c.name ?? "",
    characters: c.players.flatMap((p) => (p.character ? [p.character] : [])),
  }));
};

/** An adventure's icon or an entry's picture, into the DM's own folder; returns its address */
export const uploadWikiImage = async (formData: FormData) =>
  toResult(async () => {
    const user = await requireUser();
    const { publicUrl } = await uploadImage(await db(), "wiki", fileFrom(formData), user.id);
    return publicUrl;
  });

/** A stat block's state in play at one campaign's table (the DM's only) */
export const fetchStatState = async (campaignId: number, entryId: number) => {
  const { data, error } = await (await db())
    .from("wiki_stat_states")
    .select("state")
    .eq("campaign_id", campaignId)
    .eq("entry_id", entryId)
    .maybeSingle();
  if (error) throw error;
  return data?.state ?? null;
};

export const saveStatState = async (campaignId: number, entryId: number, state: Json) => {
  const { error } = await (await db())
    .from("wiki_stat_states")
    .upsert({ campaign_id: campaignId, entry_id: entryId, state });
  if (error) throw error;
};
