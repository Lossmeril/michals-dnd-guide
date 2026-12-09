import { logout } from "@/app/(auth)/actions";
import { getUser } from "@/lib/auth";
import { fetchProfile } from "@/lib/endpoints/profiles";

import { Tables } from "@/lib/types/database.types";

import Image from "next/image";
import { FaBookOpen, FaSignOutAlt } from "react-icons/fa";
import Link from "next/link";
import { buttonClass } from "./ui/button";
import { Avatar } from "./ui/avatar";
import AdminBar from "./adminBar";
import { CZECH_PUBLISHED } from "@/lib/i18n/localize";
import LangSwitch from "./langSwitch";
import { getDict } from "@/lib/i18n/server";

const Navbar = async () => {
  const [user, dict] = await Promise.all([getUser(), getDict()]);
  let profile: Tables<"profiles"> | null = null;

  if (user) {
    profile = (await fetchProfile(user.id)) as Tables<"profiles"> | null;
  }

  const link = "font-sans text-sm font-medium text-zinc-300 hover:text-white transition-colors";

  return (
    <>
      <nav className="print:hidden h-14 w-full bg-app border-b border-white/10 flex items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-6 min-w-0">
          <Link href="/" className="flex shrink-0 flex-row gap-2 items-center" aria-label={dict.site.name}>
            <Image src="/img/neidhart.webp" alt="" width={36} height={36} loading="eager" />
            {/* On phones the logo stands in for the name */}
            <span className="libre hidden md:block text-base font-bold text-zinc-100">{dict.site.name}</span>
          </Link>
          <div className="flex items-center gap-4 sm:gap-6">
            <Link href="/rulebook" title={dict.site.rulebook} className={link}>
              {/* Icons on phones, words from tablets up */}
              <FaBookOpen className="sm:hidden text-lg" aria-hidden />
              <span className="sr-only sm:not-sr-only">{dict.site.rulebook}</span>
            </Link>
            {user && (
              <>
                <Link href="/characters" className={`${link} hidden sm:block`}>
                  {dict.home.characters}
                </Link>
                <Link href="/campaigns" className={`${link} hidden sm:block`}>
                  {dict.home.campaigns}
                </Link>
              </>
            )}
          </div>
        </div>
        <div className="flex flex-row gap-3 sm:gap-5 items-center min-w-0">
          {CZECH_PUBLISHED && <LangSwitch />}
          {user && profile && (
            <>
              <Link href="/profile" className="flex flex-row gap-2 items-center text-zinc-200 hover:text-white">
                <Avatar
                  name={profile.display_name || user.email!}
                  imgSrc={profile.avatar_url ? profile.avatar_url : undefined}
                />
                <span className="hidden lg:block font-sans text-sm">{profile.display_name || user.email}</span>
              </Link>
              <form action={logout}>
                <button type="submit" title={dict.site.logOut} className={buttonClass("dark-ghost", "sm")}>
                  <FaSignOutAlt aria-hidden />
                  <span className="sr-only sm:not-sr-only">{dict.site.logOut}</span>
                </button>
              </form>
            </>
          )}
          {!user && (
            <a href="/login" className={buttonClass("light", "sm")}>
              {dict.site.logIn}
            </a>
          )}
        </div>
      </nav>
      {profile?.role === "admin" && <AdminBar />}
    </>
  );
};

export default Navbar;
