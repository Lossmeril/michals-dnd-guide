-- Split the Incantor's "Blessings and curses" core spell into two core spells: Blessing and Curse.

insert into perks (id, name, flavour, description, kind, components, range, duration)
values
(
  'blessing',
  'Blessing |cs| Požehnání',
  'Whether you believe in magic or not, the words do help keep a clear head. |cs| Ať už věříte na magii, nebo ne, zůstává faktem, že jeho slova pomáhají udržet čistou hlavu.',
  $$The simplest form of magic: a plain spell that helps the target in what they're doing. It's spoken, and in folk tradition it usually starts with *may*: *"May your hand be steady and sure in the fight…"*

You name **one skill** the blessing covers (foot close combat, acrobatics, …). The blessing can:

- give the target **any one manoeuvre free**,
- **lower** the target's current **Danger Level**,
- give the target a **d4 bonus die**.

It lasts until the next sunset or sunrise. A target can carry only **one blessing** at a time.

A core spell can't heal or hurt. It's a way to back up the party from the second line: pick what your friend needs. One lying in the mud at Danger Level 4 will thank you more for dropping it to 3 than for a Quick. |cs| Požehnání je nejjednodušší podoba magie: prosté kouzlo, které cíli pomůže v jeho snahách. Má verbální podobu, v lidových zdrojích typicky začínající slovy *ať*, *kéž* nebo *nechť*: *„Ať je tvoje ruka pevná a rozhodná při boji…“*

Určíš **jednu schopnost**, na kterou požehnání platí (pěší boj zblízka, akrobacie, …). Požehnání může cíli:

- poskytnout **jakýkoli manévr zdarma**,
- **snížit** současné **Ohrožení**,
- dát **bonusovou kostku k4**.

Trvá do nejbližšího soumraku nebo úsvitu. Každý cíl může mít jen **jedno požehnání**.

Základní kouzlo nedokáže léčit ani přímo ublížit. Je to způsob, jak z druhé linie podpořit spolubojovníky: vyber, co tvůj přítel potřebuje. Kdo leží v bahně s Ohrožením 4, ocení spíš snížení zpět na 3 než manévr Rychle.$$,
  'spell',
  '{verbal,somatic}',
  'Touch, symbolic touch or sight |cs| Dotyk, symbolický dotyk nebo dohled',
  'short'
),
(
  'curse',
  'Curse |cs| Prokletí',
  'I curse you! And I curse your children! |cs| Proklínám tě! A proklínám tvoje děti!',
  $$The opposite of a blessing: it makes the target's life harder. It's spoken, and in folk tradition it usually starts with *may*: *"May your tongue tie itself in knots…"*

You name **one skill** the curse covers (foot close combat, acrobatics, …). The curse can:

- give the target **any one penalty** (Imprecise, Slow, Feeble or Foolish),
- **raise** the current **Danger Level** of a **player character**.

It lasts until the next sunset or sunrise. A target can carry only **one curse** at a time. |cs| Prokletí je opak požehnání: aktivně znepříjemňuje život svému cíli. Má verbální podobu, v lidových zdrojích typicky začínající slovy *ať*, *kéž* nebo *nechť*: *„Ať se ti zaplete jazyk…“*

Určíš **jednu schopnost**, na kterou prokletí platí (pěší boj zblízka, akrobacie, …). Prokletí může cíli:

- udělit **jakýkoli postih** (Nepřesně, Pomalu, Chabě nebo Hloupě),
- **zvýšit** současné **Ohrožení**, jde-li o **hráčskou postavu**.

Trvá do nejbližšího soumraku nebo úsvitu. Každý cíl může mít jen **jedno prokletí**.$$,
  'spell',
  '{verbal,somatic}',
  'Touch, symbolic touch or sight |cs| Dotyk, symbolický dotyk nebo dohled',
  'short'
);

insert into class_perks (class_id, perk_id, is_core, sort)
values ('incantor', 'blessing', true, 0), ('incantor', 'curse', true, 1);

delete from class_perks where perk_id = 'blessings-and-curses';
delete from perks where id = 'blessings-and-curses';

update perks
set description = replace(replace(description,
  'an Incantor''s Blessings and Curses', 'an Incantor''s Blessing or Curse'),
  'Zaříkávačovo Požehnání a prokletí', 'Zaříkávačovo Požehnání nebo Prokletí')
where id = 'cursebreaker';
