-- Mighty skills (2026-12-22): DrD2's master classes had none, but five of
-- ours get one each. Zhrets stays perks only. Plus the first Shadow perks,
-- Blink and Shadow on a task.

insert into skills (class_id, name, resource, is_unique, sort, description) values
('warlord', 'Siege engines |cs| Obléhací stroje', 'soul', false, 0,
 'Building, operating, aiming and repairing siege engines (ballistae, mangonels, trebuchets, rams, siege towers), leading their crews, judging which engine a wall needs and where to place it, and defending a fortification against them.

|cs|

Stavba, obsluha, zaměřování a opravy obléhacích strojů (balist, mangonelů, trebuchetů, beranidel, obléhacích věží), vedení jejich obsluhy, odhad, jaký stroj si zeď žádá a kam ho postavit, a obrana opevnění proti nim.'),
('ravager', 'Taming great monsters |cs| Krocení velkých netvorů', 'charisma', true, 0,
 'Taming, training, riding and dealing with monsters bigger than Medium: wyverns, griffins, dragons and their like. Breaking them to the saddle, commanding them in a fight, fighting from their back, and reading what such a beast wants. The Ranger''s *Monster taming* stops at Medium; this goes on from there.

|cs|

Krocení, výcvik, jízda a jednání s netvory většími než střední: wyvernami, gryfy, draky a jim podobnými. Přivyknout je sedlu, velet jim v boji, bojovat z jejich hřbetu a rozumět tomu, co taková bestie chce. *Krocení netvorů* Hraničáře končí u středních; tohle pokračuje dál.'),
('shadow', 'Shadow magic |cs| Magie stínů', 'soul', true, 0,
 'Summoning and commanding shadows, casting shadow spells, and acting through shadows and the shadow realm. Shadows keep the laws of what they reflect: they need light to exist and can''t cross into darkness or through other shadows.

|cs|

Vyvolávání stínů a velení jim, sesílání stínových kouzel a jednání skrze stíny a říši stínů. Stíny se drží zákonů toho, co odrážejí: k bytí potřebují světlo a nemohou do tmy ani skrz jiné stíny.'),
('black-priest', 'Necromancy |cs| Nekromancie', 'soul', true, 0,
 'Casting necromancy spells: raising, binding and commanding the dead, speaking with them, working with corpses, death and decay.

|cs|

Sesílání nekromantických kouzel: oživování, poutání a ovládání mrtvých, rozmluva s nimi, práce s mrtvolami, smrtí a rozkladem.'),
('inquisitor', 'Blood magic |cs| Krvavá magie', 'soul', true, 0,
 'Casting blood magic spells: reading the truth from blood, tracing whose blood it is and what it saw, and binding and breaking spells through it.

|cs|

Sesílání kouzel krvavé magie: čtení pravdy z krve, pátrání po tom, čí krev to je a co viděla, a poutání a rušení kouzel skrze ni.');

-- Shadow perks
insert into perks (id, name, kind, flavour, cost_amount, cost_resource, range, duration, school, description) values
('blink', 'Blink |cs| Mžik', 'spell',
 'Here. There. A shadow in between. |cs| Tady. Tam. Mezi tím stín.',
 1, 'soul',
 'Up to twice your speed, to a place you see |cs| Až na dvojnásobek tvé rychlosti, na místo, které vidíš',
 'instantaneous', 'illusion',
 'You hurl yourself forward in the blink of an eye, up to **twice your speed**, to a place you can see. It isn''t teleportation: your body crosses the space in a straight line, too fast to follow, so you can''t pass through solid objects or people. During the blink you are a faint shadow, but you can still be hit.

|cs|

Mrštíš se vpřed v mžiku oka, až na **dvojnásobek své rychlosti**, na místo, které vidíš. Není to teleport: tvé tělo uletí vzdálenost v přímé čáře, příliš rychle, než aby se dalo sledovat, takže nemůžeš projít pevnými předměty ani lidmi. Během mžiku jsi jen bledý stín, ale zasáhnout tě pořád jde.'),
('shadow-on-a-task', 'Shadow on a task |cs| Stín na pochůzce', 'spell',
 'It''ll be done by sunset. One way or another. |cs| Do západu slunce bude hotovo. Tak či onak.',
 2, 'soul_scar',
 'Your own shadow |cs| Tvůj vlastní stín',
 'short', 'scrying',
 'You send your **shadow** away to carry out a task you set. It works in the shadow realm and keeps the laws of shadows: it can''t go into darkness or cross other shadows. You cast no shadow until it comes back. At the **nearest sunrise or sunset**, everything it changed in the shadow realm comes true in ours.

*Example:* your shadow slips over to your rival''s shadow, takes his shadow''s dagger and stabs his shadow with it. If nobody notices, at sunset your rival falls dead, stabbed with his own dagger.

If your shadow isn''t back with you by that sunrise or sunset, you take a **level-5 Soul Scar** instead.

|cs|

Pošleš svůj **stín** pryč, aby vykonal úkol, který mu dáš. Jedná v říši stínů a drží se zákonů stínů: nemůže do tmy ani přes jiné stíny. Dokud se nevrátí, nevrháš stín. Při **nejbližším východu nebo západu slunce** se všechno, co v říši stínů změnil, stane i v našem světě.

*Příklad:* tvůj stín se přikrade ke stínu tvého soka, vezme stínu jeho dýku a probodne jím jeho stín. Pokud si toho nikdo nevšimne, při západu slunce tvůj sok padne mrtev, probodnutý vlastní dýkou.

Pokud se tvůj stín do toho východu nebo západu slunce nevrátí, utrpíš místo toho **Duševní jizvu 5. úrovně**.');

insert into class_perks (class_id, perk_id, is_core, sort) values
('shadow', 'blink', false, 10),
('shadow', 'shadow-on-a-task', false, 11);

insert into perk_requirements (perk_id, kind, required_perk_id) values
('blink', 'has_perk', 'illusion');

-- The rulebook's Mighty classes page
update rulebook_pages set content = replace(replace(content,
$o$**Mighty classes have no skills, only perks.** Each perk builds on a skill of a lower class and rolls with that class's level: a Warlord commanding an army still rolls *Combat leadership* with their Warrior level.$o$,
$n$**Mighty classes are mostly perks.** Most perks build on a skill of a lower class and roll with that class's level: a Warlord commanding an army still rolls *Combat leadership* with their Warrior level. Five have one skill of their own, rolled with the mighty class's level: the Warlord's *Siege engines*, the Ravager's *Taming great monsters*, the Shadow's *Shadow magic*, the Necromancer's *Necromancy* and the Inquisitor's *Blood magic*.$n$),
$o$**Mocná povolání nemají dovednosti, jen perky.** Každý perk staví na dovednosti nižšího povolání a hází se s úrovní toho povolání: Vojevůdce, který velí armádě, pořád hází *Vedení v boji* se svou úrovní Válečníka.$o$,
$n$**Mocná povolání jsou hlavně perky.** Většina perků staví na dovednosti nižšího povolání a hází se s úrovní toho povolání: Vojevůdce, který velí armádě, pořád hází *Vedení v boji* se svou úrovní Válečníka. Pět jich má jednu dovednost vlastní, hozenou s úrovní mocného povolání: Vojevůdce *Obléhací stroje*, Ničitel *Krocení velkých netvorů*, Stín *Magii stínů*, Černokněžník *Nekromancii* a Inkvizitor *Krvavou magii*.$n$)
where slug = 'mighty-classes';
