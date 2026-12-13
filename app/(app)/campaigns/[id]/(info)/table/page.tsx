import { redirect } from "next/navigation";

// The DM table is the Situation applet at the table now
const TablePage = async ({ params }: PageProps<"/campaigns/[id]/table">) => {
  const { id } = await params;
  redirect(`/campaigns/${id}/play?open=situation`);
};

export default TablePage;
