"use client";

// What can lie on the table, in one place: the open character's applets, the
// table's own (the Situation, the rules), wiki entries known at this table,
// any note from anyone's journal in the campaign, and for the DM, single parts of one
// character (their pools, purse, perks, or everything).
// A click lays an applet on the table or takes it off; the modal stays open.

import { FaCheck } from "react-icons/fa6";
import { GiQuillInk, GiScrollUnfurled, GiSwordsEmblem } from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import type { CampaignNote } from "@/lib/endpoints/play";
import { byCategory, type KnownEntry } from "@/lib/rules/wiki";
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
  /** The DM also sees all their adventures' entries */
  isDm: boolean;
}> = ({ isOpen, onClose, has, onToggle, allowed, icons, characters, notes, wiki, isDm }) => {
  const dict = useDict();
  const t = dict.play.table;
  const k = dict.play.journal.knowledge;
  // Entries by adventure, then by category
  const adventures = [...new Map(wiki.map((e) => [e.adventure?.id ?? 0, e.adventure])).entries()]
    .map(([id, adventure]) => ({ id, adventure, entries: wiki.filter((e) => (e.adventure?.id ?? 0) === id) }))
    .sort((a, b) => (a.adventure?.name ?? "").localeCompare(b.adventure?.name ?? "", dict.lang));
  const yours = (["vitals", "skills", "gear", "perks"] as const).filter(allowed);
  const table = APPLETS.filter((id) => (id === "situation" || id === "rules") && allowed(id));
  // Notes by whose journal they're in, in the order the journals first appear
  const byAuthor = new Map<number, { name: string; notes: CampaignNote[] }>();
  for (const n of notes) {
    const entry = byAuthor.get(n.character_id) ?? { name: n.character?.name ?? "…", notes: [] };
    entry.notes.push(n);
    byAuthor.set(n.character_id, entry);
  }
  const card = (id: FixedApplet) => (
    <Card key={id} icon={icons[id]} name={t.applets[id]} hint={t.describe[id]} on={has(id)} onClick={() => onToggle(id)} />
  );

  return (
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
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{t.sections.wiki}</h3>
          <p className="text-[11px] text-zinc-400">{isDm ? t.wiki.hintDm : t.wiki.hint}</p>
        </div>
        {adventures.length === 0 ? (
          <p className="text-xs italic text-zinc-500">{t.wiki.none}</p>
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
      </section>

      <section className="flex flex-col gap-2">
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{t.sections.notes}</h3>
          <p className="text-[11px] text-zinc-400">{t.notesHint}</p>
        </div>
        {byAuthor.size === 0 ? (
          <p className="text-xs italic text-zinc-500">{t.notes.none}</p>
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
  );
};

export default AddApplets;
