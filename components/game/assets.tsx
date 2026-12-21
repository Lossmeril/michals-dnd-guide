"use client";

// Companions, units, networks, organizations and ritual items on a character:
// each drawn as its stat block, and the player's nickname for it. The DM's
// editor is a page of its own (characters/[id]/retinue/[asset]).

import { useState } from "react";
import { toast } from "sonner";
import StatBlockCard from "@/components/game/statBlocks";
import RuleText from "@/components/game/ruleText";
import Button from "@/components/ui/button";
import { setAssetNickname } from "@/lib/endpoints/character_assets";
import { useDict } from "@/lib/i18n/client";
import type { CharacterAsset } from "@/lib/rules/assets";
import { parseStatBlock, type StatBlockData, type StatBlockKind } from "@/lib/rules/statBlocks";

/** The stat block with the player's nickname: the nickname as the name, what it is before the subtitle */
export const nicknamed = (data: StatBlockData, nickname?: string | null): StatBlockData =>
  nickname ? { ...data, name: nickname, subtitle: [data.name, data.subtitle].filter(Boolean).join(" · ") } : data;

/** One stat block of any kind, from its lines; put it on paper (`.paper`) */
export const AssetStatBlock: React.FC<{ kind: StatBlockKind; body: string; nickname?: string | null }> = ({ kind, body, nickname }) => {
  const dict = useDict();
  return (
    <StatBlockCard
      data={nicknamed(parseStatBlock(kind, body, dict.lang), nickname)}
      md={(md, inline) => <RuleText text={md} inline={inline} />}
      lang={dict.lang}
    />
  );
};

/** The player gives it a nickname, or changes or clears it: a small button, then a field in its place */
export const NicknameButton: React.FC<{
  asset: CharacterAsset;
  tone?: "paper" | "dark";
  onSaved?: () => void;
}> = ({ asset, tone = "dark", onSaved }) => {
  const t = useDict().sheet.assets;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(asset.nickname ?? "");
  const [saving, setSaving] = useState(false);
  const paper = tone === "paper";
  const save = async () => {
    setSaving(true);
    const { error } = await setAssetNickname(asset.id, name);
    setSaving(false);
    if (error) return toast.error(error);
    toast.success(t.nicknameSaved);
    setEditing(false);
    onSaved?.();
  };
  const small = paper
    ? "h-7 rounded-md border border-dnd-red/60 bg-transparent px-2 text-xs font-semibold text-dnd-red hover:bg-dnd-red hover:text-white"
    : "";
  if (!editing)
    return paper ? (
      <button type="button" className={small} onClick={() => setEditing(true)}>
        {asset.nickname ? t.changeNickname : t.giveNickname}
      </button>
    ) : (
      <Button variant="dark" size="sm" onClick={() => setEditing(true)}>
        {asset.nickname ? t.changeNickname : t.giveNickname}
      </Button>
    );
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input
        autoFocus
        value={name}
        maxLength={80}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
        placeholder={t.nicknamePlaceholder}
        aria-label={t.nickname}
        className={paper ? "h-7 min-w-0 flex-1 border-dnd-gold bg-transparent px-2 text-sm text-dnd-ink" : "h-8 min-w-0 flex-1 text-sm"}
      />
      {paper ? (
        <button type="submit" disabled={saving} className={small}>
          {t.save}
        </button>
      ) : (
        <Button type="submit" size="sm" disabled={saving}>
          {t.save}
        </Button>
      )}
    </form>
  );
};
