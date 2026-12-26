-- The DM prepares a map unseen: while campaigns.map_hidden is on, the players
-- are sent neither the map nor its tokens, fog or templates; only the DM is.

alter table public.campaigns add column map_hidden boolean not null default false;

create function public.can_see_map(p_campaign_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_campaign_member(p_campaign_id)
     and exists (
       select 1 from public.campaigns c
        where c.id = p_campaign_id and (not c.map_hidden or c.dm = (select auth.uid()))
     );
$$;
revoke execute on function public.can_see_map(bigint) from public, anon;
grant execute on function public.can_see_map(bigint) to authenticated;

alter policy "Owners read their maps; a campaign reads the one it shows" on public.maps
  using (
    owner = (select auth.uid())
    or exists (
      select 1 from public.campaigns c
      where c.map_id = maps.id and (select public.can_see_map(c.id))
    )
  );

alter policy "The table sees the fog" on public.map_fog
  using ((select public.can_see_map(campaign_id)));

-- The name as Postgres cut it (63 characters)
alter policy "The table sees the tokens, hidden ones only the DM and their pl" on public.map_tokens
  using (
    (select public.can_see_map(campaign_id))
    and (
      not hidden
      or exists (select 1 from public.campaigns c where c.id = map_tokens.campaign_id and c.dm = (select auth.uid()))
      or exists (select 1 from public.characters ch where ch.id = map_tokens.character_id and ch.owner = (select auth.uid()))
    )
  );

alter policy "The table sees the templates, secret ones only the DM" on public.map_templates
  using (
    (select public.can_see_map(campaign_id))
    and (not secret or exists (select 1 from public.campaigns c where c.id = map_templates.campaign_id and c.dm = (select auth.uid())))
  );
