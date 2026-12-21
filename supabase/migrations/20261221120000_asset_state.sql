-- Companions, units, networks, organizations and ritual items in play
-- (2026-12-21): what's spent of their tracks, Bond and Fate, Bond scars, a
-- ritual item's stored points and the abilities used this round. Kept on the
-- asset, so it travels with the character like the inventory. The character's
-- player and the DM change it, only through set_asset_state.

alter table public.character_assets
  add column state jsonb not null default '{}'::jsonb
    check (jsonb_typeof(state) = 'object' and pg_column_size(state) < 8192);

create or replace function public.set_asset_state(p_asset_id bigint, p_state jsonb)
returns void
language plpgsql security definer
set search_path to ''
as $$
declare
  v_character bigint;
begin
  select a.character_id into v_character from public.character_assets a where a.id = p_asset_id;
  if v_character is null then
    raise exception 'Not found';
  end if;
  if not exists (select 1 from public.characters c where c.id = v_character and c.owner = (select auth.uid()))
     and not public.dms_character(v_character) then
    raise exception 'Only the character''s player or their DM can change it';
  end if;
  update public.character_assets set state = coalesce(p_state, '{}'::jsonb) where id = p_asset_id;
end;
$$;
revoke execute on function public.set_asset_state(bigint, jsonb) from public, anon;
grant execute on function public.set_asset_state(bigint, jsonb) to authenticated;
