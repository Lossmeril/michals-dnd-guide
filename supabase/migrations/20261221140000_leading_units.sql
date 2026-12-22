-- Leading units (2026-12-21): who leads which units, raising a proper unit as
-- a core perk, training open to anyone, upkeep in silver, and a healing perk
-- for every leader class. Seafaring moves from the Scout to the Ranger.

-- Skills
update skills set description = 'Leading fighting units in battle (levies, infantry, spears and pikes, missile troops, light and heavy cavalry): raising and training them, inspiring and disciplining soldiers, rallying them under pressure, strengthening morale, coordinating unit movements, making decisions under pressure, battle tactics, orientation in battle.

|cs|

Vedení bojových jednotek v bitvě (domobrana, pěchota, kopiníci a pikenýři, střelci, lehká i těžká jízda): jejich verbování a výcvik, povzbuzování a ukázňování vojáků, shromáždění pod tlakem, posilování morálky, koordinace pohybu jednotek, rozhodování pod tlakem, bitevní taktika, orientace v bitvě.'
where id = 29;

update skills set description = 'Leading support units (scouts, the supply train, sappers) and any group at work (a caravan, a hunt, a building crew): hiring, recruiting and training them, inspiring and motivating them, managing group dynamics and discipline, rallying a shaken group, coordinating and commanding group work, supplies and logistics.

|cs|

Vedení podpůrných jednotek (průzkumníci, zásobovací vozatajstvo, ženisté) a jakékoli skupiny při práci (karavana, hon, stavební parta): najímání, verbování a výcvik, povzbuzování a motivace, zvládání vztahů a kázně ve skupině, shromáždění otřesené skupiny, koordinace a velení skupinové práci, zásobování a logistika.'
where id = 43;

update skills set class_id = 'ranger', sort = 7, description = 'Sailing and handling a ship, working the rigging, navigating the open sea by the stars, the sun and the coastline, reading the sea, currents and weather at sea, knowledge of ships, ports and sea routes. Leading a ship''s crew: raising and training it, keeping it in line, rallying it, and commanding it in a sea fight (ramming, boarding, repelling boarders).

|cs|

Plavba a ovládání lodi, práce s lanovím, navigace na otevřeném moři podle hvězd, slunce a pobřeží, čtení moře, proudů a počasí na moři, znalost lodí, přístavů a námořních tras. Vedení lodní posádky: její verbování a výcvik, udržení kázně, shromáždění a velení v námořní bitvě (taranování, abordáž, odražení abordáže).'
where id = 69;

update class_perks set class_id = 'ranger' where perk_id = 'sea-legs';

-- Training and Tradecraft give way to training anyone can do (see Units)
delete from class_perks where perk_id in ('training', 'tradecraft');
delete from perks where id in ('training', 'tradecraft');

