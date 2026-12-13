import SidebarNav, { TabsNav } from "@/components/layout/sidebarNav";
import { Group } from "@/components/ui/panel";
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
    // The table: players with a character here, and the DM always
    ...(seats.some((s) => s.isMine) || (campaign && user && campaign.dm === user.id)
      ? [{ label: t.play, href: `/campaigns/${id}/play` }]
      : []),
  ];

  return (
    <>
      <CampaignCrumbs id={id} name={campaign?.name || t.unnamed} />
      {/* The campaign as one piece: its menu and its page */}
      <Group>
        <div className="md:hidden">
          <TabsNav items={items} />
        </div>
        <div className="flex gap-10">
          <div className="hidden md:block">
            <SidebarNav items={items} />
          </div>
          <div className="flex-1 min-w-0">{children}</div>
        </div>
      </Group>
    </>
  );
};

export default CampaignLayout;
