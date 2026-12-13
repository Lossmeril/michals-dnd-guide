"use client";

// Picking arms and armour within the character's arms fortune: weapons and a
// shield in hand, and armour pieces, one per slot.

import { FaXmark } from "react-icons/fa6";
import { ArmourStats, ItemRow } from "@/components/character/gear";
import { ListLabel } from "@/components/character/ui";
import { itemLabel } from "@/components/game/equipmentPicker";
import { Select } from "@/components/ui/formControls";
import IconButton from "@/components/ui/iconButton";
import IssueList from "@/components/ui/issueList";
import { useDict } from "@/lib/i18n/client";
import { armourTotals } from "@/lib/rules/armour";
import type { Item } from "@/lib/rules/equipment";
import { affordable, armsErrors, type Fortune } from "@/lib/rules/fortune";

const ArmsPicker: React.FC<{
  items: Item[];
  fortune: Fortune | undefined;
  picks: string[];
  onChange: (picks: string[]) => void;
}> = ({ items, fortune, picks, onChange }) => {
  const t = useDict();
  const a = t.fortune.arms;
  if (!fortune) return <p className="text-sm text-zinc-400">{a.pickFortune}</p>;

  const byId = (id: string) => items.find((i) => i.id === id);
  const taken = picks.map(byId).filter((i): i is Item => !!i);
  const totals = armourTotals(taken);
  const errors = armsErrors(items, picks, fortune, t.lang);

  const list = (label: string, kinds: Item["kind"][], footer?: React.ReactNode) => {
    const rows = picks
      .map((id, index) => ({ item: byId(id), index }))
      .filter((r): r is { item: Item; index: number } => !!r.item && kinds.includes(r.item.kind));
    const options = items
      .filter((i) => kinds.includes(i.kind) && affordable(i, fortune))
      .map((i) => ({ value: i.id, label: itemLabel(i, t.lang) }));
    return (
      <div className="flex flex-col gap-2">
        <ListLabel className="px-0">{label}</ListLabel>
        {rows.length > 0 && (
          <ul className="divide-y divide-line">
            {rows.map(({ item, index }) => (
              <ItemRow
                key={index}
                item={item}
                right={
                  <IconButton
                    label={t.ui.remove}
                    className="border-transparent text-zinc-400 hover:text-zinc-100"
                    onClick={() => onChange(picks.filter((_, j) => j !== index))}
                  >
                    <FaXmark />
                  </IconButton>
                }
              />
            ))}
          </ul>
        )}
        <Select
          aria-label={`${label}: ${a.add}`}
          value={null}
          none={a.add}
          onChange={(id) => id && onChange([...picks, id])}
          options={options}
          className="w-full"
        />
        {footer}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-zinc-400">
        <span className="font-medium text-zinc-300">{t.fortune.names[fortune]}:</span> {a.rules[fortune]} {a.ammo}
      </p>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {list(a.inHand, ["weapon", "shield"])}
        {list(
          a.armour,
          ["armour"],
          <>
            <p className="text-xs text-zinc-400">{a.armourOptional}</p>
            {totals.protection > 0 && <ArmourStats totals={totals} />}
          </>,
        )}
      </div>
      <IssueList errors={errors} />
    </div>
  );
};

export default ArmsPicker;
