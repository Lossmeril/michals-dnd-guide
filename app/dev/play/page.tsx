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
  if (loading) return <p className="p-6 text-zinc-400">{dict.play.loading}</p>;
  if (!sheet) return <p className="p-6 text-zinc-400">{dict.play.notFound}</p>;
  const { rb, character, build, inventory } = sheet;
  return (
    <div className="flex flex-col items-start gap-6 lg:flex-row">
      <CharacterPanel
        rb={rb}
        character={character}
        build={build}
        inventory={inventory}
        state={state}
        onChange={setState}
      />
      <Journal rb={rb} build={build} character={character} inventory={inventory} />
    </div>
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
    <div className="full-bleed min-h-screen bg-gradient-to-br from-zinc-950 via-slate-900 to-indigo-950 p-3 font-sans text-zinc-100 sm:p-4">
      <div className="mb-6 flex flex-wrap items-center gap-3">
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
      {id !== null ? <Play key={id} characterId={id} /> : <p className="text-zinc-400">{dict.play.noCharacters}</p>}
    </div>
  );
};

export default PlayTestPage;
