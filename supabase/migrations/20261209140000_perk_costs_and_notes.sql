-- Perks as in the book: Scars as a price, more than one price, a casting
-- time, and DM tips and examples (a small portrait top-left, a large picture
-- in the footer). Text fields take "English |cs| Czech" like the rest.

alter type public.cost_resource add value if not exists 'body_scar';
alter type public.cost_resource add value if not exists 'soul_scar';
alter type public.cost_resource add value if not exists 'charisma_scar';

alter table public.perks
  -- Prices paid together with the main one: [{ "amount": 1, "resource": "soul_scar", "unit": null }]
  add column extra_costs jsonb not null default '[]',
  -- e.g. "1 action |cs| 1 akce", "15 minutes |cs| 15 minut"
  add column casting_time text,
  -- [{ "kind": "example" | "tip", "title", "text", "portrait", "image" }]
  add column notes jsonb not null default '[]';
