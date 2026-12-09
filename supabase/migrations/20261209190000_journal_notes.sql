-- The journal's Notes: a player's own notes for their character in one
-- campaign, each a title and a Markdown body. The character's owner writes
-- them while the character is put forward there; the campaign's DM can read
-- them (they open the journal too); other players can't see them.

-- The character's owner, seated with it in the campaign
create or replace function public.owns_seat(p_campaign_id bigint, p_character_id bigint)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1
    from public.campaign_players cp
    join public.characters ch on ch.id = cp.character_id
    where cp.campaign_id = p_campaign_id
      and cp.character_id = p_character_id
      and ch.owner = (select auth.uid())
  );
$$;

create table public.journal_notes (
  id bigint generated always as identity primary key,
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  character_id bigint not null references public.characters (id) on delete cascade,
  title text not null default '' check (char_length(title) <= 200),
  -- Markdown, written in the journal's editor
  body text not null default '' check (char_length(body) <= 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index journal_notes_seat_idx on public.journal_notes (campaign_id, character_id);

create trigger journal_notes_updated_at
  before update on public.journal_notes
  for each row execute function public.set_updated_at();

alter table public.journal_notes enable row level security;

create policy "The owner and the DM read notes"
  on public.journal_notes for select to authenticated
  using (
    (select public.owns_seat(campaign_id, character_id))
    or exists (
      select 1 from public.campaigns c
      where c.id = journal_notes.campaign_id and c.dm = (select auth.uid())
    )
  );

create policy "The owner writes notes"
  on public.journal_notes for insert to authenticated
  with check ((select public.owns_seat(campaign_id, character_id)));

create policy "The owner changes notes"
  on public.journal_notes for update to authenticated
  using ((select public.owns_seat(campaign_id, character_id)))
  with check ((select public.owns_seat(campaign_id, character_id)));

create policy "The owner deletes notes"
  on public.journal_notes for delete to authenticated
  using ((select public.owns_seat(campaign_id, character_id)));

revoke execute on function public.owns_seat(bigint, bigint) from public, anon;

-- Live for the DM watching; whole rows, so deletes can be filtered too
alter table public.journal_notes replica identity full;
alter publication supabase_realtime add table public.journal_notes;
