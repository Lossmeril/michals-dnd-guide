import { requireAdmin } from "@/lib/auth";
import { pageMetadata } from "@/lib/metadata";

export const generateMetadata = () => pageMetadata({ title: "Admin", noIndex: true });

// Only admins edit the rulebook; everyone else is sent home
const AdminLayout = async ({ children }: LayoutProps<"/admin">) => {
  await requireAdmin();
  return children;
};

export default AdminLayout;
