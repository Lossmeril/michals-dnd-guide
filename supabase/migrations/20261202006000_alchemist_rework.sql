-- Scrying: the spirit world's school
update public.perks set school = 'scrying' where id in ('spirit-walk', 'veil-sigil', 'nightmare-sigil');
update public.rulebook_pages set content = replace(replace(replace(replace(content,
 'identifying, the spirit world''s answers, blessings', 'identifying, blessings'),
 '| **Abjuration** |', E'| **Scrying** | The Shaman''s spirit world: reaching it, asking it, and the sigils drawn in it |\n| **Abjuration** |'),
 'určování, odpovědi duchovního světa, požehnání', 'určování, požehnání'),
 '| **Vymítání** |', E'| **Zření** | Šamanův svět duchů: jak do něj vstoupit, jak se ho ptát, a obrazce v něm nakreslené |\n| **Vymítání** |')
where slug = 'magic';

-- Alchemist: Mixer becomes Bombardier, the general perks lose their aspect
update public.perks set name = 'Bombardier |cs| Ohněstrůjce' where id = 'mixer';
delete from public.perk_requirements where kind = 'has_aspect' and perk_id in ('distiller', 'solve-et-coagula');

insert into public.skills (class_id, sort, is_unique, resource, name, description) values
('alchemist', 4, false, 'body', 'Firearms (optional) |cs| Střelné zbraně (volitelné)',
$t$Only in settings with firearms, if the DM allows it. Shooting any firearm, on foot or on horseback, with the same bonus. Loading, cleaning and looking after firearms.

|cs|

Jen ve světech se střelnými zbraněmi, když to PJ dovolí. Střelba z jakékoli střelné zbraně, pěšky i z koně, se stejným bonusem. Nabíjení, čištění a údržba střelných zbraní.$t$);

