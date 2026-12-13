import { notFound, redirect } from "next/navigation";
import Breadcrumbs from "@/components/ui/breadcrumbs";
import { canRunCampaigns, isAdmin, requireUser } from "@/lib/auth";
import { fetchAdventure, fetchDmTables } from "@/lib/endpoints/wiki";
import { getDict } from "@/lib/i18n/server";
import AdventureEditor from "./adventureEditor";

const AdventurePage = async ({ params, searchParams }: PageProps<"/adventures/[id]">) => {
  const user = await requireUser();
  if (!(await canRunCampaigns())) redirect("/campaigns");
  const { id } = await params;
  const { entry } = await searchParams;
  const [adventure, tables, dict] = await Promise.all([fetchAdventure(Number(id)), fetchDmTables(), getDict()]);
  // Only its DM edits it (an admin may open it too)
  if (!adventure || (adventure.dm !== user.id && !(await isAdmin()))) notFound();

  return (
    <>
      <Breadcrumbs items={[{ label: dict.adventures.title, href: "/adventures" }, { label: adventure.name }]} />
      <AdventureEditor
        adventure={adventure}
        tables={tables}
        initialEntry={typeof entry === "string" && entry ? Number(entry) : null}
      />
    </>
  );
};

export default AdventurePage;
