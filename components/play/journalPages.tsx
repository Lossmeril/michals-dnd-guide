"use client";

// The journal's character and equipment pages. Information first: everything
// the player may need at the table, set like a printed page, no decoration.

import { Fragment, useEffect, useRef, useState } from "react";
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
import { LuCheck, LuPencil } from "react-icons/lu";
import RichTextEditor from "@/components/ui/richTextEditor";
import { useDict } from "@/lib/i18n/client";
import { usePlay } from "./playStore";
import { AddItemButton } from "./addItemDialog";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { resourceName } from "@/lib/rules/format";
import { POOLS, poolView, type Pool } from "@/lib/rules/play";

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
    {sub && <p className="libre text-sm italic text-dnd-ink/70">{sub}</p>}
  </div>
);

export const SubHead: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <h3 className={twMerge("libre caps mb-1 mt-4 text-sm font-bold text-dnd-red-dark first:mt-0", className)}>{children}</h3>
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
  <li>
    <strong className="text-dnd-ink">{rule.name}.</strong> {rule.text}
  </li>
);

// -----------------------------------------------------------------------------
// A section's pages
// -----------------------------------------------------------------------------

/** One page of the journal: its title (for the contents) and what's on it */
export type JournalPage = {
  id: string;
  title: string;
  /** Pages of one group (a class) show under its name in the contents */
  group?: string;
  body: React.ReactNode;
  /** The body fills the page instead of scrolling (the portrait) */
  fill?: boolean;
  /** False: left out of the contents (the portrait) */
  listed?: boolean;
};

/** A small icon button on a page: edit, save, delete */
export const PageIcon: React.FC<{
  label: string;
  onClick: () => void;
  danger?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ label, onClick, danger, className, children }) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    className={twMerge(
      "inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-transparent p-0 text-sm text-dnd-ink/60 hover:bg-dnd-ink/10 hover:text-dnd-red-dark",
      danger && "hover:text-dnd-red",
      className,
    )}
  >
    {children}
  </button>
);

/**
 * The personality or the backstory, written straight in the book by the
 * character's owner: the pencil opens it, the tick saves it (it also saves a
 * moment after typing stops). Everyone else reads it, live.
 */
const StoryField: React.FC<{ field: "personality" | "backstory"; title: string; heading: "sub" | "running" }> = ({
  field,
  title,
  heading,
}) => {
  const t = useDict().play.journal;
  const play = usePlay();
  const text = play[field];
  const [editing, setEditing] = useState(false);
  const mine = play.seat.isMine;
  const head =
    heading === "sub" ? (
      <SubHead className="my-0">{title}</SubHead>
    ) : (
      <RunningHead>{title}</RunningHead>
    );
  return (
    <>
      <div className={twMerge("flex items-center gap-1", heading === "sub" && "mt-5 mb-1")}>
        <div className="min-w-0 flex-1">{head}</div>
        {mine &&
          (editing ? (
            <PageIcon
              label={t.saveStory}
              onClick={() => {
                play.saveStory();
                setEditing(false);
              }}
              className="text-dnd-red-dark"
            >
              <LuCheck aria-hidden />
            </PageIcon>
          ) : (
            <PageIcon label={t.editStory(title)} onClick={() => setEditing(true)}>
              <LuPencil aria-hidden />
            </PageIcon>
          ))}
      </div>
      {editing ? (
        field === "backstory" ? (
          <RichTextEditor
            bare
            initial={text}
            onChange={(backstory) => play.editStory({ backstory })}
            placeholder={t.backstoryPlaceholder}
            className="text-xs leading-snug"
          />
        ) : (
          <textarea
            value={text}
            onChange={(e) => play.editStory({ personality: e.target.value })}
            placeholder={t.personalityPlaceholder}
            aria-label={title}
            rows={Math.max(3, text.split("\n").length + 1)}
            className="w-full resize-y rounded-md border border-dnd-gold/60 bg-dnd-field/40 p-2 text-sm text-dnd-ink outline-none placeholder:text-dnd-ink/40 focus:border-dnd-red/60"
          />
        )
      ) : !text.trim() ? (
        <p className="italic text-dnd-ink/60">{t.notWritten}</p>
      ) : field === "backstory" ? (
        <MarkdownText text={text} className="text-xs leading-snug" />
      ) : (
        text
          .split(/\n+/)
          .filter((line) => line.trim())
          .map((line, i) => (
            <p key={i} className="mb-1.5 last:mb-0">
              {line}
            </p>
          ))
      )}
    </>
  );
};

