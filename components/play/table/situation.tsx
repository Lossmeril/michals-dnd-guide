"use client";

// The Situation: the DM's list of who is in the scene. Player characters,
// their companions and units, and NPCs, one line each; a line opens to
// everything the DM can change about them, and undocks into a window of its
// own. The same list feeds the initiative applet and the map's token tray.

import { useState } from "react";
import { FaBookOpen, FaCheck, FaChevronDown, FaPlus, FaUpRightFromSquare, FaXmark } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { useDict } from "@/lib/i18n/client";
import { localize } from "@/lib/i18n/localize";
import { assetKind, assetName, readAssetState, shelfOf } from "@/lib/rules/assets";
import { byInitiative, clampDanger, clampInit } from "@/lib/rules/scene";
import { fieldOf, numberOf, parseStatBlock, UNIT_SIZES, unitSizeOf } from "@/lib/rules/statBlocks";
import { adventuresOf, STAT_BLOCK_CATEGORIES } from "@/lib/rules/wiki";
import { MiniStepper } from "../itemControls";
import { fold } from "./addApplets";
import type { AppletId } from "./layout";
import LiveStatBlock from "./liveStatBlock";
import { MemberControls, Summary, useParty } from "./party";
import { useScene, type SceneMember } from "./scene";
import { useStatState, type OwnState } from "./statState";
import { RetinueApplet, useCampaignRetinue, useCampaignWiki } from "./textApplets";

const Portrait: React.FC<{ image: string | null }> = ({ image }) =>
  image ? (
    // eslint-disable-next-line @next/next/no-img-element -- small portrait from storage
    <img src={image} alt="" className="h-7 w-5 shrink-0 rounded-sm object-cover object-top" />
  ) : (
    <span className="h-7 w-5 shrink-0 rounded-sm bg-zinc-800" />
  );

const TRACKS = ["body", "soul", "charisma"] as const;

/** A companion's or an NPC's line: who, and what's left of their tracks */
const TrackSummary: React.FC<{ m: SceneMember; left: Record<(typeof TRACKS)[number], [number, number]> | null }> = ({ m, left }) => (
  <span className="flex min-w-0 flex-1 items-center gap-2">
    <Portrait image={m.image} />
    <span className="min-w-0 flex-1">
      <span className={twMerge("block truncate font-semibold text-zinc-100", left && left.body[1] > 0 && left.body[0] === 0 && "line-through opacity-60")}>
        {m.name}
      </span>
      <span className="flex gap-2 text-[11px] tabular-nums">
        {left &&
          TRACKS.filter((p) => left[p][1] > 0).map((p) => (
            <span key={p} className={twMerge("flex shrink-0 items-center gap-0.5", RESOURCE_STYLES[p].text)}>
              {RESOURCE_STYLES[p].icon}
              <span className="text-zinc-200">{left[p][0]}</span>
              <span className="text-zinc-600">/{left[p][1]}</span>
            </span>
          ))}
        {m.note && <span className="truncate text-zinc-500">{m.note}</span>}
      </span>
    </span>
  </span>
);

const AssetSummary: React.FC<{ m: SceneMember & { kind: "asset" } }> = ({ m }) => {
  const { lang } = useDict();
  const block = parseStatBlock(assetKind(m.asset), m.asset.body, lang);
  const { spent } = readAssetState(m.asset.state);
  const size = assetKind(m.asset) === "unit" ? unitSizeOf(fieldOf(block, "size")) : undefined;
  const track = (p: (typeof TRACKS)[number]): [number, number] => {
    const total = (numberOf(fieldOf(block, p)) ?? 0) * (p === "body" && size ? UNIT_SIZES[size].body : 1);
    return [Math.max(0, total - (spent[p] ?? 0)), total];
  };
  return <TrackSummary m={m} left={{ body: track("body"), soul: track("soul"), charisma: track("charisma") }} />;
};

