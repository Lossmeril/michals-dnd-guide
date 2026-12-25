"use client";

// Who is in the DM's Situation, looked up: each participant's name, picture,
// Danger Level and what their token on the map would be. Shared by the
// Situation, the initiative and the map's token tray.

import { createContext, useContext, useMemo } from "react";
import { useDict } from "@/lib/i18n/client";
import { localize } from "@/lib/i18n/localize";
import type { Token } from "@/lib/endpoints/maps";
import { assetKind, assetName } from "@/lib/rules/assets";
import { addNpc, clampDanger, tokenSize, type Participant } from "@/lib/rules/scene";
import { fieldOf, numberOf, parseStatBlock } from "@/lib/rules/statBlocks";
import type { KnownEntry } from "@/lib/rules/wiki";
import { useParty, type Member } from "./party";
import { useCampaignRetinue, useCampaignWiki, type TableAsset } from "./textApplets";

export type SceneToken = Pick<Token, "name" | "kind" | "color" | "size" | "image_url" | "character_id" | "speed">;

export type SceneMember = Participant & {
  name: string;
  /** Under the name: what it is, or whose */
  note: string | null;
  image: string | null;
  /** Null for an NPC: they have no Danger Level */
  dangerLevel: number | null;
  /** A companion on its master's Danger Level */
  followsMaster: boolean;
  token: SceneToken;
} & ({ kind: "character"; member: Member } | { kind: "asset"; asset: TableAsset } | { kind: "npc"; entry: KnownEntry | undefined });

type SceneApi = {
  members: SceneMember[];
  has: (key: string) => boolean;
  add: (key: string) => void;
  addNpc: (entry: number | null, name: string) => void;
  remove: (key: string) => void;
  patch: (key: string, change: (p: Participant) => Participant) => void;
  clearInitiative: () => void;
  setDanger: (m: SceneMember, level: number) => void;
};

const Scene = createContext<SceneApi | null>(null);
/** Null for players, and on the table screen */
export const useScene = () => useContext(Scene);

export const SceneProvider: React.FC<{
  enabled: boolean;
  scene: Participant[] | null;
  onScene: (next: (scene: Participant[] | null) => Participant[] | null) => void;
  children: React.ReactNode;
}> = ({ enabled, scene, onScene, children }) => {
  const dict = useDict();
  const party = useParty();
  const retinue = useCampaignRetinue();
  const wiki = useCampaignWiki();
  const people = party?.members;
  const rb = party?.rb;

  const members = useMemo((): SceneMember[] => {
    const list = scene ?? (people ?? []).map((m): Participant => ({ key: `char:${m.seat.characterId}` }));
    return list.flatMap((p): SceneMember[] => {
      const id = Number(p.key.slice(p.key.indexOf(":") + 1));
      if (p.key.startsWith("char:")) {
        const member = people?.find((m) => m.seat.characterId === id);
        if (!member) return [];
        const { name, image_url } = member.character;
        return [
          {
            ...p,
            kind: "character",
            member,
            name,
            note: null,
            image: image_url,
            dangerLevel: member.state.dangerLevel,
            followsMaster: false,
            token: {
              name: name.slice(0, 80),
              kind: "character",
              color: "#2563eb",
              size: 1,
              image_url,
              character_id: id,
              speed: rb?.races.find((r) => r.id === member.build.raceId)?.speed ?? 6,
            },
          },
        ];
      }
      const asset = p.key.startsWith("asset:") ? retinue.find((a) => a.id === id) : undefined;
      if (!asset && !p.npc) return [];
      const entry = p.npc ? wiki.find((e) => e.id === p.npc!.entry) : undefined;
      const source = asset ? asset.body : entry?.statBlock;
      const block = source ? parseStatBlock(asset ? assetKind(asset) : "npc", source, dict.lang) : null;
      const image = entry?.image_url || (block && fieldOf(block, "image")) || null;
      const name = asset ? asset.nickname?.trim() || localize(assetName(asset.body), dict.lang) : p.npc!.name;
      const master = asset && people?.find((m) => m.seat.characterId === asset.character_id)?.state.dangerLevel;
      const shared = {
        ...p,
        name,
        image,
        token: {
          name: name.slice(0, 80),
          kind: asset ? "neutral" : "enemy",
          color: asset ? "#16a34a" : "#dc2626",
          size: tokenSize(block?.subtitle),
          image_url: image,
          character_id: null,
          speed: Math.max(0, Math.min(60, (block && numberOf(fieldOf(block, "speed"))) ?? 6)),
        },
      };
      return [
        asset
          ? {
              ...shared,
              kind: "asset",
              asset,
              note: [dict.sheet.assets.kinds[assetKind(asset)], asset.characterName].join(" · "),
              dangerLevel: p.danger ?? master ?? 3,
              followsMaster: p.danger === undefined,
            }
          : { ...shared, kind: "npc", entry, note: block?.subtitle || null, dangerLevel: null, followsMaster: false },
      ];
    });
  }, [scene, people, rb, retinue, wiki, dict]);

  // The same object until something in it changes: moving a window mustn't render the Situation and the map
  const api = useMemo((): SceneApi => {
    // The first change turns "every player character" into a list of its own
    const update = (next: (list: Participant[]) => Participant[]) =>
      onScene((s) => next(s ?? (people ?? []).map((m) => ({ key: `char:${m.seat.characterId}` }))));
    const patch: SceneApi["patch"] = (key, change) => update((l) => l.map((p) => (p.key === key ? change(p) : p)));

    return {
      members,
      has: (key) => members.some((m) => m.key === key),
      add: (key) => update((l) => (l.some((p) => p.key === key) ? l : [...l, { key }])),
      addNpc: (entry, name) => update((l) => addNpc(l, entry, name)),
      remove: (key) => update((l) => l.filter((p) => p.key !== key)),
      patch,
      clearInitiative: () => update((l) => l.map((p) => ({ ...p, init: undefined }))),
      setDanger: (m, level) => {
        const next = clampDanger(level);
        if (m.kind === "character") party?.setDanger([m.member.seat.characterId], next);
        else if (m.kind === "asset") {
          const master = people?.find((x) => x.seat.characterId === m.asset.character_id)?.state.dangerLevel;
          // Back at the master's level, it follows them again
          patch(m.key, (p) => ({ ...p, danger: next === master ? undefined : next }));
        }
      },
    };
  }, [members, people, party, onScene]);
  return <Scene.Provider value={enabled ? api : null}>{children}</Scene.Provider>;
};
