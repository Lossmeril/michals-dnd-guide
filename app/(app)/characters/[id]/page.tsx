"use client";

import Link from "next/link";
import { use, useState } from "react";
import { toast } from "sonner";
import { twMerge } from "tailwind-merge";
import { ArmourStats, Inventory, wornTotals } from "@/components/character/gear";
import { ClassPerks, PerkList, PerkRow } from "@/components/character/perkRows";
import { Block, Chip, ListLabel, PoolLine, Stat } from "@/components/character/ui";
import { GrantLevelButton, LevelHistory } from "@/components/game/levelGrant";
import MagicBadge from "@/components/game/magicBadge";
import { RESOURCE_STYLES } from "@/components/game/resources";
import Alert from "@/components/ui/alert";
import Breadcrumbs from "@/components/ui/breadcrumbs";
import Button, { buttonClass } from "@/components/ui/button";
import { SkeletonCard } from "@/components/ui/card";
import DeleteButton from "@/components/ui/deleteButton";
import { Group } from "@/components/ui/panel";
import Modal from "@/components/ui/modal";
import { SelectField } from "@/components/ui/formControls";
import { useDict } from "@/lib/i18n/client";
import { fetchLevelInfo } from "@/lib/endpoints/level_grants";
import { useLoad } from "@/lib/hooks/useLoad";
import {
  backgroundVariant,
  characterLevel,
  chosenIn,
  freeLanguages,
  characterArmour,
  racialPerks,
  skillsByPool,
  validateBuild,
} from "@/lib/rules/character";
import { FORTUNE_SECTIONS } from "@/lib/rules/fortune";
import { formatCoins, resourceName } from "@/lib/rules/format";
import { deleteCharacter, listPlayers, restoreCharacter, setCharacterPicture, transferCharacter } from "../_character/actions";
import { useImageUpload } from "@/lib/hooks/useImageUpload";
import { TraitRow } from "../_character/steps";
import { NicknameButton } from "@/components/game/assets";
import AssetCard from "@/components/play/assetCard";
import { canManageAssets, fetchAssets, removeAsset } from "@/lib/endpoints/character_assets";
import { ASSET_KINDS, assetKind, assetName, type CharacterAsset } from "@/lib/rules/assets";
import { type CharacterSheet, useCharacterSheet } from "./useCharacterSheet";

const POOLS = ["body", "soul", "charisma"] as const;
const TABS = ["abilities", "gear", "retinue", "background", "story"] as const;
type Tab = (typeof TABS)[number];

/** A label that opens the file picker, styled by whoever uses it */
const FileButton: React.FC<{
  onFile: (f: File) => void;
  accept?: string;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ onFile, accept = "image/*", disabled, className, children }) => (
  <label className={twMerge("inline-flex cursor-pointer items-center justify-center", disabled && "cursor-wait opacity-60", className)}>
    {children}
    <input
      type="file"
      accept={accept}
      hidden
      disabled={disabled}
      onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) onFile(f);
      }}
    />
  </label>
);

/** Over the portrait, on hover (always on touch screens): upload a new one */
const PortraitButton: React.FC<{ characterId: number; onDone: () => void }> = ({ characterId, onDone }) => {
  const t = useDict().sheet;
  const { uploading, upload } = useImageUpload((fd) => setCharacterPicture(characterId, "portrait", fd));
  return (
    <FileButton
      accept="image/*"
      disabled={uploading}
      onFile={async (f) => {
        if ((await upload(f)) !== null) {
          toast.success(t.pictureSaved);
          onDone();
        }
      }}
      className="absolute inset-x-1.5 bottom-1.5 h-7 rounded-lg bg-black/70 px-2 text-[11px] font-semibold text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-black/85 [@media(hover:none)]:opacity-100"
    >
      {t.changePortrait}
    </FileButton>
  );
};

