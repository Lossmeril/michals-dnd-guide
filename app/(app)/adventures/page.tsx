import { redirect } from "next/navigation";
import Breadcrumbs from "@/components/ui/breadcrumbs";
import Card, { CardGrid } from "@/components/ui/card";
import { Heading } from "@/components/ui/typography";
import { canRunCampaigns, requireUser } from "@/lib/auth";
import { fetchMyAdventures } from "@/lib/endpoints/wiki";
import { getDict } from "@/lib/i18n/server";
import NewAdventure from "./newAdventure";

// The DM's adventures: each a named story with an icon, holding the wiki
// entries the DM shares with the characters as they learn things.
const AdventuresPage = async () => {
  await requireUser();
  if (!(await canRunCampaigns())) redirect("/campaigns");
  const [adventures, dict] = await Promise.all([fetchMyAdventures(), getDict()]);
  const t = dict.adventures;

  return (
    <>
      <Breadcrumbs items={[{ label: t.title }]} />
      <Heading level={1}>{t.title}</Heading>
      <p className="mb-6 max-w-2xl text-sm text-zinc-400">{t.intro}</p>
      <NewAdventure />
      <CardGrid empty={t.none} className="mt-6 lg:grid-cols-4">
        {adventures.map((a) => (
          <Card
            key={a.id}
            title={a.name}
            subtitle={t.entryCount(a.entryCount)}
            imageUrl={a.icon_url}
            imageClassName="object-contain p-6"
            link={`/adventures/${a.id}`}
          />
        ))}
      </CardGrid>
    </>
  );
};

export default AdventuresPage;
