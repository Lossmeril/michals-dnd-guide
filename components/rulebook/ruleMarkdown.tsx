// Renders a rulebook page's Markdown. Works on the server (the rulebook) and
// in the browser (the admin editor's preview).

import Link from "next/link";
import Markdown, { type Components } from "react-markdown";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import { DiceNotation, parseRoll, RolledDice } from "@/components/ui/dice";
import { twMerge } from "tailwind-merge";
import ExampleCard from "@/components/ui/exampleCard";
import { ResourceName, type ResourceKey } from "@/components/game/resources";
import StatBlock from "@/components/game/statBlock";
import { InlineCost } from "@/components/game/perkMeta";
import StatBlockCard from "@/components/game/statBlocks";
import { isStatBlockKind, parseStatBlock } from "@/lib/rules/statBlocks";
import { DICTS } from "@/lib/i18n/dictionaries";
import { DEFAULT_LANG, type Lang } from "@/lib/i18n/localize";
import { tableClasses } from "@/components/ui/dataTable";
import { panelClass } from "@/components/ui/panel";
import { Overline } from "@/components/ui/typography";
import { hrefOf, slugify } from "@/lib/rulebookNav";
import {
  FamousCharacter,
  FamousGrid,
  Formula,
  type ImageLayout,
  Note,
  RuleCard,
  RuleImage,
  RuleVideo,
} from "./elements";
import remarkRulebook from "./remarkRulebook";

/** Fills a data shortcode like ::races; the page decides what goes there */
export type RenderBlock = (
  name: string,
  props: Record<string, string>,
) => React.ReactNode;

type P = Record<string, string | undefined> & { children?: React.ReactNode };

const num = (v: string | undefined) => (v ? Number(v) || 0 : 0);

/** A placeholder for data blocks the preview can't load */
const BlockPlaceholder: React.FC<{ name: string; lang: Lang }> = ({ name, lang }) => (
  <div className="clear-both my-6 p-4 border-2 border-dashed border-dnd-gold rounded-lg text-center text-sm text-dnd-ink/70">
    {DICTS[lang].rulebook.placeholder(name)}
  </div>
);

