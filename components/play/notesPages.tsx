"use client";

// The journal's Notes: the player's own pages, outside the book's page count.
// The last spread of the book holds two contents pages: Knowledge on the
// left (the DM's shared pages, later) and the Notes' on the right, grouped by
// the player's own categories. A note opens on a spread of its own: the note
// on the left, the facing page free for pictures and drawings. A note is read
// as it's written; the pencil by its title edits it (the title, the category
// and the body in the editor on the parchment) and the tick saves it. Only
// the character's owner writes; the DM reads them as they are.

import { useState } from "react";
import { twMerge } from "tailwind-merge";
import { LuCheck, LuFolderPlus, LuPencil, LuPlus, LuTrash2 } from "react-icons/lu";
import MarkdownText from "@/components/ui/markdownText";
import RichTextEditor from "@/components/ui/richTextEditor";
import Segmented from "@/components/ui/segmented";
import { useDict } from "@/lib/i18n/client";
import type { NotesSort } from "@/lib/rules/playerSettings";
import { usePlay, type Note } from "./playStore";
import { PageTitle, RunningHead } from "./journalPages";

/** Notes in the player's order: oldest first, or by title (untitled last) */
export const sortNotes = (notes: Note[], by: NotesSort, lang: string) =>
  [...notes].sort((a, b) =>
    by === "title"
      ? (a.title ? 0 : 1) - (b.title ? 0 : 1) ||
        a.title.localeCompare(b.title, lang, { sensitivity: "base" }) ||
        a.created_at.localeCompare(b.created_at)
      : a.created_at.localeCompare(b.created_at),
  );

/** A small icon button on the parchment */
const PageIcon: React.FC<{
  label: string;
  onClick: () => void;
  danger?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ label, onClick, danger, className, children }) => (
  <button
    type="button"
    onClick={onClick}
    title={label}
    aria-label={label}
    className={twMerge(
      "inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-transparent p-0 text-sm text-dnd-ink/60 hover:bg-dnd-ink/10 hover:text-dnd-red-dark",
      danger && "hover:text-dnd-red",
      className,
    )}
  >
    {children}
  </button>
);

const dateOf = (iso: string, lang: string, long = false) =>
  new Date(iso).toLocaleDateString(
    lang,
    long ? { day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "numeric", year: "2-digit" },
  );

/** A text field for a category's name: Enter (or leaving it) keeps it, Escape or an empty name lets it go */
const NameField: React.FC<{ initial?: string; onDone: (name: string | null) => void; placeholder: string }> = ({
  initial = "",
  onDone,
  placeholder,
}) => {
  const [name, setName] = useState(initial);
  const [done, setDone] = useState(false);
  const finish = (value: string | null) => {
    if (done) return;
    setDone(true);
    onDone(value);
  };
  return (
    <input
      // Opened by a click on the folder or the pencil
      autoFocus
      value={name}
      maxLength={80}
      placeholder={placeholder}
      aria-label={placeholder}
      onChange={(e) => setName(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish(name.trim() || null);
        else if (e.key === "Escape") finish(null);
      }}
      onBlur={() => finish(name.trim() || null)}
      className="libre h-7 w-full rounded-md border border-dnd-gold/60 bg-dnd-field/60 px-2 text-sm italic text-dnd-ink"
    />
  );
};

