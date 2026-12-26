"use client";

// Items as rows: picture, name, and what matters about them as chips
// (damage, properties, armour slots), grouped by kind instead of one long
// line of text.

import { twMerge } from "tailwind-merge";
import ItemIcon from "@/components/game/itemIcon";
import { useDict, useL } from "@/lib/i18n/client";
import { armourTotals, type ArmourTotals } from "@/lib/rules/armour";
import { bundleContents, groupByBundle, type Item, itemName } from "@/lib/rules/equipment";
import { damageTypeName, propertiesText } from "@/lib/rules/format";
import type { Tables } from "@/lib/types/database.types";
import { Chip, ListLabel, Stat } from "./ui";

/** Damage, properties and armour numbers as chips */
export const ItemStats: React.FC<{ item: Item | undefined }> = ({ item }) => {
  const t = useDict();
  if (!item) return null;
  const slots = t.blocks.armourSlots as Record<string, string>;
  const props = item.properties
    ? propertiesText(item.properties, t.lang)
        .split(/,\s*(?![^(]*\))/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];
  return (
    <span className="flex flex-wrap gap-1">
      {item.damage && (
        <Chip tone="accent">
          {propertiesText(item.damage, t.lang)}
          {item.damage_type && ` ${damageTypeName(item.damage_type, t.lang)}`}
        </Chip>
      )}
      {props.map((p) => (
        <Chip key={p}>{p}</Chip>
      ))}
      {item.slots && item.slots.length > 0 && (
        <>
          <Chip>{item.slots.map((s) => slots[s] ?? s).join(" + ")}</Chip>
          <Chip tone="accent">{t.cc.protectionBurden(item.protection ?? 0, item.burden ?? 0)}</Chip>
        </>
      )}
    </span>
  );
};

/** One item: its picture, quantity and name, its stats, and anything on the right */
export const ItemRow: React.FC<{
  item: Item | undefined;
  name?: string;
  quantity?: number;
  note?: string | null;
  broken?: boolean;
  /** Under the name, e.g. a bundle's contents */
  children?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}> = ({ item, name, quantity = 1, note, broken = false, children, right, className }) => {
  const t = useDict();
  return (
    <li className={twMerge("flex list-none items-start gap-3 py-2", broken && "opacity-60", className)}>
      <ItemIcon item={item} className={twMerge("mt-0.5 h-8 w-8 border-line bg-zinc-900", broken && "grayscale")} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-zinc-100">
          <span className={twMerge("font-medium", broken && "line-through")}>
            {quantity !== 1 && <span className="tabular-nums text-zinc-400">{quantity}× </span>}
            {name ?? item?.name ?? t.sheet.unknownItem}
          </span>
          {note && <span className="text-xs text-zinc-400">{note}</span>}
          {broken && <Chip tone="warn">{t.sheet.broken.replace(/[()]/g, "").trim()}</Chip>}
        </p>
        <ItemStats item={item} />
        {children}
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </li>
  );
};

/** What's inside a bundle, as small names; broken pieces struck through */
export const BundlePieces: React.FC<{ pieces: { name: string; quantity: number; broken?: boolean; note?: string | null }[] }> = ({ pieces }) => {
  const t = useDict().cc;
  if (pieces.length === 0) return null;
  return (
    <p className="text-xs text-zinc-400">
      <span className="text-zinc-500">{t.contains}: </span>
      {pieces.map((p, i) => (
        <span key={i}>
          {i > 0 && ", "}
          <span className={p.broken ? "line-through" : undefined}>
            {p.quantity !== 1 && `${p.quantity}× `}
            {p.name}
          </span>
          {p.note && <span className="italic"> ({p.note})</span>}
        </span>
      ))}
    </p>
  );
};

/** A bundle's contents from the catalogue (before the character owns it) */
export const catalogueBundle = (items: Item[], item: Item | undefined) =>
  bundleContents(item).map((p) => ({ name: itemName(items, p.item), quantity: p.quantity }));

