"use client";

// One adventure, for its DM: the name and icon, the entries by category, and
// the chosen entry's editor (title, category, picture, text) with who knows
// it. Who knows an entry changes at once; the entry's text is saved with Save.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FaEye, FaEyeSlash, FaPlus, FaTrash } from "react-icons/fa6";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import Link from "next/link";
import Button, { buttonClass } from "@/components/ui/button";
import FileButton from "@/components/ui/fileButton";
import { Group } from "@/components/ui/panel";
import MarkdownText from "@/components/ui/markdownText";
import RichTextEditor from "@/components/ui/richTextEditor";
import StatBlockCard from "@/components/game/statBlocks";
import { Heading } from "@/components/ui/typography";
import {
  createEntry,
  deleteAdventure,
  deleteEntry,
  setKnowledge,
  setPartyNote,
  setReveal,
  setStatBlock,
  updateAdventure,
  updateEntry,
  uploadWikiImage,
  type AdventureWithEntries,
  type fetchDmTables,
} from "@/lib/endpoints/wiki";
import { useImageUpload } from "@/lib/hooks/useImageUpload";
import { useDict } from "@/lib/i18n/client";
import { parseStatBlock } from "@/lib/rules/statBlocks";
import {
  byCategory,
  secretsIn,
  STAT_BLOCK_CATEGORIES,
  STAT_BLOCK_TEMPLATE,
  uniqueSecretIds,
  WIKI_CATEGORIES,
  type WikiCategory,
} from "@/lib/rules/wiki";

type Tables = Awaited<ReturnType<typeof fetchDmTables>>;
type Entry = AdventureWithEntries["entries"][number];

const sectionTitle = "mb-1 text-sm font-semibold text-zinc-100";
const hint = "mb-3 text-xs text-zinc-400";
const chip = (on: boolean) =>
  twMerge(
    "inline-flex h-7 items-center gap-1.5 rounded-lg border bg-transparent px-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800",
    on ? "border-dnd-red/70 text-zinc-100" : "border-line",
  );
const card = "rounded-2xl border border-line bg-surface p-4 shadow-lg shadow-black/20";
const label = "mb-1 block text-xs font-medium text-zinc-400";

