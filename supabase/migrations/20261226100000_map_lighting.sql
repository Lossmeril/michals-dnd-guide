-- Lighting on the map (a prototype, optional): with it on, characters see lit
-- places as far as the party's sight reaches and the dark only as far as their
-- night vision. Kept with the fog, per campaign and map:
-- { on, outside, night, lights: [{ id, kind, x, y, r, on }] } (lib/rules/light.ts)

alter table public.map_fog
  add column light jsonb not null default '{}'::jsonb check (jsonb_typeof(light) = 'object');

-- A light a token carries: a torch or a lantern in someone's hand
alter table public.map_tokens
  add column light text check (light in ('torch', 'lantern'));
