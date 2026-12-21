import AssetEditor from "../../../_character/assetEditor";

/** The DM adds (`new`) or changes a companion, unit, network, organization or ritual item */
const RetinuePage = async ({ params }: PageProps<"/characters/[id]/retinue/[asset]">) => {
  const { id, asset } = await params;
  return <AssetEditor characterId={Number(id)} assetId={asset === "new" ? null : Number(asset)} />;
};

export default RetinuePage;
