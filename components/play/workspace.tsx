"use client";

// The table: three tabs. The journal and the map are cards on the blurred,
// tinted backdrop; the table is a dotted board larger than the screen, panned
// around, with small applets lying on it, each one job: the character's
// vitals, skills and gear; the DM's Situation; the rules. Applets are dragged
// by their bar and snap to the grid and each other. The roll log floats over
// every tab, like a chat. The layout is kept per campaign on the account (table_layouts)
// (table/layout.ts).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { FaArrowLeft, FaGear, FaMagnifyingGlassMinus, FaMagnifyingGlassPlus, FaPlus, FaTerminal } from "react-icons/fa6";
import {
  GiBackpack,
  GiBookCover,
  GiCampfire,
  GiHeartBeats,
  GiOpenBook,
  GiQuillInk,
  GiScrollUnfurled,
  GiRollingDices,
  GiSkills,
  GiSpellBook,
  GiSprint,
  GiSwordsEmblem,
  GiWolfHowl,
  GiTwoCoins,
  GiTreasureMap,
} from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import { saveTableLayout, type Seat } from "@/lib/endpoints/play";
import type { Json } from "@/lib/types/database.types";
import { useDict } from "@/lib/i18n/client";
import { localize } from "@/lib/i18n/localize";
import { assetName } from "@/lib/rules/assets";
import { DiceProvider, useDice } from "./dice/diceTray";
import { ClearLogButton, RollLine, RollLogProvider, RollTerminal, useRollLog } from "./rollLog";
import AppletFrame from "./table/appletFrame";
import AddApplets from "./table/addApplets";
import MapTab from "./map/mapTab";
import {
  appletAllowed,
  assetApplet,
  BOARD,
  characterApplet,
  noteApplet,
  placeFor,
  wikiApplet,
  statApplet,
  TABS,
  type AppletId,
  type CharacterKind,
  type FixedApplet,
  type Place,
  type Tab,
  type TableLayout,
  type View,
  ZOOM,
} from "./table/layout";
import {
  NoteApplet,
  NotesProvider,
  RetinueApplet,
  RetinueProvider,
  RulesApplet,
  useCampaignNotes,
  useCampaignRetinue,
  useCampaignWiki,
  WikiApplet,
  WikiProvider,
} from "./table/textApplets";
import LiveStatBlock from "./table/liveStatBlock";
import { GearApplet, JournalTab, PerksApplet, SeatSession, SkillsApplet, VitalsApplet } from "./table/sheetApplets";
import { MemberApplet, PartyProvider, useMemberName, useParty } from "./table/party";
import { SceneProvider } from "./table/scene";
import { InitiativeApplet, SituationApplet } from "./table/situation";

const ICONS: Record<FixedApplet, React.ReactNode> = {
  vitals: <GiHeartBeats />,
  skills: <GiSkills />,
  gear: <GiBackpack />,
  perks: <GiSpellBook />,
  situation: <GiCampfire />,
  initiative: <GiSprint />,
  rules: <GiBookCover />,
};

/** The DM's own dice, kept apart from the character's (whose rolls go in under the character's name) */
const DmDice = createContext<ReturnType<typeof useDice> | null>(null);
const CaptureDmDice: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <DmDice.Provider value={useDice()}>{children}</DmDice.Provider>
);

const barButton =
  "relative inline-flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-md bg-transparent px-2 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 disabled:opacity-40";
const barOn = "bg-zinc-800 text-zinc-100";

/** A one-character applet's title: the character, and which part of them */
const MemberTitle: React.FC<{ id: number; kind: CharacterKind }> = ({ id, kind }) => {
  const t = useDict().play.table;
  const name = useMemberName(id) ?? "…";
  return <>{kind === "char" ? name : `${name} · ${t.kinds[kind]}`}</>;
};

/** A note applet's title: the note, and whose it is */
const NoteTitle: React.FC<{ id: number }> = ({ id }) => {
  const t = useDict().play.table;
  const note = useCampaignNotes().find((n) => n.id === id);
  if (!note) return <>{t.applets.note}</>;
  return <>{`${note.title || t.notes.untitled}${note.character?.name ? ` · ${note.character.name}` : ""}`}</>;
};

/** A wiki applet's title: the entry */
const WikiTitle: React.FC<{ id: number }> = ({ id }) => {
  const t = useDict().play.table;
  return <>{useCampaignWiki().find((e) => e.id === id)?.title ?? t.applets.wiki}</>;
};

