// A perk's text: Markdown, with the game terms in bold and the resource
// shortcodes (:soul, :material) in their colours

import type { Nodes, Parent, Root } from "mdast";
import Markdown, { type Components } from "react-markdown";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import { twMerge } from "tailwind-merge";
import remarkRulebook from "@/components/rulebook/remarkRulebook";
import { useDict } from "@/lib/i18n/client";
import type { Dict } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/localize";
import { splitGameTerms } from "@/lib/rules/gameTerms";
import { ResourceName, type ResourceKey } from "./resources";
import { InlineCost } from "./perkMeta";

const boldTerms = (node: Nodes, lang: Lang) => {
  // Already bold, or the italic name of a skill or another perk
  if (!("children" in node) || node.type === "strong" || node.type === "emphasis")
    return;
  const parent = node as Parent;
  parent.children = (parent.children as Nodes[]).flatMap((child): Nodes[] => {
    if (child.type !== "text") {
      boldTerms(child, lang);
      return [child];
    }
    return splitGameTerms(child.value, lang)
      .map((value, i): Nodes =>
        i % 2
          ? { type: "strong", children: [{ type: "text", value }] }
          : { type: "text", value },
      )
      .filter((n) => n.type !== "text" || n.value);
  }) as Parent["children"];
};

const remarkGameTerms =
  ({ lang }: { lang: Lang }) =>
  (tree: Root) =>
    boldTerms(tree, lang);

type P = { children?: React.ReactNode; notation?: string };

const componentsFor = (t: Dict): Components => {
  const resource = (r: ResourceKey) =>
    function Resource({ children }: P) {
      const name =
        r === "coin" ? t.rulebook.coins : r === "material" ? t.rulebook.material : t.resources[r];
      return <ResourceName r={r}>{children || name}</ResourceName>;
    };
  const custom: Record<string, React.FC<P>> = {
    "rb-body": resource("body"),
    "rb-soul": resource("soul"),
    "rb-charisma": resource("charisma"),
    "rb-coins": resource("coin"),
    "rb-material": resource("material"),
    // A second price inside the text, as in the book
    "rb-cost": InlineCost as React.FC<P>,
    // No die icons on the small cards
    "rb-dice": ({ notation }) => <>{notation}</>,
  };
  return custom as unknown as Components;
};

const RuleText: React.FC<{
  text: string;
  /** One run of text without lists or paragraphs, for clamped previews */
  inline?: boolean;
  className?: string;
}> = ({ text, inline = false, className }) => {
  const t = useDict();
  const components = componentsFor(t);
  const source = inline
    ? text.replace(/^\s*[-*]\s+/gm, "").replace(/\s*\n+\s*/g, " ")
    : // Every line is its own paragraph, with a little space under it; list items stay a list
      text.replace(/([^\n])\n(?![ \t]*(?:[-*+]|\d+[.)])[ \t])(?=[^\n])/g, "$1\n\n");
  const content = (
    <Markdown
      remarkPlugins={[
        remarkGfm,
        remarkDirective,
        [remarkRulebook, { lang: t.lang }],
        [remarkGameTerms, { lang: t.lang }],
      ]}
      components={
        inline ? { ...components, p: ({ children }) => <>{children}</> } : components
      }
    >
      {source}
    </Markdown>
  );
  // A span, so inline text can sit inside a paragraph
  return inline ? (
    <span className={className}>{content}</span>
  ) : (
    <div
      className={twMerge(
        "[&>*:not(:last-child)]:mb-1.5 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_strong]:font-bold",
        className,
      )}
    >
      {content}
    </div>
  );
};

export default RuleText;
