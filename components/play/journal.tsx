"use client";

// The character's journal: a book with a front spread (who they are), the
// equipment, the race, and one spread per class (its skills with what they
// cover and the class level they add, then its perks and core spells).
// Flat parchment and static CSS: no 3D, no page-turn animation.

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { twMerge } from "tailwind-merge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { PerkNotes, SpellDetails } from "@/components/game/perkCard";
import { PerkPrices, PerkType } from "@/components/game/perkMeta";
import RuleText from "@/components/game/ruleText";
import {
  aspectsOf,
  chosenIn,
  coreSpells,
  describeRequirements,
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

/** A perk as the book prints it: name, type line, prices, flavour, the spell's table, the text, tips and examples */
const PerkEntry: React.FC<{ perk: Tables<"perks">; core?: boolean; owner: string; requires?: string }> = ({
  perk,
  core,
  owner,
  requires,
}) => (
  <article className="mb-4 break-inside-avoid border-b border-dnd-gold/40 pb-3 last:border-0">
    <h4 className="libre text-sm font-bold text-dnd-red">{perk.name}</h4>
    <PerkType perk={perk} core={core} requires={requires} owner={owner} className="italic" />
    <PerkPrices perk={perk} className="my-1" />
    {perk.flavour && <p className="mb-1 font-bold italic">{perk.flavour}</p>}
    <SpellDetails perk={perk} />
    {perk.description && <RuleText text={perk.description} />}
    <PerkNotes perk={perk} className="mt-2" />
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
      <span className="flex-1 text-sm font-bold">
        {skill.name}
        {skill.is_unique && <span className="ml-1 font-normal italic text-dnd-ink/50">{unique}</span>}
      </span>
      <span className="libre font-bold text-dnd-red-dark tabular-nums">+{level}</span>
    </div>
    {skill.description && (
      <RuleText className="mt-0.5 pl-6 text-dnd-ink/80" text={skill.description} />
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
              <div className="mb-4 flex gap-4">
                {race.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={race.image_url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-32 w-24 shrink-0 rounded-sm border border-dnd-gold object-cover object-top"
                  />
                )}
                <div>
                  <PageTitle sub={`${t.speed} ${race.speed} m`}>{race.name}</PageTitle>
                  {race.blurb && <p className="font-bold italic">{race.blurb}</p>}
                </div>
              </div>
              {race.description && <RuleText text={race.description} />}
            </>
          ),
          right: (
            <>
              <RunningHead>{t.racialPerk}</RunningHead>
              {racial.length ? (
                racial.map((p) => <PerkEntry key={p.id} perk={p} owner={race.name} />)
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
    // Every aspect of the class, the ones not held yet greyed out
    const classAspects = aspectsOf(rb, c.id).map((a) => ({ aspect: a, held: aspects.some((h) => h.id === a.id) }));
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
              <ul className="grid grid-cols-3 gap-2">
                {classAspects.map(({ aspect, held }) => (
                  <li
                    key={aspect.id}
                    className={twMerge("flex flex-col items-center gap-1 text-center", !held && "opacity-45 grayscale")}
                    title={held ? undefined : describeRequirements(rb, aspect.id, dict.lang)}
                  >
                    {aspect.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={aspect.image_url}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="aspect-square w-full rounded-sm border border-dnd-gold object-cover"
                      />
                    )}
                    <span className="libre text-xs font-bold leading-tight text-dnd-red-dark">{aspect.name}</span>
                    <span className="text-[11px] leading-tight text-dnd-ink/70">
                      {describeRequirements(rb, aspect.id, dict.lang)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      ),
      right: (
        <>
          <RunningHead>{t.perks}</RunningHead>
          {core.map((p) => (
            <PerkEntry key={p.id} perk={p} core owner={c.name} />
          ))}
          {chosen.map((p) => (
            <PerkEntry
              key={p.id}
              perk={p}
              owner={c.name}
              requires={describeRequirements(rb, p.id, dict.lang) || undefined}
            />
          ))}
          {core.length + chosen.length === 0 && <p className="italic text-dnd-ink/60">{t.noPerks}</p>}
        </>
      ),
    };
  });

  return [front, equipment, ...raceSpread, ...classSpreads];
};

/**
 * A gently uneven edge as a clip-path: slow waves with a little grain, never
 * deeper than half a percent, and the spine side left straight. Worked out
 * once from a fixed seed, so nothing is computed while scrolling.
 */
const tornEdge = (seed: number, spine: "left" | "right", depth = 0.45, steps = 60) => {
  let x = seed;
  const rand = () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646;
  // A wave: random heights every 8 steps, eased between, plus a touch of grain
  const edge = () => {
    const knots = Array.from({ length: Math.ceil(steps / 8) + 2 }, rand);
    return Array.from({ length: steps + 1 }, (_, i) => {
      const k = i / 8;
      const f = k - Math.floor(k);
      const ease = f * f * (3 - 2 * f);
      const v = knots[Math.floor(k)] * (1 - ease) + knots[Math.floor(k) + 1] * ease;
      return (v * 0.8 + rand() * 0.2) * depth;
    });
  };
  const at = (n: number) => n.toFixed(2);
  const [top, right, bottom, left] = [edge(), edge(), edge(), edge()];
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) pts.push(`${at((i / steps) * 100)}% ${at(top[i])}%`);
  for (let i = 0; i <= steps; i++)
    pts.push(`${spine === "right" ? "100" : at(100 - right[i] * 0.67)}% ${at((i / steps) * 100)}%`);
  for (let i = steps; i >= 0; i--) pts.push(`${at((i / steps) * 100)}% ${at(100 - bottom[i])}%`);
  for (let i = steps; i >= 0; i--)
    pts.push(`${spine === "left" ? "0" : at(left[i] * 0.67)}% ${at((i / steps) * 100)}%`);
  return `polygon(${pts.join(",")})`;
};

// The left page's spine is on its right, and the other way round
const EDGES = { left: tornEdge(11, "right"), right: tornEdge(29, "left") };

/**
 * One page: 2 : 3 like a real one, a gently uneven edge (straight along the
 * spine), and behind it its half of a stack of deckled pages (pages.webp,
 * drawn at twice the width so each page shows its own side) peeking out.
 * The border lies over it; the text scrolls inside the border.
 */
/**
 * Which ends of a page have more text past them. Read on scroll and when the
 * page or its text changes size; state only changes when an end flips, so
 * scrolling doesn't re-render the page.
 */
const useOverflowEnds = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ top: false, bottom: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const top = el.scrollTop > 2;
      const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 2;
      setEnds((e) => (e.top === top && e.bottom === bottom ? e : { top, bottom }));
    };
    check();
    el.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, []);
  return [ref, ends] as const;
};

