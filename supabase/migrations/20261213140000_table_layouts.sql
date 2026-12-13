-- Each person's own table in a campaign: which applets lie where, the board's
-- scroll and zoom, the roll log's place. Kept on the account, so it follows
-- them to any device (2026-12-13; was a cookie).

create table public.table_layouts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  campaign_id bigint not null references public.campaigns (id) on delete cascade,
  layout jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, campaign_id)
);
create trigger table_layouts_updated_at before update on public.table_layouts
  for each row execute function public.set_updated_at();
alter table public.table_layouts enable row level security;
create policy "Table layouts: one's own" on public.table_layouts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select public.is_campaign_member(campaign_id)));
