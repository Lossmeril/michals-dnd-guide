// Display helpers shared by the character editor, the character sheet and
// the rulebook. Each takes the reader's language; English is the default.

import type { Lang } from "@/lib/i18n/localize";
import type { Enums, Tables } from "@/lib/types/database.types";

type Resource = Enums<"cost_resource">;
type Pool = "body" | "soul" | "charisma";
/** A resource that can be named on its own (not a Scar) */
type Named = Pool | "material" | "coin";

const RESOURCES: Record<Lang, Record<Named, string>> = {
  en: { body: "Body", soul: "Soul", charisma: "Charisma", material: "Material", coin: "coins" },
  cs: { body: "Tělo", soul: "Duše", charisma: "Vliv", material: "Materiál", coin: "mince" },
};

/** The resource's name, e.g. "Soul" or "Duše"; a Scar price is named by its pool */
export const resourceName = (r: string, lang: Lang = "en") =>
  RESOURCES[lang][(r.replace(/_scar$/, "") as Named)] ?? r;

/** English names, for places that don't follow the reader's language yet */
export const RESOURCE_NAMES: Record<string, string> = RESOURCES.en;

/** The pool a price draws on, for its colour: a Scar price is its pool's */
export const costColour = (r: Resource): Named => r.replace(/_scar$/, "") as Named;

// ----- Prices, worded as in the book -----
// "vyčerpej 1× Duši", "spotřebuj 10× Materiál", "uděl si 2× Vlivovou jizvu",
// "zaplať 25 stříbrných"; "bez aktivace" when there's none.

export type Cost = { amount: number | null; resource: Resource; unit?: string | null };

/** The main price and any paid with it, in order */
export const costsOf = (perk: Pick<Tables<"perks">, "cost_amount" | "cost_resource" | "cost_unit" | "extra_costs">) => {
  const extra = Array.isArray(perk.extra_costs) ? (perk.extra_costs as unknown as Cost[]) : [];
  const main: Cost[] = perk.cost_resource
    ? [{ amount: perk.cost_amount, resource: perk.cost_resource, unit: perk.cost_unit }]
    : [];
  return [...main, ...extra.filter((c) => c && c.resource)];
};

// Accusative after "N×", and the genitive for a variable amount
const CS_ACC: Record<Named, string> = { body: "Tělo", soul: "Duši", charisma: "Vliv", material: "Materiál", coin: "" };
const CS_GEN: Record<Named, string> = { body: "Těla", soul: "Duše", charisma: "Vlivu", material: "Materiálu", coin: "stříbra" };
const CS_SCAR: Record<Pool, string> = { body: "Tělesnou", soul: "Duševní", charisma: "Vlivovou" };
const csCount = (n: number, forms: readonly string[]) =>
  n === 1 ? forms[0] : n >= 2 && n <= 4 ? forms[1] : forms[2];
const csSilver = (n: number) => (n === 1 ? "stříbrný" : n >= 2 && n <= 4 ? "stříbrné" : "stříbrných");

const unitText = (unit: string | null | undefined, lang: Lang) => {
  const u = unit?.trim();
  if (!u) return null;
  if (lang === "cs") return u.startsWith("za ") || u.startsWith("na ") ? u : `za ${u}`;
  return u.startsWith("per ") ? u : `per ${u}`;
};

/** One price as a line of the book */
export const costLine = (c: Cost, lang: Lang = "en") => {
  const n = c.amount;
  const scar = c.resource.endsWith("_scar");
  const pool = costColour(c.resource);
  let head: string;
  if (lang === "cs") {
    if (scar) head = n == null ? `uděl si ${CS_SCAR[pool as Pool]} jizvu proměnlivé úrovně` : `uděl si ${n}× ${CS_SCAR[pool as Pool]} jizvu`;
    else if (pool === "coin") head = n == null ? "zaplať proměnlivé množství stříbra" : `zaplať ${n} ${csSilver(n)}`;
    else {
      const verb = pool === "material" ? "spotřebuj" : "vyčerpej";
      head = n == null ? `${verb} proměnlivé množství ${CS_GEN[pool]}` : `${verb} ${n}× ${CS_ACC[pool]}`;
    }
  } else {
    const name = RESOURCES.en[pool];
    if (scar) head = n == null ? `take a ${name} Scar of variable level` : `take a level-${n} ${name} Scar`;
    else if (pool === "coin") head = n == null ? "pay a variable amount of silver" : `pay ${n} silver`;
    else {
      const verb = pool === "material" ? "spend" : "exhaust";
      head = n == null ? `${verb} a variable amount of ${name}` : `${verb} ${n}× ${name}`;
    }
  }
  return [head, unitText(c.unit, lang)].filter(Boolean).join(" ");
};

export const NO_ACTIVATION: Record<Lang, string> = { en: "no activation", cs: "bez aktivace" };

/** The main price as one line, e.g. "exhaust 1× Soul"; null for perks without one */
export const costOf = (perk: Tables<"perks">, lang: Lang = "en") => {
  const costs = costsOf(perk);
  return costs.length ? costs.map((c) => costLine(c, lang)).join(", ") : null;
};

