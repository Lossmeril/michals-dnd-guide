"use client";

// The character editor's steps. Each is a few Blocks: a list to pick from
// with the picked entry's detail beside it, and the controls that change the
// build. Text is one size; advice is folded into Tips.

import { useState } from "react";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import { ItemRow } from "@/components/character/gear";
import { type BuildProps, ClassPerks, PerkList, PerkRow } from "@/components/character/perkRows";
import { Block, Chip, Disclosure, ListLabel, MasterDetail, PoolLine, Row, Tip } from "@/components/character/ui";
import ArmsPicker from "@/components/game/armsPicker";
import EquipmentPicker from "@/components/game/equipmentPicker";
import JumpstartTables from "@/components/game/jumpstartTables";
import MagicBadge from "@/components/game/magicBadge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import TraitText from "@/components/game/traitText";
import Button from "@/components/ui/button";
import FileButton from "@/components/ui/fileButton";
import NumberStepper from "@/components/ui/numberStepper";
import { useDict } from "@/lib/i18n/client";
import {
  backgroundEquipment,
  backgroundVariant,
  BASE_RESOURCES,
  chosenIn,
  findClass,
  freeLanguages,
  isClassUnlocked,
  languageSlots,
  MAX_CLASS_LEVEL,
  parentLevels,
  parentNames,
  racialPerks,
  relatedLanguageNames,
  STARTS,
  UNLOCK_LEVELS,
  withClassLevel,
  withRace,
  withRacialPerk,
} from "@/lib/rules/character";
import { defaultPicks } from "@/lib/rules/equipment";
import {
  type Fortune,
  FORTUNE_SECTIONS,
  type Fortunes,
  FORTUNES,
  FORTUNES_BY_START,
  fortunesLeft,
  type JumpstartLine,
  type JumpstartTable,
  MOUNTS,
  variantsOf,
} from "@/lib/rules/fortune";
import { formatCoins, resourceName } from "@/lib/rules/format";
import type { Tables } from "@/lib/types/database.types";
import { createCustomTrait } from "./actions";

const POOLS = ["body", "soul", "charisma"] as const;
type EditBuildProps = BuildProps & { edit: NonNullable<BuildProps["edit"]> };

// ----- Basics: starting level, name, portrait, pools -----

export const BasicsStep: React.FC<
  EditBuildProps & {
    isNew: boolean;
    level: number;
    onLevelChange: (level: number) => void;
    name: string;
    onNameChange: (name: string) => void;
    portraitUrl: string | null;
    onPortraitChange: (file: File) => void;
  }
> = ({ build, edit, isNew, level, onLevelChange, name, onNameChange, portraitUrl, onPortraitChange }) => {
  const t = useDict();
  const total = build.body + build.soul + build.charisma;
  const left = BASE_RESOURCES - total;
  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div className="flex flex-col items-center gap-2">
          <div className="relative aspect-[3/4] w-32 overflow-hidden rounded-xl border border-line bg-skeleton">
            {portraitUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={portraitUrl} alt="" className="absolute inset-0 h-full w-full object-cover object-top" />
            ) : (
              <span className="absolute inset-0 flex items-center justify-center text-xs text-zinc-500">{t.sheet.noPortrait}</span>
            )}
          </div>
          <FileButton onFile={onPortraitChange} className={twMerge("h-8 px-3 text-xs")}>
            {portraitUrl ? t.sheet.changePortrait : t.sheet.addPortrait}
          </FileButton>
        </div>
        <div className="flex flex-col gap-6">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-zinc-100">{t.sheet.name}</span>
            <input
              value={name}
              placeholder={t.sheet.namePlaceholder}
              onChange={(e) => onNameChange(e.target.value)}
              className="max-w-md text-base"
            />
          </label>
          {isNew && (
            <Block title={t.sheet.startingLevel}>
              <div className="flex flex-wrap gap-2">
                {STARTS.map((start, i) => (
                  <OptionButton key={start.level} on={level === start.level} onClick={() => onLevelChange(start.level)}>
                    <span className="font-medium">{t.build.starts[i]}</span>
                    <span className="text-xs text-zinc-400">{t.sheet.level(start.level)}</span>
                  </OptionButton>
                ))}
              </div>
            </Block>
          )}
        </div>
      </div>

      <Block
        title={t.cc.pools}
        meta={
          <span className={left < 0 ? "text-dnd-red" : left > 0 ? "text-zinc-100" : undefined}>
            {left >= 0 ? t.cc.poolsLeft(left) : t.cc.poolsOver(-left)}
          </span>
        }
        tip={t.sheet.spread(BASE_RESOURCES, total, Math.max(0, total - BASE_RESOURCES))}
      >
        <div className="flex flex-col gap-2.5">
          {POOLS.map((pool) => (
            <PoolLine
              key={pool}
              pool={pool}
              value={build[pool]}
              control={
                <NumberStepper
                  tone="dark"
                  label={resourceName(pool, t.lang)}
                  value={build[pool]}
                  canIncrease={total < BASE_RESOURCES || (edit.remaining > 0 && edit.freePoints > 0)}
                  onChange={(v) => edit.setBuild({ ...build, [pool]: v })}
                />
              }
            />
          ))}
        </div>
      </Block>
    </div>
  );
};

