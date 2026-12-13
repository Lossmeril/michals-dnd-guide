"use client";

// The app's menu: a sidebar that collapses to icons, remembered in a cookie so
// the server draws it the same way. On phones it's a top bar whose button
// opens the menu over the page. No width animation: it snaps.

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  FaAnglesLeft,
  FaAnglesRight,
  FaArrowRightFromBracket,
  FaBars,
  FaBookOpen,
  FaHouse,
  FaMapLocationDot,
  FaScroll,
  FaScrewdriverWrench,
  FaUsers,
  FaXmark,
} from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { cardClass } from "@/components/ui/panel";
import { logout } from "@/app/(auth)/actions";
import { useDict } from "@/lib/i18n/client";
import { Avatar } from "../ui/avatar";
import { buttonClass } from "../ui/button";
import LangSwitch from "../langSwitch";
import { ModeToggle } from "@/components/game/appearancePicker";

export const SIDEBAR_COOKIE = "sidebar";

// The admin pages, in the dashboard's order
export const ADMIN_LINKS = [
  { label: "Dashboard", href: "/admin" },
  { label: "Rulebook pages", href: "/admin/rulebook" },
  { label: "Races", href: "/admin/races" },
  { label: "Classes", href: "/admin/classes" },
  { label: "Perks and spells", href: "/admin/perks" },
  { label: "Aspects", href: "/admin/perks?kind=aspect" },
  { label: "Backgrounds", href: "/admin/backgrounds" },
  { label: "Items", href: "/admin/items" },
  { label: "Languages", href: "/admin/languages" },
  { label: "Bestiary", href: "/admin/bestiary" },
  { label: "Traits", href: "/admin/traits" },
  { label: "Credits", href: "/admin/credits" },
  { label: "Users", href: "/admin/users" },
] as const;

type Props = {
  user: { name: string; avatar?: string } | null;
  isAdmin: boolean;
  /** A DM (or an admin): their adventures and wiki */
  isDm: boolean;
  showLangSwitch: boolean;
  collapsed: boolean;
};

const useActive = () => {
  const pathname = usePathname();
  return (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href.split("?")[0]));
};

const Item: React.FC<{
  href: string;
  icon: React.ReactNode;
  label: string;
  collapsed: boolean;
  onNavigate?: () => void;
}> = ({ href, icon, label, collapsed, onNavigate }) => {
  const active = useActive()(href);
  return (
    <Link
      href={href}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={twMerge(
        "flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm font-medium text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100",
        active && "bg-zinc-800 text-zinc-100",
        collapsed && "justify-center px-0",
      )}
    >
      <span className="shrink-0 text-base">{icon}</span>
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );
};

