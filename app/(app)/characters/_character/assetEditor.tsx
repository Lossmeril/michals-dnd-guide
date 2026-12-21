"use client";

// The DM's editor for a companion, unit, network, organization, ritual item or
// anything else on a character, laid out like the character editor: a rail
// of steps on the left, the step in the middle, and the journal page (or the
// stat block) it makes, live, beside it. What's saved is the stat block's
// lines; the form only reads and writes them.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FaArrowUp, FaCheck, FaPlus, FaTrash } from "react-icons/fa6";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import { Block, Tip } from "@/components/character/ui";
import { AssetStatBlock } from "@/components/game/assets";
import { RESOURCE_STYLES } from "@/components/game/resources";
import AssetEntry from "@/components/play/assetEntry";
import Breadcrumbs from "@/components/ui/breadcrumbs";
import Button, { buttonClass } from "@/components/ui/button";
import { SkeletonCard } from "@/components/ui/card";
import { Group } from "@/components/ui/panel";
import Segmented from "@/components/ui/segmented";
import { addAsset, fetchRetinue, updateAsset, uploadAssetImage } from "@/lib/endpoints/character_assets";
import { useImageUpload } from "@/lib/hooks/useImageUpload";
import { useLoad } from "@/lib/hooks/useLoad";
import { useDict } from "@/lib/i18n/client";
import {
  ASSET_FIELDS,
  type AssetForm,
  type AssetStep,
  bodyFromForm,
  type FieldDef,
  formFromBody,
  missingFields,
  SECTION_SUGGESTIONS,
  stepsOf,
} from "@/lib/rules/assetForm";
import { ASSET_KINDS, ASSET_TEMPLATES, assetKind } from "@/lib/rules/assets";
import { resourceName } from "@/lib/rules/format";
import { NETWORK_TRACK_POINTS, numberOf, type StatBlockKind } from "@/lib/rules/statBlocks";

const POOLS = new Set(["body", "soul", "charisma"]);

const AssetEditor: React.FC<{ characterId: number; assetId: number | null }> = ({ characterId, assetId }) => {
  const dict = useDict();
  const { data, loading } = useLoad(() => fetchRetinue(characterId), [characterId]);
  if (loading || !data) return <SkeletonCard />;
  const asset = assetId === null ? null : data.assets.find((a) => a.id === assetId);
  const f = dict.sheet.assets.form;
  if (data.name === null || asset === undefined) return <p className="text-sm text-zinc-400">{f.notFound}</p>;
  if (!data.canManage) return <p className="text-sm text-zinc-400">{f.onlyDm}</p>;
  return (
    <Editor
      key={asset?.id ?? "new"}
      characterId={characterId}
      characterName={data.name}
      asset={asset}
    />
  );
};

