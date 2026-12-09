"use client";

// The character's journal: a book with one spread per class (its skills and
// the class level they add, then its perks and core spells), the race, and a
// contents page. Flat parchment and static CSS: no 3D, no page-turn animation.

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
import type { Pool } from "@/lib/rules/play";

type Spread = {
  id: string;
  tab: string;
  colour?: string | null;
  left: React.ReactNode;
  right: React.ReactNode;
};

const RunningHead: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="mb-4 border-b border-dnd-gold/70 pb-1 text-[10px] uppercase tracking-[0.25em] text-dnd-ink/60">
    {children}
  </p>
);

const PageTitle: React.FC<{ children: React.ReactNode; sub?: React.ReactNode }> = ({ children, sub }) => (
  <div className="mb-4">
    <h2 className="libre caps text-2xl font-bold text-dnd-red-dark">{children}</h2>
    {sub && <p className="libre italic text-dnd-ink/70">{sub}</p>}
  </div>
);

const PerkEntry: React.FC<{ perk: Tables<"perks">; tag?: string }> = ({ perk, tag }) => (
  <article className="mb-4 break-inside-avoid border-b border-dnd-gold/40 pb-3 last:border-0">
    <div className="flex flex-wrap items-baseline gap-x-2">
      <h4 className="libre font-bold text-dnd-red">{perk.name}</h4>
      {tag && <span className="text-[10px] uppercase tracking-wider text-dnd-ink/50">{tag}</span>}
      <span className="ml-auto">
        <PerkCost perk={perk} />
      </span>
    </div>
    {perk.flavour && <p className="mb-1 text-xs font-bold italic">{perk.flavour}</p>}
    {perk.description && <RuleText className="text-xs leading-relaxed" text={perk.description} />}
  </article>
);

const SkillRow: React.FC<{ skill: Tables<"skills">; level: number }> = ({ skill, level }) => (
  <li className="flex items-baseline gap-2 border-b border-dotted border-dnd-ink/30 py-1 text-sm">
    <span className={twMerge("text-base", RESOURCE_STYLES[skill.resource as Pool]?.text)}>
      {RESOURCE_STYLES[skill.resource as Pool]?.icon}
    </span>
    <span className="flex-1">
      {skill.name}
      {skill.is_unique && <span className="ml-1 text-[10px] uppercase text-dnd-ink/50">unique</span>}
    </span>
    <span className="libre font-bold text-dnd-red-dark tabular-nums">+{level}</span>
  </li>
);

/** The spreads for a character, in reading order */
const spreadsOf = (rb: Rulebook, build: Build, characterName: string): Spread[] => {
  const classes = rb.classes.filter((c) => build.classes[c.id]);
  const aspects = heldAspects(rb, build);
  const race = rb.races.find((r) => r.id === build.raceId);
  const racial = build.perks
    .filter((p) => p.classId === null)
    .map((p) => findPerk(rb, p.perkId))
    .filter((p) => p !== undefined);

  const contents: Spread = {
    id: "contents",
    tab: "Contents",
    left: (
      <>
        <RunningHead>Journal</RunningHead>
        <PageTitle sub="Kept by its hero">{characterName}</PageTitle>
        <p className="libre italic text-dnd-ink/70">
          A page for every class, with its skills and the bonus they add, and the perks it has taught.
        </p>
      </>
    ),
    right: (
      <>
        <RunningHead>Contents</RunningHead>
        <ol className="libre space-y-2">
          {race && <li>{race.name}</li>}
          {classes.map((c) => (
            <li key={c.id} className="flex justify-between gap-4 border-b border-dotted border-dnd-ink/30">
              <span>{c.name}</span>
              <span className="tabular-nums text-dnd-ink/60">{build.classes[c.id]}</span>
            </li>
          ))}
        </ol>
      </>
    ),
  };

  const raceSpread: Spread[] = race
    ? [
        {
          id: `race-${race.id}`,
          tab: race.name,
          left: (
            <>
              <RunningHead>Race</RunningHead>
              <PageTitle sub={`Speed ${race.speed} m`}>{race.name}</PageTitle>
              {race.description && <RuleText className="text-sm leading-relaxed" text={race.description} />}
            </>
          ),
          right: (
            <>
              <RunningHead>Racial perk</RunningHead>
              {racial.length ? racial.map((p) => <PerkEntry key={p.id} perk={p} />) : (
                <p className="italic text-dnd-ink/60">None picked.</p>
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
            {c.name} · level {level}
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
              <PageTitle sub={`Level ${level} of 5`}>{c.name}</PageTitle>
              <p className="text-xs text-dnd-ink/70">
                Rolls with these skills add <strong className="text-dnd-red-dark">+{level}</strong>.
              </p>
            </div>
          </div>
          <h3 className="libre caps mb-1 font-bold text-dnd-red-dark">Skills</h3>
          <ul className="mb-4">
            {skills.map((s) => (
              <SkillRow key={s.id} skill={s} level={level} />
            ))}
          </ul>
          {classAspects.length > 0 && (
            <>
              <h3 className="libre caps mb-1 font-bold text-dnd-red-dark">Aspects</h3>
              <p className="text-sm">{classAspects.map((a) => a.name).join(", ")}</p>
            </>
          )}
        </>
      ),
      right: (
        <>
          <RunningHead>Perks and abilities</RunningHead>
          {core.map((p) => (
            <PerkEntry key={p.id} perk={p} tag={p.kind === "spell" ? "Core spell" : "Core perk"} />
          ))}
          {chosen.map((p) => (
            <PerkEntry key={p.id} perk={p} tag={p.kind === "spell" ? "Spell" : undefined} />
          ))}
          {core.length + chosen.length === 0 && <p className="italic text-dnd-ink/60">No perks yet.</p>}
        </>
      ),
    };
  });

  return [contents, ...raceSpread, ...classSpreads];
};

const Page: React.FC<{ children: React.ReactNode; side: "left" | "right" }> = ({ children, side }) => (
  <div
    className={twMerge(
      // Each page scrolls on its own; the book keeps its size
      "h-full overflow-y-auto overscroll-contain bg-dnd-bg px-6 py-5 text-dnd-ink sm:px-8",
      side === "left"
        ? "xl:rounded-l-md xl:shadow-[inset_-18px_0_24px_-18px_rgba(74,65,56,0.35)]"
        : "xl:rounded-r-md xl:shadow-[inset_18px_0_24px_-18px_rgba(74,65,56,0.35)]",
    )}
  >
    {children}
  </div>
);

const Journal: React.FC<{ rb: Rulebook; build: Build; characterName: string }> = ({
  rb,
  build,
  characterName,
}) => {
  const spreads = spreadsOf(rb, build, characterName);
  const [index, setIndex] = useState(0);
  const at = Math.min(index, spreads.length - 1);
  const spread = spreads[at];

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      <div className="flex min-h-0 gap-0">
        {/* The book: one page on smaller screens, a spread on wide ones */}
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-px rounded-md border-4 border-[#3b2a22] bg-[#3b2a22] shadow-xl shadow-black/40 xl:h-[44rem] xl:grid-cols-2">
          <Page side="left">{spread.left}</Page>
          <Page side="right">{spread.right}</Page>
        </div>
        {/* Ribbons on the edge, one per spread */}
        <nav aria-label="Journal pages" className="flex flex-col gap-1 pt-6">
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
          ← Previous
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
          Next →
        </button>
      </div>
    </div>
  );
};

export default Journal;
