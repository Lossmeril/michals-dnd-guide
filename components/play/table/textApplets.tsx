"use client";

// The table's text applets: the rules, the campaign's notes and wiki entries, each on a
// sheet of paper with its own small type (.applet-paper in globals.scss).
// The rules are rendered on the server with the rulebook's own Markdown
// (rulesActions.tsx), not embedded as a whole site; links to other rulebook
// pages open inside the applet.

import { createContext, useContext, useEffect, useRef, useState, useTransition } from "react";
import { FaArrowLeft, FaArrowUpRightFromSquare } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import MarkdownText from "@/components/ui/markdownText";
import { fetchCampaignNotes, type CampaignNote } from "@/lib/endpoints/play";
import { fetchCampaignWiki } from "@/lib/endpoints/wiki";
import { fetchCampaignAssets } from "@/lib/endpoints/character_assets";
import AssetCard from "../assetCard";
import type { KnownEntry } from "@/lib/rules/wiki";
import { EntryExtras } from "../knowledgePages";
import { useDict } from "@/lib/i18n/client";
import { hrefOf, INDEX_SLUG, type NavChapter } from "@/lib/rulebookNav";
import { createClient } from "@/utils/supabase/client";
import { rulesNav, rulesPage } from "./rulesActions";

const toolButton =
  "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-transparent p-0 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-30";

/** A rulebook page's slug from a link, or null when the link leads elsewhere (a class page, another site) */
const slugOf = (href: string): { slug: string; hash: string } | null => {
  let url: URL;
  try {
    url = new URL(href, window.location.origin);
  } catch {
    return null;
  }
  if (url.origin !== window.location.origin) return null;
  const hash = url.hash.slice(1);
  if (url.pathname === "/rulebook" || url.pathname === "/rulebook/") return { slug: INDEX_SLUG, hash };
  const m = /^\/rulebook\/([^/]+)\/?$/.exec(url.pathname);
  return m && m[1] !== "classes" ? { slug: decodeURIComponent(m[1]), hash } : null;
};

type Page = Awaited<ReturnType<typeof rulesPage>>;

