"use client";

import Link from "next/link";
import { Fragment } from "react";
import { twMerge } from "tailwind-merge";
import { useDict } from "@/lib/i18n/client";

export interface Crumb {
  /** A node, so a name still loading can show a skeleton */
  label: React.ReactNode;
  /** Omit for the current page */
  href?: string;
}

interface BreadcrumbsProps {
  /** From the top down; the last one is the current page */
  items: Crumb[];
  /** Start the trail with Home */
  home?: boolean;
  className?: string;
}

/** "Home › Characters › Zara" above a page's title */
const Breadcrumbs: React.FC<BreadcrumbsProps> = ({
  items,
  home = true,
  className,
}) => {
  const dict = useDict();
  const crumbs = home ? [{ label: dict.site.home, href: "/" }, ...items] : items;

  return (
    <nav aria-label={dict.ui.breadcrumb} className={twMerge("mt-2 mb-4 pt-1 text-sm", className)}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {crumbs.map((crumb, i) => {
          const current = i === crumbs.length - 1;
          return (
            <Fragment key={i}>
              {i > 0 && (
                <li aria-hidden className="text-zinc-600 select-none in-[.paper]:text-dnd-gold">
                  ›
                </li>
              )}
              <li className="min-w-0">
                {crumb.href && !current ? (
                  <Link
                    href={crumb.href}
                    className="text-zinc-400 hover:text-zinc-100 in-[.paper]:text-dnd-red in-[.paper]:hover:text-dnd-red-dark in-[.paper]:hover:underline decoration-dotted underline-offset-2"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    aria-current={current ? "page" : undefined}
                    className="font-medium text-zinc-100 truncate in-[.paper]:font-bold in-[.paper]:text-dnd-ink"
                  >
                    {crumb.label}
                  </span>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumbs;
