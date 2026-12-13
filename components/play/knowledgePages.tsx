"use client";

// The journal's Knowledge: the wiki entries the DMs have shared with the
// character, on the left of the book's last spread. Grouped by category, each
// with its adventure's icon. A filter above hides or shows whole adventures
// (kept in the player's settings). An entry opens on a spread of its own,
// like a note: the entry on the left, the facing page free for drawing.

import { useEffect, useRef, useState } from "react";
import { LuCheck, LuFilter } from "react-icons/lu";
import { twMerge } from "tailwind-merge";
import MarkdownText from "@/components/ui/markdownText";
import { useDict } from "@/lib/i18n/client";
import StatBlockCard from "@/components/game/statBlocks";
import { parseStatBlock } from "@/lib/rules/statBlocks";
import { adventuresOf, byCategory, type KnownEntry } from "@/lib/rules/wiki";
import { PageTitle, RunningHead } from "./journalPages";
import { usePlay } from "./playStore";

/** An adventure's icon: its picture, or its first letter in a gold ring */
export const AdventureIcon: React.FC<{ adventure: KnownEntry["adventure"]; className?: string }> = ({ adventure, className }) =>
  adventure?.icon_url ? (
    // eslint-disable-next-line @next/next/no-img-element -- a small icon from storage
    <img src={adventure.icon_url} alt="" title={adventure.name} className={twMerge("h-4 w-4 shrink-0 object-contain", className)} />
  ) : (
    <span
      title={adventure?.name}
      className={twMerge(
        "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-dnd-gold text-[8px] font-bold text-dnd-ink/70",
        className,
      )}
    >
      {adventure?.name.charAt(0) ?? "?"}
    </span>
  );

