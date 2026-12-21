"use client";

// A companion, unit, network, organization or ritual item in the app's own
// look (not as a stat block): who it is, what it is, its tracks, Bond and Fate
// as boxes to spend and get back, a ritual item's stored points with a dialog
// to charge it, and its abilities to tick used this round. Used on the
// character sheet, in the journal's side panel and as a table applet. What's
// spent is kept on the asset (character_assets.state), saved a moment after a
// change; the character's player and the DM can change it.

import { useEffect, useRef, useState } from "react";
import { FaCheck, FaChevronDown, FaMinus, FaPlus, FaRotateLeft } from "react-icons/fa6";
import { GiCrossedChains, GiSparkles } from "react-icons/gi";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import { nicknamed } from "@/components/game/assets";
import { RESOURCE_STYLES } from "@/components/game/resources";
import RuleText from "@/components/game/ruleText";
import { Chip } from "@/components/character/ui";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import NumberStepper from "@/components/ui/numberStepper";
import { setAssetState } from "@/lib/endpoints/character_assets";
import { useDict } from "@/lib/i18n/client";
import {
  assetKind,
  readAssetState,
  RITUAL_MOMENTS,
  ritualPotential,
  type AssetState,
  type AssetTrack,
  type CharacterAsset,
  type RitualMoment,
} from "@/lib/rules/assets";
import { resourceName } from "@/lib/rules/format";
import {
  COMPANION_ROLES,
  companionRoleOf,
  fieldOf,
  numberOf,
  parseStatBlock,
  RITUAL_ITEM_MAX,
  UNIT_SIZES,
  unitSizeOf,
} from "@/lib/rules/statBlocks";
import { usePlayMaybe } from "./playStore";

/** Tracks up to this many points are boxes; bigger ones a bar and an amount */
const MAX_BOXES = 20;
const POOLS = ["body", "soul", "charisma"] as const;

/** What's spent, saved a moment after each change; a change from elsewhere wins while nothing waits to save */
const useAssetState = (asset: CharacterAsset) => {
  const incoming = JSON.stringify(asset.state ?? {});
  const [base, setBase] = useState(incoming);
  const [state, setState] = useState<AssetState>(() => readAssetState(asset.state));
  const [waiting, setWaiting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  if (incoming !== base && !waiting) {
    setBase(incoming);
    setState(readAssetState(asset.state));
  }
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const change = (next: (s: AssetState) => AssetState) =>
    setState((s) => {
      const n = next(s);
      if (timer.current) clearTimeout(timer.current);
      setWaiting(true);
      timer.current = setTimeout(async () => {
        const res = await setAssetState(asset.id, n);
        if (res.error) toast.error(res.error);
        setWaiting(false);
      }, 400);
      return n;
    });
  return [state, change] as const;
};

/** A section's paragraphs: abilities (`***Name.*** text`) to tick, and plain text */
const paragraphsOf = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const m = /^\*\*\*(.+?)\*\*\*\s*([\s\S]*)$/.exec(p);
      return m ? { ability: m[1].replace(/\.\s*$/, "").trim(), text: m[2] } : { ability: null, text: p };
    });

const small = "inline-flex h-7 items-center justify-center rounded-lg px-2 text-xs font-semibold disabled:opacity-40";

/**
 * Boxes to click spent: a click spends up to that box, a click on the last
 * spent one takes it back. Blocked boxes (Bond scars) sit at the end, crossed.
 */
