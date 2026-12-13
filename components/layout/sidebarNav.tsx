"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { twMerge } from "tailwind-merge";
import { cardClass } from "@/components/ui/panel";

export interface SidebarNavItem {
  label: string;
  /** Omit for a heading that only groups its items */
  href?: string;
  /** Nested links, e.g. sections of a rulebook chapter */
  items?: SidebarNavItem[];
}

const NavList: React.FC<{ items: SidebarNavItem[] }> = ({ items }) => {
  const pathname = usePathname();

  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => (
        <li key={item.href ?? item.label}>
          {!item.href ? (
            <p className="px-3 pt-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {item.label}
            </p>
          ) : (
            <Link
              href={item.href}
              className={twMerge(
                "block rounded-lg px-3 py-1.5 text-sm text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100",
                pathname === item.href && "bg-zinc-800 font-medium text-zinc-100",
              )}
            >
              {item.label}
            </Link>
          )}
          {item.items && (
            <div className="ml-3 border-l border-line pl-1">
              <NavList items={item.items} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
};

const SidebarNav: React.FC<{ items: SidebarNavItem[] }> = ({ items }) => (
  <nav className={twMerge(cardClass, "sticky top-6 self-start w-56 shrink-0 max-h-[calc(100dvh-3rem)] overflow-y-auto p-2")}>
    <NavList items={items} />
  </nav>
);

export default SidebarNav;

/** The same list folded into a dropdown, for phones where the sidebar doesn't fit */
export const MobileNav: React.FC<{ items: SidebarNavItem[]; label: string }> = ({
  items,
  label,
}) => {
  // A new key on every page closes the dropdown after a link is followed
  const pathname = usePathname();
  return (
    <details
      key={pathname}
      className={twMerge(cardClass, "group mb-6")}
    >
      <summary className="flex items-center justify-between cursor-pointer list-none px-4 py-3 font-medium text-zinc-100">
        {label}
        <span aria-hidden className="transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <div className="max-h-[60vh] overflow-y-auto p-2 border-t border-line">
        <NavList items={items} />
      </div>
    </details>
  );
};

/** A short list as a row of tabs, for phones */
export const TabsNav: React.FC<{ items: SidebarNavItem[] }> = ({ items }) => {
  const pathname = usePathname();
  return (
    <nav className={twMerge(cardClass, "mb-6 flex gap-1 overflow-x-auto p-1 text-sm")}>
      {items.map((item) =>
        item.href ? (
          <Link
            key={item.href}
            href={item.href}
            className={twMerge(
              "shrink-0 rounded-xl px-3 py-1.5 text-zinc-400 hover:text-zinc-100",
              pathname === item.href && "bg-zinc-800 font-medium text-zinc-100",
            )}
          >
            {item.label}
          </Link>
        ) : null,
      )}
    </nav>
  );
};