/** Rulebook links are written as just the slug: [Scars](scars) */
const href = (to = "") => {
  if (/^([a-z]+:|\/|#)/i.test(to)) return to;
  const [slug, hash] = to.split("#");
  return hrefOf(slug) + (hash ? `#${hash}` : "");
};

type HastNode = { type: string; value?: string; children?: HastNode[] };
const hastText = (n?: HastNode): string =>
  n ? (n.value ?? (n.children ?? []).map(hastText).join("")) : "";


const pluginsFor = (lang: Lang) => [
  remarkGfm,
  remarkDirective,
  [remarkRulebook, { lang }] as const,
] as Parameters<typeof Markdown>[0]["remarkPlugins"];

const buildComponents = (lang: Lang, renderBlock?: RenderBlock): Components => {
  const plugins = pluginsFor(lang);
  const t = DICTS[lang];
  const resource = (r: ResourceKey) =>
    function Resource({ children }: P) {
      const name =
        r === "coin" ? t.rulebook.coins : r === "material" ? t.rulebook.material : t.resources[r];
      return <ResourceName r={r}>{children || name}</ResourceName>;
    };
  const block = (name: string) =>
    function DataBlock(all: P & { node?: unknown }) {
      // The rest are the shortcode's attributes, e.g. rank="basic"
      const props = Object.fromEntries(
        Object.entries(all).filter(
          (e): e is [string, string] =>
            e[0] !== "children" && e[0] !== "node" && typeof e[1] === "string",
        ),
      );
      return (
        renderBlock?.(name, props) ?? (
          <BlockPlaceholder name={name} lang={lang} />
        )
      );
    };

  const custom: Record<string, React.FC<P>> = {
    "rb-body": resource("body"),
    "rb-soul": resource("soul"),
    "rb-charisma": resource("charisma"),
    "rb-coins": resource("coin"),
    "rb-material": resource("material"),
    "rb-dice": ({ notation }) => <DiceNotation text={notation ?? ""} />,
    "rb-roll": ({ roll }) => {
      const rolls = parseRoll(roll ?? "");
      return rolls ? (
        <RolledDice rolls={rolls} />
      ) : (
        <span className="text-dnd-red">:roll[{roll}]?</span>
      );
    },
    "rb-image": ({ src, alt, layout, caption, width, height, align }) =>
      src ? (
        <RuleImage
          src={src}
          alt={alt}
          layout={layout as ImageLayout}
          caption={caption}
          width={width}
          height={height}
          align={align}
        />
      ) : null,
    "rb-video": ({ src, title, caption, width, poster }) =>
      src ? (
        <RuleVideo src={src} title={title} caption={caption} width={width} poster={poster} />
      ) : null,
    "rb-formula": ({ children }) => <Formula>{children}</Formula>,
    "rb-stat": ({ r, base, bonus, exhausted, scarred }) =>
      r === "body" || r === "soul" || r === "charisma" ? (
        <StatBlock
          resource={r}
          base={num(base)}
          bonus={num(bonus)}
          exhausted={num(exhausted)}
          scarred={num(scarred)}
          name={t.resources[r]}
        />
      ) : null,
    "rb-stats": ({ title, children }) => (
      <div
        className={`${panelClass} clear-both flex flex-col gap-2 my-6 p-4 shadow-none`}
      >
        {title && <Overline className="mb-0">{title}</Overline>}
        {children}
      </div>
    ),
    // :::example[Title]{portrait="…" image="…"}: a small portrait top-left, a large picture in the footer
    "rb-example": ({ title, portrait, image, eyebrow, stacked, children }) => (
      <ExampleCard
        title={title}
        portrait={portrait}
        image={image}
        eyebrow={eyebrow ?? t.rulebook.example}
        className={stacked ? "my-0" : undefined}
      >
        {children}
      </ExampleCard>
    ),
    // :::tip[Title]{portrait="…" image="…"}: the DM's advice, the same card in yellow
    "rb-tip": ({ title, portrait, image, children }) => (
      <ExampleCard tone="tip" title={title} portrait={portrait} image={image} eyebrow={t.perk.tip}>
        {children}
      </ExampleCard>
    ),
    "rb-cost": ({ amount, resource, unit }) => <InlineCost amount={amount} resource={resource} unit={unit} />,
    "rb-note": ({ title, children }) => <Note title={title}>{children}</Note>,
    "rb-cards": ({ children, cols }) => (
      <div
        className={twMerge(
          "clear-both grid grid-cols-1 gap-4 my-6",
          cols === "3" ? "items-stretch" : "items-start",
          cols === "2" && "md:grid-cols-2",
          cols === "3" && "md:grid-cols-2 xl:grid-cols-3",
        )}
      >
        {children}
      </div>
    ),
    "rb-card": ({ title, subtitle, image, id, children }) => (
      <RuleCard title={title} subtitle={subtitle} image={image} id={id}>
        {children}
      </RuleCard>
    ),
    "rb-famous": ({ children }) => <FamousGrid>{children}</FamousGrid>,
    "rb-character": ({ title, image, from, classes, align, children }) => (
      <FamousCharacter
        name={title}
        image={image}
        from={from}
        classes={classes}
        align={align}
      >
        {children}
      </FamousCharacter>
    ),
    "rb-statblock": ({ kind, source, wide }) => {
      if (!isStatBlockKind(kind)) return null;
      // Field values and sections are Markdown with the same shortcodes
      const md = (text: string, inline?: boolean) => (
        <Markdown
          remarkPlugins={plugins}
          components={
            inline
              ? { ...components, p: ({ children }) => <>{children}</> }
              : components
          }
        >
          {text}
        </Markdown>
      );
      return (
        <StatBlockCard
          data={parseStatBlock(kind, source ?? "", lang)}
          md={md}
          wide={!!wide}
          lang={lang}
        />
      );
    },
    "rb-unknown": ({ name }) => (
      <p className="text-sm text-dnd-red">
        {DICTS[lang].rulebook.unknownShortcode(name ?? "")}
      </p>
    ),
    ...Object.fromEntries(
      [
        "races",
        "backgrounds",
        "languages",
        "traits",
        "weapons",
        "armour",
        "aspects",
        "classes",
        "creature",
        "chapters",
        "travel-calculator",
      ].map((name) => [`rb-${name}`, block(name)]),
    ),
  };

  const components: Components = {
    // Headings get ids, so [Initiative](dice#initiative) can link to them
    // "## Zkouška dovednosti {#skill-check}" keeps the English anchor
    h2: ({ node, id, children }) => (
      <h2 id={id ?? slugify(hastText(node))} className="scroll-mt-8">
        {children}
      </h2>
    ),
    h3: ({ node, id, children }) => (
      <h3 id={id ?? slugify(hastText(node))} className="scroll-mt-8">
        {children}
      </h3>
    ),
    h4: ({ node, id, children }) => (
      <h4 id={id ?? slugify(hastText(node))} className="scroll-mt-8">
        {children}
      </h4>
    ),
    a: ({ href: to, children }) => (
      <Link href={href(to)} className="link">
        {children}
      </Link>
    ),
    table: ({ children }) => (
      <div className={`${tableClasses.wrap} my-6 shadow-none`}>
        <table className={tableClasses.table}>{children}</table>
      </div>
    ),
    tr: ({ children }) => <tr className={tableClasses.row}>{children}</tr>,
    th: ({ children, style }) => (
      <th className={tableClasses.th} style={style}>
        {children}
      </th>
    ),
    td: ({ children, style }) => (
      <td className={tableClasses.td} style={style}>
        {children}
      </td>
    ),
    // Plain Markdown images sit inside a paragraph, so no <figure> here
    img: ({ src, alt }) =>
      typeof src === "string" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt ?? ""}
          className="block w-full my-6 rounded-lg border border-dnd-gold shadow-md"
        />
      ) : null,
    // react-markdown types only know HTML tags; the shortcodes are custom tags
    ...(custom as unknown as Components),
  };
  return components;
};

const RuleMarkdown: React.FC<{
  content: string;
  renderBlock?: RenderBlock;
  /** Which :::en / :::cs blocks to show, and the language of built-in text */
  lang?: Lang;
}> = ({ content, renderBlock, lang = DEFAULT_LANG }) => (
  <div className="rules flow-root">
    <Markdown
      remarkPlugins={pluginsFor(lang)}
      components={buildComponents(lang, renderBlock)}
    >
      {content}
    </Markdown>
  </div>
);

export default RuleMarkdown;
