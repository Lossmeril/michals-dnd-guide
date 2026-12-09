"use client";

// The table view of one seat: the character panel beside the journal, with a
// slim bar to get back to the campaign, switch characters (the DM) and open
// the player's options. Fills the screen and never scrolls as a whole.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FaArrowLeft, FaGear } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { useCharacterSheet } from "@/app/(app)/characters/[id]/useCharacterSheet";
import Segmented from "@/components/ui/segmented";
import type { Seat } from "@/lib/endpoints/play";
import { useDict } from "@/lib/i18n/client";
import CharacterPanel from "./characterPanel";
import Journal from "./journal";
import OptionsDialog from "./optionsDialog";
import { PlaySession } from "./playStore";
import { PlayDiceProvider } from "./dice/diceTray";

const SeatPlay: React.FC<{ seat: Seat; optionsOpen: boolean; onOptionsClose: () => void }> = ({
  seat,
  optionsOpen,
  onOptionsClose,
}) => {
  const t = useDict().play;
  const { loading, sheet } = useCharacterSheet(seat.characterId);
  // Below lg there's room for one: the panel or the book
  const [view, setView] = useState<"character" | "journal">("character");
  if (loading) return <p className="text-zinc-400">{t.loading}</p>;
  if (!sheet) return <p className="text-zinc-400">{t.notFound}</p>;
  const { rb, character, build, inventory } = sheet;
  return (
    <PlaySession seat={seat} rb={rb} build={build} character={character} inventory={inventory}>
      <PlayDiceProvider>
      <Segmented
        tone="dark"
        value={view}
        onChange={setView}
        options={[
          { value: "character", label: t.views.character },
          { value: "journal", label: t.views.journal },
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
      </PlayDiceProvider>
    </PlaySession>
  );
};

const PlayView: React.FC<{
  campaignId: number;
  campaignName: string;
  /** The seat open now; null when it isn't there or isn't the user's to open */
  seat: Seat | null;
  /** Every seat the user may open in this campaign, for the DM's switcher */
  seats: Seat[];
}> = ({ campaignId, campaignName, seat, seats }) => {
  const dict = useDict();
  const t = dict.play;
  const router = useRouter();
  const [optionsOpen, setOptionsOpen] = useState(false);
  const back = `/campaigns/${campaignId}`;

  return (
    <div className="full-bleed flex h-[calc(100dvh-3rem)] flex-col overflow-hidden p-3 font-sans text-zinc-100 sm:p-4 md:h-dvh">
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2">
        <Link
          href={back}
          className="inline-flex h-9 items-center gap-2 rounded-lg px-2 text-sm text-zinc-300 hover:bg-line hover:text-zinc-100"
          title={t.backToCampaign}
        >
          <FaArrowLeft aria-hidden />
          <span className="max-w-[40vw] truncate">{campaignName}</span>
        </Link>
        {seats.length > 1 && seat && (
          <select
            aria-label={t.seat}
            value={seat.characterId}
            onChange={(e) => router.push(`${back}/play/${e.target.value}`)}
            className="h-9 rounded-lg border border-line bg-zinc-900 px-3 text-sm text-zinc-100"
          >
            {seats.map((s) => (
              <option key={s.characterId} value={s.characterId}>
                {s.characterName}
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
      {seat ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <SeatPlay
            key={`${seat.campaignId}:${seat.characterId}`}
            seat={seat}
            optionsOpen={optionsOpen}
            onOptionsClose={() => setOptionsOpen(false)}
          />
        </div>
      ) : (
        <p className="max-w-prose text-zinc-400">{t.seatNotFound}</p>
      )}
    </div>
  );
};

export default PlayView;