// -----------------------------------------------------------------------------
// Character: the portrait, who they are, and their story
// -----------------------------------------------------------------------------

/** How much of the strip's width the name may take before it's squeezed */
const WIDTH_FILL = 0.92;

/**
 * The name on the tarot card, in capitals at one size and on one baseline
 * for every name (the CSS sets both: room above for accents, the letters
 * sitting low; J and Q may hang below). A name too long for the strip is
 * squeezed sideways rather than shrunk, measured when the strip changes size
 * or the font loads.
 */
const TarotName: React.FC<{ name: string }> = ({ name }) => {
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const [squeeze, setSqueeze] = useState(1);
  useEffect(() => {
    const fit = () => {
      if (!box.current || !text.current) return;
      const room = box.current.clientWidth * WIDTH_FILL;
      const natural = text.current.offsetWidth;
      const next = natural > room ? room / natural : 1;
      setSqueeze((s) => (Math.abs(s - next) < 0.005 ? s : next));
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (box.current) ro.observe(box.current);
    document.fonts.load('16px "Tarotheque"').then(fit);
    return () => ro.disconnect();
  }, [name]);
  return (
    <div ref={box} className="tarot-name">
      <span ref={text} style={squeeze < 1 ? { transform: `scaleX(${squeeze})` } : undefined}>
        {name}
      </span>
    </div>
  );
};

/** 1–5 (class levels) in Roman numerals; anything else as it is */
export const roman = (n: number) => ["", "I", "II", "III", "IV", "V"][n] ?? String(n);

/** A class's name on its tarot card: the level in Roman numerals after a middle dot (Juggler · V); the name alone without a level */
export const classCardName = (name: string, level: number) => (level ? `${name} · ${roman(level)}` : name);

/**
 * A tarot card: the picture above a black line and the name below it in
 * Tarotheque, at 3 : 5 in the hand-drawn frame. The width comes from
 * `className`; `small` thins the frame and the line. The initials of `name`
 * stand in for a missing picture.
 */
export const TarotCard: React.FC<{
  image?: string | null;
  name: string;
  small?: boolean;
  /** Grey and faint (a locked class); the picture still multiplies */
  faded?: boolean;
  /** The whole picture, not cropped to the card (a companion's cut-out) */
  contain?: boolean;
  className?: string;
}> = ({ image, name, small, faded, contain, className }) => (
  <figure className={twMerge("tarot-card", small && "tarot-card-small", faded && "tarot-faded", className)}>
    <div className="min-h-0 flex-1 overflow-hidden">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image}
          alt=""
          loading="lazy"
          decoding="async"
          className={twMerge("h-full w-full object-cover object-top", contain && "object-contain object-center p-[4%]")}
        />
      ) : (
        <div className="libre flex h-full w-full items-center justify-center text-[30cqw] font-bold text-dnd-ink/40">
          {name
            .split(/\s+/)
            .map((w) => w[0])
            .slice(0, 2)
            .join("")}
        </div>
      )}
    </div>
    <figcaption className="tarot-line">
      <TarotName name={name} />
    </figcaption>
  </figure>
);

/** The character as a tarot card, as big as the page allows (with a margin) */
const Portrait: React.FC<{ character: Tables<"characters"> }> = ({ character }) => (
  <div className="flex h-full items-center justify-center [container-type:size]">
    <TarotCard image={character.image_url} name={character.name} className="tarot-portrait" />
  </div>
);

