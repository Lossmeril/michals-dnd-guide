"use client";

// The sticker bar beside the cover in the sticker editor: premade stickers in
// folders, and the player's own uploads. Drag one onto the cover, or click it
// to put it in the middle.

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import { LuTrash2, LuUpload } from "react-icons/lu";
import { prepareImage } from "@/lib/hooks/useImageUpload";
import { useDict, useL } from "@/lib/i18n/client";
import { deleteOwnSticker, listOwnStickers, uploadOwnSticker } from "@/lib/endpoints/stickers";
import catalogue from "@/lib/rules/stickerCatalogue.json";

/** What a dragged sticker carries */
export const STICKER_DRAG = "application/x-cover-sticker";
export type StickerDrop = { src: string; ratio: number };

const UPLOADED = "uploaded";

/** The picture's shape, from the loaded thumbnail */
const ratioOf = (img: HTMLImageElement, fallback = 1) =>
  img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : fallback;

const Tile: React.FC<{
  thumb: string;
  src: string;
  ratio?: number;
  label: string;
  onAdd: (d: StickerDrop) => void;
  onDelete?: () => void;
  deleteLabel?: string;
  /** How wide the sticker will land, in screen pixels: the dragged picture is that size */
  dragWidth?: () => number;
}> = ({ thumb, src, ratio, label, onAdd, onDelete, deleteLabel, dragWidth }) => {
  const img = useRef<HTMLImageElement>(null);
  const drop = (): StickerDrop => ({ src, ratio: ratio ?? (img.current ? ratioOf(img.current) : 1) });
  return (
    <div className="group relative">
      <button
        type="button"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(STICKER_DRAG, JSON.stringify(drop()));
          e.dataTransfer.effectAllowed = "copy";
          const pic = img.current;
          if (!pic) return;
          const w = dragWidth?.();
          if (!w) return void e.dataTransfer.setDragImage(pic, pic.width / 2, pic.height / 2);
          // A copy at the size it will land, held by its middle, as it will be placed;
          // it has to be on the page while the drag starts, out of sight
          const h = w / (ratio ?? ratioOf(pic));
          const ghost = pic.cloneNode() as HTMLImageElement;
          Object.assign(ghost.style, { position: "fixed", top: "-10000px", left: "0", width: `${w}px`, height: `${h}px` });
          document.body.append(ghost);
          e.dataTransfer.setDragImage(ghost, w / 2, h / 2);
          setTimeout(() => ghost.remove());
        }}
        onClick={() => onAdd(drop())}
        title={label}
        aria-label={label}
        className="flex aspect-square h-auto w-full items-center justify-center rounded-lg bg-zinc-800/60 p-1.5 hover:bg-zinc-700"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a grid of small thumbnails */}
        <img ref={img} src={thumb} alt="" loading="lazy" draggable={false} className="max-h-full max-w-full object-contain" />
      </button>
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          title={deleteLabel}
          aria-label={deleteLabel}
          className="absolute right-1 top-1 hidden size-6 items-center justify-center rounded-md bg-black/70 p-0 text-zinc-200 hover:bg-red-700 group-hover:flex [@media(hover:none)]:flex"
        >
          <LuTrash2 aria-hidden size={12} />
        </button>
      )}
    </div>
  );
};

const StickerBar: React.FC<{
  onAdd: (d: StickerDrop) => void;
  className?: string;
  /** What to do with them; the cover's hint by default */
  hint?: string;
  /** How wide a dropped sticker lands, in screen pixels, so the dragged picture matches it */
  dragWidth?: () => number;
}> = ({ onAdd, className, hint, dragWidth }) => {
  const t = useDict().play.journal.cover.stickers;
  const l = useL();
  const [folder, setFolder] = useState<string>(catalogue[0].id);
  const [own, setOwn] = useState<{ path: string; src: string }[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  // The uploads are fetched the first time their folder opens
  useEffect(() => {
    if (folder !== UPLOADED || own) return;
    let live = true;
    listOwnStickers().then(
      (list) => live && setOwn(list),
      (e) => {
        if (!live) return;
        setOwn([]);
        toast.error(`${t.loadFailed} ${e instanceof Error ? e.message : ""}`);
      },
    );
    return () => {
      live = false;
    };
  }, [folder, own, t.loadFailed]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const original of Array.from(files)) {
        // Small and trimmed: a sticker never needs more on a cover
        const file = await prepareImage(original, { maxDimension: 512, trim: "tight" });
        if (!file) continue;
        try {
          const added = await uploadOwnSticker(file);
          setOwn((list) => [added, ...(list ?? [])]);
        } catch (e) {
          toast.error(`${t.uploadFailed} ${e instanceof Error ? e.message : ""}`);
        }
      }
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  };

  const remove = async (path: string) => {
    if (!window.confirm(t.deleteConfirm)) return;
    const before = own;
    setOwn((list) => (list ?? []).filter((s) => s.path !== path));
    try {
      await deleteOwnSticker(path);
    } catch (e) {
      setOwn(before);
      toast.error(`${t.deleteFailed} ${e instanceof Error ? e.message : ""}`);
    }
  };

  const folders = [...catalogue.map((f) => ({ id: f.id, name: l(f.name) })), { id: UPLOADED, name: t.uploaded }];
  const premade = catalogue.find((f) => f.id === folder);

  return (
    <aside className={twMerge("flex min-h-0 flex-col gap-3 rounded-2xl border border-line bg-surface p-3", className)}>
      <div className="flex flex-wrap gap-1">
        {folders.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFolder(f.id)}
            aria-pressed={folder === f.id}
            className={twMerge(
              "h-7 rounded-md px-2.5 text-xs font-medium",
              folder === f.id ? "bg-zinc-100 text-zinc-900 hover:bg-zinc-100" : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700",
            )}
          >
            {f.name}
          </button>
        ))}
      </div>
      <p className="text-xs text-zinc-400">{hint ?? t.hint}</p>

      {folder === UPLOADED && (
        <>
          <input
            ref={input}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            multiple
            hidden
            onChange={(e) => upload(e.target.files)}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => input.current?.click()}
            className="flex h-9 items-center justify-center gap-2 rounded-lg bg-zinc-100 text-sm font-medium text-zinc-900 hover:bg-white"
          >
            <LuUpload aria-hidden /> {uploading ? t.uploading : t.upload}
          </button>
        </>
      )}

      <div className="-mr-1 grid min-h-0 grid-cols-3 content-start gap-2 overflow-y-auto pr-1 sm:grid-cols-4 lg:grid-cols-3">
        {premade?.stickers.map((s) => (
          <Tile
            key={s.n}
            thumb={`/img/new-web/stickers/${premade.id}/thumbs/${s.n}.webp`}
            src={`/img/new-web/stickers/${premade.id}/${s.n}.webp`}
            ratio={s.ratio}
            label={t.add}
            onAdd={onAdd}
            dragWidth={dragWidth}
          />
        ))}
        {folder === UPLOADED &&
          (own === null ? (
            <p className="col-span-full text-sm text-zinc-400">{t.loading}</p>
          ) : own.length === 0 ? (
            <p className="col-span-full text-sm text-zinc-400">{t.noUploads}</p>
          ) : (
            own.map((s) => (
              <Tile
                key={s.path}
                thumb={s.src}
                src={s.src}
                label={t.add}
                onAdd={onAdd}
                dragWidth={dragWidth}
                onDelete={() => remove(s.path)}
                deleteLabel={t.deleteUpload}
              />
            ))
          ))}
      </div>
    </aside>
  );
};

export default StickerBar;
