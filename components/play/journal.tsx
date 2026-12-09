"use client";

// The character's journal: a book with a front spread (who they are), the
// equipment, the race, and one spread per class (its skills with what they
// cover and the class level they add, then its perks and core spells).
// Flat parchment and static CSS: no 3D, no page-turn animation.

import { useState } from "react";
import { twMerge } from "tailwind-merge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { PerkCost } from "@/components/game/perkCard";
import RuleText from "@/components/game/ruleText";
import {
  chosenIn,
  coreSpells,
  findPerk,
  heldAspects,
  type Build,
  type Rulebook,
} from "@/lib/rules/character";
import type { Tables } from "@/lib/types/database.types";
import { useDict } from "@/lib/i18n/client";
import type { Dict } from "@/lib/i18n/dictionaries";
import type { Pool } from "@/lib/rules/play";
import { equipmentPages, frontPages, PageTitle, RunningHead, SubHead } from "./journalPages";

type Spread = {
  id: string;
  tab: string;
  colour?: string | null;
  left: React.ReactNode;
  right: React.ReactNode;
};

const PerkEntry: React.FC<{ perk: Tables<"perks">; tag?: string }> = ({ perk, tag }) => (
  <article className="mb-4 break-inside-avoid border-b border-dnd-gold/40 pb-3 last:border-0">
    <div className="flex flex-wrap items-baseline gap-x-2">
      <h4 className="libre font-bold text-dnd-red">{perk.name}</h4>
      {tag && <span className="italic text-dnd-ink/50">{tag}</span>}
      <span className="ml-auto">
        <PerkCost perk={perk} />
      </span>
    </div>
    {perk.flavour && <p className="mb-1 font-bold italic">{perk.flavour}</p>}
    {perk.description && <RuleText className="leading-relaxed" text={perk.description} />}
  </article>
);

/** A skill: its resource, name and bonus on one line, and what it covers below */
const SkillRow: React.FC<{ skill: Tables<"skills">; level: number; unique: string }> = ({ skill, level, unique }) => (
  <li className="border-b border-dotted border-dnd-ink/30 py-1.5">
    <div className="flex items-baseline gap-2">
      <span className={RESOURCE_STYLES[skill.resource as Pool]?.text}>
        {RESOURCE_STYLES[skill.resource as Pool]?.icon}
      </span>
      <span className="flex-1 font-bold">
        {skill.name}
        {skill.is_unique && <span className="ml-1 font-normal italic text-dnd-ink/50">{unique}</span>}
      </span>
      <span className="libre font-bold text-dnd-red-dark tabular-nums">+{level}</span>
    </div>
    {skill.description && (
      <RuleText className="mt-0.5 pl-6 leading-relaxed text-dnd-ink/80" text={skill.description} />
    )}
  </li>
);

/** The spreads for a character, in reading order */
const spreadsOf = (
  rb: Rulebook,
  build: Build,
  character: Tables<"characters">,
  inventory: Tables<"character_items">[],
  dict: Dict,
): Spread[] => {
  const t = dict.play.journal;
  const classes = rb.classes.filter((c) => build.classes[c.id]);
  const aspects = heldAspects(rb, build);
  const race = rb.races.find((r) => r.id === build.raceId);
  const racial = build.perks
    .filter((p) => p.classId === null)
    .map((p) => findPerk(rb, p.perkId))
    .filter((p) => p !== undefined);

  const front: Spread = { id: "front", tab: t.front, ...frontPages(rb, build, character, dict) };
  const equipment: Spread = { id: "equipment", tab: t.equipment, ...equipmentPages(rb, build, inventory, dict) };

  const raceSpread: Spread[] = race
    ? [
        {
          id: `race-${race.id}`,
          tab: race.name,
          left: (
            <>
              <RunningHead>{t.race}</RunningHead>
              <PageTitle sub={`${t.speed} ${race.speed} m`}>{race.name}</PageTitle>
              {race.description && <RuleText className="leading-relaxed" text={race.description} />}
            </>
          ),
          right: (
            <>
              <RunningHead>{t.racialPerk}</RunningHead>
              {racial.length ? racial.map((p) => <PerkEntry key={p.id} perk={p} />) : (
                <p className="italic text-dnd-ink/60">{t.nonePicked}</p>
              )}
            </>
          ),
        },
      ]
    : [];

  const classSpreads = classes.map((c): Spread => {
    const level = build.classes[c.id];
    const skills = rb.skills.filter((s) => s.class_id === c.id).sort((a, b) => a.sort - b.sort);
    const core = coreSpells(rb, c.id);
    const chosen = chosenIn(build, c.id)
      .map((p) => findPerk(rb, p.perkId))
      .filter((p) => p !== undefined);
    const classAspects = aspects.filter((a) => rb.classPerks.some((cp) => cp.class_id === c.id && cp.perk_id === a.id));
    return {
      id: c.id,
      tab: c.name,
      colour: c.color,
      left: (
        <>
          <RunningHead>
            {t.classLevel(c.name, level)}
          </RunningHead>
          <div className="mb-4 flex gap-4">
            {c.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={c.image_url}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-32 w-24 shrink-0 rounded-sm border border-dnd-gold object-cover object-top"
              />
            )}
            <div>
              <PageTitle sub={t.levelOf5(level)}>{c.name}</PageTitle>
              <p className="text-dnd-ink/70">
                {t.rollsAdd} <strong className="text-dnd-red-dark">+{level}</strong>.
              </p>
            </div>
          </div>
          <SubHead>{t.skills}</SubHead>
          <ul className="mb-4">
            {skills.map((s) => (
              <SkillRow key={s.id} skill={s} level={level} unique={t.unique} />
            ))}
          </ul>
          {classAspects.length > 0 && (
            <>
              <SubHead>{t.aspects}</SubHead>
              <p>{classAspects.map((a) => a.name).join(", ")}</p>
            </>
          )}
        </>
      ),
      right: (
        <>
          <RunningHead>{t.perks}</RunningHead>
          {core.map((p) => (
            <PerkEntry key={p.id} perk={p} tag={p.kind === "spell" ? t.coreSpell : t.corePerk} />
          ))}
          {chosen.map((p) => (
            <PerkEntry key={p.id} perk={p} tag={p.kind === "spell" ? t.spell : undefined} />
          ))}
          {core.length + chosen.length === 0 && <p className="italic text-dnd-ink/60">{t.noPerks}</p>}
        </>
      ),
    };
  });

  return [front, equipment, ...raceSpread, ...classSpreads];
};

