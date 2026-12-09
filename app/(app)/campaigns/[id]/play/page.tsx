import { redirect } from "next/navigation";
import { fetchPlaySeats } from "@/lib/endpoints/play";

// /campaigns/7/play opens the user's own character there, or the first one for the DM
const PlayRedirect = async ({ params }: PageProps<"/campaigns/[id]/play">) => {
  const { id } = await params;
  const seats = await fetchPlaySeats(Number(id));
  const seat = seats.find((s) => s.isMine) ?? seats[0];
  redirect(seat ? `/campaigns/${id}/play/${seat.characterId}` : `/campaigns/${id}`);
};

export default PlayRedirect;
