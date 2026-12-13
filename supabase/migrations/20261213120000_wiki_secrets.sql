-- The wiki, for parties: hidden portions of an entry, revealed per campaign;
-- what one party knows of an entry (its own story with it); and a stat block
-- only the DM sees (2026-12-13).
--
-- An entry's text keeps an empty placeholder (:::secret {#id} … :::) where a
-- hidden portion goes, and the portion's text lives in wiki_secrets, so the
-- database never sends a party what it hasn't learned. Revealing is per
-- campaign: everyone at that table learns it at once.

create table public.wiki_secrets (
  entry_id bigint not null references public.wiki_entries (id) on delete cascade,
  id text not null check (id ~ '^[a-z0-9]{4,32}$'),
  body text not null default '',
  primary key (entry_id, id)
);

create table public.wiki_reveals (
  entry_id bigint not null,
  secret_id text not null,
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (entry_id, secret_id, campaign_id),
  foreign key (entry_id, secret_id) references public.wiki_secrets (entry_id, id) on delete cascade
);
-- Also straight to the entry, so an entry can be read with its reveals
alter table public.wiki_reveals add constraint wiki_reveals_entry_id_fkey
  foreign key (entry_id) references public.wiki_entries (id) on delete cascade;
create index wiki_reveals_campaign_idx on public.wiki_reveals (campaign_id);

create table public.wiki_party_notes (
  entry_id bigint not null references public.wiki_entries (id) on delete cascade,
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  body text not null default '',
  updated_at timestamptz not null default now(),
  primary key (entry_id, campaign_id)
);
create index wiki_party_notes_campaign_idx on public.wiki_party_notes (campaign_id);
create trigger wiki_party_notes_updated_at before update on public.wiki_party_notes
  for each row execute function public.set_updated_at();

create table public.wiki_stat_blocks (
  entry_id bigint primary key references public.wiki_entries (id) on delete cascade,
  -- The rulebook's npc lines (name:, body:, ## Actions …)
  body text not null default '',
  updated_at timestamptz not null default now()
);
create trigger wiki_stat_blocks_updated_at before update on public.wiki_stat_blocks
  for each row execute function public.set_updated_at();

/** The entry's adventure is the user's to run */
create or replace function public.runs_entry(eid bigint)
returns boolean
language sql stable security definer
set search_path to ''
as $$
  select exists (select 1 from public.wiki_entries e where e.id = eid and public.runs_adventure(e.adventure_id));
$$;

/** The entry's DM, sharing it with a campaign they run (or an admin) */
create or replace function public.runs_entry_at(eid bigint, cid bigint)
returns boolean
language sql stable security definer
set search_path to ''
as $$
  select public.runs_entry(eid)
    and (exists (select 1 from public.campaigns c where c.id = cid and c.dm = (select auth.uid()))
         or coalesce(public.is_admin(), false));
$$;

revoke execute on function public.runs_entry(bigint) from public, anon;
revoke execute on function public.runs_entry_at(bigint, bigint) from public, anon;
grant execute on function public.runs_entry(bigint) to authenticated;
grant execute on function public.runs_entry_at(bigint, bigint) to authenticated;

alter table public.wiki_secrets enable row level security;
alter table public.wiki_reveals enable row level security;
alter table public.wiki_party_notes enable row level security;
alter table public.wiki_stat_blocks enable row level security;

-- Hidden portions: the DM, and anyone at a table where the portion is revealed and the entry is known
create policy "Secrets: the DM, and tables that learned them"
  on public.wiki_secrets for select to authenticated
  using (
    (select public.runs_entry(entry_id))
    or exists (
      select 1 from public.wiki_reveals r
      where r.entry_id = wiki_secrets.entry_id and r.secret_id = wiki_secrets.id
        and public.is_campaign_member(r.campaign_id)
        and public.can_read_wiki_entry(r.entry_id)
    )
  );
create policy "The DM writes secrets" on public.wiki_secrets for insert to authenticated
  with check ((select public.runs_entry(entry_id)));
create policy "The DM changes secrets" on public.wiki_secrets for update to authenticated
  using ((select public.runs_entry(entry_id))) with check ((select public.runs_entry(entry_id)));
create policy "The DM removes secrets" on public.wiki_secrets for delete to authenticated
  using ((select public.runs_entry(entry_id)));

-- Which portions a table has learned: the table and the DM
create policy "Reveals: the table and the DM"
  on public.wiki_reveals for select to authenticated
  using ((select public.is_campaign_member(campaign_id)) or (select public.runs_entry(entry_id)));
create policy "The DM reveals" on public.wiki_reveals for insert to authenticated
  with check ((select public.runs_entry_at(entry_id, campaign_id)));
create policy "The DM hides again" on public.wiki_reveals for delete to authenticated
  using ((select public.runs_entry_at(entry_id, campaign_id)));

-- A party's own knowledge of an entry: the table, once it knows the entry, and the DM
create policy "Party notes: the table and the DM"
  on public.wiki_party_notes for select to authenticated
  using (
    (select public.runs_entry(entry_id))
    or ((select public.is_campaign_member(campaign_id)) and (select public.can_read_wiki_entry(entry_id)))
  );
create policy "The DM writes party notes" on public.wiki_party_notes for insert to authenticated
  with check ((select public.runs_entry_at(entry_id, campaign_id)));
create policy "The DM changes party notes" on public.wiki_party_notes for update to authenticated
  using ((select public.runs_entry_at(entry_id, campaign_id)))
  with check ((select public.runs_entry_at(entry_id, campaign_id)));
create policy "The DM removes party notes" on public.wiki_party_notes for delete to authenticated
  using ((select public.runs_entry_at(entry_id, campaign_id)));

-- Stat blocks: the DM only, always
create policy "Stat blocks: the DM only"
  on public.wiki_stat_blocks for all to authenticated
  using ((select public.runs_entry(entry_id)))
  with check ((select public.runs_entry(entry_id)));

-- Live: a portion revealed, a party note written
alter table public.wiki_reveals replica identity full;
alter publication supabase_realtime add table public.wiki_reveals;
alter publication supabase_realtime add table public.wiki_party_notes;
alter publication supabase_realtime add table public.wiki_secrets;
