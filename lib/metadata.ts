// Page titles and link previews (Discord, Messenger, search results)

import type { Metadata } from "next";
import { getDict } from "@/lib/i18n/server";
import { siteUrl } from "@/lib/siteUrl";

/** For links to pages with no picture of their own */
const SHARE_IMAGE = { url: "/img/share.jpg", width: 1200, height: 630 };

type PageMetadata = {
  /** Left out: the site's name */
  title?: string;
  /** Left out: what the site is */
  description?: string | null;
  image?: string | null;
  /** A tall picture: shown small beside the text rather than cropped wide */
  portrait?: boolean;
  /** Pages behind the login stay out of search engines */
  noIndex?: boolean;
  /** The link preview's title when it differs from the tab's */
  shareTitle?: string;
};

export const pageMetadata = async ({
  title,
  description,
  image,
  portrait = false,
  noIndex = false,
  shareTitle,
}: PageMetadata = {}): Promise<Metadata> => {
  const [dict, base] = await Promise.all([getDict(), siteUrl()]);
  const { name } = dict.site;
  const text = description || dict.site.description;
  const preview = {
    title: shareTitle ?? title ?? name,
    description: text,
    images: [image ? { url: image } : SHARE_IMAGE],
  };
  return {
    metadataBase: new URL(base),
    title: { absolute: title && title !== name ? `${title} · ${name}` : name },
    description: text,
    openGraph: {
      ...preview,
      type: "website",
      siteName: name,
      locale: dict.lang === "cs" ? "cs_CZ" : "en_GB",
    },
    twitter: { ...preview, card: image && portrait ? "summary" : "summary_large_image" },
    robots: noIndex ? { index: false, follow: false } : undefined,
  };
};

/** Cuts at a word, about as much as search engines and chats show */
export const shorten = (text: string, max = 200) => {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > 0 ? space : max).replace(/[\s,;:.–—-]+$/, "")}…`;
};