const Boxes: React.FC<{
  total: number;
  spent: number;
  blocked?: number;
  tone: string;
  round?: boolean;
  label: string;
  editable: boolean;
  onChange: (spent: number) => void;
}> = ({ total, spent, blocked = 0, tone, round, label, editable, onChange }) => {
  const open = total - blocked;
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
      {Array.from({ length: total }, (_, i) => {
        const scarred = i >= open;
        const gone = !scarred && i < spent;
        return (
          <button
            key={i}
            type="button"
            disabled={!editable || scarred}
            aria-label={`${label} ${i + 1}`}
            aria-pressed={gone}
            onClick={() => onChange(gone && i === spent - 1 ? i : i + 1)}
            className={twMerge(
              "relative h-5 w-5 rounded-[5px] border p-0 disabled:opacity-100",
              round && "rounded-full",
              tone,
              gone && "bg-zinc-800",
              scarred && "border-zinc-600 bg-zinc-950",
            )}
          >
            {(gone || scarred) && (
              <svg viewBox="0 0 20 20" className="absolute inset-0 h-full w-full" aria-hidden>
                <path d="M4 16 16 4" className="stroke-zinc-300" strokeWidth="2" strokeLinecap="round" />
                {scarred && <path d="M4 4 16 16" className="stroke-zinc-300" strokeWidth="2" strokeLinecap="round" />}
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
};

/** One track: its name, what's left, boxes (or a bar and an amount), and − / + */
const Track: React.FC<{
  label: React.ReactNode;
  icon?: React.ReactNode;
  labelClass: string;
  boxTone: string;
  total: number;
  spent: number;
  blocked?: number;
  round?: boolean;
  note?: string;
  editable: boolean;
  onChange: (spent: number) => void;
  extra?: React.ReactNode;
}> = ({ label, icon, labelClass, boxTone, total, spent, blocked = 0, round, note, editable, onChange, extra }) => {
  const t = useDict().sheet.assets.play;
  const [amount, setAmount] = useState("");
  const open = total - blocked;
  const used = Math.min(open, spent);
  const left = open - used;
  const big = total > MAX_BOXES;
  const by = (sign: 1 | -1) => {
    const n = Number.parseInt(amount, 10);
    if (!Number.isFinite(n) || n <= 0) return;
    onChange(Math.max(0, Math.min(open, used + sign * n)));
    setAmount("");
  };
  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-zinc-950/50 px-3 py-2.5">
      <div className="flex items-center gap-1.5">
        {icon && <span className={twMerge("text-sm", labelClass)}>{icon}</span>}
        <span className={twMerge("text-xs font-semibold", labelClass)}>{label}</span>
        <span className="ml-auto text-[11px] tabular-nums text-zinc-500">
          <span className={twMerge("text-sm font-semibold text-zinc-100", left === 0 && "text-red-400")}>{left}</span> / {total}
        </span>
        {editable && !big && (
          <>
            <button
              type="button"
              onClick={() => onChange(used + 1)}
              disabled={left === 0}
              title={t.spend}
              className={twMerge(small, "bg-zinc-100 text-zinc-900 hover:bg-white")}
            >
              <FaMinus aria-hidden /> <span className="sr-only">{t.spend}</span>
            </button>
            <button
              type="button"
              onClick={() => onChange(used - 1)}
              disabled={used === 0}
              title={t.restore}
              className={twMerge(small, "bg-transparent text-zinc-300 hover:bg-zinc-800")}
            >
              <FaPlus aria-hidden /> <span className="sr-only">{t.restore}</span>
            </button>
          </>
        )}
      </div>
      {note && <p className="-mt-1 text-[11px] text-zinc-500">{note}</p>}
      {big ? (
        <>
          <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full rounded-full bg-body transition-[width]" style={{ width: `${(left / Math.max(1, total)) * 100}%` }} />
          </div>
          {editable && (
            <form
              className="flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                by(1);
              }}
            >
              <input
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder={t.amount}
                aria-label={t.amount}
                className="h-7 w-16 min-w-0 flex-1 text-xs"
              />
              <button type="submit" className={twMerge(small, "bg-red-600 text-white hover:bg-red-500")}>
                {t.damage}
              </button>
              <button type="button" onClick={() => by(-1)} className={twMerge(small, "border border-line bg-zinc-800 text-zinc-100 hover:bg-zinc-700")}>
                {t.heal}
              </button>
            </form>
          )}
        </>
      ) : (
        <Boxes total={total} spent={used} blocked={blocked} tone={boxTone} round={round} label={String(label)} editable={editable} onChange={onChange} />
      )}
      {extra}
    </div>
  );
};

/** Charging a ritual item: what the moment allows, how many to store, and the Material */
const ChargeDialog: React.FC<{
  open: boolean;
  stored: number;
  characterId: number;
  characterName: string;
  onClose: () => void;
  onStore: (n: number) => void;
}> = ({ open, stored, characterId, characterName, onClose, onStore }) => {
  const dict = useDict();
  const t = dict.statBlock.ritual;
  const play = usePlayMaybe();
  const mine = play?.seat.characterId === characterId ? play : null;
  const [moment, setMoment] = useState<RitualMoment>("dusk");
  const [wellspring, setWellspring] = useState(2);
  const [pay, setPay] = useState(true);
  const potential = ritualPotential(moment, wellspring);
  const room = Math.max(0, Math.min(RITUAL_ITEM_MAX, potential) - stored);
  const [count, setCount] = useState<number | null>(null);
  const n = Math.min(room, count ?? room);
  const short = !!mine && pay && mine.material < n;

  return (
    <Modal
      size="sm"
      tone="dark"
      isOpen={open}
      onClose={onClose}
      title={t.storeTitle}
      description={t.storeHint}
      bodyClassName="flex flex-col gap-4"
      footer={
        <>
          <Button variant="dark-ghost" onClick={onClose}>
            {dict.play.cancel}
          </Button>
          <Button
            variant="light"
            disabled={n === 0 || short}
            onClick={() => {
              if (mine && pay) mine.setMaterial(mine.material - n);
              onStore(n);
              onClose();
            }}
          >
            {t.storeButton(n)}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-1" role="radiogroup">
        {RITUAL_MOMENTS.map((m) => (
          <label
            key={m}
            className={twMerge(
              "flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:bg-zinc-800",
              moment === m && "border-dnd-red bg-zinc-800",
            )}
          >
            <input
              type="radio"
              name="moment"
              checked={moment === m}
              onChange={() => {
                setMoment(m);
                setCount(null);
              }}
            />
            <span className="flex-1">{t.occasions[m]}</span>
            <span className="tabular-nums text-zinc-400">{m === "wellspring" ? "2–5" : ritualPotential(m, 0)}</span>
          </label>
        ))}
      </div>
      {moment === "wellspring" && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <span>{t.wellspringStrength}</span>
          <NumberStepper tone="dark" value={wellspring} min={2} max={5} onChange={(v) => (setWellspring(v), setCount(null))} label={t.wellspringStrength} />
        </div>
      )}
      <p className="text-sm text-zinc-300">
        {t.potential(potential)} · {stored} / {RITUAL_ITEM_MAX}
      </p>
      {room === 0 ? (
        <p className="text-sm text-zinc-400">{t.full}</p>
      ) : (
        <div className="flex items-center justify-between gap-3 text-sm">
          <span>{t.howMany}</span>
          <NumberStepper tone="dark" value={n} min={0} max={room} onChange={setCount} label={t.howMany} />
        </div>
      )}
      {mine && room > 0 && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={pay} onChange={(e) => setPay(e.target.checked)} />
          <span>
            {t.payMaterial(n, characterName)} <span className="text-zinc-500">({mine.material})</span>
          </span>
        </label>
      )}
      <p className="text-xs text-zinc-500">{t.cost}</p>
    </Modal>
  );
};

const AssetCard: React.FC<{
  asset: CharacterAsset;
  /** May the viewer spend and restore (the character's player or the DM) */
  editable: boolean;
  /** Whose it is, shown on the table */
  characterName?: string;
  /** Folded to its header until clicked */
  collapsible?: boolean;
  /** Tools in a row at the foot, e.g. Edit on the sheet */
  actions?: React.ReactNode;
  /** No card of its own, e.g. inside an applet's window */
  bare?: boolean;
  className?: string;
}> = ({ asset, editable, characterName, collapsible, actions, bare, className }) => {
  const dict = useDict();
  const t = dict.statBlock;
  const p = dict.sheet.assets.play;
  const kind = assetKind(asset);
  const data = nicknamed(parseStatBlock(kind, asset.body, dict.lang), asset.nickname);
  const f = (key: string) => fieldOf(data, key);
  const [state, change] = useAssetState(asset);
  const [open, setOpen] = useState(!collapsible);
  const [charging, setCharging] = useState(false);
  const md = (text: string | undefined) => (text ? <RuleText text={text} inline /> : null);

  const image = f("image");
  const emblem = f("emblem");
  const role = companionRoleOf(f("role"));
  const sizeKey = unitSizeOf(f("size"));
  const size = sizeKey && UNIT_SIZES[sizeKey];
  const reach = numberOf(f("reach"));
  const bond = numberOf(f("bond")) ?? 0;
  const fate = numberOf(f("fate")) ?? 0;
  const spend = (track: AssetTrack, n: number) => change((s) => ({ ...s, spent: { ...s.spent, [track]: Math.max(0, n) } }));

  // Short facts as chips; longer ones as lines
  const chips = [
    role && t.roles[role],
    role && (COMPANION_ROLES[role].afterMaster ? t.turns.afterMaster : t.turns.own),
    sizeKey && size && `${t.sizes[sizeKey].label} ${t.notes.bodyTimes(size.body)}`,
    reach !== undefined && `${t.labels.reach} ${reach}${t.reach[reach] ? ` · ${t.reach[reach]}` : ""}`,
    f("armour") && `${t.labels.armour}: ${f("armour")}`,
    f("speed") && `${t.labels.speed} ${f("speed")}`,
    f("threat") && `${t.labels.threat} ${f("threat")}`,
    f("bonus") && `${t.labels.bonus} ${f("bonus")}`,
  ].filter((x): x is string => !!x);
  const lineKeys = [
    "link",
    "master",
    "members",
    "specialisation",
    "payment",
    "seat",
    "leader",
    "structure",
    "skills",
    "manoeuvres",
    "resistances",
    "weaknesses",
    "immunities",
    "senses",
    "languages",
    "companions",
    "network",
    "allies",
    "rivals",
  ] as const;
  const known = new Set<string>([
    ...lineKeys,
    "name",
    "subtitle",
    "image",
    "emblem",
    "allegiance",
    "role",
    "size",
    "reach",
    "armour",
    "speed",
    "threat",
    "bonus",
    "bond",
    "fate",
    "body",
    "soul",
    "charisma",
  ]);
  const labels = t.labels as Record<string, string>;
  const lines: [string, string][] = [
    ...lineKeys.map((k): [string, string] => [labels[k] ?? k, f(k) ?? ""]),
    ...data.fields.filter(([k]) => !known.has(k) && !/^rank \d$/.test(k)).map(([k, v]): [string, string] => [k.charAt(0).toUpperCase() + k.slice(1), v]),
  ].filter(([, v]) => v);
  const ranks = data.fields
    .map(([k, v]) => [k.match(/^rank (\d)$/)?.[1], v] as const)
    .filter((r): r is [string, string] => r[0] !== undefined)
    .sort((a, b) => Number(b[0]) - Number(a[0]));

  const tracks = POOLS.map((pool) => {
    const value = numberOf(f(pool));
    const total = pool === "body" && size && value !== undefined ? value * size.body : value;
    return { pool, total, member: pool === "body" && size ? value : undefined };
  }).filter((x): x is { pool: (typeof POOLS)[number]; total: number; member: number | undefined } => !!x.total);

  const usedCount = state.used.length;
  const anything = Object.values(state.spent).some(Boolean) || state.bondScars || state.stored || usedCount;

  return (
    <article
      className={twMerge(
        "flex flex-col text-xs text-zinc-200",
        !bare && "overflow-hidden rounded-2xl border border-line bg-surface",
        className,
      )}
    >
      <header
        className={twMerge("flex items-center gap-2.5 p-3", collapsible && "cursor-pointer hover:bg-zinc-800/40")}
        onClick={collapsible ? () => setOpen((o) => !o) : undefined}
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-zinc-800 text-lg text-zinc-500">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- a picture from storage
            <img src={image} alt="" className="h-full w-full object-contain p-0.5" />
          ) : kind === "ritual-item" ? (
            <GiSparkles aria-hidden />
          ) : (
            <span className="text-sm font-semibold">{data.name.slice(0, 2)}</span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-zinc-100">{data.name}</span>
          <span className="block truncate text-[11px] text-zinc-400">
            {[t.kinds[kind], data.subtitle, characterName].filter(Boolean).join(" · ")}
          </span>
        </span>
        {emblem && (
          // eslint-disable-next-line @next/next/no-img-element -- a coat of arms from storage
          <img src={emblem} alt={f("allegiance") ?? ""} title={f("allegiance")} className="h-9 w-9 shrink-0 object-contain" />
        )}
        {collapsible && <FaChevronDown aria-hidden className={twMerge("shrink-0 text-zinc-500 transition-transform", open && "rotate-180")} />}
      </header>

      {open && (
        <div className="flex flex-col gap-3 border-t border-line p-3">
          {chips.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {chips.map((c) => (
                <Chip key={c}>{c}</Chip>
              ))}
            </div>
          )}

          {/* Tracks, Bond, Fate */}
          {tracks.map(({ pool, total, member }) => (
            <Track
              key={pool}
              label={resourceName(pool, dict.lang)}
              icon={RESOURCE_STYLES[pool].icon}
              labelClass={RESOURCE_STYLES[pool].text}
              boxTone={twMerge(RESOURCE_STYLES[pool].border, pool === "body" ? "bg-body/80" : pool === "soul" ? "bg-soul/80" : "bg-charisma/80")}
              total={total}
              spent={state.spent[pool] ?? 0}
              note={member !== undefined && size ? `${member} × ${size.body}` : undefined}
              editable={editable}
              onChange={(n) => spend(pool, n)}
            />
          ))}
          {bond > 0 && (
            <Track
              label={t.labels.bond}
              icon={<GiCrossedChains />}
              labelClass="text-zinc-200"
              boxTone="border-zinc-300 bg-zinc-300/80"
              total={bond}
              blocked={Math.min(bond, state.bondScars)}
              spent={state.spent.bond ?? 0}
              editable={editable}
              onChange={(n) => spend("bond", n)}
              extra={
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <span>{p.bondScars(state.bondScars)}</span>
                  {editable && (
                    <>
                      <button
                        type="button"
                        disabled={state.bondScars >= bond}
                        onClick={() => change((s) => ({ ...s, bondScars: s.bondScars + 1 }))}
                        className={twMerge(small, "ml-auto h-6 bg-zinc-800 text-zinc-100 hover:bg-zinc-700")}
                      >
                        {p.scarBond}
                      </button>
                      <button
                        type="button"
                        disabled={!state.bondScars}
                        onClick={() => change((s) => ({ ...s, bondScars: Math.max(0, s.bondScars - 1) }))}
                        className={twMerge(small, "h-6 bg-transparent text-zinc-300 hover:bg-zinc-800")}
                      >
                        {p.healBond}
                      </button>
                    </>
                  )}
                </div>
              }
            />
          )}
          {fate > 0 && (
            <Track
              label={t.labels.fate}
              labelClass="text-zinc-200"
              boxTone="border-amber-300 bg-amber-300/70"
              round
              total={fate}
              spent={state.spent.fate ?? 0}
              editable={editable}
              onChange={(n) => spend("fate", n)}
            />
          )}

          {/* A ritual item's stored points */}
          {kind === "ritual-item" && (
            <div className="flex flex-col gap-2 rounded-xl border border-line bg-zinc-950/50 px-3 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-soul">{t.ritual.stored}</span>
                <span className="ml-auto text-[11px] tabular-nums text-zinc-500">
                  <span className="text-sm font-semibold text-zinc-100">{state.stored}</span> / {RITUAL_ITEM_MAX}
                </span>
              </div>
              <div className="flex gap-2 px-1 py-0.5" aria-label={t.ritual.stored}>
                {Array.from({ length: RITUAL_ITEM_MAX }, (_, i) => (
                  <span key={i} className={twMerge("inline-block h-4 w-4 rotate-45 rounded-[3px] border-2 border-soul", i < state.stored && "bg-soul/80")} />
                ))}
              </div>
              {editable && (
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => setCharging(true)} className={twMerge(small, "flex-1 bg-zinc-100 text-zinc-900 hover:bg-white")}>
                    {t.ritual.store}
                  </button>
                  <button
                    type="button"
                    disabled={!state.stored}
                    onClick={() => change((s) => ({ ...s, stored: Math.max(0, s.stored - 1) }))}
                    className={twMerge(small, "flex-1 border border-line bg-zinc-800 text-zinc-100 hover:bg-zinc-700")}
                  >
                    {t.ritual.usePoint}
                  </button>
                </div>
              )}
              <p className="text-[11px] text-zinc-500">{t.ritual.use}</p>
              <p className="text-[11px] italic text-zinc-500">{t.ritual.renew}</p>
              <ChargeDialog
                open={charging}
                stored={state.stored}
                characterId={asset.character_id}
                characterName={characterName ?? ""}
                onClose={() => setCharging(false)}
                onStore={(n) => change((s) => ({ ...s, stored: Math.min(RITUAL_ITEM_MAX, s.stored + n) }))}
              />
            </div>
          )}

          {lines.length > 0 && (
            <dl className="flex flex-col gap-1">
              {lines.map(([label, value]) => (
                <div key={label}>
                  <dt className="inline font-semibold text-zinc-400">{label}: </dt>
                  <dd className="inline">{md(value)}</dd>
                </div>
              ))}
            </dl>
          )}

          {ranks.length > 0 && (
            <div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{t.labels.standing}</p>
              <ol className="divide-y divide-line">
                {ranks.map(([n, text]) => {
                  const [title, ...rest] = text.split(":");
                  return (
                    <li key={n} className="flex items-baseline gap-2 py-1">
                      <span className="w-4 shrink-0 text-center font-semibold tabular-nums text-dnd-red">{n}</span>
                      <span className="min-w-0">
                        <strong className="text-zinc-100">{title.trim()}</strong>
                        {rest.length > 0 && <>: {md(rest.join(":").trim())}</>}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* Abilities: tick used this round */}
          {data.sections.map((section) => (
            <div key={section.title} className="flex flex-col gap-1 border-t border-line pt-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{section.title}</p>
              {paragraphsOf(section.text).map((para, i) => {
                if (!para.ability) return <RuleText key={i} text={para.text} className="text-zinc-400" />;
                const key = `${section.title}/${para.ability}`;
                const used = state.used.includes(key);
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={!editable}
                    aria-pressed={used}
                    onClick={() => change((s) => ({ ...s, used: used ? s.used.filter((u) => u !== key) : [...s.used, key] }))}
                    title={used ? p.unuse : p.use}
                    className={twMerge(
                      "flex w-full items-start gap-2 rounded-lg border border-transparent bg-transparent p-1.5 text-left text-xs font-normal text-zinc-200 disabled:opacity-100",
                      editable && "hover:border-line hover:bg-zinc-800/60",
                      used && "opacity-45",
                    )}
                  >
                    {editable && (
                      <span
                        className={twMerge(
                          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-zinc-500 text-[9px]",
                          used && "border-dnd-red bg-dnd-red text-white",
                        )}
                      >
                        {used && <FaCheck aria-hidden />}
                      </span>
                    )}
                    <span className="min-w-0">
                      <strong className={twMerge("italic text-zinc-100", used && "line-through")}>{para.ability}.</strong> {md(para.text)}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}

          {editable && anything ? (
            <div className="flex gap-1.5 border-t border-line pt-2">
              {usedCount > 0 && (
                <button type="button" onClick={() => change((s) => ({ ...s, used: [] }))} className={twMerge(small, "flex-1 bg-zinc-100 text-zinc-900 hover:bg-white")}>
                  {p.newRound}
                </button>
              )}
              <button
                type="button"
                onClick={() => window.confirm(p.resetConfirm) && change((s) => ({ ...s, spent: {}, used: [] }))}
                className={twMerge(small, "gap-1.5 border border-line bg-zinc-800 text-zinc-100 hover:bg-zinc-700")}
              >
                <FaRotateLeft aria-hidden /> {p.reset}
              </button>
            </div>
          ) : null}
        </div>
      )}
      {actions && <footer className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2">{actions}</footer>}
    </article>
  );
};

export default AssetCard;
