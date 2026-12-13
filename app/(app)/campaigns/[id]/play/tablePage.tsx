import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { resolveLayout, tableCookie } from "@/components/play/table/layout";
import Workspace from "@/components/play/workspace";
import { requireUser } from "@/lib/auth";
import { fetchCampaign } from "@/lib/endpoints/campaigns";
import { fetchPlaySeats } from "@/lib/endpoints/play";

/** The table, open on the user's own character, or the first one for the DM; `panel` opens an applet */
export const tablePage = async (campaignId: number, characterId: number | null, panel: string | undefined) => {
  const [campaign, seats, user] = await Promise.all([fetchCampaign(campaignId), fetchPlaySeats(campaignId), requireUser()]);
  if (!campaign) notFound();
  const isDm = campaign.dm === user.id;
  // Nobody without a character here, except the DM
  if (!isDm && !seats.some((s) => s.isMine)) notFound();
  const seat =
    characterId === null
      ? (seats.find((s) => s.isMine) ?? (isDm ? seats[0] : undefined) ?? null)
      : (seats.find((s) => s.characterId === characterId && (s.isMine || isDm)) ?? null);
  // The DM switches between every character; a player only between their own
  const switchable = isDm ? seats : seats.filter((s) => s.isMine);
  const saved = (await cookies()).get(tableCookie(campaignId))?.value;
  // ?open=rules opens an applet; the old ?panel=table meant the DM table, now the Situation
  const asked = panel === "table" ? "situation" : (panel ?? null);
  const initialLayout = resolveLayout(saved && decodeURIComponent(saved), !!seat, isDm, asked);
  return (
    <Workspace
      campaignId={campaignId}
      campaignName={campaign.name ?? ""}
      isDm={isDm}
      seat={seat}
      seats={switchable}
      initialLayout={initialLayout}
    />
  );
};
