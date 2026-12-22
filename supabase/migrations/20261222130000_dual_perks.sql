-- Dual perks (2026-12-22): a perk split in two, usually contradictory halves.
-- Each half is a full perk of its own; taking one rules out the other. The
-- link goes both ways and the trigger keeps it so: setting A's partner to B
-- sets B's to A and frees both old partners.

alter table perks
  add column dual_with text references perks (id) on delete set null,
  add constraint perks_dual_not_self check (dual_with is null or dual_with <> id);

create or replace function sync_dual_perk() returns trigger
language plpgsql as $$
begin
  if pg_trigger_depth() > 1 then return new; end if;
  if tg_op = 'UPDATE' and old.dual_with is not distinct from new.dual_with then return new; end if;
  -- The old partner, and whoever pointed at the new one, are freed
  if tg_op = 'UPDATE' and old.dual_with is not null then
    update perks set dual_with = null where id = old.dual_with and dual_with = new.id;
  end if;
  if new.dual_with is not null then
    update perks set dual_with = null where dual_with = new.dual_with and id <> new.id;
    update perks set dual_with = null
      where id = (select dual_with from perks where id = new.dual_with) and id <> new.id;
    update perks set dual_with = new.id where id = new.dual_with;
  end if;
  return new;
end $$;

create trigger perks_sync_dual
  after insert or update of dual_with on perks
  for each row execute function sync_dual_perk();

-- First pair: Battlemage Warlock, Sun warrior or Nightbreaker
insert into perks (id, name, kind, flavour, description) values
('sun-warrior', 'Sun warrior |cs| Sluneční válečník', 'perk',
 'The sun lends its fire to yours. |cs| Slunce propůjčuje svůj oheň tvému.',
 'In sunlight, or anywhere on a bright day, you gain free **Mighty** with Fire magic. In complete darkness your Fire magic is **Feeble**.

|cs|

Na slunci nebo kdekoli za jasného dne získáváš **Mocně** zdarma s magií ohně. V naprosté tmě je tvá magie ohně **Chabě**.'),
('nightbreaker', 'Nightbreaker |cs| Lamač noci', 'perk',
 'The darker the night, the brighter you burn. |cs| Čím temnější noc, tím jasněji hoříš.',
 'At night, or anywhere in darkness, you gain free **Mighty** with Fire magic. In direct sunlight your Fire magic is **Feeble**.

|cs|

V noci nebo kdekoli ve tmě získáváš **Mocně** zdarma s magií ohně. Na přímém slunci je tvá magie ohně **Chabě**.');

update perks set dual_with = 'nightbreaker' where id = 'sun-warrior';

insert into class_perks (class_id, perk_id, is_core, sort) values
('warlock', 'sun-warrior', false, 60),
('warlock', 'nightbreaker', false, 61);

insert into perk_requirements (perk_id, kind, required_perk_id) values
('sun-warrior', 'has_aspect', 'battlemage'),
('nightbreaker', 'has_aspect', 'battlemage');
