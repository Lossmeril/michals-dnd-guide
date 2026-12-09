import Link from "next/link";
import { getDict } from "@/lib/i18n/server";

const Footer = async () => {
  const dict = await getDict();
  return (
    <footer className="print:hidden w-full bg-app border-t border-white/10 px-4 sm:px-6 py-5 font-sans text-xs text-zinc-500 flex flex-wrap items-center justify-between gap-2">
      <p className="libre text-zinc-400">{dict.site.name}</p>
      {dict.site.translationNotice && (
        <p className="basis-full order-last">
          {dict.site.translationNotice.text}
        </p>
      )}
      <nav className="flex gap-6">
        <Link href="/rulebook" className="text-zinc-400 hover:text-zinc-100 transition-colors">
          {dict.site.rulebook}
        </Link>
        <Link href="/credits" className="text-zinc-400 hover:text-zinc-100 transition-colors">
          {dict.site.credits}
        </Link>
      </nav>
    </footer>
  );
};

export default Footer;