const DURATIONS: Record<Lang, Record<Enums<"spell_duration">, string>> = {
  en: {
    instantaneous: "Instant",
    concentration: "Until concentration breaks",
    combat: "Until the end of combat",
    short: "Until the next sunset or sunrise",
    long: "Until the next solstice or equinox",
    will: "Until dismissed",
  },
  cs: {
    instantaneous: "Okamžité",
    concentration: "Dokud nepoleví soustředění",
    combat: "Do konce boje",
    short: "Do nejbližšího soumraku či úsvitu",
    long: "Do nejbližšího slunovratu či rovnodennosti",
    will: "Dokud ho sesilatel neukončí",
  },
};

export const durationName = (d: string, lang: Lang = "en") =>
  DURATIONS[lang][d as Enums<"spell_duration">] ?? d;

export const DURATION_NAMES: Record<string, string> = DURATIONS.en;

const SCHOOLS: Record<Lang, Record<Enums<"magic_school">, string>> = {
  en: {
    divination: "Divination", scrying: "Scrying", abjuration: "Abjuration",
    conjuration: "Conjuration", enchantment: "Enchantment", evocation: "Evocation",
    illusion: "Illusion", necromancy: "Necromancy", transmutation: "Transmutation",
    pyromancy: "Pyromancy", aeromancy: "Aeromancy", hydromancy: "Hydromancy",
    geomancy: "Geomancy", plant: "Plant magic", animal: "Animal magic",
  },
  cs: {
    divination: "Věštění", scrying: "Zření", abjuration: "Vymítání",
    conjuration: "Vyvolávání", enchantment: "Očarování", evocation: "Zaklínání",
    illusion: "Iluze", necromancy: "Nekromancie", transmutation: "Přeměna",
    pyromancy: "Pyromancie", aeromancy: "Aeromancie", hydromancy: "Hydromancie",
    geomancy: "Geomancie", plant: "Magie rostlin", animal: "Magie zvířat",
  },
};

/** A spell's school of magic, e.g. "Divination" or "Věštění" */
export const schoolName = (s: string, lang: Lang = "en") =>
  SCHOOLS[lang][s as Enums<"magic_school">] ?? s;

const COMPONENTS: Record<Lang, Record<Enums<"spell_component_type">, string>> = {
  en: { verbal: "Verbal", somatic: "Somatic", material: "Material" },
  cs: { verbal: "Slovní", somatic: "Pohybová", material: "Materiálová" },
};

export const componentName = (c: string, lang: Lang = "en") =>
  COMPONENTS[lang][c as Enums<"spell_component_type">] ?? c;

const DAMAGE_TYPES: Record<Enums<"damage_type">, string> = {
  fire: "ohnivé",
  ice: "ledové",
  lightning: "bleskové",
  poison: "jedové",
  psychic: "psychické",
  necrotic: "nekrotické",
  radiant: "zářivé",
  force: "silové",
  thunder: "hromové",
  acid: "kyselinové",
  piercing: "bodné",
  slashing: "sečné",
  bludgeoning: "drtivé",
};

export const damageTypeName = (d: string, lang: Lang = "en") =>
  lang === "cs" ? (DAMAGE_TYPES[d as Enums<"damage_type">] ?? d) : d;

// Weapon properties are stored as English text: "Finesse, Light, Thrown (4/12 m)"
const PROPERTIES: Record<string, string> = {
  Ammunition: "Střelivo",
  Finesse: "Finesa",
  Heavy: "Těžká",
  Light: "Lehká",
  Loading: "Nabíjení",
  Reach: "Dosah",
  Thrown: "Vrhací",
  "Two-Handed": "Obouruční",
  Versatile: "Univerzální",
};

export const propertiesText = (text: string, lang: Lang = "en") =>
  lang === "cs"
    ? text.replace(/[A-Z][a-z]+(?:-[A-Z][a-z]+)?/g, (w) => PROPERTIES[w] ?? w).replace(/(\d)d(\d)/g, "$1k$2")
    : text;

const COIN_UNITS: Record<Lang, readonly (readonly string[])[]> = {
  en: [["gold"], ["silver"], ["copper"]],
  cs: [
    ["zlatý", "zlaté", "zlatých"],
    ["stříbrný", "stříbrné", "stříbrných"],
    ["měďák", "měďáky", "měďáků"],
  ],
};

/** 1 gold = 100 silver = 1000 copper */
export const formatCoins = (copper: number, lang: Lang = "en") =>
  [Math.floor(copper / 1000), Math.floor((copper % 1000) / 10), copper % 10]
    .map((n, i) => [n, COIN_UNITS[lang][i]] as const)
    .filter(([n]) => n)
    .map(([n, forms]) => `${n} ${lang === "cs" ? csCount(n, forms) : forms[0]}`)
    .join(", ") || (lang === "cs" ? "Žádné mince" : "No coins");
