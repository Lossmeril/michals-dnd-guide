"use client";

// A companion, unit, network, organization or ritual item set like the rest
// of the journal: its picture as a tarot card beside its name, what it is in
// two columns, its tracks as boxes, then its abilities. The same in the book,
// in an applet on the table and in the editor's preview. The 5E-style stat
// block stays on the character's sheet and in print.

import { Fragment } from "react";
import { twMerge } from "tailwind-merge";
import { nicknamed } from "@/components/game/assets";
import { RESOURCE_STYLES } from "@/components/game/resources";
import RitualCharging from "@/components/game/ritualCharging";
import RuleText from "@/components/game/ruleText";
import { useDict } from "@/lib/i18n/client";
import { RANKS } from "@/lib/rules/assetForm";
import type { AssetState } from "@/lib/rules/assets";
import { resourceName } from "@/lib/rules/format";
import {
  COMPANION_ROLES,
  NETWORK_TRACK_POINTS,
  UNIT_SIZES,
  companionRoleOf,
  fieldOf,
  numberOf,
  parseStatBlock,
  unitSizeOf,
  type StatBlockKind,
} from "@/lib/rules/statBlocks";
import { TarotCard } from "./journalPages";

const POOLS = ["body", "soul", "charisma"] as const;
// Boxes beyond this get the number alone
const MAX_BOXES = 20;

/** Fields shown in their own places, left out of "the rest" */
const PLACED = new Set([
  "image", "emblem", "allegiance", "link", "role", "master", "armour", "speed", "threat", "fate", "bond", "payment",
  "size", "members", "bonus", "specialisation", "reach", "seat", "leader", "structure", "body", "soul", "charisma",
  "skills", "manoeuvres", "resistances", "weaknesses", "immunities", "senses", "languages",
  "companions", "network", "allies", "rivals", ...RANKS.map((n) => `rank ${n}`),
]);

const Head: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <h3 className={twMerge("libre caps mb-1 mt-4 text-sm font-bold text-dnd-red-dark", className)}>{children}</h3>
);

/** Term and value pairs in two columns; empty ones left out */
const Facts: React.FC<{ rows: [string, React.ReactNode][] }> = ({ rows }) => {
  const shown = rows.filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
      {shown.map(([k, v]) => (
        <Fragment key={k}>
          <dt className="font-bold text-dnd-red-dark">{k}</dt>
          <dd className="min-w-0">{v}</dd>
        </Fragment>
      ))}
    </dl>
  );
};

/** A count as small boxes to look at, in the pool's colour when it has one.
 *  In play the spent ones are struck (/) and the scarred ones crossed (X), from the end. */
const Boxes: React.FC<{ count: number; className?: string; round?: boolean; spent?: number; scarred?: number }> = ({
  count,
  className,
  round,
  spent = 0,
  scarred = 0,
}) =>
  count > 0 && count <= MAX_BOXES ? (
    <span className="inline-flex flex-wrap gap-[3px] align-middle" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const fromEnd = count - 1 - i;
        const mark = fromEnd < scarred ? "scar" : fromEnd < scarred + spent ? "spent" : null;
        return (
          <span
            key={i}
            className={twMerge(
              "relative inline-block h-3 w-3 overflow-hidden border border-dnd-ink/60 bg-white/50",
              round && "rounded-full",
              className,
              mark && "bg-dnd-ink/10",
            )}
          >
            {mark && <span className="absolute left-1/2 top-[-2px] h-4 w-px origin-center rotate-45 bg-dnd-ink" />}
            {mark === "scar" && <span className="absolute left-1/2 top-[-2px] h-4 w-px origin-center -rotate-45 bg-dnd-ink" />}
          </span>
        );
      })}
    </span>
  ) : null;

