"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";

type Client = ReturnType<typeof createClient>;

/**
 * Joins a Realtime channel as the logged-in user; returns how to leave it.
 *
 * A channel joined before the session has been read joins as nobody, and row
 * security then drops every change without an error: the screen shows what it
 * first loaded and never updates. So the session comes first. (Calling
 * `realtime.setAuth()` with no token isn't enough: of several calls at once,
 * all but the last return before a token is set.)
 */
export const joinLive = (
  build: (supabase: Client) => RealtimeChannel,
  onStatus?: Parameters<RealtimeChannel["subscribe"]>[0],
): (() => void) => {
  const supabase = createClient();
  let channel: RealtimeChannel | null = null;
  let left = false;
  (async () => {
    const { data } = await supabase.auth.getSession();
    if (left) return;
    if (data.session) await supabase.realtime.setAuth(data.session.access_token);
    if (left) return;
    channel = build(supabase);
    channel.subscribe(onStatus);
  })().catch((e) => console.warn("Couldn't join the live channel", e));
  return () => {
    left = true;
    if (channel) supabase.removeChannel(channel);
  };
};
