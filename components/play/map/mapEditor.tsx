"use client";

// The DM's test table for one map: line the grid up with the picture (square
// size, offset, shown or hidden when the picture brings its own), draw the
// walls, drag a test token round, then save. Nothing reaches the players
// until it's saved; a shown map updates at the table when it is.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FaArrowsUpDownLeftRight, FaDoorClosed, FaEraser, FaMinus, FaPenRuler, FaPlus, FaVectorSquare } from "react-icons/fa6";
import { MdCurtainsClosed } from "react-icons/md";
import { twMerge } from "tailwind-merge";
import Button from "@/components/ui/button";
import { useDict } from "@/lib/i18n/client";
import { fetchLibrary, mapImage, updateMap, type MapFolder, type MapRow } from "@/lib/endpoints/maps";
import { addOpening, readCutoffs, readOpenings, readWalls, snapToken, storeWalls, type Cutoff, type Opening, type Wall } from "@/lib/rules/maps";
import MapCanvas, { type Tool } from "./mapCanvas";

type Draft = Pick<MapRow, "name" | "folder_id" | "grid_size" | "grid_x" | "grid_y" | "grid_shown"> & { walls: Wall[]; openings: Opening[]; cutoffs: Cutoff[] };

const draftOf = (m: MapRow): Draft => ({
  name: m.name,
  folder_id: m.folder_id,
  grid_size: m.grid_size,
  grid_x: m.grid_x,
  grid_y: m.grid_y,
  grid_shown: m.grid_shown,
  walls: readWalls(m.walls),
  openings: readOpenings(m.walls),
  cutoffs: readCutoffs(m.walls),
});

const round = (n: number) => Math.round(n * 10) / 10;

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{children}</h3>
);

/** A number with − and + beside it, and a slider under it */
const NumberRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, unit, onChange }) => {
  const set = (v: number) => onChange(round(Math.max(min, Math.min(max, v))));
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <span className="flex-1 text-sm text-zinc-300">{label}</span>
        <button type="button" aria-label={`${label} −`} onClick={() => set(value - step)} className="h-7 w-7 rounded-lg bg-zinc-800 p-0 text-zinc-300 hover:bg-zinc-700">
          <FaMinus className="mx-auto h-2.5 w-2.5" />
        </button>
        <span className="flex items-center gap-1">
          <input
            type="number"
            value={value}
            min={min}
            max={max}
            step={step}
            onChange={(e) => e.target.value !== "" && set(Number(e.target.value))}
            aria-label={label}
            className="h-7 w-16 rounded-lg border border-line bg-zinc-950 px-1.5 text-right text-sm tabular-nums text-zinc-100"
          />
          <span className="text-xs text-zinc-500">{unit}</span>
        </span>
        <button type="button" aria-label={`${label} +`} onClick={() => set(value + step)} className="h-7 w-7 rounded-lg bg-zinc-800 p-0 text-zinc-300 hover:bg-zinc-700">
          <FaPlus className="mx-auto h-2.5 w-2.5" />
        </button>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} aria-label={label} className="w-full accent-[var(--color-dnd-red)]" />
    </div>
  );
};

