-- Categories for the journal's notes: the player's own (a campaign, a
-- place, a person, anything), per character in a campaign. A note sits in
-- one or none; deleting a category leaves its notes without one. Same rights
-- as the notes: the owner writes, the DM reads.

create table public.journal_note_categories (
  id bigint generated always as identity primary key,
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  character_id bigint not null references public.characters (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create index journal_note_categories_seat_idx on public.journal_note_categories (campaign_id, character_id);

alter table public.journal_notes
  add column category_id bigint references public.journal_note_categories (id) on delete set null;

alter table public.journal_note_categories enable row level security;

create policy "The owner and the DM read note categories"
  on public.journal_note_categories for select to authenticated
  using (
    (select public.owns_seat(campaign_id, character_id))
    or exists (
      select 1 from public.campaigns c
      where c.id = journal_note_categories.campaign_id and c.dm = (select auth.uid())
    )
  );

create policy "The owner adds note categories"
  on public.journal_note_categories for insert to authenticated
  with check ((select public.owns_seat(campaign_id, character_id)));

create policy "The owner renames note categories"
  on public.journal_note_categories for update to authenticated
  using ((select public.owns_seat(campaign_id, character_id)))
  with check ((select public.owns_seat(campaign_id, character_id)));

create policy "The owner deletes note categories"
  on public.journal_note_categories for delete to authenticated
  using ((select public.owns_seat(campaign_id, character_id)));

alter table public.journal_note_categories replica identity full;
alter publication supabase_realtime add table public.journal_note_categories;
