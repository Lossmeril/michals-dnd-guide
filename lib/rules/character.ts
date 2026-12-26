// Character-building rules from docs/ruleset-overview.md.
// Pure functions only, so the editor and the server share one source of truth.

import { DICTS } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/localize";
import type { Tables } from "@/lib/types/database.types";
import { resourceName } from "./format";
import { armourTotals } from "./armour";
import {
  type EquipmentPick,
  equipmentErrors,
  equipmentOf,
} from "./equipment";
import {
  armsErrors,
  FORTUNE_SECTIONS,
  FORTUNES_BY_START,
  type Fortunes,
  fortunesLeft,
  variantsOf,
} from "./fortune";

export const MAX_CLASS_LEVEL = 5;
// Parent classes' levels must total this to unlock an advanced or mighty class
export const UNLOCK_LEVELS = 6;
export const BASE_RESOURCES = 15;
// Pools below this get a warning: no minimum, but they don't last
export const LOW_POOL = 2;

export const STARTS = [
  { name: "Rags to Riches", level: 3 },
  { name: "Seasoned", level: 7 },
  { name: "Veteran", level: 9 },
] as const;

export type Requirement = Tables<"perk_requirements"> & { class_ids: string[] };

export type Rulebook = {
  races: Tables<"races">[];
  backgrounds: Tables<"backgrounds">[];
  items: Tables<"items">[];
  languages: Tables<"languages">[];
  /** Pairs of related languages (dialects, mixes); a link goes both ways */
  languageRelations: Tables<"language_relations">[];
  /** Premade traits, approved custom ones, and the viewer's own */
  traits: Tables<"traits">[];
  classes: Tables<"classes">[];
  skills: Tables<"skills">[];
  classParents: Tables<"class_parents">[];
  perks: Tables<"perks">[];
  classPerks: Tables<"class_perks">[];
  requirements: Requirement[];
};

export type ChosenPerk = { perkId: string; classId: string | null };

export type Build = {
  raceId: string | null;
  backgroundId: string | null;
  /** How fortunate the character has been in arms, the background and a mount */
  fortunes: Fortunes;
  /** Weapons, shields and armour pieces taken with the arms fortune */
  arms: string[];
  /** What the player took from the background variant's equipment, one pick per group */
  equipment: EquipmentPick[];
  /** Extra languages the player picked; Common and the racial language are free */
  languages: string[];
  traitIds: number[];
  /** Class id -> level (1–5); classes not taken are absent */
  classes: Record<string, number>;
  /** Perks the player picked; classId is null for the racial perk */
  perks: ChosenPerk[];
  body: number;
  soul: number;
  charisma: number;
};

export const emptyBuild = (): Build => ({
  raceId: null,
  backgroundId: null,
  fortunes: {},
  arms: [],
  equipment: [],
  languages: [],
  traitIds: [],
  classes: {},
  perks: [],
  body: 5,
  soul: 5,
  charisma: 5,
});

const levelIn = (build: Build, classId: string) => build.classes[classId] ?? 0;

export const findClass = (rb: Rulebook, id: string) =>
  rb.classes.find((c) => c.id === id);

export const findPerk = (rb: Rulebook, id: string) =>
  rb.perks.find((p) => p.id === id);

// ----- Languages -----

export const COMMON_LANGUAGE = "common";

/** Ids of the languages linked to this one, in either direction */
export const relatedLanguageIds = (rb: Rulebook, languageId: string) =>
  rb.languageRelations.flatMap((r) =>
    r.language_id === languageId
      ? [r.related_id]
      : r.related_id === languageId
        ? [r.language_id]
        : [],
  );

/** "Elven, Old tongues", in the languages' own order */
export const relatedLanguageNames = (rb: Rulebook, languageId: string) => {
  const ids = relatedLanguageIds(rb, languageId);
  return rb.languages
    .filter((l) => ids.includes(l.id))
    .map((l) => l.name)
    .join(", ");
};

