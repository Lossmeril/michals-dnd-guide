"use client";

// The map in motion, for everyone at the table: a token being dragged, a
// template being drawn, moved or turned, a fog stroke being painted. Sent as
// Realtime broadcast messages on a private channel per campaign (only people
// at the table can join it; see the live_map migration), never stored: the
// save on letting go stays as it was, and replaces the preview when it lands.
//
// Each sender sends at most one message per key every SEND_MS (always the
// newest), repeats it while the drag lasts so it doesn't go stale, and ends
// with the final place. A preview nobody refreshes (a dropped connection)
// disappears after STALE_MS, and the thing goes back to its saved place.
//
// The DM's table also says what they have chosen (the focus: a token, its
// reach, a template), for the table screen to show. It's sent on every change
// and whenever a screen asks (when it connects), so it needs no repeating.

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { joinLive } from "@/lib/liveChannel";
import type { Template } from "@/lib/rules/templates";
import type { FogOp } from "@/lib/rules/fog";
import type { ReachView } from "@/lib/rules/maps";

const SEND_MS = 70;
const KEEPALIVE_MS = 1000;
const STALE_MS = 2500;
/** How long a finished move is kept, so the token doesn't jump back before its save arrives */
const LANDING_MS = 1500;

export type LiveToken = { x: number; y: number; by: string };
export type LiveTemplate = { id: number | null; t: Template; color: string; by: string };

/** What the canvas reports while something moves */
export type LiveEvent =
  | { kind: "token"; id: number; x: number; y: number; hidden: boolean }
  | { kind: "token-end"; id: number; x: number; y: number; hidden: boolean }
  | { kind: "template"; id: number | null; t: Template; color: string; secret: boolean }
  | { kind: "template-end"; id: number | null; t: Template | null; secret: boolean }
  | { kind: "stroke"; op: FogOp }
  | { kind: "stroke-end"; op: FogOp };

/** What the DM has chosen on their map, and what's drawn round the token; the table screen highlights the same */
export type Focus = { token: number | null; reach: ReachView; template: number | null };
const NO_FOCUS: Focus = { token: null, reach: { walk: false, run: false, range: null }, template: null };

type Entry<T> = { value: T; until: number; map: number | null };
type Msg = { event: "token" | "template" | "stroke"; key: string; payload: Record<string, unknown> };

const prune = <T,>(m: Map<string, Entry<T>>, now: number) => {
  let changed = false;
  for (const [k, e] of m) {
    if (e.until <= now) {
      m.delete(k);
      changed = true;
    }
  }
  return changed;
};

