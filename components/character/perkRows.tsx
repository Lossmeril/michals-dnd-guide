"use client";

// Perks as rows: picture, name, type and price on one line; a click opens the
// full text in place. The character editor picks and drops them here.

import { useMemo, useState } from "react";
import { FaChevronDown } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { NoteCard, notesOf, PerkPrices, usePerkType } from "@/components/game/perkMeta";
import { SpellDetails } from "@/components/game/perkCard";
import RuleText from "@/components/game/ruleText";
import Button from "@/components/ui/button";
import { useDict } from "@/lib/i18n/client";
import {
  type Build,
  describeRequirements,
  findClass,
  ownLevelNeeded,
  type PerkNode,
  type PerkState,
  perkStateIn,
  perkTree,
  type Rulebook,
  withPerkToggled,
} from "@/lib/rules/character";
import type { Tables } from "@/lib/types/database.types";
import { Disclosure, ListLabel } from "./ui";

type Perk = Tables<"perks">;

/** Present when the view is the editor */
export interface EditProps {
  setBuild: (build: Build) => void;
  /** Level-up points not spent yet */
  remaining: number;
  /** Of those, how many may go into resources or extra perks */
  freePoints: number;
}

export interface BuildProps {
  rb: Rulebook;
  build: Build;
  edit?: EditProps;
}

const STATE_ROW: Record<PerkState, string> = {
  held: "border-dnd-red/50 bg-dnd-red/5",
  available: "border-line",
  full: "border-line opacity-60",
  elsewhere: "border-line opacity-60",
  locked: "border-line opacity-45",
};

/** One perk, folded to a line until opened */
export const PerkRow: React.FC<{
  perk: Perk;
  core?: boolean;
  state?: PerkState;
  /** Status, e.g. "Needs Fighter 3" */
  note?: string | null;
  requires?: string;
  action?: React.ReactNode;
  /** Opened from the start, e.g. the first in a list, to show rows open */
  defaultOpen?: boolean;
  className?: string;
}> = ({ perk, core = false, state, note, requires, action, defaultOpen = false, className }) => {
  const t = useDict();
  const type = usePerkType()(perk, core);
  const [open, setOpen] = useState(defaultOpen);
  const notes = notesOf(perk);

  return (
    <li className={twMerge("list-none rounded-lg border", state ? STATE_ROW[state] : "border-line", className)}>
      <div className="flex items-center gap-3 px-2 py-1.5">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 bg-transparent p-0 text-left font-normal text-zinc-100 hover:bg-transparent"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={perk.image_url || "/img/perks/default.webp"}
            alt=""
            loading="lazy"
            className={twMerge("h-9 w-9 shrink-0 rounded-md object-cover", state === "locked" && "grayscale")}
          />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">{perk.name}</span>
            <span className="truncate text-xs text-zinc-400">
              {type}
              {perk.flavour && <span className="text-zinc-500"> · {perk.flavour}</span>}
            </span>
          </span>
          {note && <span className={twMerge("hidden shrink-0 text-xs sm:block", state === "held" ? "text-dnd-red" : "text-zinc-400")}>{note}</span>}
          <FaChevronDown aria-hidden className={twMerge("shrink-0 text-[10px] text-zinc-500 transition-transform", open && "rotate-180")} />
        </button>
        {action && <span className="shrink-0">{action}</span>}
      </div>
      {open && (
        <div className="flex flex-col gap-3 border-t border-line px-3 py-3 text-sm text-zinc-300 sm:pl-14">
          {note && <p className="text-xs text-zinc-400 sm:hidden">{note}</p>}
          <PerkPrices perk={perk} />
          {requires && (
            <p className="text-xs text-zinc-400">
              {t.perk.requiresShort} {requires}
            </p>
          )}
          <SpellDetails perk={perk} />
          {perk.description && <RuleText text={perk.description} className="text-sm leading-relaxed" />}
          {notes.length > 0 && (
            <Disclosure label={t.cc.examplesTips(notes.length)}>
              <div className="flex flex-col gap-2">
                {notes.map((n, i) => (
                  <NoteCard key={i} kind={n.kind} title={n.title} portrait={n.portrait}>
                    <RuleText text={n.text} className="text-xs" />
                  </NoteCard>
                ))}
              </div>
            </Disclosure>
          )}
        </div>
      )}
    </li>
  );
};

export const PerkList: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <ul className={twMerge("flex flex-col gap-1.5", className)}>{children}</ul>
);

/**
 * A class's perks for a character: what comes with the class, then perks by
 * the level they need, then each aspect with the perks that need it.
 */