const MapEditor: React.FC<{
  map: MapRow;
  onClose: () => void;
  onSaved: (map: MapRow) => void;
}> = ({ map, onClose, onSaved }) => {
  const t = useDict().play.map;
  const [folders, setFolders] = useState<MapFolder[]>([]);
  useEffect(() => {
    let live = true;
    fetchLibrary().then(
      (lib) => live && setFolders(lib.folders),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  const [draft, setDraft] = useState<Draft>(() => draftOf(map));
  const [saved, setSaved] = useState<Draft>(() => draftOf(map));
  const [tool, setTool] = useState<Tool>("pan");
  const [saving, setSaving] = useState(false);
  const [test, setTest] = useState(() => snapToken(map.width / 2, map.height / 2, 1, { size: map.grid_size, x: map.grid_x, y: map.grid_y }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const change = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const grid = { size: draft.grid_size, x: draft.grid_x, y: draft.grid_y };

  const save = async () => {
    setSaving(true);
    try {
      const { walls, openings, cutoffs, ...rest } = draft;
      const row = await updateMap(map.id, { ...rest, walls: storeWalls(walls, openings, cutoffs), name: draft.name.trim().slice(0, 120) || map.name });
      setSaved(draftOf(row));
      setDraft(draftOf(row));
      onSaved(row);
      toast.success(t.saved);
    } catch (e) {
      toast.error(e instanceof Error ? `${t.saveFailed} ${e.message}` : t.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (dirty && !window.confirm(t.unsaved)) return;
    onClose();
  };

  const tools: { id: "pan" | "wall" | "door" | "window" | "cut" | "erase"; icon: React.ReactNode }[] = [
    { id: "pan", icon: <FaArrowsUpDownLeftRight /> },
    { id: "wall", icon: <FaPenRuler /> },
    { id: "door", icon: <FaDoorClosed /> },
    { id: "window", icon: <MdCurtainsClosed /> },
    { id: "cut", icon: <FaVectorSquare /> },
    { id: "erase", icon: <FaEraser /> },
  ];

  return (
    <div className="absolute inset-0 z-20 flex flex-col gap-3 p-3 lg:flex-row">
      <div className="relative min-h-64 flex-1 overflow-hidden rounded-2xl border border-line bg-zinc-950/70">
        <MapCanvas
          mapKey={`edit-${map.id}`}
          src={mapImage(map.image_path)}
          width={map.width}
          height={map.height}
          grid={grid}
          gridShown={draft.grid_shown}
          walls={draft.walls}
          showWalls
          tokens={[{ id: -1, name: t.testToken, image: null, color: "#2563eb", x: test.x, y: test.y, size: 1 }]}
          canMove
          onMove={(_, x, y) => setTest({ x, y })}
          tool={tool}
          openings={draft.openings}
          cutoffs={draft.cutoffs}
          onAddCutoff={(c) => change({ cutoffs: [...draft.cutoffs, c] })}
          onEraseCutoff={(i) => change({ cutoffs: draft.cutoffs.filter((_, j) => j !== i) })}
          onToggleOpening={(i) => change({ openings: draft.openings.map((o, j) => (j === i ? { ...o, open: !o.open } : o)) })}
          onAddWall={(w) =>
            change(
              tool === "door" || tool === "window"
                ? addOpening(draft.walls, draft.openings, { kind: tool, line: w, open: false }, grid.size / 6)
                : { walls: [...draft.walls, w] },
            )
          }
          // The wall closes again where a door or a window was
          onEraseOpening={(i) => change({ walls: [...draft.walls, draft.openings[i].line], openings: draft.openings.filter((_, j) => j !== i) })}
          onEraseWall={(i) => change({ walls: draft.walls.filter((_, j) => j !== i) })}
        />
        <div className="absolute top-3 left-3 flex gap-1 rounded-xl border border-line bg-zinc-900/90 p-1 shadow-lg">
          {tools.map(({ id, icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={tool === id}
              onClick={() => setTool(id)}
              title={t.tools[id]}
              className={twMerge(
                "inline-flex h-8 items-center gap-1.5 rounded-lg bg-transparent px-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800",
                tool === id && "bg-zinc-100 text-zinc-900 hover:bg-white",
              )}
            >
              {icon}
              <span className="hidden sm:inline">{t.tools[id]}</span>
            </button>
          ))}
        </div>
      </div>

      <aside className="flex max-h-[55%] w-full shrink-0 flex-col overflow-hidden rounded-2xl border border-line bg-zinc-900/95 lg:max-h-full lg:w-80">
        <header className="flex flex-col gap-3 border-b border-line p-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">{t.editor}</h2>
            <p className="text-xs text-zinc-400">{t.editorHint}</p>
          </div>
          {/* At the top, so they're never scrolled or squeezed out of view */}
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" disabled={saving} onClick={save}>
              {t.save}
              {dirty && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-white" aria-hidden />}
            </Button>
            <Button variant="dark-ghost" onClick={close}>
              {t.close}
            </Button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 text-sm">
          <label className="flex flex-col gap-1.5">
            <Label>{t.name}</Label>
            <input
              value={draft.name}
              onChange={(e) => change({ name: e.target.value })}
              maxLength={120}
              className="h-9 rounded-lg border border-line bg-zinc-950 px-2.5 text-sm text-zinc-100"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <Label>{t.folder}</Label>
            <select
              value={draft.folder_id ?? ""}
              onChange={(e) => change({ folder_id: e.target.value ? Number(e.target.value) : null })}
              className="h-9 rounded-lg border border-line bg-zinc-950 py-0 pr-7 pl-2.5 text-sm text-zinc-100"
            >
              <option value="">{t.unsorted}</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>

          <section className="flex flex-col gap-3">
            <Label>{t.grid}</Label>
            <NumberRow label={t.gridSize} value={draft.grid_size} min={8} max={400} step={0.5} unit={t.px} onChange={(v) => change({ grid_size: v })} />
            <NumberRow label={t.gridOffsetX} value={draft.grid_x} min={0} max={Math.ceil(draft.grid_size)} step={0.5} unit={t.px} onChange={(v) => change({ grid_x: v })} />
            <NumberRow label={t.gridOffsetY} value={draft.grid_y} min={0} max={Math.ceil(draft.grid_size)} step={0.5} unit={t.px} onChange={(v) => change({ grid_y: v })} />
            <label className="flex items-start gap-2.5">
              <input type="checkbox" checked={draft.grid_shown} onChange={(e) => change({ grid_shown: e.target.checked })} className="mt-0.5" />
              <span>
                <span className="block text-zinc-200">{t.gridShown}</span>
                <span className="block text-xs text-zinc-500">{t.gridShownHint}</span>
              </span>
            </label>
            <p className="text-xs text-zinc-500">{t.testHint}</p>
          </section>

          <section className="flex flex-col gap-2">
            <div className="flex items-baseline gap-2">
              <Label>{t.walls}</Label>
              <span className="ml-auto text-xs text-zinc-500">{[t.wallCount(draft.walls.length), draft.openings.length && t.openings.count(draft.openings.length)].filter(Boolean).join(" · ")}</span>
            </div>
            <p className="text-xs text-zinc-500">{t.wallsHint}</p>
            <p className="text-xs text-zinc-500">{t.openings.hint}</p>
            <Button
              variant="dark-ghost"
              size="sm"
              disabled={draft.walls.length + draft.openings.length === 0}
              onClick={() => window.confirm(t.clearConfirm) && change({ walls: [], openings: [] })}
              className="self-start"
            >
              {t.clearWalls}
            </Button>
          </section>

          <section className="flex flex-col gap-2">
            <div className="flex items-baseline gap-2">
              <Label>{t.cutoffs.title}</Label>
              <span className="ml-auto text-xs text-zinc-500">{draft.cutoffs.length}</span>
            </div>
            <p className="text-xs text-zinc-500">{t.cutoffs.hint}</p>
          </section>
        </div>
      </aside>
    </div>
  );
};

export default MapEditor;
