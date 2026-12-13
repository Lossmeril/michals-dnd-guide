import { tablePage } from "./tablePage";

const TablePage = async ({ params, searchParams }: PageProps<"/campaigns/[id]/play">) => {
  const [{ id }, { open, panel }] = await Promise.all([params, searchParams]);
  return tablePage(Number(id), null, typeof open === "string" ? open : typeof panel === "string" ? panel : undefined);
};

export default TablePage;
