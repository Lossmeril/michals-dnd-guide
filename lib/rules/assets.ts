// What a DM gives a character beyond the inventory: companions, units,
// networks, organizations, ritual items and anything else written as a stat
// block. Each is one stat block; its kind decides how it's drawn and where the
// journal files it. See "Companions" in docs/ruleset-overview.md.

import type { Tables } from "@/lib/types/database.types";
import { type StatBlockKind, isStatBlockKind } from "@/lib/rules/statBlocks";

export type CharacterAsset = Tables<"character_assets">;

/** The kinds a DM can add, in the order the form offers them; npc is "anything else" */
export const ASSET_KINDS = ["companion", "unit", "network", "organization", "ritual-item", "npc"] as const satisfies readonly StatBlockKind[];

export const assetKind = (a: CharacterAsset): StatBlockKind => (isStatBlockKind(a.kind) ? a.kind : "npc");

/** The journal's sections for them: ritual items go with the equipment */
export type AssetShelf = "companions" | "units" | "organizations" | "equipment";
export const ASSET_SHELVES = ["companions", "units", "organizations"] as const;

export const shelfOf = (kind: StatBlockKind): AssetShelf =>
  kind === "unit"
    ? "units"
    : kind === "organization" || kind === "network"
      ? "organizations"
      : kind === "ritual-item"
        ? "equipment"
        : "companions";

/** The name line of a stat block, for lists and page titles */
export const assetName = (body: string) => body.match(/^name\s*:\s*(.+)$/im)?.[1].trim() || "?";

/** What a new one starts from, by kind */
export const ASSET_TEMPLATES: Record<StatBlockKind, string> = {
  companion: `name: Trained wolf
subtitle: Beast, animal companion
role: animal
armour: None (0)
speed: 10 m
threat: d6
bond: 3
payment: A day's ration
body: 11
soul: 3
charisma: 2
skills: Hunting +2, Wilderness movement +2

## Actions
***Bite.*** Reach 1 m. Hit: 2d4 + 2 piercing.`,
  unit: `name: Band of watchmen
subtitle: Human soldiers, companion unit
size: band
members: About 30 town guards
armour: Medium (2)
speed: 6 m
threat: d8
bond: 3
body: 11
soul: 4
charisma: 6
skills: Fighter skills +2

## Actions
***Spears.*** Every target the band can reach in melee. Hit: 2d6 + 2 piercing.`,
  network: `name: The Harbour Rats
subtitle: Smuggling ring, Reach 1
master: Standing 1
bonus: +3
specialisation: Smuggling and fencing
bond: 0
payment: 3 silver
body: 3
soul: 5
charisma: 4

## Commanders
- **Name**, who they are`,
  organization: `name: Name of the organization
subtitle: What it is
reach: 2
seat: Where it sits
leader: Who leads it
structure: How one rises in it
rank 0: Member
rank 1: Leader of a few
rank 2: Leader of the whole`,
  "ritual-item": `name: Staff of the Ashen Oak
subtitle: The character's ritual item`,
  npc: `name: Name
subtitle: What it is
body: 10
soul: 4
charisma: 4`,
};

/** What's spent of an asset in play, kept on it (character_assets.state) */
export type AssetTrack = "body" | "soul" | "charisma" | "bond" | "fate";
export type AssetState = {
  /** Points spent (or Body lost) per track */
  spent: Partial<Record<AssetTrack, number>>;
  /** Bond scars: each blocks a box of Bond until healed */
  bondScars: number;
  /** A ritual item's stored points */
  stored: number;
  /** Abilities used this round, as "Section/Name" */
  used: string[];
};

export const FRESH_ASSET_STATE: AssetState = { spent: {}, bondScars: 0, stored: 0, used: [] };

const whole = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.round(x)) : 0);

export const readAssetState = (v: unknown): AssetState => {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const spent = (o.spent && typeof o.spent === "object" ? o.spent : {}) as Record<string, unknown>;
  return {
    spent: Object.fromEntries(
      (["body", "soul", "charisma", "bond", "fate"] as const).map((k) => [k, whole(spent[k])]).filter(([, n]) => n),
    ),
    bondScars: whole(o.bondScars),
    stored: Math.min(5, whole(o.stored)),
    used: Array.isArray(o.used) ? o.used.filter((x): x is string => typeof x === "string").slice(0, 100) : [],
  };
};

/** A ritual item's charging potential at a moment: what it can hold then */
export const RITUAL_MOMENTS = ["none", "dusk", "solstice", "wellspring", "cursed"] as const;
export type RitualMoment = (typeof RITUAL_MOMENTS)[number];
export const ritualPotential = (moment: RitualMoment, wellspring: number) =>
  moment === "dusk" ? 1 : moment === "solstice" ? 5 : moment === "wellspring" ? Math.min(5, Math.max(2, wellspring)) : 0;
