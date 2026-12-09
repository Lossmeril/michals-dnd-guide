"use client";

// The journal's cover, as the player likes it: the leather's colour, gold or
// silver leaf, the title and subtitle (or none), and a symbol above the
// title. A draft with a live preview; Save keeps it in the player's options.
// Stickers come later.

import { useState } from "react";
import { twMerge } from "tailwind-merge";
import Modal from "@/components/ui/modal";
import Button from "@/components/ui/button";
import Segmented from "@/components/ui/segmented";
import { useDict } from "@/lib/i18n/client";
import {
  LEATHERS,
  LEAVES,
  SYMBOLS,
  type BookCover,
} from "@/lib/rules/playerSettings";
import CoverFace, { coverText, LeafSymbol } from "./bookCover";
import { usePlay } from "./playStore";
import { LuSticker } from "react-icons/lu";

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="text-sm font-medium text-zinc-100">{children}</p>
);

/** One of the two texts: the default, the player's own, or none */
const TextChoice: React.FC<{
  label: string;
  value: string | null;
  fallback: string;
  onChange: (v: string | null) => void;
}> = ({ label, value, fallback, onChange }) => {
  const t = useDict().play.journal.cover;
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      <input
        value={value ?? fallback}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t.none}
        maxLength={120}
        className="h-9 rounded-lg border border-line bg-zinc-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-2 focus:outline-zinc-400"
      />
      <div className="flex gap-2 text-xs">
        <button
          type="button"
          disabled={value === null}
          onClick={() => onChange(null)}
          className="h-7 rounded-md bg-zinc-800 px-2.5 text-zinc-200 hover:bg-zinc-700"
        >
          {t.useDefault}
        </button>
        <button
          type="button"
          disabled={value === ""}
          onClick={() => onChange("")}
          className="h-7 rounded-md bg-zinc-800 px-2.5 text-zinc-200 hover:bg-zinc-700"
        >
          {t.remove}
        </button>
      </div>
    </div>
  );
};

/** Text left as the default is kept as "the default", so it follows the character */
export const settleCover = (cover: BookCover, defaults: { title: string; subtitle: string }): BookCover => {
  const keep = (v: string | null, fallback: string) => (v === fallback ? null : v);
  return { ...cover, title: keep(cover.title, defaults.title), subtitle: keep(cover.subtitle, defaults.subtitle) };
};

const CoverDialog: React.FC<{
  onClose: () => void;
  defaults: { title: string; subtitle: string };
  /** A draft to carry on with (back from the stickers); else what's saved */
  initial?: BookCover;
  /** Hides the dialog for the sticker editor, handing it the draft */
  onStickers: (draft: BookCover) => void;
}> = ({ onClose, defaults, initial, onStickers }) => {
  const dict = useDict();
  const t = dict.play.journal.cover;
  const play = usePlay();
  // Mounted only while open, so each opening starts from what's saved
  const [draft, setDraft] = useState<BookCover>(initial ?? play.settings.cover);
  const change = (patch: Partial<BookCover>) =>
    setDraft((d) => ({ ...d, ...patch }));
  const text = coverText(draft, defaults);

  const save = () => {
    play.changeSettings({ cover: settleCover(draft, defaults) });
    onClose();
  };

  return (
    <Modal
      tone="dark"
      isOpen
      onClose={onClose}
      title={t.heading}
      description={t.intro}
      footer={
        <>
          <Button variant="dark-ghost" onClick={onClose}>
            {dict.play.cancel}
          </Button>
          <Button variant="light" onClick={save}>
            {t.save}
          </Button>
        </>
      }
      bodyClassName="grid gap-6 sm:grid-cols-[minmax(0,13rem)_1fr]"
    >
      <CoverFace
        cover={draft}
        title={text.title}
        subtitle={text.subtitle}
        className="w-full self-start"
      />

      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <Label>{t.leather}</Label>
          <div className="flex flex-wrap gap-2">
            {LEATHERS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => change({ leather: l })}
                aria-pressed={draft.leather === l}
                title={t.leathers[l]}
                aria-label={t.leathers[l]}
                className={twMerge(
                  "h-auto rounded-full bg-transparent p-0.5 ring-2 ring-transparent hover:ring-zinc-500",
                  draft.leather === l && "ring-zinc-100 hover:ring-zinc-100",
                )}
              >
                <span
                  data-leather={l}
                  className="book-cover block size-8 rounded-full"
                />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>{t.leaf}</Label>
          <Segmented
            tone="dark"
            value={draft.leaf}
            onChange={(leaf) => change({ leaf })}
            options={LEAVES.map((l) => ({
              value: l,
              label: (
                <span data-leaf={l} className="flex items-center gap-1.5">
                  <span
                    className="size-3 rounded-full"
                    style={{ background: "var(--leaf)" }}
                  />
                  {t.leaves[l]}
                </span>
              ),
            }))}
            className="self-start"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>{t.symbol}</Label>
          <div className="flex flex-wrap gap-2" data-leaf={draft.leaf}>
            {[null, ...SYMBOLS].map((s) => (
              <button
                key={s ?? "none"}
                type="button"
                onClick={() => change({ symbol: s })}
                aria-pressed={draft.symbol === s}
                title={s ? t.symbols[s] : t.none}
                aria-label={s ? t.symbols[s] : t.none}
                data-leather={draft.leather}
                data-leaf={draft.leaf}
                className={twMerge(
                  "book-cover flex size-14 items-center justify-center rounded-lg p-2 text-xs text-zinc-300 ring-2 ring-transparent hover:ring-zinc-500",
                  draft.symbol === s && "ring-zinc-100 hover:ring-zinc-100",
                )}
              >
                {s ? <LeafSymbol id={s} className="size-full" /> : t.none}
              </button>
            ))}
          </div>
        </div>

        <TextChoice
          label={t.title}
          value={draft.title}
          fallback={defaults.title}
          onChange={(title) => change({ title })}
        />
        <TextChoice
          label={t.subtitle}
          value={draft.subtitle}
          fallback={defaults.subtitle}
          onChange={(subtitle) => change({ subtitle })}
        />

        <div className="flex flex-col gap-1.5">
          <Label>{t.stickers.heading}</Label>
          <p className="text-xs text-zinc-400">{t.stickers.count(draft.stickers.length)}</p>
          <button
            type="button"
            onClick={() => onStickers(draft)}
            className="flex h-9 items-center justify-center gap-2 self-start rounded-lg bg-zinc-800 px-3 text-sm text-zinc-100 hover:bg-zinc-700"
          >
            <LuSticker aria-hidden /> {draft.stickers.length ? t.stickers.arrange : t.stickers.open}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default CoverDialog;
