-- The table's roll log: every roll made in a campaign, for everyone at the
-- table to see, live. The DM can roll behind the screen (hidden): only the
-- DM sees those. Anyone in the campaign rolls; only the DM clears the log.

create table public.campaign_rolls (
  id bigint generated always as identity primary key,
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  roller uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The character it was rolled for; none for the DM's own rolls
  character_id bigint references public.characters (id) on delete set null,
  -- Who rolled, as shown in the log: the character's name, or "DM"
  who text not null check (char_length(who) between 1 and 80),
  -- What was rolled, e.g. "Acrobatics" or "Longsword: damage"
  label text check (char_length(label) <= 200),
  -- The dice, the bonus, the total and what it means (lib/rules/dice.ts)
  result jsonb not null,
  -- Behind the DM's screen: only the DM sees it
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create index campaign_rolls_campaign_idx on public.campaign_rolls (campaign_id, created_at desc);

alter table public.campaign_rolls enable row level security;

create policy "The table reads the rolls"
  on public.campaign_rolls for select to authenticated
  using (
    (select public.is_campaign_member(campaign_id))
    and (
      not hidden
      or roller = (select auth.uid())
      or exists (select 1 from public.campaigns c where c.id = campaign_rolls.campaign_id and c.dm = (select auth.uid()))
    )
  );

create policy "Anyone at the table rolls; only the DM in secret"
  on public.campaign_rolls for insert to authenticated
  with check (
    roller = (select auth.uid())
    and (select public.is_campaign_member(campaign_id))
    -- A player rolls for their own character; the DM for anyone, or none
    and (
      exists (select 1 from public.campaigns c where c.id = campaign_rolls.campaign_id and c.dm = (select auth.uid()))
      or (character_id is not null and not hidden and (select public.owns_seat(campaign_id, character_id)))
    )
  );

create policy "The DM clears the log"
  on public.campaign_rolls for delete to authenticated
  using (exists (select 1 from public.campaigns c where c.id = campaign_rolls.campaign_id and c.dm = (select auth.uid())));

-- Live, for everyone at the table (Realtime sends a row only to those who can
-- read it); whole rows, so the DM's clearing reaches the filtered listeners
alter table public.campaign_rolls replica identity full;
alter publication supabase_realtime add table public.campaign_rolls;
