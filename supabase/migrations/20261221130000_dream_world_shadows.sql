-- The dream world gets fiends of its own, the familiar comes from the outer
-- planes (not the dream world) and takes any small animal's shape, Captain
-- Ironheart's familiar is a rooster, and Vůně perníku gets its shadow scout
-- (2026-12-21).

insert into public.bestiary_categories (id, parent_id, name, description, sort)
values ('fiends-dream', 'fiends', 'Dream-world fragments |cs| Úlomky snového světa', $q$Pieces of the dream world loose in ours. Every fragment is born of our reality: something someone did or felt cast it into the spiral beyond the veil, and it came back out. They keep the laws of what they reflect, which is how they are known, and how they are beaten.
|cs|
Kusy snového světa, které se zatoulaly do našeho. Každý úlomek se rodí z naší skutečnosti: něco, co kdosi udělal nebo pocítil, ho vrhlo do spirály za závojem, a on se vrátil ven. Řídí se zákony toho, co odrážejí, a podle toho se poznají i porazí.$q$, 6)
on conflict (id) do update set name = excluded.name, description = excluded.description;

-- The familiar: from the outer planes, every shape
update public.creatures set
  description = replace(replace(replace(replace(replace(replace(description,
    'A small fiend from beyond the veil, bound', 'A small fiend from the outer planes, bound'),
    'It comes from the spirit world, called across the veil by a ritual', 'It comes from the outer planes, the realms beyond ours where fiends are at home, called into this world by a ritual'),
    'sends it back across the veil without a fight', 'sends it back to its own plane without a fight'),
    'Malý běs z říše za závojem, připoutaný', 'Malý běs z vnějších sfér, připoutaný'),
    'Přichází ze světa duchů, přivolaný přes závoj obřadem', 'Přichází z vnějších sfér, z říší za hranicí našeho světa, kde jsou běsi doma, přivolaný obřadem'),
    'ho bez boje pošle zpět za závoj', 'ho bez boje pošle zpět do jeho sféry'),
  stat_block = $q$subtitle: Tiny fiend (household), minion |cs| Drobný běs (domácí), poskok
