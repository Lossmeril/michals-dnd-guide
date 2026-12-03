import { getDict } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/metadata";

// The pages below are client components, so their title is set here
export const generateMetadata = async () =>
  pageMetadata({ title: (await getDict()).campaigns.campaigns, noIndex: true });

const CampaignsLayout = ({ children }: LayoutProps<"/campaigns">) => children;

export default CampaignsLayout;
