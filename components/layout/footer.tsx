import Link from "next/link";
import { getDict } from "@/lib/i18n/server";

const Footer = async () => {
  const dict = await getDict();
  return (
    <footer className="print:hidden w-full px-3 pb-3 sm:px-4 lg:pr-6">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-chrome px-5 py-4 text-xs text-zinc-500 shadow-lg shadow-black/20">
        <p className="font-medium text-zinc-400">{dict.site.name}</p>
        {dict.site.translationNotice && (
          <p className="basis-full order-last">
            {dict.site.translationNotice.text}
          </p>
        )}
        <nav className="flex gap-6">
          <Link
            href="/rulebook"
            className="text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            {dict.site.rulebook}
          </Link>
          <Link
            href="/credits"
            className="text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            {dict.site.credits}
          </Link>
        </nav>
      </div>
    </footer>
  );
};

export default Footer;