armour: none (0) |cs| žádná (0)
speed: by its shape (see Shapes) |cs| podle podoby (viz Podoby)
threat: — (doesn't attack) |cs| — (neútočí)
body: 4
soul: 4
charisma: 3
skills: Acrobatics +2, Urban survival +2 |cs| Akrobacie +2, Městské přežití +2
senses: by its shape (see Shapes) |cs| podle podoby (viz Podoby)
## Shapes |cs| Podoby
The shape is chosen when the familiar is called, and it keeps it. Any small animal will do; these are the usual ones.

- **Cat.** 8 m, climbs. Sees in the dark. Acrobatics +3.
- **Bat.** 2 m, flying 6 m. Hears by echo up to 20 m, in the dark too. Dazzled in daylight: Imprecise.
- **Raven.** 2 m, flying 12 m. Mimics a few words it has heard.
- **Owl.** 2 m, flying 12 m. Sees in the dark and flies without a sound.
- **Rat.** 6 m, climbs. Keen smell; squeezes through a mouse hole. Body 3.
- **Lizard.** 6 m, runs up walls and across ceilings. Keeps as still as a stone. Body 3.
- **Toad.** 4 m, swims 6 m. Its skin is bitter: whatever bites it lets go. Body 3.
- **Rooster.** 6 m, flutters 3 m up onto a fence or a roof ridge. Keen sight by day, poor at night. Body 5.
- **Any other small animal:** what that animal could do, with numbers from the DM.
|cs|
Podobu dostane, když je přivolán, a už si ji nechá. Hodí se kterékoli malé zvíře; tyhle jsou nejobvyklejší.

- **Kočka.** 8 m, šplhá. Vidí ve tmě. Akrobacie +3.
- **Netopýr.** 2 m, let 6 m. Slyší ozvěnou do 20 m, i ve tmě. Za denního světla je oslněný: Nepřesně.
- **Havran.** 2 m, let 12 m. Napodobí pár slov, která slyšel.
- **Sova.** 2 m, let 12 m. Vidí ve tmě a létá bez hlesu.
- **Krysa.** 6 m, šplhá. Bystrý čich; protáhne se myší dírou. Tělo 3.
- **Ještěrka.** 6 m, běhá po zdech i po stropě. Umí zůstat nehybná jako kámen. Tělo 3.
- **Ropucha.** 4 m, plave 6 m. Má hořkou kůži: kdo ji kousne, pustí ji. Tělo 3.
- **Kohout.** 6 m, vyletí 3 m na plot nebo hřeben střechy. Ve dne ostrý zrak, v noci špatný. Tělo 5.
- **Jiné malé zvíře:** co by umělo to zvíře, s hodnotami od PJ.
## Traits |cs| Vlastnosti
***Animal shape.*** It has the body, senses, movement and limits of its shape, and anything the animal could do.

***Bound.*** A companion of the familiar kind, with Bond 3 (or its master's Charisma, if lower), paid for with a level-1 Soul Scar a week. It acts on its own initiative but always obeys its master. At 0 Body, or with its Bond scarred through, it vanishes without remains.

***Never attacks.*** It can't attack anyone, even to save its master.

***Mind link.*** Within 100 m it speaks with its master mind to mind. As an action the master can borrow its senses, being Blinded and Deafened meanwhile.

***Fiend.*** A circle of salt and a warded threshold keep it out. Witcher senses feel it; the Dagaz sign banishes it.
|cs|
***Zvířecí podoba.*** Má tělo, smysly, pohyb a omezení své podoby a umí všechno, co by umělo to zvíře.

***Připoutaný.*** Pomocník druhu familiár, s Poutem 3 (nebo podle pánova Vlivu, je-li nižší), placeným Duševní jizvou 1. úrovně týdně. Jedná na vlastní iniciativě, ale pána vždy poslechne. S 0 Těla nebo se zcela zjizveným Poutem zmizí bez ostatků.

***Neútočí.*** Nemůže nikoho napadnout, ani aby zachránil pána.

***Spojení myslí.*** Do 100 m mluví s pánem telepaticky. Pán může svou akcí vnímat jeho smysly; mezitím je Oslepený a Ohlušený.

***Běs.*** Kruh ze soli a zaštítěný práh ho nepustí dál. Vědmácké smysly ho vycítí, znamení Dagaz ho vymítá.
## Reactions |cs| Reakce
***Carry the spell.*** It delivers its master's touch spell as a reaction, paid for with 1 Bond or by giving up its next action.
|cs|
***Doručení kouzla.*** Doručí pánovo kouzlo na dotyk jako reakci, zaplacenou 1 Poutem, nebo tím, že se vzdá své příští akce.$q$
where id = 'familiar';

update public.wiki_entries w set
  body = trim(split_part(c.description, E'\n|cs|\n', 2))
from public.creatures c where c.id = 'familiar' and w.id = c.wiki_entry_id;
update public.wiki_stat_blocks s set body = $q$name: Rarášek
subtitle: Drobný běs (domácí), poskok
armour: žádná (0)
speed: podle podoby (viz Podoby)
threat: — (neútočí)
body: 4
soul: 4
charisma: 3
skills: Akrobacie +2, Městské přežití +2
senses: podle podoby (viz Podoby)

## Podoby
Podobu dostane, když je přivolán, a už si ji nechá. Hodí se kterékoli malé zvíře; tyhle jsou nejobvyklejší.

- **Kočka.** 8 m, šplhá. Vidí ve tmě. Akrobacie +3.
- **Netopýr.** 2 m, let 6 m. Slyší ozvěnou do 20 m, i ve tmě. Za denního světla je oslněný: Nepřesně.
- **Havran.** 2 m, let 12 m. Napodobí pár slov, která slyšel.
- **Sova.** 2 m, let 12 m. Vidí ve tmě a létá bez hlesu.
- **Krysa.** 6 m, šplhá. Bystrý čich; protáhne se myší dírou. Tělo 3.
- **Ještěrka.** 6 m, běhá po zdech i po stropě. Umí zůstat nehybná jako kámen. Tělo 3.
- **Ropucha.** 4 m, plave 6 m. Má hořkou kůži: kdo ji kousne, pustí ji. Tělo 3.
- **Kohout.** 6 m, vyletí 3 m na plot nebo hřeben střechy. Ve dne ostrý zrak, v noci špatný. Tělo 5.
- **Jiné malé zvíře:** co by umělo to zvíře, s hodnotami od PJ.

## Vlastnosti
***Zvířecí podoba.*** Má tělo, smysly, pohyb a omezení své podoby a umí všechno, co by umělo to zvíře.

***Připoutaný.*** Pomocník druhu familiár, s Poutem 3 (nebo podle pánova Vlivu, je-li nižší), placeným Duševní jizvou 1. úrovně týdně. Jedná na vlastní iniciativě, ale pána vždy poslechne. S 0 Těla nebo se zcela zjizveným Poutem zmizí bez ostatků.

***Neútočí.*** Nemůže nikoho napadnout, ani aby zachránil pána.

***Spojení myslí.*** Do 100 m mluví s pánem telepaticky. Pán může svou akcí vnímat jeho smysly; mezitím je Oslepený a Ohlušený.

***Běs.*** Kruh ze soli a zaštítěný práh ho nepustí dál. Vědmácké smysly ho vycítí, znamení Dagaz ho vymítá.

## Reakce
***Doručení kouzla.*** Doručí pánovo kouzlo na dotyk jako reakci, zaplacenou 1 Poutem, nebo tím, že se vzdá své příští akce.$q$, updated_at = now()
from public.creatures c where c.id = 'familiar' and s.entry_id = c.wiki_entry_id;

-- Captain Ironheart's familiar is a rooster
update public.character_assets a set body = $q$name: Familiar |cs| Rarášek
image: /img/familiars/rooster.webp
bond: 3
payment: A level-1 Soul Scar a week |cs| Duševní jizva 1. úrovně týdně
subtitle: Tiny fiend (household), minion · a rooster |cs| Drobný běs (domácí), poskok · kohout
armour: none (0) |cs| žádná (0)
speed: 6 m; flutters 3 m up onto a fence or a roof ridge |cs| 6 m; vyletí 3 m na plot nebo hřeben střechy
threat: — (doesn't attack) |cs| — (neútočí)
body: 5
soul: 4
charisma: 3
skills: Acrobatics +2, Urban survival +2 |cs| Akrobacie +2, Městské přežití +2
senses: keen sight by day, poor at night |cs| ve dne ostrý zrak, v noci špatný
## Traits |cs| Vlastnosti
***Rooster.*** It has a rooster's body, senses and limits: it struts, scratches and pecks, flaps up onto a fence or a roof ridge but can't really fly, and sees poorly after dark.

***Crow.*** Once a day it can crow loud enough to wake everyone within 100 m. It never crows at dawn: that, folk say, is how a rarášek is told from a real cockerel.

***Bound.*** A companion of the familiar kind, with Bond 3 (or its master's Charisma, if lower), paid for with a level-1 Soul Scar a week. It acts on its own initiative but always obeys its master. At 0 Body, or with its Bond scarred through, it vanishes without remains.

***Never attacks.*** It can't attack anyone, even to save its master. A peck in the face is as far as it goes.

***Mind link.*** Within 100 m it speaks with its master mind to mind. As an action the master can borrow its senses, being Blinded and Deafened meanwhile.

***Fiend.*** A circle of salt and a warded threshold keep it out. Witcher senses feel it; the Dagaz sign banishes it.
|cs|
***Kohout.*** Má kohoutí tělo, smysly a omezení: vykračuje si, hrabe a klove, vyletí na plot nebo hřeben střechy, ale doopravdy létat neumí, a po setmění špatně vidí.

***Kokrhání.*** Jednou za den umí zakokrhat tak hlasitě, že probudí každého do 100 m. Za svítání nikdy nekokrhá: podle toho prý lidé poznají raráška od opravdového kohouta.

***Připoutaný.*** Pomocník druhu familiár, s Poutem 3 (nebo podle pánova Vlivu, je-li nižší), placeným Duševní jizvou 1. úrovně týdně. Jedná na vlastní iniciativě, ale pána vždy poslechne. S 0 Těla nebo se zcela zjizveným Poutem zmizí bez ostatků.

***Neútočí.*** Nemůže nikoho napadnout, ani aby zachránil pána. Klovnutí do obličeje je to nejvíc, co udělá.

***Spojení myslí.*** Do 100 m mluví s pánem telepaticky. Pán může svou akcí vnímat jeho smysly; mezitím je Oslepený a Ohlušený.

***Běs.*** Kruh ze soli a zaštítěný práh ho nepustí dál. Vědmácké smysly ho vycítí, znamení Dagaz ho vymítá.
## Reactions |cs| Reakce
***Carry the spell.*** It delivers its master's touch spell as a reaction, paid for with 1 Bond or by giving up its next action.
|cs|
***Doručení kouzla.*** Doručí pánovo kouzlo na dotyk jako reakci, zaplacenou 1 Poutem, nebo tím, že se vzdá své příští akce.$q$
from public.characters c
where c.id = a.character_id and c.name = 'Captain Ironheart' and a.kind = 'companion'
  and a.body like 'name: Familiar%';

-- The shadow, in the bestiary and in Svět
insert into public.creatures (id, category_id, name, description, stat_block, image_url, sort)
values ('shadow', 'fiends-dream', 'Shadow |cs| Stín', $q$**A piece of the dream world loose in ours: a shadow with nobody to cast it.** The learned call it a *shadow* or a *fragment*; folk speak of "the extra shadow".

### Appearance
A shadow looks like any other shadow, because it keeps the same laws. It lies flat on walls, floors and ceilings, stretches and shrinks as the light moves, and can take any shape it likes: a man, a hound, a crooked branch, a coat on a peg. On a well-lit wall among other shadows it simply blends in. Most people never notice one. Those who do usually notice by counting, and finding one shadow more than there are people and things to cast them.

### Origin
Every shadow is a reflection of the dream world, the spiral beyond the veil where what happens here leaves its mark. Like all fragments of that world, it is born of our reality: something someone did, or felt, once cast it. Scholars trace the saying "to cast a long shadow" to this. Most are born of a moment: a burst of rage, a spiteful thought, a fear that came and went.

It is not wise to search for the one who made a shadow. Everyone has cast many over their life without knowing it, and a moment's feeling can't be taken back, except by quenching it in the dream world itself, which is far harder than dealing with the shadow. Shadows appear on their own where the barrier between our world and the dream world is thin, but most are called on purpose, by a caster who wants eyes on a wall.

### Nature
A shadow lives by light, as any shadow does. A lantern, a hearth or a candle at its back makes it stronger; light from every side, which leaves no room for any shadow, burns it. In complete darkness it can't do anything at all, and slowly wanes until it disperses.

Left to itself a shadow is passive. It lurks, watches and listens. Threatened, it attacks.

### How it acts
A summoned shadow serves its summoner. Most often it is a spy: it lies on the wall of a room, among the shadows of the furniture, and its master learns what is said there. It can fight at its master's will too, but it is no warrior: its touch is cold rather than deadly, and once badly hurt it slips away through the nearest crack.

### How to deal with it
- **Spotting it.** Count the shadows. A witcher feels it as he feels any fiend.
- **Keeping it out.** Iron on the threshold, and no light inside: where nothing casts a shadow, a shadow can't come.
- **Hurting it.** Ordinary blades pass straight through. Silver and magic hurt it, and fire hurts it most of all. Light from every side burns it, so a ring of lanterns is a cage.
- **Getting rid of it.** Put out every light and wait. In full darkness it wanes and disperses on its own.
- **Finding who made it.** Don't. It is easier to deal with the shadow.

### In folk belief
- An extra shadow on the wall is a sign of misfortune: something bad will happen in that house.
- Mothers tell children not to sulk too long, or their sulk will grow a shadow and walk off.

### Kin
Shadows are fragments of the dream world, kin to the other things that wander out of it. They are not night spirits, though folk often mistake them for one: a night spirit loves the dark, and a shadow dies of it.
|cs|
**Kus snového světa, který se zatoulal do našeho: stín, který nikdo nevrhá.** Učenci mu říkají *stín* nebo *úlomek*, lid „stín navíc“.

### Podoba
Stín vypadá jako každý jiný stín, protože se řídí stejnými zákony. Leží naplocho na zdech, podlahách a stropech, natahuje se a zkracuje, jak se hýbe světlo, a umí na sebe vzít jakýkoli tvar: muže, psa, zkroucenou větev, kabát na věšáku. Na dobře osvětlené zdi mezi ostatními stíny prostě splyne. Většina lidí si ho nikdy nevšimne. Kdo si ho všimne, obvykle díky počítání: napočítá o jeden stín víc, než kolik je lidí a věcí, které by je vrhaly.

### Původ
Každý stín je odraz snového světa, té spirály za závojem, kde všechno, co se tu stane, zanechá stopu. Jako všechny úlomky toho světa se rodí z naší skutečnosti: něco, co kdosi udělal nebo pocítil, ho kdysi vrhlo. Učenci k tomu vztahují rčení „vrhat dlouhý stín“. Většina se rodí z okamžiku: z návalu vzteku, ze zlomyslné myšlenky, ze strachu, který přišel a odešel.

Hledat toho, kdo stín stvořil, není moudré. Každý jich za život vrhl mnoho, aniž to tušil, a okamžitý cit se nedá vzít zpět, leda by ho někdo uhasil přímo ve snovém světě, a to je mnohem těžší než poradit si se stínem. Stíny se samy objevují tam, kde je hranice mezi naším světem a snovým tenká, ale většinu jich někdo přivolá úmyslně: sesilatel, který chce mít oči na zdi.

### Povaha
Stín žije ze světla jako každý stín. Lucerna, krb nebo svíčka za jeho zády ho posilují; světlo ze všech stran, které žádnému stínu nenechá místo, ho pálí. V úplné tmě nedokáže nic a pomalu slábne, až se rozplyne.

Ponechaný sám sobě je stín netečný. Číhá, dívá se a poslouchá. Když mu někdo hrozí, zaútočí.

### Jak jedná
Přivolaný stín slouží tomu, kdo ho přivolal. Nejčastěji jako zvěd: leží na zdi světnice mezi stíny nábytku a jeho pán se dozví, co se tam mluví. Na pánův povel umí i bojovat, ale bojovník to není: jeho dotek je spíš studený než smrtelný, a když je zle zraněný, vyklouzne nejbližší škvírou.

### Jak si s ním poradit
- **Jak ho poznat.** Počítejte stíny. Vědmák ho vycítí jako každého běsa.
- **Jak ho nepustit dál.** Železo na prahu a uvnitř žádné světlo: kde nic nevrhá stín, tam stín nepřijde.
- **Jak mu ublížit.** Obyčejné ostří jím projde. Stříbro a magie ho zraní, oheň nejvíc. Světlo ze všech stran ho pálí, takže kruh luceren je klec.
- **Jak se ho zbavit.** Zhasněte všechna světla a počkejte. V úplné tmě zeslábne a rozplyne se sám.
- **Jak najít, kdo ho stvořil.** Nehledejte. Snazší je poradit si se stínem.

### V lidové víře
- Stín navíc na zdi je znamení neštěstí: v tom domě se stane něco zlého.
- Matky říkají dětem, ať netrucují moc dlouho, jinak jim z trucování naroste stín a odejde.

### Příbuzní
Stíny jsou úlomky snového světa, příbuzné dalším věcem, které z něj zabloudí. Noční duchové to nejsou, i když si je s nimi lidé často pletou: noční duch miluje tmu, a stín v ní umírá.$q$, $q$subtitle: Medium fiend (dream-world fragment), ordinary |cs| Střední běs (úlomek snového světa), obyčejný
armour: none (0) |cs| žádná (0)
speed: 6 m, along walls, floors and ceilings, wherever a shadow could fall |cs| 6 m, po zdech, podlahách a stropech, kamkoli by mohl padnout stín
threat: d4
body: 9
soul: 4
charisma: 4
skills: Acrobatics +3 (sneaking among shadows), Urban survival +2 |cs| Akrobacie +3 (plížení mezi stíny), Přežití ve městě +2
immunities: bludgeoning, piercing and slashing from weapons that aren't silvered |cs| drtivé, bodné a sečné od zbraní, které nejsou postříbřené
weaknesses: fire, radiant |cs| oheň, zář
senses: sees and hears by the light that casts it; blind in darkness |cs| vidí a slyší ve světle, které ho vrhá; ve tmě je slepý
## Traits |cs| Vlastnosti
***Just a shadow.*** It looks like an ordinary shadow and can take any shape. Among other shadows on a lit wall, noticing it is a hidden saving throw, disadvantaged, unless someone counts the shadows.

***Born of light.*** With a single light behind it (a hearth, a lantern, a candle), its attacks are Precise. Light from every side that leaves no shadow deals it 1d6 radiant damage each round, and it can't hide in it.

***Wanes in darkness.*** In complete darkness it can't act or move, and loses 1 Body every minute until it disperses. Light brought back stops the waning.

***Fiend.*** Skills "against humans and beasts" (Fighter, Hunter, Juggler, Warrior, Scout) don't add their class level against it; the Ranger's and the Witcher's do.

***Passive.*** It doesn't attack unless it is threatened, discovered or ordered to.

***Back to its master.*** A summoned shadow at half Body or less flees through the nearest crack.
|cs|
***Jen stín.*** Vypadá jako obyčejný stín a umí na sebe vzít jakýkoli tvar. Mezi ostatními stíny na osvětlené zdi je všimnout si ho skrytý záchranný hod s nevýhodou, pokud stíny někdo nespočítá.

***Zrozený ze světla.*** S jediným světlem za zády (krb, lucerna, svíčka) útočí Přesně. Světlo ze všech stran, které nenechá žádný stín, mu každé kolo udělí 1k6 zářivého zranění a nemůže se v něm skrýt.

***Ve tmě slábne.*** V úplné tmě nemůže jednat ani se hýbat a každou minutu ztratí 1 Tělo, dokud se nerozplyne. Když se světlo vrátí, slábnutí ustane.

***Běs.*** Dovednosti „proti lidem a zvířatům“ (Bojovník, Lovec, Kejklíř, Válečník, Zvěd) proti němu nepřidávají úroveň povolání. Hraničář a vědmák ano.

***Netečný.*** Neútočí, dokud mu někdo nehrozí, dokud ho neodhalí nebo dokud mu to někdo nepřikáže.

***Zpátky k pánovi.*** Přivolaný stín s polovinou Těla nebo méně uprchne nejbližší škvírou.
## Actions |cs| Akce
***Cold touch.*** Reach 1 m. Hit: 1d6 + 2 ice against NPCs; against player characters, threat die d4.
|cs|
***Ledový dotek.*** Dosah 1 m. Zásah: 1k6 + 2 ledové proti NPC; proti hráčským postavám kostka hrozby k4.$q$,
  '/img/adventures/vune-perniku/stinovy-zved.webp', 0);

with e as (
  insert into public.wiki_entries (adventure_id, category, title, body, image_url)
  select a.id, 'bestiary', 'Stín', $q$**Kus snového světa, který se zatoulal do našeho: stín, který nikdo nevrhá.** Učenci mu říkají *stín* nebo *úlomek*, lid „stín navíc“.

### Podoba
Stín vypadá jako každý jiný stín, protože se řídí stejnými zákony. Leží naplocho na zdech, podlahách a stropech, natahuje se a zkracuje, jak se hýbe světlo, a umí na sebe vzít jakýkoli tvar: muže, psa, zkroucenou větev, kabát na věšáku. Na dobře osvětlené zdi mezi ostatními stíny prostě splyne. Většina lidí si ho nikdy nevšimne. Kdo si ho všimne, obvykle díky počítání: napočítá o jeden stín víc, než kolik je lidí a věcí, které by je vrhaly.

### Původ
Každý stín je odraz snového světa, té spirály za závojem, kde všechno, co se tu stane, zanechá stopu. Jako všechny úlomky toho světa se rodí z naší skutečnosti: něco, co kdosi udělal nebo pocítil, ho kdysi vrhlo. Učenci k tomu vztahují rčení „vrhat dlouhý stín“. Většina se rodí z okamžiku: z návalu vzteku, ze zlomyslné myšlenky, ze strachu, který přišel a odešel.

Hledat toho, kdo stín stvořil, není moudré. Každý jich za život vrhl mnoho, aniž to tušil, a okamžitý cit se nedá vzít zpět, leda by ho někdo uhasil přímo ve snovém světě, a to je mnohem těžší než poradit si se stínem. Stíny se samy objevují tam, kde je hranice mezi naším světem a snovým tenká, ale většinu jich někdo přivolá úmyslně: sesilatel, který chce mít oči na zdi.

### Povaha
Stín žije ze světla jako každý stín. Lucerna, krb nebo svíčka za jeho zády ho posilují; světlo ze všech stran, které žádnému stínu nenechá místo, ho pálí. V úplné tmě nedokáže nic a pomalu slábne, až se rozplyne.

Ponechaný sám sobě je stín netečný. Číhá, dívá se a poslouchá. Když mu někdo hrozí, zaútočí.

### Jak jedná
Přivolaný stín slouží tomu, kdo ho přivolal. Nejčastěji jako zvěd: leží na zdi světnice mezi stíny nábytku a jeho pán se dozví, co se tam mluví. Na pánův povel umí i bojovat, ale bojovník to není: jeho dotek je spíš studený než smrtelný, a když je zle zraněný, vyklouzne nejbližší škvírou.

### Jak si s ním poradit
- **Jak ho poznat.** Počítejte stíny. Vědmák ho vycítí jako každého běsa.
- **Jak ho nepustit dál.** Železo na prahu a uvnitř žádné světlo: kde nic nevrhá stín, tam stín nepřijde.
- **Jak mu ublížit.** Obyčejné ostří jím projde. Stříbro a magie ho zraní, oheň nejvíc. Světlo ze všech stran ho pálí, takže kruh luceren je klec.
- **Jak se ho zbavit.** Zhasněte všechna světla a počkejte. V úplné tmě zeslábne a rozplyne se sám.
- **Jak najít, kdo ho stvořil.** Nehledejte. Snazší je poradit si se stínem.

### V lidové víře
- Stín navíc na zdi je znamení neštěstí: v tom domě se stane něco zlého.
- Matky říkají dětem, ať netrucují moc dlouho, jinak jim z trucování naroste stín a odejde.

### Příbuzní
Stíny jsou úlomky snového světa, příbuzné dalším věcem, které z něj zabloudí. Noční duchové to nejsou, i když si je s nimi lidé často pletou: noční duch miluje tmu, a stín v ní umírá.$q$, '/img/adventures/vune-perniku/stinovy-zved.webp'
  from public.adventures a where a.holds_bestiary
  returning id
), linked as (
  update public.creatures set wiki_entry_id = (select id from e) where id = 'shadow' returning wiki_entry_id
)
insert into public.wiki_stat_blocks (entry_id, body)
select wiki_entry_id, $q$name: Stín
subtitle: Střední běs (úlomek snového světa), obyčejný
armour: žádná (0)
speed: 6 m, po zdech, podlahách a stropech, kamkoli by mohl padnout stín
threat: d4
body: 9
soul: 4
charisma: 4
skills: Akrobacie +3 (plížení mezi stíny), Přežití ve městě +2
immunities: drtivé, bodné a sečné od zbraní, které nejsou postříbřené
weaknesses: oheň, zář
senses: vidí a slyší ve světle, které ho vrhá; ve tmě je slepý

## Vlastnosti
***Jen stín.*** Vypadá jako obyčejný stín a umí na sebe vzít jakýkoli tvar. Mezi ostatními stíny na osvětlené zdi je všimnout si ho skrytý záchranný hod s nevýhodou, pokud stíny někdo nespočítá.

***Zrozený ze světla.*** S jediným světlem za zády (krb, lucerna, svíčka) útočí Přesně. Světlo ze všech stran, které nenechá žádný stín, mu každé kolo udělí 1k6 zářivého zranění a nemůže se v něm skrýt.

***Ve tmě slábne.*** V úplné tmě nemůže jednat ani se hýbat a každou minutu ztratí 1 Tělo, dokud se nerozplyne. Když se světlo vrátí, slábnutí ustane.

***Běs.*** Dovednosti „proti lidem a zvířatům“ (Bojovník, Lovec, Kejklíř, Válečník, Zvěd) proti němu nepřidávají úroveň povolání. Hraničář a vědmák ano.

***Netečný.*** Neútočí, dokud mu někdo nehrozí, dokud ho neodhalí nebo dokud mu to někdo nepřikáže.

***Zpátky k pánovi.*** Přivolaný stín s polovinou Těla nebo méně uprchne nejbližší škvírou.

## Akce
***Ledový dotek.*** Dosah 1 m. Zásah: 1k6 + 2 ledové proti NPC; proti hráčským postavám kostka hrozby k4.$q$ from linked;

-- Vůně perníku: the shadow scout, Lidovid's part hidden
with e as (
  insert into public.wiki_entries (adventure_id, category, title, body, image_url)
  select a.id, 'bestiary', 'Stínový zvěd', $q$**Stín ze snového světa, kterého páni ze Šerodolu poslali slídit.** Vypadá a chová se jako každý *stín* (viz bestiář): leží na zdi mezi ostatními stíny, ve světle sílí, ve tmě slábne, ostří jím projde, stříbro, magie a oheň ho zraní.

V údolí se mu říká *stín navíc*. Kdo ho na zdi napočítá, tomu se prý v domě stane něco zlého, a hostinský Ondřej radí každému, ať stíny počítá a když jich je moc, ať potichu odejde.

Do domu, kde je na prahu železo a uvnitř žádné světlo, nepřijde.

:::secret {#stzlid01}

:::$q$, '/img/adventures/vune-perniku/stinovy-zved.webp'
  from public.adventures a where a.name = 'Vůně perníku'
  returning id
), secret as (
  insert into public.wiki_secrets (entry_id, id, body) select id, 'stzlid01', $q$### Lidovidovo vojsko
Stínoví zvědové jsou Lidovidovi. Prostřední z pánů je přivolává ze snového světa a posílá je skrz vyřezávané figurky a slaměné panenky, které páni rozdávají do každého domu. Stín stojí u figurky na parapetu nebo pod ní za policí a poslouchá, a co uslyší, ví Lidovid. Je jich celé vojsko, a proto Lidovid ví o každém v kraji věci, které by vědět neměl.

Odhalený zvěd bojuje, ale moc neublíží. Když ztratí polovinu Těla, uprchne škvírou zpátky k pánovi a Lidovid se dozví, kdo ho viděl.$q$ from e
)
insert into public.wiki_stat_blocks (entry_id, body)
select id, $q$name: Stínový zvěd
subtitle: Střední běs (úlomek snového světa), obyčejný
armour: žádná (0)
speed: 6 m, po zdech a podlaze
threat: k4
body: 9
soul: 4
charisma: 4
skills: Akrobacie +3 (plížení), Přežití ve městě +2
immunities: drtivé, bodné a sečné od zbraní, které nejsou postříbřené
weaknesses: oheň, zář

## Vlastnosti
***Jen stín.*** Vypadá jako obyčejný stín, dokud ho někdo nespočítá. Kde není světlo, tam být nemůže.

***Běs.*** Dovednosti „proti lidem a zvířatům“ (Bojovník, Lovec, Kejklíř, Válečník, Zvěd) proti němu nepřidávají úroveň povolání. Hraničář a vědmák ano.

***Zpátky k pánovi.*** S polovinou Těla nebo méně uprchne nejbližší škvírou.

## Akce
***Ledový dotek.*** Dosah 1 m. Zásah: 1k6 + 2 ledové proti NPC; proti hráčským postavám kostka hrozby k4.$q$ from e;