/** A choice among a few, as a button that shows when it's on */
const OptionButton: React.FC<{ on: boolean; onClick: () => void; disabled?: boolean; children: React.ReactNode; className?: string }> = ({
  on,
  onClick,
  disabled,
  children,
  className,
}) => (
  <button
    type="button"
    aria-pressed={on}
    disabled={disabled}
    onClick={onClick}
    className={twMerge(
      "flex min-w-28 flex-col items-start gap-0.5 rounded-lg border px-3 py-2 text-left text-sm font-normal",
      on
        ? "border-dnd-red bg-dnd-red/15 text-zinc-100 hover:bg-dnd-red/15"
        : "border-line bg-transparent text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100",
      className,
    )}
  >
    {children}
  </button>
);

// ----- Race -----

export const RaceStep: React.FC<EditBuildProps> = (props) => {
  const { rb, build, edit } = props;
  const t = useDict();
  const [viewing, setViewing] = useState(build.raceId ?? rb.races[0]?.id);
  const race = rb.races.find((r) => r.id === viewing);
  const racialHeld = (id: string) => build.perks.some((p) => p.classId === null && p.perkId === id);

  return (
    <MasterDetail
      list={rb.races.map((r) => {
        const perk = build.raceId === r.id ? rb.perks.find((p) => racialHeld(p.id) && racialPerks(rb, r.id).some((x) => x.id === p.id)) : null;
        return (
          <Row
            key={r.id}
            image={r.image_url}
            title={r.name}
            subtitle={perk?.name ?? t.cc.metres(r.speed)}
            state={build.raceId === r.id ? "selected" : build.raceId ? "dimmed" : "open"}
            active={viewing === r.id}
            onClick={() => setViewing(r.id)}
          />
        );
      })}
    >
      {race && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-4 sm:flex-row">
            {race.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={race.image_url} alt="" className="aspect-[3/4] w-32 shrink-0 rounded-xl border border-line object-cover object-top" />
            )}
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-lg font-semibold text-zinc-100">{race.name}</h3>
                <Chip>
                  {t.cc.speed} {t.cc.metres(race.speed)}
                </Chip>
              </div>
              {race.blurb && <p className="text-sm font-medium text-zinc-200">{race.blurb}</p>}
              {race.description && <p className="whitespace-pre-line text-sm text-zinc-300">{race.description}</p>}
              <div>
                <Button
                  size="sm"
                  variant={build.raceId === race.id ? "dark" : "primary"}
                  disabled={build.raceId === race.id}
                  onClick={() => edit.setBuild(withRace(build, race.id))}
                >
                  {build.raceId === race.id ? t.sheet.chosen : `${t.sheet.choose}: ${race.name}`}
                </Button>
              </div>
            </div>
          </div>
          <Block title={t.cc.racialPerk} meta={t.cc.pickOne}>
            <PerkList>
              {racialPerks(rb, race.id).map((perk, i) => {
                const held = build.raceId === race.id && racialHeld(perk.id);
                return (
                  <PerkRow
                    key={perk.id}
                    defaultOpen={i === 0}
                    perk={perk}
                    state={held ? "held" : "available"}
                    note={held ? t.build.picked : null}
                    action={
                      !held && (
                        <Button
                          size="sm"
                          onClick={() =>
                            edit.setBuild(withRacialPerk(build.raceId === race.id ? build : withRace(build, race.id), perk.id))
                          }
                        >
                          {t.build.pick}
                        </Button>
                      )
                    }
                  />
                );
              })}
            </PerkList>
          </Block>
        </div>
      )}
    </MasterDetail>
  );
};