const AssetTitle: React.FC<{ id: number }> = ({ id }) => {
  const dict = useDict();
  const a = useCampaignRetinue().find((x) => x.id === id);
  return <>{a ? (a.nickname?.trim() || localize(assetName(a.body), dict.lang)) : dict.play.table.applets.asset}</>;
};

const KIND_ICONS: Record<CharacterKind, React.ReactNode> = {
  char: <GiCampfire />,
  pools: <GiHeartBeats />,
  purse: <GiTwoCoins />,
  items: <GiBackpack />,
  perks: <GiSpellBook />,
};

type Props = {
  campaignId: number;
  campaignName: string;
  isDm: boolean;
  /** The character whose journal and applets are open; null when there's none */
  seat: Seat | null;
  /** Every seat the user may open in this campaign, for the switcher */
  seats: Seat[];
  /** The layout to start with, from the cookie */
  initialLayout: TableLayout;
};

type LayoutApi = {
  layout: TableLayout;
  setLayout: React.Dispatch<React.SetStateAction<TableLayout>>;
  /** The newest roll seen in the log; later ones are new */
  seenId: number;
  setSeenId: (id: number) => void;
};
const LayoutContext = createContext<LayoutApi | null>(null);

/** Zoom: one step of the buttons, and how far the wheel zooms per pixel scrolled */
const ZOOM_STEP = 1.25;
const WHEEL = 0.0015;

const boardTransform = (v: View) => `scale(${v.z}) translate(${-v.x}px, ${-v.y}px)`;

/**
 * The table's board: larger than the screen, dotted, moved and zoomed with
 * one transform, like the map. Drag its empty space to pan (one finger on a
 * touch screen); the wheel over empty space, two fingers, or the buttons
 * zoom. Over an applet the wheel scrolls the applet; with Ctrl (a trackpad
 * pinch) it zooms anywhere. Nothing outside the board ever shows: the view
 * stays on it, and it zooms out only until the board fills the screen.
 * Where it's left is saved a moment after it stops moving.
 *
 * The transform is written straight to the page, not through React: a pan or a
 * zoom moves the board and nothing on it is rendered again, however many
 * applets lie there.
 */
