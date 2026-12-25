"use client";

// The table screen: the map filling a second laptop or tablet on the table.
// It shows what the players see plus what the DM has chosen on their own map,
// and changes nothing (MapTab's `screen`).

import Link from "next/link";
import { useEffect, useState } from "react";
import { FaArrowLeft, FaDownLeftAndUpRightToCenter, FaUpRightAndDownLeftFromCenter } from "react-icons/fa6";
import { useDict } from "@/lib/i18n/client";
import MapTab from "./mapTab";

/** Keeps the screen from going dark while the page is in view */
const useAwake = () => {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let on = true;
    const ask = async () => {
      if (document.visibilityState !== "visible") return;
      // Refused on low battery, or not supported: the screen just dims as usual
      const got = await navigator.wakeLock?.request("screen").catch(() => null);
      if (on) lock = got ?? null;
      else got?.release();
    };
    ask();
    // The browser lets go of it whenever the page is hidden
    document.addEventListener("visibilitychange", ask);
    return () => {
      on = false;
      document.removeEventListener("visibilitychange", ask);
      lock?.release();
    };
  }, []);
};

const button = "inline-flex h-10 w-10 items-center justify-center rounded-lg bg-transparent p-0 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100";

const TableScreen: React.FC<{ campaignId: number }> = ({ campaignId }) => {
  const t = useDict().play.map.screen;
  const [full, setFull] = useState(false);
  useAwake();
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);

  const toggle = () => {
    const done = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    done?.catch(() => {});
  };

  return (
    <div className="full-bleed fixed inset-0 z-40 bg-app font-sans text-zinc-100">
      <MapTab campaignId={campaignId} isDm={false} screen />
      <div className="absolute right-3 bottom-3 flex gap-1 rounded-xl border border-line bg-zinc-900/90 p-1 opacity-30 shadow-lg transition-opacity focus-within:opacity-100 hover:opacity-100">
        <Link href={`/campaigns/${campaignId}/play`} className={button} title={t.back} aria-label={t.back}>
          <FaArrowLeft />
        </Link>
        <button type="button" onClick={toggle} className={button} title={full ? t.leaveFull : t.full} aria-label={full ? t.leaveFull : t.full}>
          {full ? <FaDownLeftAndUpRightToCenter /> : <FaUpRightAndDownLeftFromCenter />}
        </button>
      </div>
    </div>
  );
};

export default TableScreen;