/** One page: 2 : 3 like a real one, the border over it, the text scrolling inside the border */
const Page: React.FC<{ children: React.ReactNode; side: "left" | "right" }> = ({ children, side }) => (
  <div
    className={twMerge(
      "paper parchment book-page text-dnd-ink",
      side === "left"
        ? "xl:shadow-[inset_-18px_0_24px_-18px_rgba(74,65,56,0.45)]"
        : "xl:shadow-[inset_18px_0_24px_-18px_rgba(74,65,56,0.45)]",
    )}
  >
    <div className="absolute inset-0 overflow-y-auto overscroll-contain px-[11%] py-[10%] text-sm leading-relaxed">
      {children}
    </div>
  </div>
);

const Journal: React.FC<{
  rb: Rulebook;
  build: Build;
  character: Tables<"characters">;
  inventory: Tables<"character_items">[];
}> = ({ rb, build, character, inventory }) => {
  const dict = useDict();
  const t = dict.play.journal;
  const spreads = spreadsOf(rb, build, character, inventory, dict);
  const [index, setIndex] = useState(0);
  const at = Math.min(index, spreads.length - 1);
  const spread = spreads[at];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <div className="flex min-h-0 justify-center">
        {/* The book: pages stacked on smaller screens, a spread on wide ones. Pages
            keep 2 : 3, so the spread is as wide as the screen's height allows. */}
        <div className="grid w-full min-w-0 max-w-xl grid-cols-1 gap-px rounded-md border-4 border-[#3b2a22] bg-[#3b2a22] shadow-xl shadow-black/40 xl:max-w-[calc((100vh-6rem)*4/3)] xl:grid-cols-2">
          <Page side="left">{spread.left}</Page>
          <Page side="right">{spread.right}</Page>
        </div>
        {/* Ribbons on the edge, one per spread */}
        <nav aria-label={t.pages} className="flex flex-col gap-1 pt-6">
          {spreads.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-current={i === at ? "page" : undefined}
              className={twMerge(
                "h-auto rounded-l-none rounded-r-md px-1.5 py-2 text-[11px] font-medium font-sans text-white [writing-mode:vertical-rl]",
                "transition-[padding] duration-100",
                i === at ? "pl-3 bg-dnd-red" : "bg-zinc-700 hover:bg-zinc-600",
              )}
              style={i === at || !s.colour ? undefined : { backgroundColor: s.colour }}
            >
              {s.tab}
            </button>
          ))}
        </nav>
      </div>
      <div className="flex items-center justify-center gap-3 text-sm text-zinc-300">
        <button
          type="button"
          onClick={() => setIndex(Math.max(0, at - 1))}
          disabled={at === 0}
          className="h-8 rounded-lg bg-zinc-800 px-3 text-xs text-zinc-100 hover:bg-zinc-700"
        >
          {t.previous}
        </button>
        <span className="tabular-nums">
          {at + 1} / {spreads.length}
        </span>
        <button
          type="button"
          onClick={() => setIndex(Math.min(spreads.length - 1, at + 1))}
          disabled={at === spreads.length - 1}
          className="h-8 rounded-lg bg-zinc-800 px-3 text-xs text-zinc-100 hover:bg-zinc-700"
        >
          {t.next}
        </button>
      </div>
    </div>
  );
};

export default Journal;
