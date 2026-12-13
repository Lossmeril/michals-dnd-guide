-- A stat block in play at the DM's table: Body lost, Soul, Charisma and Fate
-- spent, abilities used this round. One row per campaign and entry, the DM's
-- only (2026-12-13).

create table public.wiki_stat_states (
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  entry_id bigint not null references public.wiki_entries (id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (campaign_id, entry_id)
);
create trigger wiki_stat_states_updated_at before update on public.wiki_stat_states
  for each row execute function public.set_updated_at();
alter table public.wiki_stat_states enable row level security;
create policy "Stat block states: the DM only" on public.wiki_stat_states for all to authenticated
  using ((select public.runs_entry_at(entry_id, campaign_id)))
  with check ((select public.runs_entry_at(entry_id, campaign_id)));