// ----- Classes and their perks -----

const RANKS = ["basic", "advanced", "mighty"] as const;

export const ClassesStep: React.FC<EditBuildProps> = (props) => {
  const { rb, build } = props;
  const t = useDict();
  const taken = rb.classes.filter((c) => build.classes[c.id]);
  const [viewing, setViewing] = useState(taken[0]?.id ?? rb.classes[0]?.id);

  return (
    <MasterDetail
      list={RANKS.map((rank) => (
        <div key={rank} className="flex flex-col gap-0.5">
          <ListLabel>{t.classPage.rankPages[rank]}</ListLabel>
          {rb.classes
            .filter((c) => c.rank === rank)
            .map((c) => {
              const level = build.classes[c.id] ?? 0;
              const unlocked = isClassUnlocked(rb, build, c.id);
              const picked = chosenIn(build, c.id).length;
              return (
                <Row
                  key={c.id}
                  image={c.image_url}
                  title={c.name}
                  subtitle={
                    level
                      ? t.cc.perksOf(picked, level)
                      : !unlocked
                        ? t.cc.unlock(parentLevels(rb, build, c.id), UNLOCK_LEVELS)
                        : parentNames(rb, c.id) || t.magic[c.magic]
                  }
                  state={level ? "selected" : unlocked ? "open" : "locked"}
                  active={viewing === c.id}
                  right={
                    level > 0 && (
                      <span
                        className={twMerge(
                          "inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1.5 text-xs font-semibold tabular-nums",
                          picked < level ? "bg-dnd-red text-white" : "bg-zinc-700 text-zinc-100",
                        )}
                        title={t.cc.perksOf(picked, level)}
                      >
                        {level}
                      </span>
                    )
                  }
                  onClick={() => setViewing(c.id)}
                />
              );
            })}
        </div>
      ))}
    >
      {viewing && <ClassDetail {...props} classId={viewing} />}
    </MasterDetail>
  );
};

/** A class: its level, what it is, its skills and its perks */
export const ClassDetail: React.FC<BuildProps & { classId: string }> = (props) => {
  const { rb, build, edit, classId } = props;
  const t = useDict();
  const cls = findClass(rb, classId);
  if (!cls) return null;
  const level = build.classes[classId] ?? 0;
  const unlocked = isClassUnlocked(rb, build, classId);
  const parents = parentNames(rb, classId);
  const skills = rb.skills.filter((s) => s.class_id === classId);
  const picked = chosenIn(build, classId).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-4">
        {cls.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cls.image_url} alt="" className="aspect-[3/4] w-24 shrink-0 rounded-xl border border-line object-cover object-top" />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-zinc-100">{cls.name}</h3>
            <Chip>{t.classPage.ranks[cls.rank]}</Chip>
            <MagicBadge magic={cls.magic} />
          </div>
          {parents && (
            <p className="text-xs text-zinc-400">
              {t.classPage.unlocksWhen} {parents} {t.classPage.total(UNLOCK_LEVELS).replace(/\.$/, "")}
              {!unlocked && t.sheet.nowAt(parentLevels(rb, build, classId))}
            </p>
          )}
          {edit && (
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <span className="text-xs text-zinc-400">{t.sheet.levelLabel}</span>
              <NumberStepper
                tone="dark"
                label={cls.name}
                value={level}
                max={MAX_CLASS_LEVEL}
                canIncrease={edit.remaining > 0 && (level > 0 || unlocked)}
                onChange={(l) => edit.setBuild(withClassLevel(build, classId, l))}
              />
              {level > 0 && (
                <span className={twMerge("text-xs", picked < level ? "text-dnd-red" : "text-zinc-400")}>
                  {t.cc.perksOf(picked, level)}
                </span>
              )}
            </div>
          )}
          {cls.description && (
            <Disclosure label={t.cc.about}>
              <p className="max-w-prose whitespace-pre-line text-sm text-zinc-300">{cls.description}</p>
            </Disclosure>
          )}
        </div>
      </div>

      <Block title={t.cc.skills} meta={level > 0 ? `+${level}` : undefined}>
        <SkillTable skills={skills} />
      </Block>

      <Block title={t.classPage.perks}>
        <ClassPerks {...props} classId={classId} />
      </Block>
    </div>
  );
};

