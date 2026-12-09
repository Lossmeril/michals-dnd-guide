-- Live updates for play: what the DM changes shows on the player's screen
-- and the other way round. Realtime sends a row only to those who can see it.
alter publication supabase_realtime add table
  public.character_play_state,
  public.character_items,
  public.characters;

-- Deletions carry the whole old row, so a client can tell whose item went
alter table public.character_items replica identity full;
