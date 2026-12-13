"use client";

// A character's perks, to keep track of at the table: the racial perk, then
// each class's core spells and chosen perks, folded to a line each until
// opened. The same rows as the character sheet.

import { ClassPerks, PerkList, PerkRow } from "@/components/character/perkRows";
import { useDict } from "@/lib/i18n/client";
import { racialPerks, type Build, type Rulebook } from "@/lib/rules/character";

const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{children}</h3>
);

export const PerksList: React.FC<{ rb: Rulebook; build: Build }> = ({ rb, build }) => {
  const t = useDict().play;
  const race = rb.races.find((r) => r.id === build.raceId);
  const racial = race
    ? racialPerks(rb, race.id).filter((p) => build.perks.some((x) => x.classId === null && x.perkId === p.id))
    : [];
  const classes = rb.classes.filter((c) => build.classes[c.id]);
  return (
    <div className="flex flex-col gap-4 [&_li]:text-xs">
      {racial.length > 0 && race && (
        <div>
          <Label>{race.name}</Label>
          <PerkList>
            {racial.map((p) => (
              <PerkRow key={p.id} perk={p} />
            ))}
          </PerkList>
        </div>
      )}
      {classes.map((c) => (
        <div key={c.id}>
          <Label>
            {c.name} {build.classes[c.id]}
          </Label>
          <ClassPerks rb={rb} build={build} classId={c.id} />
        </div>
      ))}
      {classes.length === 0 && racial.length === 0 && <p className="text-zinc-500">{t.none}</p>}
    </div>
  );
};