/** Who knows an entry: the DM's campaigns, each with its characters to tick, and everyone at once */
const Knowledge: React.FC<{
  entry: Entry;
  tables: Tables;
  onChange: (characterIds: number[]) => void;
}> = ({ entry, tables, onChange }) => {
  const t = useDict().adventures;
  const known = entry.knowledge.map((k) => k.character_id);
  const [busy, setBusy] = useState(false);
  const apply = async (add: number[], remove: number[]) => {
    if (!add.length && !remove.length) return;
    setBusy(true);
    const before = known;
    onChange([...known.filter((id) => !remove.includes(id)), ...add.filter((id) => !known.includes(id))]);
    try {
      await setKnowledge(entry.id, add, remove);
    } catch (e) {
      onChange(before);
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!tables.some((c) => c.characters.length)) return <p className="text-xs italic text-zinc-500">{t.noTables}</p>;
  return (
    <div className="flex flex-col gap-3">
      {tables
        .filter((c) => c.characters.length)
        .map((c) => {
          const ids = c.characters.map((ch) => ch.id);
          const all = ids.every((id) => known.includes(id));
          return (
            <div key={c.id} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-xs font-semibold text-zinc-300">{c.name}</p>
                <Button
                  size="sm"
                  variant="dark-ghost"
                  disabled={busy}
                  onClick={() => (all ? apply([], ids) : apply(ids.filter((id) => !known.includes(id)), []))}
                >
                  {all ? t.nobody : t.everyone}
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {c.characters.map((ch) => {
                  const on = known.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      disabled={busy}
                      aria-pressed={on}
                      onClick={() => (on ? apply([], [ch.id]) : apply([ch.id], []))}
                      className={twMerge(
                        "inline-flex h-8 items-center gap-1.5 rounded-lg border bg-transparent px-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800",
                        on ? "border-dnd-red/70 text-zinc-100" : "border-line",
                      )}
                    >
                      {ch.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element -- a small portrait from storage
                        <img src={ch.image_url} alt="" className="h-6 w-5 rounded-sm object-cover object-top" />
                      ) : (
                        <span className="h-6 w-5 rounded-sm bg-zinc-800" />
                      )}
                      {ch.name}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
    </div>
  );
};

/**
 * The hidden portions of the saved text, each with the campaigns that have
 * learned it; revealing applies to everyone at that table, at once
 */
const Reveals: React.FC<{
  entry: Entry;
  tables: Tables;
  unsaved: boolean;
  onChange: (reveals: Entry["reveals"]) => void;
}> = ({ entry, tables, unsaved, onChange }) => {
  const t = useDict().adventures;
  const portions = secretsIn(entry.body);
  const [busy, setBusy] = useState(false);
  const toggle = async (secretId: string, campaignId: number, on: boolean) => {
    setBusy(true);
    const before = entry.reveals;
    onChange(
      on
        ? [...before, { secret_id: secretId, campaign_id: campaignId }]
        : before.filter((r) => !(r.secret_id === secretId && r.campaign_id === campaignId)),
    );
    try {
      await setReveal(entry.id, secretId, campaignId, on);
    } catch (e) {
      onChange(before);
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={card}>
      <h2 className={sectionTitle}>{t.hiddenTitle}</h2>
      <p className={hint}>{t.hiddenHint}</p>
      {unsaved && <p className="mb-3 text-xs text-amber-400">{t.hiddenUnsaved}</p>}
      {portions.length === 0 ? (
        <p className="text-xs italic text-zinc-500">{t.hiddenNone}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {portions.map((p, i) => (
            <li key={p.id} className="flex flex-col gap-1.5">
              <p className="truncate text-xs text-zinc-300">
                <span className="mr-1.5 tabular-nums text-zinc-500">{i + 1}.</span>
                {p.preview || <span className="italic text-zinc-500">{t.hiddenEmpty}</span>}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {tables.map((c) => {
                  const on = entry.reveals.some((r) => r.secret_id === p.id && r.campaign_id === c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={busy}
                      aria-pressed={on}
                      onClick={() => toggle(p.id, c.id, !on)}
                      className={chip(on)}
                      title={on ? t.learned : t.notLearned}
                    >
                      {on ? <FaEye aria-hidden /> : <FaEyeSlash aria-hidden className="text-zinc-500" />}
                      {c.name || "—"}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** What each party knows of the entry: its own story with it, one text per campaign */
const PartyNotes: React.FC<{
  entry: Entry;
  tables: Tables;
  onChange: (notes: Entry["partyNotes"]) => void;
}> = ({ entry, tables, onChange }) => {
  const t = useDict().adventures;
  const [campaign, setCampaign] = useState<number | null>(
    tables.find((c) => entry.partyNotes.some((n) => n.campaign_id === c.id))?.id ?? tables[0]?.id ?? null,
  );
  const saved = entry.partyNotes.find((n) => n.campaign_id === campaign)?.body ?? "";
  const [text, setText] = useState(saved);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (campaign === null) return;
    setSaving(true);
    try {
      await setPartyNote(entry.id, campaign, text);
      const rest = entry.partyNotes.filter((n) => n.campaign_id !== campaign);
      onChange(text.trim() ? [...rest, { campaign_id: campaign, body: text }] : rest);
      toast.success(t.saved);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  if (!tables.length) return null;
  return (
    <div className={card}>
      <h2 className={sectionTitle}>{t.partyTitle}</h2>
      <p className={hint}>{t.partyHint}</p>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <select
          value={campaign ?? ""}
          onChange={(e) => {
            const id = Number(e.target.value);
            setCampaign(id);
            setText(entry.partyNotes.find((n) => n.campaign_id === id)?.body ?? "");
          }}
          aria-label={t.partyCampaign}
          className="w-auto"
        >
          {tables.map((c) => (
            <option key={c.id} value={c.id}>
              {(c.name || "—") + (entry.partyNotes.some((n) => n.campaign_id === c.id) ? " ✓" : "")}
            </option>
          ))}
        </select>
        <Button size="sm" variant="light" onClick={save} disabled={saving || text === saved}>
          {saving ? t.saving : t.save}
        </Button>
      </div>
      <RichTextEditor
        key={`${entry.id}-${campaign}`}
        initial={saved}
        onChange={setText}
        placeholder={t.partyPlaceholder}
        className="w-full"
      />
    </div>
  );
};

/** A person's or a creature's stat block: the rulebook's npc lines, shown only to the DM */
const StatBlockEditor: React.FC<{ entry: Entry; onChange: (body: string) => void }> = ({ entry, onChange }) => {
  const dict = useDict();
  const t = dict.adventures;
  const [text, setText] = useState(entry.statBlock);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await setStatBlock(entry.id, text);
      onChange(text);
      toast.success(t.saved);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className={card}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className={twMerge(sectionTitle, "mb-0 flex-1")}>{t.statTitle}</h2>
        {!text.trim() && (
          <Button size="sm" variant="dark-ghost" onClick={() => setText(STAT_BLOCK_TEMPLATE.replace("Name", entry.title))}>
            {t.statTemplate}
          </Button>
        )}
        <Button size="sm" variant="light" onClick={save} disabled={saving || text === entry.statBlock}>
          {saving ? t.saving : t.save}
        </Button>
      </div>
      <p className={hint}>{t.statHint}</p>
      <div className="grid gap-4 xl:grid-cols-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={16}
          spellCheck={false}
          aria-label={t.statTitle}
          placeholder={t.statPlaceholder}
          className="w-full font-mono text-xs"
        />
        {text.trim() && (
          <div className="paper min-w-0 rounded-lg p-2">
            <StatBlockCard
              data={parseStatBlock("npc", text, dict.lang)}
              md={(md, inline) => (inline ? <span>{md}</span> : <MarkdownText text={md} />)}
              lang={dict.lang}
            />
          </div>
        )}
      </div>
    </div>
  );
};

/** An entry the admin bestiary writes: read here, edited there */
const FromBestiary: React.FC<{ entry: Entry }> = ({ entry }) => {
  const dict = useDict();
  const t = dict.adventures;
  return (
    <div className={card}>
      <p className="text-sm text-zinc-300">{t.fromBestiary}</p>
      <Link href={`/admin/bestiary/creatures/${entry.creatureId}`} className={twMerge(buttonClass("light", "sm"), "mt-3")}>
        {t.editInBestiary}
      </Link>
      <div className="mt-4 flex items-start gap-4">
        {entry.image_url && (
          // eslint-disable-next-line @next/next/no-img-element -- the entry's picture from storage
          <img src={entry.image_url} alt="" className="h-36 w-auto max-w-40 rounded-lg border border-line object-contain" />
        )}
        <div className="min-w-0 flex-1">
          <h2 className={sectionTitle}>{entry.title}</h2>
          <MarkdownText text={entry.body} />
        </div>
      </div>
      {entry.statBlock && (
        <div className="paper mt-4 min-w-0 rounded-lg p-2">
          <StatBlockCard
            data={parseStatBlock("npc", entry.statBlock, dict.lang)}
            md={(md, inline) => (inline ? <span>{md}</span> : <MarkdownText text={md} />)}
            lang={dict.lang}
          />
        </div>
      )}
    </div>
  );
};

/** The chosen entry: its fields, saved together with Save; its picture and who knows it change at once */
const EntryEditor: React.FC<{
  entry: Entry;
  tables: Tables;
  onSaved: (patch: Partial<Entry>) => void;
  onKnowledge: (characterIds: number[]) => void;
  onDeleted: () => void;
}> = ({ entry, tables, onSaved, onKnowledge, onDeleted }) => {
  const dict = useDict();
  const t = dict.adventures;
  const k = dict.play.journal.knowledge;
  const [title, setTitle] = useState(entry.title);
  const [category, setCategory] = useState<WikiCategory>(entry.category);
  const [body, setBody] = useState(entry.body);
  // Bumped when saving had to fix the portions' ids, so the editor reloads them
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const picture = useImageUpload(uploadWikiImage, { maxDimension: 900 });
  const bodyImage = useImageUpload(uploadWikiImage);
  const dirty = title !== entry.title || category !== entry.category || body !== entry.body;

  const save = async () => {
    if (!title.trim()) return toast.error(t.titleRequired);
    setSaving(true);
    // The ids the database keeps, so the list of portions below matches
    const fixed = uniqueSecretIds(body);
    try {
      await updateEntry(entry.id, { title: title.trim(), category, body: fixed });
      onSaved({ title: title.trim(), category, body: fixed });
      if (fixed !== body) {
        setBody(fixed);
        setRevision((n) => n + 1);
      }
      toast.success(t.saved);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const setImage = async (image_url: string | null) => {
    try {
      await updateEntry(entry.id, { image_url });
      onSaved({ image_url });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {entry.creatureId ? (
        <FromBestiary entry={entry} />
      ) : (
        <div className={card}>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <label className={label} htmlFor="entry-title">
                {t.entryTitle}
              </label>
              <input id="entry-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <label className={label} htmlFor="entry-category">
                {t.category}
              </label>
              <select id="entry-category" value={category} onChange={(e) => setCategory(e.target.value as WikiCategory)} className="w-auto">
                {WIKI_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {k.categories[c]}
                  </option>
                ))}
              </select>
            </div>
            <Button variant="light" onClick={save} disabled={saving || !dirty}>
              {saving ? t.saving : t.save}
            </Button>
          </div>

          <div className="mt-4 flex items-start gap-4">
            {entry.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element -- the entry's picture from storage
              <img src={entry.image_url} alt="" className="h-36 w-auto max-w-40 rounded-lg border border-line object-contain" />
            ) : (
              <div className="flex h-36 w-28 items-center justify-center rounded-lg border border-dashed border-line text-[11px] text-zinc-500">
                {t.noPicture}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <span className={label}>{t.picture}</span>
              <FileButton
                secondary
                disabled={picture.uploading}
                onFile={async (file) => {
                  const url = await picture.upload(file);
                  if (url) setImage(url);
                }}
                className={twMerge("h-8 px-3 text-xs")}
              >
                {picture.uploading ? t.uploading : entry.image_url ? t.changePicture : t.addPicture}
              </FileButton>
              {entry.image_url && (
                <Button size="sm" variant="dark-ghost" onClick={() => setImage(null)}>
                  {t.removePicture}
                </Button>
              )}
            </div>
          </div>

          <div className="mt-4">
            <span className={label}>{t.text}</span>
            <p className="mb-1.5 text-xs text-zinc-500">{t.textHint}</p>
            <RichTextEditor
              key={`${entry.id}-${revision}`}
              initial={revision ? body : entry.body}
              onChange={setBody}
              placeholder={t.textPlaceholder}
              onUploadImage={bodyImage.upload}
              secrets={t.hiddenLabel}
              className="w-full"
            />
          </div>
        </div>
      )}

      <div className={card}>
        <h2 className={sectionTitle}>{t.whoKnows}</h2>
        <p className={hint}>{t.whoKnowsHint}</p>
        <Knowledge entry={entry} tables={tables} onChange={onKnowledge} />
      </div>

      {!entry.creatureId && (
        <Reveals entry={entry} tables={tables} unsaved={body !== entry.body} onChange={(reveals) => onSaved({ reveals })} />
      )}
      <PartyNotes entry={entry} tables={tables} onChange={(partyNotes) => onSaved({ partyNotes })} />
      {STAT_BLOCK_CATEGORIES.includes(category) && !entry.creatureId && (
        <StatBlockEditor entry={entry} onChange={(statBlock) => onSaved({ statBlock })} />
      )}

      {!entry.creatureId && (
      <div className="flex justify-end">
        <Button
          variant="danger"
          size="sm"
          onClick={async () => {
            if (!window.confirm(t.deleteEntryConfirm(entry.title))) return;
            try {
              await deleteEntry(entry.id);
              onDeleted();
            } catch (e) {
              toast.error((e as Error).message);
            }
          }}
        >
          <FaTrash aria-hidden /> {t.deleteEntry}
        </Button>
      </div>
      )}
    </div>
  );
};

const AdventureEditor: React.FC<{ adventure: AdventureWithEntries; tables: Tables; initialEntry: number | null }> = ({
  adventure,
  tables,
  initialEntry,
}) => {
  const dict = useDict();
  const t = dict.adventures;
  const k = dict.play.journal.knowledge;
  const router = useRouter();
  const [name, setName] = useState(adventure.name);
  const [savedName, setSavedName] = useState(adventure.name);
  const [icon, setIcon] = useState(adventure.icon_url);
  const [entries, setEntries] = useState<Entry[]>(adventure.entries);
  const [chosen, setChosen] = useState<number | null>(
    initialEntry && adventure.entries.some((e) => e.id === initialEntry) ? initialEntry : (adventure.entries[0]?.id ?? null),
  );
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<WikiCategory>("person");
  const iconUpload = useImageUpload(uploadWikiImage, { maxDimension: 256 });
  const entry = entries.find((e) => e.id === chosen);

  const choose = (id: number | null) => {
    setChosen(id);
    router.replace(id ? `/adventures/${adventure.id}?entry=${id}` : `/adventures/${adventure.id}`, { scroll: false });
  };
  const saveName = async () => {
    const next = name.trim();
    if (!next || next === savedName) return setName(savedName);
    try {
      await updateAdventure(adventure.id, { name: next });
      setSavedName(next);
    } catch (e) {
      toast.error((e as Error).message);
      setName(savedName);
    }
  };
  const saveIcon = async (icon_url: string | null) => {
    try {
      await updateAdventure(adventure.id, { icon_url });
      setIcon(icon_url);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const created = await createEntry(adventure.id, newCategory, newTitle.trim());
      setEntries((list) => [...list, { ...created, knowledge: [], reveals: [], partyNotes: [], statBlock: "", creatureId: null }]);
      setNewTitle("");
      choose(created.id);
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  return (
    <>
      {/* The adventure: its icon and name */}
      <div className="mb-6 flex flex-wrap items-center gap-4">
        {icon ? (
          // eslint-disable-next-line @next/next/no-img-element -- the adventure's icon from storage
          <img src={icon} alt="" className="h-16 w-16 object-contain" />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-line text-2xl text-zinc-500">
            {savedName.charAt(0)}
          </div>
        )}
        <div className="min-w-60 flex-1">
          <Heading level={1} className="mb-1">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={saveName}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              maxLength={120}
              aria-label={t.name}
              className="w-full border-0 bg-transparent p-0 text-2xl font-semibold shadow-none focus:ring-0"
            />
          </Heading>
          <div className="flex flex-wrap gap-2">
            <FileButton
              secondary
              disabled={iconUpload.uploading}
              onFile={async (file) => {
                const url = await iconUpload.upload(file);
                if (url) saveIcon(url);
              }}
              className="h-8 px-3 text-xs"
            >
              {iconUpload.uploading ? t.uploading : icon ? t.changeIcon : t.addIcon}
            </FileButton>
            {icon && (
              <Button size="sm" variant="dark-ghost" onClick={() => saveIcon(null)}>
                {t.removeIcon}
              </Button>
            )}
            <Button
              size="sm"
              variant="dark-ghost"
              className="ml-auto text-red-400"
              onClick={async () => {
                if (!window.confirm(t.deleteAdventureConfirm(savedName))) return;
                try {
                  await deleteAdventure(adventure.id);
                  router.push("/adventures");
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            >
              <FaTrash aria-hidden /> {t.deleteAdventure}
            </Button>
          </div>
        </div>
      </div>

      <Group className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        {/* The entries, by category, and a new one */}
        <aside className={twMerge(card, "flex flex-col gap-3 self-start")}>
          <form onSubmit={add} className="flex flex-col gap-2">
            <span className={label}>{t.newEntry}</span>
            <select value={newCategory} onChange={(e) => setNewCategory(e.target.value as WikiCategory)} aria-label={t.category}>
              {WIKI_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {k.categories[c]}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t.entryTitle}
                aria-label={t.entryTitle}
                maxLength={200}
                className="min-w-0 flex-1"
              />
              <Button type="submit" size="icon" variant="light" disabled={!newTitle.trim()} aria-label={t.addEntry} title={t.addEntry}>
                <FaPlus aria-hidden />
              </Button>
            </div>
          </form>
          {entries.length === 0 ? (
            <p className="text-xs italic text-zinc-500">{t.noEntries}</p>
          ) : (
            byCategory(entries, dict.lang).map((g) => (
              <div key={g.category}>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{k.categories[g.category]}</p>
                <ul className="flex flex-col gap-0.5">
                  {g.entries.map((e) => (
                    <li key={e.id}>
                      <button
                        type="button"
                        onClick={() => choose(e.id)}
                        className={twMerge(
                          "flex h-8 w-full items-center gap-2 rounded-md bg-transparent px-2 text-left text-sm font-normal text-zinc-300 hover:bg-zinc-800",
                          e.id === chosen && "bg-zinc-800 text-zinc-100",
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{e.title}</span>
                        <span className="text-[10px] tabular-nums text-zinc-500" title={t.knownBy(e.knowledge.length)}>
                          {e.knowledge.length}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </aside>

        {entry ? (
          <EntryEditor
            key={entry.id}
            entry={entry}
            tables={tables}
            onSaved={(patch) => setEntries((list) => list.map((e) => (e.id === entry.id ? { ...e, ...patch } : e)))}
            onKnowledge={(ids) =>
              setEntries((list) =>
                list.map((e) => (e.id === entry.id ? { ...e, knowledge: ids.map((character_id) => ({ character_id })) } : e)),
              )
            }
            onDeleted={() => {
              const rest = entries.filter((e) => e.id !== entry.id);
              setEntries(rest);
              choose(rest[0]?.id ?? null);
            }}
          />
        ) : (
          <p className="self-center text-center text-sm italic text-zinc-500">{t.pickEntry}</p>
        )}
      </Group>
    </>
  );
};

export default AdventureEditor;