/** The pools as they stand in play, set as on the printed sheet: fresh boxes
 *  empty, exhausted ones struck (/), scarred ones crossed (X); then the Scars
 *  and the Danger Level. Live with the panel and the DM's changes. */
const JournalPools: React.FC<{ build: Build }> = ({ build }) => {
  const dict = useDict();
  const t = dict.play;
  const { state } = usePlay();
  const sizes: Record<Pool, number> = { body: build.body, soul: build.soul, charisma: build.charisma };
  return (
    <div className="mt-4">
      <SubHead className="mt-0">{t.tabs.pools}</SubHead>
      <ul className="flex flex-col gap-1.5">
        {POOLS.map((pool) => {
          const v = poolView(state, pool, sizes[pool]);
          return (
            <li key={pool} className="flex items-center gap-2">
              <span className={twMerge("flex w-20 shrink-0 items-center gap-1 font-bold", RESOURCE_STYLES[pool].text)}>
                <span aria-hidden>{RESOURCE_STYLES[pool].icon}</span>
                {resourceName(pool, dict.lang)}
              </span>
              <strong className="w-10 shrink-0 text-right tabular-nums" title={t.pointsLeft(v.fresh, v.size)}>
                {v.fresh} / {v.size}
              </strong>
              <span className="inline-flex flex-wrap gap-[3px]" aria-hidden>
                {Array.from({ length: v.size }, (_, i) => {
                  const mark = i >= v.size - v.scarred ? "scar" : i >= v.fresh ? "spent" : null;
                  return (
                    <span
                      key={i}
                      className={twMerge(
                        "relative inline-block h-3.5 w-3.5 overflow-hidden border border-dnd-ink/60 bg-white/50",
                        RESOURCE_STYLES[pool].border,
                        mark && "bg-dnd-ink/10",
                      )}
                    >
                      {mark && <span className="absolute left-1/2 top-[-3px] h-5 w-px rotate-45 bg-dnd-ink" />}
                      {mark === "scar" && <span className="absolute left-1/2 top-[-3px] h-5 w-px -rotate-45 bg-dnd-ink" />}
                    </span>
                  );
                })}
              </span>
              {v.dying && <span className="text-xs font-bold italic text-dnd-red">{t.dyingNames[pool]}</span>}
            </li>
          );
        })}
      </ul>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="font-bold text-dnd-red-dark">{t.dangerLevel}</dt>
        <dd className="tabular-nums">{state.dangerLevel}</dd>
        {state.scars.length > 0 && (
          <>
            <dt className="font-bold text-dnd-red-dark">{t.scars}</dt>
            <dd>
              {state.scars
                .map((s) => `${resourceName(s.pool, dict.lang)} ${s.level}${s.note ? ` (${s.note})` : ""}`)
                .join(", ")}
            </dd>
          </>
        )}
      </dl>
    </div>
  );
};

