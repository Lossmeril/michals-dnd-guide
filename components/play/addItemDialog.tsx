"use client";

// The DM hands an item out in play: one from the item list (a bundle comes as
// its pieces) or a custom one with just a name. Only the DM sees the button.

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { FaPlus } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { useDict } from "@/lib/i18n/client";
import { bundleContents, describeContents } from "@/lib/rules/equipment";
import type { Rulebook } from "@/lib/rules/character";
import Button from "@/components/ui/button";
import Modal from "@/components/ui/modal";
import NumberStepper from "@/components/ui/numberStepper";
import Segmented from "@/components/ui/segmented";
import { Overline } from "@/components/ui/typography";
import ItemIcon from "@/components/game/itemIcon";
import { kindOf, KINDS } from "@/components/character/gear";
import { useItems } from "./playStore";
import { useRollLog } from "./rollLog";

type Mode = "list" | "custom";

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

const inputClass =
  "h-9 w-full rounded-lg border border-line bg-zinc-950 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-2 focus:outline-zinc-400";

/** "+ Add item", for the DM only; opens the dialog */
export const AddItemButton: React.FC<{
  rb: Rulebook;
  characterName?: string;
  tone?: "paper" | "dark";
  className?: string;
}> = ({ rb, characterName, tone = "dark", className }) => {
  const t = useDict().play.addItem;
  const log = useRollLog();
  const [open, setOpen] = useState(false);
  if (!log?.isDm) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={twMerge(
          "inline-flex items-center gap-1.5 rounded-md bg-transparent px-1.5 py-0.5 text-xs font-medium",
          tone === "paper"
            ? "text-dnd-red hover:bg-dnd-ink/10"
            : "text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100",
          className,
        )}
      >
        <FaPlus aria-hidden className="text-[10px]" />
        {t.button}
      </button>
      {open && <AddItemDialog rb={rb} characterName={characterName} onClose={() => setOpen(false)} />}
    </>
  );
};

const AddItemDialog: React.FC<{ rb: Rulebook; characterName?: string; onClose: () => void }> = ({
  rb,
  characterName,
  onClose,
}) => {
  const dict = useDict();
  const t = dict.play.addItem;
  const items = useItems();
  const [mode, setMode] = useState<Mode>("list");
  const [query, setQuery] = useState("");
  const [itemId, setItemId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const sorted = useMemo(() => [...rb.items].sort((a, b) => a.name.localeCompare(b.name, dict.lang)), [rb.items, dict.lang]);
  const shown = useMemo(() => {
    const q = fold(query.trim());
    return q ? sorted.filter((i) => fold(i.name).includes(q)) : sorted;
  }, [sorted, query]);
  // By kind like the inventory, bundles on their own; empty groups left out
  const groups = [
    ...KINDS.map((k) => ({
      key: k as string,
      label: { weapons: dict.cc.weapons, armour: dict.cc.armour, gear: dict.cc.gearTools, mounts: dict.cc.mounts }[k],
      items: shown.filter((i) => bundleContents(i).length === 0 && kindOf(i) === k),
    })),
    { key: "bundles", label: t.bundles, items: shown.filter((i) => bundleContents(i).length > 0) },
  ].filter((g) => g.items.length > 0);
  const picked = rb.items.find((i) => i.id === itemId);
  const canAdd = mode === "list" ? !!picked : name.trim().length > 0;

  const add = async () => {
    if (!canAdd || saving) return;
    const cleanNote = note.trim() || null;
    let rows;
    let label: string;
    if (mode === "list" && picked) {
      const pieces = bundleContents(picked);
      // A bundle comes as its pieces, each tagged with it, as at character creation
      rows = pieces.length
        ? pieces.map((p) => ({ item_id: p.item, name: null, quantity: p.quantity * quantity, note: cleanNote, bundle_id: picked.id }))
        : [{ item_id: picked.id, name: null, quantity, note: cleanNote, bundle_id: null }];
      label = picked.name;
    } else {
      rows = [{ item_id: null, name: name.trim(), quantity, note: cleanNote, bundle_id: null }];
      label = name.trim();
    }
    setSaving(true);
    const ok = await items.addItems(rows);
    setSaving(false);
    if (ok) {
      toast.success(t.added(quantity > 1 ? `${quantity}× ${label}` : label));
      onClose();
    }
  };

  return (
    <Modal
      isOpen
      size="sm"
      tone="dark"
      onClose={onClose}
      title={t.title}
      description={characterName ? t.description(characterName) : undefined}
      bodyClassName="flex flex-col gap-4"
      footer={
        <>
          <Button variant="dark-ghost" onClick={onClose}>
            {dict.play.cancel}
          </Button>
          <Button variant="light" onClick={add} disabled={!canAdd || saving}>
            {t.add}
          </Button>
        </>
      }
    >
      <Segmented<Mode>
        tone="dark"
        value={mode}
        onChange={setMode}
        options={[
          { value: "list", label: t.fromList },
          { value: "custom", label: t.custom },
        ]}
        className="self-start"
      />

      {mode === "list" ? (
        <div className="flex flex-col gap-2">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search}
            aria-label={t.search}
            className={inputClass}
          />
          <div className="max-h-72 overflow-y-auto rounded-lg border border-line">
            {groups.length === 0 && <p className="p-3 text-sm text-zinc-500">{t.noMatch}</p>}
            {groups.map((g) => (
              <section key={g.key}>
                <h4 className="sticky top-0 z-10 border-b border-line bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-zinc-400">{g.label}</h4>
                <ul>
                  {g.items.map((item) => {
              const pieces = bundleContents(item);
              const on = item.id === itemId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setItemId(item.id)}
                    aria-pressed={on}
                    className={twMerge(
                      "flex w-full items-center justify-start gap-2.5 rounded-none border-b border-line bg-transparent px-2.5 py-1.5 text-left font-normal text-zinc-200 last:border-b-0 hover:bg-zinc-800",
                      on && "bg-zinc-800 text-zinc-100 ring-1 ring-inset ring-dnd-red",
                    )}
                  >
                    <ItemIcon item={item} className="h-7 w-7" />
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm">{item.name}</span>
                      {pieces.length > 0 && (
                        <span className="truncate text-xs text-zinc-500">
                          {t.bundle(describeContents(rb.items, pieces))}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <label className="flex flex-col gap-1">
          <Overline tone="dark">{t.name}</Overline>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void add()}
            placeholder={t.namePlaceholder}
            className={inputClass}
          />
        </label>
      )}

      <div className="flex items-center justify-between">
        <Overline tone="dark">{t.quantity}</Overline>
        <NumberStepper tone="dark" value={quantity} onChange={setQuantity} min={1} max={999} label={t.quantity} />
      </div>
      <label className="flex flex-col gap-1">
        <Overline tone="dark">{t.note}</Overline>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.notePlaceholder} className={inputClass} />
      </label>
    </Modal>
  );
};
