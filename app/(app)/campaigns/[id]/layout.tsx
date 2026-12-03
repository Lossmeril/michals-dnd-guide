import SidebarNav, { TabsNav } from "@/components/layout/sidebarNav";
import { fetchCampaign } from "@/lib/endpoints/campaigns";
import CampaignCrumbs from "./campaignCrumbs";
import { getDict } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/metadata";

export const generateMetadata = async ({ params }: LayoutProps<"/campaigns/[id]">) => {
  const { id } = await params;
  const [campaign, dict] = await Promise.all([fetchCampaign(Number(id)), getDict()]);
  return pageMetadata({
    title: campaign?.name || dict.campaigns.campaign,
    noIndex: true,
  });
};

const CampaignLayout = async ({
  children,
  params,
}: LayoutProps<"/campaigns/[id]">) => {
  const { id } = await params;
  const [campaign, dict] = await Promise.all([fetchCampaign(Number(id)), getDict()]);
  const t = dict.campaigns;
  const items = [
    { label: t.overview, href: `/campaigns/${id}` },
    { label: t.updates, href: `/campaigns/${id}/updates` },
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
