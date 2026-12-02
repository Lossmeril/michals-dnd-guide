"use client";

import Link from "next/link";
import Breadcrumbs from "@/components/ui/breadcrumbs";
import Eyebrow from "@/components/ui/eyebrow";
import { Heading } from "@/components/ui/typography";
import { fetchCharacterSummaries } from "@/lib/endpoints/character_build";
import { fetchLevelInfo } from "@/lib/endpoints/level_grants";
import { useLoad } from "@/lib/hooks/useLoad";
import { fetchCharacterSections } from "@/lib/specialFecthers/playerCharacters";
import type { Tables } from "@/lib/types/database.types";
import { CharacterCard, CharacterGrid } from "./characterCard";
import { useDict } from "@/lib/i18n/client";

const CharactersPage = () => {
  const t = useDict().lists;
  const { data, loading, reload } = useLoad(async () => {
    const sections = await fetchCharacterSections();
    const [summaries, levels] = await Promise.all([
      fetchCharacterSummaries(sections.shownIds),
      fetchLevelInfo(sections.shownIds),
    ]);
    return { ...sections, summaries, levels };
  }, []);

  const card = (character: Tables<"characters">) => (
    <CharacterCard
      key={character.id}
      character={character}
      raceName={data?.summaries.raceNames[character.race_id ?? ""]}
      classes={data?.summaries.classesByCharacter[character.id] ?? []}
      ownerName={
        character.owner === data?.userId
          ? undefined
          : data?.ownerNames[character.owner ?? character.former_owner ?? ""]
      }
      status={data?.summaries.status[character.id]}
      levelInfo={data?.levels[character.id]}
      onLevelChange={reload}
    />
  );

  /** A section that's left out when it has nothing in it */
  const section = (title: string, characters: Tables<"characters">[]) =>
    characters.length > 0 && (
      <section className="mb-14">
        <Heading level={2}>{title}</Heading>
        <CharacterGrid>{characters.map(card)}</CharacterGrid>
      </section>
    );

  return (
    <>
      <Breadcrumbs items={[{ label: t.characters }]} />
      <Heading level={1}>{t.characters}</Heading>

      <Link href="/characters/new" className="button inline-block mb-10">
        {t.newCharacter}
      </Link>

      <section className="mb-14">
        <Heading level={2}>{t.yourCharacters}</Heading>
        <CharacterGrid loading={loading} empty={t.noOwned}>
          {data?.owned.map(card)}
        </CharacterGrid>
      </section>

      {data?.campaignSections.map(({ campaign, isDm, characters }) => (
        <section key={campaign.id} className="mb-14">
          <div className="flex flex-wrap items-center gap-2">
            <Heading level={2}>
              <Link href={`/campaigns/${campaign.id}`} className="link">
                {campaign.name}
              </Link>
            </Heading>
            <Eyebrow
              text={isDm ? t.youDm : t.youPlay}
              color={isDm ? "red" : "green"}
            />
          </div>
          <CharacterGrid empty={t.noneForward}>
            {characters.map(card)}
          </CharacterGrid>
        </section>
      ))}

      {data && section(t.coPlayersCharacters, data.coPlayerCharacters)}
      {data && section(t.playersCharacters, data.playerCharacters)}
      {data && section(t.everyoneElse, data.everyoneElse)}
      {data && section(t.deletedCharacters, data.deleted)}
    </>
  );
};

export default CharactersPage;