/** Languages every character of this race speaks without picking them */
export const freeLanguages = (rb: Rulebook, build: Build) => {
  const race = rb.races.find((r) => r.id === build.raceId);
  return [COMMON_LANGUAGE, ...(race?.language_id ? [race.language_id] : [])];
};

/** Races without their own language pick one extra; backgrounds add more */
export const languageSlots = (rb: Rulebook, build: Build) => {
  const race = rb.races.find((r) => r.id === build.raceId);
  const background = rb.backgrounds.find((b) => b.id === build.backgroundId);
  return (
    (race && !race.language_id ? 1 : 0) + (background?.extra_languages ?? 0)
  );
};

// ----- Background equipment -----

/** The background variant the build's fortune picks; null until both are chosen */
export const backgroundVariant = (rb: Rulebook, build: Build) => {
  const background = rb.backgrounds.find((b) => b.id === build.backgroundId);
  const fortune = build.fortunes.background;
  return background && fortune ? variantsOf(background)[fortune] : null;
};

/** The equipment groups of the build's background variant */
export const backgroundEquipment = (rb: Rulebook, build: Build) =>
  equipmentOf(rb.items, backgroundVariant(rb, build)?.equipment);

// ----- Classes -----

export const parentsOf = (rb: Rulebook, classId: string) =>
  rb.classParents.filter((p) => p.class_id === classId).map((p) => p.parent_id);

/** "Fighter + Juggler"; empty for basic classes */
export const parentNames = (rb: Rulebook, classId: string) =>
  parentsOf(rb, classId)
    .map((id) => findClass(rb, id)?.name)
    .join(" + ");

export const parentLevels = (rb: Rulebook, build: Build, classId: string) =>
  parentsOf(rb, classId).reduce((sum, id) => sum + levelIn(build, id), 0);

/** Basic classes are always open; others need their parents to total 6 levels */
export const isClassUnlocked = (rb: Rulebook, build: Build, classId: string) =>
  parentsOf(rb, classId).length === 0 ||
  parentLevels(rb, build, classId) >= UNLOCK_LEVELS;

// ----- Perks -----

const linksOf = (rb: Rulebook, classId: string) =>
  rb.classPerks
    .filter((cp) => cp.class_id === classId)
    .sort((a, b) => a.sort - b.sort);

/** Perks a player can pick in this class (not core spells, not aspects) */
export const choosablePerks = (rb: Rulebook, classId: string) =>
  linksOf(rb, classId)
    .filter((cp) => !cp.is_core && findPerk(rb, cp.perk_id)?.kind !== "aspect")
    .map((cp) => findPerk(rb, cp.perk_id)!);

/** Core spells and core perks come free with the class */
export const coreSpells = (rb: Rulebook, classId: string) =>
  linksOf(rb, classId)
    .filter((cp) => cp.is_core)
    .map((cp) => findPerk(rb, cp.perk_id)!);

export const aspectsOf = (rb: Rulebook, classId: string) =>
  linksOf(rb, classId)
    .map((cp) => findPerk(rb, cp.perk_id)!)
    .filter((p) => p.kind === "aspect");

/** An aspect's parent levels in the parents' order, e.g. [4, 1]; 0 if unset */
export const aspectSplit = (rb: Rulebook, classId: string, aspectId: string) =>
  parentsOf(rb, classId).map(
    (parentId) =>
      rb.requirements.find(
        (r) =>
          r.perk_id === aspectId &&
          r.kind === "class_level" &&
          r.class_ids.includes(parentId),
      )?.level ?? 0,
  );

export const racialPerks =(rb: Rulebook, raceId: string) =>
  rb.perks.filter((p) => p.race_id === raceId);

export const requirementsOf = (rb: Rulebook, perkId: string) =>
  rb.requirements.filter((r) => r.perk_id === perkId);

