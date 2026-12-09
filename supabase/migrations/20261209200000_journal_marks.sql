-- Ink and stickers on the journal's pages: one row per page of a character's
-- book in one campaign, keyed by the page's key (its section and page id),
-- so a page that moves keeps its marks. The marks are strokes (pen and
-- highlighter) and stickers, in the page's own units. The character's owner
-- draws while the character is put forward there; the campaign's DM sees
-- them; other players don't.

create table public.journal_marks (
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  character_id bigint not null references public.characters (id) on delete cascade,
  page_key text not null check (char_length(page_key) <= 120),
  -- { strokes: [...], stickers: [...] }, read and checked by the app
  marks jsonb not null default '{}'::jsonb check (pg_column_size(marks) <= 600000),
  updated_at timestamptz not null default now(),
  primary key (campaign_id, character_id, page_key)
);

create trigger journal_marks_updated_at
  before update on public.journal_marks
  for each row execute function public.set_updated_at();

alter table public.journal_marks enable row level security;

create policy "The owner and the DM read marks"
  on public.journal_marks for select to authenticated
  using (
    (select public.owns_seat(campaign_id, character_id))
    or exists (
      select 1 from public.campaigns c
      where c.id = journal_marks.campaign_id and c.dm = (select auth.uid())
    )
  );

create policy "The owner adds marks"
  on public.journal_marks for insert to authenticated
  with check ((select public.owns_seat(campaign_id, character_id)));

create policy "The owner changes marks"
  on public.journal_marks for update to authenticated
  using ((select public.owns_seat(campaign_id, character_id)))
  with check ((select public.owns_seat(campaign_id, character_id)));

create policy "The owner clears marks"
  on public.journal_marks for delete to authenticated
  using ((select public.owns_seat(campaign_id, character_id)));

-- Live for the DM watching; whole rows, so deletes can be filtered too
alter table public.journal_marks replica identity full;
alter publication supabase_realtime add table public.journal_marks;
