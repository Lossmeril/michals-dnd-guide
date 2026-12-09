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
import { chosenIn, coreSpells, findPerk, heldAspects, type Build, type Rulebook } from "@/lib/rules/character";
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
const SkillRow: React.FC<{
  skill: Tables<"skills">;
  level: number;
  unique: string;
}> = ({ skill, level, unique }) => (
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
    {skill.description && <RuleText className="mt-0.5 pl-6 leading-relaxed text-dnd-ink/80" text={skill.description} />}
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

  const front: Spread = {
    id: "front",
    tab: t.front,
    ...frontPages(rb, build, character, dict),
  };
  const equipment: Spread = {
    id: "equipment",
    tab: t.equipment,
    ...equipmentPages(rb, build, inventory, dict),
  };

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
              {racial.length ? (
                racial.map((p) => <PerkEntry key={p.id} perk={p} />)
              ) : (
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
          <RunningHead>{t.classLevel(c.name, level)}</RunningHead>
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

/**
 * A torn edge as a clip-path: small, uneven bites along all four sides. Worked
 * out once from a fixed seed, so every render draws the same page and nothing
 * is computed while scrolling.
 */
const tornEdge = (seed: number, depth = 0.9, steps = 36) => {
  let x = seed;
  const rand = () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646;
  const bite = () => (rand() * depth).toFixed(2);
  const pts: string[] = [];
  for (let i = 0; i < steps; i++) pts.push(`${((i / steps) * 100).toFixed(2)}% ${bite()}%`);
  for (let i = 0; i < steps; i++) pts.push(`${(100 - Number(bite()) * 0.67).toFixed(2)}% ${((i / steps) * 100).toFixed(2)}%`);
  for (let i = steps; i > 0; i--) pts.push(`${((i / steps) * 100).toFixed(2)}% ${(100 - Number(bite())).toFixed(2)}%`);
  for (let i = steps; i > 0; i--) pts.push(`${(Number(bite()) * 0.67).toFixed(2)}% ${((i / steps) * 100).toFixed(2)}%`);
  return `polygon(${pts.join(",")})`;
};

const EDGES = {
  left: tornEdge(11),
  right: tornEdge(29),
  under: [tornEdge(47, 1.4), tornEdge(83, 1.4)],
};

/** Loose sheets behind a page, a little askew, so their torn edges peek out */
const UNDER = [
  { className: "-inset-[3px] rotate-[0.8deg] brightness-[0.82]", clip: EDGES.under[0] },
  { className: "-inset-[2px] -rotate-[0.6deg] brightness-[0.9]", clip: EDGES.under[1] },
];

/** One page: 2 : 3 like a real one, torn edges, the border over it, the text scrolling inside the border */
const Page: React.FC<{ children: React.ReactNode; side: "left" | "right" }> = ({ children, side }) => (
  <div className="relative aspect-[2/3]">
    {UNDER.map((u, i) => (
      <div key={i} aria-hidden className={twMerge("parchment absolute", u.className)} style={{ clipPath: u.clip }} />
    ))}
    <div
      className={twMerge(
        "paper parchment book-page absolute inset-0 text-dnd-ink",
        side === "left"
          ? "xl:shadow-[inset_-18px_0_24px_-18px_rgba(74,65,56,0.45)]"
          : "xl:shadow-[inset_18px_0_24px_-18px_rgba(74,65,56,0.45)]",
      )}
      style={{ clipPath: EDGES[side] }}
    >
      <div className="absolute inset-0 overflow-y-auto overscroll-contain px-[11%] py-[10%] text-sm leading-relaxed">
        {children}
      </div>
    </div>
  </div>
);

/** The closed book: the character's name in gold on leather. A click opens it. */
const Cover: React.FC<{
  character: Tables<"characters">;
  subtitle: string;
  label: string;
  onOpen: () => void;
}> = ({ character, subtitle, label, onOpen }) => (
  <button
    type="button"
    onClick={onOpen}
    aria-label={label}
    title={label}
    className="book-cover relative aspect-[2/3] h-auto w-[min(calc(100cqw-2.5rem),calc(100cqh*2/3))] self-start rounded-l-md rounded-r-xl p-0 font-normal [container-type:inline-size] hover:brightness-110"
  >
    {/* Tooled frame and the lettering, sitting right of the spine */}
    <span className="absolute inset-y-[6%] left-[14%] right-[7%] rounded-sm border-2 border-double border-[#b28c47]/60" />
    <span className="absolute inset-y-[6%] left-[8%] w-px bg-black/40" />
    <span className="absolute inset-y-[6%] left-[14%] right-[7%] flex flex-col items-center justify-center gap-[4cqw] px-[6cqw] text-center">
      <span className="libre caps gold-leaf text-[11cqw] font-bold leading-tight [text-wrap:balance]">
        {character.name}
      </span>
      <svg viewBox="0 0 136 9" className="w-[38%]" aria-hidden>
        <g fill="#b28c47">
          <rect x="0" y="4" width="56" height="1.1" />
          <path d="M68 0.6 72.6 4.5 68 8.4 63.4 4.5Z" />
          <rect x="80" y="4" width="56" height="1.1" />
        </g>
      </svg>
      <span className="libre gold-leaf text-[4.6cqw] italic leading-snug">{subtitle}</span>
    </span>
  </button>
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
  // The book starts closed, as a book on the table would
  const [open, setOpen] = useState(false);
  const race = rb.races.find((r) => r.id === build.raceId);
  const subtitle = [t.levelN(character.level), race?.name].filter(Boolean).join(" · ");
  const last = spreads.length * 2 - 1;
  const at = Math.min(page, last);
  const spreadIndex = Math.floor(at / 2);
  const spread = spreads[spreadIndex];
  const step = wide ? 2 : 1;
  const go = (p: number) => setPage(Math.max(0, Math.min(last, wide ? p - (p % 2) : p)));

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-2">
      <div className="flex min-h-0 flex-1 justify-center [container-type:size]">
        {!open ? (
          <Cover character={character} subtitle={subtitle} label={t.openBook} onOpen={() => setOpen(true)} />
        ) : (
          <div
            className={twMerge(
              "book-binding grid h-fit min-w-0 self-start gap-1.5 rounded-md p-2.5 shadow-xl shadow-black/40",
              wide
                ? "w-[min(calc(100cqw-2.5rem),calc((100cqh-20px)*4/3+26px))] grid-cols-2"
                : "w-[min(calc(100cqw-2.5rem),calc((100cqh-20px)*2/3+20px))] grid-cols-1",
            )}
          >
            {wide || at % 2 === 0 ? <Page side="left">{spread.left}</Page> : null}
            {wide || at % 2 === 1 ? <Page side="right">{spread.right}</Page> : null}
          </div>
        )}
        {/* Ribbons on the edge, one per spread */}
        {open && (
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
        )}
      </div>
      {open ? (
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
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="h-8 rounded-lg bg-zinc-800 px-3 text-xs text-zinc-100 hover:bg-zinc-700"
          >
            {t.closeBook}
          </button>
        </div>
      ) : (
        <div className="flex shrink-0 justify-center">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="h-8 rounded-lg bg-zinc-800 px-3 text-xs text-zinc-100 hover:bg-zinc-700"
          >
            {t.openBook}
          </button>
        </div>
      )}
    </div>
  );
};

export default Journal;