/** The coat of arms or symbol beside the name: shown when there is one; added, changed or removed by the owner or their DM */
const Emblem: React.FC<{
  characterId: number;
  url: string | null;
  canChange: boolean;
  onDone: () => void;
}> = ({ characterId, url, canChange, onDone }) => {
  const t = useDict().sheet;
  const { uploading, upload } = useImageUpload((fd) => setCharacterPicture(characterId, "emblem", fd));
  const pick = async (f: File) => {
    if ((await upload(f)) !== null) {
      toast.success(t.pictureSaved);
      onDone();
    }
  };
  const remove = async () => {
    const { error } = await setCharacterPicture(characterId, "emblem", null);
    if (error) return toast.error(error);
    onDone();
  };
  if (!url && !canChange) return null;
  const small = "h-6 rounded-md bg-transparent px-1.5 text-[11px] font-semibold text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100";
  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- the character's coat of arms
        <img src={url} alt={t.emblem} title={t.emblem} className="h-16 w-16 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]" />
      ) : (
        <FileButton
          accept="image/*"
          disabled={uploading}
          onFile={pick}
          className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-line bg-transparent p-1 text-center text-[10px] leading-tight text-zinc-500 hover:border-zinc-500 hover:text-zinc-300"
        >
          {t.addEmblem}
        </FileButton>
      )}
      {url && canChange && (
        <span className="flex">
          <FileButton accept="image/*" disabled={uploading} onFile={pick} className={small}>
            {t.changeEmblem}
          </FileButton>
          <button type="button" onClick={remove} className={small}>
            {t.removeEmblem}
          </button>
        </span>
      )}
    </div>
  );
};

/** Admins only: hand the character, deleted or not, to another player */
const TransferButton: React.FC<{
  characterId: number;
  name: string;
  ownerId: string | null;
  onDone: () => void;
}> = ({ characterId, name, ownerId, onDone }) => {
  const e = useDict().editor;
  const [open, setOpen] = useState(false);
  const [players, setPlayers] = useState<{ id: string; name: string; email: string }[] | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const show = async () => {
    setOpen(true);
    setTo(null);
    if (players) return;
    const { data, error } = await listPlayers();
    if (error) return toast.error(error);
    setPlayers(data);
  };
  const confirm = async () => {
    if (!to) return;
    setBusy(true);
    const { error } = await transferCharacter(characterId, to);
    setBusy(false);
    if (error) return toast.error(error);
    toast.success(e.transferred(name, players?.find((p) => p.id === to)?.name ?? ""));
    setOpen(false);
    onDone();
  };

  return (
    <>
      <Button variant="dark" size="sm" onClick={show}>
        {e.transfer}
      </Button>
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        tone="dark"
        size="sm"
        title={e.transferTitle(name)}
        description={e.transferHint}
        footer={
          <Button size="sm" onClick={confirm} disabled={!to || busy}>
            {e.transferConfirm}
          </Button>
        }
      >
        <SelectField
          label={e.transferTo}
          id="transfer-to"
          value={to}
          onChange={setTo}
          none={e.transferPick}
          options={(players ?? [])
            .filter((p) => p.id !== ownerId)
            .map((p) => ({
              value: p.id,
              label: p.name === p.email ? p.email : `${p.name} (${p.email})`,
            }))}
        />
      </Modal>
    </>
  );
};

