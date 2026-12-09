"use client";

// Test page for the player's view in play: the character panel and the
// journal for one seat (a campaign and the character in it). Everything is
// saved: pools and Scars per campaign, purse and items on the character,
// options on the seat. Not linked from anywhere; the real page comes next.

import { useState } from "react";
import { FaGear } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { useCharacterSheet } from "@/app/(app)/characters/[id]/useCharacterSheet";
import CharacterPanel from "@/components/play/characterPanel";
import Journal from "@/components/play/journal";
import OptionsDialog from "@/components/play/optionsDialog";
import { PlaySession } from "@/components/play/playStore";
import Segmented from "@/components/ui/segmented";
import { fetchPlaySeats, type Seat } from "@/lib/endpoints/play";
import { useLoad } from "@/lib/hooks/useLoad";
import { useDict } from "@/lib/i18n/client";

const seatKey = (s: Seat) => `${s.campaignId}:${s.characterId}`;

const Play: React.FC<{ seat: Seat; optionsOpen: boolean; onOptionsClose: () => void }> = ({
  seat,
  optionsOpen,
  onOptionsClose,
}) => {
  const dict = useDict();
  const { loading, sheet } = useCharacterSheet(seat.characterId);
  // Below lg there's room for one: the panel or the book
  const [view, setView] = useState<"character" | "journal">("character");
  if (loading) return <p className="p-6 text-zinc-400">{dict.play.loading}</p>;
  if (!sheet) return <p className="p-6 text-zinc-400">{dict.play.notFound}</p>;
  const { rb, character, build, inventory } = sheet;
  return (
    <PlaySession seat={seat} rb={rb} build={build} character={character} inventory={inventory}>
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
      <OptionsDialog isOpen={optionsOpen} onClose={onOptionsClose} />
    </PlaySession>
  );
};

const PlayTestPage = () => {
  const dict = useDict();
  const t = dict.play;
  const { data: seats } = useLoad(() => fetchPlaySeats(), []);
  const [picked, setPicked] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const seat = seats?.find((s) => seatKey(s) === picked) ?? seats?.[0] ?? null;

  return (
    // Fills the screen and never scrolls as a whole: the panel and the book's pages scroll inside
    <div className="full-bleed flex h-[calc(100dvh-3rem)] flex-col overflow-hidden bg-gradient-to-br from-zinc-950 via-slate-900 to-indigo-950 p-3 font-sans text-zinc-100 sm:p-4 md:h-dvh">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">{t.testTitle}</span>
        {seats && seats.length > 0 && (
          <select
            aria-label={t.seat}
            value={seat ? seatKey(seat) : ""}
            onChange={(e) => setPicked(e.target.value)}
            className="h-9 rounded-lg border border-white/10 bg-zinc-900 px-3 text-sm text-zinc-100"
          >
            {seats.map((s) => (
              <option key={seatKey(s)} value={seatKey(s)}>
                {s.campaignName} · {s.characterName}
                {s.isDm && !s.isMine ? ` (${t.asDm})` : ""}
              </option>
            ))}
          </select>
        )}
        {seat && (
          <button
            type="button"
            onClick={() => setOptionsOpen(true)}
            className="ml-auto inline-flex h-9 items-center gap-2 rounded-lg bg-zinc-800 px-3 text-sm text-zinc-100 hover:bg-zinc-700"
          >
            <FaGear aria-hidden /> {t.options}
          </button>
        )}
      </div>
      {!seats ? (
        <p className="text-zinc-400">{t.loading}</p>
      ) : seat ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <Play
            key={seatKey(seat)}
            seat={seat}
            optionsOpen={optionsOpen}
            onOptionsClose={() => setOptionsOpen(false)}
          />
        </div>
      ) : (
        <p className="max-w-prose text-zinc-400">{t.noSeats}</p>
      )}
    </div>
  );
};

export default PlayTestPage;
