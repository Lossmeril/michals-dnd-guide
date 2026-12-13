"use client";

import Card from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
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
    <Card
      title={character.name}
      subtitle={[t.level(character.level), raceName].filter(Boolean).join(" · ")}
      imageUrl={character.image_url}
      aspect="portrait"
      placeholder={<FaUser aria-hidden />}
      link={`/characters/${character.id}`}
      footer={
        levelInfo &&
        canGrant && (
          <GrantLevelButton
            characterId={character.id}
            characterName={character.name}
            level={character.level}
            info={levelInfo}
            onChange={() => onLevelChange?.()}
            className={buttonClass("dark", "sm", "w-full")}
          />
        )
      }
    >
      <p className="line-clamp-2">{classes.join(" · ") || t.noClasses}</p>
      {status && status.unspent > 0 && (
        <p className="flex items-center gap-1.5 font-medium text-zinc-200">
          <FaArrowUp aria-hidden className="shrink-0 text-dnd-red" />
          {t.newLevels(status.unspent)}
        </p>
      )}
      {status && (status.problems.length > 0 || status.over > 0) && (
        <p className="flex items-center gap-1.5 font-medium text-red-400" title={status.problems.join("\n")}>
          <FaCircleExclamation aria-hidden className="shrink-0" />
          {t.notReady}
        </p>
      )}
      {ownerName && <p className="truncate italic">{t.playedBy(ownerName)}</p>}
    </Card>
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
      <div className="aspect-[3/4] rounded-2xl bg-skeleton/60 animate-pulse" />
    ) : children?.length ? (
      children
    ) : (
      <p className="col-span-full text-sm text-zinc-400">{empty}</p>
    )}
  </div>
);
