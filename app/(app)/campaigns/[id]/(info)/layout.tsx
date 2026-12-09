import SidebarNav, { TabsNav } from "@/components/layout/sidebarNav";
import { fetchCampaign } from "@/lib/endpoints/campaigns";
import CampaignCrumbs from "./campaignCrumbs";
import { getDict } from "@/lib/i18n/server";
import { fetchPlaySeats } from "@/lib/endpoints/play";
import { getUser } from "@/lib/auth";

const CampaignLayout = async ({
  children,
  params,
}: { children: React.ReactNode; params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const [campaign, dict, seats, user] = await Promise.all([
    fetchCampaign(Number(id)),
    getDict(),
    fetchPlaySeats(Number(id)),
    getUser(),
  ]);
  const t = dict.campaigns;
  const items = [
    { label: t.overview, href: `/campaigns/${id}` },
    { label: t.updates, href: `/campaigns/${id}/updates` },
    // Players with a character here, and the DM once anyone has one
    ...(seats.length > 0 ? [{ label: t.play, href: `/campaigns/${id}/play` }] : []),
    ...(campaign && user && campaign.dm === user.id ? [{ label: t.table, href: `/campaigns/${id}/table` }] : []),
  ];

  return (
    <>
      <CampaignCrumbs id={id} name={campaign?.name || t.unnamed} />
      <div className="md:hidden">
        <TabsNav items={items} />
      </div>
      <div className="flex gap-10">
        <div className="hidden md:block">
          <SidebarNav items={items} />
        </div>
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </>
  );
};

export default CampaignLayout;
