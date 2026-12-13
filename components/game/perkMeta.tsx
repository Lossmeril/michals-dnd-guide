"use client";

// A perk's head as in the book: the type line ("Kouzlo (Vyžaduje Zaříkávač: 3)"),
// the price lines ("vyčerpej 1× Duši", "bez aktivace"), and its DM tips and
// examples. Shared by the perk cards, the journal and the rulebook.

import { twMerge } from "tailwind-merge";
import { useDict } from "@/lib/i18n/client";
import { costColour, costLine, costsOf, NO_ACTIVATION, type Cost } from "@/lib/rules/format";
import type { Enums, Tables } from "@/lib/types/database.types";
import { RESOURCE_STYLES } from "./resources";

type Perk = Tables<"perks">;

/** "Core spell", "Passive perk", … */
export const usePerkType = () => {
  const t = useDict().perk.types;
  return (perk: Perk, core = false) => {
    if (perk.kind === "aspect") return t.aspect;
    if (perk.kind === "racial") return t.racial;
    if (perk.kind === "spell") return core ? t.coreSpell : t.spell;
    if (core) return t.corePerk;
    return costsOf(perk).length ? t.perk : t.passivePerk;
  };
};

/** The type, and in brackets what it requires, or else whose it is */
export const PerkType: React.FC<{
  perk: Perk;
  core?: boolean;
  /** Its requirements, worded ("Zaříkávač: 3") */
  requires?: string | null;
  /** The class or race it belongs to, when it requires nothing */
  owner?: string | null;
  className?: string;
}> = ({ perk, core, requires, owner, className }) => {
  const dict = useDict();
  const type = usePerkType()(perk, core);
  const inBrackets = requires ? `${dict.perk.requiresShort} ${requires}` : owner;
  return (
    <p className={twMerge("text-xs text-dnd-ink/70", className)}>
      {type}
      {inBrackets && ` (${inBrackets})`}
    </p>
  );
};

/** One price, in its resource's colour */
export const PriceLine: React.FC<{ cost: Cost; className?: string }> = ({ cost, className }) => {
  const lang = useDict().lang;
  const style = RESOURCE_STYLES[costColour(cost.resource)];
  return (
    <p className={twMerge("flex items-center gap-1.5 text-xs font-semibold", style.text, className)}>
      <span aria-hidden className="shrink-0">{style.icon}</span>
      {costLine(cost, lang)}
    </p>
  );
};

/** Every price paid to activate it, or "no activation" */
export const PerkPrices: React.FC<{ perk: Perk; className?: string }> = ({ perk, className }) => {
  const dict = useDict();
  if (perk.kind === "aspect") return <p className={twMerge("text-xs italic text-dnd-ink/60", className)}>{dict.perk.granted}</p>;
  const costs = costsOf(perk);
  if (costs.length === 0)
    return <p className={twMerge("text-xs italic text-dnd-ink/60", className)}>{NO_ACTIVATION[dict.lang]}</p>;
  return (
    <div className={twMerge("flex flex-col gap-0.5", className)}>
      {costs.map((c, i) => (
        <PriceLine key={i} cost={c} />
      ))}
    </div>
  );
};

/** ::cost{amount=3 resource=charisma unit="…"} inside a description */
export const InlineCost: React.FC<{ amount?: string; resource?: string; unit?: string }> = ({ amount, resource, unit }) => {
  if (!resource) return null;
  const n = amount === undefined || amount === "" ? null : Number(amount);
  return (
    <PriceLine
      className="mt-2"
      cost={{ amount: Number.isFinite(n) ? n : null, resource: resource as Enums<"cost_resource">, unit }}
    />
  );
};

// ----- DM tips and examples ---------------------------------------------------

export type PerkNote = {
  kind: "example" | "tip";
  title?: string;
  text: string;
  /** A small portrait in the top-left corner: who it happened to */
  portrait?: string;
  /** A large picture in the footer */
  image?: string;
};

export const notesOf = (perk: Pick<Perk, "notes">): PerkNote[] =>
  Array.isArray(perk.notes) ? (perk.notes as unknown as PerkNote[]).filter((n) => n && n.text?.trim()) : [];

/**
 * A story example or a DM tip, laid out as in the book: a small portrait in
 * the top-left corner, the text beside it, a large picture in the footer.
 * Works on parchment and in the app.
 */
export const NoteCard: React.FC<{
  kind: PerkNote["kind"];
  title?: string;
  portrait?: string;
  image?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ kind, title, portrait, image, children, className }) => {
  const t = useDict().perk;
  return (
    <aside
      className={twMerge(
        "clear-both overflow-hidden rounded-lg border",
        kind === "tip" ? "border-dnd-gold bg-dnd-accent-yellow/60" : "border-dnd-gold bg-dnd-accent-green/40",
        className,
      )}
    >
      <div className="flex gap-3 p-3">
        {portrait && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={portrait}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-14 w-14 shrink-0 rounded-md border border-dnd-gold object-cover object-top"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold italic text-dnd-ink/70">{kind === "tip" ? t.tip : t.example}</p>
          {title && <p className="libre font-bold leading-tight text-dnd-red-dark">{title}</p>}
          <div className="mt-1 flex flex-col gap-1.5">{children}</div>
        </div>
      </div>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" loading="lazy" decoding="async" className="block max-h-72 w-full object-cover" />
      )}
    </aside>
  );
};
