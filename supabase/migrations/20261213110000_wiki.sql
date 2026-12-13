-- The wiki: a DM's adventures (named stories, each with an icon), their
-- entries (a person, a place, a book…) and which characters know which entry.
-- The adventure's DM writes everything. A character's player reads what the
-- character knows, and so does everyone at a table where the character plays,
-- so an entry can lie on the table as an applet. Knowledge belongs to the
-- character, like the inventory: it travels with them across campaigns.

create type public.wiki_category as enum (
  'location', 'country', 'person', 'bestiary', 'item', 'custom', 'event', 'book'
);

create table public.adventures (
  id bigint generated always as identity primary key,
  dm uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  -- A small picture shown beside every entry (a coat of arms, a symbol)
  icon_url text check (char_length(icon_url) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index adventures_dm_idx on public.adventures (dm);
create trigger adventures_updated_at before update on public.adventures
  for each row execute function public.set_updated_at();

create table public.wiki_entries (
  id bigint generated always as identity primary key,
  adventure_id bigint not null references public.adventures (id) on delete cascade,
  category public.wiki_category not null,
  title text not null check (char_length(title) between 1 and 200),
  -- A portrait or picture at the top of the entry
  image_url text check (char_length(image_url) <= 1000),
  -- Markdown, as the rich text editor writes it
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index wiki_entries_adventure_idx on public.wiki_entries (adventure_id);
create trigger wiki_entries_updated_at before update on public.wiki_entries
  for each row execute function public.set_updated_at();

create table public.wiki_knowledge (
  entry_id bigint not null references public.wiki_entries (id) on delete cascade,
  character_id bigint not null references public.characters (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (entry_id, character_id)
);
create index wiki_knowledge_character_idx on public.wiki_knowledge (character_id);

-- Who reads what ----------------------------------------------------------------

/** The adventure's DM, or an admin */
create or replace function public.runs_adventure(aid bigint)
returns boolean
language sql stable security definer
set search_path to ''
as $$
  select exists (select 1 from public.adventures a where a.id = aid and a.dm = (select auth.uid()))
    or coalesce((select public.is_admin()), false);
$$;

/** A character's knowledge is read by its player and by everyone at a table where it plays */
create or replace function public.sees_character_knowledge(cid bigint)
returns boolean
language sql stable security definer
set search_path to ''
as $$
  select exists (select 1 from public.characters c where c.id = cid and c.owner = (select auth.uid()))
    or exists (
      select 1 from public.campaign_players cp
      where cp.character_id = cid and public.is_campaign_member(cp.campaign_id)
    );
$$;

/** An entry: its adventure's DM, or anyone who sees a character that knows it */
create or replace function public.can_read_wiki_entry(eid bigint)
returns boolean
language sql stable security definer
set search_path to ''
as $$
  select exists (select 1 from public.wiki_entries e where e.id = eid and public.runs_adventure(e.adventure_id))
    or exists (
      select 1 from public.wiki_knowledge k
      where k.entry_id = eid and public.sees_character_knowledge(k.character_id)
    );
$$;

revoke execute on function public.runs_adventure(bigint) from public, anon;
revoke execute on function public.sees_character_knowledge(bigint) from public, anon;
revoke execute on function public.can_read_wiki_entry(bigint) from public, anon;
grant execute on function public.runs_adventure(bigint) to authenticated;
grant execute on function public.sees_character_knowledge(bigint) to authenticated;
grant execute on function public.can_read_wiki_entry(bigint) to authenticated;

alter table public.adventures enable row level security;
alter table public.wiki_entries enable row level security;
alter table public.wiki_knowledge enable row level security;

create policy "Adventures: the DM, and whoever reads one of its entries"
  on public.adventures for select to authenticated
  using (
    (select public.runs_adventure(id))
    or exists (select 1 from public.wiki_entries e where e.adventure_id = adventures.id and public.can_read_wiki_entry(e.id))
  );
create policy "DMs start adventures"
  on public.adventures for insert to authenticated
  with check (dm = (select auth.uid()) and (select public.my_role()) in ('dm', 'admin'));
create policy "The DM changes an adventure"
  on public.adventures for update to authenticated
  using ((select public.runs_adventure(id)))
  with check ((select public.runs_adventure(id)));
create policy "The DM deletes an adventure"
  on public.adventures for delete to authenticated
  using ((select public.runs_adventure(id)));

create policy "Entries: who may read them"
  on public.wiki_entries for select to authenticated
  using ((select public.can_read_wiki_entry(id)));
create policy "The DM writes entries"
  on public.wiki_entries for insert to authenticated
  with check ((select public.runs_adventure(adventure_id)));
create policy "The DM changes entries"
  on public.wiki_entries for update to authenticated
  using ((select public.runs_adventure(adventure_id)))
  with check ((select public.runs_adventure(adventure_id)));
create policy "The DM deletes entries"
  on public.wiki_entries for delete to authenticated
  using ((select public.runs_adventure(adventure_id)));

create policy "Knowledge: the DM, the player, and the character's tables"
  on public.wiki_knowledge for select to authenticated
  using (
    (select public.sees_character_knowledge(character_id))
    or exists (select 1 from public.wiki_entries e where e.id = entry_id and public.runs_adventure(e.adventure_id))
  );
create policy "The DM shares an entry"
  on public.wiki_knowledge for insert to authenticated
  with check (exists (select 1 from public.wiki_entries e where e.id = entry_id and public.runs_adventure(e.adventure_id)));
create policy "The DM takes an entry back"
  on public.wiki_knowledge for delete to authenticated
  using (exists (select 1 from public.wiki_entries e where e.id = entry_id and public.runs_adventure(e.adventure_id)));

-- Live: an entry shared, changed or taken back shows in the journal at once
alter table public.wiki_knowledge replica identity full;
alter publication supabase_realtime add table public.wiki_knowledge;
alter publication supabase_realtime add table public.wiki_entries;
alter publication supabase_realtime add table public.adventures;

-- Pictures: icons and entry pictures, in the DM's own folder -----------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wiki', 'wiki', true, 5242880, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

create policy "wiki: own folder can be listed"
on storage.objects for select to authenticated
using (bucket_id = 'wiki' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "wiki: upload to own folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'wiki' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "wiki: delete from own folder"
on storage.objects for delete to authenticated
using (bucket_id = 'wiki' and (storage.foldername(name))[1] = (select auth.uid())::text);
