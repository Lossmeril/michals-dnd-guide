-- A new entry couldn't be read back in the statement that inserted it:
-- can_read_wiki_entry looks the entry up by its id, and inside the inserting
-- statement the new row isn't visible to it yet, so insert … returning (which
-- the editor uses) failed the select policy for the DM too (42501). The DM's
-- check now reads the row's own adventure_id.

drop policy if exists "Entries: who may read them" on public.wiki_entries;
create policy "Entries: who may read them" on public.wiki_entries
  for select to authenticated
  using (
    (select public.runs_adventure(adventure_id))
    or (select public.can_read_wiki_entry(id))
  );
