// Stat blocks for NPCs, companions, units, networks, organizations and
// Incantors' ritual items, set like the printed character sheet: a white
// page, gold-ruled boxes, small-capital labels and boxes to strike in pencil. Any of them can carry an emblem (a coat of
// arms, a guild mark) to show whose side it's on. Each prints on its own (the print button) with boxes to tick
// in play. No rules reminders: the rulebook explains how to run them.

import { Fragment } from "react";
import { twMerge } from "tailwind-merge";
import PrintButton from "@/components/ui/printButton";
import { DICTS, type Dict } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/localize";
import {
  COMPANION_ROLES,
  NETWORK_TRACK_POINTS,
  UNIT_SIZES,
  companionRoleOf,
  fieldOf,
  numberOf,
  unitSizeOf,
  type StatBlockData,
  type UnitSize,
} from "@/lib/rules/statBlocks";
import { type Pool, RESOURCE_STYLES } from "./resources";
import RitualCharging from "./ritualCharging";

/** Renders Markdown with the rulebook's shortcodes; inline drops the <p> */
export type RenderMd = (text: string, inline?: boolean) => React.ReactNode;

// Boxes beyond this get a blank to write the number in instead
const MAX_BOXES = 20;

/** The block's own words in the reader's language */
type T = Dict["statBlock"] & { resources: Dict["resources"] };

// -----------------------------------------------------------------------------
// Pieces
// -----------------------------------------------------------------------------

/** A thin gold rule between parts, as on the printed sheet */
const Taper = () => <hr aria-hidden className="my-2 border-0 border-t border-dnd-gold" />;

/** Boxes (or circles) to tick in play */
const Ticks: React.FC<{
  count: number;
  round?: boolean;
  className?: string;
}> = ({ count, round, className }) =>
  count > MAX_BOXES ? (
    <span className="inline-block w-14 border-b border-dnd-ink/60 h-4 align-bottom" />
  ) : (
    <span className="inline-flex flex-wrap gap-[3px] align-middle">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={twMerge(
            "inline-block w-3.5 h-3.5 border-2 border-dnd-ink/60 bg-white",
            round && "rounded-full",
            className,
          )}
        />
      ))}
    </span>
  );

/** "Armour Medium (2)": a bold red label, then the value */
const Prop: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <p className="leading-snug">
    <span className="font-bold text-dnd-red-dark">{label}</span> {children}
  </p>
);

const Track: React.FC<{
  t: T;
  pool: Pool;
  value: number | undefined;
  /** Shown under the number, e.g. "muscle" */
  note?: React.ReactNode;
  /** Draw boxes for every point; Body is usually too big */
  boxes?: boolean;
}> = ({ t, pool, value, note, boxes = pool !== "body" }) => {
  const { text, border, icon } = RESOURCE_STYLES[pool];
  return (
    <div className={twMerge("flex flex-col gap-1 rounded-sm border border-t-[5px] border-dnd-gold p-2", border)}>
      <div className="flex items-center justify-between gap-1">
        <span className={twMerge("libre flex items-center gap-1 text-xs font-bold uppercase tracking-wider", text)}>
          {icon} {t.resources[pool]}
        </span>
        <span className="libre text-2xl font-bold leading-none">{value ?? "—"}</span>
      </div>
      {note && <span className="text-[11px] italic text-dnd-ink/70 text-center leading-tight">{note}</span>}
      {value !== undefined && value > 0 && (boxes ? (
        <Ticks count={value} className={border} />
      ) : (
        <span className="text-[11px] text-dnd-ink/70">
          {t.now} <Ticks count={MAX_BOXES + 1} />
        </span>
      ))}
    </div>
  );
};

const Tracks: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="grid grid-cols-1 gap-2 my-1 sm:grid-cols-3">{children}</div>
);

/** A `## Traits`-style section of abilities */
const Section: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <section className="break-inside-avoid mt-3">
    <h4 className="libre caps mb-1.5 border-b border-dnd-gold text-sm font-bold uppercase tracking-wider text-dnd-red-dark">
      {title}
    </h4>
    <div className="stat-block-text flex flex-col gap-2">{children}</div>
  </section>
);

/**
 * The block's frame: name, the `top` lines, then the rest. The picture sits
 * whole at the top right, beside the `top` lines, at its own shape.
 */