/** One note on its page: read as written; the owner edits it with the pencil and saves it with the tick */
export const NotePage: React.FC<{ note: Note }> = ({ note }) => {
  const dict = useDict();
  const t = dict.play.journal.notes;
  const { seat, editNote, saveNote, removeNote, categories } = usePlay();
  // A new, empty note opens ready to write
  const [editing, setEditing] = useState(seat.isMine && !note.title && !note.body);
  const category = categories.find((c) => c.id === note.category_id);

  return (
    <>
      <RunningHead>{category?.name ?? t.tab}</RunningHead>
      <div className="mb-4">
        <div className="flex items-start gap-1">
          {editing ? (
            <input
              value={note.title}
              onChange={(e) => editNote(note.id, { title: e.target.value })}
              placeholder={t.titlePlaceholder}
              aria-label={t.titlePlaceholder}
              maxLength={200}
              className="libre caps h-auto min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 text-xl font-bold text-dnd-red-dark shadow-none outline-none placeholder:text-dnd-red-dark/30 focus:ring-0"
            />
          ) : (
            <h2 className="libre caps min-w-0 flex-1 text-xl font-bold text-dnd-red-dark">{note.title || t.untitled}</h2>
          )}
          {seat.isMine &&
            (editing ? (
              <>
                <PageIcon label={t.delete} danger onClick={() => window.confirm(t.deleteConfirm) && removeNote(note.id)}>
                  <LuTrash2 aria-hidden />
                </PageIcon>
                <PageIcon
                  label={t.save}
                  onClick={() => {
                    saveNote(note.id);
                    setEditing(false);
                  }}
                  className="text-dnd-red-dark"
                >
                  <LuCheck aria-hidden />
                </PageIcon>
              </>
            ) : (
              <PageIcon label={t.edit} onClick={() => setEditing(true)}>
                <LuPencil aria-hidden />
              </PageIcon>
            ))}
        </div>
        <p className="text-[9px] italic text-dnd-ink/50">{t.written(dateOf(note.created_at, dict.lang, true))}</p>
        {editing && (
          <select
            value={note.category_id ?? ""}
            onChange={(e) => editNote(note.id, { category_id: e.target.value ? Number(e.target.value) : null })}
            aria-label={t.category}
            className="mt-2 h-7 w-auto rounded-md border border-dnd-gold/60 bg-dnd-field/60 py-0 pr-7 pl-2 text-xs text-dnd-ink"
          >
            <option value="">{t.noCategory}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {editing ? (
        <RichTextEditor
          // The editor reads its text once; another note is another editor
          key={note.id}
          bare
          initial={note.body}
          onChange={(body) => editNote(note.id, { body })}
          placeholder={t.bodyPlaceholder}
          className="text-xs leading-snug"
        />
      ) : note.body ? (
        <MarkdownText text={note.body} className="text-xs leading-snug" />
      ) : (
        <p className="italic text-dnd-ink/60">{t.empty}</p>
      )}
    </>
  );
};

/** A note's line in the contents: its title, a dotted leader and its date; a click opens it */
const NoteLine: React.FC<{ note: Note; untitled: string; lang: string; onOpen: () => void }> = ({
  note,
  untitled,
  lang,
  onOpen,
}) => (
  <li>
    <button
      type="button"
      onClick={onOpen}
      className="flex h-auto w-full items-baseline gap-1 rounded-none bg-transparent p-0 py-0.5 text-left font-normal text-dnd-ink hover:text-dnd-red"
    >
      <span className={note.title ? undefined : "italic text-dnd-ink/60"}>{note.title || untitled}</span>
      <span aria-hidden className="mb-1 min-w-4 flex-1 border-b border-dotted border-dnd-ink/40" />
      <span className="text-[10px] tabular-nums text-dnd-ink/60">{dateOf(note.created_at, lang)}</span>
    </button>
  </li>
);

/**
 * The Notes' contents, the book's last page: how they're ordered, a new
 * category (the folder) and a new note (the plus), then the notes grouped by
 * category; a click opens a note on its own spread.
 */
export const NotesContents: React.FC<{ onOpen: (id: number) => void }> = ({ onOpen }) => {
  const dict = useDict();
  const t = dict.play.journal.notes;
  const { seat, settings, changeSettings, notes, addNote, categories, addCategory, renameCategory, removeCategory } =
    usePlay();
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<number | null>(null);
  const sorted = sortNotes(notes, settings.notesSort, dict.lang);
  const loose = sorted.filter((n) => !categories.some((c) => c.id === n.category_id));
  const line = (n: Note) => (
    <NoteLine key={n.id} note={n} untitled={t.untitled} lang={dict.lang} onOpen={() => onOpen(n.id)} />
  );

  return (
    <>
      <RunningHead>{dict.play.journal.contents}</RunningHead>
      <PageTitle>{t.tab}</PageTitle>
      <div className="mb-4 flex items-center gap-1">
        <Segmented
          value={settings.notesSort}
          onChange={(notesSort) => changeSettings({ notesSort })}
          options={[
            { value: "date", label: t.date },
            { value: "title", label: t.title },
          ]}
          className="shrink-0 whitespace-nowrap [&>button]:px-2"
        />
        {seat.isMine && (
          <span className="ml-auto flex">
            <PageIcon label={t.newCategory} onClick={() => setAdding(true)}>
              <LuFolderPlus aria-hidden />
            </PageIcon>
            <PageIcon
              label={t.new}
              onClick={async () => {
                const note = await addNote();
                if (note) onOpen(note.id);
              }}
            >
              <LuPlus aria-hidden />
            </PageIcon>
          </span>
        )}
      </div>
      {adding && (
        <div className="mb-3">
          <NameField
            placeholder={t.categoryPlaceholder}
            onDone={(name) => {
              setAdding(false);
              if (name) addCategory(name);
            }}
          />
        </div>
      )}
      {notes.length === 0 && categories.length === 0 && (
        <p className="italic text-dnd-ink/60">{seat.isMine ? t.noneOwner : t.none}</p>
      )}
      {loose.length > 0 && (
        <section className="mb-3">
          {categories.length > 0 && <h3 className="libre mb-0.5 italic text-dnd-ink/70">{t.uncategorised}</h3>}
          <ul>{loose.map(line)}</ul>
        </section>
      )}
      {categories.map((c) => {
        const inIt = sorted.filter((n) => n.category_id === c.id);
        return (
          <section key={c.id} className="group/category mb-3">
            {renaming === c.id ? (
              <NameField
                initial={c.name}
                placeholder={t.categoryPlaceholder}
                onDone={(name) => {
                  setRenaming(null);
                  if (name && name !== c.name) renameCategory(c.id, name);
                }}
              />
            ) : (
              <div className="flex items-center gap-1">
                <h3 className="libre min-w-0 flex-1 truncate font-bold text-dnd-red-dark">{c.name}</h3>
                {seat.isMine && (
                  <span className="flex opacity-0 transition-opacity group-hover/category:opacity-100 focus-within:opacity-100 [@media(pointer:coarse)]:opacity-100">
                    <PageIcon label={t.renameCategory} onClick={() => setRenaming(c.id)} className="size-6 text-xs">
                      <LuPencil aria-hidden />
                    </PageIcon>
                    <PageIcon
                      label={t.deleteCategory}
                      danger
                      onClick={() => window.confirm(t.deleteCategoryConfirm(c.name)) && removeCategory(c.id)}
                      className="size-6 text-xs"
                    >
                      <LuTrash2 aria-hidden />
                    </PageIcon>
                  </span>
                )}
              </div>
            )}
            {inIt.length ? (
              <ul className="pl-3">{inIt.map(line)}</ul>
            ) : (
              <p className="pl-3 text-[10px] italic text-dnd-ink/50">{t.emptyCategory}</p>
            )}
          </section>
        );
      })}
    </>
  );
};

/** Knowledge, on the left of the last spread: the pages the DM shares, once there are any */
export const KnowledgeContents: React.FC = () => {
  const dict = useDict();
  const t = dict.play.journal.notes;
  return (
    <>
      <RunningHead>{dict.play.journal.contents}</RunningHead>
      <PageTitle>{t.knowledge}</PageTitle>
      <p className="italic text-dnd-ink/60">{t.knowledgeNone}</p>
    </>
  );
};
