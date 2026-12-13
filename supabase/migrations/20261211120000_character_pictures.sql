-- A character's pictures: the portrait, and a coat of arms or symbol beside
-- it. Both the owner and the DM of a campaign the character is put forward in
-- can change them (a DM can't touch the rest of the build), so the pictures
-- go through set_character_picture, and the DM may upload to the character's
-- folder in the `characters` bucket.

alter table public.characters
  add column emblem_url text check (char_length(emblem_url) <= 1000);

/** The owner, or the DM of a campaign the character is put forward in */
create or replace function public.can_dress_character(p_character_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.characters ch where ch.id = p_character_id and ch.owner = (select auth.uid()))
    or exists (
      select 1
      from public.campaign_players cp
      join public.campaigns c on c.id = cp.campaign_id
      where cp.character_id = p_character_id and c.dm = (select auth.uid())
    );
$$;

revoke execute on function public.can_dress_character(bigint) from public, anon;
grant execute on function public.can_dress_character(bigint) to authenticated;

/** The portrait, or the coat of arms (null takes it away) */
create or replace function public.set_character_picture(p_character_id bigint, p_kind text, p_url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.can_dress_character(p_character_id) then
    raise exception 'Only the owner or their DM can change this character''s pictures';
  end if;
  if p_url is not null and (char_length(p_url) > 1000 or p_url !~ '^https://') then
    raise exception 'Not a picture address';
  end if;
  if p_kind = 'portrait' then
    update public.characters set image_url = p_url where id = p_character_id;
  elsif p_kind = 'emblem' then
    update public.characters set emblem_url = p_url where id = p_character_id;
  else
    raise exception 'Unknown picture';
  end if;
end;
$$;

revoke execute on function public.set_character_picture(bigint, text, text) from public, anon;
grant execute on function public.set_character_picture(bigint, text, text) to authenticated;

-- The character's DM may upload and remove pictures in its folder too
create policy "characters: the DM can upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'characters'
  and exists (
    select 1
    from public.campaign_players cp
    join public.campaigns c on c.id = cp.campaign_id
    where cp.character_id::text = (storage.foldername(objects.name))[1] and c.dm = (select auth.uid())
  )
);

create policy "characters: the DM can delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'characters'
  and exists (
    select 1
    from public.campaign_players cp
    join public.campaigns c on c.id = cp.campaign_id
    where cp.character_id::text = (storage.foldername(objects.name))[1] and c.dm = (select auth.uid())
  )
);
