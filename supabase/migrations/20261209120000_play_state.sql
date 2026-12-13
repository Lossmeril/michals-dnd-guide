-- Play state, saved: what's exhausted and scarred, the Danger Level and dying,
-- per campaign and character; money and Material on the character (shared
-- across campaigns, like the inventory); and each player's options per seat.

-- -----------------------------------------------------------------------------
-- Who may change a character's state in a campaign: its owner while it's put
-- forward there, or the campaign's DM.
-- -----------------------------------------------------------------------------

create or replace function public.can_play(p_campaign_id bigint, p_character_id bigint)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.campaigns c
    where c.id = p_campaign_id and c.dm = (select auth.uid())
  ) or exists (
    select 1
    from public.campaign_players cp
    join public.characters ch on ch.id = cp.character_id
    where cp.campaign_id = p_campaign_id
      and cp.character_id = p_character_id
      and ch.owner = (select auth.uid())
  );
$$;

-- -----------------------------------------------------------------------------
-- Pools, Scars, Danger Level and dying, one row per campaign and character.
-- It stays when the character leaves, so it's still there if it comes back.
-- -----------------------------------------------------------------------------

create table public.character_play_state (
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  character_id bigint not null references public.characters (id) on delete cascade,
  -- Exhausted boxes per pool: { "body": 0, "soul": 0, "charisma": 0 }
  exhausted jsonb not null default '{"body": 0, "soul": 0, "charisma": 0}',
  -- Each Scar as one unit: [{ "id", "pool", "level", "note" }]
  scars jsonb not null default '[]',
  danger_level smallint not null default 3 check (danger_level between 1 and 20),
  -- Dying saves per overflowing pool: { "body": { "successes": 0, "failures": 0 } }
  dying jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (campaign_id, character_id)
);

create index character_play_state_character_idx on public.character_play_state (character_id);

create trigger character_play_state_updated_at
  before update on public.character_play_state
  for each row execute function public.set_updated_at();

alter table public.character_play_state enable row level security;

create policy "Campaign members can see play state"
  on public.character_play_state for select to authenticated
  using ((select public.is_campaign_member(campaign_id)));

create policy "The owner or the DM starts play state"
  on public.character_play_state for insert to authenticated
  with check ((select public.can_play(campaign_id, character_id)));

create policy "The owner or the DM changes play state"
  on public.character_play_state for update to authenticated
  using ((select public.can_play(campaign_id, character_id)))
  with check ((select public.can_play(campaign_id, character_id)));

create policy "The DM clears play state"
  on public.character_play_state for delete to authenticated
  using (exists (
    select 1 from public.campaigns c
    where c.id = character_play_state.campaign_id and c.dm = (select auth.uid())
  ));

-- -----------------------------------------------------------------------------
-- Money and Material on the character. Null: still the background's
-- starting purse.
-- -----------------------------------------------------------------------------

alter table public.characters
  add column coins_copper integer check (coins_copper >= 0),
  add column material integer check (material >= 0);

-- The owner, or the DM of a campaign the character is in. Null leaves a value as it is.
create or replace function public.set_character_purse(
  p_character_id bigint,
  p_coins_copper integer default null,
  p_material integer default null
)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if not exists (
    select 1 from public.characters ch
    where ch.id = p_character_id and ch.owner = auth.uid()
  ) and not exists (
    select 1
    from public.campaign_players cp
    join public.campaigns c on c.id = cp.campaign_id
    where cp.character_id = p_character_id and c.dm = auth.uid()
  ) then
    raise exception 'Only the owner or the campaign''s DM can change the purse';
  end if;
  if p_coins_copper < 0 or p_material < 0 then
    raise exception 'Money and Material can''t go below 0';
  end if;
  update public.characters
  set coins_copper = coalesce(p_coins_copper, coins_copper),
      material = coalesce(p_material, material)
  where id = p_character_id;
end $$;

-- -----------------------------------------------------------------------------
-- Each player's options in a campaign: round silver now, the book's looks later.
-- -----------------------------------------------------------------------------

alter table public.campaign_players
  add column settings jsonb not null default '{}';

-- Merges the given keys into the player's own settings in that campaign
create or replace function public.set_player_settings(p_campaign_id bigint, p_settings jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  result jsonb;
begin
  if jsonb_typeof(p_settings) <> 'object' then
    raise exception 'Settings must be an object';
  end if;
  update public.campaign_players
  set settings = settings || p_settings
  where campaign_id = p_campaign_id and player = auth.uid()
  returning settings into result;
  if not found then
    raise exception 'You don''t play in this campaign';
  end if;
  return result;
end $$;

revoke execute on function public.can_play(bigint, bigint) from public, anon;
revoke execute on function public.set_character_purse(bigint, integer, integer) from public, anon;
revoke execute on function public.set_player_settings(bigint, jsonb) from public, anon;
grant execute on function public.can_play(bigint, bigint) to authenticated;
grant execute on function public.set_character_purse(bigint, integer, integer) to authenticated;
grant execute on function public.set_player_settings(bigint, jsonb) to authenticated;
