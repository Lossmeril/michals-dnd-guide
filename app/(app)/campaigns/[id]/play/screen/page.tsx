import { notFound } from "next/navigation";
import TableScreen from "@/components/play/map/tableScreen";
import { requireUser } from "@/lib/auth";
import { fetchCampaign } from "@/lib/endpoints/campaigns";
import { fetchPlaySeats } from "@/lib/endpoints/play";

// The map alone, for a second screen lying on the table: read-only, so the DM
// can open it with their own account beside their table
const ScreenPage = async ({ params }: PageProps<"/campaigns/[id]/play/screen">) => {
  const campaignId = Number((await params).id);
  const [campaign, seats, user] = await Promise.all([fetchCampaign(campaignId), fetchPlaySeats(campaignId), requireUser()]);
  if (!campaign) notFound();
  if (campaign.dm !== user.id && !seats.some((s) => s.isMine)) notFound();
  return <TableScreen campaignId={campaignId} />;
};

export default ScreenPage;