/** An NPC's own points, when it doesn't share its entry's */
const useOwn = (m: SceneMember): OwnState | undefined => {
  const scene = useScene();
  const own = m.npc?.own;
  return own && scene
    ? {
        state: own,
        onChange: (next) =>
          scene.patch(m.key, (p) => (p.npc?.own ? { ...p, npc: { ...p.npc, own: next(p.npc.own) } } : p)),
      }
    : undefined;
};

const NpcSummary: React.FC<{ m: SceneMember & { kind: "npc" }; campaignId: number }> = ({ m, campaignId }) => {
  const { lang } = useDict();
  const source = m.entry?.statBlock;
  const [state] = useStatState(campaignId, source ? m.entry!.id : null, useOwn(m));
  if (!source) return <TrackSummary m={m} left={null} />;
  const block = parseStatBlock("npc", source, lang);
  const track = (p: (typeof TRACKS)[number], gone: number): [number, number] => {
    const total = numberOf(fieldOf(block, p)) ?? 0;
    return [Math.max(0, total - gone), total];
  };
  return (
    <TrackSummary m={m} left={{ body: track("body", state.lost), soul: track("soul", state.soul), charisma: track("charisma", state.charisma) }} />
  );
};

const NpcControls: React.FC<{ m: SceneMember & { kind: "npc" }; campaignId: number }> = ({ m, campaignId }) => {
  const t = useDict().play.table;
  const own = useOwn(m);
  return m.entry?.statBlock ? (
    <LiveStatBlock entry={m.entry} campaignId={campaignId} own={own} />
  ) : (
    <p className="text-xs italic text-zinc-500">{t.scene.noBlock}</p>
  );
};

/** The window a participant undocks into, if there is one: an NPC with its own points stays in the list */
const windowOf = (m: SceneMember): AppletId | null =>
  m.kind === "character"
    ? `char:${m.member.seat.characterId}`
    : m.kind === "asset"
      ? `asset:${m.asset.id}`
      : m.entry?.statBlock && !m.npc?.own
        ? `stat:${m.entry.id}`
        : null;

