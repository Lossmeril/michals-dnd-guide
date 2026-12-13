"use client";

// The character editor: a rail of steps on the left, each with a line saying
// what's chosen and how much is left to fix, and the step itself on the right.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FaCheck } from "react-icons/fa6";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import { Tip } from "@/components/character/ui";
import Breadcrumbs from "@/components/ui/breadcrumbs";
import Button, { buttonClass } from "@/components/ui/button";
import { SkeletonCard } from "@/components/ui/card";
import IssueList from "@/components/ui/issueList";
import { Group } from "@/components/ui/panel";
import { useDict } from "@/lib/i18n/client";
import { prepareImage } from "@/lib/hooks/useImageUpload";
import { fetchCharacterBuild } from "@/lib/endpoints/character_build";
import { fetchRulebook } from "@/lib/endpoints/rulebook";
import {
  type Build,
  type BuildStep,
  characterLevel,
  emptyBuild,
  freePointsLeft,
  type Rulebook,
  STARTS,
  validateBuild,
} from "@/lib/rules/character";
import { jumpstartText } from "@/lib/rules/fortune";
import { saveCharacter, uploadCharacterPortrait } from "./actions";
import { BackgroundStep, BasicsStep, ClassesStep, GearStep, RaceStep, StoryStep, TraitsStep } from "./steps";

/** The editor's steps, in order, and the build problems each one owns */
const STEPS = [
  { id: "start", owns: ["start", "resources"] },
  { id: "race", owns: ["race"] },
  { id: "classes", owns: ["classes", "perks"] },
  { id: "background", owns: ["background"] },
  { id: "gear", owns: ["gear"] },
  { id: "traits", owns: ["traits"] },
  { id: "story", owns: [] },
] as const satisfies readonly { id: string; owns: readonly BuildStep[] }[];
type StepId = (typeof STEPS)[number]["id"];

interface CharacterEditorProps {
  /** Omit to create a new character */
  characterId?: number;
}

