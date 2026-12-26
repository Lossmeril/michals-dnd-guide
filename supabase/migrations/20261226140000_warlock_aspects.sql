-- Warlock: the blade and fire-shield perks go to the Paladin, the evocation
-- spells thrown from afar to the Battlemage; Perun's wrath is gone.

update public.perk_requirements set required_perk_id = 'paladin'
 where kind = 'has_aspect' and required_perk_id = 'battlemage' and perk_id in ('spellblade', 'flame-blade');

update public.perk_requirements set required_perk_id = 'battlemage'
 where kind = 'has_aspect' and required_perk_id = 'paladin' and perk_id in ('force-stones', 'peruns-arrow');

-- Fire shield had no requirement
insert into public.perk_requirements (perk_id, kind, required_perk_id)
values ('fire-shield', 'has_aspect', 'paladin');

-- Nobody held it. As it was, should it come back (needed Paladin and Warlock 4):
--   spell, evocation, 3 Soul, verbal + somatic, range Sight |cs| Dohled, concentration, 3d6 lightning
--   Perun's wrath |cs| Perunův hněv
--   The storm was already here. You just told it where to strike. |cs| Bouře tu už byla. Jen jsi jí řekl, kam udeřit.
--   Only under open sky in a thunderstorm. Each round, as your action, you call a bolt onto one target in sight: 3d6 lightning, with a defense roll as for area spells. |cs| Jen pod širým nebem za bouřky. Každé kolo svou akcí svoláš blesk na jeden cíl v dohledu: 3d6 bleskem, s obranným hodem jako u plošných kouzel.
delete from public.perks where id = 'peruns-wrath';
