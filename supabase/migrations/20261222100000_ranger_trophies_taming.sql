-- Ranger skills (2026-12-22): Trophies folds into Ranger knowledge, and
-- Monster taming stops at Medium monsters; riding and taming bigger ones
-- (wyverns, griffins, dragons) is left to the Ravager.

delete from skills where id = 31;

update skills set description = 'Understanding of monsters, their habits, habitats, strengths and weaknesses, estimating their health and level. Taking trophies from defeated monsters, understanding their significance, preparing and preserving them, understanding their medicinal and alchemical purposes, estimating their values.

|cs|

Porozumění netvorům, jejich zvykům, doupatům, silným a slabým stránkám, odhad jejich zdraví a síly. Získávání trofejí z poražených netvorů, porozumění jejich významu, jejich preparace a uchování, znalost jejich léčebného a alchymistického využití, odhad jejich ceny.'
where id = 33;

update skills set description = 'Taming and controlling monsters up to **Medium** size (a giant wolf, a drowner, a basilisk), understanding their behaviour and needs, training and commands, using them for tasks, as guards and as companions in a fight. A Medium monster can''t carry a rider; riding and taming bigger monsters (wyverns, griffins, dragons) is for the mighty Ravager.

|cs|

Krocení a ovládání netvorů nanejvýš **střední** velikosti (obří vlk, utopenec, bazilišek), porozumění jejich chování a potřebám, výcvik a povely, využití k úkolům, jako stráže a jako pomocníků v boji. Střední netvor jezdce neunese; jízda na větších netvorech (wyvernách, gryfech, dracích) a jejich krocení patří mocnému Ničiteli.'
where id = 34;

update skills set sort = sort - 1 where class_id = 'ranger' and sort > 1;
