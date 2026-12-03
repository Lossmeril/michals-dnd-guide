// A rulebook page's Markdown boiled down to a link preview

import type { Lang } from "@/lib/i18n/localize";

/** The page's wide header picture; side and inline ones crop badly in a preview */
export const headerImage = (content: string) =>
  content
    .match(/^::image\{[^}]*\}/gm)
    ?.find((tag) => tag.includes('layout="header"'))
    ?.match(/\bsrc="([^"]+)"/)?.[1];

/**
 * The opening paragraphs as plain text. Notes, cards, examples, tables,
 * headings and data blocks are skipped; `resources` names `:body` and co.
 */
export const openingText = (
  content: string,
  lang: Lang,
  resources: Record<string, string>,
) => {
  const text: string[] = [];
  const open: boolean[] = []; // containers we're in: is its text kept?
  let fenced = false;
  for (const raw of content.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    if (/^:{3,}$/.test(line)) {
      open.pop();
      continue;
    }
    const container = line.match(/^:{3,}([a-zA-Z]+)/);
    if (container) {
      open.push(container[1] === lang);
      continue;
    }
    if (open.includes(false)) continue;
    if (/^(#|\||::|>|!\[|---)/.test(line)) continue;
    text.push(line.replace(/^([-*]|\d+\.)\s+/, ""));
    if (text.join(" ").length > 400) break;
  }
  return text
    .join(" ")
    .replace(/:roll\[[^\]]*\]/g, "")
    .replace(/:(\w+)\[([^\]]*)\]/g, "$2")
    .replace(/(^|[^\w:]):([a-z]+)\b/g, (all, before, name) =>
      resources[name] ? before + resources[name] : all,
    )
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*+|`/g, "")
    .replace(/&mdash;/g, "—")
    .replace(/\s+/g, " ")
    .trim();
};