const Board: React.FC<{
  view: View;
  onView: (view: View) => void;
  viewRef: React.RefObject<View>;
  children: React.ReactNode;
}> = ({ view: saved, onView, viewRef, children }) => {
  const t = useDict().play.table;
  const area = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const saving = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The first view, for the server's drawing; from then on setView() moves the board
  const [first] = useState<View>(saved);
  const [percent, setPercent] = useState(Math.round(saved.z * 100));
  const [panning, setPanning] = useState(false);
  const live = useRef(first);

  /** A zoom within reach: no further out than the board filling the screen */
  const limitZoom = (z: number) => {
    const fill = Math.max((area.current?.clientWidth ?? 0) / BOARD.w, (area.current?.clientHeight ?? 0) / BOARD.h);
    return Math.min(ZOOM.max, Math.max(ZOOM.min, fill, z));
  };
  // Keeps the screen on the board: nothing beyond its edges shows
  const clamp = (v: View): View => {
    const z = limitZoom(v.z);
    const w = (area.current?.clientWidth ?? 0) / z;
    const h = (area.current?.clientHeight ?? 0) / z;
    return {
      z,
      x: Math.min(Math.max(0, BOARD.w - w), Math.max(0, v.x)),
      y: Math.min(Math.max(0, BOARD.h - h), Math.max(0, v.y)),
    };
  };
  const setView = (v: View) => {
    const next = clamp(v);
    live.current = next;
    viewRef.current = next;
    if (board.current) board.current.style.transform = boardTransform(next);
    setPercent(Math.round(next.z * 100));
    if (saving.current) clearTimeout(saving.current);
    saving.current = setTimeout(() => onView(live.current), 400);
  };
  // The saved view, and the view whenever the screen changes size, kept on the board
  useEffect(() => {
    const el = area.current;
    viewRef.current = live.current;
    const fit = () => {
      const next = clamp(live.current);
      if (next.x !== live.current.x || next.y !== live.current.y || next.z !== live.current.z) setView(next);
    };
    fit();
    const observer = el ? new ResizeObserver(fit) : null;
    if (el) observer?.observe(el);
    return () => {
      observer?.disconnect();
      if (saving.current) clearTimeout(saving.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on mount; clamp only reads refs
  }, []);

  /** Zooms by a factor, keeping the board's point under (sx, sy) on the screen where it is */
  const zoomAt = (factor: number, sx: number, sy: number) => {
    const v = live.current;
    const z = limitZoom(v.z * factor);
    setView({ z, x: v.x + sx / v.z - sx / z, y: v.y + sy / v.z - sy / z });
  };
  const zoomCentre = (factor: number) => zoomAt(factor, (area.current?.clientWidth ?? 0) / 2, (area.current?.clientHeight ?? 0) / 2);

  // The wheel needs a listener that can stop the page zooming (Ctrl + wheel is a trackpad pinch)
  // (zoomAt reads the view from refs, so the first one stays good)
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      const overApplet = (e.target as HTMLElement).closest("[data-applet]");
      if (overApplet && !e.ctrlKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? WHEEL * 6 : WHEEL)), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once; zoomAt only reads refs
  }, []);

  // Pointers down on the board's empty space: one pans, two pinch
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<
    | { kind: "pan"; x0: number; y0: number; view: View }
    | { kind: "pinch"; dist: number; mx: number; my: number; view: View }
    | null
  >(null);
  const local = (e: { clientX: number; clientY: number }) => {
    const r = area.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const startGesture = () => {
    const pts = [...pointers.current.values()];
    if (pts.length === 1) gesture.current = { kind: "pan", x0: pts[0].x, y0: pts[0].y, view: live.current };
    else if (pts.length === 2) {
      const [a, b] = pts;
      gesture.current = { kind: "pinch", dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, view: live.current };
    }
  };
  const down = (e: React.PointerEvent) => {
    if (e.target !== board.current && e.target !== area.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, local(e));
    startGesture();
    setPanning(true);
  };
  const moveAny = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, local(e));
    const g = gesture.current;
    if (!g) return;
    const pts = [...pointers.current.values()];
    if (g.kind === "pan" && pts.length === 1) {
      setView({ ...g.view, x: g.view.x - (pts[0].x - g.x0) / g.view.z, y: g.view.y - (pts[0].y - g.y0) / g.view.z });
    } else if (g.kind === "pinch" && pts.length === 2) {
      const [a, b] = pts;
      const z = limitZoom(g.view.z * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist));
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      // The board point that was under the fingers' midpoint stays under it
      const bx = g.view.x + g.mx / g.view.z;
      const by = g.view.y + g.my / g.view.z;
      setView({ z, x: bx - mx / z, y: by - my / z });
    }
  };
  const up = (e: React.PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    startGesture();
    if (pointers.current.size === 0) {
      gesture.current = null;
      setPanning(false);
    }
  };

  const zoomButton =
    "inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-lg bg-transparent px-2 text-xs font-semibold tabular-nums text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100";

  return (
    <div
      ref={area}
      onPointerDown={down}
      onPointerMove={moveAny}
      onPointerUp={up}
      onPointerCancel={up}
      className={twMerge("absolute inset-0 touch-none overflow-hidden", panning ? "cursor-grabbing" : "cursor-grab")}
    >
      <div
        ref={board}
        className="table-dots absolute top-0 left-0 origin-top-left"
        style={{ width: BOARD.w, height: BOARD.h, transform: boardTransform(first) }}
      >
        {children}
      </div>

      {/* Zoom, as on the map */}
      <div className="absolute right-3 bottom-3 z-30 flex gap-1 rounded-xl border border-line bg-zinc-900/90 p-1 shadow-lg">
        <button type="button" className={zoomButton} onClick={() => zoomCentre(1 / ZOOM_STEP)} title={t.zoomOut} aria-label={t.zoomOut}>
          <FaMagnifyingGlassMinus aria-hidden />
        </button>
        <button
          type="button"
          className={zoomButton}
          onClick={() => zoomCentre(1 / live.current.z)}
          title={t.zoomReset}
          aria-label={t.zoomReset}
        >
          {percent} %
        </button>
        <button type="button" className={zoomButton} onClick={() => zoomCentre(ZOOM_STEP)} title={t.zoomIn} aria-label={t.zoomIn}>
          <FaMagnifyingGlassPlus aria-hidden />
        </button>
      </div>
    </div>
  );
};

/** What applets and their windows can do; the same object for as long as the table is open */
type TableActions = {
  open: (id: AppletId) => void;
  close: (id: AppletId) => void;
  focus: (id: AppletId) => void;
  move: (id: AppletId, place: Place) => void;
  openJournal: (characterId: number) => void;
  scale: () => number;
};

