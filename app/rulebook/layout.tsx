import SidebarNav, { MobileNav } from "@/components/layout/sidebarNav";
import Alert from "@/components/ui/alert";
import { getDict } from "@/lib/i18n/server";
import { fetchRulebookNav } from "@/lib/endpoints/rulebookPages";
import { hrefOf } from "@/lib/rulebookNav";

// Readable without an account: the rulebook tables are public
const RulebookLayout = async ({ children }: LayoutProps<"/rulebook">) => {
  const [nav, dict] = await Promise.all([fetchRulebookNav(), getDict()]);
  const notice = dict.site.translationNotice;
  const items = nav.map((chapter) => ({
    label: chapter.title,
    items: chapter.pages.map((p) => ({
      label: p.title,
      href: hrefOf(p.slug),
    })),
  }));
  return (
    <div className="flex gap-6">
      <div className="hidden lg:block print:hidden">
        <SidebarNav items={items} />
      </div>
      <div className="flex-1 min-w-0 max-w-4xl">
        {/* On phones and tablets the contents fold into a card above the page */}
        <div className="lg:hidden print:hidden">
          <MobileNav items={items} label={dict.site.rulebookContents} />
        </div>
        <article className="paper parchment-top rounded-2xl p-5 sm:p-8 lg:p-12 shadow-xl shadow-black/40">
          {notice && (
            <Alert kind="warning" className="print:hidden">
              <strong>{notice.title}.</strong> {notice.text}
            </Alert>
          )}
          {children}
        </article>
      </div>
    </div>
  );
};

export default RulebookLayout;
