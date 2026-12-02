"use client";

import Link from "next/link";
import { FaArrowUp, FaCircleExclamation, FaUser } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { GrantLevelButton } from "@/components/game/levelGrant";
import type { LevelInfo } from "@/lib/endpoints/level_grants";
import type { BuildStatus } from "@/lib/rules/character";
import type { Tables } from "@/lib/types/database.types";
import { useDict } from "@/lib/i18n/client";

interface CharacterCardProps {
  character: Tables<"characters">;
  raceName?: string;
  /** e.g. ["Fighter 3", "Juggler 3", "Warrior 1"] */
  classes: string[];
  /** Shown as "Played by …" on other people's characters */
  ownerName?: string;
  /** Unspent levels and build problems */
  status?: BuildStatus;
  /** Lets a DM grant a level right from the card */
  levelInfo?: LevelInfo;
  onLevelChange?: () => void;
}

/** A small portrait card: 3:4 picture, name, level and race, classes, and whether it's ready for play */
export const CharacterCard: React.FC<CharacterCardProps> = ({
  character,
  raceName,
  classes,
  ownerName,
  status,
  levelInfo,
  onLevelChange,
}) => {
  const t = useDict().lists;
  const canGrant =
    !!levelInfo &&
    (levelInfo.grantableIn.length > 0 ||
      levelInfo.grants.some((g) => g.canUndo));
  return (
    <div className="group h-full flex flex-col bg-dnd-bg border border-dnd-gold rounded-lg shadow-md overflow-hidden transition-all hover:border-dnd-red-dark hover:shadow-lg">
      <Link
        href={`/characters/${character.id}`}
        className="flex-1 flex flex-col text-dnd-ink no-underline hover:no-underline"
      >
        <div className="relative aspect-[3/4] overflow-hidden bg-skeleton">
          {character.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={character.image_url}
              alt=""
              className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <FaUser
              aria-hidden
              className="absolute inset-0 m-auto text-5xl text-dnd-ink/20"
            />
          )}
        </div>
        <div className="p-2.5 flex-1">
          <p className="libre font-bold text-dnd-red leading-tight">
            {character.name}
          </p>
          <p className="text-xs text-dnd-ink/75 font-bold mt-0.5">
            {[t.level(character.level), raceName].filter(Boolean).join(" · ")}
          </p>
          <p className="text-xs text-dnd-ink/75 mt-1 line-clamp-2">
            {classes.join(" · ") || t.noClasses}
          </p>
          {status && status.unspent > 0 && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-dnd-ink mt-1.5">
              <FaArrowUp aria-hidden className="text-dnd-red shrink-0" />
              {t.newLevels(status.unspent)}
            </p>
          )}
          {status && (status.problems.length > 0 || status.over > 0) && (
            <p
              className="flex items-center gap-1.5 text-xs font-semibold text-dnd-red mt-1.5"
              title={status.problems.join("\n")}
            >
              <FaCircleExclamation aria-hidden className="shrink-0" />
              {t.notReady}
            </p>
          )}
          {ownerName && (
            <p className="text-xs italic text-dnd-ink/60 mt-1 truncate">
              {t.playedBy(ownerName)}
            </p>
          )}
        </div>
      </Link>
      {levelInfo && canGrant && (
        <div className="px-2.5 pb-2.5">
          <GrantLevelButton
            characterId={character.id}
            characterName={character.name}
            level={character.level}
            info={levelInfo}
            onChange={() => onLevelChange?.()}
            className="button-secondary text-xs px-3 py-1 w-full"
          />
        </div>
      )}
    </div>
  );
};

/** Small character cards, two on phones up to five on wide screens */
export const CharacterGrid: React.FC<{
  loading?: boolean;
  empty?: React.ReactNode;
  className?: string;
  children?: React.ReactNode[];
}> = ({ loading, empty, className, children }) => (
  <div
    className={twMerge(
      "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4",
      className,
    )}
  >
    {loading ? (
      <div className="aspect-[3/4] rounded-lg bg-skeleton/60 animate-pulse" />
    ) : children?.length ? (
      children
    ) : (
      <p className="col-span-full text-sm text-dnd-ink/70">{empty}</p>
    )}
  </div>
);