/** Which applets are open, as one sorted text, so it changes only when one opens or closes */
const OpenApplets = createContext("");

const NoteBody: React.FC<{ id: number }> = ({ id }) => <NoteApplet note={useCampaignNotes().find((n) => n.id === id)} />;
const WikiBody: React.FC<{ id: number }> = ({ id }) => <WikiApplet entry={useCampaignWiki().find((e) => e.id === id)} />;
const StatBody: React.FC<{ id: number; campaignId: number }> = ({ id, campaignId }) => (
  <LiveStatBlock entry={useCampaignWiki().find((e) => e.id === id)} campaignId={campaignId} />
);
const RetinueBody: React.FC<{ id: number }> = ({ id }) => <RetinueApplet asset={useCampaignRetinue().find((a) => a.id === id)} />;
const SituationBody: React.FC<{ campaignId: number; actions: TableActions }> = ({ campaignId, actions }) => {
  const open = useContext(OpenApplets).split("|");
  return (
    <SituationApplet campaignId={campaignId} isOpen={(id) => open.includes(id)} onUndock={actions.open} onOpenJournal={actions.openJournal} />
  );
};

/**
 * What an applet shows. Each looks up its own data, so it's rendered again
 * only when that data changes, never because a window moved or another applet
 * changed.
 */
const AppletBody = memo(function AppletBody({ id, campaignId, actions }: { id: AppletId; campaignId: number; actions: TableActions }) {
  const one = characterApplet(id);
  if (one) return <MemberApplet id={one.characterId} kind={one.kind} />;
  const noteId = noteApplet(id);
  if (noteId !== null) return <NoteBody id={noteId} />;
  const entryId = wikiApplet(id);
  if (entryId !== null) return <WikiBody id={entryId} />;
  const statId = statApplet(id);
  if (statId !== null) return <StatBody id={statId} campaignId={campaignId} />;
  const assetId = assetApplet(id);
  if (assetId !== null) return <RetinueBody id={assetId} />;
  switch (id as FixedApplet) {
    case "vitals":
      return <VitalsApplet />;
    case "skills":
      return <SkillsApplet />;
    case "gear":
      return <GearApplet />;
    case "perks":
      return <PerksApplet />;
    case "situation":
      return <SituationBody campaignId={campaignId} actions={actions} />;
    case "initiative":
      return <InitiativeApplet />;
    case "rules":
      return <RulesApplet />;
  }
});

/** An applet in its window on the board */
const AppletWindow = memo(function AppletWindow({
  id,
  place,
  z,
  onTop,
  campaignId,
  actions,
}: {
  id: AppletId;
  place: Place;
  z: number;
  onTop: boolean;
  campaignId: number;
  actions: TableActions;
}) {
  const t = useDict().play.table;
  const one = characterApplet(id);
  const noteId = noteApplet(id);
  const entryId = wikiApplet(id);
  const statId = statApplet(id);
  const assetId = assetApplet(id);
  const text = noteId !== null || entryId !== null || assetId !== null;
  const fixed = id as FixedApplet;
  return (
    <AppletFrame
      title={
        one ? (
          <MemberTitle id={one.characterId} kind={one.kind} />
        ) : noteId !== null ? (
          <NoteTitle id={noteId} />
        ) : entryId !== null ? (
          <WikiTitle id={entryId} />
        ) : statId !== null ? (
          <WikiTitle id={statId} />
        ) : assetId !== null ? (
          <AssetTitle id={assetId} />
        ) : (
          t.applets[fixed]
        )
      }
      label={
        one
          ? t.kinds[one.kind]
          : noteId !== null
            ? t.applets.note
            : entryId !== null
              ? t.applets.wiki
              : statId !== null
                ? t.applets.stat
                : assetId !== null
                  ? t.applets.asset
                  : t.applets[fixed]
      }
      icon={
        one ? (
          KIND_ICONS[one.kind]
        ) : noteId !== null ? (
          <GiQuillInk />
        ) : entryId !== null ? (
          <GiScrollUnfurled />
        ) : statId !== null ? (
          <GiSwordsEmblem />
        ) : assetId !== null ? (
          <GiWolfHowl />
        ) : (
          ICONS[fixed]
        )
      }
      getScale={actions.scale}
      rect={place}
      z={z}
      onTop={onTop}
      onChange={(next) => actions.move(id, next)}
      onFocus={() => actions.focus(id)}
      onClose={() => actions.close(id)}
      className="cursor-auto"
      bodyClassName={id === "rules" || text ? "overflow-hidden p-0" : undefined}
    >
      <AppletBody id={id} campaignId={campaignId} actions={actions} />
    </AppletFrame>
  );
});

