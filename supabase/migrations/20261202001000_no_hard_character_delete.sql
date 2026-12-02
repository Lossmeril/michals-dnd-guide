-- Apply once the app that calls delete_character is deployed: the old one deletes rows directly.
drop policy "Owners can delete characters" on public.characters;
