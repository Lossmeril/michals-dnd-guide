"use client";

// The perk editor's lists: prices paid together with the main one, and the
// DM tips and examples shown under the text.

import Button from "@/components/ui/button";
import { enumOptions, NumberField, SelectField, TextField } from "@/components/ui/formControls";
import type { PerkNote } from "@/components/game/perkMeta";
import type { Cost } from "@/lib/rules/format";
import { Constants, type Json } from "@/lib/types/database.types";
import { ImageField } from "../../_components";

const list = <T,>(json: Json): T[] => (Array.isArray(json) ? (json as unknown as T[]) : []);

/** More prices, each its own line under the main one (Familiar: Material and a Soul Scar) */
export const ExtraCostsEditor: React.FC<{ value: Json; onChange: (v: Json) => void }> = ({ value, onChange }) => {
  const costs = list<Cost>(value);
  const save = (next: Cost[]) => onChange(next as unknown as Json);
  const change = (i: number, patch: Partial<Cost>) => save(costs.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  return (
    <div className="flex flex-col gap-3">
      {costs.map((c, i) => (
        <div key={i} className="grid grid-cols-1 items-end gap-4 md:grid-cols-[1fr_8rem_1fr_auto]">
          <SelectField
            label="Also paid with"
            id={`extra-cost-resource-${i}`}
            value={c.resource}
            onChange={(r) => r && change(i, { resource: r as Cost["resource"] })}
            options={enumOptions(Constants.public.Enums.cost_resource)}
          />
          <NumberField
            label="Amount"
            id={`extra-cost-amount-${i}`}
            min={0}
            value={c.amount}
            onChange={(amount) => change(i, { amount })}
          />
          <TextField
            label="Per"
            localized
            id={`extra-cost-unit-${i}`}
            value={c.unit ?? null}
            onChange={(unit) => change(i, { unit: unit || null })}
          />
          <Button variant="dark-ghost" size="sm" onClick={() => save(costs.filter((_, j) => j !== i))}>
            Remove
          </Button>
        </div>
      ))}
      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        onClick={() => save([...costs, { amount: 1, resource: "soul", unit: null }])}
      >
        Add a price
      </Button>
      <p className="text-xs text-zinc-500">
        A price in the middle of the text (a stronger version, like Levitate&apos;s throw) goes in the description instead:{" "}
        <code>::cost{"{"}amount=1 resource=soul{"}"}</code>
      </p>
    </div>
  );
};

/** Story examples and DM tips, as in the book */
export const NotesEditor: React.FC<{ value: Json; onChange: (v: Json) => void }> = ({ value, onChange }) => {
  const notes = list<PerkNote>(value);
  const save = (next: PerkNote[]) => onChange(next as unknown as Json);
  const change = (i: number, patch: Partial<PerkNote>) => save(notes.map((n, j) => (j === i ? { ...n, ...patch } : n)));
  const move = (i: number, by: number) => {
    const next = [...notes];
    const [n] = next.splice(i, 1);
    next.splice(i + by, 0, n);
    save(next);
  };
  return (
    <div className="flex flex-col gap-6">
      {notes.map((n, i) => (
        <div key={i} className="flex flex-col gap-4 rounded-xl border border-line p-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[10rem_1fr]">
            <SelectField
              label="Kind"
              id={`note-kind-${i}`}
              value={n.kind}
              onChange={(k) => k && change(i, { kind: k as PerkNote["kind"] })}
              options={[
                { value: "example", label: "Example" },
                { value: "tip", label: "DM tip" },
              ]}
            />
            <TextField
              label="Title"
              localized
              id={`note-title-${i}`}
              value={n.title ?? null}
              onChange={(title) => change(i, { title: title || undefined })}
            />
          </div>
          <TextField
            label="Text"
            localized
            multiline
            id={`note-text-${i}`}
            value={n.text}
            onChange={(text) => change(i, { text })}
            hint="Markdown, with the same shortcodes as a perk's description."
          />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-medium">Portrait (top-left)</p>
              <ImageField
                id={`note-portrait-${i}`}
                target="perks"
                square
                value={n.portrait ?? null}
                onChange={(portrait) => change(i, { portrait: portrait ?? undefined })}
              />
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Picture (footer)</p>
              <ImageField
                id={`note-image-${i}`}
                target="perks"
                value={n.image ?? null}
                onChange={(image) => change(i, { image: image ?? undefined })}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="dark-ghost" size="sm" disabled={i === 0} onClick={() => move(i, -1)}>
              Up
            </Button>
            <Button variant="dark-ghost" size="sm" disabled={i === notes.length - 1} onClick={() => move(i, 1)}>
              Down
            </Button>
            <Button variant="dark-ghost" size="sm" className="ml-auto" onClick={() => save(notes.filter((_, j) => j !== i))}>
              Remove
            </Button>
          </div>
        </div>
      ))}
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" onClick={() => save([...notes, { kind: "example", text: "" }])}>
          Add an example
        </Button>
        <Button variant="secondary" size="sm" onClick={() => save([...notes, { kind: "tip", text: "" }])}>
          Add a DM tip
        </Button>
      </div>
    </div>
  );
};