const Editor: React.FC<{
  characterId: number;
  characterName: string;
  asset: Awaited<ReturnType<typeof fetchRetinue>>["assets"][number] | null;
}> = ({ characterId, characterName, asset }) => {
  const router = useRouter();
  const dict = useDict();
  const a = dict.sheet.assets;
  const f = a.form;
  const sb = dict.statBlock;
  const [kind, setKind] = useState<StatBlockKind>(asset ? assetKind(asset) : "companion");
  const [form, setForm] = useState<AssetForm>(() =>
    formFromBody(asset ? assetKind(asset) : "companion", asset?.body ?? ASSET_TEMPLATES.companion),
  );
  const [nicknamable, setNicknamable] = useState(asset?.nicknamable ?? false);
  const [step, setStep] = useState<AssetStep>(asset ? "who" : "kind");
  const [preview, setPreview] = useState<"journal" | "block">("journal");
  const [saving, setSaving] = useState(false);
  const picture = useImageUpload((fd) => uploadAssetImage(characterId, fd), { maxDimension: 900 });

  const body = bodyFromForm(kind, form);
  const steps = stepsOf(kind);
  const index = Math.max(0, steps.indexOf(step));
  const name = form.values.name?.trim() ?? "";
  const missing = missingFields(kind, form);
  const ready = !!name && missing.length === 0;
  const back = `/characters/${characterId}#retinue`;

  const setValue = (key: string, value: string) => setForm((x) => ({ ...x, values: { ...x.values, [key]: value } }));
  // A new kind keeps what fits it; the rest moves to the other lines. A form still on a template takes the new template.
  const pickKind = (next: StatBlockKind) => {
    if (next === kind) return;
    const untouched = !asset && body === bodyFromForm(kind, formFromBody(kind, ASSET_TEMPLATES[kind]));
    setForm(formFromBody(next, untouched ? ASSET_TEMPLATES[next] : body));
    setKind(next);
  };
  const addPicture = async (key: "image" | "emblem", file: File) => {
    const url = await picture.upload(file);
    if (url) setValue(key, url);
  };
  const goTo = (s: AssetStep) => {
    setStep(s);
    window.scrollTo({ top: 0 });
  };

  const save = async () => {
    if (!name) {
      goTo("who");
      return toast.error(a.nameRequired);
    }
    if (missing.length) {
      goTo("who");
      return toast.error(f.linkRequired);
    }
    setSaving(true);
    const { error } = asset ? await updateAsset(asset.id, { kind, body, nicknamable }) : await addAsset(characterId, kind, body, nicknamable);
    setSaving(false);
    if (error) return toast.error(error);
    toast.success(a.saved);
    router.push(back);
  };

  const labelOf = (key: string) => {
    const rank = key.match(/^rank (\d)$/);
    if (rank) return f.labels.rank(Number(rank[1]));
    if (POOLS.has(key)) return resourceName(key as "body", dict.lang);
    if (key in f.labels) return f.labels[key as "name" | "subtitle" | "role"];
    return (sb.labels as Record<string, string>)[key] ?? key;
  };
  const optionLabel = (key: string, value: string) =>
    key === "role"
      ? sb.roles[value as keyof typeof sb.roles]
      : key === "size"
        ? sb.sizes[value as keyof typeof sb.sizes].label
        : key === "reach"
          ? `${value} · ${sb.reach[Number(value)] ?? ""}`
          : value;

  const summary = (s: AssetStep): string | null => {
    const v = form.values;
    switch (s) {
      case "kind":
        return a.kinds[kind];
      case "who":
        return name || null;
      case "numbers": {
        if (kind === "organization") return v.reach ? `${sb.labels.reach} ${v.reach}` : null;
        const tracks = ["body", "soul", "charisma"].map((k) => v[k]).filter(Boolean);
        return tracks.length ? tracks.join(" / ") : null;
      }
      case "details":
        return (ASSET_FIELDS[kind].details ?? []).map((d) => v[d.key]).find(Boolean) ?? null;
      case "abilities":
        return form.sections.map((x) => x.title).filter(Boolean).join(", ") || null;
    }
  };

  const field = (d: FieldDef) => {
    const id = `asset-${d.key.replace(" ", "-")}`;
    const value = form.values[d.key] ?? "";
    const pool = POOLS.has(d.key) ? (d.key as "body" | "soul" | "charisma") : null;
    return (
      <label key={d.key} htmlFor={id} className={twMerge("flex flex-col gap-1.5", !d.short && "sm:col-span-2")}>
        <span className={twMerge("flex items-center gap-1.5 text-sm font-semibold text-zinc-100", pool && RESOURCE_STYLES[pool].text)}>
          {pool && <span aria-hidden>{RESOURCE_STYLES[pool].icon}</span>}
          {labelOf(d.key)}
        </span>
        {d.required && <span className="-mt-1 text-xs text-zinc-400">{f.linkHint}</span>}
        {d.type === "select" ? (
          <select id={id} value={value} onChange={(e) => setValue(d.key, e.target.value)}>
            <option value="">{f.choose}</option>
            {d.options!.map((o) => (
              <option key={o} value={o}>
                {optionLabel(d.key, o)}
              </option>
            ))}
          </select>
        ) : d.type === "long" ? (
          <textarea id={id} rows={2} value={value} placeholder={f.placeholders[d.key]} onChange={(e) => setValue(d.key, e.target.value)} />
        ) : (
          <input
            id={id}
            required={d.required}
            aria-invalid={d.required && !value.trim() ? true : undefined}
            type={d.type === "number" ? "number" : "text"}
            min={d.type === "number" ? 0 : undefined}
            value={value}
            placeholder={f.placeholders[d.key]}
            onChange={(e) => setValue(d.key, e.target.value)}
          />
        )}
      </label>
    );
  };
  const fields = (list: FieldDef[] | undefined) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{(list ?? []).map(field)}</div>
  );

  const pictureSlot = (key: "image" | "emblem", title: string) => {
    const url = form.values[key];
    return (
      <div className="flex flex-col items-center gap-2">
        <span className="text-xs font-semibold text-zinc-400">{title}</span>
        <div
          className={twMerge(
            "relative overflow-hidden rounded-xl border border-line bg-skeleton",
            key === "image" ? "aspect-[3/4] w-32" : "h-24 w-24",
          )}
        >
          {url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className={twMerge("absolute inset-0 h-full w-full", key === "image" ? "object-cover object-top" : "object-contain p-1")} />
          )}
        </div>
        <div className="flex gap-1">
          <label className={twMerge(buttonClass("dark", "sm"), "cursor-pointer", picture.uploading && "cursor-wait opacity-60")}>
            {picture.uploading ? a.uploading : url ? a.edit : key === "image" ? a.picture : a.emblem}
            <input
              type="file"
              accept="image/*"
              hidden
              disabled={picture.uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) addPicture(key, file);
              }}
            />
          </label>
          {url && (
            <Button variant="dark-ghost" size="sm" onClick={() => setValue(key, "")}>
              {f.removePicture}
            </Button>
          )}
        </div>
      </div>
    );
  };

  const networkTotal = ["body", "soul", "charisma"].reduce((s, k) => s + (numberOf(form.values[k]) ?? 0), 0);

  return (
    <>
      <Breadcrumbs
        items={[
          { label: dict.editor.characters, href: "/characters" },
          { label: characterName, href: back },
          { label: asset ? name || a.kinds[kind] : f.newTitle },
        ]}
      />
      <Group className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] 2xl:grid-cols-[16rem_minmax(0,1fr)_26rem]">
        {/* The rail */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <div className="flex items-center gap-3 px-1">
            <span className="relative h-12 w-10 shrink-0 overflow-hidden rounded-md bg-skeleton">
              {form.values.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.values.image} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
              )}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold text-zinc-100">{name || dict.editor.unnamed}</span>
              <span className="text-xs text-zinc-400">
                {a.kinds[kind]} · {characterName}
              </span>
            </span>
          </div>
          <nav>
            <ol className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {steps.map((s, i) => {
                const line = summary(s);
                const current = s === step;
                const flagged = s === "who" && !ready;
                return (
                  <li key={s} className="shrink-0 list-none">
                    <button
                      type="button"
                      onClick={() => goTo(s)}
                      aria-current={current ? "step" : undefined}
                      className={twMerge(
                        "flex w-full items-start justify-start gap-2.5 rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-left font-normal text-zinc-300 hover:bg-zinc-800/70 hover:text-zinc-100",
                        current && "border-line bg-zinc-800 text-zinc-100 hover:bg-zinc-800",
                      )}
                    >
                      <span
                        className={twMerge(
                          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums",
                          flagged ? "bg-dnd-red text-white" : line ? "bg-zinc-700 text-zinc-100" : "border border-zinc-600 text-zinc-400",
                        )}
                      >
                        {flagged ? "!" : line ? <FaCheck aria-hidden className="text-[9px]" /> : i + 1}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="text-sm font-medium whitespace-nowrap">{f.steps[s].title}</span>
                        <span className="hidden max-w-48 truncate text-xs text-zinc-500 lg:block">{line ?? dict.cc.notChosen}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
          <div className="hidden flex-col gap-2 border-t border-line pt-4 lg:flex">
            <Button onClick={save} disabled={saving || !ready}>
              {saving ? dict.editor.saving : a.save}
            </Button>
            <Link href={back} className={buttonClass("dark-ghost")}>
              {f.cancel}
            </Link>
          </div>
        </aside>

        {/* The step */}
        <section className="flex min-w-0 flex-col gap-6 rounded-2xl border border-line bg-surface p-4 sm:p-6">
          <header className="flex flex-col gap-1.5 border-b border-line pb-4">
            <p className="text-xs text-zinc-500">{f.stepOf(index + 1, steps.length)}</p>
            <h2 className="text-xl font-semibold tracking-tight text-zinc-100">{f.steps[step].title}</h2>
            <Tip>{f.steps[step].intro}</Tip>
          </header>

          {step === "kind" && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ASSET_KINDS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => pickKind(k)}
                  aria-pressed={kind === k}
                  className={twMerge(
                    "flex flex-col items-start gap-1 rounded-xl border bg-zinc-950/40 p-3 text-left font-normal text-zinc-200 hover:border-zinc-500 hover:bg-zinc-800/60",
                    kind === k ? "border-dnd-red/70" : "border-line",
                  )}
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-zinc-100">
                    {kind === k && <FaCheck aria-hidden className="text-xs text-dnd-red" />}
                    {a.kinds[k]}
                  </span>
                  <span className="text-xs text-zinc-400">{f.kindHints[k]}</span>
                </button>
              ))}
            </div>
          )}

          {step === "who" && (
            <div className="flex flex-col gap-8">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-[auto_minmax(0,1fr)]">
                <div className="flex justify-center gap-4 sm:flex-col">
                  {kind !== "ritual-item" && pictureSlot("image", f.pictureTitle)}
                  {pictureSlot("emblem", f.emblemTitle)}
                </div>
                <div className="flex flex-col gap-6">
                  {fields(ASSET_FIELDS[kind].who)}
                  <label className="flex items-center gap-2 text-sm text-zinc-200">
                    <input type="checkbox" className="w-auto" checked={nicknamable} onChange={(e) => setNicknamable(e.target.checked)} />
                    {a.nicknamable}
                  </label>
                </div>
              </div>
            </div>
          )}

          {step === "numbers" && (
            <div className="flex flex-col gap-6">
              {fields(ASSET_FIELDS[kind].numbers?.filter((d) => !POOLS.has(d.key)))}
              {ASSET_FIELDS[kind].numbers?.some((d) => POOLS.has(d.key)) && (
                <Block
                  title={f.tracks}
                  meta={
                    kind === "network" && (
                      <span className={networkTotal !== NETWORK_TRACK_POINTS ? "text-dnd-red" : undefined}>
                        {f.trackTotal(networkTotal, NETWORK_TRACK_POINTS)}
                      </span>
                    )
                  }
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {ASSET_FIELDS[kind].numbers!.filter((d) => POOLS.has(d.key)).map((d) => field({ ...d, short: true }))}
                  </div>
                </Block>
              )}
            </div>
          )}

          {step === "details" && fields(ASSET_FIELDS[kind].details)}

          {step === "abilities" && (
            <div className="flex flex-col gap-6">
              {form.sections.length === 0 && <p className="text-sm text-zinc-500">{f.noSections}</p>}
              <datalist id="asset-section-titles">
                {SECTION_SUGGESTIONS[kind].map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              {form.sections.map((s, i) => {
                const change = (patch: Partial<typeof s>) =>
                  setForm((x) => ({ ...x, sections: x.sections.map((y, j) => (j === i ? { ...y, ...patch } : y)) }));
                return (
                  <div key={i} className="flex flex-col gap-2 rounded-xl border border-line bg-zinc-950/40 p-3">
                    <div className="flex items-center gap-2">
                      <input
                        value={s.title}
                        list="asset-section-titles"
                        placeholder={f.sectionTitle}
                        aria-label={f.sectionTitle}
                        onChange={(e) => change({ title: e.target.value })}
                        className="min-w-0 flex-1 font-semibold"
                      />
                      {i > 0 && (
                        <Button
                          variant="dark-ghost"
                          size="icon"
                          title={f.moveUp}
                          aria-label={f.moveUp}
                          onClick={() =>
                            setForm((x) => {
                              const next = [...x.sections];
                              [next[i - 1], next[i]] = [next[i], next[i - 1]];
                              return { ...x, sections: next };
                            })
                          }
                        >
                          <FaArrowUp aria-hidden />
                        </Button>
                      )}
                      <Button
                        variant="dark-ghost"
                        size="icon"
                        title={f.removeSection}
                        aria-label={f.removeSection}
                        onClick={() => setForm((x) => ({ ...x, sections: x.sections.filter((_, j) => j !== i) }))}
                      >
                        <FaTrash aria-hidden />
                      </Button>
                    </div>
                    <textarea
                      value={s.text}
                      rows={Math.max(3, s.text.split("\n").length + 1)}
                      placeholder={f.sectionText}
                      aria-label={f.sectionText}
                      onChange={(e) => change({ text: e.target.value })}
                    />
                  </div>
                );
              })}
              <div>
                <Button
                  variant="dark"
                  size="sm"
                  onClick={() =>
                    setForm((x) => ({
                      ...x,
                      sections: [...x.sections, { title: SECTION_SUGGESTIONS[kind].find((t) => !x.sections.some((y) => y.title === t)) ?? "", text: "" }],
                    }))
                  }
                >
                  <FaPlus aria-hidden /> {f.addSection}
                </Button>
              </div>
              <Block title={f.extra} tip={f.extraHint}>
                <textarea
                  value={form.extra}
                  rows={3}
                  spellCheck={false}
                  onChange={(e) => setForm((x) => ({ ...x, extra: e.target.value }))}
                  className="font-mono text-xs"
                />
              </Block>
            </div>
          )}

          <footer className="flex items-center justify-between gap-4 border-t border-line pt-4">
            {index > 0 ? (
              <Button variant="dark" onClick={() => goTo(steps[index - 1])}>
                {f.back}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button className="lg:hidden" variant="dark" onClick={save} disabled={saving || !ready}>
                {a.save}
              </Button>
              {index < steps.length - 1 ? (
                <Button onClick={() => goTo(steps[index + 1])}>{f.next}</Button>
              ) : (
                <Button className="hidden lg:inline-flex" onClick={save} disabled={saving || !ready}>
                  {a.save}
                </Button>
              )}
            </div>
          </footer>
        </section>

        {/* What it makes, live */}
        <section className="flex min-w-0 flex-col gap-3 lg:col-start-2 2xl:col-start-3 2xl:row-start-1 2xl:sticky 2xl:top-4 2xl:self-start">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-zinc-100">{f.preview}</h3>
            <Segmented
              tone="dark"
              value={preview}
              onChange={setPreview}
              options={[
                { value: "journal", label: f.previewJournal },
                { value: "block", label: f.previewBlock },
              ]}
            />
          </div>
          {preview === "journal" ? (
            <div className="paper parchment rounded-2xl p-6 text-sm text-dnd-ink 2xl:max-h-[calc(100vh-6rem)] 2xl:overflow-y-auto">
              <AssetEntry kind={kind} body={body} />
            </div>
          ) : (
            <div className="paper rounded-2xl p-2">
              <AssetStatBlock kind={kind} body={body} />
            </div>
          )}
        </section>
      </Group>
    </>
  );
};

export default AssetEditor;