/** The character sheet: who they are and their pools on top, the rest in tabs */
const CharacterSheetPage = ({ params }: PageProps<"/characters/[id]">) => {
  const characterId = Number(use(params).id);
  const { loading, sheet, reload } = useCharacterSheet(characterId);
  const { data: levels, reload: reloadLevels } = useLoad(async () => (await fetchLevelInfo([characterId]))[characterId], [characterId]);
  const dict = useDict();
  const e = dict.editor;
  const lv = dict.levels;
  // The tab is kept in the address, so a link can open it. The sheet only
  // renders after loading on the client, so reading the address here is safe.
  const [tab, setTab] = useState<Tab>(() => {
    const fromHash = (typeof window === "undefined" ? "" : window.location.hash.slice(1)) as Tab;
    return TABS.includes(fromHash) ? fromHash : "abilities";
  });
  const openTab = (next: Tab) => {
    setTab(next);
    history.replaceState(null, "", `#${next}`);
  };

  if (loading) return <SkeletonCard />;
  if (!sheet) return <p>{e.errors.notFound}</p>;

  const { rb, character, build, ownerName, isOwner, isAdmin } = sheet;
  // The owner, or the DM of a campaign the character is in, can change its pictures
  const canDress = isOwner || (levels?.grantableIn.length ?? 0) > 0;
  // Granted levels not spent yet (> 0), or picks over after an undo (< 0)
  const balance = character.level - characterLevel(build);
  const { problems } = validateBuild(rb, build, character.level, character.start_level, dict.lang);
  const race = rb.races.find((r) => r.id === build.raceId);
  const classes = rb.classes.filter((c) => build.classes[c.id]);
  const editHref = `/characters/${character.id}/editor`;

  const restore = async () => {
    const { error } = await restoreCharacter(characterId);
    if (error) return toast.error(error);
    toast.success(e.restored(character.name));
    reload();
  };
  const onLevelChange = () => {
    reload();
    reloadLevels();
  };

  return (
    <>
      <Breadcrumbs items={[{ label: e.characters, href: "/characters" }, { label: character.name }]} />
      <Group className="flex flex-col gap-6">
        {/* Who they are */}
        <header className="grid grid-cols-1 gap-6 rounded-2xl border border-line bg-surface p-4 sm:p-6 md:grid-cols-[9rem_minmax(0,1fr)] xl:grid-cols-[9rem_minmax(0,1fr)_auto]">
          <div className="group relative aspect-[3/4] w-36 overflow-hidden rounded-xl border border-line bg-skeleton">
            {character.image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={character.image_url} alt={character.name} className="absolute inset-0 h-full w-full object-cover object-top" />
            ) : (
              <span className="absolute inset-0 flex items-center justify-center text-xs text-zinc-500">{dict.sheet.noPortrait}</span>
            )}
            {canDress && <PortraitButton characterId={character.id} onDone={reload} />}
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">{character.name}</h1>
                <p className="text-sm text-zinc-400">
                  {[dict.sheet.level(character.level), race?.name].filter(Boolean).join(" · ")}
                  <span className="text-zinc-500"> · {dict.cc.playedBy(ownerName)}</span>
                </p>
              </div>
              <Emblem characterId={character.id} url={character.emblem_url} canChange={canDress} onDone={reload} />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {classes.length === 0 ? (
                <span className="text-sm text-zinc-400">{dict.sheet.noClasses}</span>
              ) : (
                classes.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-zinc-800/60 px-2 py-1 text-sm text-zinc-100"
                  >
                    {c.name} <span className="font-semibold tabular-nums">{build.classes[c.id]}</span>
                    <MagicBadge magic={c.magic} />
                  </span>
                ))
              )}
            </div>
            <div className="flex flex-col gap-2">
              {POOLS.map((pool) => (
                <PoolLine key={pool} pool={pool} value={build[pool]} />
              ))}
            </div>
            <div className="mt-1 flex flex-wrap gap-2">
              {levels && (
                <GrantLevelButton
                  characterId={character.id}
                  characterName={character.name}
                  level={character.level}
                  info={levels}
                  onChange={onLevelChange}
                  className={buttonClass("dark", "sm")}
                />
              )}
              {isOwner && (
                <Link href={editHref} className={buttonClass("primary", "sm")}>
                  {e.editCharacter}
                </Link>
              )}
              <Link href={`/characters/${character.id}/print`} className={buttonClass("dark", "sm")}>
                {e.printSheet}
              </Link>
              {isAdmin && <TransferButton characterId={character.id} name={character.name} ownerId={character.owner} onDone={reload} />}
              {isOwner && (
                <DeleteButton
                  what="character"
                  name={character.name}
                  consequences={e.deleteConsequences}
                  onDelete={() => deleteCharacter(character.id)}
                  then="/characters"
                  className={buttonClass("dark-ghost", "sm")}
                />
              )}
            </div>
          </div>

          <QuickStats sheet={sheet} />
        </header>

        {!character.owner && (
          <Alert kind="warning">
            <p className="mb-2">{e.deletedNotice(ownerName)}</p>
            <Button size="sm" onClick={restore}>
              {e.restore}
            </Button>
          </Alert>
        )}
        {balance !== 0 && (
          <Alert kind={balance > 0 ? "info" : "warning"}>
            {balance > 0 ? lv.unspent(balance) : lv.over(-balance)}{" "}
            {isOwner && (
              <Link href={editHref} className="link">
                {balance > 0 ? lv.spendThem : lv.fixIt}
              </Link>
            )}
          </Alert>
        )}
        {problems.length > 0 && (
          <Alert kind="danger">
            <p className="font-semibold">{e.notReady}</p>
            <ul className="my-1 list-disc pl-5">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            {isOwner && (
              <Link href={editHref} className="link">
                {e.finishIt}
              </Link>
            )}
          </Alert>
        )}

        {/* The rest, in tabs */}
        <div className="rounded-2xl border border-line bg-surface">
          <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-2">
            {TABS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => openTab(id)}
                className={twMerge(
                  "-mb-px rounded-none border-b-2 bg-transparent px-3 py-2 text-sm font-medium whitespace-nowrap hover:bg-transparent",
                  tab === id ? "border-dnd-red text-zinc-100" : "border-transparent text-zinc-400 hover:text-zinc-100",
                )}
              >
                {dict.cc.tabs[id]}
              </button>
            ))}
          </div>
          <div className="p-4 sm:p-6">
            {tab === "abilities" && <AbilitiesTab sheet={sheet} />}
            {tab === "gear" && <GearTab sheet={sheet} />}
            {tab === "retinue" && <RetinueTab characterId={character.id} isOwner={isOwner} />}
            {tab === "background" && <BackgroundTab sheet={sheet} />}
            {tab === "story" && (
              <StoryTab
                sheet={sheet}
                history={
                  levels && levels.grants.length > 0 ? (
                    <LevelHistory level={character.level} startLevel={character.start_level} grants={levels.grants} />
                  ) : null
                }
              />
            )}
          </div>
        </div>
      </Group>
    </>
  );
};

