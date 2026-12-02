-- Eye sigil carries every school (2026-12-01). Divination is included; each other school bound in costs +1 Material.
-- The school sigils go; Algiz sign (Witcher) and the Shaman's spirit-world sigils stay.

update perks set description = $d$You may draw a sigil through which you can cast **any spell you know**, whatever its class. You can affect only what is inside the sigil.

Divination comes with it. Every **other school** you bind into the sigil costs **+1 :material** on top of its pool: a fire trap needs Fire magic, an illusion Illusion magic. Until schools are settled, a school is a magic skill. |cs| Můžeš nakreslit obrazec, skrz který můžeš sesílat **jakékoli kouzlo, které znáš**, z kteréhokoli povolání. Zasáhnout můžeš jen to, co je uvnitř obrazce.

Věštění je v něm zahrnuté. Každá **další škola**, kterou do obrazce svážeš, stojí **+1 :material** navíc k jeho zásobě: ohnivá past potřebuje magii Ohně, iluze magii Iluzí. Dokud nejsou školy ustálené, škola je magická dovednost.$d$
where id = 'eye-sigil';

delete from class_perks where perk_id in ('salamander-sigil', 'melusine-sigil', 'perun-sigil', 'domovoi-sigil',
  'vodyanoy-sigil', 'stone-spirit-sigil', 'leshy-sigil', 'will-o-wisp-sigil', 'fairy-sigil', 'fiend-sigil', 'werewolf-sigil');
delete from perk_requirements where perk_id in ('salamander-sigil', 'melusine-sigil', 'perun-sigil', 'domovoi-sigil',
  'vodyanoy-sigil', 'stone-spirit-sigil', 'leshy-sigil', 'will-o-wisp-sigil', 'fairy-sigil', 'fiend-sigil', 'werewolf-sigil');
delete from perks where id in ('salamander-sigil', 'melusine-sigil', 'perun-sigil', 'domovoi-sigil',
  'vodyanoy-sigil', 'stone-spirit-sigil', 'leshy-sigil', 'will-o-wisp-sigil', 'fairy-sigil', 'fiend-sigil', 'werewolf-sigil');

update rulebook_pages set content = replace(replace(replace(replace(replace(replace(content,
$o$The **Incantor** gets *Eye Sigil* as a core spell; it's the only sigil that comes free. **Every other magic class** buys a sigil perk for its own school, like any other perk: *Salamander sigil* for a Warlock's fire, *Leshy sigil* for a Druid's plants. Without the perk$o$,
$n$The **Incantor** gets *Eye Sigil* as a core spell, and since every awakened class has the Incantor as a parent, every awakened caster has it. It carries **any spell you know**, from any of your classes. The Witcher, who has no Incantor levels, draws the *Algiz sign* instead. Without the perk$n$),
$o$A caster holds **one sigil at a time**, and drawing a new one breaks the link to the old. A caster with several schools, and a sigil perk for each, can bind them all into the same sigil and use its pool for any of them.$o$,
$n$Divination comes with every sigil. Each **other school** you bind into it costs **+1 :material** on top of the pool, so a sigil that can throw a Fireball costs more than one that only listens. Until schools are settled, a school is a magic skill: Fire magic, Plant magic, Illusion magic.

A caster holds **one sigil at a time**, and drawing a new one breaks the link to the old. Bind every school you'll want into it when you draw it.$n$),
$o$Vesna draws a *Leshy sigil* round her camp with 3 :material.$o$,
$n$Vesna draws an *Eye Sigil* round her camp with 3 :material in its pool, and 1 more to bind her Plant magic into it.$n$),
$o$**Zaříkávač** dostává *Znak oka* jako základní kouzlo; je to jediný obrazec, který je zdarma. **Každé jiné magické povolání** si kupuje perk s obrazcem pro vlastní školu, jako kterýkoli jiný perk: *Znak salamandra* pro Čarodějův oheň, *Znak lešije* pro Druidovy rostliny. Bez perku$o$,
$n$**Zaříkávač** dostává *Znak oka* jako základní kouzlo, a protože každé probuzené povolání má Zaříkávače za rodiče, má ho každý probuzený sesilatel. Nese **jakékoli kouzlo, které znáš**, z kteréhokoli tvého povolání. Vědmák, který úrovně Zaříkávače nemá, kreslí místo něj *Znamení Algiz*. Bez perku$n$),
$o$Sesilatel drží **jeden obrazec naráz** a nakreslení nového přetrhne pouto ke starému. Sesilatel s víc školami a perkem s obrazcem pro každou je může všechny svázat do jednoho obrazce a jeho zásobu používat pro kteroukoli z nich.$o$,
$n$Věštění je v každém obrazci. Každá **další škola**, kterou do něj svážeš, stojí **+1 :material** navíc k zásobě, takže obrazec, který umí vrhnout Ohnivou kouli, stojí víc než ten, který jen naslouchá. Dokud nejsou školy ustálené, škola je magická dovednost: magie Ohně, magie Rostlin, magie Iluzí.

Sesilatel drží **jeden obrazec naráz** a nakreslení nového přetrhne pouto ke starému. Svaž do něj všechny školy, které budeš chtít, už při kreslení.$n$),
$o$Vesna nakreslí *Znak lešije* kolem svého tábora za 3 :material.$o$,
$n$Vesna nakreslí *Znak oka* kolem svého tábora se 3 :material v zásobě a 1 navíc, aby do něj svázala magii Rostlin.$n$),
updated_at = now()
where slug = 'sigils';