/** The adventures to show: a button that opens a list of them, each ticked or not */
const AdventureFilter: React.FC<{ entries: KnownEntry[] }> = ({ entries }) => {
  const dict = useDict();
  const t = dict.play.journal.knowledge;
  const { settings, changeSettings } = usePlay();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const adventures = adventuresOf(entries, dict.lang);
  const hidden = settings.hiddenAdventures;
  const shown = adventures.filter((a) => !hidden.includes(a.id)).length;

  // Closes on a click anywhere else
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  if (adventures.length < 1) return null;
  const toggle = (id: number) =>
    changeSettings({ hiddenAdventures: hidden.includes(id) ? hidden.filter((h) => h !== id) : [...hidden, id] });

  return (
    <div ref={box} className="relative mb-4">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-dnd-gold/60 bg-dnd-field/40 px-2 text-xs font-normal text-dnd-ink hover:bg-dnd-field/70"
      >
        <LuFilter className="h-3 w-3" aria-hidden />
        {shown === adventures.length ? t.allAdventures : t.someAdventures(shown, adventures.length)}
      </button>
      {open && (
        <div className="absolute left-0 top-8 z-30 flex w-64 flex-col gap-0.5 rounded-lg border border-dnd-gold bg-dnd-bg p-1.5 shadow-lg">
          {adventures.map((a) => {
            const on = !hidden.includes(a.id);
            return (
              <button
                key={a.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={on}
                onClick={() => toggle(a.id)}
                className="flex h-auto items-center gap-2 rounded-md bg-transparent px-2 py-1 text-left text-xs font-normal text-dnd-ink hover:bg-dnd-ink/10"
              >
                <span className={twMerge("flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border border-dnd-ink/50", on && "bg-dnd-red border-dnd-red text-white")}>
                  {on && <LuCheck className="h-2.5 w-2.5" aria-hidden />}
                </span>
                <AdventureIcon adventure={a} />
                <span className={twMerge("min-w-0 flex-1 truncate", !on && "text-dnd-ink/50")}>{a.name}</span>
              </button>
            );
          })}
          <div className="mt-1 flex gap-1 border-t border-dnd-gold/50 pt-1">
            <button
              type="button"
              onClick={() => changeSettings({ hiddenAdventures: [] })}
              className="h-6 flex-1 rounded-md bg-transparent px-2 text-[11px] font-normal text-dnd-red hover:bg-dnd-ink/10"
            >
              {t.showAll}
            </button>
            <button
              type="button"
              onClick={() => changeSettings({ hiddenAdventures: adventures.map((a) => a.id) })}
              className="h-6 flex-1 rounded-md bg-transparent px-2 text-[11px] font-normal text-dnd-red hover:bg-dnd-ink/10"
            >
              {t.hideAll}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

/** Knowledge's contents, on the left of the last spread: the filter, then the entries by category */
export const KnowledgeContents: React.FC<{ onOpen: (id: number) => void }> = ({ onOpen }) => {
  const dict = useDict();
  const t = dict.play.journal.knowledge;
  const { knowledge, settings } = usePlay();
  const visible = knowledge.filter((e) => !e.adventure || !settings.hiddenAdventures.includes(e.adventure.id));
  const groups = byCategory(visible, dict.lang);

  return (
    <>
      <RunningHead>{dict.play.journal.contents}</RunningHead>
      <PageTitle>{t.title}</PageTitle>
      {knowledge.length === 0 ? (
        <p className="italic text-dnd-ink/60">{t.none}</p>
      ) : (
        <>
          <AdventureFilter entries={knowledge} />
          {groups.length === 0 && <p className="italic text-dnd-ink/60">{t.allHidden}</p>}
          {groups.map((g) => (
            <section key={g.category} className="mb-3">
              <h3 className="libre caps mb-0.5 text-sm font-bold text-dnd-red-dark">{t.categories[g.category]}</h3>
              <ul className="pl-3">
                {g.entries.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(e.id)}
                      className="flex h-auto w-full items-center gap-1.5 rounded-none bg-transparent p-0 py-0.5 text-left font-normal text-dnd-ink hover:text-dnd-red"
                    >
                      <AdventureIcon adventure={e.adventure} />
                      <span className="min-w-0 truncate">{e.title}</span>
                      <span aria-hidden className="mt-2 min-w-4 flex-1 border-b border-dotted border-dnd-ink/40" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </>
  );
};

/** One entry on its page: the adventure and category above, the picture, then the text */
export const KnowledgePage: React.FC<{ entry: KnownEntry }> = ({ entry }) => {
  const t = useDict().play.journal.knowledge;
  return (
    <>
      <RunningHead>
        <span className="flex items-center gap-1.5">
          <AdventureIcon adventure={entry.adventure} />
          {[entry.adventure?.name, t.categories[entry.category]].filter(Boolean).join(" · ")}
        </span>
      </RunningHead>
      <h2 className="libre caps mb-3 text-xl font-bold text-dnd-red-dark">{entry.title}</h2>
      {entry.image_url && (
        // eslint-disable-next-line @next/next/no-img-element -- the entry's picture from storage
        <img src={entry.image_url} alt="" className="mx-auto mb-3 block max-h-56 w-auto max-w-full" />
      )}
      {entry.body.trim() ? (
        <MarkdownText text={entry.body} className="text-xs leading-snug" />
      ) : (
        !entry.partyNote && <p className="italic text-dnd-ink/60">{t.empty}</p>
      )}
      <EntryExtras entry={entry} className="text-xs leading-snug" />
    </>
  );
};

/**
 * Under an entry's text: what this party knows of it, and for the DM the
 * stat block (the database never sends it to players)
 */
export const EntryExtras: React.FC<{ entry: KnownEntry; className?: string }> = ({ entry, className }) => {
  const dict = useDict();
  const t = dict.play.journal.knowledge;
  return (
    <>
      {entry.partyNote && (
        <section className="mt-4">
          <h3 className="libre caps mb-1 border-b border-dnd-gold pb-0.5 text-sm font-bold text-dnd-red-dark">{t.partyNote}</h3>
          <MarkdownText text={entry.partyNote} className={className} />
        </section>
      )}
      {entry.statBlock && (
        <section className="mt-4">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-dnd-ink/60">{t.statBlock}</p>
          <StatBlockCard
            data={parseStatBlock("npc", entry.statBlock, dict.lang)}
            md={(md, inline) => (inline ? <span>{md}</span> : <MarkdownText text={md} />)}
            lang={dict.lang}
          />
        </section>
      )}
    </>
  );
};
