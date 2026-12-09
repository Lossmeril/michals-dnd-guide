"use client";

// Test page for the player's view in play: the character panel and the
// journal. State is kept in this browser only (localStorage) until it gets
// its own table per campaign. Not linked from anywhere.

import { useEffect, useState } from "react";
import { useDict } from "@/lib/i18n/client";
import { useCharacterSheet } from "@/app/(app)/characters/[id]/useCharacterSheet";
import CharacterPanel from "@/components/play/characterPanel";
import Journal from "@/components/play/journal";
import { fetchCharacters } from "@/lib/endpoints/characters";
import { useLoad } from "@/lib/hooks/useLoad";
import { emptyPlayState, type PlayState } from "@/lib/rules/play";
import { backgroundVariant } from "@/lib/rules/character";
import { PlayStoreProvider } from "@/components/play/playStore";
import Segmented from "@/components/ui/segmented";
import { twMerge } from "tailwind-merge";

const storageKey = (id: number) => `play-state-${id}`;

const usePlayState = (characterId: number) => {
  const [state, setState] = useState<PlayState>(emptyPlayState);
  useEffect(() => {
    const saved = localStorage.getItem(storageKey(characterId));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's copy once
    setState(saved ? { ...emptyPlayState(), ...JSON.parse(saved) } : emptyPlayState());
  }, [characterId]);
  const update = (next: PlayState) => {
    setState(next);
    localStorage.setItem(storageKey(characterId), JSON.stringify(next));
  };
  return [state, update] as const;
};

const Play: React.FC<{ characterId: number }> = ({ characterId }) => {
  const dict = useDict();
  const { loading, sheet } = useCharacterSheet(characterId);
  const [state, setState] = usePlayState(characterId);
  // Below lg there's room for one: the panel or the book
  const [view, setView] = useState<"character" | "journal">("character");
  if (loading) return <p className="p-6 text-zinc-400">{dict.play.loading}</p>;
  if (!sheet) return <p className="p-6 text-zinc-400">{dict.play.notFound}</p>;
  const { rb, character, build, inventory } = sheet;
  // Until the player changes them: the character's items and the background's starting purse
  const variant = backgroundVariant(rb, build);
  const store = {
    state,
    set: setState,
    items: state.items ?? inventory,
    coins: state.coins ?? variant?.coins_copper ?? 0,
    material: state.material ?? variant?.material ?? 0,
    roundSilver: state.roundSilver ?? false,
  };
  return (
    <PlayStoreProvider value={store}>
      <Segmented
        tone="dark"
        value={view}
        onChange={setView}
        options={[
          { value: "character", label: dict.play.views.character },
          { value: "journal", label: dict.play.views.journal },
        ]}
        className="mb-3 shrink-0 self-start lg:hidden"
      />
      <div className="flex min-h-0 flex-1 gap-4">
        <div className={twMerge("min-h-0 w-full lg:block lg:w-auto", view === "character" ? "block" : "hidden")}>
          <CharacterPanel rb={rb} character={character} build={build} />
        </div>
        <div className={twMerge("min-h-0 min-w-0 flex-1 lg:flex", view === "journal" ? "flex" : "hidden")}>
          <Journal rb={rb} build={build} character={character} />
        </div>
      </div>
    </PlayStoreProvider>
  );
};

const PlayTestPage = () => {
  const dict = useDict();
  const { data: characters } = useLoad(() => fetchCharacters(), []);
  const [picked, setPicked] = useState<number | null>(null);
  const live = characters?.filter((c) => !c.deleted_at) ?? [];
  const id = picked ?? live[0]?.id ?? null;

  return (
    // Brings its own ground, so the page sheet steps aside: a plain gradient, no images or blur
    // Fills the screen and never scrolls as a whole: the panel and the book's pages scroll inside
    <div className="full-bleed flex h-[calc(100dvh-3rem)] flex-col overflow-hidden bg-gradient-to-br from-zinc-950 via-slate-900 to-indigo-950 p-3 font-sans text-zinc-100 sm:p-4 md:h-dvh">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">{dict.play.testTitle}</span>
        <select
          value={id ?? ""}
          onChange={(e) => setPicked(Number(e.target.value))}
          className="h-9 rounded-lg border border-white/10 bg-zinc-900 px-3 text-sm text-zinc-100"
        >
          {live.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {id !== null && (
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem(storageKey(id));
              location.reload();
            }}
            className="h-9 rounded-lg bg-zinc-800 px-3 text-xs text-zinc-100 hover:bg-zinc-700"
          >
            {dict.play.reset}
          </button>
        )}
      </div>
      {id !== null ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <Play key={id} characterId={id} />
        </div>
      ) : (
        <p className="text-zinc-400">{dict.play.noCharacters}</p>
      )}
    </div>
  );
};

export default PlayTestPage;