export const SituationApplet: React.FC<{
  campaignId: number;
  isOpen: (id: AppletId) => boolean;
  onUndock: (id: AppletId) => void;
  onOpenJournal: (characterId: number) => void;
}> = ({ campaignId, isOpen, onUndock, onOpenJournal }) => {
  const party = useParty();
  const scene = useScene();
  const dict = useDict();
  const tp = dict.play;
  const t = tp.table;
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (!party || !scene) return null;
  if (party.loading) return <p className="text-zinc-500">{tp.loading}</p>;

  const characters = scene.members.flatMap((m) => (m.kind === "character" ? [m.member] : []));
  const shared = characters.length ? Math.max(...characters.map((m) => m.state.dangerLevel)) : 3;
  const iconButton =
    "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100";

  return (
    <div className="flex flex-col gap-4">
      {characters.length > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-line bg-zinc-950/50 px-3 py-2">
          <span className="font-semibold">{tp.dangerLevel}</span>
          <span className="text-[11px] text-zinc-500">{t.everyone}</span>
          <MiniStepper
            className="ml-auto"
            value={shared}
            canDecrease={shared > 1}
            onChange={(d) => party.setDanger(characters.map((m) => m.seat.characterId), clampDanger(shared + d))}
            label={`${tp.dangerLevel}: ${t.everyone}`}
          />
        </div>
      )}

      {scene.members.length === 0 && <p className="text-zinc-500">{t.sceneEmpty}</p>}
      <ul className="flex flex-col gap-1">
        {scene.members.map((m) => {
          const expanded = open === m.key;
          const win = windowOf(m);
          return (
            <li key={m.key} className="group rounded-xl border border-line bg-zinc-950/40">
              <div className="flex items-center gap-1 pr-1">
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : m.key)}
                  aria-expanded={expanded}
                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-transparent px-3 py-2 text-left hover:bg-zinc-800/50"
                >
                  {m.kind === "character" ? (
                    <Summary m={m.member} />
                  ) : m.kind === "asset" ? (
                    <AssetSummary m={m} />
                  ) : (
                    <NpcSummary m={m} campaignId={campaignId} />
                  )}
                  {m.dangerLevel !== null && (
                    <span
                      className={twMerge("shrink-0 rounded bg-zinc-800 px-1.5 text-[11px] tabular-nums text-zinc-300", m.followsMaster && "opacity-60")}
                      title={m.followsMaster ? t.scene.asMaster : tp.dangerLevel}
                    >
                      {m.dangerLevel}
                    </span>
                  )}
                  <FaChevronDown className={twMerge("h-2.5 w-2.5 shrink-0 text-zinc-500", expanded && "rotate-180")} aria-hidden />
                </button>
                <span className="flex opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                  {m.kind === "character" && (
                    <button
                      type="button"
                      className={iconButton}
                      title={t.openJournal}
                      aria-label={t.openJournal}
                      onClick={() => onOpenJournal(m.member.seat.characterId)}
                    >
                      <FaBookOpen className="h-3 w-3" aria-hidden />
                    </button>
                  )}
                  {win && (
                    <button
                      type="button"
                      className={twMerge(iconButton, isOpen(win) && "text-dnd-red")}
                      title={t.undock}
                      aria-label={t.undock}
                      onClick={() => onUndock(win)}
                    >
                      <FaUpRightFromSquare className="h-3 w-3" aria-hidden />
                    </button>
                  )}
                  <button
                    type="button"
                    className={iconButton}
                    title={t.removeFromScene}
                    aria-label={`${t.removeFromScene}: ${m.name}`}
                    onClick={() => scene.remove(m.key)}
                  >
                    <FaXmark className="h-3 w-3" aria-hidden />
                  </button>
                </span>
              </div>
              {expanded && (
                <div className="border-t border-line px-2 py-2">
                  {m.kind === "character" ? (
                    <MemberControls m={m.member} />
                  ) : m.kind === "asset" ? (
                    <RetinueApplet asset={m.asset} />
                  ) : (
                    <NpcControls m={m} campaignId={campaignId} />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={() => setAdding(true)}
        className="h-8 w-full rounded-lg border border-dashed border-line bg-transparent px-2 text-xs font-semibold text-zinc-400 hover:border-zinc-500 hover:text-zinc-100"
      >
        {t.addToScene}
      </button>
      <AddToScene isOpen={adding} onClose={() => setAdding(false)} />
    </div>
  );
};

/** One thing to add: ticked once it's in; an NPC can be added again, so it counts instead */
const Pick: React.FC<{ image: string | null; name: string; hint: string | null; on: boolean; count?: number; onClick: () => void }> = ({
  image,
  name,
  hint,
  on,
  count,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={count === undefined ? on : undefined}
    className={twMerge(
      "flex items-center justify-start gap-2.5 rounded-lg border bg-zinc-950/40 px-2.5 py-1.5 text-left font-normal text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800/60",
      on ? "border-dnd-red/70" : "border-line",
    )}
  >
    <Portrait image={image} />
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-semibold">{name}</span>
      {hint && <span className="block truncate text-[11px] text-zinc-400">{hint}</span>}
    </span>
    {!!count && <span className="shrink-0 text-xs font-semibold tabular-nums text-dnd-red">{count}×</span>}
    {on && count === undefined ? (
      <FaCheck className="h-3 w-3 shrink-0 text-dnd-red" aria-hidden />
    ) : (
      <FaPlus className="h-3 w-3 shrink-0 text-zinc-500" aria-hidden />
    )}
  </button>
);

const AddToScene: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const dict = useDict();
  const t = dict.play.table;
  const party = useParty();
  const scene = useScene();
  const retinue = useCampaignRetinue();
  const wiki = useCampaignWiki();
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  if (!party || !scene) return null;

  const q = fold(query.trim());
  const matches = (...texts: (string | null | undefined)[]) => !q || texts.some((x) => x && fold(x).includes(q));
  const toggle = (key: string) => (scene.has(key) ? scene.remove(key) : scene.add(key));
  const people = party.members.filter((m) => matches(m.character.name));
  // Those who can stand in a scene: not organizations, networks or ritual items
  const companions = retinue
    .filter((a) => ["companions", "units"].includes(shelfOf(assetKind(a))))
    .map((a) => ({ asset: a, name: a.nickname?.trim() || localize(assetName(a.body), dict.lang) }))
    .filter((a) => matches(a.name, a.asset.characterName));
  const npcs = wiki.filter((e) => STAT_BLOCK_CATEGORIES.includes(e.category) && matches(e.title, e.adventure?.name));
  const heading = "text-[11px] font-semibold uppercase tracking-wider text-zinc-500";
  const grid = "grid gap-1.5 sm:grid-cols-2";

  return (
    <Modal
      tone="dark"
      isOpen={isOpen}
      onClose={onClose}
      title={t.scene.add}
      description={t.scene.addHint}
      className="w-[min(40rem,calc(100vw-2rem))]"
      bodyClassName="flex flex-col gap-5"
      footer={
        <Button variant="light" onClick={onClose}>
          {t.done}
        </Button>
      }
    >
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t.browse.search}
        aria-label={t.browse.search}
        className="h-9 rounded-lg border border-line bg-zinc-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-500"
      />
      {q && !people.length && !companions.length && !npcs.length && <p className="text-xs italic text-zinc-500">{t.browse.nothing}</p>}

      {people.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className={heading}>{t.scene.characters}</h3>
          <div className={grid}>
            {people.map((m) => {
              const key = `char:${m.seat.characterId}`;
              return <Pick key={key} image={m.character.image_url} name={m.character.name} hint={null} on={scene.has(key)} onClick={() => toggle(key)} />;
            })}
          </div>
        </section>
      )}

      {companions.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className={heading}>{t.scene.companions}</h3>
          <div className={grid}>
            {companions.map(({ asset, name }) => {
              const key = `asset:${asset.id}`;
              const block = parseStatBlock(assetKind(asset), asset.body, dict.lang);
              return (
                <Pick
                  key={key}
                  image={fieldOf(block, "image") ?? null}
                  name={name}
                  hint={`${dict.sheet.assets.kinds[assetKind(asset)]} · ${asset.characterName}`}
                  on={scene.has(key)}
                  onClick={() => toggle(key)}
                />
              );
            })}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <div>
          <h3 className={heading}>{t.scene.npcs}</h3>
          <p className="text-[11px] text-zinc-400">{t.scene.npcsHint}</p>
        </div>
        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            scene.addNpc(null, name);
            setName("");
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={74}
            placeholder={t.scene.justName}
            aria-label={t.scene.justName}
            className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-zinc-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-500"
          />
          <Button type="submit" variant="dark" disabled={!name.trim()}>
            {t.scene.addName}
          </Button>
        </form>
        {[...adventuresOf(npcs, dict.lang), null].map((a) => {
          const entries = npcs
            .filter((e) => (e.adventure?.id ?? null) === (a?.id ?? null))
            .sort((x, y) => x.title.localeCompare(y.title, dict.lang));
          return entries.length ? (
            <div key={a?.id ?? 0} className="flex flex-col gap-1.5">
              {a && <p className="text-xs font-semibold text-zinc-300">{a.name}</p>}
              <div className={grid}>
                {entries.map((e) => {
                  const count = scene.members.filter((m) => m.npc?.entry === e.id).length;
                  return (
                    <Pick
                      key={e.id}
                      image={e.image_url}
                      name={e.title}
                      hint={[dict.play.journal.knowledge.categories[e.category], !e.statBlock && t.scene.noBlockShort].filter(Boolean).join(" · ")}
                      on={count > 0}
                      count={count}
                      onClick={() => scene.addNpc(e.id, e.title)}
                    />
                  );
                })}
              </div>
            </div>
          ) : null;
        })}
      </section>
    </Modal>
  );
};

/** What one participant rolled: kept once the field is left, or with Enter */
const Roll: React.FC<{ m: SceneMember; onEnter: (from: HTMLInputElement) => void }> = ({ m, onEnter }) => {
  const t = useDict().play.table.initiative;
  const scene = useScene();
  const [draft, setDraft] = useState<string | null>(null);
  const keep = () => {
    if (draft === null) return;
    const n = Number.parseInt(draft, 10);
    const init = Number.isFinite(n) ? clampInit(n) : undefined;
    if (init !== m.init) scene?.patch(m.key, (p) => ({ ...p, init }));
    setDraft(null);
  };
  return (
    <input
      data-roll
      inputMode="numeric"
      value={draft ?? m.init ?? ""}
      placeholder="–"
      aria-label={`${t.rolled}: ${m.name}`}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value.replace(/(?!^-)[^\d]/g, "").slice(0, 3))}
      onBlur={keep}
      onKeyDown={(e) => e.key === "Enter" && onEnter(e.currentTarget)}
      className="h-8 w-12 shrink-0 rounded-lg border border-line bg-zinc-950 px-1 text-center text-base font-semibold tabular-nums text-zinc-100"
    />
  );
};

