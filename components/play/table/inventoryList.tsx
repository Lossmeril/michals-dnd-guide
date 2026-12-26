"use client";

// A character's inventory at the table: items by kind, what's left behind
// last, folded to a line each until opened, like the perks. Open, a row shows
// the item's numbers, its description and the controls to change it.

import { useState } from "react";
import { FaChevronDown } from "react-icons/fa6";
import { twMerge } from "tailwind-merge";
import { ItemStats, kindOf, KINDS, type Kind } from "@/components/character/gear";
import ItemIcon from "@/components/game/itemIcon";
import RuleText from "@/components/game/ruleText";
import { useDict, useL } from "@/lib/i18n/client";
import type { Rulebook } from "@/lib/rules/character";
import { itemName } from "@/lib/rules/equipment";
import { propertiesText } from "@/lib/rules/format";
import type { Tables } from "@/lib/types/database.types";
import { AddItemButton } from "../addItemDialog";
import { ItemActions } from "../itemControls";

type Row = Tables<"character_items">;

const InventoryRow: React.FC<{ rb: Rulebook; row: Row }> = ({ rb, row }) => {
  const dict = useDict();
  const l = useL();
  const [open, setOpen] = useState(false);
  const item = rb.items.find((i) => i.id === row.item_id);
  const name = row.name ?? (row.item_id ? itemName(rb.items, row.item_id) : dict.sheet.unknownItem);
  // Under the name: its note, and the bundle it came in
  const under = [row.note && l(row.note), row.bundle_id && itemName(rb.items, row.bundle_id)].filter(Boolean).join(" · ");
  return (
    <li className="list-none rounded-lg border border-line">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={twMerge(
          "flex w-full items-center justify-start gap-2 bg-transparent px-2 py-1.5 text-left font-normal text-zinc-100 hover:bg-transparent",
          (row.broken || !row.carried || row.quantity === 0) && "opacity-60",
        )}
      >
        <ItemIcon item={item} className={twMerge("h-7 w-7 border-line bg-zinc-900", row.broken && "grayscale")} />
        <span className="min-w-0 flex-1">
          <span className={twMerge("block truncate font-medium", row.broken && "line-through")}>
            {row.quantity !== 1 && <span className="tabular-nums text-zinc-400">{row.quantity}× </span>}
            {name}
          </span>
          {under && <span className="block truncate text-[11px] text-zinc-400 italic">{under}</span>}
        </span>
        {item?.damage && <span className="shrink-0 text-xs tabular-nums text-zinc-300">{propertiesText(item.damage, dict.lang)}</span>}
        <FaChevronDown aria-hidden className={twMerge("shrink-0 text-[10px] text-zinc-500 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="flex flex-col gap-2 border-t border-line px-2 py-2">
          <ItemStats item={item} />
          {item?.description && <RuleText text={item.description} className="text-xs leading-relaxed text-zinc-300" />}
          <ItemActions row={row} name={name} />
        </div>
      )}
    </li>
  );
};

export const InventoryList: React.FC<{ rb: Rulebook; inventory: Row[]; characterName: string }> = ({
  rb,
  inventory,
  characterName,
}) => {
  const dict = useDict();
  // A bundle's pieces count as the bundle's kind
  const kindOfRow = (r: Row) => kindOf(rb.items.find((i) => i.id === (r.bundle_id ?? r.item_id)));
  const labels: Record<Kind, string> = {
    weapons: dict.cc.weapons,
    armour: dict.cc.armour,
    gear: dict.cc.gearTools,
    mounts: dict.cc.mounts,
  };
  const groups = [
    ...KINDS.map((k) => ({ key: k as string, label: labels[k], rows: inventory.filter((r) => r.carried && kindOfRow(r) === k) })),
    { key: "behind", label: dict.sheet.leftBehind, rows: inventory.filter((r) => !r.carried) },
  ].filter((g) => g.rows.length > 0);
  return (
    <div className="flex flex-col gap-4">
      <AddItemButton rb={rb} characterName={characterName} className="self-start" />
      {groups.map((g) => (
        <div key={g.key}>
          <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{g.label}</h3>
          <ul className="flex flex-col gap-1">
            {g.rows.map((r) => (
              <InventoryRow key={r.id} rb={rb} row={r} />
            ))}
          </ul>
        </div>
      ))}
      {groups.length === 0 && <p className="text-zinc-500">{dict.sheet.nothingYet}</p>}
    </div>
  );
};