const Page: React.FC<{ children: React.ReactNode; side: "left" | "right" }> = ({ children, side }) => {
  const [scroller, ends] = useOverflowEnds();
  return (
    <div className="relative aspect-[2/3]">
      <div
        aria-hidden
        className={twMerge(
          "book-stack absolute -inset-y-[2.2%]",
          side === "left"
            ? "-left-[4.5%] right-0 [background-position:left]"
            : "-right-[3%] left-0 [background-position:right]",
        )}
      />
      <div
        className={twMerge(
          "paper parchment book-page absolute inset-0 text-dnd-ink",
          // The paper bends into the spine: a soft shade along the inner edge
          side === "left"
            ? "xl:shadow-[inset_-26px_0_26px_-20px_rgba(60,45,30,0.55)]"
            : "xl:shadow-[inset_26px_0_26px_-20px_rgba(60,45,30,0.55)]",
        )}
        style={{ clipPath: EDGES[side] }}
      >
        {/* The text fades out towards an end that has more past it */}
        <div
          ref={scroller}
          data-more-above={ends.top || undefined}
          data-more-below={ends.bottom || undefined}
          className="page-scroll absolute inset-x-[6%] inset-y-[5.5%] overflow-y-auto overscroll-contain px-[5%] py-[5%] text-xs leading-snug"
        >
          <div>{children}</div>
        </div>
      </div>
    </div>
  );
};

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
              "book-binding grid h-fit min-w-0 self-start gap-0 rounded-md px-5 py-4 shadow-xl shadow-black/40",
              wide
                ? "w-[min(calc(100cqw-2.5rem),calc((100cqh-32px)*4/3+40px))] grid-cols-2"
                : "w-[min(calc(100cqw-2.5rem),calc((100cqh-32px)*2/3+40px))] grid-cols-1",
            )}
          >
            {wide || at % 2 === 0 ? <Page key={`${spread.id}-left`} side="left">{spread.left}</Page> : null}
            {wide || at % 2 === 1 ? <Page key={`${spread.id}-right`} side="right">{spread.right}</Page> : null}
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
            // Back past the first page closes the book
            onClick={() => (at === 0 ? setOpen(false) : go(at - step))}
            className="h-8 rounded-lg bg-zinc-800 px-3 text-xs text-zinc-100 hover:bg-zinc-700"
          >
            {t.previous}
          </button>
          <span className="tabular-nums">
            {wide ? `${spreadIndex + 1} / ${spreads.length}` : `${at + 1} / ${last + 1}`}
          </span>
          <button
            type="button"
            // On past the last page closes the book
            onClick={() => ((wide ? spreadIndex === spreads.length - 1 : at === last) ? setOpen(false) : go(at + step))}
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