-- Raising a proper unit: core perks
insert into perks (id, name, kind, flavour, description) values
('make-a-man-out-of-you', 'Make a man out of you |cs| Muže z vás udělám', 'perk',
 'Left, right. No, your other left. |cs| Levá, pravá. Ne, tvoje druhá levá.',
 'You raise a **proper fighting unit** from willing people: levies, infantry, spears and pikes, missile troops, or cavalry. It takes a week of drill, arms (and mounts) for everyone, and a *Combat leadership* skill check at the end. The unit starts at **+1** in the skills you drilled; train it further as on the Units page.

As an advanced class you raise and lead at most a **handful** (12), at **Standing 1**. Without this perk, any group you gather or drill stays an **improvised** unit.

|cs|

Z ochotných lidí postavíš **řádnou bojovou jednotku**: domobranu, pěchotu, kopiníky a pikenýry, střelce nebo jízdu. Trvá to týden drilu, zbraně (a koně) pro všechny a na konci zkoušku *Vedení v boji*. Jednotka začíná na **+1** v dovednostech, které jsi s ní cvičil; dál ji cvič podle stránky Jednotky.

Jako pokročilé povolání postavíš a vedeš nanejvýš **hrstku** (12) a s **Postavením 1**. Bez tohoto perku zůstane každá skupina, kterou shromáždíš nebo vycvičíš, **improvizovanou** jednotkou.'),
('quartermaster', 'Quartermaster |cs| Proviantník', 'perk',
 'An army marches on its stomach, and on yours. |cs| Armáda táhne po žaludku. A po tvém.',
 'You raise a **proper support unit** from willing people: scouts, a supply train, or sappers. It takes a week of work together, the tools, carts or horses they need, and a *Leading people outside combat* skill check at the end. The unit starts at **+1** in the skills you worked on; train it further as on the Units page.

As an advanced class you raise and lead at most a **handful** (12), at **Standing 1**. Without this perk, any group you gather or drill stays an **improvised** unit.

|cs|

Z ochotných lidí postavíš **řádnou podpůrnou jednotku**: průzkumníky, zásobovací vozatajstvo nebo ženisty. Trvá to týden společné práce, nářadí, vozy nebo koně, které potřebují, a na konci zkoušku *Vedení lidí mimo boj*. Jednotka začíná na **+1** v dovednostech, na kterých jste pracovali; dál ji cvič podle stránky Jednotky.

Jako pokročilé povolání postavíš a vedeš nanejvýš **hrstku** (12) a s **Postavením 1**. Bez tohoto perku zůstane každá skupina, kterou shromáždíš nebo vycvičíš, **improvizovanou** jednotkou.'),
('crew', 'Crew |cs| Posádka', 'perk',
 'Haul, you dogs, haul! |cs| Táhněte, psi, táhněte!',
 'You raise a **proper ship''s crew** from willing people. It takes a week aboard, a ship to sail, and a *Seafaring* skill check at the end. The crew starts at **+1** in the skills you drilled; train it further as on the Units page.

As an advanced class you raise and lead at most a **handful** (12), at **Standing 1**: enough for a river boat or a small cog. Without this perk, any crew you gather or drill stays an **improvised** unit.

|cs|

Z ochotných lidí postavíš **řádnou lodní posádku**. Trvá to týden na palubě, loď a na konci zkoušku *Mořeplavby*. Posádka začíná na **+1** v dovednostech, které jsi s ní cvičil; dál ji cvič podle stránky Jednotky.

Jako pokročilé povolání postavíš a vedeš nanejvýš **hrstku** (12) a s **Postavením 1**: dost na říční člun nebo malou koggu. Bez tohoto perku zůstane každá posádka, kterou shromáždíš nebo vycvičíš, **improvizovanou** jednotkou.'),
('cohort', 'Cohort |cs| Kohorta', 'perk',
 'Many hands, one ritual. |cs| Mnoho rukou, jeden obřad.',
 'You raise a **proper magical unit**: a circle of casters, a band of witchers, warded monks. Its members must already have the magic you want it to use; you can''t teach a unique skill to someone who lacks it. It takes a week of shared ritual and a skill check with the magic it will use. The unit starts at **+1**; train it further as on the Units page.

Without this perk, any magical group you gather stays an **improvised** unit.

|cs|

Postavíš **řádnou magickou jednotku**: kruh sesilatelů, tlupu vědmáků, chráněné mnichy. Její členové už musí mít magii, kterou má používat; jedinečnou dovednost nenaučíš nikoho, kdo ji nemá. Trvá to týden společných obřadů a zkoušku s magií, kterou bude používat. Jednotka začíná na **+1**; dál ji cvič podle stránky Jednotky.

Bez tohoto perku zůstane každá magická skupina, kterou shromáždíš, **improvizovanou** jednotkou.');

insert into class_perks (class_id, perk_id, is_core, sort) values
('warrior', 'make-a-man-out-of-you', true, 0),
('scout', 'quartermaster', true, 0),
('ranger', 'crew', true, 0),
('inquisitor', 'cohort', true, 0);

-- Healing as a leader: Charisma for Soul or Charisma, 1 for 1
insert into perks (id, name, kind, flavour, cost_amount, cost_resource, cost_unit, description) values
('steady-lads', 'Steady, lads! |cs| Klid, chlapi!', 'perk',
 'Hold the line. Hold it! |cs| Držte šik. Držte ho!', 1, 'charisma', 'per point restored |cs| za obnovený bod',
 'In a fight, you lend your nerve. Each point of Charisma you exhaust restores **1 point** of Soul or Charisma: damage on a unit or an NPC on your side, or an exhausted point of a person within earshot, player characters included. It heals no Scars.

|cs|

V boji půjčuješ svou odvahu. Každý bod Vlivu, který vyčerpáš, obnoví **1 bod** Duše nebo Vlivu: zranění jednotky nebo NPC na tvé straně, nebo vyčerpaný bod člověka, který tě slyší, i hráčské postavy. Jizvy neléčí.'),
('pep-talk', 'Pep talk |cs| Povzbuzení', 'perk',
 'Nearly there. You said that yesterday. |cs| Už to skoro bude. To jsi říkal včera.', 1, 'charisma', 'per point restored |cs| za obnovený bod',
 'At work, on the road or in camp, you keep spirits up. Each point of Charisma you exhaust restores **1 point** of Soul or Charisma: damage on a unit or an NPC you lead, or an exhausted point of a person working or travelling with you, player characters included. It heals no Scars, and doesn''t work in a fight.

|cs|

Při práci, na cestě nebo v táboře udržuješ náladu. Každý bod Vlivu, který vyčerpáš, obnoví **1 bod** Duše nebo Vlivu: zranění jednotky nebo NPC, které vedeš, nebo vyčerpaný bod člověka, který s tebou pracuje nebo cestuje, i hráčské postavy. Jizvy neléčí a v boji nefunguje.'),
('all-hands', 'All hands |cs| Všichni na palubu', 'perk',
 'Bail now, cry later. |cs| Teď vylévat, brečet potom.', 1, 'charisma', 'per point restored |cs| za obnovený bod',
 'Aboard a ship, in a storm or a sea fight, you keep the crew together. Each point of Charisma you exhaust restores **1 point** of Soul or Charisma: damage on a crew or an NPC aboard, or an exhausted point of a person aboard, player characters included. It heals no Scars.

|cs|

Na palubě, v bouři nebo v námořní bitvě, držíš posádku pohromadě. Každý bod Vlivu, který vyčerpáš, obnoví **1 bod** Duše nebo Vlivu: zranění posádky nebo NPC na palubě, nebo vyčerpaný bod člověka na palubě, i hráčské postavy. Jizvy neléčí.'),
('absolution', 'Absolution |cs| Rozhřešení', 'perk',
 'Your soul is spoken for. Not by that. |cs| Tvoje duše už má pána. A není to tohle.', 1, 'charisma', 'per point restored |cs| za obnovený bod',
 'Facing magic, a curse or the supernatural, you steady those around you. Each point of Charisma you exhaust restores **1 point** of Soul or Charisma: damage on a unit or an NPC on your side, or an exhausted point of a person who can hear you, player characters included. It heals no Scars, and doesn''t break the magic itself.

|cs|

Tváří v tvář magii, kletbě nebo nadpřirozenu dodáváš ostatním pevnost. Každý bod Vlivu, který vyčerpáš, obnoví **1 bod** Duše nebo Vlivu: zranění jednotky nebo NPC na tvé straně, nebo vyčerpaný bod člověka, který tě slyší, i hráčské postavy. Jizvy neléčí a samotnou magii neruší.'),
('banner-of-the-realm', 'Banner of the realm |cs| Korouhev země', 'perk',
 'They don''t follow me. They follow that. |cs| Nejdou za mnou. Jdou za tímhle.', 1, 'charisma', 'per point restored |cs| za obnovený bod',
 'In any situation, a fight, a march or a siege, your units rally to you. Each point of Charisma you exhaust restores **1 point** of Soul or Charisma damage on a unit you command. It works on units only, not on single people.

|cs|

V jakékoli situaci, v boji, na pochodu nebo při obléhání, se tvé jednotky semknou kolem tebe. Každý bod Vlivu, který vyčerpáš, obnoví **1 bod** zranění Duše nebo Vlivu jednotce, které veleš. Funguje jen na jednotky, ne na jednotlivce.');

insert into class_perks (class_id, perk_id, is_core, sort) values
('warrior', 'steady-lads', false, 72),
('scout', 'pep-talk', false, 91),
('ranger', 'all-hands', false, 91),
('inquisitor', 'absolution', false, 20),
('warlord', 'banner-of-the-realm', false, 20);

-- The rulebook's Units page
update rulebook_pages set content = replace(replace(replace(replace(content,
$o$Units are for the **mighty classes**, or for moments when the DM lends one to the story. Creating units and the perks for commanding them belong to the mighty classes, military ones especially to the **Warlord**.$o$,
$n$Anyone can lead a unit, or rally the peasants to storm a bandit camp, with their own roll. A **Warrior**, **Scout** or **Ranger** can also raise and lead a small one of their own: a **handful**, at **Standing 1** at most. Bands, hordes and higher Standing belong to the **mighty classes**, military units especially to the **Warlord** and magical ones to the **Inquisitor**. The DM can still lend any unit to the story.$n$),
$o$Jednotky patří **mocným povoláním**, nebo chvílím, kdy jednu příběhu zapůjčí PJ. Vytváření jednotek a perky na velení jim patří mocným povoláním, vojenské hlavně **Vojevůdci**.$o$,
$n$Vést jednotku nebo strhnout sedláky k útoku na tábor lapků může kdokoli, vlastním hodem. **Válečník**, **Zvěd** nebo **Hraničář** si navíc může postavit a vést malou jednotku vlastní: **hrstku**, s **Postavením** nanejvýš **1**. Tlupy, hordy a vyšší Postavení patří **mocným povoláním**, vojenské jednotky hlavně **Vojevůdci** a magické **Inkvizitorovi**. PJ může příběhu zapůjčit kteroukoli jednotku.$n$),
$o$## Companion units

$o$,
$n$## Raising, training and upkeep

Who leads which units, and adds their class level to the roll:

| Class | Skill | Units |
|---|---|---|
| **Warrior** | *Combat leadership* | Fighting units: levies, infantry, spears and pikes, missile troops, cavalry |
| **Scout** | *Leading people outside combat* | Support units: scouts, the supply train, sappers |
| **Ranger** | *Seafaring* | Ship crews, at sea and in a sea fight |
| **Inquisitor** | (perks) | Magical units: circles of casters, bands of witchers |

Only their core perks (*Make a man out of you*, *Quartermaster*, *Crew*, *Cohort*) raise a **proper** unit. Any other unit is **improvised**, and so is a unit where fewer than **two thirds** of the members are of one type: city watch, peasants and a few riders. An improvised unit gets nothing from its type, every enemy treats it as levies, it panics at Danger Level 3, and it can't be trained past +1.

**Anyone can train a unit** in any skill they know. Each +1 takes **a day** of drill and a skill check with the fitting leading skill, and the bonus can't go higher than the tutor's level in that skill's class, nor the tutor's :charisma pool. A unique skill (magic) can only be taught to members who already have it. A leader with the matching core perk turns an improvised unit into a proper one by training it.

**Upkeep** is paid every week: **(bonus + 1) silver per member**, food included. Eight soldiers at +2 cost 24 silver a week, about 100 a month. Skipped, the unit's Bond takes a level-1 Scar and its :charisma 1d6 damage; skipped twice in a row, it deserts.

## Companion units

$n$),
$o$## Pomocné jednotky {#companion-units}

$o$,
$n$## Verbování, výcvik a žold {#raising-training-and-upkeep}

Kdo vede které jednotky a přičítá k hodu svou úroveň povolání:

| Povolání | Dovednost | Jednotky |
|---|---|---|
| **Válečník** | *Vedení v boji* | Bojové jednotky: domobrana, pěchota, kopiníci a pikenýři, střelci, jízda |
| **Zvěd** | *Vedení lidí mimo boj* | Podpůrné jednotky: průzkumníci, zásobovací vozatajstvo, ženisté |
| **Hraničář** | *Mořeplavba* | Lodní posádky, na moři i v námořní bitvě |
| **Inkvizitor** | (perky) | Magické jednotky: kruhy sesilatelů, tlupy vědmáků |

Jen jejich základní perky (*Muže z vás udělám*, *Proviantník*, *Posádka*, *Kohorta*) postaví **řádnou** jednotku. Každá jiná je **improvizovaná**, stejně jako jednotka, kde méně než **dvě třetiny** členů patří k jednomu druhu: městská hlídka, sedláci a pár jezdců. Improvizovaná jednotka ze svého druhu nic nemá, každý nepřítel s ní jedná jako s domobranou, panikaří při Ohrožení 3 a nejde vycvičit nad +1.

**Jednotku může cvičit kdokoli** v kterékoli dovednosti, kterou sám umí. Každé +1 stojí **den** drilu a zkoušku s odpovídající dovedností vedení a bonus nemůže být vyšší než úroveň učitele v povolání té dovednosti ani než jeho zásoba :charisma[Vlivu]. Jedinečnou dovednost (magii) lze naučit jen členy, kteří ji už mají. Vůdce s odpovídajícím základním perkem z improvizované jednotky výcvikem udělá řádnou.

**Žold** se platí každý týden: **(bonus + 1) stříbrných za člena**, včetně jídla. Osm vojáků s +2 stojí 24 stříbrných týdně, zhruba 100 za měsíc. Když se nezaplatí, Pouto jednotky dostane Jizvu 1. úrovně a její :charisma[Vliv] zranění 1k6; dvakrát po sobě a jednotka dezertuje.

## Pomocné jednotky {#companion-units}

$n$)
where slug = 'units';

update rulebook_pages set content = replace(replace(content,
$o$- **Units** to create and command. See [Units](units).$o$,
$n$- **Bands and hordes** to raise and command, not just a handful. See [Units](units).$n$),
$o$- **Jednotky**, které můžeš vytvářet a kterým můžeš velet. Viz [Jednotky](units).$o$,
$n$- **Tlupy a hordy**, které můžeš verbovat a kterým můžeš velet, ne jen hrstku. Viz [Jednotky](units).$n$)
where slug = 'mighty-classes';
