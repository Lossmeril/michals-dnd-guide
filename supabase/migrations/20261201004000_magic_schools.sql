-- Magic schools (2026-12-01): the eight 5E schools, with the elements and nature split out of Evocation and Transmutation.
-- A school is a tag on a spell, not a skill: the roll still uses the casting class's skill and level.
-- It's what Detect magic and Identify name, what a resistance or ward can name, and what a sigil binds (+1 Material each, Divination free).

create type magic_school as enum (
  'divination', 'abjuration', 'conjuration', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation',
  'pyromancy', 'aeromancy', 'hydromancy', 'geomancy', 'plant', 'animal'
);

alter table perks add column school magic_school;

update perks set school = v.school::magic_school
from (values
  -- Incantor
  ('blessing', 'divination'), ('curse', 'divination'), ('eye-sigil', 'divination'), ('detect-magic', 'divination'),
  ('identify', 'divination'), ('omen', 'divination'), ('charm', 'enchantment'), ('soothing-word', 'enchantment'),
  ('familiar', 'conjuration'), ('last-rites', 'necromancy'), ('witchlight', 'evocation'),
  ('hedge-tricks', 'transmutation'), ('levitate', 'transmutation'), ('mending', 'transmutation'), ('whisper', 'transmutation'),
  -- Druid
  ('earth-bending', 'geomancy'), ('earthquake', 'geomancy'), ('into-the-rock', 'geomancy'), ('seismic-sense', 'geomancy'),
  ('shape-stone', 'geomancy'), ('sling-stones', 'geomancy'), ('stone-rampart', 'geomancy'), ('stone-thorns', 'geomancy'),
  ('water-bending', 'hydromancy'), ('create-or-destroy-water', 'hydromancy'), ('drowners-grip', 'hydromancy'),
  ('fog-bank', 'hydromancy'), ('purify', 'hydromancy'), ('scalding-steam', 'hydromancy'), ('vodyanoys-breath', 'hydromancy'),
  ('walking-the-water', 'hydromancy'), ('rain-caller', 'aeromancy'),
  ('manipulate-plants', 'plant'), ('barkskin', 'plant'), ('bramble-snare', 'plant'), ('good-berries', 'plant'),
  ('sprout', 'plant'), ('thorn-whip', 'plant'), ('without-a-trace', 'plant'), ('commune-with-nature', 'divination'),
  -- Warlock
  ('fire-bending', 'pyromancy'), ('burning-hands', 'pyromancy'), ('fire-shield', 'pyromancy'), ('fireball', 'pyromancy'),
  ('flame-blade', 'pyromancy'), ('air-bending', 'aeromancy'), ('gale-step', 'aeromancy'), ('fly', 'transmutation'),
  ('evoke', 'evocation'), ('cracked-bell', 'evocation'), ('deafening-roar', 'evocation'), ('force-stones', 'evocation'),
  ('peruns-arrow', 'evocation'), ('peruns-wrath', 'evocation'), ('thunderclap', 'evocation'),
  ('ward', 'abjuration'), ('break-the-spell', 'abjuration'), ('circle-of-salt', 'abjuration'), ('counterspell', 'abjuration'),
  ('hidden-from-sight', 'abjuration'), ('sanctuary', 'abjuration'), ('shield', 'abjuration'), ('stone-skin', 'abjuration'),
  -- Mage
  ('illusion', 'illusion'), ('blinding-lights', 'illusion'), ('borrowed-face', 'illusion'), ('fetch', 'illusion'),
  ('marsh-lights', 'illusion'), ('unnoticed', 'illusion'), ('mind-touch', 'enchantment'), ('read-the-tongue', 'divination'),
  ('pied-piper', 'animal'),
  ('conjure', 'conjuration'), ('borrowed-things', 'conjuration'), ('both-ways', 'conjuration'), ('bound-to-the-place', 'conjuration'),
  ('brimstone-smoke', 'conjuration'), ('domovoi', 'conjuration'), ('elemental-servant', 'conjuration'), ('fiends-grease', 'conjuration'),
  ('guardian-spirit', 'conjuration'), ('infernal-calling', 'conjuration'), ('recall', 'conjuration'), ('spiders-lair', 'conjuration'),
  ('through-the-veil', 'conjuration'), ('wayfinder', 'conjuration'),
  -- Shaman
  ('beast-mind', 'animal'), ('animal-control', 'animal'), ('invisible-rider', 'animal'), ('skinchanger', 'transmutation'),
  ('spirit-walk', 'divination'), ('veil-sigil', 'divination'), ('nightmare-sigil', 'necromancy'), ('dream-eater', 'enchantment'),
  -- Witcher
  ('isa-sign', 'evocation'), ('sowilo-sign', 'evocation'), ('kenaz-sign', 'pyromancy'), ('othala-sign', 'divination'),
  ('algiz-sign', 'divination'), ('raidho-sign', 'enchantment'), ('berkano-sign', 'abjuration'), ('dagaz-sign', 'abjuration'),
  ('eihwaz-sign', 'abjuration'), ('tiwaz-sign', 'abjuration')
) as v(id, school)
where perks.id = v.id;

update perks set description = replace(replace(description,
  'a fire trap needs Fire magic, an illusion Illusion magic. Until schools are settled, a school is a magic skill.',
  'a fire trap needs Pyromancy, an illusion Illusion. Animal magic can be bound only by a caster with Incantor levels, since the sigil is theirs.'),
  'ohnivá past potřebuje magii Ohně, iluze magii Iluzí. Dokud nejsou školy ustálené, škola je magická dovednost.',
  'ohnivá past potřebuje Pyromancii, iluze Iluzi. Magii zvířat může svázat jen sesilatel s úrovněmi Zaříkávače, protože obrazec je jeho.')