export const RulesApplet: React.FC = () => {
  const t = useDict().play.table;
  const [nav, setNav] = useState<NavChapter[]>([]);
  const [page, setPage] = useState<NonNullable<Page> | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [loading, startLoading] = useTransition();
  const paper = useRef<HTMLDivElement>(null);
  // Where to scroll once the page is in: a heading, or the top
  const scrollTo = useRef<string | null>(null);

  const load = (slug: string, hash = "", remember = true) =>
    startLoading(async () => {
      try {
        const next = await rulesPage(slug);
        if (!next) return setFailed(true);
        if (remember && page) setHistory((h) => [...h, page.slug]);
        scrollTo.current = hash;
        setFailed(false);
        setPage(next);
      } catch {
        setFailed(true);
      }
    });

  useEffect(() => {
    rulesNav().then(setNav, () => setNav([]));
    load(INDEX_SLUG, "", false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount
  }, []);

  // A new page starts at the top, or at the heading the link named
  useEffect(() => {
    const el = paper.current;
    if (!el || scrollTo.current === null) return;
    const id = scrollTo.current;
    scrollTo.current = null;
    const target = id ? el.querySelector<HTMLElement>(`#${CSS.escape(id)}`) : null;
    el.scrollTop = target ? target.offsetTop - 8 : 0;
  }, [page]);

  // Links: another rulebook page opens here, a heading on this page scrolls to it, anything else in a new tab
  const onClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest("a");
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const href = a.getAttribute("href") ?? "";
    if (href.startsWith("#")) {
      e.preventDefault();
      const target = paper.current?.querySelector<HTMLElement>(`#${CSS.escape(href.slice(1))}`);
      if (target && paper.current) paper.current.scrollTop = target.offsetTop - 8;
      return;
    }
    const to = slugOf(href);
    e.preventDefault();
    if (to) {
      if (page && to.slug === page.slug) {
        const target = to.hash && paper.current?.querySelector<HTMLElement>(`#${CSS.escape(to.hash)}`);
        if (target && paper.current) paper.current.scrollTop = target.offsetTop - 8;
      } else load(to.slug, to.hash);
    } else window.open(a.href, "_blank", "noopener");
  };

  const back = () => {
    const prev = history.at(-1);
    if (prev === undefined) return;
    setHistory((h) => h.slice(0, -1));
    load(prev, "", false);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-1 border-b border-line bg-zinc-950/40 px-2 py-1">
        <button type="button" className={toolButton} onClick={back} disabled={!history.length || loading} title={t.rules.back} aria-label={t.rules.back}>
          <FaArrowLeft className="h-3 w-3" aria-hidden />
        </button>
        <select
          aria-label={t.rules.contents}
          value={page?.slug ?? ""}
          onChange={(e) => load(e.target.value)}
          className="h-7 min-w-0 flex-1 rounded-md border border-line bg-zinc-900 px-2 py-0 text-xs text-zinc-100"
        >
          {!page && <option value="">…</option>}
          {nav.map((chapter) => (
            <optgroup key={chapter.id} label={chapter.title}>
              {chapter.pages.map((p) => (
                <option key={p.id} value={p.slug}>
                  {p.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <a
          href={page ? hrefOf(page.slug) : "/rulebook"}
          target="_blank"
          rel="noopener"
          className={toolButton}
          title={t.rules.openFull}
          aria-label={t.rules.openFull}
        >
          <FaArrowUpRightFromSquare className="h-3 w-3" aria-hidden />
        </a>
      </div>
      <div
        ref={paper}
        onClick={onClick}
        className={twMerge("paper applet-paper min-h-0 flex-1 overflow-y-auto overscroll-contain transition-opacity", loading && "opacity-60")}
      >
        {failed ? (
          <p className="italic">{t.rules.failed}</p>
        ) : page ? (
          <div className="applet-text">
            <h1>{page.title}</h1>
            {page.body}
          </div>
        ) : (
          <p className="italic opacity-70">…</p>
        )}
      </div>
    </div>
  );
};

/** A note from anyone's journal in the campaign: whose it is, when it was written, and the text */
export const NoteApplet: React.FC<{ note: CampaignNote | undefined }> = ({ note }) => {
  const dict = useDict();
  const t = dict.play.table;
  if (!note) return <div className="paper applet-paper h-full italic">{t.notes.gone}</div>;
  const date = new Date(note.created_at).toLocaleString(dict.lang === "cs" ? "cs-CZ" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <div className="paper applet-paper h-full overflow-y-auto overscroll-contain">
      <div className="applet-text">
        <h1>{note.title || t.notes.untitled}</h1>
        <p className="italic opacity-75" style={{ marginTop: "0.2em" }}>
          {[note.character?.name, note.category?.name, date].filter(Boolean).join(" · ")}
        </p>
        {note.body.trim() ? <MarkdownText text={note.body} /> : <p className="italic opacity-70">{t.notes.empty}</p>}
      </div>
    </div>
  );
};

// The campaign's notes, for the notes applets and the add dialog. Everyone in
// the campaign reads every note; a change anywhere reloads the list (the live
// event carries no names or categories), a moment after it settles.
// -----------------------------------------------------------------------------

const Notes = createContext<CampaignNote[]>([]);
export const useCampaignNotes = () => useContext(Notes);

export const NotesProvider: React.FC<{ campaignId: number; children: React.ReactNode }> = ({ campaignId, children }) => {
  const [notes, setNotes] = useState<CampaignNote[]>([]);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const reload = () =>
      fetchCampaignNotes(campaignId).then(
        (list) => alive && setNotes(list),
        () => {},
      );
    reload();
    const supabase = createClient();
    const channel = supabase
      .channel(`table-notes:${campaignId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "journal_notes", filter: `campaign_id=eq.${campaignId}` }, () => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(reload, 600);
      })
      .subscribe();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [campaignId]);
  return <Notes.Provider value={notes}>{children}</Notes.Provider>;
};

/** A wiki entry known at this table: its adventure and category, its picture, then the text */
export const WikiApplet: React.FC<{ entry: KnownEntry | undefined }> = ({ entry }) => {
  const dict = useDict();
  const t = dict.play.table;
  const k = dict.play.journal.knowledge;
  if (!entry) return <div className="paper applet-paper h-full italic">{t.wiki.gone}</div>;
  return (
    <div className="paper applet-paper h-full overflow-y-auto overscroll-contain">
      <div className="applet-text">
        <p className="flex items-center gap-1.5 italic opacity-75">
          {entry.adventure?.icon_url && (
            // eslint-disable-next-line @next/next/no-img-element -- the adventure's small icon
            <img src={entry.adventure.icon_url} alt="" className="h-4 w-4 object-contain" />
          )}
          {[entry.adventure?.name, k.categories[entry.category]].filter(Boolean).join(" · ")}
        </p>
        <h1 style={{ marginTop: "0.3em" }}>{entry.title}</h1>
        {entry.image_url && (
          // eslint-disable-next-line @next/next/no-img-element -- the entry's picture
          <img src={entry.image_url} alt="" style={{ maxHeight: 220, width: "auto", margin: "0.6em auto 0", display: "block" }} />
        )}
        {entry.body.trim() ? (
          <MarkdownText text={entry.body} />
        ) : (
          !entry.partyNote && <p className="italic opacity-70">{k.empty}</p>
        )}
        <EntryExtras entry={entry} />
      </div>
    </div>
  );
};

// The wiki entries this table can lay out (anything a character here knows;
// for the DM, all their adventures' entries). A change reloads the list.
// -----------------------------------------------------------------------------

const Wiki = createContext<KnownEntry[]>([]);
export const useCampaignWiki = () => useContext(Wiki);

export const WikiProvider: React.FC<{ campaignId: number; children: React.ReactNode }> = ({ campaignId, children }) => {
  const [entries, setEntries] = useState<KnownEntry[]>([]);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const reload = () =>
      fetchCampaignWiki(campaignId).then(
        (list) => alive && setEntries(list),
        () => {},
      );
    reload();
    const later = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(reload, 600);
    };
    const supabase = createClient();
    const channel = supabase
      .channel(`table-wiki:${campaignId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "wiki_knowledge" }, later)
      .on("postgres_changes", { event: "*", schema: "public", table: "wiki_entries" }, later)
      .on("postgres_changes", { event: "*", schema: "public", table: "wiki_reveals", filter: `campaign_id=eq.${campaignId}` }, later)
      .on("postgres_changes", { event: "*", schema: "public", table: "wiki_secrets" }, later)
      .on("postgres_changes", { event: "*", schema: "public", table: "wiki_party_notes", filter: `campaign_id=eq.${campaignId}` }, later)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "adventures" }, later)
      .subscribe();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [campaignId]);
  return <Wiki.Provider value={entries}>{children}</Wiki.Provider>;
};

// The retinue of the characters at the table: companions, units, networks,
// organizations and ritual items, each as its journal page in an applet.
// Anyone in the campaign reads them; a change reloads the list.
// -----------------------------------------------------------------------------

export type TableAsset = Awaited<ReturnType<typeof fetchCampaignAssets>>[number];
const Retinue = createContext<TableAsset[]>([]);
export const useCampaignRetinue = () => useContext(Retinue);

export const RetinueProvider: React.FC<{ campaignId: number; children: React.ReactNode }> = ({ campaignId, children }) => {
  const [assets, setAssets] = useState<TableAsset[]>([]);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const reload = () =>
      fetchCampaignAssets(campaignId).then(
        (list) => alive && setAssets(list),
        () => {},
      );
    reload();
    const later = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(reload, 600);
    };
    const supabase = createClient();
    const channel = supabase
      .channel(`table-retinue:${campaignId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "character_assets" }, later)
      .on("postgres_changes", { event: "*", schema: "public", table: "campaign_players", filter: `campaign_id=eq.${campaignId}` }, later)
      .subscribe();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [campaignId]);
  return <Retinue.Provider value={assets}>{children}</Retinue.Provider>;
};

export const RetinueApplet: React.FC<{ asset: TableAsset | undefined }> = ({ asset }) => {
  const dict = useDict();
  if (!asset) return <p className="p-3 text-xs italic text-zinc-500">{dict.play.table.retinue.gone}</p>;
  return (
    <div className="h-full overflow-y-auto overscroll-contain">
      <AssetCard key={asset.id} asset={asset} editable={asset.canPlay} characterName={asset.characterName} bare />
    </div>
  );
};
