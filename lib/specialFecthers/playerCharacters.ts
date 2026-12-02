import { requireUser } from "../auth";
import { fetchCampaign_Players } from "../endpoints/campaign_players";
import { fetchCharacters } from "../endpoints/characters";
import { fetchCampaigns } from "../endpoints/campaigns";
import { fetchProfile, fetchProfiles } from "../endpoints/profiles";

export const fetchCharactersOwnedByPlayer = async (
  playerId: string,
): Promise<import("../types/database.types").Tables<"characters">[] | null> => {
  const characters = await fetchCharacters();

  // If there are no characters, return empty array
  if (!characters) {
    return null;
  }

  // Filter characters where the player is the owner
  const charactersOwnedByPlayer = characters.filter(
    (character) => character.owner === playerId,
  );

  return charactersOwnedByPlayer;
};

export const fetchPlayerFromCharacter = async (
  characterId: number,
): Promise<import("../types/database.types").Tables<"profiles"> | null> => {
  const characters = await fetchCharacters();
  const character = characters?.find((c) => c.id === characterId);

  if (!character?.owner) {
    return null;
  }

  const player = await fetchProfile(character.owner);
  return player;
};

type Character = import("../types/database.types").Tables<"characters">;

/**
 * The characters page, in sections: the user's own characters, each campaign
 * they play in or run, every character of their co-players and of their
 * players (as a DM), and for admins everyone else.
 */
export const fetchCharacterSections = async () => {
  const [user, characters, campaigns, memberships, profiles] =
    await Promise.all([
      requireUser(),
      fetchCharacters(),
      fetchCampaigns(),
      fetchCampaign_Players(),
      fetchProfiles(),
    ]);
  const all = characters ?? [];
  const me = profiles.find((p) => p.id === user.id);
  const byOwner = (ids: Set<string>) =>
    all.filter((c) => c.owner && ids.has(c.owner));

  const playsIn = new Set(
    memberships.filter((m) => m.player === user.id).map((m) => m.campaign_id),
  );
  const myCampaigns = (campaigns ?? [])
    .filter((c) => c.dm === user.id || playsIn.has(c.id))
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));

  const coPlayers = new Set<string>();
  const players = new Set<string>();
  for (const m of memberships) {
    if (m.player === user.id) continue;
    if (playsIn.has(m.campaign_id)) coPlayers.add(m.player);
    if (myCampaigns.some((c) => c.id === m.campaign_id && c.dm === user.id))
      players.add(m.player);
  }

  const owned = all.filter((c) => c.owner === user.id);
  const campaignSections = myCampaigns.map((campaign) => ({
    campaign,
    isDm: campaign.dm === user.id,
    characters: memberships
      .filter((m) => m.campaign_id === campaign.id && m.character_id)
      .map((m) => all.find((c) => c.id === m.character_id))
      .filter((c): c is Character => !!c),
  }));
  const coPlayerCharacters = byOwner(coPlayers);
  const playerCharacters = byOwner(players);

  const shown = new Set(
    [
      ...owned,
      ...campaignSections.flatMap((s) => s.characters),
      ...coPlayerCharacters,
      ...playerCharacters,
    ].map((c) => c.id),
  );
  const everyoneElse =
    me?.role === "admin"
      ? all.filter((c) => c.owner && !shown.has(c.id))
      : [];
  // The database shows these to admins only
  const deleted = all.filter((c) => !c.owner);

  const ownerNames = Object.fromEntries(
    profiles.map((p) => [p.id, p.display_name || ""]),
  );

  return {
    userId: user.id,
    owned,
    campaignSections,
    coPlayerCharacters,
    playerCharacters,
    everyoneElse,
    deleted,
    ownerNames,
    shownIds: [...shown, ...[...everyoneElse, ...deleted].map((c) => c.id)],
  };
};
