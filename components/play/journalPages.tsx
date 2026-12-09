"use client";

// The journal's front and equipment pages. Information first: everything the
// player may need at the table, set like a printed page, no decoration.

import { Fragment } from "react";
import { twMerge } from "tailwind-merge";
import MarkdownText from "@/components/ui/markdownText";
import { armourTotals, isArmourPiece } from "@/lib/rules/armour";
import {
  backgroundVariant,
  freeLanguages,
  heldPerkIds,
  type Build,
  type Rulebook,
} from "@/lib/rules/character";
import { groupByBundle, itemName } from "@/lib/rules/equipment";
import { damageTypeName, formatCoins } from "@/lib/rules/format";
import { BISON_SKIN } from "@/lib/rules/play";
import {
  rulesOf,
  UNARMED_RULE,
  type ItemRule,
} from "@/lib/rules/weaponRules";
import type { Tables } from "@/lib/types/database.types";

type Item = Tables<"items">;
type Row = Tables<"character_items">;

// -----------------------------------------------------------------------------
// Type on the page
// -----------------------------------------------------------------------------

export const RunningHead: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="mb-4 border-b border-dnd-gold/70 pb-1 text-[10px] uppercase tracking-[0.25em] text-dnd-ink/60">
    {children}
  </p>
);

export const PageTitle: React.FC<{ children: React.ReactNode; sub?: React.ReactNode }> = ({ children, sub }) => (
  <div className="mb-4">
    <h2 className="libre caps text-2xl font-bold text-dnd-red-dark">{children}</h2>
    {sub && <p className="libre italic text-dnd-ink/70">{sub}</p>}
  </div>
);

export const SubHead: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <h3 className={twMerge("libre caps mb-1 mt-4 font-bold text-dnd-red-dark first:mt-0", className)}>{children}</h3>
);

/** Term and value pairs in two columns */
const Facts: React.FC<{ rows: [string, React.ReactNode][] }> = ({ rows }) => (
  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
    {rows
      .filter(([, v]) => v)
      .map(([k, v]) => (
        <Fragment key={k}>
          <dt className="font-bold text-dnd-red-dark">{k}</dt>
          <dd>{v}</dd>
        </Fragment>
      ))}
  </dl>
);

/** A rule as the journal shows it: the name in bold, the text after it */
const RuleLine: React.FC<{ rule: ItemRule }> = ({ rule }) => (
  <li className="text-xs leading-relaxed">
    <strong className="text-dnd-ink">{rule.name}.</strong> {rule.text}
  </li>
);

// -----------------------------------------------------------------------------
// The front: who the character is
// -----------------------------------------------------------------------------

