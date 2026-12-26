"use client";

// The map tab at the table: the map the DM shows, with its tokens, live for
// everyone. The DM picks the map from the library, opens it in the editor,
// lays tokens (the party's characters and creatures), changes or removes them,
// and decides who may move them (everyone, players only their own character,
// or only the DM). A chosen token shows where it walks and runs, and how far it shoots.
// Anyone lays spell templates; whoever laid one, or the DM, moves, changes or
// removes it, and the DM can lay secret ones.

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  FaBookOpen,
  FaCompress,
  FaDisplay,
  FaLocationCrosshairs,
  FaLock,
  FaLockOpen,
  FaShapes,
  FaPersonWalking,
  FaUserLock,
  FaEye,
  FaEyeSlash,
  FaMagnifyingGlassMinus,
  FaMagnifyingGlassPlus,
  FaPen,
  FaPlus,
  FaTrash,
  FaXmark,
  FaSun,
  FaAnglesLeft,
  FaAnglesRight,
  FaChessPawn,
} from "react-icons/fa6";
import { GiCampfire, GiCandleLight, GiFog, GiLanternFlame, GiStoneWall, GiTorch } from "react-icons/gi";
import { twMerge } from "tailwind-merge";
import { createClient } from "@/utils/supabase/client";
import { joinLive } from "@/lib/liveChannel";
import { useDict } from "@/lib/i18n/client";
import {
  addTemplate,
  addToken,
  changeTemplate,
  changeToken,
  clearTemplates,
  fetchTemplates,
  type MapMoves,
  removeTemplate,
  setMapMoves,
  type TemplatePatch,
  type TemplateRow,
  fetchFog,
  fetchMap,
  fetchShownMap,
  fetchTokens,
  mapImage,
  updateMap,
  moveToken,
  removeToken,
  saveFog,
  showMap,
  type Fog,
  uploadTokenImage,
  type MapRow,
  type Token,
} from "@/lib/endpoints/maps";
import { readCutoffs, readOpenings, readWalls, storeWalls, TOKEN_COLOURS, WEAPON_RANGES, type ReachView, type WeaponRange } from "@/lib/rules/maps";
import { addFogOp, readFogOps, type FogOp } from "@/lib/rules/fog";
import { isLightKind, LIGHT_KINDS, LIGHTS, MAX_LIGHTS, readLighting, SKIES, type LightKind, type Lighting, type MapLight } from "@/lib/rules/light";
import { readShape, TEMPLATE_COLOURS, TEMPLATE_SHAPES, type Template } from "@/lib/rules/templates";
import Modal from "@/components/ui/modal";
import Segmented from "@/components/ui/segmented";
import { useParty } from "../table/party";
import { useScene, type SceneMember, type SceneToken } from "../table/scene";
import { prepareImage } from "@/lib/hooks/useImageUpload";
import MapCanvas, { type CanvasApi, type CanvasFog, type CanvasTemplate, type TemplateDraft } from "./mapCanvas";
import MapEditor from "./mapEditor";
import MapLibrary from "./mapLibrary";
import { useLiveMap } from "./liveMap";

const SIZES = [0.5, 1, 2, 3, 4];

