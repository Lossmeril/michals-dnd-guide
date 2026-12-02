-- Monster lore (Ranger) and Old school (Witcher) go too
insert into backup.character_perks_20261202 select * from public.character_perks where perk_id in ('monster-lore', 'old-school');
insert into backup.perks_20261202 select * from public.perks where id in ('monster-lore', 'old-school');
delete from public.character_perks where perk_id in ('monster-lore', 'old-school');
delete from public.perks where id in ('monster-lore', 'old-school');
