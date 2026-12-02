-- Deleting a character only unassigns it: the row, its build, inventory and
-- portrait stay, hidden from everyone but admins, who can give it back.
alter table public.characters alter column owner drop not null;
alter table public.characters
  add column former_owner uuid references public.profiles(id) on update cascade on delete cascade,
  add column deleted_at timestamptz;

drop policy "Any logged user can view all the characters" on public.characters;
create policy "Logged-in users can view characters, admins deleted ones too"
  on public.characters for select to authenticated
  using (owner is not null or (select public.is_admin()));

create function public.delete_character(p_character_id bigint)
returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.characters
     set former_owner = owner, owner = null, deleted_at = now()
   where id = p_character_id and owner = auth.uid();
  if not found then raise exception 'Character not found or not yours'; end if;

  -- The player keeps their place and merit points in the campaign
  update public.campaign_players set character_id = null where character_id = p_character_id;
end $$;

create function public.restore_character(p_character_id bigint)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can restore a character'; end if;
  update public.characters
     set owner = former_owner, former_owner = null, deleted_at = null
   where id = p_character_id and owner is null and former_owner is not null;
  if not found then raise exception 'No such deleted character'; end if;
end $$;

revoke execute on function public.delete_character(bigint), public.restore_character(bigint) from public, anon;
grant execute on function public.delete_character(bigint), public.restore_character(bigint) to authenticated;
