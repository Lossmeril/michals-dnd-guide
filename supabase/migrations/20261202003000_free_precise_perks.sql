-- Perks name the manoeuvre: "you gain free Precise" instead of "you have advantage"
update public.perks set description =
  replace(replace(
    regexp_replace(
      regexp_replace(description, '\mYou (have|gain) (an )?advantage\M', 'You gain free Precise', 'g'),
      '\myou (have|gain) (an )?advantage\M', 'you gain free Precise', 'g'),
    'Máš výhodu', 'Získáváš Přesně zdarma'),
    'máš výhodu', 'získáváš Přesně zdarma')
where description ~* '\myou (have|gain) (an )?advantage\M' or description ~* 'máš výhodu';

-- Philosopher merges into Distiller, which moves from Transmuter to Mixer
update public.perks set description = 'You gain free Precise on Elixirs and Alchemy knowledge: making, dosing and identifying elixirs, and knowing substances, ingredients, recipes and artefacts. |cs| Získáváš Přesně zdarma na elixíry a alchymistické znalosti: výroba, dávkování a určování elixírů a znalost látek, surovin, receptů a artefaktů.'
where id = 'distiller';
update public.perk_requirements set required_perk_id = 'mixer'
where perk_id = 'distiller' and required_perk_id = 'transmuter';
update public.character_perks cp set perk_id = 'distiller'
where cp.perk_id = 'philosopher' and not exists (
  select 1 from public.character_perks o where o.character_id = cp.character_id and o.perk_id = 'distiller');
delete from public.character_perks where perk_id = 'philosopher';
delete from public.perks where id = 'philosopher';
