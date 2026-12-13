-- Live updates of a seat's options, so the DM watching a player's journal
-- sees the cover as the player changes it. Realtime sends a row only to those
-- who can see it (the player and the campaign's members).
alter publication supabase_realtime add table public.campaign_players;
