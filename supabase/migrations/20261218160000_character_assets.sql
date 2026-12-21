-- What a DM gives a character beyond the inventory: a companion, a unit, a
-- network, an organization, a ritual item, or anything else written as a stat
-- block (2026-12-18). Each is one stat block in the rulebook's lines, its kind
-- deciding how it's drawn and where the journal files it. They belong to the
-- character, like the inventory, so they travel to every campaign it plays in.
-- Only the DM of a campaign the character is put forward in (or an admin)
-- adds, changes or removes them; anyone logged in reads them, as the inventory.

create table public.character_assets (
  id bigint generated always as identity primary key,
  character_id bigint not null references public.characters (id) on delete cascade,
  kind text not null check (kind in ('companion', 'unit', 'network', 'organization', 'ritual-item', 'npc')),
  -- The stat block's lines, name included (name: Trained wolf …)
  body text not null default '' check (char_length(body) <= 20000),
  sort integer not null default 0,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index character_assets_character_idx on public.character_assets (character_id);
create trigger character_assets_updated_at before update on public.character_assets
  for each row execute function public.set_updated_at();

/** The DM of a campaign the character is put forward in, or an admin */
create or replace function public.dms_character(cid bigint)
returns boolean
language sql stable security definer
set search_path to ''
as $$
  select exists (
      select 1 from public.campaign_players cp
      join public.campaigns c on c.id = cp.campaign_id
      where cp.character_id = cid and c.dm = (select auth.uid())
    )
    or coalesce((select public.is_admin()), false);
$$;
revoke execute on function public.dms_character(bigint) from public, anon;
grant execute on function public.dms_character(bigint) to authenticated;

alter table public.character_assets enable row level security;

create policy "Logged-in users can read"
  on public.character_assets for select to authenticated
  using (true);
create policy "The character's DM adds"
  on public.character_assets for insert to authenticated
  with check ((select public.dms_character(character_id)));
create policy "The character's DM changes"
  on public.character_assets for update to authenticated
  using ((select public.dms_character(character_id)))
  with check ((select public.dms_character(character_id)));
create policy "The character's DM removes"
  on public.character_assets for delete to authenticated
  using ((select public.dms_character(character_id)));

-- Live: what the DM adds shows in the player's journal at once
alter table public.character_assets replica identity full;
alter publication supabase_realtime add table public.character_assets;
