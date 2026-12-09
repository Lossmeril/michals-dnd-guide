"use client";

// The journal's front and equipment pages. Information first: everything the
// player may need at the table, set like a printed page, no decoration.

import { Fragment } from "react";
import { twMerge } from "tailwind-merge";
import MarkdownText from "@/components/ui/markdownText";
import { isArmourPiece } from "@/lib/rules/armour";
import {
  backgroundVariant,
  freeLanguages,
  characterArmour,
  type Build,
  type Rulebook,
} from "@/lib/rules/character";
import { groupByBundle, itemName } from "@/lib/rules/equipment";
import { damageTypeName } from "@/lib/rules/format";
import { rulesOf, unarmedRule, type ItemRule } from "@/lib/rules/weaponRules";
import type { Tables } from "@/lib/types/database.types";
import type { Dict } from "@/lib/i18n/dictionaries";
import { ItemActions } from "./itemControls";
import Pouch from "./pouch";

type Item = Tables<"items">;
type Row = Tables<"character_items">;

// -----------------------------------------------------------------------------
// Type on the page
// -----------------------------------------------------------------------------

export const RunningHead: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="mb-4 border-b border-dnd-gold/70 pb-1 italic text-dnd-ink/60">
    {children}
  </p>
);

export const PageTitle: React.FC<{ children: React.ReactNode; sub?: React.ReactNode }> = ({ children, sub }) => (
  <div className="mb-4">
    <h2 className="libre caps text-xl font-bold text-dnd-red-dark">{children}</h2>
    {sub && <p className="libre italic text-dnd-ink/70">{sub}</p>}
  </div>
);

export const SubHead: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <h3 className={twMerge("libre caps mb-1 mt-4 font-bold text-dnd-red-dark first:mt-0", className)}>{children}</h3>
);