export type Kind = "weapons" | "armour" | "gear" | "mounts";
export const kindOf = (item: Item | undefined): Kind =>
  !item
    ? "gear"
    : item.category === "mount"
      ? "mounts"
      : item.kind === "weapon" || item.kind === "shield"
        ? "weapons"
        : item.kind === "armour"
          ? "armour"
          : "gear";
export const KINDS: Kind[] = ["weapons", "armour", "gear", "mounts"];

/** Armour rating, protection and burden, and encumbrance as tiles */
export const ArmourStats: React.FC<{ totals: ArmourTotals; rating?: number }> = ({ totals, rating = totals.rating }) => {
  const t = useDict();
  const tiers = t.sheet.armour.tiers as Record<string, string>;
  return (
    <div className="flex flex-wrap gap-2">
      <Stat label={t.cc.rating} value={rating} hint={`${tiers[totals.protectionTier]}, ${t.cc.protectionBurden(totals.protection, totals.burden)}`} />
      <Stat label={t.cc.encumbrance} value={t.cc.encumbranceValue(totals.encumbrance)} hint={tiers[totals.burdenTier]} />
    </div>
  );
};

/** What the character owns, grouped by kind; what's left behind comes last, faded */
export const Inventory: React.FC<{
  items: Item[];
  inventory: Tables<"character_items">[];
}> = ({ items, inventory }) => {
  const t = useDict();
  const l = useL();
  const byId = (id: string | null) => items.find((i) => i.id === id);
  const nameOf = (row: Tables<"character_items">) =>
    row.name ?? (row.item_id ? itemName(items, row.item_id) : t.sheet.unknownItem);

  if (inventory.length === 0) return <p className="text-sm text-zinc-400">{t.sheet.nothingYet}</p>;

  const list = (rows: Tables<"character_items">[]) => (
    <ul className="divide-y divide-line">
      {groupByBundle(rows).map((group) =>
        group.bundle ? (
          <ItemRow key={`b-${group.rows[0].id}`} item={byId(group.bundle)}>
            <BundlePieces
              pieces={group.rows.map((r) => ({ name: nameOf(r), quantity: r.quantity, broken: r.broken, note: r.note && l(r.note) }))}
            />
          </ItemRow>
        ) : (
          group.rows.map((row) => (
            <ItemRow
              key={row.id}
              item={byId(row.item_id)}
              name={nameOf(row)}
              quantity={row.quantity}
              note={row.note && l(row.note)}
              broken={row.broken}
            />
          ))
        ),
      )}
    </ul>
  );

  const carried = inventory.filter((r) => r.carried);
  const behind = inventory.filter((r) => !r.carried);
  // A bundle's pieces count as the bundle's kind
  const kindOfRow = (r: Tables<"character_items">) => kindOf(byId(r.bundle_id ?? r.item_id));
  const label: Record<Kind, string> = {
    weapons: t.cc.weapons,
    armour: t.cc.armour,
    gear: t.cc.gearTools,
    mounts: t.cc.mounts,
  };

  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-2 xl:grid-cols-2">
      {KINDS.map((kind) => {
        const rows = carried.filter((r) => kindOfRow(r) === kind);
        if (rows.length === 0) return null;
        return (
          <div key={kind}>
            <ListLabel className="px-0">{label[kind]}</ListLabel>
            {list(rows)}
          </div>
        );
      })}
      {behind.length > 0 && (
        <div className="opacity-70">
          <ListLabel className="px-0">{t.sheet.leftBehind}</ListLabel>
          {list(behind)}
        </div>
      )}
    </div>
  );
};

/** Armour totals from carried, unbroken pieces */
export const wornTotals = (items: Item[], inventory: Tables<"character_items">[]) =>
  armourTotals(
    inventory
      .filter((r) => r.carried && !r.broken && r.quantity > 0)
      .map((r) => items.find((i) => i.id === r.item_id))
      .filter((i) => i !== undefined),
  );
