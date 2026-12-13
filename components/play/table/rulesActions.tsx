"use server";

// The rules applet's pages, rendered on the server with the rulebook's own
// Markdown and data blocks, and sent to the applet as ready React. The applet
// lays them out on its own paper (no embedded site, no second menu).

import RuleMarkdown from "@/components/rulebook/ruleMarkdown";
import { blockRenderer } from "@/app/rulebook/_blocks";
import { fetchBestiary } from "@/lib/endpoints/bestiary";
import { fetchRulebook } from "@/lib/endpoints/rulebook";
import { fetchRulebookNav, fetchRulebookPage } from "@/lib/endpoints/rulebookPages";
import { DICTS } from "@/lib/i18n/dictionaries";
import { getLang } from "@/lib/i18n/server";
import { INDEX_SLUG, type NavChapter } from "@/lib/rulebookNav";

// Data shortcodes that need the rulebook tables (as on the rulebook's own pages)
const NEEDS_RULEBOOK = /^::(races|backgrounds|languages|traits|weapons|classes|aspects)\b/m;
const NEEDS_BESTIARY = /^::creature\b/m;

/** The rulebook's chapters and pages, for the applet's contents */
export const rulesNav = async (): Promise<NavChapter[]> => fetchRulebookNav();

/** One page: its title and its rendered content; null when there's no such page */
export const rulesPage = async (slug: string): Promise<{ slug: string; title: string; body: React.ReactNode } | null> => {
  const page = await fetchRulebookPage(slug || INDEX_SLUG);
  if (!page) return null;
  const [nav, rb, bestiary, lang] = await Promise.all([
    fetchRulebookNav(),
    NEEDS_RULEBOOK.test(page.content) ? fetchRulebook() : null,
    NEEDS_BESTIARY.test(page.content) ? fetchBestiary() : null,
    getLang(),
  ]);
  return {
    slug: page.slug,
    title: page.title,
    body: (
      <>
        {page.intro && <div className="applet-intro">{page.intro}</div>}
        <RuleMarkdown content={page.content} lang={lang} renderBlock={blockRenderer(rb, nav, DICTS[lang], { bestiary, lang })} />
      </>
    ),
  };
};
