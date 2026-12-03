import { INDEX_SLUG } from "@/lib/rulebookNav";
import DbPage, { dbPageMetadata } from "./_dbPage";

export const generateMetadata = () => dbPageMetadata(INDEX_SLUG);

const RulebookHome = () => <DbPage slug={INDEX_SLUG} />;

export default RulebookHome;
