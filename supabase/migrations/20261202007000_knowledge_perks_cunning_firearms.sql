-- Advantage perks on knowledge alone are gone (bundled ones stay). Who had one is kept in backup.
create table if not exists backup.character_perks_20261202 as
  select * from public.character_perks where perk_id in ('know-your-steel', 'learned', 'old-campaigner');
alter table backup.character_perks_20261202 enable row level security;
create table if not exists backup.perks_20261202 as
  select * from public.perks where id in ('know-your-steel', 'learned', 'old-campaigner');
alter table backup.perks_20261202 enable row level security;
delete from public.character_perks where perk_id in ('know-your-steel', 'learned', 'old-campaigner');
delete from public.perks where id in ('know-your-steel', 'learned', 'old-campaigner');

-- Quick loader needs a skill check
update public.perks set description =
$t$You can reload a firearm as a bonus action, with a **Firearms** skill check. If you fail and don't avert it, the firearm isn't loaded. Only in settings with firearms. |cs| Střelnou zbraň můžeš nabít bonusovou akcí, se zkouškou **Střelných zbraní**. Když neuspěješ a neodvrátíš to, zbraň není nabitá. Jen ve světech se střelnými zbraněmi.$t$
where id = 'quick-loader';

-- Horses fall under beasts
update public.rulebook_pages set content = replace(replace(replace(replace(replace(replace(content,
 'The perk *Quick loader* makes it a bonus action.', 'The perk *Quick loader* makes it a bonus action with a skill check.'),
 'S perkem *Rychlé nabíjení* stačí bonusová akce.', 'S perkem *Rychlé nabíjení* stačí bonusová akce se zkouškou.'),
 'Take **1d6 :charisma damage**, with no roll |', 'Take **1d6 :charisma damage**, with no roll. At 0 they panic: a horse bolts with its rider |'),
 'Dostanou **1k6 zranění :charisma[Vlivu]**, bez hodu |', 'Dostanou **1k6 zranění :charisma[Vlivu]**, bez hodu. Při 0 zpanikaří: kůň se splaší i s jezdcem |'),
 E'| **Horses** | Take no damage. From the second shot of the fight, the rider makes a skill check (*Animal handling* or *Mounted combat*) after each shot. On a failure, the horse panics and bolts |\n', ''),
 E'| **Koně** | Zranění nedostanou. Od druhého výstřelu v boji si jezdec po každém výstřelu hodí zkoušku (*Zacházení se zvířaty* nebo *Jízdní boj*). Při neúspěchu kůň zpanikaří a splaší se |\n', '')
where slug = 'weapons';

-- Cunning can disengage
update public.rulebook_pages set content = replace(replace(replace(replace(replace(replace(content,
 'The target is knocked prone, or in close combat grappled or pushed in any direction. |', 'The target is knocked prone, or in close combat grappled or pushed in any direction. Or you [disengage](combat). |'),
 'grappled, or pushed in any direction as a bonus action |', 'grappled, or pushed in any direction, or you disengage, as a bonus action |'),
 'A thrown knife or an arrow can knock someone over, but it can''t grab or shove them.', 'A thrown knife or an arrow can knock someone over, but it can''t grab or shove them. Or you **disengage**: for the rest of your turn, you move away without giving anyone a free attack.'),
 'nebo v boji zblízka chycen či odstrčen libovolným směrem. |', 'nebo v boji zblízka chycen či odstrčen libovolným směrem. Nebo se [odpoutáš](combat). |'),
 'Cíl je bonusovou akcí sražen k zemi, chycen nebo odstrčen libovolným směrem |', 'Cíl je bonusovou akcí sražen k zemi, chycen nebo odstrčen libovolným směrem, nebo se odpoutáš |'),
 'ale chytit ani strčit ho nedokáže.', 'ale chytit ani strčit ho nedokáže. Nebo se **odpoutáš**: do konce tahu se vzdálíš, aniž by kdokoli dostal volný útok.')
where slug = 'manoeuvres';
update public.rulebook_pages set content = replace(replace(content,
 'The character can''t knock prone, grapple or push, and', 'The character can''t use Cunning (knock prone, grapple, push or disengage with it), and'),
 'Postava nemůže srazit k zemi, chytit ani odstrčit a', 'Postava nemůže použít Lstivě (srazit jím k zemi, chytit, odstrčit ani se odpoutat) a')
where slug = 'conditions';
update public.perks set description = replace(replace(replace(replace(description,
 'instead of prone, grapple or push', 'instead of its usual effects'),
 'instead of knocking the target prone, grappling or pushing it', 'instead of its usual effects'),
 'cíl místo povalení, chvatu nebo odstrčení', 'cíl místo obvyklých účinků'),
 'cíli místo povalení, chvatu nebo odstrčení', 'cíli místo obvyklých účinků')
where id in ('dirty-tricks', 'fast-hands', 'stunning-strike');