// The other two tabs stay mounted behind the table; they have no business rendering when it changes
const JournalPane = memo(JournalTab);
const MapPane = memo(MapTab);

const Table: React.FC<Omit<Props, "initialLayout"> & { onOptions: () => void }> = ({
  campaignId,
  campaignName,
  isDm,
  seat,
  seats,
  onOptions,
}) => {
  const { layout, setLayout, seenId, setSeenId } = useContext(LayoutContext)!;
  const dict = useDict();
  const tp = dict.play;
  const t = tp.table;
  const router = useRouter();
  const back = `/campaigns/${campaignId}`;
  const dmDice = useContext(DmDice);
  const dice = useDice();
  const log = useRollLog();
  const party = useParty();
  const notes = useCampaignNotes();
  const wiki = useCampaignWiki();
  const retinue = useCampaignRetinue();
  const viewRef = useRef(layout.view);
  const [adding, setAdding] = useState(false);

  const setTab = (tab: Tab) => setLayout((l) => ({ ...l, tab }));
  const isOpen = (id: AppletId) => layout.open.some((o) => o.id === id);
  const actions = useMemo(
    (): TableActions => ({
      // A new applet lands in view; one already open comes to the top, unfolded
      open: (id) =>
        setLayout((l) => {
          const found = l.open.find((o) => o.id === id);
          return {
            ...l,
            tab: "table",
            open: [
              ...l.open.filter((o) => o.id !== id),
              { id, place: found ? { ...found.place, folded: false } : placeFor(id, viewRef.current, l.open.length) },
            ],
          };
        }),
      close: (id) => setLayout((l) => ({ ...l, open: l.open.filter((o) => o.id !== id) })),
      focus: (id) =>
        setLayout((l) => {
          const found = l.open.find((o) => o.id === id);
          return found && l.open[l.open.length - 1] !== found ? { ...l, open: [...l.open.filter((o) => o !== found), found] } : l;
        }),
      move: (id, place) => setLayout((l) => ({ ...l, open: l.open.map((o) => (o.id === id ? { ...o, place } : o)) })),
      openJournal: (characterId) => {
        setLayout((l) => ({ ...l, tab: "journal" }));
        router.push(`${back}/play/${characterId}`);
      },
      scale: () => viewRef.current.z,
    }),
    [setLayout, router, back],
  );
  const onScene = useCallback(
    (next: (scene: TableLayout["scene"]) => TableLayout["scene"]) => setLayout((l) => ({ ...l, scene: next(l.scene) })),
    [setLayout],
  );
  // From the add modal: lays an applet on the table, or takes it off
  const toggle = (id: AppletId) => (isOpen(id) ? actions.close(id) : actions.open(id));

  // The log floats over every tab. Rolls that came in while it was closed are new, and float up briefly.
  const newestId = log?.rolls[0]?.id ?? 0;
  const logOpen = layout.log.open;
  const unread = logOpen || !log ? [] : log.rolls.filter((r) => r.id > Math.max(seenId, log.baseline));
  const toggleLog = () => {
    setSeenId(newestId);
    setLayout((l) => ({ ...l, log: { ...l.log, open: !l.log.open } }));
  };

  const top = layout.open[layout.open.length - 1]?.id;
  // In a fixed order on the page (moving a frame would reset the rules); the stacking is only z
  const windows = [...layout.open].sort((a, b) => a.id.localeCompare(b.id));
  // Every tab stays mounted (the book keeps its page, the board its scroll, the rules their place); only one shows
  const tabClass = (tab: Tab) => (layout.tab === tab ? "visible" : "invisible pointer-events-none");
  const tabIcon: Record<Tab, React.ReactNode> = { journal: <GiOpenBook />, map: <GiTreasureMap />, table: <GiCampfire /> };

  return (
    <SceneProvider enabled={isDm} scene={layout.scene} onScene={onScene}>
    <OpenApplets.Provider value={windows.map((o) => o.id).join("|")}>
    <div className="full-bleed flex h-[calc(100dvh-3rem)] flex-col overflow-hidden font-sans text-zinc-100 md:h-dvh">
      {/* The bar: back, whose table, the tabs, the applets */}
      <header className="flex h-11 shrink-0 items-center gap-1 overflow-x-auto px-2 sm:px-3">
        <Link href={back} className={twMerge(barButton, "max-w-[30vw]")} title={tp.backToCampaign}>
          <FaArrowLeft className="shrink-0" aria-hidden />
          <span className="hidden truncate sm:inline">{campaignName}</span>
        </Link>
        {seats.length > 1 && seat && (
          <select
            aria-label={tp.seat}
            value={seat.characterId}
            onChange={(e) => router.push(`${back}/play/${e.target.value}`)}
            className="h-7 w-auto shrink-0 rounded-md border border-line bg-zinc-900 px-2 py-0 text-xs text-zinc-100"
          >
            {seats.map((s) => (
              <option key={s.characterId} value={s.characterId}>
                {s.characterName}
              </option>
            ))}
          </select>
        )}

        <div role="tablist" aria-label={t.tabsLabel} className="mx-auto flex shrink-0 gap-0.5 rounded-lg border border-line bg-surface p-0.5">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={layout.tab === tab}
              onClick={() => setTab(tab)}
              disabled={tab === "journal" && !seat}
              className={twMerge(barButton, "h-7", layout.tab === tab && "bg-zinc-100 text-zinc-900 hover:bg-white hover:text-zinc-900")}
            >
              {tabIcon[tab]} <span className="hidden sm:inline">{t.tabs[tab]}</span>
            </button>
          ))}
        </div>

        <div role="group" aria-label={t.appletsLabel} className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => setAdding(true)}
            title={t.add}
            aria-label={t.add}
            className={twMerge(barButton, "gap-1 border border-line px-2")}
          >
            <FaPlus className="h-3 w-3" aria-hidden /> <span className="hidden sm:inline">{t.add}</span>
          </button>
          <span className="mx-1 h-4 w-px shrink-0 bg-line" aria-hidden />
          <button
            type="button"
            onClick={toggleLog}
            aria-pressed={logOpen}
            aria-label={t.log}
            title={unread.length ? `${t.log}: ${t.newRolls(unread.length)}` : t.log}
            className={twMerge(barButton, "w-7 px-0 text-sm", logOpen && barOn)}
          >
            <FaTerminal aria-hidden />
            {unread.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-dnd-red px-1 text-[10px] font-bold leading-4 text-white">
                {unread.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => (isDm && dmDice ? dmDice : dice).open()}
            title={dict.dice.open}
            aria-label={dict.dice.open}
            className={twMerge(barButton, "w-7 px-0 text-base")}
          >
            <GiRollingDices aria-hidden />
          </button>
          {seat && (
            <button type="button" onClick={onOptions} title={tp.options} aria-label={tp.options} className={twMerge(barButton, "w-7 px-0")}>
              <FaGear aria-hidden />
            </button>
          )}
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        {/* The journal: the character's panel beside the book, on the blurred, tinted backdrop, as it always was */}
        <section aria-label={t.tabs.journal} className={twMerge("absolute inset-0 flex px-3 pb-3 sm:px-5 sm:pb-5", tabClass("journal"))}>
          {seat ? <JournalPane /> : <p className="m-auto text-xs text-zinc-500">{t.noJournal}</p>}
        </section>

        {/* The map: a card of its own, the DM's map with everyone's tokens */}
        <section aria-label={t.tabs.map} className={twMerge("absolute inset-0 flex px-3 pb-3 sm:px-5 sm:pb-5", tabClass("map"))}>
          <div className="relative flex-1 overflow-hidden rounded-2xl border border-line bg-zinc-950/70">
            <MapPane campaignId={campaignId} isDm={isDm} />
          </div>
        </section>

        {/* The table: a board larger than the screen, with the applets lying on it */}
        <section aria-label={t.tabs.table} className={twMerge("absolute inset-0 overflow-hidden border-t border-line", tabClass("table"))}>
          <Board view={layout.view} viewRef={viewRef} onView={(view) => setLayout((l) => ({ ...l, view }))}>
            {windows.map((o) => (
              <AppletWindow
                key={o.id}
                id={o.id}
                place={o.place}
                z={10 + layout.open.indexOf(o)}
                onTop={o.id === top}
                campaignId={campaignId}
                actions={actions}
              />
            ))}
          </Board>
        </section>

        {/* Over every tab: the roll log, and new rolls floating up while it's closed */}
        <div className="pointer-events-none absolute inset-0 z-40">
          {logOpen && (
            <AppletFrame
              title={t.log}
              label={t.log}
              icon={<FaTerminal />}
              rect={layout.log.rect}
              z={1}
              onTop
              onChange={(rect) => setLayout((l) => ({ ...l, log: { ...l.log, rect } }))}
              onFocus={() => {}}
              onClose={toggleLog}
              variant="terminal"
              className="pointer-events-auto"
              actions={<ClearLogButton />}
            >
              <RollTerminal />
            </AppletFrame>
          )}
          {unread.length > 0 && (
            <div className="absolute bottom-3 left-3 flex max-w-[min(32rem,90%)] flex-col gap-0.5 font-mono text-[11px]">
              {unread
                .slice(0, 3)
                .reverse()
                .map((r) => (
                  <RollLine key={r.id} row={r} className="roll-ghost rounded bg-zinc-950/85 px-2 py-0.5 shadow" />
                ))}
            </div>
          )}
        </div>
      </div>

      <AddApplets
        isOpen={adding}
        onClose={() => setAdding(false)}
        has={isOpen}
        onToggle={toggle}
        allowed={(id) => appletAllowed(id, !!seat, isDm)}
        icons={ICONS}
        characters={(party?.members ?? []).map((m) => ({ id: m.seat.characterId, name: m.character.name, image: m.character.image_url }))}
        notes={notes}
        wiki={wiki}
        retinue={retinue}
        isDm={isDm}
      />
    </div>
    </OpenApplets.Provider>
    </SceneProvider>
  );
};

