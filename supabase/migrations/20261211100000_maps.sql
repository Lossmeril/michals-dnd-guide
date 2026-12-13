-- Maps for the table. Each DM keeps a library of maps in folders: a picture,
-- its grid (size, offset, shown or not) and walls drawn over it (for fog of
-- war and sight later). A campaign shows one map at a time (campaigns.map_id);
-- tokens lie on it, and everyone at the table can move them.

-- The library -----------------------------------------------------------------

create table public.map_folders (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create index map_folders_owner_idx on public.map_folders (owner);

create table public.maps (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  folder_id bigint references public.map_folders (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  -- In the public `maps` bucket: <owner>/<uuid>.webp
  image_path text not null,
  -- The picture's size in pixels; every position on the map is in these pixels
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  -- One square, and where the grid starts, in the picture's pixels
  grid_size real not null default 70 check (grid_size between 8 and 1000),
  grid_x real not null default 0,
  grid_y real not null default 0,
  -- Off when the picture has a grid of its own
  grid_shown boolean not null default true,
  -- Wall segments: [[x1, y1, x2, y2], …] in the picture's pixels
  walls jsonb not null default '[]'::jsonb check (jsonb_typeof(walls) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index maps_owner_idx on public.maps (owner);
create index maps_folder_idx on public.maps (folder_id);

create trigger maps_updated_at before update on public.maps
  for each row execute function public.set_updated_at();

-- The map a campaign shows; only its DM changes it (campaign policies)
alter table public.campaigns add column map_id bigint references public.maps (id) on delete set null;
create index campaigns_map_idx on public.campaigns (map_id);

alter table public.map_folders enable row level security;
alter table public.maps enable row level security;

create policy "Owners keep their map folders"
  on public.map_folders for all to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()));

create policy "Owners read their maps; a campaign reads the one it shows"
  on public.maps for select to authenticated
  using (
    owner = (select auth.uid())
    or exists (
      select 1 from public.campaigns c
      where c.map_id = maps.id and (select public.is_campaign_member(c.id))
    )
  );

create policy "Owners add maps"
  on public.maps for insert to authenticated
  with check (
    owner = (select auth.uid())
    and (folder_id is null or exists (select 1 from public.map_folders f where f.id = folder_id and f.owner = (select auth.uid())))
  );

create policy "Owners change their maps"
  on public.maps for update to authenticated
  using (owner = (select auth.uid()))
  with check (
    owner = (select auth.uid())
    and (folder_id is null or exists (select 1 from public.map_folders f where f.id = folder_id and f.owner = (select auth.uid())))
  );

create policy "Owners delete their maps"
  on public.maps for delete to authenticated
  using (owner = (select auth.uid()));

-- Tokens ----------------------------------------------------------------------

create table public.map_tokens (
  id bigint generated always as identity primary key,
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  map_id bigint not null references public.maps (id) on delete cascade,
  -- A player character's token; none for the DM's creatures
  character_id bigint references public.characters (id) on delete cascade,
  kind text not null default 'enemy' check (kind in ('character', 'enemy', 'neutral')),
  name text not null check (char_length(name) between 1 and 80),
  image_url text check (char_length(image_url) <= 1000),
  color text not null default '#dc2626' check (color ~ '^#[0-9a-fA-F]{6}$'),
  -- Its centre, in the map picture's pixels
  x real not null,
  y real not null,
  -- How many squares across
  size real not null default 1 check (size between 0.25 and 8),
  created_at timestamptz not null default now()
);

create index map_tokens_campaign_map_idx on public.map_tokens (campaign_id, map_id);
create index map_tokens_map_idx on public.map_tokens (map_id);
create index map_tokens_character_idx on public.map_tokens (character_id);

alter table public.map_tokens enable row level security;

create policy "The table sees the tokens"
  on public.map_tokens for select to authenticated
  using ((select public.is_campaign_member(campaign_id)));

create policy "The DM lays tokens"
  on public.map_tokens for insert to authenticated
  with check (
    exists (select 1 from public.campaigns c where c.id = map_tokens.campaign_id and c.dm = (select auth.uid()))
  );

create policy "The DM changes tokens"
  on public.map_tokens for update to authenticated
  using (exists (select 1 from public.campaigns c where c.id = map_tokens.campaign_id and c.dm = (select auth.uid())))
  with check (exists (select 1 from public.campaigns c where c.id = map_tokens.campaign_id and c.dm = (select auth.uid())));

create policy "The DM removes tokens"
  on public.map_tokens for delete to authenticated
  using (exists (select 1 from public.campaigns c where c.id = map_tokens.campaign_id and c.dm = (select auth.uid())));

-- Everyone at the table moves tokens, and only moves them
create or replace function public.move_map_token(p_token_id bigint, p_x real, p_y real)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.map_tokens t
  set x = p_x, y = p_y
  where t.id = p_token_id and public.is_campaign_member(t.campaign_id);
  if not found then
    raise exception 'No such token at your table';
  end if;
end;
$$;

revoke execute on function public.move_map_token(bigint, real, real) from public, anon;
grant execute on function public.move_map_token(bigint, real, real) to authenticated;

-- Live: tokens moving, the DM's grid and walls, and which map is shown
alter table public.map_tokens replica identity full;
alter publication supabase_realtime add table public.map_tokens;
alter publication supabase_realtime add table public.maps;
alter publication supabase_realtime add table public.campaigns;

-- Pictures ----------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('maps', 'maps', true, 10485760, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

create policy "maps: own folder can be listed"
on storage.objects for select to authenticated
using (bucket_id = 'maps' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "maps: upload to own folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'maps' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "maps: delete from own folder"
on storage.objects for delete to authenticated
using (bucket_id = 'maps' and (storage.foldername(name))[1] = (select auth.uid())::text);