export const frontPages = (
  rb: Rulebook,
  build: Build,
  character: Tables<"characters">,
) => {
  const race = rb.races.find((r) => r.id === build.raceId);
  const background = rb.backgrounds.find((b) => b.id === build.backgroundId);
  const variant = backgroundVariant(rb, build);
  const classes = rb.classes.filter((c) => build.classes[c.id]);
  const languages = [...freeLanguages(rb, build), ...build.languages]
    .map((id) => rb.languages.find((l) => l.id === id)?.name)
    .filter(Boolean)
    .join(", ");
  const traits = build.traitIds
    .map((id) => rb.traits.find((t) => t.id === id))
    .filter((t) => t !== undefined);

  const left = (
    <>
      <RunningHead>Journal</RunningHead>
      <div className="mb-4 flex gap-4">
        {character.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={character.image_url}
            alt=""
            decoding="async"
            className="h-40 w-30 shrink-0 rounded-sm border border-dnd-gold object-cover object-top"
          />
        )}
        <div className="min-w-0">
          <PageTitle sub={`Level ${character.level}`}>{character.name}</PageTitle>
          <Facts
            rows={[
              ["Race", race?.name],
              ["Classes", classes.map((c) => `${c.name} ${build.classes[c.id]}`).join(", ")],
              ["Background", background && `${background.name}${variant?.label ? `, ${variant.label}` : ""}`],
              ["Speed", race && `${race.speed} m`],
            ]}
          />
        </div>
      </div>
      <Facts
        rows={[
          ["Languages", languages],
          ["Knows", background?.known_settings],
          ["Wears", character.clothes],
        ]}
      />
      {character.personality && (
        <>
          <SubHead className="mt-5">Personality</SubHead>
          <p className="libre whitespace-pre-line text-sm italic leading-relaxed">{character.personality}</p>
        </>
      )}
      {traits.length > 0 && (
        <>
          <SubHead className="mt-5">Traits</SubHead>
          <ul className="space-y-2">
            {traits.map((t) => (
              <li key={t.id} className="text-xs leading-relaxed">
                <strong className="libre text-sm text-dnd-red">{t.name}.</strong>{" "}
                <span className="text-emerald-800">+ {t.upside}</span>{" "}
                <span className="text-dnd-red-dark">− {t.downside}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );

  const right = (
    <>
      <RunningHead>Backstory</RunningHead>
      {character.backstory ? (
        <MarkdownText text={character.backstory} className="text-sm leading-relaxed" />
      ) : (
        <p className="libre italic text-dnd-ink/60">Not written yet.</p>
      )}
    </>
  );

  return { left, right };
};

// -----------------------------------------------------------------------------
// Equipment: the rules that are in play, then the whole inventory
// -----------------------------------------------------------------------------

const KIND_ORDER = ["weapon", "shield", "armour", "clothing", "tool", "gear"] as const;
const KIND_NAMES: Record<string, string> = {
  weapon: "Weapons",
  shield: "Shields",
  armour: "Armour",
  clothing: "Clothing",
  tool: "Tools and kits",
  gear: "Gear",
};
const CATEGORY_NAMES: Record<string, string> = {
  ammunition: "Ammunition",
  mount: "Mounts",
  instrument: "Instruments",
  kit: "Kits",
  craft: "Craft tools",
};

const InventoryLine: React.FC<{ row: Row; item?: Item }> = ({ row, item }) => (
  <li
    className={twMerge(
      "flex items-baseline gap-2 border-b border-dotted border-dnd-ink/25 py-0.5 text-sm",
      row.broken && "text-dnd-ink/40 line-through",
    )}
  >
    <span className="w-6 shrink-0 text-right tabular-nums text-dnd-ink/60">{row.quantity > 1 ? `${row.quantity}×` : ""}</span>
    <span className="flex-1">
      {row.name ?? item?.name ?? row.item_id}
      {row.note && <span className="ml-1 text-xs italic text-dnd-ink/70">({row.note})</span>}
    </span>
    {!row.carried && <span className="text-[10px] uppercase tracking-wider text-dnd-ink/50">left behind</span>}
    {row.broken && <span className="text-[10px] uppercase tracking-wider no-underline">broken</span>}
  </li>
);

export const equipmentPages = (rb: Rulebook, build: Build, inventory: Row[]) => {
  const itemOf = (row: Row) => rb.items.find((i) => i.id === row.item_id);
  const carried = inventory.filter((r) => r.carried && !r.broken);
  const carriedItems = carried.map(itemOf).filter((i) => i !== undefined);
  const armour = armourTotals(carriedItems);
  const bison = armour.protection === 0 && heldPerkIds(rb, build).has(BISON_SKIN);
  const rating = bison ? 1 : armour.rating;
  // One entry per weapon or shield, however many are carried
  const arms = [...new Map(carriedItems.filter((i) => i.kind === "weapon" || i.kind === "shield").map((i) => [i.id, i])).values()];
  const pieces = carriedItems.filter(isArmourPiece);
  const variant = backgroundVariant(rb, build);

  const left = (
    <>
      <RunningHead>Equipment · in effect</RunningHead>
      <SubHead>Armour</SubHead>
      <p className="mb-1 text-sm">
        <strong className="text-dnd-red-dark">Rating {rating}</strong>
        {bison ? " (Bison skin: your hide, with no armour worn)" : ` from Protection ${armour.protection}`}.
        {armour.encumbrance > 0 && (
          <>
            {" "}
            Burden {armour.burden}: exhaust <strong>{armour.encumbrance} Body</strong> before stealth, acrobatics,
            swimming or anything else it hinders.
          </>
        )}
      </p>
      <ul className="mb-1 list-disc pl-5 text-xs leading-relaxed">
        <li>A Scar from a hit is (damage − {rating}) ÷ 2, rounded up; 0 or less is absorbed.</li>
        <li>Exhausting Body to avert a hit costs {rating} less, at least 1.</li>
      </ul>
      {pieces.length > 0 && (
        <p className="text-xs text-dnd-ink/70">
          Worn: {pieces.map((p) => `${p.name} (${p.protection}/${p.burden})`).join(", ")}
          {armour.fullHarness && ". A full fitted harness: Burden −3"}.
        </p>
      )}

      <SubHead className="mt-5">Weapons</SubHead>
      <ul className="space-y-3">
        {arms.map((w) => (
          <li key={w.id}>
            <div className="flex items-baseline gap-2">
              <span className="libre font-bold text-dnd-red">{w.name}</span>
              {w.damage && (
                <span className="ml-auto text-sm tabular-nums">
                  {w.damage} + level{w.damage_type ? ` ${damageTypeName(w.damage_type)}` : ""}
                </span>
              )}
            </div>
            <ul className="mt-0.5 space-y-0.5">
              {rulesOf(w).map((r) => (
                <RuleLine key={r.name} rule={r} />
              ))}
            </ul>
          </li>
        ))}
        <li>
          <span className="libre font-bold text-dnd-red">Fists</span>
          <ul className="mt-0.5">
            <RuleLine rule={UNARMED_RULE} />
          </ul>
        </li>
      </ul>
    </>
  );

  // The whole inventory by kind, a bundle's pieces under its name
  const groups = KIND_ORDER.flatMap((kind) => {
    const rows = inventory.filter((r) => (itemOf(r)?.kind ?? "gear") === kind);
    // Gear splits by category: ammunition, mounts…
    const byCategory = new Map<string, Row[]>();
    for (const r of rows) {
      const cat = kind === "gear" || kind === "tool" ? (itemOf(r)?.category ?? "") : "";
      byCategory.set(cat, [...(byCategory.get(cat) ?? []), r]);
    }
    return [...byCategory].map(([cat, list]) => ({
      key: `${kind}-${cat}`,
      title: CATEGORY_NAMES[cat] ?? KIND_NAMES[kind],
      rows: list,
    }));
  });

  const right = (
    <>
      <RunningHead>Equipment · inventory</RunningHead>
      {variant && (
        <p className="mb-3 text-sm">
          <strong className="text-dnd-red-dark">Starting purse:</strong> {formatCoins(variant.coins_copper)},{" "}
          {variant.material} Material
        </p>
      )}
      {inventory.length === 0 && <p className="libre italic text-dnd-ink/60">Nothing yet.</p>}
      <div className="columns-1 gap-6 2xl:columns-2">
        {groups.map((g) => (
          <section key={g.key} className="mb-3 break-inside-avoid">
            <SubHead className="mt-0 text-sm">{g.title}</SubHead>
            {groupByBundle(g.rows).map((b, i) =>
              b.bundle ? (
                <div key={`${b.bundle}-${i}`} className="mt-1">
                  <p className="text-xs font-bold">{itemName(rb.items, b.bundle)}</p>
                  <ul className="pl-3">
                    {b.rows.map((r) => (
                      <InventoryLine key={r.id} row={r} item={itemOf(r)} />
                    ))}
                  </ul>
                </div>
              ) : (
                <ul key={i}>
                  {b.rows.map((r) => (
                    <InventoryLine key={r.id} row={r} item={itemOf(r)} />
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
      </div>
      <p className="mt-4 text-xs italic text-dnd-ink/60">
        Struck through: broken. Rules for each weapon are on the facing page.
      </p>
    </>
  );

  return { left, right };
};