export const useLiveMap = (
  campaignId: number,
  mapId: number | null,
  myName: string,
  /** `focus`: the DM's own choice, to send. `follow`: a table screen, which shows the DM's.
   *  `onRecheck`: the DM hid a token; the database no longer tells us about it, so read them again */
  { focus = null, follow = false, onRecheck }: { focus?: Focus | null; follow?: boolean; onRecheck?: () => void } = {},
) => {
  const [sender] = useState(() => crypto.randomUUID());
  const channel = useRef<RealtimeChannel | null>(null);
  const mapRef = useRef(mapId);
  const recheck = useRef(onRecheck);
  useEffect(() => {
    recheck.current = onRecheck;
  });
  useEffect(() => {
    mapRef.current = mapId;
  }, [mapId]);

  // What others are doing; kept in refs, with a counter to redraw
  const tokens = useRef(new Map<string, Entry<LiveToken>>());
  const templates = useRef(new Map<string, Entry<LiveTemplate>>());
  const strokes = useRef(new Map<string, Entry<FogOp>>());
  type Snapshot = {
    tokens: [number, LiveToken, number | null][];
    templates: (LiveTemplate & { key: string; map: number | null })[];
    strokes: [FogOp, number | null][];
  };
  const [snap, setSnap] = useState<Snapshot>({ tokens: [], templates: [], strokes: [] });
  const bump = useCallback(
    () =>
      setSnap({
        tokens: [...tokens.current].map(([k, e]) => [Number(k), e.value, e.map]),
        templates: [...templates.current].map(([key, e]) => ({ key, map: e.map, ...e.value })),
        strokes: [...strokes.current.values()].map((e) => [e.value, e.map]),
      }),
    [],
  );

  // The DM's focus: theirs to send, or the one a screen follows
  const [followed, setFollowed] = useState<(Focus & { map: number | null }) | null>(null);
  const focusRef = useRef<Focus | null>(null);
  // "Nothing chosen" is only worth saying after something was: an idle second
  // table of the DM's mustn't clear what the first one shows
  const saidSome = useRef(false);
  const sendFocus = (f: Focus) => {
    const some = f.token !== null || f.template !== null;
    if (!channel.current || (!some && !saidSome.current)) return;
    saidSome.current = some;
    channel.current.send({ type: "broadcast", event: "focus", payload: { ...f, map: mapRef.current } });
  };
  // As text, so it's sent only when something in it changed
  const focusText = focus && JSON.stringify(focus);
  useEffect(() => {
    focusRef.current = focusText ? (JSON.parse(focusText) as Focus) : null;
    if (focusRef.current) sendFocus(focusRef.current);
  }, [focusText, mapId]);

  // What I'm sending: the newest message per key, and the ones still going on
  const pending = useRef(new Map<string, Msg>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const active = useRef(new Map<string, Msg>());

  const post = (m: Msg) => {
    channel.current?.send({ type: "broadcast", event: m.event, payload: { ...m.payload, key: m.key, map: mapRef.current } });
  };
  const flush = (key: string) => {
    const m = pending.current.get(key);
    pending.current.delete(key);
    if (!m) {
      timers.current.delete(key);
      return;
    }
    post(m);
    timers.current.set(key, setTimeout(() => flush(key), SEND_MS));
  };
  const queue = (m: Msg, end = false) => {
    if (end) {
      clearTimeout(timers.current.get(m.key));
      timers.current.delete(m.key);
      pending.current.delete(m.key);
      active.current.delete(m.key);
      post(m);
      return;
    }
    active.current.set(m.key, m);
    pending.current.set(m.key, m);
    if (!timers.current.has(m.key)) flush(m.key);
  };

  useEffect(() => {
    const now = () => Date.now();
    const fresh = (end: unknown) => now() + (end ? LANDING_MS : STALE_MS);
    const mine = (p: { map?: number | null }) => p.map === mapRef.current;
    const at = (p: { map?: number | null }) => p.map ?? null;

    const leave = joinLive(
      (supabase) => {
        const ch = supabase
          .channel(`map-live:${campaignId}`, { config: { private: true, broadcast: { self: false } } })
          .on("broadcast", { event: "token" }, ({ payload: p }) => {
            if (!mine(p)) return;
            if (p.gone) tokens.current.delete(String(p.id));
            else tokens.current.set(String(p.id), { value: { x: p.x, y: p.y, by: p.by }, until: fresh(p.end), map: at(p) });
            bump();
          })
          .on("broadcast", { event: "template" }, ({ payload: p }) => {
            if (!mine(p)) return;
            if (!p.t) templates.current.delete(p.key);
            else templates.current.set(p.key, { value: { id: p.id ?? null, t: p.t, color: p.color, by: p.by }, until: fresh(p.end), map: at(p) });
            bump();
          })
          .on("broadcast", { event: "stroke" }, ({ payload: p }) => {
            if (!mine(p)) return;
            strokes.current.set(p.key, { value: p.op, until: fresh(p.end), map: at(p) });
            bump();
          })
          .on("broadcast", { event: "focus" }, ({ payload: p }) => {
            if (follow) setFollowed({ token: p.token ?? null, reach: p.reach ?? NO_FOCUS.reach, template: p.template ?? null, map: at(p) });
          })
          .on("broadcast", { event: "recheck" }, ({ payload: p }) => {
            if (mine(p)) recheck.current?.();
          })
          .on("broadcast", { event: "ask-focus" }, () => {
            if (focusRef.current) sendFocus(focusRef.current);
          });
        channel.current = ch;
        return ch;
      },
      (status) => {
        if (status !== "SUBSCRIBED") return;
        if (follow) {
          // What it showed before a lost connection may be over; the DM's table answers if not
          setFollowed(null);
          channel.current?.send({ type: "broadcast", event: "ask-focus", payload: {} });
        } else if (focusRef.current) sendFocus(focusRef.current);
      },
    );

    const tick = setInterval(() => {
      const t = now();
      const a = prune(tokens.current, t);
      const b = prune(templates.current, t);
      const c = prune(strokes.current, t);
      if (a || b || c) bump();
      // Still dragging but not moving: say so, so the preview doesn't go stale
      active.current.forEach((m) => {
        if (!timers.current.has(m.key)) post(m);
      });
    }, KEEPALIVE_MS / 2);

    // Leaving the table, or closing its tab, takes the highlight off the screen
    const clearFocus = () => {
      if (focusRef.current) sendFocus(NO_FOCUS);
    };
    window.addEventListener("pagehide", clearFocus);

    const pendingTimers = timers.current;
    return () => {
      clearInterval(tick);
      pendingTimers.forEach(clearTimeout);
      pendingTimers.clear();
      window.removeEventListener("pagehide", clearFocus);
      clearFocus();
      leave();
      channel.current = null;
    };
  }, [campaignId, bump, follow]);

  /** Sends what the canvas reports; secret templates and creatures in the fog stay unsent */
  const send = (e: LiveEvent) => {
    switch (e.kind) {
      case "token":
      case "token-end": {
        const key = `token:${e.id}`;
        const end = e.kind === "token-end";
        // A creature in the fog: the players mustn't learn where it goes
        if (e.hidden) {
          if (active.current.has(key) || end) queue({ event: "token", key, payload: { id: e.id, gone: true } }, true);
          return;
        }
        queue({ event: "token", key, payload: { id: e.id, x: e.x, y: e.y, by: myName, end } }, end);
        return;
      }
      case "template":
      case "template-end": {
        if (e.secret) return;
        const key = `${sender}:template:${e.id ?? "draft"}`;
        const end = e.kind === "template-end";
        const payload = e.kind === "template" ? { id: e.id, t: e.t, color: e.color, by: myName } : { id: e.id, t: e.t, end: true, by: myName };
        queue({ event: "template", key, payload }, end);
        return;
      }
      case "stroke":
      case "stroke-end": {
        const key = `${sender}:stroke`;
        queue({ event: "stroke", key, payload: { op: e.op, end: e.kind === "stroke-end" } }, e.kind === "stroke-end");
      }
    }
  };

  /** Tells the others to read the tokens again, once one is hidden */
  const sendRecheck = () => {
    channel.current?.send({ type: "broadcast", event: "recheck", payload: { map: mapRef.current } });
  };

  /** A token's or template's save has arrived: its preview gives way */
  const settled = useCallback((kind: "token" | "template", id: number) => {
    const m = kind === "token" ? tokens.current : templates.current;
    let changed = false;
    for (const [k, e] of m) {
      const match = kind === "token" ? k === String(id) : (e.value as LiveTemplate).id === id;
      if (match) {
        m.delete(k);
        changed = true;
      }
    }
    if (changed) bump();
  }, [bump]);

  // What's in motion on the map on screen (anything left from another map is ignored until it goes stale)
  const view = useMemo(
    () => ({
      tokens: new Map(snap.tokens.filter(([, , m]) => m === mapId).map(([id, v]) => [id, v])),
      templates: snap.templates.filter((l) => l.map === mapId),
      strokes: snap.strokes.filter(([, m]) => m === mapId).map(([op]) => op),
    }),
    [snap, mapId],
  );

  return { ...view, focus: followed && followed.map === mapId ? followed : null, send, sendRecheck, settled };
};
