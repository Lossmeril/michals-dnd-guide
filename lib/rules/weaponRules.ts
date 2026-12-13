// What each weapon property, and each kind of weapon or shield, does at the
// table: short rule texts for the character's journal, in both languages.
// Properties are stored as English text ("Finesse, Light, Thrown (4/12 m)");
// the rules come from the rulebook's Weapons page.

import type { Lang } from "@/lib/i18n/localize";
import type { Tables } from "@/lib/types/database.types";
import { propertiesText } from "./format";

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

type Texts = {
  properties: Record<string, (arg: string) => string>;
  unknown: string;
  firearm: ItemRule;
  shield: ItemRule;
  unarmed: ItemRule;
};

const TEXTS: Record<Lang, Texts> = {
  en: {
    properties: {
      Ammunition: (arg) =>
        `Range ${arg}: beyond the first number the attack is disadvantaged, and nothing reaches beyond the second. Each attack spends one piece, and drawing it is part of the attack. After a battle, a minute's search recovers half. Used in melee, it's an improvised weapon.`,
      Finesse: () => "Attack and damage use your Fighter or Juggler level, the same one for both.",
      Heavy: () => "Halflings attack with it Feeble, unless a perk says otherwise.",
      Light: () => "Krolls attack with it Imprecise, unless a perk says otherwise.",
      Loading: () => "Reloading takes an action.",
      Reach: () => "+1 m reach.",
      Thrown: (arg) =>
        `Can be thrown, range ${arg}: beyond the first number the attack is disadvantaged, and nothing reaches beyond the second.`,
      "Two-Handed": () => "Takes both hands to attack with.",
      Versatile: (arg) => `With both hands it deals ${arg}.`,
    },
    unknown: "See the Weapons page.",
    firearm: {
      name: "Firearm",
      text: "Reloading takes an action, never part of the attack. Each shot spends one powder and shot, never recovered. It won't fire in the rain. On a natural 1 (double 1 on a skill check) roll a d20 for the misfire: 1–6 dud (still loaded), 7–12 hangfire (a miss), 13–19 stuck ball (an action to clear), 20 burst barrel (a level-1 Body Scar that can't be averted, and it breaks). Every shot frightens those within 10 m.",
    },
    shield: { name: "Shield", text: "A free Defense once per round: you defend without spending your action." },
    unarmed: {
      name: "Unarmed strike",
      text: "A punch, kick or headbutt deals 1 + your Fighter level bludgeoning damage, with no die.",
    },
  },
  cs: {
    properties: {
      Ammunition: (arg) =>
        `Dostřel ${arg}: za prvním číslem útočíš s nevýhodou a za druhé nedostřelíš. Každý útok spotřebuje jeden kus a vytažení je součástí útoku. Po boji minuta hledání vrátí polovinu. Na blízko je to improvizovaná zbraň.`,
      Finesse: () => "Útok i zranění používají tvou úroveň Bojovníka nebo Kejklíře, u obou stejnou.",
      Heavy: () => "Půlčíci s ní útočí Chabě, pokud perk neříká jinak.",
      Light: () => "Krollové s ní útočí Nepřesně, pokud perk neříká jinak.",
      Loading: () => "Nabití stojí akci.",
      Reach: () => "Dosah +1 m.",
      Thrown: (arg) => `Dá se hodit, dostřel ${arg}: za prvním číslem útočíš s nevýhodou a za druhé nedohodíš.`,
      "Two-Handed": () => "Útočíš s ní oběma rukama.",
      Versatile: (arg) => `Oběma rukama dává ${arg.replace(/(\d)d(\d)/g, "$1k$2")}.`,
    },
    unknown: "Viz stránku Zbraně.",
    firearm: {
      name: "Střelná zbraň",
      text: "Nabití stojí akci a nikdy není součástí útoku. Každý výstřel spotřebuje jeden náboj prachu a olova a nevrátí se. V dešti nevystřelí. Při přirozené 1 (dvou jedničkách u zkoušky) si hoď k20 na selhání: 1–6 zvlhlý prach (zůstává nabitá), 7–12 opožděný výstřel (minutí), 13–19 zaseknutá kule (akce na vyčištění), 20 roztržená hlaveň (Jizva Těla úrovně 1, kterou nelze odvrátit, a zbraň se rozbije). Každý výstřel vyděsí všechny do 10 m.",
    },
    shield: { name: "Štít", text: "Jednou za kolo Obrana zdarma: bráníš se, aniž bys utratil akci." },
    unarmed: {
      name: "Úder beze zbraně",
      text: "Úder pěstí, kopnutí nebo hlavou dává 1 + tvou úroveň Bojovníka drtivého zranění, bez kostky.",
    },
  },
};

export const unarmedRule = (lang: Lang = "en") => TEXTS[lang].unarmed;

/** Every rule that applies to an item, in the order it's listed */
export const rulesOf = (item: Item, lang: Lang = "en"): ItemRule[] => {
  const t = TEXTS[lang];
  const rules: ItemRule[] = [];
  if (item.category === "firearm") rules.push(t.firearm);
  if (item.kind === "shield") rules.push(t.shield);
  for (const { name, arg } of parseProperties(item.properties)) {
    const rule = t.properties[name];
    const label = propertiesText(arg ? `${name} (${arg})` : name, lang);
    rules.push({ name: label, text: rule ? rule(arg ?? "") : t.unknown });
  }
  return rules;
};
