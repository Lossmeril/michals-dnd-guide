-- The removed Training and Tradecraft perks' rules, folded into the leading
-- skills and the Units page's training (2026-12-21): companions and networks
-- train too, and each +1 also costs payments, as raising Bond does.

update skills set description = replace(description,
'battle tactics, orientation in battle.

|cs|',
'battle tactics, orientation in battle.

Training: a companion, unit or network you lead (fighting companions, fighting units, networks in high society) learns any skill you know. Each +1 takes a day of drill, a Combat leadership skill check and 5 payments (for a unit, ×5 per size step), and goes no higher than your level in that skill''s class or your Charisma pool.

|cs|') || '

Výcvik: pomocník, jednotka nebo síť, kterou vedeš (bojoví pomocníci, bojové jednotky, sítě ve vysoké společnosti), se naučí kteroukoli dovednost, kterou umíš. Každé +1 stojí den drilu, zkoušku Vedení v boji a 5 plateb (u jednotky ×5 za každý stupeň velikosti) a nepřesáhne tvou úroveň v povolání té dovednosti ani tvou zásobu Vlivu.'
where id = 29;

update skills set description = replace(description,
'supplies and logistics.

|cs|',
'supplies and logistics.

Training: a companion, unit or network you lead (companions outside combat, support units, spy and underworld networks) learns any skill you know. Each +1 takes a day of work together, a Leading people outside combat skill check and 5 payments (for a unit, ×5 per size step), and goes no higher than your level in that skill''s class or your Charisma pool.

|cs|') || '

Výcvik: pomocník, jednotka nebo síť, kterou vedeš (pomocníci mimo boj, podpůrné jednotky, špionážní a podsvětní sítě), se naučí kteroukoli dovednost, kterou umíš. Každé +1 stojí den společné práce, zkoušku Vedení lidí mimo boj a 5 plateb (u jednotky ×5 za každý stupeň velikosti) a nepřesáhne tvou úroveň v povolání té dovednosti ani tvou zásobu Vlivu.'
where id = 43;

update skills set description = replace(description,
'repelling boarders).

|cs|',
'repelling boarders).

Training: a crew or a sailor you lead learns any skill you know. Each +1 takes a day aboard, a Seafaring skill check and 5 payments (for a crew, ×5 per size step), and goes no higher than your level in that skill''s class or your Charisma pool.

|cs|') || '

Výcvik: posádka nebo námořník, které vedeš, se naučí kteroukoli dovednost, kterou umíš. Každé +1 stojí den na palubě, zkoušku Mořeplavby a 5 plateb (u posádky ×5 za každý stupeň velikosti) a nepřesáhne tvou úroveň v povolání té dovednosti ani tvou zásobu Vlivu.'
where id = 69;

update rulebook_pages set content = replace(replace(content,
$o$**Anyone can train a unit** in any skill they know. Each +1 takes **a day** of drill and a skill check with the fitting leading skill, and the bonus can't go higher than the tutor's level in that skill's class, nor the tutor's :charisma pool.$o$,
$n$**Anyone can train a unit**, a companion or a network they lead, in any skill they know. Each +1 takes **a day** of drill, a skill check with the fitting leading skill (*Combat leadership* for fighting companions, fighting units and networks in high society; *Leading people outside combat* for companions outside combat, support units, spy and underworld networks; *Seafaring* for crews), and **5 payments**, as raising Bond does (for a unit, ×5 per size step: 25 for a handful). The bonus can't go higher than the tutor's level in that skill's class, nor the tutor's :charisma pool.$n$),
$o$**Jednotku může cvičit kdokoli** v kterékoli dovednosti, kterou sám umí. Každé +1 stojí **den** drilu a zkoušku s odpovídající dovedností vedení a bonus nemůže být vyšší než úroveň učitele v povolání té dovednosti ani než jeho zásoba :charisma[Vlivu].$o$,
$n$**Jednotku, pomocníka nebo síť, kterou vede, může cvičit kdokoli** v kterékoli dovednosti, kterou sám umí. Každé +1 stojí **den** drilu, zkoušku s odpovídající dovedností vedení (*Vedení v boji* pro bojové pomocníky, bojové jednotky a sítě ve vysoké společnosti; *Vedení lidí mimo boj* pro pomocníky mimo boj, podpůrné jednotky, špionážní a podsvětní sítě; *Mořeplavba* pro posádky) a **5 plateb**, jako zvýšení Pouta (u jednotky ×5 za každý stupeň velikosti: 25 u hrstky). Bonus nemůže být vyšší než úroveň učitele v povolání té dovednosti ani než jeho zásoba :charisma[Vlivu].$n$)
where slug = 'units';