/** A class's skills: name, resource and whether it's unique, the description on hover-free second line */
const SkillTable: React.FC<{ skills: Tables<"skills">[] }> = ({ skills }) => {
  const t = useDict();
  return (
    <ul className="grid grid-cols-1 gap-x-6 md:grid-cols-2">
      {skills.map((s) => (
        <li key={s.id} className="flex list-none items-start gap-2 border-b border-line py-1.5">
          <span className={twMerge("mt-0.5 text-sm", RESOURCE_STYLES[s.resource].text)} title={resourceName(s.resource, t.lang)}>
            {RESOURCE_STYLES[s.resource].icon}
          </span>
          <span className="min-w-0 flex-1">
            <span className="text-sm text-zinc-100">{s.name}</span>
            {s.is_unique && <span className="ml-1.5 text-xs text-dnd-red">{t.classPage.unique}</span>}
            {s.description && <span className="block text-xs text-zinc-400">{s.description}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
};

// ----- Background, fortunes and languages -----

/** Three sections × three fortunes, one each, as a grid of buttons */
const FortuneGrid: React.FC<{
  startLevel: number;
  fortunes: Fortunes;
  onChange: (fortunes: Fortunes) => void;
}> = ({ startLevel, fortunes, onChange }) => {
  const t = useDict();
  const f = t.fortune;
  const given = FORTUNES_BY_START[startLevel] ?? [];
  const left = fortunesLeft(startLevel, fortunes);
  const names = (list: Fortune[]) => list.map((x) => f.names[x].toLowerCase()).join(", ");
  return (
    <Block
      title={t.cc.fortunes}
      meta={left.length ? t.cc.fortuneLeft(names(left)) : t.cc.fortunesGiven}
      tip={
        <>
          {f.help} {f.yours(names(given))}
          {"\n\n"}
          {t.editor.fortuneNotice.text}
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {FORTUNE_SECTIONS.map((section) => (
          <div key={section} className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-zinc-300">{f.sections[section]}</span>
            <div className="flex gap-1.5">
              {FORTUNES.map((fortune) => {
                const on = fortunes[section] === fortune;
                const open = given.length === 0 || fortunesLeft(startLevel, { ...fortunes, [section]: undefined }).includes(fortune);
                return (
                  <button
                    key={fortune}
                    type="button"
                    aria-pressed={on}
                    disabled={!open && !on}
                    title={f.hints[section][fortune]}
                    // A second click hands the fortune back
                    onClick={() => onChange({ ...fortunes, [section]: on ? undefined : fortune })}
                    className={twMerge(
                      "flex-1 rounded-lg border px-2 py-1.5 text-xs font-medium",
                      on
                        ? "border-dnd-red bg-dnd-red/15 text-zinc-100 hover:bg-dnd-red/15"
                        : "border-line bg-transparent text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100",
                    )}
                  >
                    {f.names[fortune]}
                  </button>
                );
              })}
            </div>
            <p className="min-h-8 text-xs text-zinc-400">
              {fortunes[section] ? f.hints[section][fortunes[section]] : ""}
            </p>
          </div>
        ))}
      </div>
    </Block>
  );
};

export const BackgroundStep: React.FC<EditBuildProps & { startLevel: number }> = ({ rb, build, edit, startLevel }) => {
  const t = useDict();
  const f = t.fortune;
  const [viewing, setViewing] = useState(build.backgroundId ?? rb.backgrounds[0]?.id);
  const bg = rb.backgrounds.find((b) => b.id === viewing);
  const free = freeLanguages(rb, build);
  const slots = languageSlots(rb, build);
  const languageName = (id: string) => rb.languages.find((l) => l.id === id)?.name ?? id;

  const setFortunes = (fortunes: Fortunes) =>
    edit.setBuild({
      ...build,
      fortunes,
      // A different variant has different gear; start its picks over
      equipment:
        fortunes.background !== build.fortunes.background
          ? defaultPicks(backgroundEquipment(rb, { ...build, fortunes }))
          : build.equipment,
    });
  const choose = (id: string) => {
    if (build.backgroundId === id) return;
    // Fewer language slots may leave too many picked, and the gear differs; start both over
    const next = { ...build, backgroundId: id, languages: [] };
    edit.setBuild({ ...next, equipment: defaultPicks(backgroundEquipment(rb, next)) });
  };

  return (
    <div className="flex flex-col gap-10">
      <FortuneGrid startLevel={startLevel} fortunes={build.fortunes} onChange={setFortunes} />

      <Block title={t.sheet.background} tip={t.editor.occupationNotice.text} tipTitle={t.editor.occupationNotice.title}>
        <MasterDetail
          list={rb.backgrounds.map((b) => (
            <Row
              key={b.id}
              title={b.name}
              subtitle={t.cc.extraLanguages(b.extra_languages)}
              state={build.backgroundId === b.id ? "selected" : build.backgroundId ? "dimmed" : "open"}
              active={viewing === b.id}
              onClick={() => setViewing(b.id)}
            />
          ))}
        >
          {bg && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-lg font-semibold text-zinc-100">{bg.name}</h3>
                <Button
                  size="sm"
                  variant={build.backgroundId === bg.id ? "dark" : "primary"}
                  disabled={build.backgroundId === bg.id}
                  onClick={() => choose(bg.id)}
                >
                  {build.backgroundId === bg.id ? t.sheet.chosen : `${t.sheet.choose}: ${bg.name}`}
                </Button>
              </div>
              {bg.description && <p className="whitespace-pre-line text-sm text-zinc-300">{bg.description}</p>}
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                {bg.known_settings && (
                  <>
                    <dt className="text-zinc-400">{t.cc.known}</dt>
                    <dd className="text-zinc-200">{bg.known_settings}</dd>
                  </>
                )}
                {FORTUNES.map((x) => {
                  const variant = variantsOf(bg)[x];
                  const mine = build.fortunes.background === x;
                  return (
                    <div key={x} className="contents">
                      <dt className={mine ? "font-medium text-dnd-red" : "text-zinc-400"}>{f.names[x]}</dt>
                      <dd className={mine ? "text-zinc-100" : "text-zinc-300"}>
                        {variant.label}
                        <span className="ml-2 text-xs text-zinc-500">{f.purse(formatCoins(variant.coins_copper, t.lang), variant.material)}</span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          )}
        </MasterDetail>
      </Block>

      <Block
        title={t.sheet.languages}
        meta={
          <span className={build.languages.length < slots ? "text-dnd-red" : undefined}>
            {t.cc.languagesPicked(build.languages.length, slots)}
          </span>
        }
      >
        <p className="text-xs text-zinc-400">{t.cc.freeLanguages(free.map(languageName).join(t.sheet.and))}</p>
        <div className="flex flex-wrap gap-1.5">
          {rb.languages
            .filter((l) => l.learnable && !free.includes(l.id))
            .map((lang) => {
              const on = build.languages.includes(lang.id);
              const related = relatedLanguageNames(rb, lang.id);
              return (
                <button
                  key={lang.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!on && build.languages.length >= slots}
                  title={[lang.description, related && t.sheet.relatedTo(related)].filter(Boolean).join("\n")}
                  onClick={() =>
                    edit.setBuild({
                      ...build,
                      languages: on ? build.languages.filter((l) => l !== lang.id) : [...build.languages, lang.id],
                    })
                  }
                  className={twMerge(
                    "rounded-full border px-3 py-1 text-xs font-medium",
                    on
                      ? "border-dnd-red bg-dnd-red/15 text-zinc-100 hover:bg-dnd-red/15"
                      : "border-line bg-transparent text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100",
                  )}
                >
                  {lang.name}
                </button>
              );
            })}
        </div>
      </Block>
    </div>
  );
};

// ----- Gear -----

export const GearStep: React.FC<EditBuildProps & { clothes: string; onClothesChange: (clothes: string) => void }> = ({
  rb,
  build,
  edit,
  clothes,
  onClothesChange,
}) => {
  const t = useDict();
  const f = t.fortune;
  const background = rb.backgrounds.find((b) => b.id === build.backgroundId);
  const variant = backgroundVariant(rb, build);
  const mountFortune = build.fortunes.mount;
  const mount = mountFortune && rb.items.find((i) => i.id === MOUNTS[mountFortune]);
  const fortuneChip = (x: Fortune | undefined) => x && <Chip>{f.names[x]}</Chip>;

  return (
    <div className="flex flex-col gap-10">
      <Block title={t.cc.arms} meta={fortuneChip(build.fortunes.arms)} tip={t.editor.fortuneNotice.text} tipTitle={t.editor.fortuneNotice.title}>
        <ArmsPicker items={rb.items} fortune={build.fortunes.arms} picks={build.arms} onChange={(arms) => edit.setBuild({ ...build, arms })} />
      </Block>

      <Block title={t.cc.backgroundGear} meta={fortuneChip(build.fortunes.background)}>
        {!background ? (
          <p className="text-sm text-zinc-400">{t.sheet.noBackground}</p>
        ) : !variant ? (
          <p className="text-sm text-zinc-400">{f.background.pickFortune}</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-zinc-300">
                {background.name} · {variant.label}
              </span>
              <Chip tone="accent">{formatCoins(variant.coins_copper, t.lang)}</Chip>
              <Chip>
                {variant.material} {t.cc.material}
              </Chip>
            </div>
            <EquipmentPicker
              items={rb.items}
              groups={backgroundEquipment(rb, build)}
              picks={build.equipment}
              onChange={(equipment) => edit.setBuild({ ...build, equipment })}
            />
          </>
        )}
      </Block>

      <Block title={t.cc.mount} meta={fortuneChip(mountFortune)}>
        {!mountFortune ? (
          <p className="text-sm text-zinc-400">{f.mount.pickFortune}</p>
        ) : mount ? (
          <ul>
            <ItemRow item={mount} />
          </ul>
        ) : (
          <p className="text-sm text-zinc-400">{f.mount[mountFortune]}</p>
        )}
      </Block>

      <Block title={t.cc.clothes} tip={f.clothesHelp}>
        <textarea
          rows={2}
          maxLength={500}
          placeholder={f.clothesPlaceholder}
          value={clothes}
          onChange={(e) => onClothesChange(e.target.value)}
          className="w-full text-sm"
        />
      </Block>

      <Block title={t.cc.load}>
        <Tip title={f.load.title}>
          <p className="mb-3">{f.load.text}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/rulebook/load.png" alt={f.load.alt} className="w-full max-w-md rounded-xl border border-line" />
        </Tip>
      </Block>
    </div>
  );
};

// ----- Traits -----

// Players writing their own traits is switched off for now; flip to bring it back
const CUSTOM_TRAITS_ENABLED = false;
const EMPTY_TRAIT = { name: "", flavour: "", description: "", upside: "", downside: "" };
const TRAIT_FIELDS = [
  { field: "name", required: true },
  { field: "flavour", required: false },
  { field: "description", required: false },
  { field: "upside", required: true },
  { field: "downside", required: true },
] as const;

/** A trait as a row: ticked or not, its text on demand */
export const TraitRow: React.FC<{
  trait: Tables<"traits">;
  checked?: boolean;
  onToggle?: () => void;
  badge?: string | null;
}> = ({ trait, checked, onToggle, badge }) => {
  const [open, setOpen] = useState(false);
  return (
    <li className={twMerge("list-none rounded-lg border", checked ? "border-dnd-red/50 bg-dnd-red/5" : "border-line")}>
      <div className="flex items-center gap-3 px-2 py-1.5">
        {onToggle && (
          <input type="checkbox" checked={!!checked} onChange={onToggle} aria-label={trait.name} className="ml-1 shrink-0" />
        )}
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 bg-transparent p-0 text-left font-normal text-zinc-100 hover:bg-transparent"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={trait.image_url || "/img/perks/default.webp"} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-md object-cover" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">
              {trait.name}
              {badge && <span className="ml-2 text-xs font-normal text-zinc-400">{badge}</span>}
            </span>
            {trait.flavour && <span className="truncate text-xs text-zinc-400">{trait.flavour}</span>}
          </span>
        </button>
      </div>
      {open && (
        <div className="border-t border-line px-3 py-3 text-zinc-300 sm:pl-14">
          <TraitText trait={{ ...trait, flavour: null }} />
        </div>
      )}
    </li>
  );
};

export const TraitsStep: React.FC<EditBuildProps & { onTraitCreated: (trait: Tables<"traits">) => void }> = ({
  rb,
  build,
  edit,
  onTraitCreated,
}) => {
  const dict = useDict();
  const s = dict.sheet;
  const ct = dict.customTrait;
  const [draft, setDraft] = useState(EMPTY_TRAIT);
  const [saving, setSaving] = useState(false);
  const toggle = (id: number) =>
    edit.setBuild({
      ...build,
      traitIds: build.traitIds.includes(id) ? build.traitIds.filter((x) => x !== id) : [...build.traitIds, id],
    });
  const addCustom = async () => {
    setSaving(true);
    const { data, error } = await createCustomTrait(draft);
    setSaving(false);
    if (error !== null) return toast.error(error);
    onTraitCreated(data);
    edit.setBuild({ ...build, traitIds: [...build.traitIds, data.id] });
    setDraft(EMPTY_TRAIT);
  };

  return (
    <div className="flex flex-col gap-8">
      <Tip title={dict.editor.traitsNotice.title}>{dict.editor.traitsNotice.text}</Tip>
      <ul className="grid grid-cols-1 gap-1.5 xl:grid-cols-2">
        {rb.traits.map((trait) => (
          <TraitRow
            key={trait.id}
            trait={trait}
            checked={build.traitIds.includes(trait.id)}
            onToggle={() => toggle(trait.id)}
            badge={trait.is_custom && !trait.approved_by ? s.awaiting : trait.is_custom ? s.custom : null}
          />
        ))}
      </ul>
      {CUSTOM_TRAITS_ENABLED && (
        <Block title={ct.heading}>
          <div className="flex max-w-xl flex-col gap-3">
            {TRAIT_FIELDS.map(({ field, required }) => (
              <input
                key={field}
                aria-label={field}
                placeholder={required ? ct[field] : ct.optional(ct[field])}
                value={draft[field]}
                onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
              />
            ))}
            <Button
              className="self-start"
              onClick={addCustom}
              disabled={saving || !draft.name.trim() || !draft.upside.trim() || !draft.downside.trim()}
            >
              {saving ? ct.adding : ct.add}
            </Button>
          </div>
        </Block>
      )}
    </div>
  );
};

// ----- Story -----

export const StoryStep: React.FC<{
  rb: BuildProps["rb"];
  build: BuildProps["build"];
  personality: string;
  backstory: string;
  onPersonalityChange: (personality: string) => void;
  onBackstoryChange: (backstory: string) => void;
  onJumpstart: (table: JumpstartTable, line: JumpstartLine) => void;
}> = ({ rb, build, personality, backstory, onPersonalityChange, onBackstoryChange, onJumpstart }) => {
  const t = useDict();
  const s = t.sheet;
  const j = t.fortune.jumpstart;
  const background = rb.backgrounds.find((b) => b.id === build.backgroundId);
  return (
    <div className="flex flex-col gap-8">
      <Block title={s.personality} tip={s.personalityHelp}>
        <textarea
          rows={4}
          maxLength={1000}
          placeholder={s.personalityPlaceholder}
          value={personality}
          onChange={(e) => onPersonalityChange(e.target.value)}
          className="w-full text-sm"
        />
      </Block>
      <Block title={s.backstory}>
        <textarea
          rows={8}
          placeholder={s.backstoryPlaceholder}
          value={backstory}
          onChange={(e) => onBackstoryChange(e.target.value)}
          className="w-full text-sm"
        />
      </Block>
      {background && (
        <Block title={`${t.cc.jumpstart}: ${background.name}`} tip={j.help}>
          <Disclosure label={j.title}>
            <JumpstartTables background={background} onUse={onJumpstart} />
          </Disclosure>
        </Block>
      )}
    </div>
  );
};

