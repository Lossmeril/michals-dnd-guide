-- Incantor perks as in the book: Familiar and Marks of corruption take their
-- book prices and requirements, Levitate's throw price becomes a line in its
-- text, and two new perks: Fortune's nudge (Štěstíčko) and Forever and ever
-- (Až navěky...).

-- Familiar: Incantor 3, 10 Material and a level-1 Soul Scar; paid weekly in Scars
update public.perks set
  cost_amount = 10, cost_resource = 'material', cost_unit = null,
  extra_costs = '[{"amount": 1, "resource": "soul_scar", "unit": null}]',
  description = replace(replace(description,
    'Below 0 Bond it leaves and goes about its own business. |cs|',
    'Its payment is a level-1 Soul Scar every week. Below 0 Bond it leaves and goes about its own business. |cs|'),
    'Klesne-li Pouto pod 0, odejde a jde si po svém.',
    'Jeho platbou je Duševní jizva 1. úrovně každý týden. Klesne-li Pouto pod 0, odejde a jde si po svém.')
where id = 'familiar';
update public.perk_requirements set level = 3 where perk_id = 'familiar' and kind = 'class_level';

-- Marks of corruption: Incantor 2; its price is the level-2 Charisma Scar
update public.perks set
  cost_amount = 2, cost_resource = 'charisma_scar', cost_unit = null,
  description = replace(replace(description,
    'Take a **level-2 Charisma Scar** (a blank payment: no temporary points). While it lasts, pick one:',
    'The Scar is a blank payment: it gives no temporary points. While it lasts, pick one:'),
    'Vezmi si **Jizvu Vlivu 2. úrovně** (holá platba: žádné dočasné body). Dokud trvá, vyber si jedno:',
    'Jizva je holá platba: nedává žádné dočasné body. Dokud trvá, vyber si jedno:')
where id = 'marks-of-corruption';
with r as (
  insert into public.perk_requirements (perk_id, kind, level) values ('marks-of-corruption', 'class_level', 2) returning id
)
insert into public.perk_requirement_classes (requirement_id, class_id) select id, 'incantor' from r;

-- Levitate: the throw's price as its own line, as in the book
update public.perks set description = replace(replace(description,
  E'Lifting costs nothing.\n\nFor **1 Soul** you can throw it.',
  E'Lifting costs nothing.\n\n::cost{amount=1 resource=soul}\n\nYou can throw it.'),
  E'Zvednutí nic nestojí.\n\nZa **1 Duši** ho můžeš vrhnout.',
  E'Zvednutí nic nestojí.\n\n::cost{amount=1 resource=soul}\n\nMůžeš ho vrhnout.')
where id = 'levitate';

-- Fortune's nudge
insert into public.perks (id, name, kind, flavour, description, cost_amount, cost_resource) values (
  'fortunes-nudge',
  'Fortune''s nudge |cs| Štěstíčko',
  'perk',
  'The dice of fate are cast, but you can always kick the table. |cs| Kostky osudu jsou vrženy, ale vždycky se dá kopnout do stolu.',
  E'Once a day you can reroll **one die**: yours, another player''s or an NPC''s, in any kind of roll except a hidden one. The new number counts, better or worse. |cs| Jednou denně můžeš přehodit **jednu kostku**: svou, jiného hráče nebo NPC, v jakémkoli hodu kromě skrytého. Platí nové číslo, ať je lepší, nebo horší.',
  1, 'soul'
);
insert into public.class_perks (class_id, perk_id, is_core, sort) values ('incantor', 'fortunes-nudge', false, 91);

-- Forever and ever: a stronger Blessing or Curse that lasts
insert into public.perks (id, name, kind, flavour, description, cost_amount, cost_resource) values (
  'forever-and-ever',
  'Forever and ever |cs| Až navěky...',
  'perk',
  'Be rude to her for one evening and you''ve a headache guaranteed till winter. |cs| Buď na ni neurvalý jeden večer a máš zaručený bolehlav až do zimy.',
  E'Your **Blessing** or **Curse** lasts until the nearest sunrise or sunset, on one skill you name. A Blessing gives one free manoeuvre of your choice for the whole time; a Curse, one penalty.\n\n::cost{amount=3 resource=charisma}\n\nThe Blessing or Curse lasts until the nearest solstice or equinox, by the same rules. A Curse this long needs a condition that breaks it, one that can be met: *until you feed a passer-by*. |cs| Tvé **Požehnání** nebo **Prokletí** trvá do nejbližšího východu nebo západu slunce, na jednu dovednost, kterou určíš. Požehnání dává po celou dobu jeden volný manévr dle tvé volby; Prokletí jeden postih.\n\n::cost{amount=3 resource=charisma}\n\nPožehnání nebo Prokletí trvá do nejbližšího slunovratu nebo rovnodennosti, podle stejných pravidel. Takto dlouhé Prokletí potřebuje podmínku, která ho zlomí a dá se splnit: *dokud nepohostíš kolemjdoucího*.',
  1, 'charisma'
);
insert into public.class_perks (class_id, perk_id, is_core, sort) values ('incantor', 'forever-and-ever', false, 92);
insert into public.perk_requirements (perk_id, kind, required_perk_id) values
  ('forever-and-ever', 'has_perk', 'blessing'),
  ('forever-and-ever', 'has_perk', 'curse');
with r as (
  insert into public.perk_requirements (perk_id, kind, level) values ('forever-and-ever', 'class_level', 3) returning id
)
insert into public.perk_requirement_classes (requirement_id, class_id) select id, 'incantor' from r;