const requirementMet = (req: Requirement, build: Build, held: Set<string>) => {
  const levels = req.class_ids.map((id) => levelIn(build, id));
  switch (req.kind) {
    case "class_level":
    case "class_levels_all":
      return levels.length > 0 && levels.every((l) => l >= req.level!);
    case "class_levels_sum":
      return levels.reduce((a, b) => a + b, 0) >= req.level!;
    case "has_perk":
    case "has_aspect":
      return held.has(req.required_perk_id!);
  }
};

export const requirementsMet = (
  rb: Rulebook,
  build: Build,
  perkId: string,
  held = heldPerkIds(rb, build),
) => requirementsOf(rb, perkId).every((r) => requirementMet(r, build, held));

/** Aspects unlock by themselves, but only inside a class the character has */
export const heldAspects = (rb: Rulebook, build: Build) =>
  Object.keys(build.classes).flatMap((classId) =>
    aspectsOf(rb, classId).filter((a) =>
      requirementsOf(rb, a.id).every((r) =>
        requirementMet(r, build, new Set()),
      ),
    ),
  );

/** Everything the character holds: chosen perks, core spells and aspects */
export const heldPerkIds = (rb: Rulebook, build: Build) =>
  new Set([
    ...build.perks.map((p) => p.perkId),
    ...Object.keys(build.classes).flatMap((id) =>
      coreSpells(rb, id).map((p) => p.id),
    ),
    ...heldAspects(rb, build).map((a) => a.id),
  ]);

export const describeRequirement = (rb: Rulebook, req: Requirement, lang: Lang = "en") => {
  const t = DICTS[lang].build;
  const names = req.class_ids.map((id) => findClass(rb, id)?.name ?? id);
  switch (req.kind) {
    case "class_level":
    case "class_levels_all":
      return names.map((n) => `${n}: ${req.level}`).join(" + ");
    case "class_levels_sum":
      return t.total(names.join(" + "), req.level ?? 0);
    case "has_perk":
      return findPerk(rb, req.required_perk_id!)?.name ?? req.required_perk_id!;
    case "has_aspect":
      return t.aspect(findPerk(rb, req.required_perk_id!)?.name ?? req.required_perk_id!);
  }
};

/** e.g. "Fighter 5, Hire-Sword aspect"; empty when the perk has no requirements */
export const describeRequirements = (rb: Rulebook, perkId: string, lang: Lang = "en") =>
  requirementsOf(rb, perkId)
    .map((r) => describeRequirement(rb, r, lang))
    .join(", ");

const unmetRequirements = (rb: Rulebook, build: Build, perkId: string, lang: Lang) => {
  const held = heldPerkIds(rb, build);
  return requirementsOf(rb, perkId)
    .filter((r) => !requirementMet(r, build, held))
    .map((r) => describeRequirement(rb, r, lang))
    .join(", ");
};

export const chosenIn = (build: Build, classId: string) =>
  build.perks.filter((p) => p.classId === classId);

/**
 * The other half of a dual perk: a perk split in two, usually contradictory
 * halves, of which a character takes one. Each half is a perk of its own.
 */
export const dualOf = (rb: Rulebook, perkId: string) => {
  const id = findPerk(rb, perkId)?.dual_with;
  return id ? (findPerk(rb, id) ?? null) : null;
};

// ----- Perk states and trees -----

/**
 * held: the character has it (picked, core spell or unlocked aspect)
 * available: can be picked now
 * full: requirements met, but no perk slot or level-up point is free
 * elsewhere: already picked through another class
 * locked: requirements not met, or the character doesn't have the class
 */
export type PerkState = "held" | "available" | "full" | "elsewhere" | "locked";

