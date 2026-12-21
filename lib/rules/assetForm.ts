// The retinue editor's form: which fields each kind of stat block asks for,
// and turning a stat block's lines into the form and back. The lines stay the
// stored format (the rulebook's stat blocks), so anything the form doesn't
// know about is kept as it was, under "Other lines".

import type { StatBlockKind } from "./statBlocks";

export type FieldType = "text" | "number" | "select" | "long";

export interface FieldDef {
  key: string;
  type: FieldType;
  /** For a select: the values stored */
  options?: readonly string[];
  /** Half the width beside another short field */
  short?: boolean;
  /** Can't be saved empty */
  required?: boolean;
}

/** The editor's steps, in order; a kind skips the ones it has no fields for */
export const ASSET_STEPS = ["kind", "who", "numbers", "details", "abilities"] as const;
export type AssetStep = (typeof ASSET_STEPS)[number];

const num = (key: string): FieldDef => ({ key, type: "number", short: true });
const text = (key: string, short = true): FieldDef => ({ key, type: "text", short });
const long = (key: string): FieldDef => ({ key, type: "long" });
const select = (key: string, options: readonly string[]): FieldDef => ({ key, type: "select", options, short: true });

/** The three tracks, the same for every kind that has them */
const TRACKS = [num("body"), num("soul"), num("charisma")];

/** What the creature is good at and what hurts it */
const COMMON_DETAILS = [
  long("skills"),
  text("manoeuvres", false),
  text("resistances"),
  text("weaknesses"),
  text("immunities"),
  text("senses"),
  text("languages", false),
];

/** Who it is: the same for every kind; the pictures have buttons of their own */
const WHO: FieldDef[] = [text("name", false), text("subtitle", false), text("allegiance", false)];

/** The Standing ranks an organization lists, top to bottom */
export const RANKS = [5, 4, 3, 2, 1, 0] as const;

export const ASSET_FIELDS: Record<StatBlockKind, Partial<Record<AssetStep, FieldDef[]>>> = {
  companion: {
    who: WHO,
    numbers: [
      select("role", ["familiar", "summon", "animal", "hireling"]),
      text("master"),
      text("armour"),
      text("speed"),
      text("threat"),
      num("bond"),
      text("payment", false),
      ...TRACKS,
    ],
    details: COMMON_DETAILS,
  },
  unit: {
    who: WHO,
    numbers: [
      select("size", ["handful", "band", "horde"]),
      text("members"),
      text("master"),
      text("armour"),
      text("speed"),
      text("threat"),
      num("bond"),
      text("payment"),
      ...TRACKS,
    ],
    details: COMMON_DETAILS,
  },
  network: {
    who: WHO,
    numbers: [text("master"), text("bonus"), text("specialisation", false), text("payment"), num("bond"), ...TRACKS],
  },
  organization: {
    who: WHO,
    numbers: [
      select("reach", ["1", "2", "3", "4", "5"]),
      text("seat"),
      text("leader"),
      text("structure", false),
      ...RANKS.map((n) => text(`rank ${n}`, false)),
    ],
    details: [text("companions", false), text("network", false), text("allies", false), text("rivals", false)],
  },
  "ritual-item": { who: [...WHO, { key: "link", type: "text", required: true }] },
  npc: {
    who: WHO,
    numbers: [text("armour"), text("speed"), text("threat"), num("fate"), ...TRACKS],
    details: COMMON_DETAILS,
  },
};

/** The steps a kind goes through */
export const stepsOf = (kind: StatBlockKind): AssetStep[] =>
  ASSET_STEPS.filter((s) => s === "kind" || s === "abilities" || (ASSET_FIELDS[kind][s]?.length ?? 0) > 0);

/** Lines the frame uses, kept by the form whatever the kind */
const PICTURE_KEYS = ["image", "emblem"];

/** Section titles offered by kind, as suggestions */
export const SECTION_SUGGESTIONS: Record<StatBlockKind, string[]> = {
  companion: ["Traits", "Actions", "Reactions"],
  unit: ["Traits", "Actions"],
  network: ["Commanders", "Abilities"],
  organization: ["Abilities", "History"],
  "ritual-item": ["Description", "Charges"],
  npc: ["Traits", "Actions", "Reactions"],
};

export interface AssetForm {
  /** Field values by key, as typed */
  values: Record<string, string>;
  /** `## Title` sections: abilities, actions, commanders… */
  sections: { title: string; text: string }[];
  /** `key: value` lines the form has no field for, kept as they are */
  extra: string;
}

const FIELD = /^([a-z][a-z0-9 ]*?)\s*:\s*(.*)$/i;

/** Every key the form shows for a kind, pictures included */
const keysOf = (kind: StatBlockKind) => [
  ...Object.values(ASSET_FIELDS[kind]).flatMap((fields) => fields.map((f) => f.key)),
  ...PICTURE_KEYS,
];

/** A stat block's lines as the form for its kind */
export const formFromBody = (kind: StatBlockKind, body: string): AssetForm => {
  const known = new Set(keysOf(kind));
  const values: Record<string, string> = {};
  const extra: string[] = [];
  const sections: AssetForm["sections"] = [];
  // Where a line that fits no field goes: the last field, or the last extra line
  let last: { key: string } | { extra: number } | null = null;

  for (const line of body.split("\n")) {
    const heading = line.match(/^##\s+(.*)$/);
    if (heading) {
      sections.push({ title: heading[1].trim(), text: "" });
      continue;
    }
    const section = sections.at(-1);
    if (section) {
      section.text += line + "\n";
      continue;
    }
    const field = line.match(FIELD);
    if (field) {
      const key = field[1].toLowerCase();
      if (known.has(key)) {
        values[key] = field[2].trim();
        last = { key };
      } else {
        extra.push(line.trim());
        last = { extra: extra.length - 1 };
      }
    } else if (line.trim() && last) {
      if ("key" in last) values[last.key] += " " + line.trim();
      else extra[last.extra] += " " + line.trim();
    }
  }
  return {
    values,
    sections: sections.map((s) => ({ title: s.title, text: s.text.trim() })),
    extra: extra.join("\n"),
  };
};

/** The form written back as a stat block's lines, in the kind's order */
export const bodyFromForm = (kind: StatBlockKind, form: AssetForm): string => {
  const lines: string[] = [];
  const put = (key: string) => {
    const v = form.values[key]?.replace(/\s*\n\s*/g, " ").trim();
    if (v) lines.push(`${key}: ${v}`);
  };
  put("name");
  PICTURE_KEYS.forEach(put);
  Object.values(ASSET_FIELDS[kind])
    .flatMap((fields) => fields.map((f) => f.key))
    .filter((k) => k !== "name")
    .forEach(put);
  for (const line of form.extra.split("\n")) if (line.trim()) lines.push(line.trim());
  for (const s of form.sections) {
    if (!s.title.trim() && !s.text.trim()) continue;
    lines.push("", `## ${s.title.trim() || "—"}`, s.text.trim());
  }
  return lines.join("\n");
};

/** The required fields the form leaves empty */
export const missingFields = (kind: StatBlockKind, form: AssetForm): string[] =>
  Object.values(ASSET_FIELDS[kind])
    .flat()
    .filter((f) => f.required && !form.values[f.key]?.trim())
    .map((f) => f.key);
