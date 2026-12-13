import { tablePage } from "../tablePage";

// The table with this character open: its journal and applets; its player plays it
// here, the DM can open any of them
const SeatPage = async ({ params, searchParams }: PageProps<"/campaigns/[id]/play/[characterId]">) => {
  const [{ id, characterId }, { open, panel }] = await Promise.all([params, searchParams]);
  return tablePage(Number(id), Number(characterId), typeof open === "string" ? open : typeof panel === "string" ? panel : undefined);
};

export default SeatPage;
