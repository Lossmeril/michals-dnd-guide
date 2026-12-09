-- Firearms: their own ammunition instead of Material, and a misfire table

insert into public.items (id, kind, category, name, sort, price_copper) values
('powder-and-shot', 'gear', 'ammunition', 'Powder and shot (20) |cs| Prach a olovo (20)', 39, 50),
('powder-flask', 'gear', 'ammunition', 'Powder flask |cs| Prachovnice', 40, 10);

update public.rulebook_pages set content = replace(replace(replace(replace(content,
$o$- **Each shot** spends 1 :material of powder and shot. Nothing can be recovered afterwards.$o$,
$n$- **Each shot** spends one piece of **powder and shot** (5 sp for 20, kept in a powder flask). Unlike arrows, nothing can be recovered afterwards.$n$),
$o$- **Misfire:** on a natural 1 (double 1 on a skill check) the weapon jams. Clearing it takes an action.$o$,
$n$- **Misfire:** on a natural 1 (double 1 on a skill check), roll a d20 on the table below.$n$),
$o$#### The bang {#bang}$o$,
$n$#### Misfire {#misfire}

| d20 | Misfire | What happens |
|---|---|---|
| 1–6 | **Dud** | The powder doesn't catch: no shot and no bang. The weapon stays loaded, and you can try again the next time you attack |
| 7–12 | **Hangfire** | It goes off a moment late and the shot goes wide: a miss. The shot is spent, and the bang goes off as usual |
| 13–19 | **Stuck ball** | Only part of the powder burns, and the ball sticks in the barrel. No bang. The weapon can't fire until it's cleared, which takes an action |
| 20 | **Burst barrel** | The barrel splits. You take a **level-1 :body Scar**, which can't be averted, and the weapon is broken until [repaired](item-scars). The bang goes off as usual |

#### The bang {#bang}$n$),
$o$#### Rána {#bang}$o$,
$n$#### Selhání {#misfire}

| k20 | Selhání | Co se stane |
|---|---|---|
| 1–6 | **Zvlhlý prach** | Prach nechytne: žádný výstřel a žádná rána. Zbraň zůstává nabitá a můžeš to zkusit znovu, až budeš příště útočit |
| 7–12 | **Opožděný výstřel** | Vystřelí o chvilku později a kule letí vedle: minutí. Náboj je pryč a rána zazní jako obvykle |
| 13–19 | **Zaseknutá kule** | Shoří jen část prachu a kule uvízne v hlavni. Žádná rána. Zbraň nevystřelí, dokud ji nevyčistíš, což stojí akci |
| 20 | **Roztržená hlaveň** | Hlaveň praskne. Dostaneš **Jizvu :body[Těla] úrovně 1**, kterou nelze odvrátit, a zbraň je rozbitá, dokud ji [neopravíš](item-scars). Rána zazní jako obvykle |

#### Rána {#bang}$n$)
where slug = 'weapons';

update public.rulebook_pages set content = replace(replace(content,
$o$- **Každý výstřel** spotřebuje 1 :material prachu a olova. Zpátky nezískáš nic.$o$,
$n$- **Každý výstřel** spotřebuje jeden náboj **prachu a olova** (5 stříbrných za 20, nosí se v prachovnici). Na rozdíl od šípů zpátky nezískáš nic.$n$),
$o$- **Selhání:** při přirozené 1 (dvou jedničkách u zkoušky) se zbraň zasekne. Vyčistit ji stojí akci.$o$,
$n$- **Selhání:** při přirozené 1 (dvou jedničkách u zkoušky) si hoď k20 do tabulky níže.$n$)
where slug = 'weapons';