export const perkStateIn = (
  rb: Rulebook,
  build: Build,
  classId: string,
  perkId: string,
  /** Level-up points that may still buy an extra perk */
  extraPoints: number,
  lang: Lang = "en",
): { state: PerkState; note: string | null } => {
  const t = DICTS[lang].build;
  const perk = findPerk(rb, perkId);
  const level = levelIn(build, classId);
  const className = findClass(rb, classId)?.name ?? classId;

  if (perk?.kind === "aspect") {
    return heldAspects(rb, build).some((a) => a.id === perkId)
      ? { state: "held", note: t.unlocked }
      : {
          state: "locked",
          note: level
            ? t.unlocksAt(describeRequirements(rb, perkId, lang))
            : t.needsClassAnd(className, describeRequirements(rb, perkId, lang)),
        };
  }
  if (coreSpells(rb, classId).some((p) => p.id === perkId)) {
    return level
      ? { state: "held", note: t.comesWithClass }
      : { state: "locked", note: t.comesWith(className) };
  }
  if (chosenIn(build, classId).some((p) => p.perkId === perkId)) {
    return { state: "held", note: t.picked };
  }
  const elsewhere = build.perks.find((p) => p.perkId === perkId);
  if (elsewhere) {
    const other = elsewhere.classId && findClass(rb, elsewhere.classId)?.name;
    return { state: "elsewhere", note: t.pickedAs(other || "") };
  }
  if (!level) return { state: "locked", note: t.needs(`${className} 1`) };
  const unmet = unmetRequirements(rb, build, perkId, lang);
  if (unmet) return { state: "locked", note: t.needs(unmet) };

  // The other half of a dual perk is held: in this class it can be swapped,
  // which takes no new slot; through another class it can't be taken at all
  const half = dualOf(rb, perkId);
  const halfHeld = half && build.perks.find((p) => p.perkId === half.id);
  if (half && halfHeld) {
    return halfHeld.classId === classId
      ? { state: "available", note: t.switchTo }
      : { state: "locked", note: t.tookOther(half.name) };
  }

  const slotsFull = chosenIn(build, classId).length >= level;
  if (!slotsFull) return { state: "available", note: null };
  // At level 5, extra perks cost a level-up point each
  return level === MAX_CLASS_LEVEL && extraPoints > 0
    ? { state: "available", note: t.extraPerk }
    : {
        state: "full",
        note:
          level === MAX_CLASS_LEVEL
            ? t.noPointsLeft
            : t.slotsUsed(level, className),
      };
};

/** The level of this class a perk needs; 1 when it only needs the class */
export const ownLevelNeeded = (rb: Rulebook, perkId: string, classId: string) =>
  Math.max(
    1,
    ...requirementsOf(rb, perkId)
      .filter(
        (r) =>
          (r.kind === "class_level" || r.kind === "class_levels_all") &&
          r.class_ids.includes(classId),
      )
      .map((r) => r.level ?? 1),
  );

export type PerkNode = { perk: Tables<"perks">; children: PerkNode[] };

/**
 * A class's perks as a tree. Aspects are roots; a perk hangs under the
 * aspect or perk of this class it requires. Perks needing neither are
 * "general" roots, sorted by the class level they need.
 */
export const perkTree = (rb: Rulebook, classId: string) => {
  const choosable = choosablePerks(rb, classId);
  const aspects = aspectsOf(rb, classId);
  const inClass = new Set([...choosable, ...aspects].map((p) => p.id));

  const parentOf = (perkId: string) =>
    requirementsOf(rb, perkId).find(
      (r) =>
        (r.kind === "has_perk" || r.kind === "has_aspect") &&
        inClass.has(r.required_perk_id!),
    )?.required_perk_id ?? null;

  // seen guards against requirement cycles in the data
  const seen = new Set<string>();
  const childrenOf = (id: string | null): PerkNode[] =>
    choosable
      .filter((p) => parentOf(p.id) === id && !seen.has(p.id))
      .map((p) => {
        seen.add(p.id);
        return { perk: p, children: childrenOf(p.id) };
      });

  const general = childrenOf(null).sort(
    (a, b) =>
      ownLevelNeeded(rb, a.perk.id, classId) -
      ownLevelNeeded(rb, b.perk.id, classId),
  );
  return {
    core: coreSpells(rb, classId),
    general,
    aspects: aspects.map((a) => ({ perk: a, children: childrenOf(a.id) })),
  };
};

/**
 * Picks or drops a class perk. Picking one half of a dual perk drops the
 * other half, so the two swap.
 */