const CharacterEditor: React.FC<CharacterEditorProps> = ({ characterId }) => {
  const router = useRouter();
  const t = useDict();
  const e = t.editor;
  const [rb, setRb] = useState<Rulebook | null>(null);
  const [build, setBuild] = useState<Build>(emptyBuild);
  const [name, setName] = useState("");
  // The name as stored, for the breadcrumb; `name` changes while typing
  const [savedName, setSavedName] = useState("");
  const [backstory, setBackstory] = useState("");
  const [personality, setPersonality] = useState("");
  const [clothes, setClothes] = useState("");
  const [level, setLevel] = useState<number>(STARTS[1].level);
  // A new character's levels are all starting levels
  const [startLevel, setStartLevel] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<StepId>("start");
  // Uploaded after saving, since a new character has no id before that
  const [portrait, setPortrait] = useState<File | null>(null);
  const [portraitUrl, setPortraitUrl] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [rulebook, existing] = await Promise.all([
          fetchRulebook(),
          characterId ? fetchCharacterBuild(characterId) : null,
        ]);
        if (existing) {
          setBuild(existing.build);
          setName(existing.character.name);
          setSavedName(existing.character.name);
          setBackstory(existing.character.backstory ?? "");
          setPersonality(existing.character.personality ?? "");
          setClothes(existing.character.clothes ?? "");
          setLevel(existing.character.level);
          setStartLevel(existing.character.start_level);
          setPortraitUrl(existing.character.image_url);
        }
        setRb(rulebook);
      } catch (error) {
        console.error("Error loading the editor:", error);
        toast.error(e.loadFailed);
      }
    };
    load();
    // Messages follow the language; loading doesn't depend on it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [characterId]);

  if (!rb) return <SkeletonCard />;

  const start = startLevel ?? level;
  const remaining = level - characterLevel(build);
  const freePoints = freePointsLeft(build, level, start);
  const { errors, warnings, issues, softIssues } = validateBuild(rb, build, level, start, t.lang);
  const problems = [...errors, ...(name.trim() ? [] : [e.nameIt])];
  // Only a name is needed to save; the rest can be finished later
  const canSave = !saving && !!name.trim();
  const saveLabel = saving ? e.saving : problems.length ? e.saveUnfinished : e.save;
  const index = STEPS.findIndex((s) => s.id === step);
  const owned = (id: StepId, list: typeof issues) => {
    const owns: readonly BuildStep[] = STEPS.find((s) => s.id === id)!.owns;
    return [
      ...(id === "start" && list === issues && !name.trim() ? [e.nameIt] : []),
      ...list.filter((i) => owns.includes(i.step)).map((i) => i.message),
    ];
  };
  const goTo = (id: StepId) => {
    setStep(id);
    window.scrollTo({ top: 0 });
  };
  const props = { rb, build, edit: { setBuild, remaining, freePoints } };

  const title = (id: StepId) =>
    id === "classes" ? t.cc.classesAndPerks : id === "start" ? t.cc.basics : e.steps[id].title;
  const intro = (id: StepId) =>
    id === "classes" ? `${e.steps.classes.intro}\n\n${e.steps.perks.intro}` : e.steps[id].intro;
  const summary = (id: StepId): string | null => {
    const race = rb.races.find((r) => r.id === build.raceId);
    switch (id) {
      case "start":
        return `${t.sheet.level(level)} · ${build.body}/${build.soul}/${build.charisma}`;
      case "race": {
        const perk = build.perks.find((p) => p.classId === null);
        return race ? [race.name, perk && rb.perks.find((x) => x.id === perk.perkId)?.name].filter(Boolean).join(" · ") : null;
      }
      case "classes": {
        const taken = rb.classes.filter((c) => build.classes[c.id]);
        return taken.length ? taken.map((c) => `${c.name} ${build.classes[c.id]}`).join(", ") : null;
      }
      case "background":
        return rb.backgrounds.find((b) => b.id === build.backgroundId)?.name ?? null;
      case "gear": {
        const names = build.arms.map((id) => rb.items.find((i) => i.id === id)?.name).filter(Boolean);
        return names.length ? names.join(", ") : null;
      }
      case "traits": {
        const names = rb.traits.filter((x) => build.traitIds.includes(x.id)).map((x) => x.name);
        return names.length ? names.join(", ") : null;
      }
      case "story":
        return personality.trim() || backstory.trim() ? (personality.trim() || backstory.trim()).split("\n")[0] : null;
    }
  };

  const changePortrait = async (original: File) => {
    const file = await prepareImage(original, { maxDimension: 1024 });
    if (!file) return;
    setPortrait(file);
    setPortraitUrl(URL.createObjectURL(file));
  };

  const save = async () => {
    setSaving(true);
    const { data, error } = await saveCharacter({
      characterId,
      name,
      backstory,
      personality,
      clothes,
      startLevel: start,
      build,
    });
    if (error !== null) {
      setSaving(false);
      return toast.error(error);
    }
    if (portrait) {
      const fd = new FormData();
      fd.append("file", portrait);
      const upload = await uploadCharacterPortrait(data, fd);
      if (upload.error !== null) toast.error(e.portraitError(upload.error));
    }
    setSaving(false);
    toast.success(problems.length ? e.savedUnfinished(problems.length) : e.saved);
    router.push(`/characters/${data}`);
  };

  const stepIssues = owned(step, issues);
  const stepWarnings = owned(step, softIssues);

  return (
    <>
      <Breadcrumbs
        items={[
          { label: e.characters, href: "/characters" },
          ...(characterId
            ? [{ label: savedName || e.unnamed, href: `/characters/${characterId}` }, { label: e.edit }]
            : [{ label: e.newCharacter }]),
        ]}
      />
      <Group className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        {/* The rail: who, how many points, the steps, saving */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
          <div className="flex items-center gap-3 px-1">
            <span className="relative h-12 w-10 shrink-0 overflow-hidden rounded-md bg-skeleton">
              {portraitUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={portraitUrl} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
              )}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold text-zinc-100">{name.trim() || e.unnamed}</span>
              <span className={twMerge("text-xs", remaining !== 0 ? "text-dnd-red" : "text-zinc-400")}>
                {t.sheet.level(level)} · {t.cc.pointsLeft(remaining)}
              </span>
            </span>
          </div>

          <nav aria-label={e.newCharacter}>
            <ol className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {STEPS.map((s, i) => {
                const flagged = owned(s.id, issues).length;
                const current = s.id === step;
                const line = summary(s.id);
                return (
                  <li key={s.id} className="shrink-0 list-none">
                    <button
                      type="button"
                      onClick={() => goTo(s.id)}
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
                        {flagged ? flagged : line ? <FaCheck aria-hidden className="text-[9px]" /> : i + 1}
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="text-sm font-medium whitespace-nowrap">{title(s.id)}</span>
                        <span className="hidden max-w-48 truncate text-xs text-zinc-500 lg:block">{line ?? t.cc.notChosen}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="hidden flex-col gap-2 border-t border-line pt-4 lg:flex">
            <Button onClick={save} disabled={!canSave} variant={problems.length ? "dark" : "primary"}>
              {saveLabel}
            </Button>
            {problems.length > 0 && <p className="text-center text-xs text-zinc-400">{e.toFix(problems.length)}</p>}
            {characterId && (
              <Link href={`/characters/${characterId}`} className={buttonClass("dark-ghost")}>
                {e.cancel}
              </Link>
            )}
          </div>
        </aside>

        {/* The step */}
        <section className="flex min-w-0 flex-col gap-6 rounded-2xl border border-line bg-surface p-4 sm:p-6">
          <header className="flex flex-col gap-1.5 border-b border-line pb-4">
            <p className="text-xs text-zinc-500">{e.stepOf(index + 1, STEPS.length)}</p>
            <h2 className="text-xl font-semibold tracking-tight text-zinc-100">{title(step)}</h2>
            <Tip>{intro(step)}</Tip>
          </header>

          {step === "start" && (
            <BasicsStep
              {...props}
              isNew={!characterId}
              level={level}
              onLevelChange={setLevel}
              name={name}
              onNameChange={setName}
              portraitUrl={portraitUrl}
              onPortraitChange={changePortrait}
            />
          )}
          {step === "race" && <RaceStep {...props} />}
          {step === "classes" && <ClassesStep {...props} />}
          {step === "background" && <BackgroundStep {...props} startLevel={start} />}
          {step === "gear" && <GearStep {...props} clothes={clothes} onClothesChange={setClothes} />}
          {step === "traits" && (
            <TraitsStep {...props} onTraitCreated={(trait) => setRb({ ...rb, traits: [...rb.traits, trait] })} />
          )}
          {step === "story" && (
            <StoryStep
              rb={rb}
              build={build}
              personality={personality}
              backstory={backstory}
              onPersonalityChange={setPersonality}
              onBackstoryChange={setBackstory}
              onJumpstart={(table, line) => {
                // Archetypes are who they were; the rest is how they are
                const text = jumpstartText(line);
                const add = (old: string) => (old.trim() ? `${old.trimEnd()}\n${text}` : text);
                if (table === "archetypes") setBackstory(add);
                else setPersonality(add);
                toast.success(t.fortune.jumpstart.added);
              }}
            />
          )}

          {step === "story" ? (
            <div className="rounded-xl border border-line bg-zinc-950/40 p-4">
              <h3 className="mb-2 text-sm font-semibold text-zinc-100">{e.beforeSaving}</h3>
              {problems.length === 0 ? (
                <p className="text-sm text-zinc-300">{e.allSet}</p>
              ) : (
                <p className="mb-2 text-xs text-zinc-400">{e.unfinishedHint}</p>
              )}
              <IssueList errors={problems} warnings={warnings} />
            </div>
          ) : (
            (stepIssues.length > 0 || stepWarnings.length > 0) && (
              <div className="rounded-xl border border-dnd-red/30 bg-dnd-red/5 p-4">
                <h3 className="mb-2 text-sm font-semibold text-zinc-100">{e.stepIssues}</h3>
                <IssueList errors={stepIssues} warnings={stepWarnings} />
              </div>
            )
          )}

          <footer className="flex items-center justify-between gap-4 border-t border-line pt-4">
            {index > 0 ? (
              <Button variant="dark" onClick={() => goTo(STEPS[index - 1].id)}>
                {e.back}
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              {/* On narrow screens the rail has no save button */}
              <Button className="lg:hidden" variant="dark" onClick={save} disabled={!canSave}>
                {saveLabel}
              </Button>
              {index < STEPS.length - 1 ? (
                <Button onClick={() => goTo(STEPS[index + 1].id)}>{e.next}</Button>
              ) : (
                <Button className="hidden lg:inline-flex" onClick={save} disabled={!canSave} variant={problems.length ? "dark" : "primary"}>
                  {saveLabel}
                </Button>
              )}
            </div>
          </footer>
        </section>
      </Group>
    </>
  );
};

export default CharacterEditor;