/**
 * The table's layout, for the Table alone. It sits above the character's
 * session, so nothing resets when the character finishes loading, and hands
 * the rest down untouched: moving a window doesn't render the providers.
 */
const LayoutProvider: React.FC<{ campaignId: number; initial: TableLayout; children: React.ReactNode }> = ({ campaignId, initial, children }) => {
  const [layout, setLayout] = useState<TableLayout>(initial);
  const [seenId, setSeenId] = useState(0);

  // Kept on the account, so the table follows the user to any device and the
  // server draws it the same next time; saved a moment after the last change
  const firstSave = useRef(true);
  // A change not saved yet, written at once when the table closes or the tab is hidden
  const pending = useRef<TableLayout | null>(null);
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    pending.current = layout;
    const timer = setTimeout(() => {
      pending.current = null;
      saveTableLayout(campaignId, layout as unknown as Json).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [campaignId, layout]);
  useEffect(() => {
    const flush = () => {
      if (!pending.current) return;
      const l = pending.current;
      pending.current = null;
      saveTableLayout(campaignId, l as unknown as Json).catch(() => {});
    };
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [campaignId]);

  const api = useMemo(() => ({ layout, setLayout, seenId, setSeenId }), [layout, seenId]);
  return <LayoutContext.Provider value={api}>{children}</LayoutContext.Provider>;
};

const Workspace: React.FC<Props> = ({ initialLayout, ...props }) => {
  const dict = useDict();
  const [optionsOpen, setOptionsOpen] = useState(false);
  const { seat, isDm } = props;

  // A player's own dice roll under their character's name, the DM's under "DM"
  const roller =
    !isDm && seat
      ? { who: seat.characterName, characterId: seat.characterId }
      : { who: dict.play.rollLog.dm, characterId: null };
  return (
    <LayoutProvider campaignId={props.campaignId} initial={initialLayout}>
    <RollLogProvider campaignId={props.campaignId} isDm={isDm}>
      <NotesProvider campaignId={props.campaignId}>
      <WikiProvider campaignId={props.campaignId}>
      <RetinueProvider campaignId={props.campaignId}>
      <PartyProvider campaignId={props.campaignId} enabled={isDm}>
        <DiceProvider roller={roller}>
          <CaptureDmDice>
            <SeatSession seat={seat} optionsOpen={optionsOpen} onOptionsClose={() => setOptionsOpen(false)}>
              <Table
                {...props}
                onOptions={() => setOptionsOpen(true)}
              />
            </SeatSession>
          </CaptureDmDice>
        </DiceProvider>
      </PartyProvider>
      </RetinueProvider>
      </WikiProvider>
      </NotesProvider>
    </RollLogProvider>
    </LayoutProvider>
  );
};

export default Workspace;
