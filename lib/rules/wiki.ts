// The wiki: a DM's adventures and their entries, which characters come to
// know. Plain data shared by the journal, the table and the DM's editor.

import type { Tables } from "@/lib/types/database.types";

/** The categories, in the order the journal lists them */
export const WIKI_CATEGORIES = ["person", "location", "country", "bestiary", "item", "custom", "event", "book"] as const;
export type WikiCategory = (typeof WIKI_CATEGORIES)[number];

export type Adventure = Tables<"adventures">;
export type WikiEntry = Tables<"wiki_entries">;

/**
 * An entry as one table reads it: the adventure it belongs to (its name and
 * icon), the text with only the portions this table has learned, what this
 * party knows of it, and the stat block (for the DM only; never sent to players)
 */
export type KnownEntry = WikiEntry & {
  adventure: Pick<Adventure, "id" | "name" | "icon_url"> | null;
  partyNote: string | null;
  statBlock: string | null;
};

/** Categories that can carry a stat block */
export const STAT_BLOCK_CATEGORIES: readonly WikiCategory[] = ["person", "bestiary"];

export const STAT_BLOCK_TEMPLATE = `name: Name
subtitle: Medium human, ordinary
armour: Light (1)
speed: 6 m
threat: d6
body: 11
soul: 4
charisma: 4
skills: Fighter skills +2

## Actions
***Weapon.*** Reach 1 m. Hit: 1d6 + 2.`;

// Hidden portions ----------------------------------------------------------------
//
// In the editor a hidden portion is a block in the text:
//
//     :::secret {#k3f9x2}
//
//     What the party hasn't learned yet.
//
//     :::
//
// The database keeps the entry's text with the block left empty, and the
// portion's text apart (wiki_secrets), so a table only ever receives the
// portions it has learned. Portions don't nest.

// The id is optional here so that a portion that lost it (or never had one)
// is still recognised as hidden, never shown as raw text
const SECRET = /^:::secret(?:[ \t]+\{#([a-z0-9]{4,32})\})?[ \t]*\n([\s\S]*?)^:::[ \t]*$/gm;

/** A fresh id for a hidden portion */
export const newSecretId = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");

/**
 * Gives every hidden portion its own id: the editor copies a portion's id when
 * a box is split or pasted twice, and a portion can lose it altogether
 */
export const uniqueSecretIds = (text: string) => {
  const seen = new Set<string>();
  return text.replace(SECRET, (_, id: string | undefined, inner: string) => {
    let unique = id;
    while (!unique || seen.has(unique)) unique = newSecretId();
    seen.add(unique);
    return `:::secret {#${unique}}\n${inner}:::`;
  });
};

/** Splits an entry's text into the text with empty placeholders and the hidden portions' texts */
export const splitSecrets = (text: string) => {
  const secrets: { id: string; body: string }[] = [];
  const body = uniqueSecretIds(text).replace(SECRET, (_, id: string, inner: string) => {
    secrets.push({ id, body: inner.trim() });
    return `:::secret {#${id}}\n\n:::`;
  });
  return { body, secrets };
};

/**
 * Puts hidden portions back into a text: for the DM's editor every portion in
 * its block (`keepBlocks`), for a table only the learned ones, as plain text,
 * and the rest dropped
 */
export const fillSecrets = (text: string, portions: ReadonlyMap<string, string>, keepBlocks = false) =>
  text
    .replace(SECRET, (_, id: string) => {
      const inner = portions.get(id);
      if (keepBlocks) return `:::secret {#${id}}\n\n${inner ?? ""}\n\n:::`;
      return inner ? `${inner}\n` : "";
    })
    .replace(/\n{3,}/g, "\n\n");

/** The hidden portions' ids in a text, in order, with the first line of each (for the DM's list) */
export const secretsIn = (text: string) =>
  [...text.matchAll(SECRET)].map((m) => ({
    id: m[1],
    preview: m[2].replace(/[#>*_`\[\]]/g, "").trim().split("\n")[0].slice(0, 80),
  }));

/** Entries by category, in the categories' order; empty categories left out; titles alphabetical */
export const byCategory = <E extends Pick<WikiEntry, "category" | "title">>(entries: E[], lang: string) =>
  WIKI_CATEGORIES.flatMap((category) => {
    const list = entries
      .filter((e) => e.category === category)
      .sort((a, b) => a.title.localeCompare(b.title, lang, { sensitivity: "base" }));
    return list.length ? [{ category, entries: list }] : [];
  });

/** The adventures among some entries, each once, in name order */
export const adventuresOf = (entries: KnownEntry[], lang: string) =>
  [...new Map(entries.flatMap((e) => (e.adventure ? [[e.adventure.id, e.adventure] as const] : []))).values()].sort(
    (a, b) => a.name.localeCompare(b.name, lang),
  );