/** Everyone in the Situation by what they rolled, with their Danger Level */
export const InitiativeApplet: React.FC = () => {
  const party = useParty();
  const scene = useScene();
  const dict = useDict();
  const tp = dict.play;
  const t = tp.table;
  // The order while rolls are being typed in: nobody jumps away until it's done
  const [held, setHeld] = useState<string[] | null>(null);
  if (!party || !scene) return null;
  if (party.loading) return <p className="text-zinc-500">{tp.loading}</p>;
  if (!scene.members.length) return <p className="text-zinc-500">{t.initiative.empty}</p>;

  const sorted = byInitiative(scene.members);
  const place = (m: SceneMember) => {
    const i = held?.indexOf(m.key) ?? -1;
    return i < 0 ? Infinity : i;
  };
  const list = held ? [...scene.members].sort((a, b) => place(a) - place(b) || 0) : sorted;

  // Enter goes to the next one down, and leaves the last one
  const next = (from: HTMLInputElement) => {
    const all = [...(from.closest("ul")?.querySelectorAll<HTMLInputElement>("input[data-roll]") ?? [])];
    const to = all[all.indexOf(from) + 1];
    if (to) to.focus();
    else from.blur();
  };

  return (
    <div className="flex flex-col gap-3">
      <ul
        className="flex flex-col gap-1"
        onFocus={(e) => (e.target as HTMLElement).matches("[data-roll]") && !held && setHeld(sorted.map((m) => m.key))}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(null)}
        onClick={(e) => (e.target as HTMLElement).closest("button") && setHeld(null)}
      >
        {list.map((m) => (
          <li key={m.key} className="flex items-center gap-2 rounded-xl border border-line bg-zinc-950/40 py-1.5 pr-1.5 pl-2.5">
            <Portrait image={m.image} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-zinc-100" title={m.name}>
                {m.name}
              </span>
              {m.kind !== "character" && m.note && <span className="block truncate text-[11px] text-zinc-500">{m.note}</span>}
            </span>
            {m.dangerLevel !== null && (
              <span title={m.followsMaster ? t.scene.asMaster : tp.dangerLevel} className={twMerge("shrink-0", m.followsMaster && "opacity-60")}>
                <MiniStepper
                  value={m.dangerLevel}
                  canDecrease={m.dangerLevel > 1}
                  onChange={(d) => scene.setDanger(m, m.dangerLevel! + d)}
                  label={`${tp.dangerLevel}: ${m.name}`}
                />
              </span>
            )}
            <Roll m={m} onEnter={next} />
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-2">
        <p className="flex-1 text-[11px] text-zinc-500">{t.initiative.hint}</p>
        <button
          type="button"
          disabled={!scene.members.some((m) => m.init !== undefined)}
          onClick={scene.clearInitiative}
          className="h-7 shrink-0 rounded-lg border border-line bg-zinc-800 px-2.5 text-xs font-medium text-zinc-100 hover:bg-zinc-700 disabled:opacity-40"
        >
          {t.initiative.clear}
        </button>
      </div>
    </div>
  );
};
