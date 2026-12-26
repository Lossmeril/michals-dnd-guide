"use client";

// What can lie on the table, in one place: the open character's applets, the
// table's own (the Situation, the rules), wiki entries known at this table,
// any note from anyone's journal in the campaign, and for the DM, single parts of one
// character (their pools, purse, inventory, perks, or everything).
// A click lays an applet on the table or takes it off; the modal stays open.
// The long lists (wiki entries, the retinue, notes) are one row each that
// opens its own searchable popup, so the modal stays short.

import { useState } from "react";
import { FaCheck, FaChevronRight } from "react-icons/fa6";
import { GiQuillInk, GiScrollUnfurled, GiSwordsEmblem, GiWolfHowl } from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import type { CampaignNote } from "@/lib/endpoints/play";
import { byCategory, type KnownEntry } from "@/lib/rules/wiki";
import { localize } from "@/lib/i18n/localize";
import { assetKind, assetName } from "@/lib/rules/assets";
import type { TableAsset } from "./textApplets";
import { useDict } from "@/lib/i18n/client";
import { APPLETS, CHARACTER_KINDS, type AppletId, type FixedApplet } from "./layout";

const Card: React.FC<{
  icon: React.ReactNode;
  name: string;
  hint: string;
  on: boolean;
  disabled?: boolean;
  onClick?: () => void;
}> = ({ icon, name, hint, on, disabled, onClick }) => {
  const t = useDict().play.table;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      className={twMerge(
        "flex items-start justify-start gap-2.5 rounded-lg border bg-zinc-950/40 p-2.5 text-left font-normal text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800/60",
        on ? "border-dnd-red/70" : "border-line",
      )}
    >
      <span className="mt-0.5 text-lg text-zinc-400" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{name}</span>
        <span className="block text-[11px] text-zinc-400">{hint}</span>
      </span>
      {on && <FaCheck className="mt-1 h-3 w-3 shrink-0 text-dnd-red" aria-label={t.onTable} />}
    </button>
  );
};

type ListId = "wiki" | "retinue" | "notes";