insert into public.perks (id, kind, name, flavour, description, cost_amount, cost_resource, cost_unit, duration, range, components, school, archetype) values
('lingering-cloud', 'perk', 'Lingering cloud |cs| Vytrvalý oblak', 'Open a window. Oh. There isn''t one. |cs| Otevřete okno. Aha. Žádné tu není.',
$t$Your gas can stay where it broke until the end of combat. Anyone who enters it, or starts their turn in it, meets it again. It's a property: +1 Material per point of strength. |cs| Tvůj plyn může zůstat na místě do konce boje. Kdo do něj vejde nebo v něm začne tah, ten se s ním střetne znovu. Je to vlastnost: +1 Materiál za bod síly.$t$, 1, 'material', 'per point of strength |cs| za bod síly', null, null, null, null, null),
('steady-match', 'perk', 'Steady match |cs| Klidný doutnák', 'Breathe out, touch the match, and forget it''s next to your face. |cs| Vydechnout, přiložit doutnák a nemyslet na to, že to držíš u obličeje.',
$t$You gain free Precise with Firearms. Only in settings with firearms. |cs| Získáváš Přesně zdarma se Střelnými zbraněmi. Jen ve světech se střelnými zbraněmi.$t$, null, null, null, null, null, null, null, 'advantage'),
('quick-loader', 'perk', 'Quick loader |cs| Rychlé nabíjení', 'Powder, ball, rod. Powder, ball, rod. |cs| Prach, kule, nabiják. Prach, kule, nabiják.',
$t$You reload a firearm as a bonus action. Only in settings with firearms. |cs| Střelnou zbraň nabíjíš bonusovou akcí. Jen ve světech se střelnými zbraněmi.$t$, null, null, null, null, null, null, null, null),
('hailshot', 'perk', 'Hailshot |cs| Sekané olovo', 'Nails, gravel, somebody''s teeth. It all flies. |cs| Hřebíky, štěrk, cizí zuby. Letí všechno.',
$t$You can load a firearm with scrap. Shooting at targets up to 10 m away, you get a free Widespread. Only in settings with firearms. |cs| Střelnou zbraň můžeš nabít vším možným. Když střílíš na cíle do 10 m, máš Rozsáhle zdarma. Jen ve světech se střelnými zbraněmi.$t$, null, null, null, null, null, null, null, null),
('feather-fall', 'spell', 'Feather fall |cs| Pád pírka', 'Down you go. Slowly. Wave to the archers. |cs| Dolů. Pomalu. Zamávejte lučištníkům.',
$t$As a reaction when you or someone in sight falls: you and anyone you choose within 10 m of you float down slowly and land unhurt. |cs| Jako reakce, když ty nebo někdo na dohled padá: ty a všichni, které si vybereš do 10 m od sebe, se pomalu snesete dolů a dopadnete bez zranění.$t$, 1, 'soul', null, 'instantaneous', 'Sight |cs| Dohled', '{verbal}', 'transmutation', null),
('animate-object', 'spell', 'Animate object |cs| Oživení předmětu', 'The broom has opinions now. |cs| Koště má najednou vlastní názor.',
$t$You bring one object to life, up to the size of a door, that nobody is wearing or carrying. You roll with Alchemy knowledge. While you concentrate, it moves 6 m and acts on your turn **instead of** you.

- **Tiny** (knife, book): Body 5, damage d4 + Alchemist level.
- **Small** (chair, broom): Body 10, damage d6 + Alchemist level.
- **Medium** (table, door): Body 15, damage d8 + Alchemist level.

It attacks with your Alchemist level. Armour rating: cloth 0, wood 1, stone or metal 2. It's immune to Soul and Charisma damage. A rope, a rug or a chain grapples instead of dealing damage.

It has no Bond, so it can't avert failures or use manoeuvres. You can animate **one at a time**. At 0 Body the object breaks. |cs| Oživíš jeden předmět, nanejvýš velký jako dveře, který nikdo nemá na sobě ani nenese. Házíš na Alchymistické znalosti. Dokud se soustředíš, pohybuje se o 6 m a jedná ve tvém tahu **místo tebe**.

- **Drobný** (nůž, kniha): Tělo 5, zranění k4 + úroveň Alchymisty.
- **Malý** (židle, koště): Tělo 10, zranění k6 + úroveň Alchymisty.
- **Střední** (stůl, dveře): Tělo 15, zranění k8 + úroveň Alchymisty.

Útočí s tvou úrovní Alchymisty. Úroveň zbroje: látka 0, dřevo 1, kámen nebo kov 2. Je imunní vůči zranění Duše a Vlivu. Provaz, koberec nebo řetěz místo zranění chytá.

Nemá Pouto, takže neodvrací neúspěchy a nepoužívá manévry. Oživit můžeš **jen jeden předmět naráz**. Při 0 Těla se předmět rozbije.$t$, 2, 'soul', null, 'concentration', 'Sight |cs| Dohled', '{verbal,somatic}', 'transmutation', null);

insert into public.class_perks (class_id, perk_id, is_core, sort) values
('alchemist', 'lingering-cloud', false, 12), ('alchemist', 'hailshot', false, 13), ('alchemist', 'quick-loader', false, 14),
('alchemist', 'feather-fall', false, 21), ('alchemist', 'animate-object', false, 22), ('alchemist', 'steady-match', false, 54);
insert into public.perk_requirements (perk_id, kind, required_perk_id) values
('lingering-cloud', 'has_aspect', 'mixer'), ('hailshot', 'has_aspect', 'mixer'), ('quick-loader', 'has_aspect', 'mixer'),
('feather-fall', 'has_aspect', 'transmuter'), ('animate-object', 'has_aspect', 'transmuter');

insert into public.items (id, kind, category, name, sort, damage, damage_type, properties, price_copper, min_fortune) values
('pistole', 'weapon', 'firearm', 'Pistole (optional) |cs| Píšťala (volitelná)', 45, '2d10', 'piercing', 'Ammunition (10/40 m), Loading, Two-Handed', 1000, 'fortunate');

-- Golems
update public.perks set cost_unit = 'per point of Bond, plus the body |cs| za bod Pouta, a k tomu tělo', description =
$t$In a ritual lasting a day and a night, you set a shem (a clay ball, a gem, a scroll of runes) into a lifeless body up to human size and bring it to life. Pay for the body too: straw 2, clay 5 or stone 15 Material. The stat blocks are on the Substances page.

It's your companion: mute, literal-minded, and it acts right after you. It obeys one simple order at a time, word for word. Its Bond is capped by your Charisma pool. It lasts until the next solstice or equinox, when you can renew it for 1 Material per point of its Bond. You can have one at a time. |cs| Rituálem, který trvá den a noc, vložíš šém (hliněnou kuličku, drahokam, svitek s runami) do neživého těla velkého nanejvýš jako člověk a oživíš ho. Zaplatíš i za tělo: slaměné 2, hliněné 5 nebo kamenné 15 Materiálu. Statistiky najdeš na stránce Látky.

Je to tvůj pomocník: němý, doslovný, a jedná hned po tobě. Poslouchá vždy jeden jednoduchý rozkaz, do slova. Jeho Pouto je nejvýš tvůj zdroj Vlivu. Vydrží do nejbližšího slunovratu nebo rovnodennosti, kdy ho můžeš obnovit za 1 Materiál za bod jeho Pouta. Můžeš mít jen jednoho.$t$
where id = 'artificial-life';
update public.perks set description =
$t$You repair an artificial being in an hour, without a roll: each Material restores 5 points of its Body track. Without this perk, a repair takes a day and a skill check, and each Material restores only 2. |cs| Umělou bytost opravíš za hodinu a bez hodu: každý Materiál obnoví 5 bodů její hodnoty Těla. Bez tohoto perku trvá oprava den, chce zkoušku a každý Materiál obnoví jen 2.$t$
where id = 'clay-mender';

update public.rulebook_pages set content = replace(replace(content,
$o$The ritual takes a day and a night and costs **5 :material per point of Bond**. The being is a [companion](companions) with its own stat block (Undead and reanimated): mute, literal-minded and good at simple tasks.

It lasts until the next solstice or equinox. Renewing it then costs **1 :material per point of its Bond**. An Alchemist can have one at a time.
$o$,
$n$The ritual takes a day and a night and costs the price of the body, plus **5 :material per point of Bond**. Bond can't be higher than the Alchemist's :charisma pool. The being is a [companion](companions) (Undead and reanimated): mute, literal-minded and good at simple tasks.

| Body | :material | Body track | Armour rating | Attack | Note |
|---|---|---|---|---|---|
| **Straw** | 2 | 10 | 0 | +1, d4 + 1 | Weakness to fire |
| **Clay** | 5 | 25 | 1 | +2, d6 + 2 | Slow in the rain |
| **Stone** | 15 | 35 | 3 | +3, d8 + 3 | Speed 4 m |

Straw and clay golems have a speed of 6 m. The perk *Dead wood and dead flesh* adds its own bodies. An artificial being is immune to :soul and :charisma damage.

It lasts until the next solstice or equinox. Renewing it then costs **1 :material per point of its Bond**. An Alchemist can have one at a time.

### Orders {#golem-orders}

The maker gives one simple sentence within earshot, which takes no action. The golem obeys it word for word until it's done, and acts right after its maker. 1 :material refills 1 spent point of Bond. If its Bond falls below 0, it goes wild and the DM plays it.

### Repair {#golem-repair}

Anyone with tools can repair a golem with a day's work and a skill check in a fitting craft: **each :material restores 2 points** of its Body track. A failed check wastes the :material, unless it's averted. *Clay mender* does it in an hour, without a roll, at 5 points each.

### The shem {#shem}

At 0 Body the golem falls apart, but its shem survives. Set into a new body with the usual ritual, it costs the body plus **1 :material per point of Bond**.

An enemy who has grappled the golem can spend an action to pull the shem out, on a won challenge. The golem stops until somebody puts it back, which takes an action.
$n$),
$o$Rituál trvá den a noc a stojí **5 :material za bod Pouta**. Bytost je [pomocník](companions) s vlastními statistikami (Nemrtví a oživení): němá, doslovná a dobrá na jednoduché úkoly.

Vydrží do nejbližšího slunovratu nebo rovnodennosti. Obnovit ji pak stojí **1 :material za bod jejího Pouta**. Alchymista může mít jen jednu.
$o$,
$n$Rituál trvá den a noc a stojí cenu těla a k tomu **5 :material za bod Pouta**. Pouto nemůže být vyšší než Alchymistův zdroj :charisma[Vlivu]. Bytost je [pomocník](companions) (Nemrtví a oživení): němá, doslovná a dobrá na jednoduché úkoly.

| Tělo | :material | Hodnota Těla | Úroveň zbroje | Útok | Poznámka |
|---|---|---|---|---|---|
| **Slaměné** | 2 | 10 | 0 | +1, k4 + 1 | Slabost vůči ohni |
| **Hliněné** | 5 | 25 | 1 | +2, k6 + 2 | V dešti Pomalu |
| **Kamenné** | 15 | 35 | 3 | +3, k8 + 3 | Rychlost 4 m |

Slaměný a hliněný golem mají rychlost 6 m. Perk *Mrtvé dřevo, mrtvé maso* přidává vlastní těla. Umělá bytost je imunní vůči zranění :soul[Duše] a :charisma[Vlivu].

Vydrží do nejbližšího slunovratu nebo rovnodennosti. Obnovit ji pak stojí **1 :material za bod jejího Pouta**. Alchymista může mít jen jednu.

### Rozkazy {#golem-orders}

Tvůrce řekne na doslech jednu jednoduchou větu, což nestojí akci. Golem ji plní do slova, dokud není hotovo, a jedná hned po svém tvůrci. 1 :material doplní 1 utracený bod Pouta. Když Pouto klesne pod 0, golem se utrhne a hraje ho PJ.

### Oprava {#golem-repair}

Opravit golema může kdokoli s nástroji, za den práce a se zkouškou vhodného řemesla: **každý :material obnoví 2 body** hodnoty Těla. Při neúspěchu je :material pryč, pokud ho neodvrátíš. *Hliněná záplata* to zvládne za hodinu, bez hodu a po 5 bodech.

### Šém {#shem}

Při 0 Těla se golem rozpadne, ale šém zůstane. Vložit ho obvyklým rituálem do nového těla stojí cenu těla a k tomu **1 :material za bod Pouta**.

Nepřítel, který golema chytil, může akcí a vyhraným střetem šém vytáhnout. Golem se zastaví, dokud ho někdo nevrátí, což stojí akci.
$n$)
where slug = 'substances';

-- Firearms
update public.rulebook_pages set content = replace(replace(content,
E'### Improvised weapons\n',
$n$### Firearms (optional) {#firearms}

Only in settings with firearms, if the DM allows them. The **pistole** is a short iron barrel on a wooden stock, fired with a burning match. Shooting adds the Alchemist's *Firearms*, the same on foot and on horseback. Anyone can shoot with a plain roll; skills for bows and crossbows don't count.

- **Reloading** takes an action. Unlike an arrow, it's never part of the attack. The perk *Quick loader* makes it a bonus action.
- **Each shot** spends 1 :material of powder and shot. Nothing can be recovered afterwards.
- **In the rain** a firearm doesn't fire.
- **Misfire:** on a natural 1 (double 1 on a skill check) the weapon jams. Clearing it takes an action.
- **Silver:** ten silvered shots cost the same as any [silvered ammunition](#silvered-weapons).

#### The bang {#bang}

Every shot frightens those within 10 m of the shooter, friends too, but not the shooter:

| Who | What happens |
|---|---|
| **Beasts** | Take **1d6 :charisma damage**, with no roll |
| **Intelligent creatures** | Make a [saving throw](dice) with any class that knows fighting, or one their character justifies. On a failure, an NPC takes **1d6 :charisma damage**; a player character averts it, or takes a :charisma Scar from a d4 threat die. Whoever succeeds has nothing to fear until the end of combat |
| **Horses** | Take no damage. From the second shot of the fight, the rider makes a skill check (*Animal handling* or *Mounted combat*) after each shot. On a failure, the horse panics and bolts |

### Improvised weapons
$n$),
E'### Improvizované zbraně {#improvised-weapons}\n',
$n$### Střelné zbraně (volitelné) {#firearms}

Jen ve světech se střelnými zbraněmi, když je PJ dovolí. **Píšťala** je krátká železná hlaveň na dřevěné pažbě, kterou odpálí doutnák. Ke střelbě se přičítají Alchymistovy *Střelné zbraně*, stejně pěšky i z koně. Vystřelit může kdokoli s čistým hodem; dovednosti pro luky a kuše se nepočítají.

- **Nabití** stojí akci. Na rozdíl od šípu nikdy není součástí útoku. S perkem *Rychlé nabíjení* stačí bonusová akce.
- **Každý výstřel** spotřebuje 1 :material prachu a olova. Zpátky nezískáš nic.
- **V dešti** střelná zbraň nevystřelí.
- **Selhání:** při přirozené 1 (dvou jedničkách u zkoušky) se zbraň zasekne. Vyčistit ji stojí akci.
- **Stříbro:** deset postříbřených kulí stojí stejně jako jiné [postříbřené střelivo](#silvered-weapons).

#### Rána {#bang}

Každý výstřel vyděsí všechny do 10 m od střelce, i přátele, ale ne jeho samotného:

| Kdo | Co se stane |
|---|---|
| **Zvířata** | Dostanou **1k6 zranění :charisma[Vlivu]**, bez hodu |
| **Inteligentní tvorové** | Hodí si [záchranný hod](dice) s jakýmkoli povoláním, které se vyzná v boji, nebo s tím, které odůvodní jejich povaha. Při neúspěchu dostane NPC **1k6 zranění :charisma[Vlivu]**; hráčská postava ho odvrátí, nebo dostane Jizvu :charisma[Vlivu] z kostky pro hrozbu k4. Kdo uspěje, do konce boje se už nebojí |
| **Koně** | Zranění nedostanou. Od druhého výstřelu v boji si jezdec po každém výstřelu hodí zkoušku (*Zacházení se zvířaty* nebo *Jízdní boj*). Při neúspěchu kůň zpanikaří a splaší se |

### Improvizované zbraně {#improvised-weapons}
$n$)
where slug = 'weapons';