/** The fog as the table uses it; none until the DM turns it on for this map */
type FogState = { enabled: boolean; vision: boolean; vision_radius: number; ops: FogOp[]; light: Lighting };
const remembered = (key: string, fallback: boolean) => {
  try {
    const v = typeof window === "undefined" ? null : window.localStorage.getItem(key);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
};
const remember = (key: string, on: boolean) => {
  try {
    window.localStorage.setItem(key, on ? "1" : "0");
  } catch {
    // Private windows may refuse; it just isn't remembered
  }
};

const NO_LIGHTING = readLighting(null);
const fogOf = (row: Fog | null): FogState | null =>
  row && { enabled: row.enabled, vision: row.vision, vision_radius: row.vision_radius, ops: readFogOps(row.ops), light: readLighting(row.light) };

const toolButton =
  "inline-flex h-8 items-center gap-1.5 rounded-lg bg-transparent px-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100";
const floating = "rounded-xl border border-line bg-zinc-900/90 p-1 shadow-lg";

const MapTab: React.FC<{
  campaignId: number;
  isDm: boolean;
  /** The table screen: what the players see plus what the DM has chosen, and nothing on it can be changed */
  screen?: boolean;
}> = ({ campaignId, isDm: dm, screen = false }) => {
  const isDm = dm && !screen;
  const dict = useDict();
  const t = dict.play.map;
  const party = useParty();
  const scene = useScene();
  const [map, setMap] = useState<MapRow | null>(null);
  const [tokens, setTokens] = useState<Token[]>([]);
  // Who moves tokens, who I am and which characters are mine (for "own")
  const [moves, setMoves] = useState<MapMoves>("all");
  // The DM is preparing the map: the players and the table screen see none
  const [mapHidden, setMapHidden] = useState(false);
  const [me, setMe] = useState<string | null>(null);
  const [myName, setMyName] = useState("");
  const [mine, setMine] = useState<Set<number>>(new Set());
  // Templates, the one chosen, and the template tool (its shape, width and colour)
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [chosenTemplate, setChosenTemplate] = useState<number | null>(null);
  const [templating, setTemplating] = useState(false);
  const [draft, setDraft] = useState<TemplateDraft>({ shape: "circle", width: 1, color: TEMPLATE_COLOURS[0] });
  const [secretDraft, setSecretDraft] = useState(false);
  // What's drawn round the chosen token, and its panel
  const [reachSet, setReachSet] = useState<ReachSettings>({ walk: true, run: true, aim: false, weapon: "thrown", normal: 4, long: 12 });
  const [reachPanel, setReachPanel] = useState(false);
  const reachView: ReachView = { walk: reachSet.walk, run: reachSet.run, range: reachSet.aim ? { normal: reachSet.normal, long: reachSet.long } : null };
  const openingsSaving = useRef(0);
  const openingsQueue = useRef<Promise<void>>(Promise.resolve());
  const templateSaving = useRef(new Set<number>());
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  // The token waiting for a click to jump to
  const [teleporting, setTeleporting] = useState<number | null>(null);
  const [library, setLibrary] = useState(false);
  const [libVersion, setLibVersion] = useState(0);
  const [editing, setEditing] = useState<MapRow | null>(null);
  const [adding, setAdding] = useState(false);
  // A new token waiting for a click to say where it stands
  const [placing, setPlacing] = useState<Placing | null>(null);
  // Kept on this device; only read once the map is there, so never on the server
  const [showWalls, setShowWalls] = useState(() => remembered("map-walls", true));
  const [folded, setFolded] = useState(() => remembered("map-menu-folded", typeof window !== "undefined" && window.innerWidth < 768));
  // Fog: the state, the DM's panel, brush and see-through (the DM's own, never saved)
  const [fog, setFog] = useState<FogState | null>(null);
  const [fogPanel, setFogPanel] = useState(false);
  const [paint, setPaint] = useState<"reveal" | "hide" | null>(null);
  const [brush, setBrush] = useState(2);
  const [seeThrough, setSeeThrough] = useState(true);
  // Lighting: the DM's panel, the kind being laid, and the light chosen
  const [lightPanel, setLightPanel] = useState(false);
  const [laying, setLaying] = useState<LightKind | null>(null);
  const [chosenLight, setChosenLight] = useState<number | null>(null);
  const fogSaving = useRef(0);
  const fogRef = useRef<FogState | null>(null);
  const canvas = useRef<CanvasApi>(null);
  const mapRef = useRef<MapRow | null>(null);
  const moving = useRef(new Set<number>());
  // Others' tokens, templates and fog strokes in motion; mine sent as I drag
  const live = useLiveMap(campaignId, map?.id ?? null, myName || (isDm ? t.live.dm : t.live.someone), {
    follow: screen,
    onRecheck: isDm && !screen ? undefined : () => rereadTokens(),
    // A secret template stays the DM's own
    focus: isDm
      ? { token: tokens.some((tk) => tk.id === selected && tk.hidden) ? null : selected, reach: reachView, template: templates.some((tp) => tp.id === chosenTemplate && !tp.secret) ? chosenTemplate : null }
      : null,
  });
  const settled = live.settled;

  const failed = (e: unknown) => toast.error(e instanceof Error ? `${t.saveFailed} ${e.message}` : t.saveFailed);

  /** A token just hidden is gone from what the database gives us, without a word about it */
  const rereadTokens = () => {
    const id = mapRef.current?.id;
    if (!id) return;
    fetchTokens(campaignId, id)
      .then((rows) => {
        if (mapRef.current?.id !== id) return;
        setTokens((ts) => rows.map((r) => (moving.current.has(r.id) ? (ts.find((x) => x.id === r.id) ?? r) : r)));
      })
      .catch(() => {});
  };

  /** Shows a map (or none), once its tokens and fog are read: never the bare map before its fog */
  const load = async (m: MapRow | null) => {
    const before = mapRef.current;
    mapRef.current = m;
    let read: [Token[], Fog | null, TemplateRow[]] = [[], null, []];
    try {
      if (m) read = await Promise.all([fetchTokens(campaignId, m.id), fetchFog(campaignId, m.id), fetchTemplates(campaignId, m.id)]);
    } catch (e) {
      if (mapRef.current === m) mapRef.current = before;
      throw e;
    }
    // Another map was shown meanwhile
    if (mapRef.current?.id !== m?.id) return;
    const [tk, fg, tp] = read;
    setMap(m);
    setSelected(null);
    setChosenTemplate(null);
    setChosenLight(null);
    setTokens(tk);
    setTemplates(tp);
    fogRef.current = fogOf(fg);
    setFog(fogRef.current);
  };

  /** The DM's change to the fog: shown at once, saved behind it */
  const changeFog = (patch: Partial<FogState>) => {
    if (!map) return;
    const before = fogRef.current;
    const next = { ...(before ?? { enabled: !patch.light, vision: false, vision_radius: 6, ops: [], light: readLighting(null) }), ...patch };
    fogRef.current = next;
    setFog(next);
    fogSaving.current++;
    saveFog(campaignId, map.id, next)
      .catch((e) => {
        fogRef.current = before;
        setFog(before);
        failed(e);
      })
      .finally(() => fogSaving.current--);
  };

  useEffect(() => {
    let live = true;
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id ?? null;
      if (!live || !uid) return;
      setMe(uid);
      supabase
        .from("profiles")
        .select("display_name")
        .eq("id", uid)
        .maybeSingle()
        .then(({ data: p }) => live && setMyName(p?.display_name ?? ""));
      const { data: own } = await supabase.from("characters").select("id").eq("owner", uid);
      if (live) setMine(new Set((own ?? []).map((c) => c.id)));
    });
    fetchShownMap(campaignId)
      .then((shown) => {
        if (!live) return;
        setMoves(shown.moves);
        setMapHidden(shown.hidden);
        return load(shown.hidden && !isDm ? null : shown.map);
      })
      .catch((e) => live && toast.error(e instanceof Error ? `${t.loadFailed} ${e.message}` : t.loadFailed))
      .finally(() => live && setLoaded(true));

    // A screen left on for hours sleeps or loses its connection: read everything again when it's back
    const refresh = () => {
      if (!live || document.visibilityState !== "visible") return;
      fetchShownMap(campaignId)
        .then((shown) => {
          if (!live) return;
          setMapHidden(shown.hidden);
          return load(shown.hidden && !isDm ? null : shown.map);
        })
        .catch(() => {});
    };
    if (screen) document.addEventListener("visibilitychange", refresh);

    const leave = joinLive(
      (supabase) =>
        supabase
          .channel(`map-${campaignId}`)
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "campaigns", filter: `id=eq.${campaignId}` }, (e) => {
            const row = e.new as { map_id: number | null; map_moves?: MapMoves; map_hidden?: boolean };
            if (row.map_moves) setMoves(row.map_moves);
            setMapHidden(!!row.map_hidden);
            const id = row.map_hidden && !isDm ? null : row.map_id;
            if (id === (mapRef.current?.id ?? null)) return;
            (id ? fetchMap(id) : Promise.resolve(null)).then((m) => (live ? load(m) : undefined)).catch(() => {});
          })
          .on("postgres_changes", { event: "UPDATE", schema: "public", table: "maps" }, (e) => {
            const row = e.new as MapRow;
            if (row.id !== mapRef.current?.id || openingsSaving.current > 0) return;
            mapRef.current = row;
            setMap(row);
          })
          .on("postgres_changes", { event: "*", schema: "public", table: "map_tokens", filter: `campaign_id=eq.${campaignId}` }, (e) => {
            if (e.eventType === "DELETE") {
              const id = (e.old as { id: number }).id;
              setTokens((ts) => ts.filter((x) => x.id !== id));
              return;
            }
            const row = e.new as Token;
            if (row.map_id !== mapRef.current?.id) return;
            settled("token", row.id);
            if (moving.current.has(row.id)) return;
            setTokens((ts) => (ts.some((x) => x.id === row.id) ? ts.map((x) => (x.id === row.id ? row : x)) : [...ts, row]));
          })
          .on("postgres_changes", { event: "*", schema: "public", table: "map_templates", filter: `campaign_id=eq.${campaignId}` }, (e) => {
            if (e.eventType === "DELETE") {
              // With row security, a deletion only carries the id
              const id = (e.old as { id: number }).id;
              setTemplates((ts) => ts.filter((x) => x.id !== id));
              return;
            }
            const row = e.new as TemplateRow;
            if (row.map_id !== mapRef.current?.id) return;
            settled("template", row.id);
            if (templateSaving.current.has(row.id)) return;
            setTemplates((ts) => (ts.some((x) => x.id === row.id) ? ts.map((x) => (x.id === row.id ? row : x)) : [...ts, row]));
          })
          .on("postgres_changes", { event: "*", schema: "public", table: "map_fog", filter: `campaign_id=eq.${campaignId}` }, (e) => {
            if (e.eventType === "DELETE") {
              if ((e.old as Fog).map_id === mapRef.current?.id) {
                fogRef.current = null;
                setFog(null);
              }
              return;
            }
            const row = e.new as Fog;
            if (row.map_id !== mapRef.current?.id || fogSaving.current > 0) return;
            fogRef.current = fogOf(row);
            setFog(fogRef.current);
          }),
      (status) => {
        // Anything changed between the first reading and joining, or while it was away
        if (status !== "SUBSCRIBED") return;
        if (screen) refresh();
        else if (!isDm) rereadTokens();
      },
    );
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", refresh);
      leave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per campaign
  }, [campaignId]);

  const move = (id: number, x: number, y: number) => {
    const before = tokens.find((tk) => tk.id === id);
    setTokens((ts) => ts.map((tk) => (tk.id === id ? { ...tk, x, y } : tk)));
    moving.current.add(id);
    moveToken(id, x, y)
      .catch((e) => {
        if (before) setTokens((ts) => ts.map((tk) => (tk.id === id ? before : tk)));
        failed(e);
      })
      .finally(() => moving.current.delete(id));
  };

  const grid = map ? { size: map.grid_size, x: map.grid_x, y: map.grid_y } : { size: 70, x: 0, y: 0 };

  const lay = async ({ token, hidden, onPlaced }: Placing, x: number, y: number) => {
    setPlacing(null);
    if (!map) return;
    try {
      const row = await addToken({ ...token, hidden, campaign_id: campaignId, map_id: map.id, x, y });
      onPlaced?.();
      setTokens((ts) => (ts.some((x) => x.id === row.id) ? ts : [...ts, row]));
      setSelected(row.id);
    } catch (e) {
      failed(e);
    }
  };

  const change = async (id: number, patch: Parameters<typeof changeToken>[1]) => {
    const before = tokens.find((tk) => tk.id === id);
    setTokens((ts) => ts.map((tk) => (tk.id === id ? { ...tk, ...patch } : tk)));
    try {
      await changeToken(id, patch);
      if (patch.hidden) live.sendRecheck();
    } catch (e) {
      if (before) setTokens((ts) => ts.map((tk) => (tk.id === id ? before : tk)));
      failed(e);
    }
  };

  const drop = async (id: number) => {
    setTokens((ts) => ts.filter((tk) => tk.id !== id));
    setSelected(null);
    try {
      await removeToken(id);
    } catch (e) {
      failed(e);
    }
  };

  /** One panel at a time: opens it, or closes it if it's open; without a name closes them all */
  const openPanel = (name?: "fog" | "light" | "areas" | "reach") => {
    setFogPanel(name === "fog" && !fogPanel);
    setLightPanel(name === "light" && !lightPanel);
    setTemplating(name === "areas" && !templating);
    setReachPanel(name === "reach" && !reachPanel);
    setPaint(null);
    setLaying(null);
    setPlacing(null);
  };

  const show = async (m: MapRow | null, hidden = false) => {
    try {
      await showMap(campaignId, m?.id ?? null, hidden);
      setMapHidden(hidden);
      // The same map only shown or hidden: whatever is chosen or open stays
      if (m?.id !== mapRef.current?.id) await load(m);
      setLibrary(false);
    } catch (e) {
      failed(e);
    }
  };

  const chosen = tokens.find((tk) => tk.id === selected) ?? null;
  const canMoveChosen = !!chosen && (isDm || moves === "all" || (moves === "own" && chosen.character_id !== null && mine.has(chosen.character_id)));
  const teleportOn = canMoveChosen && teleporting === chosen.id;
  const waiting = teleportOn || !!placing || !!laying;
  useEffect(() => {
    if (!waiting) return;
    const stop = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setTeleporting(null);
      setPlacing(null);
      setLaying(null);
    };
    window.addEventListener("keydown", stop);
    return () => window.removeEventListener("keydown", stop);
  }, [waiting]);

  // Templates ---------------------------------------------------------------
  const layTemplate = async (tp: Template) => {
    if (!map) return;
    try {
      const row = await addTemplate({
        campaign_id: campaignId,
        map_id: map.id,
        shape: tp.shape,
        x: tp.x,
        y: tp.y,
        angle: tp.angle,
        size: tp.size,
        width: tp.width,
        color: draft.color,
        label: null,
        secret: isDm && secretDraft,
      });
      setTemplates((ts) => (ts.some((x) => x.id === row.id) ? ts : [...ts, row]));
      setChosenTemplate(row.id);
    } catch (e) {
      failed(e);
    }
  };
  const editTemplate = (id: number, patch: TemplatePatch) => {
    const before = templates.find((x) => x.id === id);
    setTemplates((ts) => ts.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    templateSaving.current.add(id);
    changeTemplate(id, patch)
      .catch((e) => {
        if (before) setTemplates((ts) => ts.map((x) => (x.id === id ? before : x)));
        failed(e);
      })
      .finally(() => templateSaving.current.delete(id));
  };
  const dropTemplate = async (id: number) => {
    setTemplates((ts) => ts.filter((x) => x.id !== id));
    setChosenTemplate(null);
    try {
      await removeTemplate(id);
    } catch (e) {
      failed(e);
    }
  };
  const clearAllTemplates = async () => {
    if (!map || !window.confirm(t.templates.clearConfirm)) return;
    setTemplates([]);
    setChosenTemplate(null);
    try {
      await clearTemplates(campaignId, map.id);
    } catch (e) {
      failed(e);
    }
  };
  // Doors and windows: shown at once, saved one after another so the last click wins
  const toggleOpening = (index: number) => {
    const m = mapRef.current;
    if (!m) return;
    const put = (row: MapRow) => {
      mapRef.current = row;
      setMap(row);
    };
    const next = storeWalls(
      readWalls(m.walls),
      readOpenings(m.walls).map((o, i) => (i === index ? { ...o, open: !o.open } : o)),
      readCutoffs(m.walls),
    );
    put({ ...m, walls: next });
    openingsSaving.current++;
    openingsQueue.current = openingsQueue.current
      .then(() => updateMap(m.id, { walls: next }))
      .then(
        () => {},
        async (e) => {
          failed(e);
          // Back to what's saved
          const saved = await fetchMap(m.id).catch(() => null);
          if (saved && mapRef.current?.id === m.id) put(saved);
        },
      )
      .finally(() => openingsSaving.current--);
  };
  const changeMoves = async (next: MapMoves) => {
    const before = moves;
    setMoves(next);
    try {
      await setMapMoves(campaignId, next);
    } catch (e) {
      setMoves(before);
      failed(e);
    }
  };
  const canvasTemplates: CanvasTemplate[] = useMemo(
    () => [
      ...templates
        .filter((tp) => !screen || !tp.secret)
        .map((tp) => ({
          id: tp.id,
          shape: readShape(tp.shape),
          x: tp.x,
          y: tp.y,
          angle: tp.angle,
          size: tp.size,
          width: tp.width,
          color: tp.color,
          label: tp.label,
          secret: tp.secret,
          editable: !screen && (isDm || tp.owner === me),
          // Someone else turning it right now: shown where they have it
          ...live.templates.find((l) => l.id === tp.id)?.t,
        })),
      // Templates others are drawing
      ...live.templates
        .filter((l) => l.id === null)
        .map((l, i) => ({ ...l.t, id: -1000 - i, color: l.color, label: l.by, editable: false, ghost: true })),
    ],
    [templates, isDm, me, live.templates, screen],
  );
  const pickedTemplate = templates.find((x) => x.id === chosenTemplate) ?? null;

  // Kept the same between renders, so panning doesn't redraw the fog or work out sight again
  const mapWalls = map?.walls;
  const walls = useMemo(() => readWalls(mapWalls), [mapWalls]);
  const openings = useMemo(() => readOpenings(mapWalls), [mapWalls]);
  const cutoffs = useMemo(() => readCutoffs(mapWalls), [mapWalls]);
  const canvasTokens = useMemo(
    () =>
      // The table screen may be the DM's own account, but it shows what the players see
      tokens.filter((tk) => !screen || !tk.hidden).map((tk) => ({
        id: tk.id,
        name: tk.name,
        image: tk.image_url,
        color: tk.color,
        x: tk.x,
        y: tk.y,
        size: tk.size,
        speed: tk.speed,
        character: tk.kind === "character",
        // Hidden, it doesn't lift the fog for the players, so not for the DM either
        sight: tk.sight && !tk.hidden,
        hidden: tk.hidden,
        // Hidden, its light would give it away; the players don't get it either
        light: !tk.hidden && isLightKind(tk.light) ? tk.light : null,
        movable: isDm || moves === "all" || (moves === "own" && tk.character_id !== null && mine.has(tk.character_id)),
        // Someone else dragging it right now
        ...(live.tokens.has(tk.id) && { x: live.tokens.get(tk.id)!.x, y: live.tokens.get(tk.id)!.y, movedBy: live.tokens.get(tk.id)!.by, home: { x: tk.x, y: tk.y } }),
      })),
    [tokens, isDm, moves, mine, live.tokens, screen],
  );

  const fogOn = !!fog?.enabled;
  const lighting = fog?.light ?? NO_LIGHTING;
  const canvasLight = useMemo(
    () => (lighting.on ? { sky: lighting.sky, mist: lighting.mist * grid.size, night: lighting.night * grid.size, lights: lighting.lights } : null),
    [lighting, grid.size],
  );
  const changeLight = (patch: Partial<Lighting>) => changeFog({ light: { ...(fogRef.current?.light ?? NO_LIGHTING), ...patch } });
  const editLight = (id: number, patch: Partial<MapLight>) =>
    changeLight({ lights: (fogRef.current?.light.lights ?? []).map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  const layLight = (kind: LightKind, x: number, y: number) => {
    const lights = fogRef.current?.light.lights ?? [];
    if (lights.length >= MAX_LIGHTS) return toast.error(t.light.tooMany(MAX_LIGHTS));
    const id = Math.max(0, ...lights.map((l) => l.id)) + 1;
    changeLight({ lights: [...lights, { id, kind, x, y, r: LIGHTS[kind].r, on: true }] });
    setChosenLight(id);
  };
  const pickedLight = lighting.on ? (lighting.lights.find((l) => l.id === chosenLight) ?? null) : null;
  // The DM's stroke being painted, on the players' screens too
  const fogBase = fog?.ops;
  const fogOps = useMemo(() => (fogBase ? (live.strokes.length ? [...fogBase, ...live.strokes] : fogBase) : []), [fogBase, live.strokes]);
  const canvasFog: CanvasFog | null = fogOn
    ? {
        ops: fogOps,
        sight: fog.vision ? fog.vision_radius * grid.size : null,
        opacity: isDm && seeThrough ? 0.5 : 1,
        hideTokens: !isDm,
        brush: (brush * grid.size) / 2,
      }
    : null;

  return (
    <div className="relative h-full w-full" style={map ? ({ "--map-menu": folded ? "2.75rem" : "11.5rem" } as React.CSSProperties) : undefined}>
      {map ? (
        <MapCanvas
          mapKey={map.id}
          api={canvas}
          src={mapImage(map.image_path)}
          width={map.width}
          height={map.height}
          grid={grid}
          gridShown={map.grid_shown}
          walls={walls}
          openings={openings}
          cutoffs={cutoffs}
          onToggleOpening={isDm && showWalls ? toggleOpening : undefined}
          showWalls={isDm && showWalls}
          tokens={canvasTokens}
          canMove={false}
          onMove={move}
          selected={screen ? (live.focus?.token ?? null) : selected}
          onSelect={
            screen
              ? undefined
              : (id) => {
                  setSelected(id);
                  setChosenLight(null);
                  // Its card would lie over the panel
                  if (id !== null) setLightPanel(false);
                  setTeleporting(null);
                }
          }
          fog={canvasFog}
          light={canvasLight}
          selectedLight={chosenLight}
          onSelectLight={isDm ? (id) => { setChosenLight(id); setSelected(null); setTeleporting(null); } : undefined}
          onMoveLight={(id, x, y) => editLight(id, { x, y })}
          tool={screen ? "view" : templating ? "template" : isDm && fogOn && paint ? paint : waiting ? "teleport" : "pan"}
          teleportSize={placing ? placing.token.size : laying ? 1 : chosen?.size}
          onTeleport={(x, y) => {
            if (placing) {
              lay(placing, x, y);
              return;
            }
            // Stays on, to lay several
            if (laying) {
              layLight(laying, x, y);
              return;
            }
            setTeleporting(null);
            if (chosen) move(chosen.id, x, y);
          }}
          onPaint={(op) => changeFog({ ops: addFogOp(fogRef.current?.ops ?? [], op) })}
          show={screen ? (live.focus?.reach ?? null) : reachView}
          templates={canvasTemplates}
          selectedTemplate={screen ? (live.focus?.template ?? null) : chosenTemplate}
          onSelectTemplate={screen ? undefined : setChosenTemplate}
          onTemplateChange={editTemplate}
          draft={templating ? draft : null}
          draftSecret={isDm && secretDraft}
          onTemplate={layTemplate}
          onLive={screen ? undefined : live.send}
        />
      ) : (
        loaded && (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="max-w-sm text-sm text-zinc-400">{isDm ? t.noneDm : mapHidden ? t.preparing.players : screen ? t.screen.none : t.none}</p>
            {isDm && (
              <button type="button" onClick={() => setLibrary(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-dnd-red px-4 text-sm font-semibold text-white hover:bg-dnd-red-dark">
                <FaBookOpen /> {t.library}
              </button>
            )}
          </div>
        )
      )}

      {map && !screen && (
        <nav
          aria-label={t.menu.title}
          className={twMerge("absolute top-3 left-3 flex max-h-[calc(100%-1.5rem)] flex-col gap-0.5 overflow-x-hidden overflow-y-auto", floating)}
          style={{ width: "var(--map-menu)" }}
        >
          {isDm && (
            <>
              <MenuLabel folded={folded}>{t.menu.map}</MenuLabel>
              <MenuItem folded={folded} icon={<FaBookOpen />} label={t.library} onClick={() => setLibrary(true)} />
              <MenuItem folded={folded} icon={<FaPen />} label={t.menu.edit} onClick={() => setEditing(map)} />
              <MenuItem
                folded={folded}
                icon={mapHidden ? <FaEyeSlash /> : <FaEye />}
                label={mapHidden ? t.preparing.show : t.preparing.hide}
                hint={mapHidden ? t.preparing.showHint : t.preparing.hideHint}
                pressed={mapHidden}
                className={mapHidden ? "bg-amber-400 text-zinc-950 hover:bg-amber-300 hover:text-zinc-950" : undefined}
                onClick={() => show(map, !mapHidden)}
              />
              <MenuLabel folded={folded}>{t.menu.display}</MenuLabel>
              <MenuItem folded={folded} icon={<GiFog />} label={t.fog.title} open={fogPanel} className={fogOn ? "text-sky-300" : undefined} onClick={() => openPanel("fog")} />
              <MenuItem
                folded={folded}
                icon={<GiStoneWall />}
                label={t.menu.walls}
                hint={t.menu.wallsHint}
                pressed={showWalls}
                className={showWalls ? "text-sky-300" : undefined}
                onClick={() => {
                  remember("map-walls", !showWalls);
                  setShowWalls(!showWalls);
                }}
              />
              <MenuItem folded={folded} icon={<GiTorch />} label={t.light.title} open={lightPanel} className={lighting.on ? "text-sky-300" : undefined} onClick={() => openPanel("light")} />
              <MenuItem
                folded={folded}
                icon={<FaChessPawn />}
                label={t.menu.tokens}
                hint={t.addToken}
                open={adding || !!placing}
                onClick={() => {
                  openPanel();
                  setAdding(true);
                }}
              />
            </>
          )}
          <MenuItem folded={folded} icon={<FaShapes />} label={t.templates.title} open={templating} onClick={() => openPanel("areas")} />
          <MenuItem
            folded={folded}
            icon={<FaPersonWalking />}
            label={t.reach.title}
            hint={t.reach.hint}
            open={reachPanel}
            className={reachSet.walk || reachSet.run || reachSet.aim ? "text-sky-300" : undefined}
            onClick={() => openPanel("reach")}
          />
          {isDm && (
            <>
              <MenuLabel folded={folded}>{t.menu.dm}</MenuLabel>
              <label className={twMerge(menuItem, "relative cursor-pointer", folded && "justify-center px-0", moves !== "all" && "text-amber-300")} title={`${t.moves.title}: ${t.moves[moves]}`}>
                <span className="w-4 shrink-0 text-center">{moves === "none" ? <FaLock className="mx-auto" /> : moves === "own" ? <FaUserLock className="mx-auto" /> : <FaLockOpen className="mx-auto" />}</span>
                {!folded && <span className="truncate">{t.moves[moves]}</span>}
                <select
                  value={moves}
                  onChange={(e) => changeMoves(e.target.value as MapMoves)}
                  aria-label={t.moves.title}
                  className="absolute inset-0 cursor-pointer opacity-0"
                >
                  {(["all", "own", "none"] as const).map((m) => (
                    <option key={m} value={m}>
                      {t.moves[m]}
                    </option>
                  ))}
                </select>
              </label>
              <a
                href={`/campaigns/${campaignId}/play/screen`}
                target="_blank"
                rel="noopener"
                className={twMerge(menuItem, "no-underline", folded && "justify-center px-0")}
                title={t.screen.hint}
                aria-label={t.screen.title}
              >
                <span className="w-4 shrink-0 text-center">
                  <FaDisplay className="mx-auto" />
                </span>
                {!folded && <span className="truncate">{t.screen.title}</span>}
              </a>
            </>
          )}
          <div className="mt-1 border-t border-line pt-1">
            <MenuItem
              folded={folded}
              icon={folded ? <FaAnglesRight /> : <FaAnglesLeft />}
              label={folded ? t.menu.unfold : t.menu.fold}
              className="text-zinc-500"
              onClick={() => {
                remember("map-menu-folded", !folded);
                setFolded(!folded);
              }}
            />
          </div>
        </nav>
      )}

      {/* The fog, for the DM to paint */}
      {isDm && map && fogPanel && (
        <FogPanel
          fog={fog}
          paint={paint}
          brush={brush}
          onPaint={setPaint}
          onBrush={setBrush}
          seeThrough={seeThrough}
          onSeeThrough={setSeeThrough}
          onChange={changeFog}
          onClose={() => {
            setFogPanel(false);
            setPaint(null);
          }}
        />
      )}

      {isDm && map && lightPanel && (
        <LightPanel
          light={lighting}
          laying={laying}
          seesNothing={!fogOn || !fog?.vision}
          onLay={(kind) => {
            setTeleporting(null);
            setPlacing(null);
            setLaying(kind);
          }}
          onChange={changeLight}
          onClose={() => {
            setLightPanel(false);
            setLaying(null);
          }}
        />
      )}
      {isDm && map && pickedLight && !lightPanel && !chosen && (
        <div className={panelBox}>
          <LightCard
            light={pickedLight}
            onChange={(patch) => editLight(pickedLight.id, patch)}
            onRemove={() => {
              changeLight({ lights: lighting.lights.filter((l) => l.id !== pickedLight.id) });
              setChosenLight(null);
            }}
            onClose={() => setChosenLight(null)}
          />
        </div>
      )}

      {/* A new token, picked up: where it goes is the next click */}
      {isDm && map && placing && (
        <div className={twMerge("absolute top-16 left-1/2 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-3 py-1.5 pr-1.5 pl-3 text-xs text-zinc-300", floating)}>
          <FaLocationCrosshairs className="shrink-0 text-sky-300" aria-hidden />
          <span>
            <strong className="text-sky-300">{placing.token.name}</strong>
            {placing.hidden && ` (${t.hidden.tag})`}: {t.teleport.pick}
          </span>
          <button type="button" onClick={() => setPlacing(null)} className={twMerge(toolButton, "shrink-0 border border-line")}>
            {t.cancelPlacing}
          </button>
        </div>
      )}

      {/* The window to pick it in; it stays mounted, so a creature being described isn't lost when it closes */}
      {isDm && map && (
        <AddTokens
          isOpen={adding}
          onClose={() => setAdding(false)}
          characters={(party?.members ?? []).map((m) => ({
            id: m.seat.characterId,
            name: m.character.name,
            image: m.character.image_url,
            speed: party?.rb?.races.find((r) => r.id === m.build.raceId)?.speed ?? 6,
          }))}
          scene={scene?.members ?? []}
          sceneOnMap={(m) => tokens.some((tk) => (m.token.character_id ? tk.character_id === m.token.character_id : !tk.character_id && tk.name === m.token.name))}
          onMap={(id) => tokens.some((tk) => tk.character_id === id)}
          onPick={(next) => {
            setAdding(false);
            setTeleporting(null);
            setPlacing(next);
          }}
        />
      )}

      {/* Zoom, for everyone */}
      {map && (
        <div className={twMerge("absolute top-3 right-3 flex gap-1", floating, screen && "opacity-30 transition-opacity focus-within:opacity-100 hover:opacity-100")}>
          {!screen && !isDm && moves !== "all" && (
            <span className={twMerge(toolButton, "cursor-default text-amber-300 hover:bg-transparent hover:text-amber-300")} title={t.moves[moves]}>
              {moves === "none" ? <FaLock /> : <FaUserLock />}
              <span className="hidden lg:inline">{t.moves.playerNotice[moves]}</span>
            </span>
          )}
          <button type="button" className={toolButton} onClick={() => canvas.current?.zoom(1 / 1.25)} title={t.zoomOut} aria-label={t.zoomOut}>
            <FaMagnifyingGlassMinus />
          </button>
          <button type="button" className={toolButton} onClick={() => canvas.current?.zoom(1.25)} title={t.zoomIn} aria-label={t.zoomIn}>
            <FaMagnifyingGlassPlus />
          </button>
          <button type="button" className={toolButton} onClick={() => canvas.current?.fit()} title={t.fit} aria-label={t.fit}>
            <FaCompress />
          </button>
        </div>
      )}

      {/* What's drawn round the chosen token */}
      {map && !screen && reachPanel && <ReachPanel value={reachSet} onChange={setReachSet} onClose={() => setReachPanel(false)} />}

      {/* The template tool */}
      {map && templating && (
        <TemplateTool
          draft={draft}
          onDraft={setDraft}
          isDm={isDm}
          secret={secretDraft}
          onSecret={setSecretDraft}
          count={templates.length}
          onClearAll={isDm ? clearAllTemplates : undefined}
          onClose={() => setTemplating(false)}
        />
      )}

      {/* The chosen template */}
      {map && pickedTemplate && (
        <TemplateCard
          key={pickedTemplate.id}
          template={pickedTemplate}
          editable={isDm || pickedTemplate.owner === me}
          isDm={isDm}
          onChange={(patch) => editTemplate(pickedTemplate.id, patch)}
          onRemove={() => dropTemplate(pickedTemplate.id)}
          onClose={() => setChosenTemplate(null)}
        />
      )}

      {/* The chosen token, for players: how far it goes */}
      {!isDm && chosen && !pickedTemplate && (
        <div className="absolute right-3 bottom-3 flex w-64 flex-col gap-1 rounded-2xl border border-line bg-zinc-900/95 p-4 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-zinc-100">{chosen.name}</span>
            <button type="button" onClick={() => setSelected(null)} aria-label={t.close} className="ml-auto h-7 w-7 rounded-full bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100">
              <FaXmark className="mx-auto" />
            </button>
          </div>
          <span className="text-xs text-zinc-400">{t.reach.line(chosen.speed)}</span>
          {canMoveChosen && (
            <TeleportButton
              active={teleportOn}
              onToggle={() => {
                setPlacing(null);
                setTeleporting(teleportOn ? null : chosen.id);
                setTemplating(false);
                setPaint(null);
              }}
            />
          )}
        </div>
      )}

      {/* The chosen token, for the DM to change */}
      {isDm && chosen && !pickedTemplate && (
        <div className="absolute right-3 bottom-3 flex w-72 flex-col gap-3 rounded-2xl border border-line bg-zinc-900/95 p-4 shadow-lg">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{t.selected}</span>
            <button type="button" onClick={() => setSelected(null)} aria-label={t.close} className="ml-auto h-7 w-7 rounded-full bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100">
              <FaXmark className="mx-auto" />
            </button>
          </div>
          <input
            key={chosen.id}
            defaultValue={chosen.name}
            onBlur={(e) => {
              const name = e.target.value.trim().slice(0, 80);
              if (name && name !== chosen.name) change(chosen.id, { name });
            }}
            aria-label={t.creatureName}
            className="h-9 rounded-lg border border-line bg-zinc-950 px-2.5 text-sm text-zinc-100"
          />
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <span className="flex-1">{t.size}</span>
            <select
              value={chosen.size}
              onChange={(e) => change(chosen.id, { size: Number(e.target.value) })}
              className="h-8 rounded-lg border border-line bg-zinc-950 py-0 pr-7 pl-2 text-sm text-zinc-100"
            >
              {SIZES.map((s) => (
                <option key={s} value={s}>
                  {t.sizes[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <span className="flex-1">
              {t.speed}
              <span className="block text-xs text-zinc-500">{t.reach.line(chosen.speed)}</span>
            </span>
            <input
              key={`speed-${chosen.id}`}
              type="number"
              min={0}
              max={60}
              step={1}
              defaultValue={chosen.speed}
              onBlur={(e) => {
                const v = Math.max(0, Math.min(60, Number(e.target.value) || 0));
                if (v !== chosen.speed) change(chosen.id, { speed: v });
              }}
              aria-label={t.speed}
              className="h-8 w-16 rounded-lg border border-line bg-zinc-950 px-2 text-sm text-zinc-100"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <span className="flex-1">
              {t.light.carries}
              {chosen.light && !lighting.on && <span className="block text-xs text-zinc-500">{t.light.offNow}</span>}
            </span>
            <select
              value={chosen.light ?? ""}
              onChange={(e) => change(chosen.id, { light: e.target.value || null })}
              aria-label={t.light.carries}
              className="h-8 rounded-lg border border-line bg-zinc-950 py-0 pr-7 pl-2 text-sm text-zinc-100"
            >
              <option value="">{t.light.nothing}</option>
              {CARRIED.map((k) => (
                <option key={k} value={k}>
                  {t.light.kinds[k]}
                </option>
              ))}
            </select>
          </label>
          <Toggle checked={chosen.hidden} onChange={(hidden) => change(chosen.id, { hidden })} label={t.hidden.title} hint={chosen.character_id ? t.hidden.hintCharacter : t.hidden.hint} />
          {chosen.kind !== "character" && (
            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input type="checkbox" checked={chosen.sight} onChange={(e) => change(chosen.id, { sight: e.target.checked })} className="h-4 w-4 accent-dnd-red" />
              <span className="flex-1">
                {t.fog.tokenSight}
                <span className="block text-xs text-zinc-500">{t.fog.tokenSightHint}</span>
              </span>
            </label>
          )}
          <TokenPicture
            value={chosen.image_url}
            color={chosen.color}
            onChange={(image_url) => change(chosen.id, { image_url })}
            portrait={chosen.character_id ? (party?.members.find((m) => m.seat.characterId === chosen.character_id)?.character.image_url ?? null) : undefined}
          />
          <Swatches value={chosen.color} onChange={(color) => change(chosen.id, { color })} label={t.colour} />
          <TeleportButton
            active={teleportOn}
            onToggle={() => {
              setPlacing(null);
                setTeleporting(teleportOn ? null : chosen.id);
              setTemplating(false);
              setPaint(null);
            }}
          />
          <button type="button" onClick={() => drop(chosen.id)} className="inline-flex h-8 items-center justify-center gap-2 rounded-lg border border-line bg-transparent text-xs font-semibold text-zinc-300 hover:border-red-500/60 hover:text-red-400">
            <FaTrash /> {t.remove}
          </button>
        </div>
      )}

      {isDm && (
        <MapLibrary
          isOpen={library}
          onClose={() => setLibrary(false)}
          shownId={map?.id ?? null}
          hidden={mapHidden}
          onShow={show}
          onEdit={(m) => {
            setLibrary(false);
            setEditing(m);
          }}
          version={libVersion}
        />
      )}

      {isDm && editing && (
        <MapEditor
          key={editing.id}
          map={editing}
          onClose={() => setEditing(null)}
          onSaved={(row) => {
            setLibVersion((v) => v + 1);
            if (row.id === mapRef.current?.id) {
              mapRef.current = row;
              setMap(row);
            }
          }}
        />
      )}
    </div>
  );
};

/**
 * A token's picture: a round preview, upload or change it, take it away, and
 * for a character, go back to their own portrait
 */
const TokenPicture: React.FC<{
  value: string | null;
  color: string;
  onChange: (url: string | null) => void;
  /** A character's own portrait, to go back to */
  portrait?: string | null;
}> = ({ value, color, onChange, portrait }) => {
  const t = useDict().play.map;
  const picker = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const pick = async (original: File) => {
    setUploading(true);
    try {
      const file = await prepareImage(original, { maxDimension: 512 });
      if (file) onChange(await uploadTokenImage(file));
    } catch (e) {
      toast.error(e instanceof Error ? `${t.saveFailed} ${e.message}` : t.saveFailed);
    } finally {
      setUploading(false);
    }
  };
  const small = "h-7 rounded-lg border border-line bg-transparent px-2 text-[11px] font-semibold text-zinc-300 hover:bg-zinc-800";
  return (
    <div className="flex items-center gap-3">
      <span className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-zinc-800" style={{ border: `3px solid ${color}` }}>
        {value && (
          // eslint-disable-next-line @next/next/no-img-element -- a token's picture
          <img src={value} alt="" className="parchment h-full w-full object-cover object-top" />
        )}
      </span>
      <span className="flex flex-wrap gap-1.5">
        <button type="button" className={small} disabled={uploading} onClick={() => picker.current?.click()}>
          {uploading ? t.pictureUploading : value ? t.changePicture : t.pickPicture}
        </button>
        {portrait !== undefined && portrait && value !== portrait && (
          <button type="button" className={small} onClick={() => onChange(portrait)}>
            {t.usePortrait}
          </button>
        )}
        {value && (
          <button type="button" className={small} onClick={() => onChange(null)}>
            {t.removePicture}
          </button>
        )}
      </span>
      <input
        ref={picker}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) pick(f);
        }}
      />
    </div>
  );
};

const Swatches: React.FC<{ value: string; onChange: (c: string) => void; label: string; colours?: string[] }> = ({
  value,
  onChange,
  label,
  colours = TOKEN_COLOURS,
}) => (
  <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
    {colours.map((c) => (
      <button
        key={c}
        type="button"
        role="radio"
        aria-checked={value === c}
        aria-label={c}
        onClick={() => onChange(c)}
        className={twMerge("h-6 w-6 rounded-full border-2 p-0", value === c ? "border-white" : "border-transparent")}
        style={{ background: c }}
      />
    ))}
  </div>
);

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }> = ({ checked, onChange, label, hint }) => (
  <label className="flex cursor-pointer items-start gap-3">
    <span className="flex-1">
      <span className="block text-sm text-zinc-200">{label}</span>
      {hint && <span className="block text-xs text-zinc-500">{hint}</span>}
    </span>
    <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
    <span
      aria-hidden
      className={twMerge(
        "relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-zinc-700 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-zinc-400",
        checked && "bg-dnd-red",
      )}
    >
      <span className={twMerge("absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform", checked && "translate-x-4")} />
    </span>
  </label>
);

/** The DM's fog of war: on or off, the brush, all at once, and the party's sight */
const FogPanel: React.FC<{
  fog: FogState | null;
  paint: "reveal" | "hide" | null;
  brush: number;
  onPaint: (p: "reveal" | "hide" | null) => void;
  onBrush: (b: number) => void;
  onChange: (patch: Partial<FogState>) => void;
  /** The DM's own view only */
  seeThrough: boolean;
  onSeeThrough: (on: boolean) => void;
  onClose: () => void;
}> = ({ fog, paint, brush, onPaint, onBrush, onChange, seeThrough, onSeeThrough, onClose }) => {
  const t = useDict().play.map;
  const tf = t.fog;
  const on = !!fog?.enabled;
  const radius = fog?.vision_radius ?? 6;
  const label = "text-[11px] font-semibold uppercase tracking-wider text-zinc-500";
  return (
    <div className={twMerge(besideMenu, "w-80 gap-4")}>
      <div className="flex items-center">
        <h3 className="text-sm font-semibold text-zinc-100">{tf.title}</h3>
        <button type="button" onClick={onClose} aria-label={t.close} className="ml-auto h-7 w-7 rounded-full bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100">
          <FaXmark className="mx-auto" />
        </button>
      </div>
      <Toggle checked={on} onChange={(v) => onChange({ enabled: v })} label={tf.on} hint={tf.onHint} />

      {on && fog && (
        <>
          <Toggle checked={seeThrough} onChange={onSeeThrough} label={tf.seeThrough} hint={tf.seeThroughHint} />
          <section className="flex flex-col gap-2.5">
            <span className={label}>{tf.paint}</span>
            <div className="flex gap-1 rounded-xl border border-line bg-zinc-950/50 p-1">
              {([null, "reveal", "hide"] as const).map((p) => (
                <button
                  key={p ?? "move"}
                  type="button"
                  aria-pressed={paint === p}
                  onClick={() => onPaint(p)}
                  className={twMerge(
                    "h-8 flex-1 rounded-lg bg-transparent text-xs font-semibold text-zinc-300 hover:bg-zinc-800",
                    paint === p && "bg-zinc-100 text-zinc-900 hover:bg-white",
                  )}
                >
                  {p === null ? t.tools.pan : p === "reveal" ? tf.reveal : tf.hide}
                </button>
              ))}
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="flex items-baseline text-sm text-zinc-300">
                <span className="flex-1">{tf.brush}</span>
                <span className="text-xs text-zinc-400 tabular-nums">{tf.squares(brush)}</span>
              </span>
              <input type="range" min={0.5} max={12} step={0.5} value={brush} onChange={(e) => onBrush(Number(e.target.value))} className="w-full accent-[var(--color-dnd-red)]" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => onChange({ ops: addFogOp(fog.ops, { m: "all" }) })} className="h-8 rounded-lg border border-line bg-transparent text-xs font-semibold text-zinc-300 hover:bg-zinc-800">
                {tf.revealAll}
              </button>
              <button type="button" onClick={() => window.confirm(tf.hideAllConfirm) && onChange({ ops: [] })} className="h-8 rounded-lg border border-line bg-transparent text-xs font-semibold text-zinc-300 hover:bg-zinc-800">
                {tf.hideAll}
              </button>
            </div>
          </section>

          <section className="flex flex-col gap-2.5">
            <Toggle checked={fog.vision} onChange={(v) => onChange({ vision: v })} label={tf.vision} hint={tf.visionHint} />
            {fog.vision && (
              <div className="flex items-center gap-2 text-sm text-zinc-300">
                <span className="flex-1">{tf.radius}</span>
                <button type="button" aria-label={`${tf.radius} −`} disabled={radius <= 1} onClick={() => onChange({ vision_radius: radius - 1 })} className="h-7 w-7 rounded-lg bg-zinc-800 p-0 text-zinc-300 hover:bg-zinc-700">
                  −
                </button>
                <span className="w-20 text-center text-xs tabular-nums">{tf.squares(radius)}</span>
                <button type="button" aria-label={`${tf.radius} +`} disabled={radius >= 60} onClick={() => onChange({ vision_radius: radius + 1 })} className="h-7 w-7 rounded-lg bg-zinc-800 p-0 text-zinc-300 hover:bg-zinc-700">
                  +
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

const CARRIED = ["torch", "lantern"] as const;
const LIGHT_ICONS = { candle: <GiCandleLight />, torch: <GiTorch />, lantern: <GiLanternFlame />, campfire: <GiCampfire />, outside: <FaSun /> };

/** One light on the map: lit or out, how far it shines */
const LightCard: React.FC<{ light: MapLight; onChange: (patch: Partial<MapLight>) => void; onRemove: () => void; onClose?: () => void }> = ({
  light,
  onChange,
  onRemove,
  onClose,
}) => {
  const t = useDict().play.map;
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="text-base" style={{ color: LIGHTS[light.kind].color }} aria-hidden>
          {LIGHT_ICONS[light.kind]}
        </span>
        <h3 className="text-sm font-semibold text-zinc-100">{t.light.kinds[light.kind]}</h3>
        {onClose && (
          <button type="button" onClick={onClose} aria-label={t.close} className="ml-auto h-7 w-7 rounded-full bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100">
            <FaXmark className="mx-auto" />
          </button>
        )}
      </div>
      <Toggle checked={light.on} onChange={(on) => onChange({ on })} label={t.light.lit} />
      {light.kind === "outside" ? (
        <p className="text-xs text-zinc-500">{t.light.fills}</p>
      ) : (
        <SquaresStepper label={t.light.shines} value={light.r} onChange={(r) => onChange({ r })} max={60} />
      )}
      <button type="button" onClick={onRemove} className="inline-flex h-8 items-center justify-center gap-2 rounded-lg border border-line bg-transparent text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-red-300">
        <FaTrash /> {t.light.remove}
      </button>
    </>
  );
};

/** The DM's lighting: on or off, what's outside and its sky, night vision, and lights to lay */
const LightPanel: React.FC<{
  light: Lighting;
  laying: LightKind | null;
  /** Without the fog and the party's sight, the light is only for looks */
  seesNothing: boolean;
  onLay: (kind: LightKind | null) => void;
  onChange: (patch: Partial<Lighting>) => void;
  onClose: () => void;
}> = ({ light, laying, seesNothing, onLay, onChange, onClose }) => {
  const t = useDict().play.map;
  const tl = t.light;
  // Lighting or putting out everything leaves the sky alone
  const flames = light.lights.filter((l) => l.kind !== "outside");
  const lit = flames.filter((l) => l.on).length;
  const setAll = (on: boolean) => onChange({ lights: light.lights.map((l) => (l.kind === "outside" ? l : { ...l, on })) });
  const small = "h-8 rounded-lg border border-line bg-transparent text-xs font-semibold text-zinc-300 hover:bg-zinc-800";
  return (
    <div className={twMerge(besideMenu, "w-80 gap-4")}>
      <div className="flex items-center">
        <h3 className="text-sm font-semibold text-zinc-100">{tl.title}</h3>
        <button type="button" onClick={onClose} aria-label={t.close} className="ml-auto h-7 w-7 rounded-full bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100">
          <FaXmark className="mx-auto" />
        </button>
      </div>
      <Toggle checked={light.on} onChange={(on) => { onChange({ on }); if (!on) onLay(null); }} label={tl.on} hint={tl.onHint} />
      {light.on && (
        <>
          {seesNothing && <p className="text-xs text-amber-300">{tl.needsSight}</p>}
          <section className="flex flex-col gap-2">
            <span className={sectionLabel}>{tl.outside}</span>
            <Segmented tone="dark" className="flex" value={light.sky} options={SKIES.map((s) => ({ value: s, label: tl.skies[s] }))} onChange={(sky) => onChange({ sky })} />
            <p className="text-xs text-zinc-500">{light.lights.some((l) => l.on && l.kind === "outside") ? tl.skyHints[light.sky] : tl.noAreas}</p>
            {light.sky === "mist" && <SquaresStepper label={tl.mist} value={light.mist} onChange={(mist) => onChange({ mist })} max={60} />}
            <button
              type="button"
              aria-pressed={laying === "outside"}
              onClick={() => onLay(laying === "outside" ? null : "outside")}
              className={twMerge(small, "flex items-center justify-center gap-2", laying === "outside" && "border-sky-400/60 text-sky-300")}
            >
              <FaSun style={{ color: LIGHTS.outside.color }} aria-hidden /> {tl.layOutside}
            </button>
            {laying === "outside" && <p className="text-xs text-sky-300">{tl.outsideHint}</p>}
          </section>
          <SquaresStepper label={tl.night} value={light.night} onChange={(night) => onChange({ night })} max={60} />
          <section className="flex flex-col gap-2">
            <span className={sectionLabel}>{tl.lay}</span>
            <div className="grid grid-cols-2 gap-1.5">
              {LIGHT_KINDS.filter((k) => k !== "outside").map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={laying === k}
                  onClick={() => onLay(laying === k ? null : k)}
                  className={twMerge(small, "flex items-center gap-2 px-2.5", laying === k && "border-sky-400/60 text-sky-300")}
                >
                  <span className="text-base" style={{ color: LIGHTS[k].color }} aria-hidden>
                    {LIGHT_ICONS[k]}
                  </span>
                  <span className="flex-1 text-left">{tl.kinds[k]}</span>
                  <span className="font-normal text-zinc-500">{LIGHTS[k].r} m</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-zinc-500">{laying && laying !== "outside" ? tl.layHint : tl.hint}</p>
          </section>
          {flames.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={lit === flames.length} onClick={() => setAll(true)} className={small}>
                {tl.allOn}
              </button>
              <button type="button" disabled={lit === 0} onClick={() => setAll(false)} className={small}>
                {tl.allOff}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

const menuItem = "flex h-8 w-full shrink-0 items-center justify-start gap-2 rounded-lg bg-transparent px-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100";

const MenuLabel: React.FC<{ folded: boolean; children: React.ReactNode }> = ({ folded, children }) =>
  folded ? (
    <span className="mx-2 my-1 h-px shrink-0 bg-line first:hidden" aria-hidden />
  ) : (
    <span className="px-2.5 pt-2 pb-0.5 text-[10px] font-semibold tracking-wider text-zinc-500 uppercase first:pt-1">{children}</span>
  );

/** A line of the map's menu; folded, its icon alone with the name as a tooltip. `open` for a panel, `pressed` for a switch */
const MenuItem: React.FC<{
  folded: boolean;
  icon: React.ReactNode;
  label: string;
  hint?: string;
  open?: boolean;
  pressed?: boolean;
  className?: string;
  onClick: () => void;
}> = ({ folded, icon, label, hint, open, pressed, className, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title={folded ? label : hint}
    aria-label={label}
    aria-expanded={open}
    aria-pressed={pressed}
    className={twMerge(menuItem, folded && "justify-center px-0", open && "bg-zinc-800 text-zinc-100", className)}
  >
    <span className="flex w-4 shrink-0 justify-center text-sm" aria-hidden>
      {icon}
    </span>
    {!folded && <span className="truncate">{label}</span>}
  </button>
);

/** A token chosen in the tray, and what to do once it's on the map */
type Placing = { token: SceneToken; hidden: boolean; onPlaced?: () => void };

/** One token to pick up, for the next click on the map to lay; greyed out once it's there */
const TokenPick: React.FC<{ name: string; image: string | null; there: boolean; onClick: () => void }> = ({ name, image, there, onClick }) => {
  const t = useDict().play.map;
  return (
    <button
      type="button"
      disabled={there}
      onClick={onClick}
      className="flex h-10 items-center justify-start gap-2.5 rounded-lg border border-line bg-zinc-950/40 px-2 text-left text-sm font-normal text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800/60"
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small portrait
        <img src={image} alt="" className="parchment h-7 w-7 rounded-full object-cover object-top" />
      ) : (
        <span className="h-7 w-7 rounded-full bg-zinc-700" />
      )}
      <span className="flex-1 truncate">{name}</span>
      {there ? <span className="text-xs text-zinc-500">{t.onMap}</span> : <FaPlus className="text-zinc-500" />}
    </button>
  );
};

/** The DM's window for a new token: who's in the Situation, the party's other characters, and creatures by name */
const AddTokens: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  characters: { id: number; name: string; image: string | null; speed: number }[];
  scene: SceneMember[];
  sceneOnMap: (m: SceneMember) => boolean;
  onMap: (characterId: number) => boolean;
  onPick: (next: Placing) => void;
}> = ({ isOpen, onClose, characters, scene, sceneOnMap, onMap, onPick }) => {
  const others = characters.filter((c) => !scene.some((m) => m.token.character_id === c.id));
  const t = useDict().play.map;
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"enemy" | "neutral">("enemy");
  const [color, setColor] = useState(TOKEN_COLOURS[0]);
  const [size, setSize] = useState(1);
  const [speed, setSpeed] = useState(6);
  const [image, setImage] = useState<string | null>(null);
  // For whoever is picked next; off again once they're picked, so nobody is hidden by mistake
  const [hidden, setHidden] = useState(false);
  const pick = (next: Omit<Placing, "hidden">) => {
    onPick({ ...next, hidden });
    setHidden(false);
  };
  const heading = "text-[11px] font-semibold uppercase tracking-wider text-zinc-500";
  return (
    <Modal
      tone="dark"
      isOpen={isOpen}
      onClose={onClose}
      title={t.addToken}
      description={t.addTokenHint}
      className="w-[min(36rem,calc(100vw-2rem))]"
      bodyClassName="flex flex-col gap-5"
    >
      <Toggle checked={hidden} onChange={setHidden} label={t.hidden.title} hint={t.hidden.hint} />

      {scene.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <span className={heading}>{t.inSituation}</span>
          <div className="grid gap-1.5 sm:grid-cols-2">
          {scene.map((m) => (
            <TokenPick key={m.key} name={m.name} image={m.image} there={sceneOnMap(m)} onClick={() => pick({ token: m.token })} />
          ))}
          </div>
        </section>
      )}

      {others.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <span className={heading}>{t.characters}</span>
          <div className="grid gap-1.5 sm:grid-cols-2">
          {others.map((c) => {
            const token: SceneToken = { name: c.name, kind: "character", color: "#2563eb", size: 1, image_url: c.image, character_id: c.id, speed: c.speed };
            return <TokenPick key={c.id} name={c.name} image={c.image} there={onMap(c.id)} onClick={() => pick({ token })} />;
          })}
          </div>
        </section>
      )}

      <form
        className="flex flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          const n = name.trim().slice(0, 80);
          if (!n) return;
          pick({
            token: { name: n, kind, color, size, image_url: image, character_id: null, speed },
            // Kept until it's on the map, in case it's cancelled
            onPlaced: () => {
              setName("");
              setImage(null);
            },
          });
        }}
      >
        <span className={heading}>{t.creature}</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.creatureName}
          aria-label={t.creatureName}
          maxLength={80}
          className="h-9 rounded-lg border border-line bg-zinc-950 px-2.5 text-sm text-zinc-100"
        />
        <div className="flex gap-2">
          <select value={kind} onChange={(e) => setKind(e.target.value as "enemy" | "neutral")} aria-label={t.kinds.enemy} className="h-8 flex-1 rounded-lg border border-line bg-zinc-950 py-0 pr-7 pl-2 text-sm text-zinc-100">
            <option value="enemy">{t.kinds.enemy}</option>
            <option value="neutral">{t.kinds.neutral}</option>
          </select>
          <select value={size} onChange={(e) => setSize(Number(e.target.value))} aria-label={t.size} className="h-8 flex-1 rounded-lg border border-line bg-zinc-950 py-0 pr-7 pl-2 text-sm text-zinc-100">
            {SIZES.map((s) => (
              <option key={s} value={s}>
                {t.sizes[s]}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <span className="flex-1">{t.speed}</span>
          <input
            type="number"
            min={0}
            max={60}
            value={speed}
            onChange={(e) => setSpeed(Math.max(0, Math.min(60, Number(e.target.value) || 0)))}
            aria-label={t.speed}
            className="h-8 w-16 rounded-lg border border-line bg-zinc-950 px-2 text-sm text-zinc-100"
          />
        </label>
        <TokenPicture value={image} color={color} onChange={setImage} />
        <Swatches value={color} onChange={setColor} label={t.colour} />
        <button type="submit" disabled={!name.trim()} className="h-9 rounded-lg bg-dnd-red text-sm font-semibold text-white hover:bg-dnd-red-dark">
          {t.add}
        </button>
      </form>
    </Modal>
  );
};

/** Beside the map's menu, where its panels open */
const besideMenu =
  "absolute top-3 left-[calc(var(--map-menu)+1.25rem)] z-10 flex max-h-[calc(100%-1.5rem)] w-72 max-w-[calc(100%-var(--map-menu)-2rem)] flex-col gap-3 overflow-y-auto rounded-2xl border border-line bg-zinc-900/95 p-4 shadow-lg";
/** What's chosen on the map: bottom right, clear of the menu */
const panelBox = "absolute right-3 bottom-3 flex max-h-[calc(100%-5rem)] w-72 flex-col gap-3 overflow-y-auto rounded-2xl border border-line bg-zinc-900/95 p-4 shadow-lg";
const sectionLabel = "text-[11px] font-semibold uppercase tracking-wider text-zinc-500";

/** A number in squares, with − and + */
const SquaresStepper: React.FC<{ label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }> = ({
  label,
  value,
  onChange,
  min = 1,
  max = 200,
}) => (
  <div className="flex items-center gap-2 text-sm text-zinc-300">
    <span className="flex-1">{label}</span>
    <button type="button" aria-label={`${label} −`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className="h-7 w-7 rounded-lg bg-zinc-800 p-0 text-zinc-300 hover:bg-zinc-700">
      −
    </button>
    <span className="w-12 text-center text-xs tabular-nums">{value} m</span>
    <button type="button" aria-label={`${label} +`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className="h-7 w-7 rounded-lg bg-zinc-800 p-0 text-zinc-300 hover:bg-zinc-700">
      +
    </button>
  </div>
);

/** Sends the chosen token straight to where the next click lands, passing nothing on the way */
const TeleportButton: React.FC<{ active: boolean; onToggle: () => void }> = ({ active, onToggle }) => {
  const t = useDict().play.map.teleport;
  return (
    <>
      <button
        type="button"
        aria-pressed={active}
        onClick={onToggle}
        title={t.hint}
        className={twMerge(
          "inline-flex h-8 items-center justify-center gap-2 rounded-lg border border-line bg-transparent text-xs font-semibold text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100",
          active && "border-sky-400/60 text-sky-300 hover:text-sky-300",
        )}
      >
        <FaLocationCrosshairs /> {active ? t.cancel : t.title}
      </button>
      {active && <span className="text-xs text-zinc-400">{t.pick}</span>}
    </>
  );
};

type ReachSettings = { walk: boolean; run: boolean; aim: boolean; weapon: WeaponRange | "custom"; normal: number; long: number };

/** What a chosen token shows: where it walks, where it runs, how far it throws or shoots */
const ReachPanel: React.FC<{ value: ReachSettings; onChange: (v: ReachSettings) => void; onClose: () => void }> = ({ value, onChange, onClose }) => {
  const t = useDict().play.map;
  const r = t.reach;
  return (
    <div className={besideMenu}>
      <div className="flex items-center">
        <h3 className="text-sm font-semibold text-zinc-100">{r.title}</h3>
        <button type="button" onClick={onClose} aria-label={t.close} className="ml-auto h-7 w-7 rounded-full bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100">
          <FaXmark className="mx-auto" />
        </button>
      </div>
      <p className="text-xs text-zinc-400">{r.hint}</p>
      <Toggle checked={value.walk} onChange={(walk) => onChange({ ...value, walk, run: walk && value.run })} label={r.walk} />
      <Toggle checked={value.run} onChange={(run) => onChange({ ...value, run, walk: run || value.walk })} label={r.run} hint={r.runHint} />
      <Toggle checked={value.aim} onChange={(aim) => onChange({ ...value, aim })} label={r.range} hint={r.rangeHint} />
      {value.aim && (
        <>
          <select
            value={value.weapon}
            onChange={(e) => {
              const weapon = e.target.value as WeaponRange | "custom";
              onChange({ ...value, weapon, ...(weapon !== "custom" && WEAPON_RANGES[weapon]) });
            }}
            aria-label={r.range}
            className="h-9 rounded-lg border border-line bg-zinc-950 py-0 pr-7 pl-2 text-sm text-zinc-100"
          >
            {(Object.keys(WEAPON_RANGES) as WeaponRange[]).map((w) => (
              <option key={w} value={w}>
                {r.weapons[w]} ({WEAPON_RANGES[w].normal}/{WEAPON_RANGES[w].long} m)
              </option>
            ))}
            <option value="custom">{r.custom}</option>
          </select>
          {value.weapon === "custom" && (
            <>
              <SquaresStepper label={r.normal} value={value.normal} onChange={(normal) => onChange({ ...value, normal, long: Math.max(normal, value.long) })} />
              <SquaresStepper label={r.long} value={value.long} min={value.normal} onChange={(long) => onChange({ ...value, long })} />
            </>
          )}
        </>
      )}
    </div>
  );
};

/** The template tool: which shape the next drag draws, a line's width, the colour */
const TemplateTool: React.FC<{
  draft: TemplateDraft;
  onDraft: (d: TemplateDraft) => void;
  isDm: boolean;
  secret: boolean;
  onSecret: (v: boolean) => void;
  count: number;
  onClearAll?: () => void;
  onClose: () => void;
}> = ({ draft, onDraft, isDm, secret, onSecret, count, onClearAll, onClose }) => {
  const t = useDict().play.map;
  const tt = t.templates;
  return (
    <div className={besideMenu}>
      <div className="flex items-center">
        <h3 className="text-sm font-semibold text-zinc-100">{tt.title}</h3>
        <button type="button" onClick={onClose} aria-label={t.close} className="ml-auto h-7 w-7 rounded-full bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100">
          <FaXmark className="mx-auto" />
        </button>
      </div>
      <p className="text-xs text-zinc-400">{tt.hint}</p>
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-line bg-zinc-950/50 p-1">
        {TEMPLATE_SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            aria-pressed={draft.shape === shape}
            onClick={() => onDraft({ ...draft, shape })}
            className={twMerge(
              "flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg bg-transparent p-0 text-[10px] font-semibold text-zinc-300 hover:bg-zinc-800",
              draft.shape === shape && "bg-zinc-100 text-zinc-900 hover:bg-white",
            )}
          >
            <ShapeIcon shape={shape} />
            {tt.shapes[shape]}
          </button>
        ))}
      </div>
      {draft.shape === "line" && (
        <SquaresStepper label={tt.width} value={draft.width} onChange={(width) => onDraft({ ...draft, width })} max={50} />
      )}
      <Swatches value={draft.color} onChange={(color) => onDraft({ ...draft, color })} label={t.colour} colours={TEMPLATE_COLOURS} />
      {isDm && <Toggle checked={secret} onChange={onSecret} label={tt.secret} hint={tt.secretHint} />}
      {onClearAll && count > 0 && (
        <button type="button" onClick={onClearAll} className="inline-flex h-8 items-center justify-center gap-2 rounded-lg border border-line bg-transparent text-xs font-semibold text-zinc-300 hover:border-red-500/60 hover:text-red-400">
          <FaTrash /> {tt.clearAll(count)}
        </button>
      )}
    </div>
  );
};

const ShapeIcon: React.FC<{ shape: Template["shape"] }> = ({ shape }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" fillOpacity={0.25} stroke="currentColor" strokeWidth={2} aria-hidden>
    {shape === "circle" && <circle cx={12} cy={12} r={8} />}
    {shape === "cone" && <path d="M3 12 L21 3 L21 21 Z" />}
    {shape === "line" && <rect x={2} y={9} width={20} height={6} />}
    {shape === "square" && <rect x={4} y={4} width={16} height={16} />}
  </svg>
);

/** A chosen template: its size, a line's width, colour, label and secrecy, or remove it */
const TemplateCard: React.FC<{
  template: TemplateRow;
  editable: boolean;
  isDm: boolean;
  onChange: (patch: TemplatePatch) => void;
  onRemove: () => void;
  onClose: () => void;
}> = ({ template, editable, isDm, onChange, onRemove, onClose }) => {
  const t = useDict().play.map;
  const tt = t.templates;
  const shape = readShape(template.shape);
  const sizeLabel = shape === "circle" ? tt.radius : shape === "square" ? tt.side : tt.length;
  return (
    <div className={panelBox}>
      <div className="flex items-center gap-2">
        <span className={sectionLabel}>{tt.shapes[shape]}</span>
        {template.secret && <span className="text-[11px] font-semibold text-sky-300">{tt.secret}</span>}
        <button type="button" onClick={onClose} aria-label={t.close} className="ml-auto h-7 w-7 rounded-full bg-transparent p-0 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100">
          <FaXmark className="mx-auto" />
        </button>
      </div>
      {editable ? (
        <>
          <input
            defaultValue={template.label ?? ""}
            placeholder={tt.label}
            aria-label={tt.label}
            maxLength={60}
            onBlur={(e) => {
              const label = e.target.value.trim().slice(0, 60) || null;
              if (label !== template.label) onChange({ label });
            }}
            className="h-9 rounded-lg border border-line bg-zinc-950 px-2.5 text-sm text-zinc-100"
          />
          <SquaresStepper label={sizeLabel} value={template.size} onChange={(size) => onChange({ size })} />
          {shape === "line" && <SquaresStepper label={tt.width} value={template.width} onChange={(width) => onChange({ width })} max={50} />}
          <Swatches value={template.color} onChange={(color) => onChange({ color })} label={t.colour} colours={TEMPLATE_COLOURS} />
          {isDm && <Toggle checked={template.secret} onChange={(secret) => onChange({ secret })} label={tt.secret} hint={tt.secretHint} />}
          <p className="text-xs text-zinc-500">{tt.dragHint}</p>
          <button type="button" onClick={onRemove} className="inline-flex h-8 items-center justify-center gap-2 rounded-lg border border-line bg-transparent text-xs font-semibold text-zinc-300 hover:border-red-500/60 hover:text-red-400">
            <FaTrash /> {tt.remove}
          </button>
        </>
      ) : (
        <p className="text-sm text-zinc-300">
          {[template.label, `${sizeLabel} ${template.size} m`, shape === "line" && `${tt.width} ${template.width} m`].filter(Boolean).join(" · ")}
        </p>
      )}
    </div>
  );
};

export default MapTab;