/** Armour, encumbrance and speed beside the pools */
const QuickStats: React.FC<{ sheet: CharacterSheet }> = ({ sheet }) => {
  const t = useDict();
  const { rb, build, inventory } = sheet;
  const race = rb.races.find((r) => r.id === build.raceId);
  // Bison skin counts as rating 1 with no armour worn
  const armour = characterArmour(rb, build, inventory);
  return (
    <div className="flex flex-wrap content-start gap-2 md:col-span-2 xl:col-span-1 xl:w-40 xl:flex-col">
      <ArmourStats totals={armour} rating={armour.rating} />
      {race && <Stat label={t.cc.speed} value={t.cc.metres(race.speed)} />}
    </div>
  );
};

// ----- Abilities: skills, the racial perk, perks by class -----

const AbilitiesTab: React.FC<{ sheet: CharacterSheet }> = ({ sheet }) => {
  const t = useDict();
  const { rb, build } = sheet;
  const [showAll, setShowAll] = useState(false);
  const skills = skillsByPool(rb, build);
  const taken = rb.classes.filter((c) => build.classes[c.id]);
  const race = rb.races.find((r) => r.id === build.raceId);
  const racial = race ? racialPerks(rb, race.id).filter((p) => build.perks.some((x) => x.classId === null && x.perkId === p.id)) : [];

  return (
    <div className="flex flex-col gap-10">
      <Block title={t.cc.skills}>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {POOLS.map((pool) => (
            <div key={pool}>
              <p className={twMerge("mb-1 flex items-center gap-1.5 text-xs font-semibold", RESOURCE_STYLES[pool].text)}>
                {RESOURCE_STYLES[pool].icon}
                {resourceName(pool, t.lang)}
              </p>
              {skills[pool].length === 0 ? (
                <p className="text-sm text-zinc-500">—</p>
              ) : (
                <ul className="divide-y divide-line">
                  {skills[pool].map(({ skill, level, classes }) => (
                    <li key={skill.id} className="flex list-none items-baseline gap-2 py-1.5" title={skill.description ?? undefined}>
                      <span className="min-w-0 flex-1 truncate text-sm text-zinc-100">{skill.name}</span>
                      <span className="truncate text-xs text-zinc-500">{classes.join(", ")}</span>
                      <span className="w-7 text-right text-sm font-semibold tabular-nums text-zinc-100">+{level}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </Block>

      {race && (
        <Block title={`${t.cc.racialPerk}: ${race.name}`}>
          {racial.length ? (
            <PerkList>
              {racial.map((p) => (
                <PerkRow key={p.id} perk={p} />
              ))}
            </PerkList>
          ) : (
            <p className="text-sm text-zinc-400">{t.build.nonePicked}</p>
          )}
        </Block>
      )}

      <Block
        title={t.classPage.perks}
        meta={
          taken.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="bg-transparent p-0 text-xs font-medium text-zinc-400 hover:bg-transparent hover:text-zinc-100"
            >
              {showAll ? t.sheet.onlyHeld : t.sheet.showEvery}
            </button>
          )
        }
      >
        {taken.length === 0 && <p className="text-sm text-zinc-400">{t.sheet.noClassesYet}</p>}
        {taken.map((cls) => (
          <div key={cls.id}>
            <ListLabel className="px-0 pt-2 text-zinc-300">
              {cls.name} {build.classes[cls.id]} · {t.cc.perksOf(chosenIn(build, cls.id).length, build.classes[cls.id])}
            </ListLabel>
            <ClassPerks rb={rb} build={build} classId={cls.id} showAll={showAll} />
          </div>
        ))}
      </Block>
    </div>
  );
};

// ----- Gear: armour, purse, what they carry -----

const GearTab: React.FC<{ sheet: CharacterSheet }> = ({ sheet }) => {
  const t = useDict();
  const { rb, build, character, inventory } = sheet;
  const variant = backgroundVariant(rb, build);
  const coins = character.coins_copper ?? variant?.coins_copper ?? 0;
  const material = character.material ?? variant?.material ?? 0;
  const totals = wornTotals(rb.items, inventory);
  const tiers = t.sheet.armour.tiers as Record<string, string>;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start gap-x-10 gap-y-4">
        <Block title={t.cc.armour}>
          <p className="text-sm text-zinc-300">
            {tiers[totals.protectionTier]} · {t.cc.protectionBurden(totals.protection, totals.burden)}
          </p>
          <div className="flex flex-wrap gap-1">
            {totals.fullHarness && <Chip>{t.cc.fittedHarness}</Chip>}
            {totals.doubled.length > 0 && <Chip tone="warn">{t.cc.pieceCounts(totals.doubled.join(", "))}</Chip>}
          </div>
        </Block>
        <Block title={t.cc.purse}>
          <div className="flex flex-wrap gap-1.5">
            <Chip tone="accent">{formatCoins(coins, t.lang)}</Chip>
            <Chip>
              {material} {t.cc.material}
            </Chip>
          </div>
        </Block>
      </div>
      <Inventory items={rb.items} inventory={inventory} />
    </div>
  );
};

// ----- Retinue: companions, units, networks, organizations, ritual items -----

const RetinueTab: React.FC<{ characterId: number; isOwner: boolean }> = ({ characterId, isOwner }) => {
  const t = useDict().sheet.assets;
  const { data, reload } = useLoad(async () => {
    const [assets, canManage] = await Promise.all([fetchAssets(characterId), canManageAssets(characterId)]);
    return { assets, canManage };
  }, [characterId]);
  if (!data) return <SkeletonCard />;
  const { assets, canManage } = data;
  const remove = async (a: CharacterAsset) => {
    if (!window.confirm(t.removeConfirm(assetName(a.body)))) return;
    const { error } = await removeAsset(a.id);
    if (error) return toast.error(error);
    reload();
  };
  const kinds = ASSET_KINDS.filter((k) => assets.some((a) => assetKind(a) === k));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-prose text-sm text-zinc-400">{t.intro}</p>
        {canManage && (
          <Link href={`/characters/${characterId}/retinue/new`} className={buttonClass("primary", "sm")}>
            {t.add}
          </Link>
        )}
      </div>
      {assets.length === 0 && <p className="text-sm text-zinc-500">{t.none}</p>}
      {kinds.map((k) => (
        <Block key={k} title={t.kinds[k]}>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {assets
              .filter((a) => assetKind(a) === k)
              .map((a) => (
                <AssetCard
                  key={a.id}
                  asset={a}
                  editable={isOwner || canManage}
                  className="self-start"
                  actions={
                    (canManage || (isOwner && a.nicknamable)) && (
                      <>
                        {(a.nicknamable || a.nickname) && (isOwner || canManage) && (
                          <NicknameButton key={a.nickname} asset={a} tone="dark" onSaved={reload} />
                        )}
                        {canManage && (
                          <>
                            <Link href={`/characters/${characterId}/retinue/${a.id}`} className={buttonClass("dark", "sm")}>
                              {t.edit}
                            </Link>
                            <Button variant="dark-ghost" size="sm" onClick={() => remove(a)}>
                              {t.remove}
                            </Button>
                          </>
                        )}
                      </>
                    )
                  }
                />
              ))}
          </div>
        </Block>
      ))}
    </div>
  );
};

// ----- Background: occupation, fortunes, languages, clothes -----

const BackgroundTab: React.FC<{ sheet: CharacterSheet }> = ({ sheet }) => {
  const t = useDict();
  const f = t.fortune;
  const { rb, build, character } = sheet;
  const background = rb.backgrounds.find((b) => b.id === build.backgroundId);
  const variant = backgroundVariant(rb, build);
  const languages = [...freeLanguages(rb, build), ...build.languages]
    .map((id) => rb.languages.find((l) => l.id === id))
    .filter((l) => l !== undefined);

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
      <Block title={background ? background.name : t.sheet.background} meta={variant?.label}>
        {!background ? (
          <p className="text-sm text-zinc-400">{t.sheet.noBackground}</p>
        ) : (
          <>
            {background.description && <p className="text-sm text-zinc-300">{background.description}</p>}
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {background.known_settings && (
                <>
                  <dt className="text-zinc-400">{t.cc.known}</dt>
                  <dd className="text-zinc-200">{background.known_settings}</dd>
                </>
              )}
              <dt className="text-zinc-400">{t.cc.fortunes}</dt>
              <dd className="flex flex-wrap gap-1">
                {FORTUNE_SECTIONS.map((x) => (
                  <Chip key={x}>
                    {f.sections[x]}: {build.fortunes[x] ? f.names[build.fortunes[x]].toLowerCase() : "—"}
                  </Chip>
                ))}
              </dd>
            </dl>
          </>
        )}
      </Block>
      <div className="flex flex-col gap-8">
        <Block title={t.sheet.languages}>
          <div className="flex flex-wrap gap-1.5">
            {languages.map((l) => (
              <span key={l.id} title={l.description ?? undefined} className="rounded-full border border-line px-3 py-1 text-xs text-zinc-200">
                {l.name}
              </span>
            ))}
          </div>
        </Block>
        <Block title={t.cc.clothes}>
          <p className="whitespace-pre-line text-sm text-zinc-300">
            {character.clothes || <span className="text-zinc-500">{t.cc.nothingWritten}</span>}
          </p>
        </Block>
      </div>
    </div>
  );
};

// ----- Story: personality, traits, backstory, level history -----

const StoryTab: React.FC<{
  sheet: CharacterSheet;
  history: React.ReactNode;
}> = ({ sheet, history }) => {
  const t = useDict();
  const { rb, build, character } = sheet;
  const traits = rb.traits.filter((x) => build.traitIds.includes(x.id));
  const empty = <span className="text-zinc-500">{t.cc.nothingWritten}</span>;
  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="flex flex-col gap-8">
        <Block title={t.sheet.personality}>
          <p className="whitespace-pre-line text-sm text-zinc-200">{character.personality || empty}</p>
        </Block>
        <Block title={t.sheet.backstory}>
          <p className="max-w-prose whitespace-pre-line text-sm leading-relaxed text-zinc-300">{character.backstory || empty}</p>
        </Block>
      </div>
      <div className="flex flex-col gap-8">
        {traits.length > 0 && (
          <Block title={t.sheet.traits}>
            <ul className="flex flex-col gap-1.5">
              {traits.map((trait) => (
                <TraitRow key={trait.id} trait={trait} badge={trait.is_custom && !trait.approved_by ? t.sheet.awaiting : null} />
              ))}
            </ul>
          </Block>
        )}
        {history && <Block title={t.levels.history}>{history}</Block>}
      </div>
    </div>
  );
};

export default CharacterSheetPage;
