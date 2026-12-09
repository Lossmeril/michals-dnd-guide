"use client";

// The character's journal: a book with a front spread (who they are), the
// equipment, the race, and one spread per class (its skills with what they
// cover and the class level they add, then its perks and core spells).
// Flat parchment and static CSS: no 3D, no page-turn animation.

import { useState, useSyncExternalStore } from "react";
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
import { usePlay } from "./playStore";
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

/** A spread on wide screens (two pages side by side), one page at a time below */
const WIDE = "(min-width: 1280px)";
const useWide = () =>
  useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );

/**
 * The book fills the height it's given and never scrolls as a whole: its
 * pages keep 2 : 3, so it's as wide as that height allows (or narrower, if
 * the width runs out first). Only a page's own text scrolls.
 */
const Journal: React.FC<{
  rb: Rulebook;
  build: Build;
  character: Tables<"characters">;
}> = ({ rb, build, character }) => {
  const dict = useDict();
  const t = dict.play.journal;
  const { items } = usePlay();
  const wide = useWide();
  const spreads = spreadsOf(rb, build, character, items, dict);
  // Counted in pages: a spread is two
  const [page, setPage] = useState(0);
  const last = spreads.length * 2 - 1;
  const at = Math.min(page, last);
  const spreadIndex = Math.floor(at / 2);
  const spread = spreads[spreadIndex];
  const step = wide ? 2 : 1;
  const go = (p: number) => setPage(Math.max(0, Math.min(last, wide ? p - (p % 2) : p)));

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-2">
      <div className="flex min-h-0 flex-1 justify-center [container-type:size]">
        <div
          className={twMerge(
            "grid h-fit min-w-0 gap-px self-start rounded-md border-4 border-[#3b2a22] bg-[#3b2a22] shadow-xl shadow-black/40",
            wide
              ? "w-[min(calc(100cqw-2.5rem),calc((100cqh-8px)*4/3))] grid-cols-2"
              : "w-[min(calc(100cqw-2.5rem),calc((100cqh-8px)*2/3))] grid-cols-1",
          )}
        >
          {wide || at % 2 === 0 ? <Page side="left">{spread.left}</Page> : null}
          {wide || at % 2 === 1 ? <Page side="right">{spread.right}</Page> : null}
        </div>
        {/* Ribbons on the edge, one per spread */}
        <nav aria-label={t.pages} className="flex flex-col gap-1 pt-6">
          {spreads.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => go(i * 2)}
              aria-current={i === spreadIndex ? "page" : undefined}
              className={twMerge(
                "h-auto rounded-l-none rounded-r-md px-1.5 py-2 text-[11px] font-medium font-sans text-white [writing-mode:vertical-rl]",
                "transition-[padding] duration-100",
                i === spreadIndex ? "pl-3 bg-dnd-red" : "bg-zinc-700 hover:bg-zinc-600",
              )}
              style={i === spreadIndex || !s.colour ? undefined : { backgroundColor: s.colour }}
            >
              {s.tab}
            </button>
          ))}
        </nav>
      </div>
      <div className="flex shrink-0 items-center justify-center gap-3 text-sm text-zinc-300">
        <button
          type="button"
          onClick={() => go(at - step)}
          disabled={at === 0}
          className="h-8 rounded-lg bg-zinc-800 px-3 text-xs text-zinc-100 hover:bg-zinc-700"
        >
          {t.previous}
        </button>
        <span className="tabular-nums">
          {wide ? `${spreadIndex + 1} / ${spreads.length}` : `${at + 1} / ${last + 1}`}
        </span>
        <button
          type="button"
          onClick={() => go(at + step)}
          disabled={wide ? spreadIndex === spreads.length - 1 : at === last}
          className="h-8 rounded-lg bg-zinc-800 px-3 text-xs text-zinc-100 hover:bg-zinc-700"
        >
          {t.next}
        </button>
      </div>
    </div>
  );
};

export default Journal;
