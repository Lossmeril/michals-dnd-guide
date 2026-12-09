import PlayView from "@/components/play/playView";
import { fetchCampaign } from "@/lib/endpoints/campaigns";
import { fetchPlaySeats } from "@/lib/endpoints/play";
import { notFound } from "next/navigation";

// The table view of one character in a campaign: its player plays it here,
// the DM can open any of them
const PlayPage = async ({ params }: PageProps<"/campaigns/[id]/play/[characterId]">) => {
  const { id, characterId } = await params;
  const campaignId = Number(id);
  const [campaign, seats] = await Promise.all([fetchCampaign(campaignId), fetchPlaySeats(campaignId)]);
  if (!campaign) notFound();
  const seat = seats.find((s) => s.characterId === Number(characterId)) ?? null;
  // The DM switches between every character; a player only sees their own
  const switchable = seat?.isDm ? seats : seats.filter((s) => s.isMine);
  return <PlayView campaignId={campaignId} campaignName={campaign.name ?? ""} seat={seat} seats={switchable} />;
};

export default PlayPage;
