"use client";

// The DM's map library: folders on the left, the maps in the open folder on
// the right. Upload a picture (shrunk to WebP in the browser), then open it
// in the editor or show it at the table.

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FaFolder, FaFolderOpen, FaPen, FaPlus, FaEyeSlash, FaTrash, FaUpload } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import { prepareImage } from "@/lib/hooks/useImageUpload";
import { useDict } from "@/lib/i18n/client";
import {
  createFolder,
  deleteFolder,
  deleteMap,
  fetchLibrary,
  mapImage,
  renameFolder,
  updateMap,
  uploadMap,
  type MapFolder,
  type MapRow,
} from "@/lib/endpoints/maps";

const MAX_DIMENSION = 4096;
const MAX_BYTES = 10 * 1024 * 1024;

type Open = "all" | "unsorted" | number;

const MapLibrary: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  shownId: number | null;
  /** The map on the table is hidden from the players */
  hidden: boolean;
  /** Hidden: only for the DM, to prepare it */
  onShow: (map: MapRow | null, hidden?: boolean) => void;
  onEdit: (map: MapRow) => void;
  /** Bumped when the editor saves, to read the library again */
  version: number;
}> = ({ isOpen, onClose, shownId, hidden, onShow, onEdit, version }) => {
  const dict = useDict();
  const t = dict.play.map;
  const [maps, setMaps] = useState<MapRow[] | null>(null);
  const [folders, setFolders] = useState<MapFolder[]>([]);
  const [open, setOpen] = useState<Open>("all");
  const [uploading, setUploading] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const failed = (e: unknown) => toast.error(e instanceof Error ? `${t.saveFailed} ${e.message}` : t.saveFailed);

  useEffect(() => {
    if (!isOpen) return;
    let live = true;
    fetchLibrary().then(
      (lib) => {
        if (!live) return;
        setMaps(lib.maps);
        setFolders(lib.folders);
      },
      (e) => live && toast.error(e instanceof Error ? `${t.loadFailed} ${e.message}` : t.loadFailed),
    );
    return () => {
      live = false;
    };
  }, [isOpen, version, t.loadFailed]);

  const shown = (maps ?? []).filter((m) =>
    open === "all" ? true : open === "unsorted" ? m.folder_id === null : m.folder_id === open,
  );

  const upload = async (original: File) => {
    setUploading(true);
    try {
      const file = await prepareImage(original, { maxDimension: MAX_DIMENSION, maxBytes: MAX_BYTES });
      if (!file) return;
      const bitmap = await createImageBitmap(file);
      const size = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      const name = original.name.replace(/\.[^.]+$/, "").slice(0, 120) || "Map";
      const map = await uploadMap(file, size, name, typeof open === "number" ? open : null);
      setMaps((m) => [...(m ?? []), map]);
      onEdit(map);
    } catch (e) {
      failed(e);
    } finally {
      setUploading(false);
    }
  };

  const addFolder = async () => {
    const name = window.prompt(t.folderName)?.trim();
    if (!name) return;
    try {
      const f = await createFolder(name.slice(0, 80));
      setFolders((fs) => [...fs, f].sort((a, b) => a.name.localeCompare(b.name)));
      setOpen(f.id);
    } catch (e) {
      failed(e);
    }
  };

  const rename = async (f: MapFolder) => {
    const name = window.prompt(t.folderName, f.name)?.trim();
    if (!name || name === f.name) return;
    try {
      await renameFolder(f.id, name.slice(0, 80));
      setFolders((fs) => fs.map((x) => (x.id === f.id ? { ...x, name } : x)));
    } catch (e) {
      failed(e);
    }
  };

  const dropFolder = async (f: MapFolder) => {
    if (!window.confirm(t.deleteFolderConfirm)) return;
    try {
      await deleteFolder(f.id);
      setFolders((fs) => fs.filter((x) => x.id !== f.id));
      setMaps((ms) => (ms ?? []).map((m) => (m.folder_id === f.id ? { ...m, folder_id: null } : m)));
      setOpen("all");
    } catch (e) {
      failed(e);
    }
  };

  const move = async (m: MapRow, folderId: number | null) => {
    try {
      await updateMap(m.id, { folder_id: folderId });
      setMaps((ms) => (ms ?? []).map((x) => (x.id === m.id ? { ...x, folder_id: folderId } : x)));
    } catch (e) {
      failed(e);
    }
  };

  const remove = async (m: MapRow) => {
    if (!window.confirm(t.deleteMapConfirm)) return;
    try {
      if (m.id === shownId) onShow(null);
      await deleteMap(m);
      setMaps((ms) => (ms ?? []).filter((x) => x.id !== m.id));
    } catch (e) {
      failed(e);
    }
  };

  const folderButton = (key: Open, name: string, count: number, folder?: MapFolder) => (
    <li key={String(key)} className="group flex items-center">
      <button
        type="button"
        onClick={() => setOpen(key)}
        className={twMerge(
          "flex h-9 min-w-0 flex-1 items-center justify-start gap-2 rounded-lg bg-transparent px-2.5 text-left text-sm font-normal text-zinc-300 hover:bg-zinc-800",
          open === key && "bg-zinc-800 font-semibold text-zinc-100",
        )}
      >
        {open === key ? <FaFolderOpen className="shrink-0 text-zinc-400" /> : <FaFolder className="shrink-0 text-zinc-500" />}
        <span className="flex-1 truncate">{name}</span>
        <span className="text-xs text-zinc-500 tabular-nums">{count}</span>
      </button>
      {folder && (
        <span className="flex opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          <button type="button" title={t.rename} aria-label={t.rename} onClick={() => rename(folder)} className="h-7 w-7 rounded-md bg-transparent p-0 text-xs text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100">
            <FaPen className="mx-auto" />
          </button>
          <button type="button" title={t.deleteFolder} aria-label={t.deleteFolder} onClick={() => dropFolder(folder)} className="h-7 w-7 rounded-md bg-transparent p-0 text-xs text-zinc-500 hover:bg-zinc-800 hover:text-red-400">
            <FaTrash className="mx-auto" />
          </button>
        </span>
      )}
    </li>
  );

  return (
    <Modal
      tone="dark"
      isOpen={isOpen}
      onClose={onClose}
      title={t.library}
      description={t.libraryHint}
      className="w-[min(64rem,calc(100vw-2rem))]"
      bodyClassName="flex min-h-[24rem] flex-col gap-4 sm:flex-row"
      footer={
        <>
          {shownId !== null && (
            <Button variant="dark-ghost" onClick={() => onShow(null)}>
              {t.hide}
            </Button>
          )}
          <Button variant="light" onClick={onClose}>
            {t.close}
          </Button>
        </>
      }
    >
      <aside className="flex shrink-0 flex-col gap-2 sm:w-52">
        <ul className="flex flex-col gap-0.5">
          {folderButton("all", t.all, maps?.length ?? 0)}
          {folderButton("unsorted", t.unsorted, (maps ?? []).filter((m) => m.folder_id === null).length)}
          {folders.map((f) => folderButton(f.id, f.name, (maps ?? []).filter((m) => m.folder_id === f.id).length, f))}
        </ul>
        <Button variant="dark-ghost" size="sm" onClick={addFolder} className="justify-start gap-2">
          <FaPlus /> {t.newFolder}
        </Button>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-center gap-2">
          <Button variant="primary" size="sm" disabled={uploading} onClick={() => picker.current?.click()} className="gap-2">
            <FaUpload /> {uploading ? t.uploading : t.upload}
          </Button>
          <input
            ref={picker}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) upload(f);
            }}
          />
        </div>
        {maps && shown.length === 0 && <p className="text-sm text-zinc-500">{t.empty}</p>}
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((m) => (
            <li key={m.id} className={twMerge("flex flex-col overflow-hidden rounded-xl border bg-zinc-950/40", m.id === shownId ? "border-dnd-red/70" : "border-line")}>
              <button type="button" onClick={() => onEdit(m)} title={t.editMap} className="relative block aspect-video rounded-none bg-zinc-800 p-0">
                {/* eslint-disable-next-line @next/next/no-img-element -- a map's picture as its thumbnail */}
                <img src={mapImage(m.image_path)} alt="" loading="lazy" className="h-full w-full object-cover" />
                {m.id === shownId && (
                  <span className={twMerge("absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-semibold", hidden ? "bg-amber-400 text-zinc-950" : "bg-dnd-red text-white")}>
                    {hidden ? t.preparing.badge : t.shown}
                  </span>
                )}
              </button>
              <div className="flex flex-col gap-2 p-2.5">
                <span className="truncate text-sm font-semibold text-zinc-100" title={m.name}>
                  {m.name}
                </span>
                <select
                  value={m.folder_id ?? ""}
                  onChange={(e) => move(m, e.target.value ? Number(e.target.value) : null)}
                  aria-label={t.folder}
                  className="h-8 rounded-lg border border-line bg-zinc-950 py-0 pr-7 pl-2 text-xs text-zinc-300"
                >
                  <option value="">{t.unsorted}</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
                <div className="flex gap-1.5">
                  <Button variant={m.id === shownId && !hidden ? "dark-ghost" : "light"} size="sm" className="flex-1" disabled={m.id === shownId && !hidden} onClick={() => onShow(m)}>
                    {m.id === shownId && !hidden ? t.shown : t.show}
                  </Button>
                  {!(m.id === shownId && hidden) && (
                    <Button variant="dark-ghost" size="icon" onClick={() => onShow(m, true)} aria-label={t.preparing.prepare} title={t.preparing.prepare}>
                      <FaEyeSlash />
                    </Button>
                  )}
                  <Button variant="dark-ghost" size="sm" onClick={() => onEdit(m)}>
                    {t.edit}
                  </Button>
                  <Button variant="dark-ghost" size="icon" onClick={() => remove(m)} aria-label={t.deleteMap} title={t.deleteMap}>
                    <FaTrash />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </Modal>
  );
};

export default MapLibrary;