export const AssetEntry: React.FC<{
  kind: StatBlockKind;
  body: string;
  nickname?: string | null;
  /** The picture's width; smaller in a narrow applet */
  cardClassName?: string;
  /** What's spent in play: left out in the editor's preview */
  state?: AssetState;
}> = ({ kind, body, nickname, cardClassName = "w-24", state }) => {
  const dict = useDict();
  const t = dict.statBlock;
  const data = nicknamed(parseStatBlock(kind, body, dict.lang), nickname);
  const f = (key: string) => fieldOf(data, key);
  const md = (text: string | undefined) => (text ? <RuleText text={text} inline /> : undefined);
  const image = kind === "ritual-item" ? undefined : f("image");
  const emblem = f("emblem");

  const role = companionRoleOf(f("role"));
  const sizeKey = unitSizeOf(f("size"));
  const size = sizeKey && UNIT_SIZES[sizeKey];
  const reach = numberOf(f("reach"));
  const bond = numberOf(f("bond"));
  const fate = numberOf(f("fate"));
  const spent = state?.spent ?? {};
  const counted = (n: number | undefined, round?: boolean, used = 0, scarred = 0) =>
    n === undefined ? undefined : (
      <span className="inline-flex items-center gap-2">
        <strong className="tabular-nums">{state ? `${Math.max(0, n - used - scarred)} / ${n}` : n}</strong>
        <Boxes count={n} round={round} spent={used} scarred={scarred} />
      </span>
    );

  const facts: [string, React.ReactNode][] = [
    [t.labels.link, md(f("link"))],
    [t.labels.kind, role && t.roles[role]],
    [t.labels.turn, role && (COMPANION_ROLES[role].afterMaster ? t.turns.afterMaster : t.turns.own)],
    [t.labels.size, sizeKey && size && `${t.sizes[sizeKey].label} ${t.notes.bodyTimes(size.body)}`],
    [t.labels.members, md(f("members"))],
    [t.labels.reach, reach !== undefined && `${reach}${t.reach[reach] ? ` · ${t.reach[reach]}` : ""}`],
    [t.labels.seat, md(f("seat"))],
    [t.labels.leader, md(f("leader"))],
    [t.labels.structure, md(f("structure"))],
    [t.labels.master, md(f("master"))],
    [t.labels.bonus, md(f("bonus"))],
    [t.labels.specialisation, md(f("specialisation"))],
    [t.labels.armour, md(f("armour"))],
    [t.labels.speed, md(f("speed"))],
    [t.labels.threat, md(f("threat"))],
    [t.labels.fate, counted(fate, true, spent.fate)],
    [t.labels.bond, counted(bond, false, spent.bond, state?.bondScars)],
    [t.labels.payment, md(f("payment"))],
  ];

  // A unit's Body is the member's × its size
  const tracks = POOLS.map((pool) => {
    const value = numberOf(f(pool));
    const total = pool === "body" && size && value !== undefined ? value * size.body : value;
    return { pool, value: total, member: pool === "body" && size ? value : undefined };
  }).filter((x) => x.value !== undefined);
  const trackSum = tracks.reduce((s, x) => s + (x.value ?? 0), 0);

  const ranks = RANKS.map((n) => [n, f(`rank ${n}`)] as const).filter(([, v]) => v);
  const details: [string, React.ReactNode][] = [
    ...(["skills", "manoeuvres", "resistances", "weaknesses", "immunities", "senses", "languages", "companions", "network", "allies", "rivals"] as const).map(
      (k): [string, React.ReactNode] => [t.labels[k], md(f(k))],
    ),
    ...data.fields
      .filter(([k, v]) => !PLACED.has(k) && v)
      .map(([k, v]): [string, React.ReactNode] => [k.charAt(0).toUpperCase() + k.slice(1), md(v)]),
  ];

  return (
    <div className="asset-entry">
      <div className="mb-4 flex gap-4">
        {image && <TarotCard image={image} name={data.name} small contain className={twMerge("shrink-0", cardClassName)} />}
        <div className="min-w-0 flex-1">
          {emblem && (
            // eslint-disable-next-line @next/next/no-img-element -- whose side it's on, multiplied with the parchment
            <img src={emblem} alt={f("allegiance") ?? ""} title={f("allegiance")} className="float-right ml-2 h-14 w-12 object-contain" />
          )}
          <p className="text-xs italic text-dnd-ink/60">{t.kinds[kind]}</p>
          <h2 className="libre caps text-xl font-bold text-dnd-red-dark">{data.name}</h2>
          {data.subtitle && <p className="libre text-sm italic text-dnd-ink/70">{md(data.subtitle)}</p>}
          {f("allegiance") && (
            <p className="mt-1 text-xs">
              <span className="font-bold text-dnd-red-dark">{t.labels.allegiance}</span> {md(f("allegiance"))}
            </p>
          )}
        </div>
      </div>

      <Facts rows={facts} />

      {tracks.length > 0 && (
        <>
          <Head>{dict.sheet.assets.form.tracks}</Head>
          <ul className="flex flex-col gap-1">
            {tracks.map(({ pool, value, member }) => (
              <li key={pool} className="flex items-center gap-2">
                <span className={twMerge("flex w-20 shrink-0 items-center gap-1 font-bold", RESOURCE_STYLES[pool].text)}>
                  <span aria-hidden>{RESOURCE_STYLES[pool].icon}</span>
                  {resourceName(pool, dict.lang)}
                </span>
                <strong className="shrink-0 text-right tabular-nums">
                  {state ? `${Math.max(0, value! - (spent[pool] ?? 0))} / ${value}` : value}
                </strong>
                {member !== undefined && size ? (
                  <span className="text-xs italic text-dnd-ink/70">
                    {member} × {size.body}
                  </span>
                ) : (
                  <Boxes count={value!} className={RESOURCE_STYLES[pool].border} spent={spent[pool]} />
                )}
              </li>
            ))}
          </ul>
          {kind === "network" && trackSum !== NETWORK_TRACK_POINTS && (
            <p className="mt-1 text-xs text-dnd-red">{t.notes.tracksOff(trackSum, NETWORK_TRACK_POINTS)}</p>
          )}
        </>
      )}

      {ranks.length > 0 && (
        <>
          <Head>{t.labels.standing}</Head>
          <ol className="flex flex-col">
            {ranks.map(([n, text]) => (
              <li key={n} className="flex items-baseline gap-3 border-b border-dnd-gold/50 py-0.5 last:border-0">
                <span className="libre w-4 shrink-0 text-center font-bold text-dnd-red-dark">{n}</span>
                <span className="min-w-0">{md(text)}</span>
              </li>
            ))}
          </ol>
        </>
      )}

      {details.some(([, v]) => v) && (
        <div className="mt-4">
          <Facts rows={details} />
        </div>
      )}

      {data.sections.map((s) => (
        <Fragment key={s.title}>
          <Head>{s.title}</Head>
          <RuleText text={s.text} />
        </Fragment>
      ))}

      {kind === "ritual-item" && <RitualCharging t={t.ritual} stored={state?.stored} className="mt-4" />}
    </div>
  );
};

export default AssetEntry;