export const withPerkToggled = (
  build: Build,
  classId: string,
  perkId: string,
  rb?: Rulebook,
): Build => {
  if (build.perks.some((p) => p.perkId === perkId && p.classId === classId)) {
    return {
      ...build,
      perks: build.perks.filter((p) => !(p.perkId === perkId && p.classId === classId)),
    };
  }
  const half = rb ? dualOf(rb, perkId)?.id : undefined;
  return {
    ...build,
    perks: [...build.perks.filter((p) => !(half && p.perkId === half)), { perkId, classId }],
  };
};

/** A new race clears the old racial perk */
export const withRace = (build: Build, raceId: string): Build => ({
  ...build,
  raceId,
  perks: build.perks.filter((p) => p.classId !== null),
});

export const withRacialPerk = (build: Build, perkId: string): Build => ({
  ...build,
  perks: [
    ...build.perks.filter((p) => p.classId !== null),
    { perkId, classId: null },
  ],
});

/** Sets a class level; drops the class at 0 and any perks it no longer has slots for */
export const withClassLevel = (
  build: Build,
  classId: string,
  level: number,
): Build => {
  const classes = { ...build.classes };
  if (level <= 0) delete classes[classId];
  else classes[classId] = level;

  const keep = level >= MAX_CLASS_LEVEL ? Infinity : Math.max(level, 0);
  let kept = 0;
  const perks = build.perks.filter(
    (p) => p.classId !== classId || kept++ < keep,
  );
  return { ...build, classes, perks };
};

// ----- Level -----

export const resourcePoints = (build: Build) =>
  build.body + build.soul + build.charisma - BASE_RESOURCES;

/** Perks beyond one per class level; only a level-5 class can have them */
export const extraPerks = (build: Build) =>
  Object.entries(build.classes).reduce(
    (sum, [id, level]) => sum + Math.max(0, chosenIn(build, id).length - level),
    0,
  );

/**
 * Points still free for resources or extra perks. The starting levels all go
 * into classes, so only levels gained after creation can buy these.
 */
export const freePointsLeft = (
  build: Build,
  level: number,
  startLevel: number,
) =>
  level -
  startLevel -
  Math.max(0, resourcePoints(build)) -
  extraPerks(build);

/**
 * level = chosen class perks + resource points above 15.
 * A class level whose perk slot is still empty counts too, so the total
 * doesn't drop while the player is mid-way through picking perks.
 */
export const characterLevel = (build: Build) =>
  Object.entries(build.classes).reduce(
    (sum, [id, level]) => sum + Math.max(level, chosenIn(build, id).length),
    0,
  ) + resourcePoints(build);

// ----- Validation -----

/** The editor's pages that build problems belong to */
export type BuildStep =
  | "start"
  | "race"
  | "classes"
  | "perks"
  | "resources"
  | "background"
  | "gear"
  | "traits";
export type BuildIssue = { step: BuildStep; message: string };

