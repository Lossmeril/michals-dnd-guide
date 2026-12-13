-- Journal notes are read by everyone in the campaign (2026-12-13), so any
-- player can lay any note on the table as an applet. Only the owner still
-- writes, changes and deletes them.

drop policy if exists "The owner and the DM read notes" on public.journal_notes;
create policy "The campaign reads notes" on public.journal_notes
  for select to authenticated
  using ((select public.is_campaign_member(campaign_id)));

drop policy if exists "The owner and the DM read note categories" on public.journal_note_categories;
create policy "The campaign reads note categories" on public.journal_note_categories
  for select to authenticated
  using ((select public.is_campaign_member(campaign_id)));
