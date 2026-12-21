-- Players nickname their companions (2026-12-18): the DM ticks a companion,
-- unit, network … as nicknamable, and then the character's owner may give it
-- a name of their own. Only through set_asset_nickname: the owner can change
-- nothing else on it.

alter table public.character_assets
  add column nicknamable boolean not null default false,
  add column nickname text check (char_length(nickname) <= 80);

create or replace function public.set_asset_nickname(p_asset_id bigint, p_nickname text)
returns void
language plpgsql security definer
set search_path to ''
as $$
declare
  v_name text := nullif(btrim(p_nickname), '');
begin
  if not exists (
    select 1 from public.character_assets a
    join public.characters c on c.id = a.character_id
    where a.id = p_asset_id and a.nicknamable and c.owner = (select auth.uid())
  ) and not (select public.dms_character(a.character_id) from public.character_assets a where a.id = p_asset_id) then
    raise exception 'Only the character''s player can nickname it, and only when the DM allows it';
  end if;
  update public.character_assets set nickname = v_name where id = p_asset_id;
end;
$$;
revoke execute on function public.set_asset_nickname(bigint, text) from public, anon;
grant execute on function public.set_asset_nickname(bigint, text) to authenticated;
