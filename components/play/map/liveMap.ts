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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import type { Template } from "@/lib/rules/templates";
import type { FogOp } from "@/lib/rules/fog";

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

export const useLiveMap = (campaignId: number, mapId: number | null, myName: string) => {
  const [sender] = useState(() => crypto.randomUUID());
  const channel = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);
  const mapRef = useRef(mapId);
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
    const supabase = createClient();
    let ch: ReturnType<typeof supabase.channel> | null = null;
    let live = true;
    const now = () => Date.now();
    const fresh = (end: unknown) => now() + (end ? LANDING_MS : STALE_MS);
    const mine = (p: { map?: number | null }) => p.map === mapRef.current;
    const at = (p: { map?: number | null }) => p.map ?? null;

    supabase.realtime.setAuth().then(() => {
      if (!live) return;
      ch = supabase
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
        .subscribe();
      channel.current = ch;
    });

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

    const pendingTimers = timers.current;
    return () => {
      live = false;
      clearInterval(tick);
      pendingTimers.forEach(clearTimeout);
      pendingTimers.clear();
      if (ch) supabase.removeChannel(ch);
      channel.current = null;
    };
  }, [campaignId, bump]);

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

  return { ...view, send, settled };
};