export const characterPages = (
  rb: Rulebook,
  build: Build,
  character: Tables<"characters">,
  dict: Dict,
): JournalPage[] => {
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

  const details = (
    <>
      <RunningHead>{t.character}</RunningHead>
      {character.emblem_url && (
        // eslint-disable-next-line @next/next/no-img-element -- the character's coat of arms, multiplied with the parchment
        <img src={character.emblem_url} alt="" className="float-right ml-3 h-16 w-16 object-contain" />
      )}
      <PageTitle sub={t.levelN(character.level)}>{character.name}</PageTitle>
      <Facts
        rows={[
          [t.race, race?.name],
          [t.classes, classes.map((c) => `${c.name} ${build.classes[c.id]}`).join(", ")],
          [t.background, background && `${background.name}${variant?.label ? `, ${variant.label}` : ""}`],
          [t.speed, race && `${race.speed} m`],
        ]}
      />
      <JournalPools build={build} />
      <div className="mt-4">
        <Facts
          rows={[
            [t.languages, languages],
            [t.knows, background?.known_settings],
            [t.wears, character.clothes],
          ]}
        />
      </div>
      <StoryField field="personality" title={t.personality} heading="sub" />
    </>
  );

  // Traits on a page of their own, each set like a perk: picture, name, flavour, then what it gives and what it costs
  const traitsPage = (
    <>
      <RunningHead>{t.character}</RunningHead>
      <PageTitle>{t.traits}</PageTitle>
      <div className="flex flex-col gap-4">
        {traits.map((trait) => (
          <article key={trait.id} className="flex gap-3 border-b border-dotted border-dnd-ink/30 pb-3 last:border-b-0">
            {trait.image_url && (
              // eslint-disable-next-line @next/next/no-img-element -- a small picture from storage, multiplied with the parchment
              <img src={trait.image_url} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-md border border-dnd-gold object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <h4 className="libre text-sm font-bold text-dnd-red">{trait.name}</h4>
              {trait.flavour && <p className="mb-1 font-bold italic">{trait.flavour}</p>}
              {trait.description && <p className="mb-1.5 text-dnd-ink/80">{trait.description}</p>}
              <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
                <dt className="libre font-bold text-dnd-ink">+</dt>
                <dd>
                  <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-dnd-ink/60">{dict.customTrait.upside}</span>
                  {trait.upside}
                </dd>
                <dt className="libre font-bold text-dnd-red-dark">−</dt>
                <dd>
                  <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-dnd-ink/60">{dict.customTrait.downside}</span>
                  {trait.downside}
                </dd>
              </dl>
            </div>
          </article>
        ))}
      </div>
    </>
  );

  const backstory = (
    <>
      <StoryField field="backstory" title={t.backstory} heading="running" />
    </>
  );

  return [
    { id: "portrait", title: t.portrait, body: <Portrait character={character} />, fill: true, listed: false },
    { id: "details", title: t.details, body: details },
    ...(traits.length > 0 ? [{ id: "traits", title: t.traits, body: traitsPage }] : []),
    { id: "backstory", title: t.backstory, body: backstory },
  ];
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

export const equipmentPages = (rb: Rulebook, build: Build, inventory: Row[], dict: Dict): JournalPage[] => {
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
      <ul className="mb-1 list-disc pl-5">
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
              {inventory
                .filter((r) => r.item_id === w.id && r.carried && !r.broken && r.note)
                .map((r) => (
                  <span key={r.id} className="italic text-dnd-ink/70">
                    ({r.note})
                  </span>
                ))}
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
      // A bundle's pieces stay together, under the bundle's own category
      const source = r.bundle_id ? (rb.items.find((i) => i.id === r.bundle_id) ?? itemOf(r)) : itemOf(r);
      const cat = kind === "gear" || kind === "tool" ? (source?.category ?? "") : "";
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
            {/* One list per group, so every line is spaced the same; a bundle's name is a line of its own */}
            <ul>
              {groupByBundle(g.rows).map((b, i) =>
                b.bundle ? (
                  <li key={`${b.bundle}-${i}`}>
                    <p className="flex min-h-[29px] items-center border-b border-dotted border-dnd-ink/25 py-0.5 pl-9 font-bold">{itemName(rb.items, b.bundle)}</p>
                    <ul className="pl-3">
                      {b.rows.map((r) => (
                        <InventoryLine key={r.id} row={r} item={itemOf(r)} t={t} />
                      ))}
                    </ul>
                  </li>
                ) : (
                  b.rows.map((r) => <InventoryLine key={r.id} row={r} item={itemOf(r)} t={t} />)
                ),
              )}
            </ul>
          </section>
        ))}
      </div>
      <AddItemButton rb={rb} tone="paper" className="mt-1" />
      <p className="mt-4 italic text-dnd-ink/60">
        {t.footnote}
      </p>
    </>
  );

  return [
    { id: "in-effect", title: t.inEffect, body: left },
    { id: "inventory", title: t.inventory, body: right },
  ];
};
