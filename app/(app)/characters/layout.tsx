import { getDict } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/metadata";

// The pages below are client components, so their title is set here
export const generateMetadata = async () =>
  pageMetadata({ title: (await getDict()).lists.characters, noIndex: true });

const CharactersLayout = ({ children }: LayoutProps<"/characters">) => children;

export default CharactersLayout;
