-- Blessing and Curse are instant (alpha test, 2026-12-01): they give the caster something to do every round.

update perks set duration = 'instantaneous' where id in ('blessing', 'curse');

update perks set description = replace(replace(description,
  'It lasts until the next sunset or sunrise. A target can carry only **one blessing** at a time.',
  'The blessing is **instant**: the manoeuvre and the bonus die go to the target''s **next roll** with that skill, and the Danger Level drops right away. Cast it again for the next roll.'),
  'Trvá do nejbližšího soumraku nebo úsvitu. Každý cíl může mít jen **jedno požehnání**.',
  'Požehnání je **okamžité**: manévr a bonusová kostka platí na **příští hod** cíle s touto schopností a Ohrožení klesne hned. Na další hod ho sešli znovu.')
where id = 'blessing';

update perks set description = replace(replace(description,
  'It lasts until the next sunset or sunrise. A target can carry only **one curse** at a time.',
  'The curse is **instant**: the penalty hits the target''s **next roll** with that skill, and the Danger Level rises right away. Cast it again for the next roll.'),
  'Trvá do nejbližšího soumraku nebo úsvitu. Každý cíl může mít jen **jedno prokletí**.',
  'Prokletí je **okamžité**: postih platí na **příští hod** cíle s touto schopností a Ohrožení stoupne hned. Na další hod ho sešli znovu.')
where id = 'curse';
