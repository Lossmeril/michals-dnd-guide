-- An admin hands a character to another player. A deleted character can be
-- handed over too: it comes back, with its new owner. Campaign seats that held
-- it for someone else let it go (their place and merit points stay).
create function public.transfer_character(p_character_id bigint, p_new_owner uuid)
returns void language plpgsql security definer set search_path to '' as $$
begin
  if not public.is_admin() then raise exception 'Only an admin can transfer a character'; end if;
  if not exists (select 1 from public.profiles where id = p_new_owner) then
    raise exception 'No such player';
  end if;

  update public.characters
     set owner = p_new_owner, former_owner = null, deleted_at = null
   where id = p_character_id;
  if not found then raise exception 'No such character'; end if;

  update public.campaign_players
     set character_id = null
   where character_id = p_character_id and player <> p_new_owner;
end $$;

revoke execute on function public.transfer_character(bigint, uuid) from public, anon;
grant execute on function public.transfer_character(bigint, uuid) to authenticated;
