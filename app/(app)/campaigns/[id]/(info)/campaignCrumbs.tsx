"use client";

import { usePathname } from "next/navigation";
import Breadcrumbs from "@/components/ui/breadcrumbs";
import { useDict } from "@/lib/i18n/client";

/** Home › Campaigns › Name, plus the subpage (Updates, DM table) */
const CampaignCrumbs: React.FC<{ id: string; name: string }> = ({
  id,
  name,
}) => {
  const t = useDict().campaigns;
  const base = `/campaigns/${id}`;
  const path = usePathname();
  const sub = path === `${base}/updates` ? t.updates : path === `${base}/table` ? t.table : null;

  return (
    <Breadcrumbs
      items={[
        { label: t.campaigns, href: "/campaigns" },
        { label: name, href: base },
        ...(sub ? [{ label: sub }] : []),
      ]}
    />
  );
};

export default CampaignCrumbs;
