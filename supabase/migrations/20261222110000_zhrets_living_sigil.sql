-- Living sigil (Zhrets, 2026-12-22): a forest or a body of water bound as a
-- sigil, cast through like an Eye sigil. Needs Water bending, Manipulate
-- plants and Eye sigil. Soul by size; oceans and continent-spanning forests
-- can't be bound.

insert into perks (id, name, kind, flavour, cost_amount, cost_resource, cost_unit, components, range, duration, school, casting_time, description) values
('living-sigil', 'Living sigil |cs| Živý obrazec', 'spell',
 'The forest has eyes. They''re yours. |cs| Les má oči. Tvoje.',
 2, 'soul', 'per size step (see the table) |cs| za stupeň velikosti (viz tabulka)',
 '{verbal,somatic}',
 'The bound forest or body of water |cs| Spoutaný les nebo vodní plocha',
 'long', 'divination', 'From sunset to sunrise |cs| Od západu do východu slunce',
 'You bind a **whole forest or body of water** to yourself as a sigil. The ritual takes a night spent in it, and Soul by its size:

| Size | Forest | Water | Soul |
|---|---|---|---|
| **1** | A grove, a copse | A pond, a spring and its brook | 2 |
| **2** | A wood round a village | A lake, a river through one valley | 4 |
| **3** | A forest a day''s walk across | A great lake, a river through a region | 6 |
| **4** | A great forest, days across | An inland sea, a river through a whole land | 8 |
| — | A forest spanning a continent | The ocean | Impossible |

It then works as an **Eye sigil** whose area is the whole forest or water: you cast through it on anything in it or on it, as if you were there, with any magic you have; each action costs 1 point of its pool to attempt, and failures are averted only from its pool. **Plant magic and Hydromancy** come with it, with no extra Material; every other school costs 1 Material more, as for any sigil.

- **The pool** is fed with Material, 1 per point, up to your Soul pool, at any sunrise or sunset you spend there. Spent points don''t come back on their own.
- **No alarm for every hare:** you name what you want to feel when it comes in (a person, a kind of creature, fire, axes, boats), and only that wakes you.
- **One living sigil at a time,** on top of your Eye sigil. Binding a new one frees the old.
- **It lasts until the next solstice or equinox.** Renewing it then takes the ritual again, at half the Soul.
- **It ends early** if the forest burns or is felled, or the water dries up or is poisoned, beyond half its size.

|cs|

Spoutáš se sebou jako obrazec **celý les nebo vodní plochu**. Obřad trvá noc strávenou v něm a stojí Duši podle velikosti:

| Velikost | Les | Voda | Duše |
|---|---|---|---|
| **1** | Háj, remíz | Rybník, pramen a jeho potok | 2 |
| **2** | Les kolem vesnice | Jezero, řeka jedním údolím | 4 |
| **3** | Les na den chůze napříč | Velké jezero, řeka celým krajem | 6 |
| **4** | Hvozd na několik dní napříč | Vnitrozemské moře, řeka celou zemí | 8 |
| — | Les přes celý kontinent | Oceán | Nemožné |

Pak funguje jako **Znak oka**, jehož oblastí je celý les nebo voda: skrz něj sesíláš na cokoli v něm nebo na něm, jako bys tam byl, jakoukoli magií, kterou máš; každá akce stojí 1 bod jeho zásoby jen za pokus a neúspěchy odvracíš jen z jeho zásoby. **Magie rostlin a Hydromancie** jsou v něm bez dalšího Materiálu; každá jiná škola stojí o 1 Materiál víc, jako u každého obrazce.

- **Zásobu** plníš Materiálem, 1 za bod, nanejvýš do své zásoby Duše, při každém východu nebo západu slunce, který tam strávíš. Utracené body se samy nevracejí.
- **Žádný poplach kvůli každému zajíci:** určíš, co chceš vycítit, když to přijde (člověka, druh tvora, oheň, sekery, lodě), a probudí tě jen to.
- **Jen jeden živý obrazec naráz,** navíc ke Znaku oka. Spoutáním nového se starý uvolní.
- **Trvá do příštího slunovratu nebo rovnodennosti.** Obnovit ho pak znamená obřad znovu, za polovinu Duše.
- **Skončí dřív,** když les shoří nebo je vykácen, nebo voda vyschne či je otrávena, z víc než poloviny.');

insert into class_perks (class_id, perk_id, is_core, sort) values
('zhrets', 'living-sigil', false, 10);

insert into perk_requirements (perk_id, kind, required_perk_id) values
('living-sigil', 'has_perk', 'water-bending'),
('living-sigil', 'has_perk', 'manipulate-plants'),
('living-sigil', 'has_perk', 'eye-sigil');