const Frame: React.FC<{
  t: T;
  data: StatBlockData;
  md: RenderMd;
  wide?: boolean;
  /** A small card with no picture, e.g. a ritual item */
  compact?: boolean;
  top: React.ReactNode;
  children: React.ReactNode;
}> = ({ t, data, md, wide, compact, top, children }) => {
  const image = compact ? undefined : fieldOf(data, "image");
  const emblem = fieldOf(data, "emblem");
  const allegiance = fieldOf(data, "allegiance");
  return (
    <article
      data-printable
      className={twMerge(
        "paper stat-block clear-both relative my-8 flex flex-col bg-white text-dnd-ink text-sm",
        "rounded-sm border border-dnd-gold shadow-[0_0_12px_rgba(0,0,0,0.25)]",
        compact ? "max-w-md" : wide ? "w-full" : image ? "max-w-3xl" : "max-w-2xl",
      )}
    >
      <div className="flex-1 min-w-0 px-4 pt-3 pb-4">
        <div className="flex items-start justify-between gap-3">
          {emblem && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={emblem}
              alt={allegiance ?? ""}
              title={allegiance}
              className="shrink-0 w-12 h-14 object-contain drop-shadow-sm"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-[0.2em] text-dnd-ink/60">
              {t.kinds[data.kind]}
            </p>
            <h3 className="libre caps mb-1 border-b-2 border-dnd-gold pb-1 text-2xl font-bold leading-tight text-dnd-red-dark">
              {data.name}
            </h3>
            {data.subtitle && (
              <p className="italic text-sm">{md(data.subtitle, true)}</p>
            )}
            {allegiance && (
              <p className="text-xs">
                <span className="font-bold text-dnd-red-dark">{t.labels.allegiance}</span>{" "}
                {md(allegiance, true)}
              </p>
            )}
          </div>
          <PrintButton label={t.print(data.name)} className="shrink-0 print:hidden" />
        </div>
        <Taper />
        {image && (
          // The whole picture beside the top lines, never cropped
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt={data.name}
            className={twMerge(
              "float-right mb-2 ml-4 h-auto border-2 border-dnd-gold bg-white/40",
              wide ? "w-40 sm:w-56" : "w-32 sm:w-44",
            )}
          />
        )}
        {top}
        {image && <div className="clear-both" />}
        {children}
      </div>
    </article>
  );
};

// -----------------------------------------------------------------------------
// Shared parts of the kinds
// -----------------------------------------------------------------------------

/** Fields every kind shows the same way, in this order, after the tracks */
const COMMON_AFTER = [
  "skills",
  "manoeuvres",
  "resistances",
  "weaknesses",
  "immunities",
  "senses",
  "languages",
] as const;

type LabelKey = keyof T["labels"];

/** Field keys with their labels: keys(t, "seat", "leader") */
const keysOf = (t: T, ...keys: readonly LabelKey[]): [string, string][] =>
  keys.map((k) => [k, t.labels[k]]);

/** Fields the frame itself uses */
const FRAME_KEYS = ["image", "emblem", "allegiance"];

const titleOf = (key: string) => key.charAt(0).toUpperCase() + key.slice(1);

/**
 * The fields in `keys` that are set, plus every field nobody else shows
 * (e.g. "habitat: forest"), as property lines
 */
const Props: React.FC<{
  data: StatBlockData;
  md: RenderMd;
  keys: [string, string][];
  /** Fields shown elsewhere in the block, left out of "the rest" */
  used?: string[];
  rest?: boolean;
}> = ({ data, md, keys, used = [], rest }) => {
  const shown = new Set([...keys.map(([k]) => k), ...used, ...FRAME_KEYS]);
  const lines: [string, string][] = keys
    .map(([k, label]): [string, string] => [label, fieldOf(data, k) ?? ""])
    .filter(([, v]) => v);
  if (rest) {
    for (const [k, v] of data.fields) {
      if (!shown.has(k) && v) lines.push([titleOf(k), v]);
    }
  }
  if (!lines.length) return null;
  return (
    <div className="flex flex-col gap-0.5">
      {lines.map(([label, value]) => (
        <Prop key={label} label={label}>
          {md(value, true)}
        </Prop>
      ))}
    </div>
  );
};

const Sections: React.FC<{ data: StatBlockData; md: RenderMd; wide?: boolean }> = ({
  data,
  md,
  wide,
}) =>
  data.sections.length ? (
    <div className={wide ? "md:columns-2 md:gap-6" : undefined}>
      {data.sections.map((s) => (
        <Section key={s.title} title={s.title}>
          {md(s.text)}
        </Section>
      ))}
    </div>
  ) : null;

/** "Fate ○○ (refills at sunrise)", Bond boxes and the like */
const Counter: React.FC<{
  label: string;
  value: number | undefined;
  round?: boolean;
}> = ({ label, value, round }) =>
  value ? (
    <Prop label={label}>
      <span className="font-bold">{value}</span> <Ticks count={value} round={round} />
    </Prop>
  ) : null;

// -----------------------------------------------------------------------------
// The kinds
// -----------------------------------------------------------------------------

type KindProps = { t: T; data: StatBlockData; md: RenderMd; wide?: boolean };

const NpcBlock: React.FC<KindProps & { companion?: boolean }> = ({
  t,
  data,
  md,
  wide,
  companion,
}) => {
  const fate = numberOf(fieldOf(data, "fate"));
  const bond = numberOf(fieldOf(data, "bond"));
  const roleKey = companionRoleOf(fieldOf(data, "role"));

  return (
    <Frame t={t} data={data} md={md} wide={wide}
      top={
        <div className="flex flex-col gap-0.5">
          {roleKey && <Prop label={t.labels.kind}>{t.roles[roleKey]}</Prop>}
          {roleKey && (
            <Prop label={t.labels.turn}>
              {COMPANION_ROLES[roleKey].afterMaster ? t.turns.afterMaster : t.turns.own}
            </Prop>
          )}
          <Props data={data} md={md} keys={keysOf(t, "master", "armour", "speed", "threat")} />
          {companion ? (
            <>
              <Counter label={t.labels.bond} value={bond} />
              <Props data={data} md={md} keys={keysOf(t, "payment")} />
            </>
          ) : (
            <Counter label={t.labels.fate} value={fate} round />
          )}
        </div>
      }
    >
      <Taper />
      <Tracks>
        <Track t={t} pool="body" value={numberOf(fieldOf(data, "body"))} />
        <Track t={t} pool="soul" value={numberOf(fieldOf(data, "soul"))} />
        <Track t={t} pool="charisma" value={numberOf(fieldOf(data, "charisma"))} />
      </Tracks>
      <Taper />
      <Props
        data={data}
        md={md}
        keys={keysOf(t, ...COMMON_AFTER)}
        used={["role", "master", "armour", "speed", "threat", "fate", "bond", "payment", "body", "soul", "charisma"]}
        rest
      />
      <Sections data={data} md={md} wide={wide} />
    </Frame>
  );
};

const UnitBlock: React.FC<KindProps> = ({ t, data, md, wide }) => {
  const sizeKey = unitSizeOf(fieldOf(data, "size"));
  const size = sizeKey && UNIT_SIZES[sizeKey];
  const member = numberOf(fieldOf(data, "body"));
  const body = size && member !== undefined ? member * size.body : member;
  const bond = numberOf(fieldOf(data, "bond"));
  const bonus = numberOf(fieldOf(data, "skills"));
  const smaller = (Object.keys(UNIT_SIZES) as UnitSize[]).filter(
    (k) => size && UNIT_SIZES[k].body < size.body,
  );
  const payment = fieldOf(data, "payment");

  return (
    <Frame t={t} data={data} md={md} wide={wide}
      top={
        <div className="flex flex-col gap-0.5">
          {sizeKey && size && (
            <Prop label={t.labels.size}>
              {t.sizes[sizeKey].label}{" "}
              <span className="text-xs italic text-dnd-ink/70">{t.notes.bodyTimes(size.body)}</span>
            </Prop>
          )}
          <Props data={data} md={md} keys={keysOf(t, "members", "master", "armour", "speed", "threat")} />
          <Counter label={t.labels.bond} value={bond} />
          {(payment || (bond && size && bonus)) && (
            <Prop label={t.labels.payment}>
              {payment ? md(payment, true) : t.notes.unitPayment(bonus!, size!.payment)}
            </Prop>
          )}
        </div>
      }
    >
      <Taper />
      <Tracks>
        <Track
          t={t}
          pool="body"
          value={body}
          note={
            size && member !== undefined ? (
              <>
                {member} × {size.body}
                {smaller.map((k) => (
                  <Fragment key={k}>
                    <br />
                    {t.notes.sizeAt(t.sizes[k].label, member * UNIT_SIZES[k].body)}
                  </Fragment>
                ))}
              </>
            ) : undefined
          }
        />
        <Track t={t} pool="soul" value={numberOf(fieldOf(data, "soul"))} />
        <Track t={t} pool="charisma" value={numberOf(fieldOf(data, "charisma"))} />
      </Tracks>
      <Taper />
      <Props
        data={data}
        md={md}
        keys={keysOf(t, ...COMMON_AFTER)}
        used={["size", "members", "master", "armour", "speed", "threat", "bond", "payment", "body", "soul", "charisma"]}
        rest
      />
      <Sections data={data} md={md} wide={wide} />
    </Frame>
  );
};

const NetworkBlock: React.FC<KindProps> = ({ t, data, md, wide }) => {
  const bond = numberOf(fieldOf(data, "bond"));
  const bonus = numberOf(fieldOf(data, "bonus"));
  const tracks = (["body", "soul", "charisma"] as const).map((p) => numberOf(fieldOf(data, p)));
  const total = tracks.reduce<number>((sum, v) => sum + (v ?? 0), 0);
  const payment =
    fieldOf(data, "payment") ?? (bonus ? t.notes.silver(Math.max(1, bonus)) : undefined);

  return (
    <Frame t={t} data={data} md={md} wide={wide}
      top={
        <div className="flex flex-col gap-0.5">
          <Props data={data} md={md} keys={keysOf(t, "master", "bonus", "specialisation")} />
          {payment && <Prop label={t.labels.payment}>{md(payment, true)}</Prop>}
          <Prop label={t.labels.bond}>
            <span className="font-bold">{bond ?? 0}</span> <Ticks count={bond ?? 0} />
          </Prop>
          <Prop label={t.labels.upkeep}>
            <Ticks count={8} />
          </Prop>
        </div>
      }
    >
      <Taper />
      <Tracks>
        <Track t={t} pool="body" value={tracks[0]} boxes />
        <Track t={t} pool="soul" value={tracks[1]} />
        <Track t={t} pool="charisma" value={tracks[2]} />
      </Tracks>
      {total !== NETWORK_TRACK_POINTS && (
        <p className="text-xs text-dnd-red print:hidden">
          {t.notes.tracksOff(total, NETWORK_TRACK_POINTS)}
        </p>
      )}
      <Taper />
      <Props
        data={data}
        md={md}
        keys={[]}
        used={["master", "bonus", "specialisation", "payment", "bond", "body", "soul", "charisma"]}
        rest
      />
      <Sections data={data} md={md} wide={wide} />
    </Frame>
  );
};

const OrganizationBlock: React.FC<KindProps> = ({ t, data, md, wide }) => {
  const reach = numberOf(fieldOf(data, "reach"));
  const ranks = data.fields
    .map(([k, v]) => [k.match(/^rank (\d)$/)?.[1], v] as const)
    .filter((r): r is [string, string] => r[0] !== undefined)
    .sort((a, b) => Number(b[0]) - Number(a[0]));

  return (
    <Frame t={t} data={data} md={md} wide={wide}
      top={
        <div className="flex flex-col gap-0.5">
          {reach !== undefined && (
            <Prop label={t.labels.reach}>
              <span className="font-bold">{reach}</span>{" "}
              <span className="italic">{t.reach[reach] ?? ""}</span>
            </Prop>
          )}
          <Props data={data} md={md} keys={keysOf(t, "seat", "leader", "structure")} />
        </div>
      }
    >
      {ranks.length > 0 && (
        <>
          <Taper />
          <p className="libre font-bold text-dnd-red-dark mb-1">{t.labels.standing}</p>
          <ol className="flex flex-col">
            {ranks.map(([n, text]) => {
              const [title, ...rest] = text.split(":");
              return (
                <li key={n} className="flex gap-3 items-baseline py-1 border-b border-dnd-gold/60 last:border-0">
                  <span className="libre font-bold text-lg w-6 text-center text-dnd-red-dark shrink-0">{n}</span>
                  <span className="min-w-0">
                    <span className="font-bold">{title.trim()}</span>
                    {rest.length > 0 && <>: {md(rest.join(":").trim(), true)}</>}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      )}
      <Taper />
      <Props
        data={data}
        md={md}
        keys={keysOf(t, "companions", "network", "allies", "rivals")}
        used={["reach", "seat", "leader", "structure", ...ranks.map(([n]) => `rank ${n}`)]}
        rest
      />
      <Sections data={data} md={md} wide={wide} />
    </Frame>
  );
};

/** A small printable card: the body link, and the stored points to strike */
const RitualItemBlock: React.FC<KindProps> = ({ t, data, md }) => (
  <Frame
    t={t}
    data={data}
    md={md}
    compact
    top={<Props data={data} md={md} keys={keysOf(t, "link")} used={["link"]} rest />}
  >
    <Taper />
    <RitualCharging t={t.ritual} />
    <Sections data={data} md={md} />
  </Frame>
);

/** One stat block of any kind */
const StatBlockCard: React.FC<{
  data: StatBlockData;
  md: RenderMd;
  /** Full width, with the abilities in two columns */
  wide?: boolean;
  lang: Lang;
}> = ({ data, md, wide, lang }) => {
  const t = { ...DICTS[lang].statBlock, resources: DICTS[lang].resources };
  const props = { t, data, md, wide };
  switch (data.kind) {
    case "npc":
      return <NpcBlock {...props} />;
    case "companion":
      return <NpcBlock {...props} companion />;
    case "unit":
      return <UnitBlock {...props} />;
    case "network":
      return <NetworkBlock {...props} />;
    case "organization":
      return <OrganizationBlock {...props} />;
    case "ritual-item":
      return <RitualItemBlock {...props} />;
  }
};

export default StatBlockCard;
