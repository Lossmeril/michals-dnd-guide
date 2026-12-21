"use client";

// The character's journal: a book of sections, one tab each. The Index opens
// on the contents of the whole book; every other section opens on its own
// contents page: the character (portrait, details, race, story), the
// equipment, and the classes (each its skills and aspects, then its perks and core
// spells). A section opens on a blank left page with its contents on the
// right, so its first page always begins on the left. Flat parchment; a
// turned page only slides in and fades (no 3D). The chevrons beside the book
// and a sideways swipe turn pages. In drawing mode (the owner's) the pages
// take ink and stickers, and the book stays on its pages until it's saved or
// cancelled.

import { Fragment, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { LuPaintbrush } from "react-icons/lu";
import { GiRollingDices } from "react-icons/gi";
import { useDice } from "./dice/diceTray";
import { skillRoll } from "@/lib/rules/dice";
import { twMerge } from "tailwind-merge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import { PerkNotes, SpellDetails } from "@/components/game/perkCard";
import { PerkPrices, PerkType } from "@/components/game/perkMeta";
import RuleText from "@/components/game/ruleText";
import {
  aspectSplit,
  aspectsOf,
  chosenIn,
  coreSpells,
  describeRequirements,
  findPerk,
  heldAspects,
  isClassUnlocked,
  parentLevels,
  parentNames,
  UNLOCK_LEVELS,
  type Build,
  type Rulebook,
} from "@/lib/rules/character";
import type { Tables } from "@/lib/types/database.types";
import { useDict } from "@/lib/i18n/client";
import { useBoxSize } from "@/lib/hooks/useBoxSize";
import { BIND_X, BIND_Y, BOOK_H, CHEVRON_W, MIN_SPREAD_SCALE, RIBBONS_W, SINGLE_W, SPREAD_W, TEXT_PAD, TEXT_X, TEXT_Y } from "./bookSize";
import { toast } from "sonner";
import { LuChevronLeft, LuChevronRight, LuPencilLine, LuX } from "react-icons/lu";
import {
  EMPTY_MARKS,
  HIGHLIGHTER_COLOURS,
  INK_W,
  MAX_PAGE_STICKERS,
  PEN_COLOURS,
  SIZES,
  type InkTool,
  type PageMarks,
  type Tool,
} from "@/lib/rules/journalMarks";
import type { Sticker } from "@/lib/rules/playerSettings";
import Ink, { type InkEditing } from "./ink";
import DrawToolbar, { type StickerActions } from "./drawToolbar";
import StickerBar, { type StickerDrop } from "./stickerBar";
import type { Dict } from "@/lib/i18n/dictionaries";
import type { Pool } from "@/lib/rules/play";
import { usePlay } from "./playStore";
import CoverFace, { coverText } from "./bookCover";
import CoverDialog, { settleCover } from "./coverDialog";
import type { BookCover } from "@/lib/rules/playerSettings";
import { KnowledgeContents, KnowledgePage } from "./knowledgePages";
import { NotePage, NotesContents } from "./notesPages";
import type { Marks } from "./playStore";
import { NicknameButton, nicknamed } from "@/components/game/assets";
import AssetEntry from "./assetEntry";
import { ASSET_SHELVES, assetKind, readAssetState, shelfOf, type CharacterAsset } from "@/lib/rules/assets";
import { parseStatBlock } from "@/lib/rules/statBlocks";

// The sticker editor brings its handles library; it loads only when opened
const StickerEditor = dynamic(() => import("./stickerEditor"), { ssr: false });
import {
  characterPages,
  equipmentPages,
  PageTitle,
  classCardName,
  RunningHead,
  SubHead,
  TarotCard,
  type JournalPage,
} from "./journalPages";

/** A section of the book: its tab, and its pages after its own contents page */
type Section = {
  id: string;
  tab: string;
  colour?: string | null;
  /** False: no contents page; its ribbon opens on its first page (Equipment) */
  contents?: boolean;
  /** What the blank left page before the contents shows (the Classes' cards); `goTo` takes a page id */
  opening?: (goTo: (pageId: string) => void) => React.ReactNode;
  pages: JournalPage[];
};

/** A perk as the book prints it: name, type line, prices, flavour, the spell's table, the text, tips and examples */
const PerkEntry: React.FC<{
  perk: Tables<"perks">;
  core?: boolean;
  owner: string;
  requires?: string;
}> = ({ perk, core, owner, requires }) => (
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

/** A skill: its resource, name and bonus on one line, and what it covers below. The line rolls it. */
const SkillRow: React.FC<{
  skill: Tables<"skills">;
  level: number;
  unique: string;
  /** Where the bonus comes from, e.g. "Juggler 3" */
  source: string;
}> = ({ skill, level, unique, source }) => {
  const dice = useDice();
  const t = useDict().play.journal;
  return (
    <li className="border-b border-dotted border-dnd-ink/30 py-1.5">
      <button
        type="button"
        onClick={() => dice.open(skillRoll(skill.name, level, source))}
        title={t.rollSkill(skill.name)}
        className="group flex w-full items-baseline justify-start gap-2 rounded-none bg-transparent p-0 text-left font-normal text-dnd-ink hover:bg-transparent hover:text-dnd-red"
      >
        <span className={RESOURCE_STYLES[skill.resource as Pool]?.text}>
          {RESOURCE_STYLES[skill.resource as Pool]?.icon}
        </span>
        <span className="flex-1 text-sm font-bold">
          {skill.name}
          {skill.is_unique && <span className="ml-1 font-normal italic text-dnd-ink/50">{unique}</span>}
        </span>
        <GiRollingDices className="self-center text-dnd-red opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-60" aria-hidden />
        <span className="libre font-bold text-dnd-red-dark tabular-nums">+{level}</span>
      </button>
      {skill.description && <RuleText className="mt-0.5 pl-6 text-dnd-ink/80" text={skill.description} />}
    </li>
  );
};

/** Any roll the class covers, with its level: a skill check by default, changed in the tray */
const ClassRoll: React.FC<{ name: string; level: number }> = ({ name, level }) => {
  const dice = useDice();
  const t = useDict().play.journal;
  return (
    <button
      type="button"
      onClick={() => dice.open(skillRoll(name, level, `${name} ${level}`))}
      title={t.classRollHint}
      className="mt-1.5 inline-flex h-7 items-center gap-1.5 rounded-md border border-dnd-red/60 bg-transparent px-2 text-xs font-semibold text-dnd-red hover:bg-dnd-red hover:text-white"
    >
      <GiRollingDices aria-hidden /> {t.classRoll(name, level)}
    </button>
  );
};

/** The sections after the Index, in reading order */
const sectionsOf = (
  rb: Rulebook,
  build: Build,
  character: Tables<"characters">,
  inventory: Tables<"character_items">[],
  assets: CharacterAsset[],
  /** Whether the reader may nickname what the DM allows: the character's player, or a DM */
  canNickname: (a: CharacterAsset) => boolean,
  dict: Dict,
): Section[] => {
  const t = dict.play.journal;
  const classes = rb.classes.filter((c) => build.classes[c.id]);
  const aspects = heldAspects(rb, build);
  const race = rb.races.find((r) => r.id === build.raceId);
  const racial = build.perks
    .filter((p) => p.classId === null)
    .map((p) => findPerk(rb, p.perkId))
    .filter((p) => p !== undefined);

  // The race and its perk on one page, after the character's details
  const racePage: JournalPage[] = race
    ? [
        {
          id: "race",
          title: race.name,
          body: (
            <>
              <RunningHead>{t.race}</RunningHead>
              <div className="mb-4 flex gap-4">
                <TarotCard image={race.image_url} name={race.name} small className="w-20 shrink-0" />
                <div>
                  <PageTitle sub={`${t.speed} ${race.speed} m`}>{race.name}</PageTitle>
                  {race.blurb && <p className="font-bold italic">{race.blurb}</p>}
                </div>
              </div>
              {race.description && <RuleText text={race.description} />}
              <SubHead className="mt-5">{t.racialPerk}</SubHead>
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
  const ownPages = characterPages(rb, build, character, dict);
  const afterDetails = ownPages.findIndex((p) => p.id === "details") + 1;

  const characterSection: Section = {
    id: "character",
    tab: t.character,
    pages: [...ownPages.slice(0, afterDetails), ...racePage, ...ownPages.slice(afterDetails)],
  };
  // Companions, units, organizations and ritual items: one page each, set like the rest of the book
  const assetPage = (a: CharacterAsset, running: string): JournalPage => {
    const kind = assetKind(a);
    return {
      id: `asset-${a.id}`,
      title: nicknamed(parseStatBlock(kind, a.body, dict.lang), a.nickname).name,
      body: (
        <>
          <RunningHead>{running}</RunningHead>
          {canNickname(a) && (
            <div className="mb-2">
              <NicknameButton key={a.nickname} asset={a} tone="paper" />
            </div>
          )}
          <AssetEntry kind={kind} body={a.body} nickname={a.nickname} state={readAssetState(a.state)} />
        </>
      ),
    };
  };
  const shelf = (name: ReturnType<typeof shelfOf>) => assets.filter((a) => shelfOf(assetKind(a)) === name);
  const equipment: Section = {
    id: "equipment",
    tab: t.equipment,
    contents: false,
    pages: [...equipmentPages(rb, build, inventory, dict), ...shelf("equipment").map((a) => assetPage(a, t.ritualItems))],
  };
  const assetSections: Section[] = ASSET_SHELVES.map((name) => ({
    id: name,
    tab: t[name],
    pages: shelf(name).map((a) => assetPage(a, t[name])),
  })).filter((s) => s.pages.length > 0);

  const classPages = classes.flatMap((c): JournalPage[] => {
    const level = build.classes[c.id];
    const skills = rb.skills.filter((s) => s.class_id === c.id).sort((a, b) => a.sort - b.sort);
    const core = coreSpells(rb, c.id);
    const chosen = chosenIn(build, c.id)
      .map((p) => findPerk(rb, p.perkId))
      .filter((p) => p !== undefined);
    // Every aspect of the class as a tarot card with its level split (Hire-Sword · 4+1), the ones not held yet greyed out
    const classAspects = aspectsOf(rb, c.id).map((a) => ({
      aspect: a,
      held: aspects.some((h) => h.id === a.id),
    }));
    const skillsPage = (
      <>
        <RunningHead>{t.classLevel(c.name, level)}</RunningHead>
        <div className="mb-4 flex gap-4">
          <TarotCard image={c.image_url} name={classCardName(c.name, level)} small className="w-20 shrink-0" />
          <div>
            <PageTitle sub={t.levelOf5(level)}>{c.name}</PageTitle>
            <p className="text-dnd-ink/70">
              {t.rollsAdd} <strong className="text-dnd-red-dark">+{level}</strong>.
            </p>
            <ClassRoll name={c.name} level={level} />
          </div>
        </div>
        <SubHead>{t.skills}</SubHead>
        <ul className="mb-4">
          {skills.map((s) => (
            <SkillRow key={s.id} skill={s} level={level} unique={t.unique} source={`${c.name} ${level}`} />
          ))}
        </ul>
        {classAspects.length > 0 && (
          <>
            <SubHead>{t.aspects}</SubHead>
            <ul className="grid grid-cols-3 gap-2">
              {classAspects.map(({ aspect, held }) => (
                <li key={aspect.id} title={describeRequirements(rb, aspect.id, dict.lang)}>
                  <TarotCard
                    image={aspect.image_url}
                    name={`${aspect.name} · ${aspectSplit(rb, c.id, aspect.id).join("+")}`}
                    small
                    faded={!held}
                    className="w-full"
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </>
    );
    const perksPage = (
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
    );
    // Two pages a class, so every class starts on a left page
    return [
      { id: `${c.id}-skills`, group: t.classLevel(c.name, level), title: t.skillsAndAspects, body: skillsPage },
      { id: `${c.id}-perks`, group: t.classLevel(c.name, level), title: t.perks, body: perksPage },
    ];
  });
  // Every class as a tarot card, basic to mighty, three a row: the
  // character's with their level; the rest greyed out, and the ones still
  // locked with the levels gathered towards them
  const rankOrder = { basic: 0, advanced: 1, mighty: 2 };
  const allClasses = [...rb.classes].sort((a, b) => rankOrder[a.rank] - rankOrder[b.rank] || a.sort - b.sort);
  const classGrid = (goTo: (pageId: string) => void) => (
    <>
      <RunningHead>{t.classes}</RunningHead>
      <ul className="grid grid-cols-3 gap-2">
        {allClasses.map((c) => {
          const level = build.classes[c.id] ?? 0;
          const locked = !isClassUnlocked(rb, build, c.id);
          const card = (
            <TarotCard
              image={c.image_url}
              name={classCardName(c.name, level)}
              small
              faded={!level}
              className="w-full"
            />
          );
          return (
            <li key={c.id} className="relative" title={locked ? parentNames(rb, c.id) : undefined}>
              {level ? (
                <button
                  type="button"
                  onClick={() => goTo(`${c.id}-skills`)}
                  aria-label={c.name}
                  className="block h-auto w-full rounded-none bg-transparent p-0 font-normal hover:brightness-110"
                >
                  {card}
                </button>
              ) : (
                card
              )}
              {locked && (
                <span className="libre absolute inset-x-0 top-[38%] text-center text-sm font-bold text-dnd-ink tabular-nums">
                  {parentLevels(rb, build, c.id)}/{UNLOCK_LEVELS}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
  const classSection: Section[] = classPages.length
    ? [{ id: "classes", tab: t.classes, pages: classPages, opening: classGrid }]
    : [];

  return [characterSection, equipment, ...classSection, ...assetSections];
};

/** One leaf of the laid-out book: a page, a contents page, or a blank (before a contents page, or padding) */
type Leaf = {
  key: string;
  /** Index into the tabs (the Index is 0) */
  tab: number;
  kind: "index" | "contents" | "opening" | "page" | "blank" | "knowledge" | "notes";
  page?: JournalPage;
  /** For a contents or opening page: its section's position in `sections` */
  section?: number;
};

/** Where each section starts and each of its pages lies, counted in leaves from 0 */
type Layout = { leaves: Leaf[]; starts: number[]; pageAt: number[][]; notesAt: number };

/**
 * Lays the book out. The Index and every section open on a blank left page
 * with the contents on the right, so the first page after them begins on the
 * left; a section without contents simply begins on a left page. A section
 * with an odd number of pages gets a blank at its end. `starts` holds where a
 * ribbon opens: the contents page, or the first page.
 */
const layOut = (sections: Section[]): Layout => {
  const leaves: Leaf[] = [
    { key: "index-blank", tab: 0, kind: "blank" },
    { key: "index", tab: 0, kind: "index" },
  ];
  const starts: number[] = [];
  const pageAt: number[][] = [];
  sections.forEach((s, i) => {
    if (s.contents !== false) {
      leaves.push(
        s.opening
          ? { key: `${s.id}-opening`, tab: i + 1, kind: "opening", section: i }
          : { key: `${s.id}-opening`, tab: i + 1, kind: "blank" },
      );
      leaves.push({ key: `${s.id}-contents`, tab: i + 1, kind: "contents", section: i });
    }
    starts.push(s.contents === false ? leaves.length : leaves.length - 1);
    pageAt.push(
      s.pages.map((p) => {
        leaves.push({ key: `${s.id}-${p.id}`, tab: i + 1, kind: "page", page: p });
        return leaves.length - 1;
      }),
    );
    if (leaves.length % 2) leaves.push({ key: `${s.id}-blank`, tab: i + 1, kind: "blank" });
  });
  // The last spread: the Knowledge's contents on the left, the Notes' on the right.
  // Notes and knowledge pages aren't in the book's pages: each opens on a spread of its own.
  const tab = sections.length + 1;
  leaves.push({ key: "knowledge-contents", tab, kind: "knowledge" }, { key: "notes-contents", tab, kind: "notes" });
  return { leaves, starts, pageAt, notesAt: leaves.length - 1 };
};

/** A section's contents lines; pages of one group (a class) under the group's name, which goes to its first page */
const ContentsLines: React.FC<{
  pages: JournalPage[];
  folios: number[];
  go: (leaf: number) => void;
  indent?: boolean;
}> = ({ pages, folios, go, indent }) => (
  <>
    {pages.map((p, j) => {
      if (p.listed === false) return null;
      const opensGroup = p.group && p.group !== pages[j - 1]?.group;
      return (
        <Fragment key={p.id}>
          {opensGroup && (
            <ContentsLine title={p.group!} folio={folios[j] + 1} onGo={() => go(folios[j])} indent={indent} group />
          )}
          <ContentsLine
            title={p.title}
            folio={folios[j] + 1}
            onGo={() => go(folios[j])}
            indent={indent}
            nested={!!p.group}
          />
        </Fragment>
      );
    })}
  </>
);

/** A contents line: the title, a dotted leader, and the page number; a click goes there */
const ContentsLine: React.FC<{
  title: string;
  folio: number;
  onGo: () => void;
  strong?: boolean;
  indent?: boolean;
  /** A group's name (a class): italic, above its pages */
  group?: boolean;
  /** A page inside a group */
  nested?: boolean;
}> = ({ title, folio, onGo, strong, indent, group, nested }) => (
  <li>
    <button
      type="button"
      onClick={onGo}
      className={twMerge(
        "flex h-auto w-full items-baseline gap-1 rounded-none bg-transparent p-0 py-0.5 text-left font-normal text-dnd-ink hover:text-dnd-red",
        strong && "libre font-bold text-dnd-red-dark",
        group && "mt-1 italic",
        indent && "pl-4",
        nested && (indent ? "pl-8" : "pl-4"),
      )}
    >
      <span>{title}</span>
      <span aria-hidden className="mb-1 min-w-4 flex-1 border-b border-dotted border-dnd-ink/40" />
      <span className="tabular-nums">{folio}</span>
    </button>
  </li>
);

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

const Page: React.FC<{
  children?: React.ReactNode;
  side: "left" | "right";
  /** The printed page number; none on a note's own spread */
  folio?: number;
  /** The body fills the page instead of scrolling */
  fill?: boolean;
  /** Two pages side by side: the paper bends into the spine */
  spread?: boolean;
  /** Ink and stickers over the text, scrolling with it */
  ink?: React.ReactNode;
  /** The page has just been turned to: it slides in from that side */
  turn?: "next" | "prev";
}> = ({ children, side, folio, fill, spread, ink, turn }) => {
  const [scroller, ends] = useOverflowEnds();
  return (
    <div className={twMerge("relative aspect-[2/3]", turn && `page-in-${turn}`)}>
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
          spread &&
            (side === "left"
              ? "shadow-[inset_-26px_0_26px_-20px_rgba(60,45,30,0.55)]"
              : "shadow-[inset_26px_0_26px_-20px_rgba(60,45,30,0.55)]"),
        )}
        style={{ clipPath: EDGES[side] }}
      >
        {/* The text fades out towards an end that has more past it */}
        <div
          ref={scroller}
          data-more-above={ends.top || undefined}
          data-more-below={ends.bottom || undefined}
          className={twMerge(
            // The whole page scrolls, so pictures, stickers and ink reach its edge; the margins are padding
            "page-scroll absolute inset-0 overscroll-contain text-xs leading-snug",
            // Never sideways: a sticker or stroke running past the edge would make it scroll that way
            fill ? "overflow-hidden" : "overflow-x-hidden overflow-y-auto",
          )}
        >
          {/* The text with its margin, and the ink over both: as tall as the text, at least the page */}
          <div
            className={twMerge("relative", fill ? "h-full" : "min-h-full")}
            style={{ padding: `${TEXT_Y + TEXT_PAD}px ${TEXT_X + TEXT_PAD}px` }}
          >
            <div className={fill ? "h-full" : undefined}>{children}</div>
            {ink}
          </div>
        </div>
        {folio !== undefined && (
          <span className="libre absolute inset-x-0 bottom-[2.6%] text-center text-[10px] italic text-dnd-ink/50 tabular-nums">
            {folio}
          </span>
        )}
      </div>
    </div>
  );
};

/** The closed book, in the player's leather and leaf. A click opens it; the brush changes the cover. */
const Cover: React.FC<{
  title: string;
  subtitle: string;
  label: string;
  customiseLabel: string;
  onOpen: () => void;
  /** Only on the player's own seat */
  onCustomise?: () => void;
}> = ({ title, subtitle, label, customiseLabel, onOpen, onCustomise }) => {
  const { cover } = usePlay().settings;
  const text = coverText(cover, { title, subtitle });
  return (
    <div className="relative w-[min(calc(100cqw-2.5rem),calc(100cqh*2/3))] self-start">
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        title={label}
        className="block h-auto w-full rounded-l-md rounded-r-xl bg-transparent p-0 font-normal hover:brightness-110"
      >
        <CoverFace cover={cover} title={text.title} subtitle={text.subtitle} />
      </button>
      {onCustomise && (
        <button
          type="button"
          onClick={onCustomise}
          aria-label={customiseLabel}
          title={customiseLabel}
          className="absolute right-3 top-3 flex h-8 items-center gap-1.5 rounded-lg bg-black/55 px-2.5 text-xs text-zinc-100 hover:bg-black/75"
        >
          <LuPaintbrush aria-hidden /> {customiseLabel}
        </button>
      )}
    </div>
  );
};


/**
 * The book fills the height it's given and never scrolls as a whole: its
 * pages keep 2 : 3, so it's as wide as that height allows (or narrower, if
 * the width runs out first). Only a page's own text scrolls.
 */
/** A new sticker's width on a page, in page units */
const NEW_STICKER_W = 110;

/** Previous or next, beside the book, as tall as it */
const Chevron: React.FC<{
  side: "prev" | "next";
  label: string;
  height: number;
  hidden: boolean;
  onClick: () => void;
}> = ({ side, label, height, hidden, onClick }) => (
  <div className="flex shrink-0 items-center justify-center" style={{ width: CHEVRON_W, height }}>
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={twMerge(
        "flex size-10 items-center justify-center rounded-full bg-zinc-800/80 p-0 text-2xl text-zinc-100 hover:bg-zinc-700",
        hidden && "invisible",
      )}
    >
      {side === "prev" ? <LuChevronLeft aria-hidden /> : <LuChevronRight aria-hidden />}
    </button>
  </div>
);

const Journal: React.FC<{
  rb: Rulebook;
  build: Build;
  character: Tables<"characters">;
}> = ({ rb, build, character }) => {
  const dict = useDict();
  const t = dict.play.journal;
  const { items, assets, notes, knowledge, settings, changeSettings, seat, marks, saveMarks } = usePlay();
  // Changing the cover: the dialog, or the sticker editor in the book's place (both with a draft)
  const [coverEdit, setCoverEdit] = useState<
    null | { mode: "dialog"; draft?: BookCover } | { mode: "stickers"; draft: BookCover }
  >(null);
  const sections = sectionsOf(rb, build, character, items, assets, (a) => a.nicknamable && seat.isMine, dict);
  const { leaves, starts, pageAt, notesAt } = layOut(sections);
  // The open page, by its key rather than its place, so it stays open when
  // pages move (a note renamed while sorted by title, a note added); a page
  // that's gone (a deleted note) leaves the book where it was
  const [page, setPage] = useState<{ key: string; at: number; turn?: "next" | "prev" }>({ key: "index", at: 1 });
  // The book starts closed, as a book on the table would
  const [open, setOpen] = useState(false);
  // The space for the book and its ribbons; the book is scaled into what the ribbons leave
  const [area, box] = useBoxSize(open);
  const room = box && { w: Math.max(0, box.w - RIBBONS_W - 2 * CHEVRON_W), h: box.h };
  const spreadScale = room ? Math.min(room.w / SPREAD_W, room.h / BOOK_H) : 1;
  const wide = spreadScale >= MIN_SPREAD_SCALE;
  const scale = wide ? spreadScale : room ? Math.min(room.w / SINGLE_W, room.h / BOOK_H) : 1;
  const bookW = wide ? SPREAD_W : SINGLE_W;
  const race = rb.races.find((r) => r.id === build.raceId);
  const subtitle = [t.levelN(character.level), race?.name].filter(Boolean).join(" · ");
  const coverDefaults = { title: character.name, subtitle };
  const last = leaves.length - 1;
  // One page at a time skips the blanks, which only keep sections starting on the left
  const visible = leaves.flatMap((l, i) => (l.kind === "blank" ? [] : [i]));
  // A note or a wiki entry open on a spread of its own: "note:<id>" or "wiki:<id>"; one page at a time,
  // ":facing" after it is its facing page. One that's gone (deleted, taken back) leaves the book on the contents.
  const ownMatch = /^(note|wiki):(\d+)(:facing)?$/.exec(page.key);
  const ownKind = ownMatch?.[1] as "note" | "wiki" | undefined;
  const viewedNote = ownKind === "note" ? notes.find((n) => n.id === Number(ownMatch![2])) : undefined;
  const viewedEntry = ownKind === "wiki" ? knowledge.find((e) => e.id === Number(ownMatch![2])) : undefined;
  const viewed = viewedNote ?? viewedEntry;
  const facing = !!ownMatch?.[3];
  const found = ownMatch ? notesAt : leaves.findIndex((l) => l.key === page.key);
  const clamped = Math.min(found >= 0 ? found : page.at, last);
  const at = wide
    ? clamped - (clamped % 2)
    : (visible.find((i) => i >= clamped) ?? visible[visible.length - 1]);
  const shown = wide ? [at, at + 1].filter((i) => i <= last) : [at];
  const currentTab = leaves[at].tab;
  // Drawing mode: the pages changed so far (by key), how they were before each
  // gesture (for Undo), the selected sticker, and the page last touched
  const [draw, setDraw] = useState<{
    drafts: Marks;
    /** Each step: the pages it changed, as they were (a sticker moved to the other page changes two) */
    history: { key: string; marks: PageMarks }[][];
    selected: { key: string; id: string } | null;
    target: string | null;
  } | null>(null);
  const [tool, setTool] = useState<Tool>("pen");
  const [colour, setColour] = useState<Record<InkTool, string>>({ pen: PEN_COLOURS[0], highlighter: HIGHLIGHTER_COLOURS[0] });
  const [size, setSize] = useState<Record<InkTool, number>>({ pen: 1, highlighter: 1 });
  const [saving, setSaving] = useState(false);
  const [stickersOpen, setStickersOpen] = useState(true);
  const td = t.draw;

  const go = (i: number, turn?: "next" | "prev") => {
    if (draw) return void toast(td.locked);
    const to = Math.max(0, Math.min(last, i));
    setPage({ key: leaves[to].key, at: to, turn: turn ?? (to === at ? undefined : to > at ? "next" : "prev") });
  };
  /** A note or an entry on its own spread; one page at a time, its facing page with `onFacing` */
  const openOwn = (kind: "note" | "wiki", id: number, turn: "next" | "prev" = "next", onFacing = false) => {
    if (draw) return void toast(td.locked);
    setPage({ key: `${kind}:${id}${onFacing ? ":facing" : ""}`, at: notesAt, turn });
  };
  /** Opens a page of section i by its id, even one that's about to appear */
  const goToIn = (i: number) => (pageId: string) => {
    if (draw) return void toast(td.locked);
    setPage({ key: `${sections[i].id}-${pageId}`, at: clamped, turn: "next" });
  };
  const prev = wide ? (at >= 2 ? at - 2 : null) : (visible[visible.indexOf(at) - 1] ?? null);
  const next = wide ? (at + 2 <= last ? at + 2 : null) : (visible[visible.indexOf(at) + 1] ?? null);
  const tabs = [
    { id: "index", tab: t.index, colour: null as string | null | undefined },
    ...sections,
    { id: "notes", tab: t.notes.tab, colour: null },
  ];
  /** Where a ribbon opens: the Index, a section's contents, or the last spread for the notes */
  const ribbonTarget = (i: number) => (i === 0 ? 1 : i <= sections.length ? starts[i - 1] : notesAt);

  // What's on show: the book's pages, or a note's or an entry's own spread (no page numbers)
  const display: { leaf: Leaf; side: "left" | "right"; folio?: number }[] = viewed
    ? (() => {
        const tab = sections.length + 1;
        // Marks are kept by these keys, so a note's and an entry's pages each keep their own drawing
        const base = viewedNote ? `notes-note-${viewed.id}` : `wiki-entry-${viewed.id}`;
        const notePage: Leaf = {
          key: base,
          tab,
          kind: "page",
          page: {
            id: viewedNote ? `note-${viewed.id}` : `wiki-${viewed.id}`,
            title: viewed.title,
            body: viewedNote ? <NotePage note={viewedNote} /> : <KnowledgePage entry={viewedEntry!} />,
          },
        };
        const facingPage: Leaf = { key: `${base}-facing`, tab, kind: "blank" };
        return wide
          ? [
              { leaf: notePage, side: "left" as const },
              { leaf: facingPage, side: "right" as const },
            ]
          : [facing ? { leaf: facingPage, side: "right" as const } : { leaf: notePage, side: "left" as const }];
      })()
    : shown.map((i) => ({ leaf: leaves[i], side: i % 2 === 0 ? ("left" as const) : ("right" as const), folio: i + 1 }));

  // Previous and next: through the book's pages (past either end closes it); on a note's spread, back to the contents
  let goPrev: (() => void) | null;
  let goNext: (() => void) | null;
  if (viewed) {
    // Back goes straight to the contents (one page at a time, the facing page first goes back to its note);
    // the only way on is to the facing page
    // (an entry goes back to Knowledge, on the left of the last spread)
    const kind = ownKind!;
    const contents = kind === "wiki" ? notesAt - 1 : notesAt;
    goPrev = !wide && facing ? () => openOwn(kind, viewed.id, "prev") : () => go(contents, "prev");
    goNext = !wide && !facing ? () => openOwn(kind, viewed.id, "next", true) : null;
  } else {
    goPrev = () => (prev === null ? setOpen(false) : go(prev));
    goNext = () => (next === null ? setOpen(false) : go(next));
  }

  /** A page's marks: the drawing's draft if it has one, else what's saved */
  const marksOf = (key: string, d = draw) => d?.drafts[key] ?? marks[key] ?? EMPTY_MARKS;
  /** Keep a page as it is, for Undo */
  const remember = (key: string) =>
    setDraw((d) => d && { ...d, history: [...d.history.slice(-199), [{ key, marks: marksOf(key, d) }]] });
  const change = (key: string, m: PageMarks) =>
    setDraw((d) => d && { ...d, drafts: { ...d.drafts, [key]: m }, target: key });

  const startDrawing = () => {
    setDraw({ drafts: {}, history: [], selected: null, target: null });
    setStickersOpen(true);
  };
  const stopDrawing = async (keep: boolean) => {
    if (!draw) return;
    if (!keep) {
      if (draw.history.length && !window.confirm(td.discard)) return;
      setDraw(null);
      return;
    }
    if (!Object.keys(draw.drafts).length) return setDraw(null);
    setSaving(true);
    const ok = await saveMarks(draw.drafts);
    setSaving(false);
    if (ok) setDraw(null);
  };
  const undo = () =>
    setDraw((d) => {
      const step = d?.history[d.history.length - 1];
      if (!d || !step) return d;
      const drafts = { ...d.drafts };
      for (const p of step) drafts[p.key] = p.marks;
      return { ...d, history: d.history.slice(0, -1), drafts, selected: null };
    });

  /** A sticker dragged off its page onto the other one moves there, its middle at `centre`; one step for Undo with the move */
  const transfer = (from: string, id: string, to: string, centre: { x: number; y: number }) =>
    setDraw((d) => {
      if (!d) return d;
      const src = marksOf(from, d);
      const dst = marksOf(to, d);
      const s = src.stickers.find((st) => st.id === id);
      if (!s || dst.stickers.length >= MAX_PAGE_STICKERS) return d;
      const moved = { ...s, x: centre.x - s.w / 2, y: centre.y - s.w / s.ratio / 2 };
      const step = d.history[d.history.length - 1] ?? [];
      return {
        ...d,
        history: [...d.history.slice(0, -1), [...step, { key: to, marks: dst }]],
        drafts: {
          ...d.drafts,
          [from]: { ...src, stickers: src.stickers.filter((st) => st.id !== id) },
          [to]: { ...dst, stickers: [...dst.stickers, moved] },
        },
        selected: { key: to, id },
        target: to,
      };
    });

  /** A sticker onto a page: where it was dropped, or the middle of what's in view of the page last touched */
  const addSticker = (drop: StickerDrop, key?: string, at?: { x: number; y: number }) => {
    if (!draw) return;
    const target = key ?? draw.target ?? display[0].leaf.key;
    const m = marksOf(target);
    if (m.stickers.length >= MAX_PAGE_STICKERS) return void toast.error(td.tooMany(MAX_PAGE_STICKERS));
    let centre = at;
    if (!centre) {
      const scroller = document
        .querySelector(`[data-ink-page="${CSS.escape(target)}"]`)
        ?.closest(".page-scroll") as HTMLElement | null;
      const jitter = () => (Math.random() - 0.5) * 50;
      centre = {
        x: INK_W / 2 + jitter(),
        y: (scroller ? scroller.scrollTop + scroller.clientHeight / 2 - TEXT_Y : 300) + jitter(),
      };
    }
    const w = NEW_STICKER_W;
    const h = w / drop.ratio;
    const sticker: Sticker = {
      id: crypto.randomUUID().slice(0, 8),
      src: drop.src,
      ratio: drop.ratio,
      w,
      x: centre.x - w / 2,
      y: centre.y - h / 2,
      r: 0,
      flip: false,
    };
    remember(target);
    change(target, { ...m, stickers: [...m.stickers, sticker] });
    setDraw((d) => d && { ...d, selected: { key: target, id: sticker.id } });
  };

  // The selected sticker's actions, for the toolbar
  const selected = draw?.selected;
  const stickerActions = ((): StickerActions | null => {
    if (!selected) return null;
    const m = marksOf(selected.key);
    const i = m.stickers.findIndex((st) => st.id === selected.id);
    if (i < 0) return null;
    const edit = (stickers: Sticker[], keep = true) => {
      remember(selected.key);
      change(selected.key, { ...m, stickers });
      if (!keep) setDraw((d) => d && { ...d, selected: null });
    };
    const swap = (to: number) => {
      const next = [...m.stickers];
      [next[i], next[to]] = [next[to], next[i]];
      edit(next);
    };
    return {
      duplicate: () => {
        if (m.stickers.length >= MAX_PAGE_STICKERS) return void toast.error(td.tooMany(MAX_PAGE_STICKERS));
        const copy = { ...m.stickers[i], id: crypto.randomUUID().slice(0, 8), x: m.stickers[i].x + 14, y: m.stickers[i].y + 14 };
        edit([...m.stickers.slice(0, i + 1), copy, ...m.stickers.slice(i + 1)]);
        setDraw((d) => d && { ...d, selected: { key: selected.key, id: copy.id } });
      },
      flip: () => edit(m.stickers.map((st, j) => (j === i ? { ...st, flip: !st.flip } : st))),
      up: i < m.stickers.length - 1 ? () => swap(i + 1) : null,
      down: i > 0 ? () => swap(i - 1) : null,
      remove: () => edit(m.stickers.filter((_, j) => j !== i), false),
    };
  })();

  // Ctrl/Cmd+Z undoes; Delete removes the selected sticker; Escape lets go of it
  useEffect(() => {
    if (!draw) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, [contenteditable]")) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && stickerActions) {
        e.preventDefault();
        stickerActions.remove();
      } else if (e.key === "Escape") setDraw((d) => d && { ...d, selected: null });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const editingFor = (key: string): InkEditing | undefined => {
    if (!draw) return undefined;
    const ink = tool === "pen" || tool === "highlighter" ? tool : null;
    return {
      tool,
      colour: ink ? colour[ink] : PEN_COLOURS[0],
      size: ink ? SIZES[ink][size[ink]] : 0,
      onBegin: () => remember(key),
      onChange: (m) => change(key, m),
      selected: draw.selected?.key === key ? draw.selected.id : null,
      onSelect: (id) => setDraw((d) => d && { ...d, selected: id ? { key, id } : null, target: key }),
      onDrop: (d, at) => addSticker(d, key, at),
      onTransfer: (id, to, centre) => transfer(key, id, to, centre),
      pageKey: key,
    };
  };

  // A sideways swipe on the book turns the page (not while drawing)
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const onSwipeStart = (e: React.PointerEvent) => {
    if (draw || e.pointerType !== "touch") return;
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onSwipeEnd = (e: React.PointerEvent) => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    swipe.current = null;
    if (e.type === "pointercancel") return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0) goNext?.();
    else goPrev?.();
  };

  const leafBody = (leaf: Leaf): React.ReactNode => {
    if (leaf.kind === "index")
      return (
        <>
          <RunningHead>{t.index}</RunningHead>
          <PageTitle sub={character.name}>{t.contents}</PageTitle>
          <ul className="space-y-2">
            {sections.map((s, i) => (
              <li key={s.id}>
                <ul>
                  <ContentsLine title={s.tab} folio={starts[i] + 1} onGo={() => go(starts[i])} strong />
                  <ContentsLines pages={s.pages} folios={pageAt[i]} go={go} indent />
                </ul>
              </li>
            ))}
            {/* Knowledge and notes, on the last spread */}
            <li>
              <ul>
                <ContentsLine title={t.knowledge.title} folio={notesAt} onGo={() => go(notesAt - 1)} strong />
                <ContentsLine title={t.notes.tab} folio={notesAt + 1} onGo={() => go(notesAt)} strong />
              </ul>
            </li>
          </ul>
        </>
      );
    if (leaf.kind === "contents" && leaf.section !== undefined) {
      const s = sections[leaf.section];
      return (
        <>
          <RunningHead>{t.contents}</RunningHead>
          <PageTitle>{s.tab}</PageTitle>
          <ul>
            <ContentsLines pages={s.pages} folios={pageAt[leaf.section]} go={go} />
          </ul>
        </>
      );
    }
    if (leaf.kind === "knowledge") return <KnowledgeContents onOpen={(id) => openOwn("wiki", id)} />;
    if (leaf.kind === "notes") return <NotesContents onOpen={(id) => openOwn("note", id)} />;
    if (leaf.kind === "opening" && leaf.section !== undefined) {
      const i = leaf.section;
      return sections[i].opening?.(goToIn(i));
    }
    return leaf.page?.body ?? null;
  };

  if (coverEdit?.mode === "stickers") {
    const draft = coverEdit.draft;
    return (
      <div className="flex h-full min-h-0 min-w-0 flex-1">
        <StickerEditor
          cover={draft}
          defaults={coverDefaults}
          onDone={(stickers) => {
            changeSettings({
              cover: settleCover({ ...draft, stickers }, coverDefaults),
            });
            setCoverEdit(null);
          }}
          // Back to the dialog, with its unsaved changes
          onCancel={() => setCoverEdit({ mode: "dialog", draft })}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-2">
      <div className="flex min-h-0 flex-1 justify-center [container-type:size]">
        {!open ? (
          <Cover
            title={character.name}
            subtitle={subtitle}
            label={t.openBook}
            customiseLabel={t.cover.customise}
            onOpen={() => setOpen(true)}
            onCustomise={seat.isMine ? () => setCoverEdit({ mode: "dialog" }) : undefined}
          />
        ) : (
          // The book and its ribbons, centred together so the ribbons stay on the book's edge
          <div ref={area} className="relative flex h-full min-w-0 flex-1 items-start justify-center">
            <Chevron
              side="prev"
              label={t.previous}
              height={BOOK_H * scale}
              hidden={!!draw || !room || !goPrev}
              onClick={() => goPrev?.()}
            />
            {/* The book at its scaled size, holding the book at its own size, scaled; sideways swipes turn it */}
            <div
              className="shrink-0 touch-pan-y"
              style={{ width: bookW * scale, height: BOOK_H * scale }}
              onPointerDown={onSwipeStart}
              onPointerUp={onSwipeEnd}
              onPointerCancel={onSwipeEnd}
            >
              <div
                data-leather={settings.cover.leather}
                className={twMerge(
                  "book-binding grid origin-top-left gap-0 rounded-md shadow-xl shadow-black/40",
                  wide ? "grid-cols-2" : "grid-cols-1",
                )}
                style={{
                  width: bookW,
                  height: BOOK_H,
                  padding: `${BIND_Y}px ${BIND_X}px`,
                  transform: `scale(${scale})`,
                  // Hidden until measured, so it never shows at the wrong size
                  visibility: room ? undefined : "hidden",
                }}
              >
                {display.map(({ leaf, side, folio }) => (
                  <Page
                    key={leaf.key}
                    side={side}
                    folio={folio}
                    fill={leaf.page?.fill}
                    spread={wide}
                    turn={page.turn}
                    ink={
                      <span data-ink-page={leaf.key} className="contents">
                        <Ink marks={marksOf(leaf.key)} editing={editingFor(leaf.key)} />
                      </span>
                    }
                  >
                    {leafBody(leaf)}
                  </Page>
                ))}
              </div>
            </div>
            {/* Ribbons on the book's edge: the Index, then one per section; each opens on its contents */}
            <nav aria-label={t.pages} className="flex flex-col gap-1 pt-6">
              {tabs.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go(ribbonTarget(i))}
                  disabled={!!draw}
                  aria-current={i === currentTab ? "page" : undefined}
                  className={twMerge(
                    "h-auto rounded-l-none rounded-r-md px-1.5 py-2 text-[11px] font-medium font-sans text-white [writing-mode:vertical-rl]",
                    "transition-[padding] duration-100",
                    i === currentTab ? "pl-3 bg-dnd-red" : "bg-zinc-700 hover:bg-zinc-600",
                  )}
                  style={i === currentTab || !s.colour ? undefined : { backgroundColor: s.colour }}
                >
                  {s.tab}
                </button>
              ))}
            </nav>
            <Chevron
              side="next"
              label={t.next}
              height={BOOK_H * scale}
              hidden={!!draw || !room || !goNext}
              onClick={() => goNext?.()}
            />
            {/* The stickers, over the left of the book while drawing with them */}
            {draw && tool === "stickers" && stickersOpen && (
              <div className="absolute top-0 bottom-0 left-0 z-20 flex w-72 max-w-[85%] flex-col gap-2 rounded-2xl border border-line bg-zinc-900/95 p-3 shadow-2xl">
                <button
                  type="button"
                  onClick={() => setStickersOpen(false)}
                  title={td.closeStickers}
                  aria-label={td.closeStickers}
                  className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-md bg-transparent p-0 text-zinc-300 hover:bg-zinc-700"
                >
                  <LuX aria-hidden />
                </button>
                <StickerBar
                  onAdd={(d) => addSticker(d)}
                  hint={td.stickerHint}
                  dragWidth={() => NEW_STICKER_W * scale}
                  className="min-h-0 flex-1"
                />
              </div>
            )}
          </div>
        )}
      </div>
      {open && draw ? (
        <DrawToolbar
          tool={tool}
          onTool={(k) => {
            setTool(k);
            if (k === "stickers") setStickersOpen(true);
            else setDraw((d) => d && { ...d, selected: null });
          }}
          colour={colour}
          onColour={(k, c) => setColour((all) => ({ ...all, [k]: c }))}
          size={size}
          onSize={(k, i) => setSize((all) => ({ ...all, [k]: i }))}
          canUndo={draw.history.length > 0}
          onUndo={undo}
          saving={saving}
          onSave={() => stopDrawing(true)}
          onCancel={() => stopDrawing(false)}
          sticker={stickerActions}
        />
      ) : open ? (
        <div className="flex shrink-0 items-center justify-center gap-3 text-sm text-zinc-300">
          <span className="tabular-nums">
            {viewed ? t.notes.tab : `${shown.map((i) => i + 1).join("–")} / ${leaves.length}`}
          </span>
          {seat.isMine && (
            <button
              type="button"
              onClick={startDrawing}
              title={td.openTitle}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-zinc-800 px-3 text-xs text-zinc-100 hover:bg-zinc-700"
            >
              <LuPencilLine aria-hidden />
              {td.open}
            </button>
          )}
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
      {coverEdit?.mode === "dialog" && (
        <CoverDialog
          onClose={() => setCoverEdit(null)}
          defaults={coverDefaults}
          initial={coverEdit.draft}
          onStickers={(draft) => setCoverEdit({ mode: "stickers", draft })}
        />
      )}
    </div>
  );
};

export default Journal;
