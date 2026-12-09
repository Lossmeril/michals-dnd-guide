// What each weapon property, and each kind of weapon or shield, does at the
// table: short rule texts for the character's journal. Properties are stored
// as English text ("Finesse, Light, Thrown (4/12 m)"); the rules come from the
// rulebook's Weapons page.

import type { Tables } from "@/lib/types/database.types";

type Item = Pick<Tables<"items">, "kind" | "category" | "properties" | "damage">;

export type ItemRule = { name: string; text: string };

/** "Thrown (4/12 m)" → { name: "Thrown", arg: "4/12 m" } */
export const parseProperties = (text: string | null) =>
  (text ?? "")
    .split(/,(?![^(]*\))/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const m = p.match(/^([^(]+?)\s*(?:\((.+)\))?$/);
      return { name: m?.[1] ?? p, arg: m?.[2] ?? null };
    });

const PROPERTY_RULES: Record<string, (arg: string | null) => string> = {
  Ammunition: (arg) =>
    `Range ${arg ?? "as listed"}: beyond the first number the attack is disadvantaged, and nothing reaches beyond the second. Each attack spends one piece, and drawing it is part of the attack. After a battle, a minute's search recovers half. Used in melee, it's an improvised weapon.`,
  Finesse: () =>
    "Attack and damage use your Fighter or Juggler level, the same one for both.",
  Heavy: () => "Halflings attack with it Feeble, unless a perk says otherwise.",
  Light: () => "Krolls attack with it Imprecise, unless a perk says otherwise.",
  Loading: () => "Reloading takes an action.",
  Reach: () => "+1 m reach.",
  Thrown: (arg) =>
    `Can be thrown, range ${arg ?? "as listed"}: beyond the first number the attack is disadvantaged, and nothing reaches beyond the second.`,
  "Two-Handed": () => "Takes both hands to attack with.",
  Versatile: (arg) => `With both hands it deals ${arg ?? "a bigger die"}.`,
};

/** The firearm rules, in short: from the Weapons page */
export const FIREARM_RULE: ItemRule = {
  name: "Firearm",
  text: "Reloading takes an action, never part of the attack. Each shot spends one powder and shot, never recovered. It won't fire in the rain. On a natural 1 (double 1 on a skill check) roll a d20 for the misfire: 1–6 dud (still loaded), 7–12 hangfire (a miss), 13–19 stuck ball (an action to clear), 20 burst barrel (a level-1 Body Scar that can't be averted, and it breaks). Every shot frightens those within 10 m.",
};

export const SHIELD_RULE: ItemRule = {
  name: "Shield",
  text: "A free Defense once per round: you defend without spending your action.",
};

export const IMPROVISED_RULE: ItemRule = {
  name: "Improvised",
  text: "Deals d4 and can't be scarred for points. A broken weapon counts as improvised until repaired.",
};

export const UNARMED_RULE: ItemRule = {
  name: "Unarmed strike",
  text: "A punch, kick or headbutt deals 1 + your Fighter level bludgeoning damage, with no die.",
};

/** Every rule that applies to an item, in the order it's listed */
export const rulesOf = (item: Item): ItemRule[] => {
  const rules: ItemRule[] = [];
  if (item.category === "firearm") rules.push(FIREARM_RULE);
  if (item.kind === "shield") rules.push(SHIELD_RULE);
  for (const { name, arg } of parseProperties(item.properties)) {
    const rule = PROPERTY_RULES[name];
    rules.push({
      name: arg ? `${name} (${arg})` : name,
      text: rule ? rule(arg) : "See the Weapons page.",
    });
  }
  return rules;
};
