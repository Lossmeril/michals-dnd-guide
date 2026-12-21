-- The map at the table, three additions:
-- 1. Who moves tokens (campaigns.map_moves): everyone moves any token (all),
--    players move only their own character (own), or only the DM (none).
-- 2. A token's speed, in squares (1 m each), for its movement reach.
-- 3. Templates: spell areas laid on the map (a circle, a cone, a line, a
--    square), per campaign and map, live for everyone. Anyone at the table lays
--    them; the one who laid it, or the DM, moves and removes it. The DM can lay
--    a secret one that only they see.

alter table public.campaigns
  add column map_moves text not null default 'all' check (map_moves in ('all', 'own', 'none'));

alter table public.map_tokens
  add column speed real not null default 6 check (speed between 0 and 60);

create or replace function public.move_map_token(p_token_id bigint, p_x real, p_y real)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign bigint;
  v_character bigint;
  v_dm uuid;
  v_moves text;
begin
  select t.campaign_id, t.character_id, c.dm, c.map_moves
    into v_campaign, v_character, v_dm, v_moves
    from public.map_tokens t
    join public.campaigns c on c.id = t.campaign_id
   where t.id = p_token_id;
  if v_campaign is null or not public.is_campaign_member(v_campaign) then
    raise exception 'No such token at your table';
  end if;

  if v_dm is distinct from (select auth.uid()) then
    if v_moves = 'none' then
      raise exception 'The DM has locked the tokens';
    elsif v_moves = 'own' and not exists (
      select 1 from public.characters ch where ch.id = v_character and ch.owner = (select auth.uid())
    ) then
      raise exception 'You can only move your own character';
    end if;
  end if;

  update public.map_tokens set x = p_x, y = p_y where id = p_token_id;
end;
$$;

create table public.map_templates (
  id bigint generated always as identity primary key,
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  map_id bigint not null references public.maps (id) on delete cascade,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  shape text not null check (shape in ('circle', 'cone', 'line', 'square')),
  -- The origin (a circle's or square's centre, a cone's or line's tip), in the map picture's pixels
  x real not null,
  y real not null,
  -- Where it points, in radians (cones, lines and squares)
  angle real not null default 0,
  -- In squares: a circle's radius, a cone's or line's length, a square's side
  size real not null check (size between 0.5 and 200),
  -- A line's width, in squares
  width real not null default 1 check (width between 0.5 and 50),
  color text not null default '#f97316' check (color ~ '^#[0-9a-fA-F]{6}$'),
  label text check (char_length(label) <= 60),
  -- Only the DM sees it
  secret boolean not null default false,
  created_at timestamptz not null default now()
);

create index map_templates_campaign_map_idx on public.map_templates (campaign_id, map_id);
create index map_templates_map_idx on public.map_templates (map_id);
create index map_templates_owner_idx on public.map_templates (owner);

alter table public.map_templates enable row level security;

create policy "The table sees the templates, secret ones only the DM"
  on public.map_templates for select to authenticated
  using (
    (select public.is_campaign_member(campaign_id))
    and (not secret or exists (select 1 from public.campaigns c where c.id = map_templates.campaign_id and c.dm = (select auth.uid())))
  );

create policy "Anyone at the table lays templates; only the DM secret ones"
  on public.map_templates for insert to authenticated
  with check (
    owner = (select auth.uid())
    and (select public.is_campaign_member(campaign_id))
    and (not secret or exists (select 1 from public.campaigns c where c.id = map_templates.campaign_id and c.dm = (select auth.uid())))
  );

create policy "Whoever laid it, or the DM, changes a template"
  on public.map_templates for update to authenticated
  using (
    owner = (select auth.uid())
    or exists (select 1 from public.campaigns c where c.id = map_templates.campaign_id and c.dm = (select auth.uid()))
  )
  with check (
    (select public.is_campaign_member(campaign_id))
    and (not secret or exists (select 1 from public.campaigns c where c.id = map_templates.campaign_id and c.dm = (select auth.uid())))
  );

create policy "Whoever laid it, or the DM, removes a template"
  on public.map_templates for delete to authenticated
  using (
    owner = (select auth.uid())
    or exists (select 1 from public.campaigns c where c.id = map_templates.campaign_id and c.dm = (select auth.uid()))
  );

alter table public.map_templates replica identity full;
alter publication supabase_realtime add table public.map_templates;