/** Term and value pairs in two columns */
const Facts: React.FC<{ rows: [string, React.ReactNode][] }> = ({ rows }) => (
  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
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
  <li className="leading-relaxed">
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
  dict: Dict,
) => {
  const t = dict.play.journal;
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
      <RunningHead>{t.journal}</RunningHead>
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
          <PageTitle sub={t.levelN(character.level)}>{character.name}</PageTitle>
          <Facts
            rows={[
              [t.race, race?.name],
              [t.classes, classes.map((c) => `${c.name} ${build.classes[c.id]}`).join(", ")],
              [t.background, background && `${background.name}${variant?.label ? `, ${variant.label}` : ""}`],
              [t.speed, race && `${race.speed} m`],
            ]}
          />
        </div>
      </div>
      <Facts
        rows={[
          [t.languages, languages],
          [t.knows, background?.known_settings],
          [t.wears, character.clothes],
        ]}
      />
      {character.personality && (
        <>
          <SubHead className="mt-5">{t.personality}</SubHead>
          {character.personality
            .split(/\n+/)
            .filter((line) => line.trim())
            .map((line, i) => (
              <p key={i} className="mb-1.5 last:mb-0">
                {line}
              </p>
            ))}
        </>
      )}
      {traits.length > 0 && (
        <>
          <SubHead className="mt-5">{t.traits}</SubHead>
          <ul className="space-y-2">
            {traits.map((t) => (
              <li key={t.id} className="leading-relaxed">
                <strong className="libre text-dnd-red">{t.name}.</strong>{" "}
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
      <RunningHead>{t.backstory}</RunningHead>
      {character.backstory ? (
        <MarkdownText text={character.backstory} className="text-sm leading-relaxed" />
      ) : (
        <p className="italic text-dnd-ink/60">{t.notWritten}</p>
      )}
    </>
  );

  return { left, right };
};

// -----------------------------------------------------------------------------
// Equipment: the rules that are in play, then the whole inventory
// -----------------------------------------------------------------------------

const KIND_ORDER = ["weapon", "shield", "armour", "clothing", "tool", "gear"] as const;
/** One line of the inventory; its controls show on hover or focus (always on touch screens) */
const InventoryLine: React.FC<{ row: Row; item?: Item; t: Dict["play"]["journal"] }> = ({ row, item, t }) => {
  const name = row.name ?? item?.name ?? row.item_id ?? "";
  return (
    <li
      className={twMerge(
        "group flex items-center gap-2 border-b border-dotted border-dnd-ink/25 py-0.5",
        (row.broken || row.quantity === 0) && "text-dnd-ink/40",
      )}
    >
      <span className="w-7 shrink-0 text-right tabular-nums text-dnd-ink/60">{row.quantity !== 1 ? `${row.quantity}×` : ""}</span>
      <span className={twMerge("min-w-0 flex-1", row.broken && "line-through")}>
        {name}
        {row.note && <span className="ml-1 italic text-dnd-ink/70">({row.note})</span>}
      </span>
      {!row.carried && <span className="italic text-dnd-ink/50">{t.leftBehind}</span>}
      {row.broken && <span className="italic">{t.broken}</span>}
      <ItemActions
        row={row}
        name={name}
        tone="paper"
        className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
      />
    </li>
  );
};

export const equipmentPages = (rb: Rulebook, build: Build, inventory: Row[], dict: Dict) => {
  const t = dict.play.journal;
  const lang = dict.lang;
  const itemOf = (row: Row) => rb.items.find((i) => i.id === row.item_id);
  const armour = characterArmour(rb, build, inventory);
  const { rating, bison, arms } = armour;
  const pieces = armour.carried.filter(isArmourPiece);

  const left = (
    <>
      <RunningHead>{t.inEffect}</RunningHead>
      <SubHead>{t.armour}</SubHead>
      <p className="mb-1">
        <strong className="text-dnd-red-dark">{t.rating(rating)}</strong>
        {bison ? t.fromBison : t.fromProtection(armour.protection)}.
        {armour.encumbrance > 0 && (
          <>
            {" "}
            {t.burdenCost(armour.burden, armour.encumbrance)}
          </>
        )}
      </p>
      <ul className="mb-1 list-disc pl-5 leading-relaxed">
        <li>{t.scarFormula(rating)}</li>
        <li>{t.avertFormula(rating)}</li>
      </ul>
      {pieces.length > 0 && (
        <p className="text-dnd-ink/70">
          {t.worn}: {pieces.map((p) => `${p.name} (${p.protection}/${p.burden})`).join(", ")}
          {armour.fullHarness && t.harness}.
        </p>
      )}

      <SubHead className="mt-5">{t.weapons}</SubHead>
      <ul className="space-y-3">
        {arms.map((w) => (
          <li key={w.id}>
            <div className="flex items-baseline gap-2">
              <span className="libre font-bold text-dnd-red">{w.name}</span>
              {w.damage && (
                <span className="ml-auto tabular-nums">
                  {lang === "cs" ? w.damage.replace(/(\d)d(\d)/g, "$1k$2") : w.damage} {t.plusLevel}{w.damage_type ? ` ${damageTypeName(w.damage_type, lang)}` : ""}
                </span>
              )}
            </div>
            <ul className="mt-0.5 space-y-0.5">
              {rulesOf(w, lang).map((r) => (
                <RuleLine key={r.name} rule={r} />
              ))}
            </ul>
          </li>
        ))}
        <li>
          <span className="libre font-bold text-dnd-red">{t.fists}</span>
          <ul className="mt-0.5">
            <RuleLine rule={unarmedRule(lang)} />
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
      title: t.kinds[cat] ?? t.kinds[kind],
      rows: list,
    }));
  });

  const right = (
    <>
      <RunningHead>{t.inventory}</RunningHead>
      <SubHead className="mt-0">{dict.play.pouch}</SubHead>
      <Pouch tone="paper" className="mb-4" />
      {inventory.length === 0 && <p className="italic text-dnd-ink/60">{t.nothing}</p>}
      <div>
        {groups.map((g) => (
          <section key={g.key} className="mb-3 break-inside-avoid">
            <SubHead className="mt-0">{g.title}</SubHead>
            {groupByBundle(g.rows).map((b, i) =>
              b.bundle ? (
                <div key={`${b.bundle}-${i}`} className="mt-1">
                  <p className="font-bold">{itemName(rb.items, b.bundle)}</p>
                  <ul className="pl-3">
                    {b.rows.map((r) => (
                      <InventoryLine key={r.id} row={r} item={itemOf(r)} t={t} />
                    ))}
                  </ul>
                </div>
              ) : (
                <ul key={i}>
                  {b.rows.map((r) => (
                    <InventoryLine key={r.id} row={r} item={itemOf(r)} t={t} />
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
      </div>
      <p className="mt-4 italic text-dnd-ink/60">
        {t.footnote}
      </p>
    </>
  );

  return { left, right };
};