export const validateBuild = (
  rb: Rulebook,
  build: Build,
  level: number,
  /** Defaults to `level`: a new character, all of whose levels are starting ones */
  startLevel = level,
  lang: Lang = "en",
) => {
  const e = DICTS[lang].build.errors;
  const issues: BuildIssue[] = [];
  const softIssues: BuildIssue[] = [];
  const err = (step: BuildStep, ...messages: string[]) =>
    issues.push(...messages.map((message) => ({ step, message })));
  const warn = (step: BuildStep, ...messages: string[]) =>
    softIssues.push(...messages.map((message) => ({ step, message })));
  const held = heldPerkIds(rb, build);

  if (!build.raceId) err("race", e.race);
  if (!build.backgroundId) err("background", e.background);
  const f = DICTS[lang].fortune.errors;
  if (FORTUNE_SECTIONS.some((s) => !build.fortunes[s])) err("background", f.assign);
  else if (FORTUNES_BY_START[startLevel] && fortunesLeft(startLevel, build.fortunes).length) {
    err("background", f.wrongSet);
  }
  if (build.fortunes.arms) err("gear", ...armsErrors(rb.items, build.arms, build.fortunes.arms, lang));
  err("gear", ...equipmentErrors(backgroundEquipment(rb, build), build.equipment, lang));

  const slots = languageSlots(rb, build);
  const free = freeLanguages(rb, build);
  if (build.languages.some((l) => free.includes(l))) {
    err("background", e.freeLanguage);
  }
  if (
    build.languages.some(
      (id) => rb.languages.find((l) => l.id === id)?.learnable === false,
    )
  ) {
    err("background", e.unlearnable);
  }
  if (build.languages.length < slots) {
    err("background", e.moreLanguages(slots - build.languages.length));
  } else if (build.languages.length > slots) {
    err("background", e.tooManyLanguages(slots));
  }
  for (const id of build.traitIds) {
    if (!rb.traits.some((t) => t.id === id)) err("traits", e.unknownTrait);
  }
  const racial = build.perks.filter((p) => p.classId === null);
  if (build.raceId && racial.length !== 1) err("race", e.racialPerk);
  for (const p of racial) {
    if (findPerk(rb, p.perkId)?.race_id !== build.raceId) {
      err("race", 
        e.notRacial(findPerk(rb, p.perkId)?.name ?? p.perkId),
      );
    }
  }

  for (const [classId, classLevel] of Object.entries(build.classes)) {
    const cls = findClass(rb, classId);
    if (!cls) {
      err("classes", e.unknownClass(classId));
      continue;
    }
    if (classLevel < 1 || classLevel > MAX_CLASS_LEVEL) {
      err("classes", e.classLevel(cls.name, MAX_CLASS_LEVEL));
    }
    if (!isClassUnlocked(rb, build, classId)) {
      const parents = parentsOf(rb, classId).map(
        (id) => findClass(rb, id)?.name,
      );
      err("classes", 
        e.locked(cls.name, parents.join(" + "), UNLOCK_LEVELS),
      );
    }

    const chosen = chosenIn(build, classId).length;
    // A dual perk is one choice, whichever half
    const choosable = choosablePerks(rb, classId);
    const choosableIds = new Set(choosable.map((p) => p.id));
    const options = choosable.filter(
      (p) => !(p.dual_with && choosableIds.has(p.dual_with) && p.id > p.dual_with),
    ).length;
    if (chosen > classLevel && classLevel < MAX_CLASS_LEVEL) {
      err("perks", 
        e.tooManyPerks(cls.name, classLevel),
      );
    } else if (chosen < classLevel) {
      if (options > chosen) {
        err("perks", e.morePerks(cls.name, classLevel - chosen));
      } else {
        warn("perks", 
          e.noMorePerks(cls.name, classLevel - chosen),
        );
      }
    }
  }

  for (const p of build.perks.filter((p) => p.classId !== null)) {
    const perk = findPerk(rb, p.perkId);
    const allowed = choosablePerks(rb, p.classId!).some(
      (c) => c.id === p.perkId,
    );
    if (!perk || !allowed) {
      err("perks", 
        e.wrongClass(perk?.name ?? p.perkId, findClass(rb, p.classId!)?.name ?? ""),
      );
    } else if (!requirementsMet(rb, build, p.perkId, held)) {
      err("perks", 
        e.perkNeeds(perk.name, describeRequirements(rb, p.perkId, lang)),
      );
    }
    // Both halves of a dual perk: reported once, by the first half
    const half = perk && dualOf(rb, perk.id);
    if (half && perk.id < half.id && build.perks.some((q) => q.perkId === half.id)) {
      err("perks", e.bothHalves(perk.name, half.name));
    }
  }

  if ([build.body, build.soul, build.charisma].some((v) => v < 0)) {
    err("resources", e.negative);
  }
  if (resourcePoints(build) < 0) {
    err("resources", e.spread(BASE_RESOURCES));
  }
  // Allowed, but a pool this small overflows on its first Scar
  for (const [name, value] of [
    [resourceName("body", lang), build.body],
    [resourceName("soul", lang), build.soul],
    [resourceName("charisma", lang), build.charisma],
  ] as const) {
    if (value >= 0 && value < LOW_POOL) {
      warn("resources", 
        e.lowPool(name, value),
      );
    }
  }

  if (freePointsLeft(build, level, startLevel) < 0) {
    err("resources", 
      level === startLevel
        ? e.startingLevels(BASE_RESOURCES)
        : e.gainedLevels(level - startLevel),
    );
  }

  const diff = level - characterLevel(build);
  if (diff > 0) err("classes", e.pointsLeft(diff));
  if (diff < 0) err("classes", e.pointsOver(-diff, level));
  const balanceMessages = [e.pointsLeft(diff), e.pointsOver(-diff, level)];

  return {
    errors: issues.map((i) => i.message),
    warnings: softIssues.map((i) => i.message),
    issues,
    softIssues,
    /** Errors other than unspent or overspent level-up points */
    problems: issues
      .map((i) => i.message)
      .filter((m) => !balanceMessages.includes(m)),
  };
};

