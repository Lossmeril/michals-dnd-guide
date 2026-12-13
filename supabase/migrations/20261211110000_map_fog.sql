-- Fog of war, per campaign and map: whether it's on, the DM's brush strokes
-- (reveal or hide, in order; lib/rules/fog.ts) and the party's sight (on or
-- off, and how far, in squares; cut short by the map's walls). Everyone at
-- the table reads it; only the DM changes it.

create table public.map_fog (
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  map_id bigint not null references public.maps (id) on delete cascade,
  enabled boolean not null default true,
  vision boolean not null default false,
  vision_radius real not null default 6 check (vision_radius between 0.5 and 100),
  ops jsonb not null default '[]'::jsonb check (jsonb_typeof(ops) = 'array' and octet_length(ops::text) < 2000000),
  updated_at timestamptz not null default now(),
  primary key (campaign_id, map_id)
);

create index map_fog_map_idx on public.map_fog (map_id);

create trigger map_fog_updated_at before update on public.map_fog
  for each row execute function public.set_updated_at();

alter table public.map_fog enable row level security;

create policy "The table sees the fog"
  on public.map_fog for select to authenticated
  using ((select public.is_campaign_member(campaign_id)));

create policy "The DM lays the fog"
  on public.map_fog for insert to authenticated
  with check (exists (select 1 from public.campaigns c where c.id = map_fog.campaign_id and c.dm = (select auth.uid())));

create policy "The DM changes the fog"
  on public.map_fog for update to authenticated
  using (exists (select 1 from public.campaigns c where c.id = map_fog.campaign_id and c.dm = (select auth.uid())))
  with check (exists (select 1 from public.campaigns c where c.id = map_fog.campaign_id and c.dm = (select auth.uid())));

create policy "The DM lifts the fog"
  on public.map_fog for delete to authenticated
  using (exists (select 1 from public.campaigns c where c.id = map_fog.campaign_id and c.dm = (select auth.uid())));

alter table public.map_fog replica identity full;
alter publication supabase_realtime add table public.map_fog;
