import { notFound } from "next/navigation";
import DmTable from "@/components/play/dmTable";
import { Heading } from "@/components/ui/typography";
import { requireUser } from "@/lib/auth";
import { fetchCampaign } from "@/lib/endpoints/campaigns";
import { getDict } from "@/lib/i18n/server";

// The DM's view of everyone in play; players have their own page
const TablePage = async ({ params }: PageProps<"/campaigns/[id]/table">) => {
  const { id } = await params;
  const [campaign, user, dict] = await Promise.all([fetchCampaign(Number(id)), requireUser(), getDict()]);
  if (!campaign || campaign.dm !== user.id) notFound();
  return (
    <>
      <Heading level={1}>{dict.campaigns.table}</Heading>
      <p className="mb-6 text-sm text-zinc-400">{dict.campaigns.tableIntro}</p>
      <DmTable campaignId={campaign.id} />
    </>
  );
};

export default TablePage;
