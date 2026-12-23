-- Live map: tokens and templates in motion and fog strokes being painted are
-- sent as Realtime broadcast messages on a private channel per campaign
-- ("map-live:<campaign id>"), never stored. Only people at the table can join.
-- And a token the DM marks with "sight" lifts the fog round it like a
-- player character's (an NPC ally with a torch, a familiar scouting ahead).

alter table public.map_tokens add column sight boolean not null default false;

create policy "The table hears the live map"
  on realtime.messages for select to authenticated
  using (
    realtime.topic() like 'map-live:%'
    and (select public.is_campaign_member(split_part(realtime.topic(), ':', 2)::bigint))
  );

create policy "The table sends on the live map"
  on realtime.messages for insert to authenticated
  with check (
    realtime.topic() like 'map-live:%'
    and (select public.is_campaign_member(split_part(realtime.topic(), ':', 2)::bigint))
  );
