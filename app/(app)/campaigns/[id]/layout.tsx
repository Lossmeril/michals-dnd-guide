import { fetchCampaign } from "@/lib/endpoints/campaigns";
import { getDict } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/metadata";

// The overview and updates sit in (info) with the campaign's navigation;
// the play page fills the screen on its own
export const generateMetadata = async ({ params }: LayoutProps<"/campaigns/[id]">) => {
  const { id } = await params;
  const [campaign, dict] = await Promise.all([fetchCampaign(Number(id)), getDict()]);
  return pageMetadata({
    title: campaign?.name || dict.campaigns.campaign,
    noIndex: true,
  });
};

const CampaignRootLayout = ({ children }: LayoutProps<"/campaigns/[id]">) => children;

export default CampaignRootLayout;