/**
 * Whether a saved character is ready for play: level-up points still to
 * spend (fine), points spent over its level, and any other build problem
 * (an unfinished character, or a perk that was removed from the rules).
 */
export const buildStatus = (
  rb: Rulebook,
  build: Build,
  level: number,
  startLevel: number,
  lang: Lang = "en",
) => {
  const balance = level - characterLevel(build);
  return {
    unspent: Math.max(0, balance),
    over: Math.max(0, -balance),
    problems: validateBuild(rb, build, level, startLevel, lang).problems,
  };
};
export type BuildStatus = ReturnType<typeof buildStatus>;

// ----- In play: skills and armour -----

export type SheetPool = "body" | "soul" | "charisma";

/** The character's skills by resource; a skill several classes share keeps the best level */
export const skillsByPool = (rb: Rulebook, build: Build) => {
  const best = new Map<string, { skill: Tables<"skills">; level: number; classes: string[] }>();
  for (const skill of rb.skills) {
    const level = build.classes[skill.class_id];
    if (!level) continue;
    const className = rb.classes.find((c) => c.id === skill.class_id)?.name ?? "";
    const seen = best.get(skill.name);
    if (!seen) best.set(skill.name, { skill, level, classes: [className] });
    else {
      seen.classes.push(className);
      if (level > seen.level) Object.assign(seen, { skill, level });
    }
  }
  const all = [...best.values()].sort(
    (a, b) => b.level - a.level || a.skill.name.localeCompare(b.skill.name),
  );
  return {
    body: all.filter((s) => s.skill.resource === "body"),
    soul: all.filter((s) => s.skill.resource === "soul"),
    charisma: all.filter((s) => s.skill.resource === "charisma"),
  } satisfies Record<SheetPool, typeof all>;
};

/** Kroll's Bison skin: with no armour worn, the hide counts as rating 1 */
export const BISON_SKIN = "bison-skin";

/**
 * What the character wears and wields: carried, unbroken items, the armour
 * they add up to, and the rating that counts (Bison skin when none is worn).
 */
export const characterArmour = (
  rb: Rulebook,
  build: Build,
  inventory: Pick<Tables<"character_items">, "item_id" | "carried" | "broken" | "quantity">[],
) => {
  const carried = inventory
    .filter((r) => r.carried && !r.broken && r.quantity > 0)
    .map((r) => rb.items.find((i) => i.id === r.item_id))
    .filter((i) => i !== undefined);
  const totals = armourTotals(carried);
  const bison = totals.protection === 0 && heldPerkIds(rb, build).has(BISON_SKIN);
  return {
    ...totals,
    /** The rating that counts against hits */
    rating: bison ? 1 : totals.rating,
    bison,
    carried,
    /** Weapons and shields, one entry per kind however many are carried */
    arms: [...new Map(carried.filter((i) => i.kind === "weapon" || i.kind === "shield").map((i) => [i.id, i])).values()],
  };
};