export const ClassPerks: React.FC<BuildProps & { classId: string; showAll?: boolean }> = ({
  rb,
  build,
  edit,
  classId,
  showAll = !!edit,
}) => {
  const t = useDict();
  const tree = useMemo(() => perkTree(rb, classId), [rb, classId]);
  const className = findClass(rb, classId)?.name ?? "";
  const stateOf = (perkId: string) =>
    perkStateIn(rb, build, classId, perkId, edit ? Math.min(edit.remaining, edit.freePoints) : 0, t.lang);
  const visible = (node: PerkNode) => showAll || stateOf(node.perk.id).state === "held";
  const descendants = (node: PerkNode): PerkNode[] =>
    node.children.filter(visible).flatMap((c) => [c, ...descendants(c)]);

  const action = (perk: Perk, state: PerkState) => {
    if (!edit || perk.kind === "aspect") return undefined;
    const toggle = () => edit.setBuild(withPerkToggled(build, classId, perk.id));
    if (state === "held")
      return (
        <Button variant="dark-ghost" size="sm" onClick={toggle}>
          {t.build.drop}
        </Button>
      );
    if (state === "available")
      return (
        <Button size="sm" onClick={toggle}>
          {t.build.pick}
        </Button>
      );
  };
  const row = (perk: Perk, core = false) => {
    const { state, note } = stateOf(perk.id);
    return (
      <PerkRow
        key={perk.id}
        perk={perk}
        core={core}
        defaultOpen={perk.id === firstId}
        state={state}
        note={note}
        requires={describeRequirements(rb, perk.id, t.lang)}
        action={action(perk, state)}
      />
    );
  };

  const core = tree.core.filter(() => showAll || build.classes[classId]);
  const general = tree.general.filter(visible);
  const aspects = tree.aspects.filter(visible);
  const tiers = new Map<number, PerkNode[]>();
  for (const node of general) {
    const level = ownLevelNeeded(rb, node.perk.id, classId);
    tiers.set(level, [...(tiers.get(level) ?? []), node]);
  }

  // In the editor the first row starts open, so players see that rows open
  const sortedTiers = [...tiers.entries()].sort(([a], [b]) => a - b);
  const firstId = edit
    ? (core[0]?.id ??
      sortedTiers[0]?.[1][0]?.perk.id ??
      aspects.map(descendants).find((kids) => kids.length)?.[0]?.perk.id)
    : undefined;

  if (core.length + general.length + aspects.length === 0)
    return <p className="text-sm text-zinc-400">{t.build.nonePicked}</p>;

  return (
    <div className="flex flex-col gap-1">
      {core.length > 0 && (
        <>
          <ListLabel className="px-0">{t.build.comesWithClass}</ListLabel>
          <PerkList>{core.map((p) => row(p, true))}</PerkList>
        </>
      )}
      {sortedTiers.map(([level, nodes]) => (
          <div key={level}>
            <ListLabel className="px-0 pt-3">{level > 1 ? t.build.fromLevel(className, level) : t.build.perks}</ListLabel>
            <PerkList>{nodes.flatMap((n) => [n, ...descendants(n)]).map((n) => row(n.perk))}</PerkList>
          </div>
        ))}
      {aspects.map((node) => {
        const { state, note } = stateOf(node.perk.id);
        const kids = descendants(node);
        return (
          <div key={node.perk.id} className="pt-3">
            <AspectHead perk={node.perk} held={state === "held"} note={note} />
            {kids.length > 0 && <PerkList className="mt-1.5 border-l border-line pl-3">{kids.map((k) => row(k.perk))}</PerkList>}
          </div>
        );
      })}
    </div>
  );
};

/** An aspect as the heading of its perks: its name, whether it's held, its text on demand */
const AspectHead: React.FC<{ perk: Perk; held: boolean; note: string | null }> = ({ perk, held, note }) => {
  const t = useDict();
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 bg-transparent p-0 text-left font-normal hover:bg-transparent"
      >
        <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">{t.perk.types.aspect}</span>
        <span className={twMerge("text-sm font-semibold", held ? "text-dnd-red" : "text-zinc-300")}>{perk.name}</span>
        {note && <span className="truncate text-xs text-zinc-500">· {note}</span>}
        <FaChevronDown aria-hidden className={twMerge("ml-auto shrink-0 text-[10px] text-zinc-500 transition-transform", open && "rotate-180")} />
      </button>
      {open && perk.description && <RuleText text={perk.description} className="mt-1 max-w-prose text-sm text-zinc-300" />}
    </div>
  );
};