/** Admin links; Perks and Aspects share a page, told apart by ?kind */
const AdminLinks: React.FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const pathname = usePathname();
  const kind = useSearchParams().get("kind");
  const active = (href: string) => {
    const [path, query] = href.split("?");
    if (path === "/admin") return pathname === path;
    if (!pathname.startsWith(path)) return false;
    const wanted = new URLSearchParams(query).get("kind");
    return path === "/admin/perks" ? wanted === (kind === "aspect" ? "aspect" : null) : true;
  };
  return (
    <ul className="flex flex-col">
      {ADMIN_LINKS.map(({ label, href }) => (
        <li key={href}>
          <Link
            href={href}
            onClick={onNavigate}
            className={twMerge(
              "block rounded-md px-2.5 py-1 text-xs text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-100",
              active(href) && "text-zinc-100",
            )}
          >
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
};

const Menu: React.FC<Props & { onToggle?: () => void; onNavigate?: () => void }> = ({
  user,
  isAdmin,
  isDm,
  showLangSwitch,
  collapsed,
  onToggle,
  onNavigate,
}) => {
  const dict = useDict();
  const s = dict.site;
  return (
    <div className="flex h-full flex-col gap-4 p-3 font-sans">
      <div className={twMerge("flex items-center gap-2", collapsed && "flex-col")}>
        <Link href="/" onClick={onNavigate} className="flex min-w-0 items-center gap-2" aria-label={s.name}>
          <Image src="/img/neidhart.webp" alt="" width={32} height={32} loading="eager" />
          {!collapsed && <span className="truncate text-sm font-semibold text-zinc-100">{s.name}</span>}
        </Link>
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            title={collapsed ? s.expand : s.collapse}
            aria-label={collapsed ? s.expand : s.collapse}
            className={twMerge(buttonClass("dark-ghost", "icon"), !collapsed && "ml-auto")}
          >
            {collapsed ? <FaAnglesRight /> : <FaAnglesLeft />}
          </button>
        )}
      </div>

      <nav className="flex flex-col gap-1" aria-label={s.menu}>
        <Item href="/" icon={<FaHouse />} label={s.home} collapsed={collapsed} onNavigate={onNavigate} />
        <Item href="/rulebook" icon={<FaBookOpen />} label={s.rulebook} collapsed={collapsed} onNavigate={onNavigate} />
        {user && (
          <>
            <Item href="/characters" icon={<FaUsers />} label={dict.home.characters} collapsed={collapsed} onNavigate={onNavigate} />
            <Item href="/campaigns" icon={<FaMapLocationDot />} label={dict.home.campaigns} collapsed={collapsed} onNavigate={onNavigate} />
            {isDm && <Item href="/adventures" icon={<FaScroll />} label={dict.adventures.nav} collapsed={collapsed} onNavigate={onNavigate} />}
          </>
        )}
      </nav>

      {isAdmin &&
        (collapsed ? (
          <Item href="/admin" icon={<FaScrewdriverWrench />} label={s.admin} collapsed onNavigate={onNavigate} />
        ) : (
          <div className="min-h-0 overflow-y-auto">
            <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">{s.admin}</p>
            <Suspense fallback={null}>
              <AdminLinks onNavigate={onNavigate} />
            </Suspense>
          </div>
        ))}

      <div className="mt-auto flex flex-col gap-2 border-t border-line pt-3">
        <div className={twMerge("flex items-center gap-2", collapsed ? "flex-col" : "px-1")}>
          {showLangSwitch && <LangSwitch vertical={collapsed} />}
          <ModeToggle className={collapsed ? "" : "ml-auto"} />
        </div>
        {user ? (
          <>
            <Link
              href="/profile"
              onClick={onNavigate}
              title={collapsed ? user.name : undefined}
              className={twMerge(
                "flex items-center gap-2 rounded-lg p-1.5 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100",
                collapsed && "justify-center",
              )}
            >
              <Avatar name={user.name} imgSrc={user.avatar} />
              {!collapsed && <span className="truncate">{user.name}</span>}
            </Link>
            <form action={logout}>
              <button
                type="submit"
                title={s.logOut}
                className={twMerge(buttonClass("dark-ghost", "sm"), "w-full", collapsed ? "px-0" : "justify-start px-2.5")}
              >
                <FaArrowRightFromBracket aria-hidden />
                {collapsed ? <span className="sr-only">{s.logOut}</span> : s.logOut}
              </button>
            </form>
          </>
        ) : (
          <a href="/login" className={buttonClass("light", "sm", "w-full")}>
            {s.logIn}
          </a>
        )}
      </div>
    </div>
  );
};

const AppSidebar: React.FC<Props> = (props) => {
  const [collapsed, setCollapsed] = useState(props.collapsed);
  const [open, setOpen] = useState(false);
  const dict = useDict();
  const s = dict.site;
  const close = dict.ui.close;

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <>
      {/* Tablets and up: a card that stays in place beside the page */}
      <aside
        className={twMerge(
          "print:hidden sticky top-0 hidden h-screen shrink-0 py-3 pl-3 md:block",
          collapsed ? "w-[4.75rem]" : "w-[15.75rem]",
        )}
      >
        <div className={twMerge(cardClass, "h-full overflow-hidden bg-chrome")}>
          <Menu {...props} collapsed={collapsed} onToggle={toggle} />
        </div>
      </aside>

      {/* Phones: a top bar, and the menu over the page */}
      <div className="print:hidden sticky top-0 z-40 flex h-12 items-center justify-between border-b border-line bg-app px-3 md:hidden">
        <Link href="/" className="flex items-center gap-2" aria-label={s.name}>
          <Image src="/img/neidhart.webp" alt="" width={28} height={28} />
          <span className="text-sm font-semibold text-zinc-100">{s.name}</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={s.menu}
          aria-expanded={open}
          className={buttonClass("dark-ghost", "icon")}
        >
          <FaBars />
        </button>
      </div>
      {open && (
        <div className="print:hidden fixed inset-0 z-50 md:hidden">
          <button type="button" aria-label={close} onClick={() => setOpen(false)} className="absolute inset-0 h-full w-full rounded-none bg-black/70 p-0 hover:bg-black/70" />
          <aside className="absolute inset-y-2 left-2 w-72 max-w-[85vw] overflow-hidden rounded-2xl border border-line bg-app shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={close}
              className={twMerge(buttonClass("dark-ghost", "icon"), "absolute right-3 top-3")}
            >
              <FaXmark />
            </button>
            <Menu {...props} collapsed={false} onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
    </>
  );
};

export default AppSidebar;