where id = 'eye-sigil';

update rulebook_pages set content = replace(replace(content,
$o$Until schools are settled, a school is a magic skill: Fire magic, Plant magic, Illusion magic.$o$,
$n$The schools are listed on [Casting magic](magic#schools). Animal magic reaches a sigil only through a caster's Incantor levels, so a Shaman without them can't work on animals at a distance.$n$),
$o$Dokud nejsou školy ustálené, škola je magická dovednost: magie Ohně, magie Rostlin, magie Iluzí.$o$,
$n$Školy jsou vypsané v [Sesílání magie](magic#schools). Magie zvířat se do obrazce dostane jen přes sesilatelovy úrovně Zaříkávače, takže Šaman bez nich nemůže působit na zvířata na dálku.$n$),
updated_at = now()
where slug = 'sigils';

update rulebook_pages set content = replace(replace(replace(replace(content,
$o$Within their school, the caster's player decides what the spell does. The magic skills (*Fire magic*, *Illusion magic* and the rest) are the schools; *Detect Magic* tells which skill a spell came from.$o$,
$n$Within their magic skill, the caster's player decides what the spell does. The skill is what's rolled, and its class level is what's added.$n$),
$o$| Binding supernatural forces to a place or item | Most magic classes, through [sigils](sigils) |$o$,
$n$| Binding supernatural forces to a place or item | Most magic classes, through [sigils](sigils) |

### Schools {#schools}

Every spell also belongs to one **school**, which says what the spell *is*. A school isn't a skill and adds nothing to the roll: the Witcher's *Kenaz sign* is Pyromancy, but it's still rolled with *Witcher signs* and the Witcher level. Schools matter where a rule names one: *Detect magic* and *Identify* tell a spell's school, a resistance or a ward can name one, and every school but Divination costs +1 :material to bind into a [sigil](sigils). Alchemist substances have no school: they're made, not cast.

| School | Covers |
|---|---|
| **Divination** | Seeing, knowing and sensing: omens, identifying, the spirit world's answers, blessings and curses, sigils |
| **Abjuration** | Wards, shields, banishing, and breaking and countering magic |
| **Conjuration** | Fiends, spirits and plain matter called from elsewhere |
| **Enchantment** | Minds and wills: charm, fear, calm, dreams |
| **Evocation** | Raw force, lightning, thunder and light |
| **Illusion** | False senses, hiding, disguise |
| **Necromancy** | Death, the dead, souls and undeath |
| **Transmutation** | Changing bodies and things: flight, levitation, shapechanging, mending |
| **Pyromancy** | Fire and heat |
| **Aeromancy** | Air, wind and weather |
| **Hydromancy** | Water, ice and fog |
| **Geomancy** | Earth, stone and metal in the ground |
| **Plant magic** | Plants, trees and growth |
| **Animal magic** | Ordinary animals' minds and senses |$n$),
$o$V rámci své školy rozhoduje hráč sesilatele, co kouzlo udělá. Magické dovednosti (*Magie ohně*, *Magie iluzí* a další) jsou školy; *Odhalení magie* řekne, ze které dovednosti kouzlo pochází.$o$,
$n$V rámci své magické dovednosti rozhoduje hráč sesilatele, co kouzlo udělá. Na dovednost se hází a přičítá se úroveň jejího povolání.$n$),
$o$| Vázání nadpřirozených sil k místu nebo předmětu | Většina magických povolání, přes [obrazce](sigils) |$o$,
$n$| Vázání nadpřirozených sil k místu nebo předmětu | Většina magických povolání, přes [obrazce](sigils) |

### Školy {#schools}

Každé kouzlo navíc patří do jedné **školy**, která říká, *čím* kouzlo je. Škola není dovednost a k hodu nic nepřidává: Vědmákovo *Znamení Kenaz* je Pyromancie, ale hází se na něj pořád *Vědmácká znamení* s úrovní Vědmáka. Školy hrají roli tam, kde je pravidlo jmenuje: *Odhalení magie* a *Identifikace* řeknou školu kouzla, odolnost nebo ochrana ji může jmenovat a každá škola kromě Věštění stojí +1 :material, když ji svážeš do [obrazce](sigils). Alchymistické látky školu nemají: vyrábějí se, nesesílají.

| Škola | Zahrnuje |
|---|---|
| **Věštění** | Vidění, vědění a vnímání: znamení, určování, odpovědi duchovního světa, požehnání a prokletí, obrazce |
| **Vymítání** | Ochrany, štíty, zahánění a lámání a rušení magie |
| **Vyvolávání** | Běsi, duchové a obyčejná hmota přivolaná odjinud |
| **Očarování** | Mysl a vůle: okouzlení, strach, klid, sny |
| **Zaklínání** | Čistá síla, blesk, hrom a světlo |
| **Iluze** | Klamy smyslů, skrývání, převleky |
| **Nekromancie** | Smrt, mrtví, duše a nemrtvost |
| **Přeměna** | Proměny těl a věcí: let, levitace, proměna v jiný tvar, opravy |
| **Pyromancie** | Oheň a žár |
| **Aeromancie** | Vzduch, vítr a počasí |
| **Hydromancie** | Voda, led a mlha |
| **Geomancie** | Země, kámen a kov v zemi |
| **Magie rostlin** | Rostliny, stromy a růst |
| **Magie zvířat** | Mysl a smysly obyčejných zvířat |$n$),
updated_at = now()
where slug = 'magic';