/** One row standing for a long list: how many there are and how many lie on the table */
const BrowseRow: React.FC<{ icon: React.ReactNode; name: string; hint: string; count: string; onClick: () => void }> = ({
  icon,
  name,
  hint,
  count,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center justify-start gap-2.5 rounded-lg border border-line bg-zinc-950/40 p-2.5 text-left font-normal text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800/60"
  >
    <span className="text-lg text-zinc-400" aria-hidden>
      {icon}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-semibold">{name}</span>
      <span className="block text-[11px] text-zinc-400">{hint}</span>
    </span>
    <span className="shrink-0 text-[11px] text-zinc-400">{count}</span>
    <FaChevronRight className="h-3 w-3 shrink-0 text-zinc-500" aria-hidden />
  </button>
);

/** Lowercased, without accents, for searching */
export const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const AddApplets: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  has: (id: AppletId) => boolean;
  onToggle: (id: AppletId) => void;
  allowed: (id: AppletId) => boolean;
  icons: Record<FixedApplet, React.ReactNode>;
  /** The characters the DM can lay single parts of on the table */
  characters: { id: number; name: string; image: string | null }[];
  /** Every note in the campaign, anyone's */
  notes: CampaignNote[];
  /** The wiki entries this table can lay out */
  wiki: KnownEntry[];
  /** The characters' companions, units, organizations and ritual items */
  retinue: TableAsset[];
  /** The DM also sees all their adventures' entries */
  isDm: boolean;
}> = ({ isOpen, onClose, has, onToggle, allowed, icons, characters, notes, wiki, retinue, isDm }) => {
  const dict = useDict();
  const t = dict.play.table;
  const k = dict.play.journal.knowledge;
  const [list, setList] = useState<ListId | null>(null);
  const [query, setQuery] = useState("");
  const q = fold(query.trim());
  const matches = (...texts: (string | null | undefined)[]) => !q || texts.some((x) => x && fold(x).includes(q));
  const openList = (id: ListId) => {
    setQuery("");
    setList(id);
  };
  const shownWiki = wiki.filter((e) => matches(e.title, e.adventure?.name, k.categories[e.category]));
  // Entries by adventure, then by category
  const adventures = [...new Map(wiki.map((e) => [e.adventure?.id ?? 0, e.adventure])).entries()]
    .map(([id, adventure]) => ({ id, adventure, entries: shownWiki.filter((e) => (e.adventure?.id ?? 0) === id) }))
    .filter((a) => a.entries.length > 0)
    .sort((a, b) => (a.adventure?.name ?? "").localeCompare(b.adventure?.name ?? "", dict.lang));
  const yours = (["vitals", "skills", "gear", "perks"] as const).filter(allowed);
  const table = APPLETS.filter((id) => (id === "situation" || id === "initiative" || id === "rules") && allowed(id));
  // Notes by whose journal they're in, in the order the journals first appear
  const byAuthor = new Map<number, { name: string; notes: CampaignNote[] }>();
  for (const n of notes.filter((n) => matches(n.title || t.notes.untitled, n.character?.name, n.category?.name))) {
    const entry = byAuthor.get(n.character_id) ?? { name: n.character?.name ?? "…", notes: [] };
    entry.notes.push(n);
    byAuthor.set(n.character_id, entry);
  }
  // The retinue by whose it is
  const byOwner = new Map<number, { name: string; assets: TableAsset[] }>();
  for (const a of retinue.filter((a) =>
    matches(a.nickname, localize(assetName(a.body), dict.lang), a.characterName, dict.sheet.assets.kinds[assetKind(a)]),
  )) {
    const entry = byOwner.get(a.character_id) ?? { name: a.characterName, assets: [] };
    entry.assets.push(a);
    byOwner.set(a.character_id, entry);
  }
  const card = (id: FixedApplet) => (
    <Card key={id} icon={icons[id]} name={t.applets[id]} hint={t.describe[id]} on={has(id)} onClick={() => onToggle(id)} />
  );

  const lists: Record<ListId, { title: string; hint: string; body: React.ReactNode }> = {
    wiki: {
      title: t.sections.wiki,
      hint: isDm ? t.wiki.hintDm : t.wiki.hint,
      body: (
        <>
        {adventures.length === 0 ? (
          <p className="text-xs italic text-zinc-500">{q ? t.browse.nothing : t.wiki.none}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {adventures.map((a) => (
              <div key={a.id} className="flex flex-col gap-1.5">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                  {a.adventure?.icon_url && (
                    // eslint-disable-next-line @next/next/no-img-element -- the adventure's small icon
                    <img src={a.adventure.icon_url} alt="" className="h-4 w-4 object-contain" />
                  )}
                  {a.adventure?.name ?? "…"}
                </p>
                {byCategory(a.entries, dict.lang).map((g) => (
                  <div key={g.category} className="grid gap-1.5 sm:grid-cols-2">
                    {g.entries.flatMap((e) => {
                      const id = `wiki:${e.id}` as AppletId;
                      const stat = `stat:${e.id}` as AppletId;
                      return [
                        <Card
                          key={e.id}
                          icon={<GiScrollUnfurled />}
                          name={e.title}
                          hint={k.categories[e.category]}
                          on={has(id)}
                          onClick={() => onToggle(id)}
                        />,
                        // The DM's stat block in play, beside the entry
                        ...(isDm && e.statBlock
                          ? [
                              <Card
                                key={`${e.id}-stat`}
                                icon={<GiSwordsEmblem />}
                                name={e.title}
                                hint={t.applets.stat}
                                on={has(stat)}
                                onClick={() => onToggle(stat)}
                              />,
                            ]
                          : []),
                      ];
                    })}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        </>
      ),
    },
    retinue: {
      title: t.sections.retinue,
      hint: t.retinue.hint,
      body: (
        <>
        {byOwner.size === 0 ? (
          <p className="text-xs italic text-zinc-500">{q ? t.browse.nothing : t.retinue.none}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {[...byOwner].map(([cid, o]) => (
              <div key={cid} className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold text-zinc-300">{o.name}</p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {o.assets.map((a) => {
                    const id = `asset:${a.id}` as AppletId;
                    return (
                      <Card
                        key={a.id}
                        icon={<GiWolfHowl />}
                        name={a.nickname?.trim() || localize(assetName(a.body), dict.lang)}
                        hint={dict.sheet.assets.kinds[assetKind(a)]}
                        on={has(id)}
                        onClick={() => onToggle(id)}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        </>
      ),
    },
    notes: {
      title: t.sections.notes,
      hint: t.notesHint,
      body: (
        <>
        {byAuthor.size === 0 ? (
          <p className="text-xs italic text-zinc-500">{q ? t.browse.nothing : t.notes.none}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {[...byAuthor].map(([cid, a]) => (
              <div key={cid} className="flex flex-col gap-1.5">
                <p className="text-xs font-semibold text-zinc-300">{a.name}</p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {a.notes.map((n) => {
                    const id = `note:${n.id}` as AppletId;
                    return (
                      <Card
                        key={n.id}
                        icon={<GiQuillInk />}
                        name={n.title || t.notes.untitled}
                        hint={[n.category?.name, new Date(n.created_at).toLocaleDateString()].filter(Boolean).join(" · ")}
                        on={has(id)}
                        onClick={() => onToggle(id)}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        </>
      ),
    },
  };

  return (
    <>
    <Modal
      tone="dark"
      isOpen={isOpen}
      onClose={onClose}
      title={t.add}
      description={t.addHint}
      className="w-[min(44rem,calc(100vw-2rem))]"
      bodyClassName="flex flex-col gap-5"
      footer={
        <Button variant="light" onClick={onClose}>
          {t.done}
        </Button>
      }
    >
      {yours.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{t.sections.yours}</h3>
          <div className="grid gap-2 sm:grid-cols-2">{yours.map(card)}</div>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{t.sections.table}</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {table.map(card)}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{t.sections.lists}</h3>
        <div className="flex flex-col gap-2">
          <BrowseRow
            icon={<GiScrollUnfurled />}
            name={t.sections.wiki}
            hint={isDm ? t.wiki.hintDm : t.wiki.hint}
            count={t.browse.count(wiki.length, wiki.filter((e) => has(`wiki:${e.id}` as AppletId)).length)}
            onClick={() => openList("wiki")}
          />
          <BrowseRow
            icon={<GiWolfHowl />}
            name={t.sections.retinue}
            hint={t.retinue.hint}
            count={t.browse.count(retinue.length, retinue.filter((a) => has(`asset:${a.id}` as AppletId)).length)}
            onClick={() => openList("retinue")}
          />
          <BrowseRow
            icon={<GiQuillInk />}
            name={t.sections.notes}
            hint={t.notesHint}
            count={t.browse.count(notes.length, notes.filter((n) => has(`note:${n.id}` as AppletId)).length)}
            onClick={() => openList("notes")}
          />
        </div>
      </section>

      {characters.length > 0 && allowed(`char:${characters[0].id}`) && (
        <section className="flex flex-col gap-2">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{t.sections.one}</h3>
            <p className="text-[11px] text-zinc-400">{t.oneHint}</p>
          </div>
          <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
            {characters.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 px-2.5 py-2">
                {c.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- small portrait from storage
                  <img src={c.image} alt="" className="h-7 w-5 rounded-sm object-cover object-top" />
                ) : (
                  <span className="h-7 w-5 rounded-sm bg-zinc-800" />
                )}
                <span className="min-w-24 flex-1 truncate text-sm font-semibold">{c.name}</span>
                <span className="flex flex-wrap gap-1">
                  {CHARACTER_KINDS.map((kind) => {
                    const id = `${kind}:${c.id}` as AppletId;
                    const on = has(id);
                    return (
                      <button
                        key={kind}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onToggle(id)}
                        className={twMerge(
                          "inline-flex h-7 items-center gap-1 rounded-md border bg-transparent px-2 text-[11px] font-semibold text-zinc-300 hover:bg-zinc-800",
                          on ? "border-dnd-red/70 text-zinc-100" : "border-line",
                        )}
                      >
                        {on && <FaCheck className="h-2.5 w-2.5 text-dnd-red" aria-hidden />}
                        {t.kinds[kind]}
                      </button>
                    );
                  })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Modal>

    {/* One long list at a time, searchable, on top of the modal */}
    <Modal
      tone="dark"
      isOpen={isOpen && list !== null}
      onClose={() => setList(null)}
      title={list ? lists[list].title : ""}
      description={list ? lists[list].hint : undefined}
      className="w-[min(40rem,calc(100vw-2rem))]"
      bodyClassName="flex flex-col gap-3"
      footer={
        <Button variant="light" onClick={() => setList(null)}>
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
      {list && lists[list].body}
    </Modal>
    </>
  );
};

export default AddApplets;
