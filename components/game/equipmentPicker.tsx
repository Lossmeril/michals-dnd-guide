"use client";

import { BundlePieces, catalogueBundle, ItemRow } from "@/components/character/gear";
import { useDict } from "@/lib/i18n/client";
import { DICTS } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/localize";
import { damageTypeName, propertiesText } from "@/lib/rules/format";
import { Select } from "@/components/ui/formControls";
import { twMerge } from "tailwind-merge";
import {
  describeEntry,
  describeOption,
  type EquipmentEntry,
  type EquipmentGroup,
  type EquipmentPick,
  type Item,
  itemName,
  pickFor,
  withItem,
  withOption,
} from "@/lib/rules/equipment";

/** "Longsword (1d8 slashing)", "Mail shirt (body, protection 2, burden 2)" */
export const itemLabel = (item: Item, lang: Lang = "en") => {
  const dict = DICTS[lang];
  const slots = dict.blocks.armourSlots as Record<string, string>;
  const detail = item.damage
    ? [propertiesText(item.damage, lang), item.damage_type && damageTypeName(item.damage_type, lang)]
        .filter(Boolean)
        .join(" ")
    : item.slots
      ? lang === "cs"
        ? `${item.slots.map((s) => slots[s] ?? s).join(" + ")}, ochrana ${item.protection ?? 0}, zátěž ${item.burden ?? 0}`
        : `${item.slots.join(" + ")}, protection ${item.protection ?? 0}, burden ${item.burden ?? 0}`
      : null;
  return detail ? `${item.name} (${detail})` : item.name;
};

/** One entry of the taken option: a fixed item, or a choice list */
const EntryPick: React.FC<{
  items: Item[];
  entry: EquipmentEntry;
  value: string | null;
  onChange: (id: string | null) => void;
}> = ({ items, entry, value, onChange }) => {
  const { lang } = useDict();
  const fixed = entry.items.length === 1;
  const id = fixed ? entry.items[0] : value;
  const item = items.find((i) => i.id === id);
  return (
    <ItemRow
      item={item}
      quantity={entry.quantity}
      name={fixed ? itemName(items, entry.items[0]) : item ? undefined : describeEntry(items, { ...entry, quantity: 1 }, lang)}
      note={entry.note?.toLowerCase()}
    >
      {!fixed && (
        <Select
          aria-label={describeEntry(items, entry, lang)}
          value={value}
          onChange={onChange}
          none={`${describeEntry(items, { ...entry, quantity: 1 }, lang)}…`}
          options={entry.items.map((option) => {
            const it = items.find((i) => i.id === option)!;
            return { value: option, label: itemLabel(it, lang) };
          })}
          className="w-full max-w-sm"
        />
      )}
      <BundlePieces pieces={catalogueBundle(items, item)} />
    </ItemRow>
  );
};

/**
 * Picking a background's starting gear: one option per group, then an item
 * from each choice list
 */
const EquipmentPicker: React.FC<{
  items: Item[];
  groups: EquipmentGroup[];
  picks: EquipmentPick[];
  onChange: (picks: EquipmentPick[]) => void;
}> = ({ items, groups, picks, onChange }) => {
  const dict = useDict();
  if (groups.length === 0) return <p className="text-sm text-zinc-400">{dict.ui.noStartingGear}</p>;

  const entries = (g: number, o: number) => {
    const pick = pickFor(groups, picks, g);
    return groups[g].options[o].entries.map((entry, e) => (
      <EntryPick
        key={`${g}-${o}-${e}`}
        items={items}
        entry={entry}
        value={pick.items[e] ?? null}
        onChange={(id) => onChange(withItem(groups, picks, g, e, id))}
      />
    ));
  };

  return (
    <ul className="divide-y divide-line">
      {groups.map((group, g) => {
        if (group.options.length === 1) return entries(g, 0);
        const pick = pickFor(groups, picks, g);
        return (
          <li key={g} className="list-none py-2">
            <p className="mb-1.5 text-xs text-zinc-400">{dict.cc.pickOne}</p>
            <div className="flex flex-wrap gap-1.5">
              {group.options.map((option, o) => (
                <button
                  key={o}
                  type="button"
                  aria-pressed={pick.option === o}
                  onClick={() => onChange(withOption(groups, picks, g, o))}
                  className={twMerge(
                    "rounded-lg border px-2.5 py-1 text-xs font-medium",
                    pick.option === o
                      ? "border-dnd-red bg-dnd-red/15 text-zinc-100 hover:bg-dnd-red/15"
                      : "border-line bg-transparent text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100",
                  )}
                >
                  {describeOption(items, option, dict.lang)}
                </button>
              ))}
            </div>
            <ul className="mt-1 divide-y divide-line pl-1">{entries(g, pick.option)}</ul>
          </li>
        );
      })}
    </ul>
  );
};

export default EquipmentPicker;
