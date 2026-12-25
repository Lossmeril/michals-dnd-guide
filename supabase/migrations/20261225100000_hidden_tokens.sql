-- Hidden tokens: a spy behind the curtain, a scout under the leaves. The DM
-- hides and shows a token; while hidden, only the DM and the player whose
-- character it is are sent it at all.

alter table public.map_tokens add column hidden boolean not null default false;

drop policy "The table sees the tokens" on public.map_tokens;
create policy "The table sees the tokens, hidden ones only the DM and their player"
  on public.map_tokens for select to authenticated
  using (
    (select public.is_campaign_member(campaign_id))
    and (
      not hidden
      or exists (select 1 from public.campaigns c where c.id = map_tokens.campaign_id and c.dm = (select auth.uid()))
      or exists (select 1 from public.characters ch where ch.id = map_tokens.character_id and ch.owner = (select auth.uid()))
    )
  );

-- As before, and a hidden token can't be moved by someone who can't see it
create or replace function public.move_map_token(p_token_id bigint, p_x real, p_y real)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign bigint;
  v_character bigint;
  v_hidden boolean;
  v_dm uuid;
  v_moves text;
  v_own boolean;
begin
  select t.campaign_id, t.character_id, t.hidden, c.dm, c.map_moves
    into v_campaign, v_character, v_hidden, v_dm, v_moves
    from public.map_tokens t
    join public.campaigns c on c.id = t.campaign_id
   where t.id = p_token_id;
  if v_campaign is null or not public.is_campaign_member(v_campaign) then
    raise exception 'No such token at your table';
  end if;

  if v_dm is distinct from (select auth.uid()) then
    v_own := exists (
      select 1 from public.characters ch where ch.id = v_character and ch.owner = (select auth.uid())
    );
    if v_hidden and not v_own then
      raise exception 'No such token at your table';
    elsif v_moves = 'none' then
      raise exception 'The DM has locked the tokens';
    elsif v_moves = 'own' and not v_own then
      raise exception 'You can only move your own character';
    end if;
  end if;

  update public.map_tokens set x = p_x, y = p_y where id = p_token_id;
end;
$$;
