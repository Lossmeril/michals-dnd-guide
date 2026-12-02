-- Substances, traps and artificial life as core perks: free with the class, like core spells
insert into public.perks (id, name, flavour, description, kind, cost_amount, cost_resource, cost_unit) values
('artificial-life', 'Artificial life |cs| Umělý život', 'Clay, a word, and a long night. |cs| Hlína, slovo a dlouhá noc.', 'In a ritual lasting a day and a night, you set a shem (a clay ball, a gem, a scroll of runes) into a lifeless body up to human size and bring it to life. It''s your companion: mute, literal-minded and good at simple tasks. It lasts until the next solstice or equinox, when you can renew it for 1 Material per point of its Bond. You can have one at a time. |cs| Rituálem, který trvá den a noc, vložíš šém (hliněnou kuličku, drahokam, svitek s runami) do neživého těla velkého nanejvýš jako člověk a oživíš ho. Je to tvůj pomocník: němý, doslovný a dobrý na jednoduché úkoly. Vydrží do nejbližšího slunovratu nebo rovnodennosti, kdy ho můžeš obnovit za 1 Materiál za bod jeho Pouta. Můžeš mít jen jednoho.', 'perk', 5, 'material', 'per point of Bond |cs| za bod Pouta'),
('explosives-corrosives-gases', 'Explosives, corrosives and gases |cs| Výbušniny, žíraviny a plyny', 'Stand further back. Further. |cs| Ustup. Ještě kousek.', 'You make bombs, acids and gases that act at once and hit everything around them: full strength where they go off, 1 less for every metre further out. Gas keeps its full strength in a closed room no wider than its reach. Explosives and acids also work on doors and walls.
Choose its strength (up to your Soul pool), one effect, and a giveaway that lets others spot it. Damage is the strength in d6. See Traps and hazards in the rulebook. |cs| Vyrábíš bomby, kyseliny a plyny, které působí hned a zasáhnou všechno kolem: plnou silou tam, kde vybuchnou, a o 1 méně za každý další metr. Plyn si drží plnou sílu v zavřené místnosti, která není širší než jeho dosah. Výbušniny a kyseliny působí i na dveře a zdi.
Zvol sílu (nejvýš tvůj zdroj Duše), jeden účinek a prozrazení, podle kterého se dá odhalit. Zranění je síla v k6. Viz Nástrahy v pravidlech.', 'perk', 2, 'material', 'per point of strength |cs| za bod síly'),
('elixirs', 'Elixirs |cs| Elixíry', 'Drink it all. Don''t ask what''s in it. |cs| Vypij to do dna. Neptej se, co v tom je.', 'You brew elixirs that work for the drinker''s next action.
i) Skill: a free Precise, Mighty or Cunning with one named skill.
ii) Master: a strong version of one of those.
iii) Wonder: an ability no human has, like flying, walking on calm water or seeing in the dark. It''s rolled with a plain 2d6; you add your Alchemist level. |cs| Vaříš elixíry, které působí na další akci toho, kdo je vypije.
i) Zběhlosti: Přesně, Mocně nebo Lstivě zdarma s jednou jmenovanou dovedností.
ii) Mistrovský: silná verze jednoho z nich.
iii) Zázračný: schopnost, kterou žádný člověk nemá, třeba létání, chůze po klidné vodě nebo vidění ve tmě. Hází se čistými 2k6; ty si přičítáš úroveň Alchymisty.', 'perk', 2, 'material', 'for a skill elixir; 3 for a master, 5 for a wonder elixir |cs| za elixír zběhlosti; 3 za mistrovský, 5 za zázračný'),
('potions', 'Potions |cs| Lektvary', 'It stings. That means it''s working. |cs| Štípe to. To znamená, že to zabírá.', 'You make a potion for one kind of Body Scar (burns, cuts, fever). When such a Scar is healed, the patient pays from the potion''s points instead of their own. It can be shared, and it keeps. Anyone can try this; you add your Medic level. |cs| Vyrobíš lektvar na jeden druh Jizvy Těla (popáleniny, řezné rány, horečku). Když se taková Jizva léčí, pacient platí z bodů lektvaru místo ze svých. Dá se rozdělit a vydrží. Zkusit to může kdokoli; ty si přičítáš úroveň Mastičkáře.', 'perk', 1, 'material', 'per point stored |cs| za uložený bod'),
('swallowed-poisons', 'Swallowed poisons |cs| Polykané jedy', 'The dose makes the poison, and so do you. |cs| Jed dělá dávka. A taky ty.', 'You brew poisons for food and drink, for humans, humanoids and animals. One dose affects one victim, from the next sunrise or sunset to the one after. Anyone can try this; you add your Medic level.
Choose its strength (up to your Soul pool), one effect, and a giveaway that lets others spot it. Damage is the strength in d6. See Traps and hazards in the rulebook. |cs| Vaříš jedy do jídla a pití, na lidi, humanoidy a zvířata. Jedna dávka zasáhne jednu oběť, od příštího východu nebo západu slunce do toho dalšího. Zkusit to může kdokoli; ty si přičítáš úroveň Mastičkáře.
Zvol sílu (nejvýš tvůj zdroj Duše), jeden účinek a prozrazení, podle kterého se dá odhalit. Zranění je síla v k6. Viz Nástrahy v pravidlech.', 'perk', 1, 'material', 'per point of strength, per dose |cs| za bod síly, za dávku'),
('contact-poisons', 'Contact poisons |cs| Kontaktní jedy', 'A scratch is enough. |cs| Stačí škrábnutí.', 'You brew poisons that work through a wound, the mouth or the eyes, on humans, humanoids and animals; on unbroken skin they do nothing. They can coat a blade or an arrowhead. One dose affects one victim, from the next sunrise or sunset to the one after. To work at once in a fight, it must be Fast (Unusual poison, Medic).
Choose its strength (up to your Soul pool), one effect, and a giveaway that lets others spot it. Damage is the strength in d6. See Traps and hazards in the rulebook. |cs| Vaříš jedy, které působí ranou, ústy nebo očima, na lidi, humanoidy a zvířata; na neporušené kůži nedělají nic. Dá se jimi natřít čepel nebo hrot šípu. Jedna dávka zasáhne jednu oběť, od příštího východu nebo západu slunce do toho dalšího. Aby jed v boji působil hned, musí být Rychlý (Neobvyklý jed, Mastičkář).
Zvol sílu (nejvýš tvůj zdroj Duše), jeden účinek a prozrazení, podle kterého se dá odhalit. Zranění je síla v k6. Viz Nástrahy v pravidlech.', 'perk', 1, 'material', 'per point of strength, per dose |cs| za bod síly, za dávku'),
('mechanical-traps', 'Mechanical traps |cs| Mechanické pasti', 'Mind the third step. |cs| Pozor na třetí schod.', 'You build traps with a trigger (a plate, a wire, a lid): darts, blades, nets, alarms. They work at once. One that catches several people costs 1 Material more.
Choose its strength (up to your Soul pool), one effect, and a giveaway that lets others spot it. Damage is the strength in d6. See Traps and hazards in the rulebook. |cs| Stavíš pasti se spouští (destička, drát, víko): šipky, čepele, sítě, poplachy. Působí hned. Past, která chytí víc lidí, stojí o 1 Materiál víc.
Zvol sílu (nejvýš tvůj zdroj Duše), jeden účinek a prozrazení, podle kterého se dá odhalit. Zranění je síla v k6. Viz Nástrahy v pravidlech.', 'perk', 1, 'material', 'per point of strength |cs| za bod síly'),
('narcotics', 'Narcotics |cs| Narkotika', 'The frogs will explain everything. |cs| Žáby ti všechno vysvětlí.', 'You brew narcotics for food and drink that work on the mind of humans, humanoids and animals: Charmed, Frightened, a Soul or Charisma Scar, visions. One dose affects one victim, from the next sunrise or sunset to the one after.
Choose its strength (up to your Soul pool), one effect, and a giveaway that lets others spot it. Damage is the strength in d6. See Traps and hazards in the rulebook. |cs| Připravuješ narkotika do jídla a pití, která působí na mysl lidí, humanoidů a zvířat: Okouzlený, Vystrašený, Jizva Duše nebo Vlivu, vidění. Jedna dávka zasáhne jednu oběť, od příštího východu nebo západu slunce do toho dalšího.
Zvol sílu (nejvýš tvůj zdroj Duše), jeden účinek a prozrazení, podle kterého se dá odhalit. Zranění je síla v k6. Viz Nástrahy v pravidlech.', 'perk', 1, 'material', 'per point of strength, per dose |cs| za bod síly, za dávku'),
('wild-traps', 'Wild traps |cs| Pasti v divočině', 'Something will come by. Something always does. |cs| Něco půjde kolem. Vždycky něco jde.', 'You set snares, deadfalls and staked pits, with a tripline or bait. They work at once.
Choose its strength (up to your Soul pool), one effect, and a giveaway that lets others spot it. Damage is the strength in d6. See Traps and hazards in the rulebook. |cs| Líčíš oka, sklopce a jámy s kůly, s nataženým provázkem nebo návnadou. Působí hned.
Zvol sílu (nejvýš tvůj zdroj Duše), jeden účinek a prozrazení, podle kterého se dá odhalit. Zranění je síla v k6. Viz Nástrahy v pravidlech.', 'perk', 1, 'material', 'per point of strength |cs| za bod síly');

insert into public.class_perks (class_id, perk_id, is_core, sort) values
('alchemist', 'artificial-life', true, 1),
('alchemist', 'explosives-corrosives-gases', true, 2),
('alchemist', 'elixirs', true, 3),
('medic', 'potions', true, 4),
('medic', 'swallowed-poisons', true, 5),
('rogue', 'contact-poisons', true, 6),
('rogue', 'mechanical-traps', true, 7),
('shaman', 'narcotics', true, 8),
('hunter', 'wild-traps', true, 9);

update public.rulebook_pages set content = replace(replace(content, ':::note[Lasting magic items]', '## Artificial life {#artificial-life}

An Alchemist can bring a lifeless body up to human size to life, by setting a **shem** into it: a clay ball, a gem, a scroll of runes. The ritual takes a day and a night and costs **5 :material per point of Bond**. The being is a [companion](companions) with its own stat block (Undead and reanimated): mute, literal-minded and good at simple tasks.

It lasts until the next solstice or equinox. Renewing it then costs **1 :material per point of its Bond**. An Alchemist can have one at a time.

:::note[Lasting magic items]'), ':::note[Trvalé magické předměty]', '## Umělý život {#artificial-life}

Alchymista dokáže oživit neživé tělo velké nanejvýš jako člověk, když do něj vloží **šém**: hliněnou kuličku, drahokam, svitek s runami. Rituál trvá den a noc a stojí **5 :material za bod Pouta**. Bytost je [pomocník](companions) s vlastními statistikami (Nemrtví a oživení): němá, doslovná a dobrá na jednoduché úkoly.

Vydrží do nejbližšího slunovratu nebo rovnodennosti. Obnovit ji pak stojí **1 :material za bod jejího Pouta**. Alchymista může mít jen jednu.

:::note[Trvalé magické předměty]') where slug = 'substances';
update public.rulebook_pages set content = replace(replace(content, 'not core spells (they come', 'not core spells and core perks (they come'), 'ne základní kouzla (ta jsou', 'ne základní kouzla a základní perky (ty jsou') where slug = 'leveling';
