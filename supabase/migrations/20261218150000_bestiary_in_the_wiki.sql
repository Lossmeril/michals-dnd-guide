-- The admin bestiary writes into the wiki, so a creature isn't written twice
-- (2026-12-18). One adventure holds the bestiary (Svět); saving a creature in
-- /admin/bestiary puts its Czech name, text, picture and stat block into its
-- own entry there, made on the first save. The DM still decides in the wiki
-- who knows the entry; its text is edited only in the bestiary.

alter table public.adventures
  add column holds_bestiary boolean not null default false;
create unique index adventures_one_bestiary_idx
  on public.adventures (holds_bestiary) where holds_bestiary;

alter table public.creatures
  add column wiki_entry_id bigint unique
    references public.wiki_entries (id) on delete set null;

-- A creature taken out of the bestiary takes its entry with it
create or replace function public.delete_creature_wiki_entry()
returns trigger
language plpgsql security definer
set search_path to ''
as $$
begin
  if old.wiki_entry_id is not null then
    delete from public.wiki_entries where id = old.wiki_entry_id;
  end if;
  return old;
end;
$$;
revoke execute on function public.delete_creature_wiki_entry() from public, anon, authenticated;

create trigger creatures_delete_wiki_entry after delete on public.creatures
  for each row execute function public.delete_creature_wiki_entry();

-- Svět holds the bestiary; the familiar written into both on 2026-12-18 is
-- one creature from now on
update public.adventures set holds_bestiary = true where id = 3 and name = 'Svět';
update public.creatures set wiki_entry_id = 24 where id = 'familiar';
