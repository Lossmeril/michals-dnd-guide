-- Alpha test changes (2026-12-01): Scars from hits halved, Feeble drops the class level,
-- Soul and Charisma damage d6 + class level, helping and group checks, the bonus tier list.

update rulebook_pages set content = replace(content, $r$and the result minus the target's armour rating is the level of the Scar.$r$, $r$and the result minus the target's armour rating, halved, is the level of the Scar.$r$), updated_at = now() where slug = 'defending';

update rulebook_pages set content = replace(content, $r$::formula[scar level = threat die − armour rating]$r$, $r$::formula[scar level = (threat die − armour rating) ÷ 2, rounded up]

Every 2 points of damage that get past armour make one Scar level, the same 2 points a Scar is worth when you take one to avert a failure.

| Threat die − armour | 0 or less | 1–2 | 3–4 | 5–6 | 7–8 | 9–10 |
|---|---|---|---|---|---|---|
| **Scar level** | Absorbed | 1 | 2 | 3 | 4 | 5 |$r$), updated_at = now() where slug = 'defending';

update rulebook_pages set content = replace(content, $r$armour rating 2, so he takes a level-3 :body Scar, a deep cut along the ribs. In heavy armour (rating 3) it would have been a level-2 Scar.$r$, $r$armour rating 2. 5 − 2 = 3, so he takes a level-2 :body Scar, a deep cut along the ribs. In heavy armour (rating 3) it would have been a level-1 Scar.$r$), updated_at = now() where slug = 'defending';

update rulebook_pages set content = replace(content, $r$a výsledek mínus úroveň zbroje cíle je stupeň Jizvy.$r$, $r$a výsledek mínus úroveň zbroje cíle, vydělený dvěma, je stupeň Jizvy.$r$), updated_at = now() where slug = 'defending';

update rulebook_pages set content = replace(content, $r$::formula[stupeň Jizvy = kostka pro hrozbu − úroveň zbroje]$r$, $r$::formula[stupeň Jizvy = (kostka pro hrozbu − úroveň zbroje) ÷ 2, zaokrouhleno nahoru]

Každé 2 body zranění, které projdou zbrojí, dají jeden stupeň Jizvy, stejné 2 body, které Jizva má, když si ji vezmeš na odvrácení neúspěchu.

| Kostka pro hrozbu − zbroj | 0 nebo méně | 1–2 | 3–4 | 5–6 | 7–8 | 9–10 |
|---|---|---|---|---|---|---|
| **Stupeň Jizvy** | Pohlceno | 1 | 2 | 3 | 4 | 5 |$r$), updated_at = now() where slug = 'defending';

update rulebook_pages set content = replace(content, $r$úroveň zbroje 2, takže dostane Jizvu :body[Těla] 3. stupně, hlubokou ránu přes žebra. V těžké zbroji (úroveň 3) by to byla Jizva 2. stupně.$r$, $r$úroveň zbroje 2. 5 − 2 = 3, takže dostane Jizvu :body[Těla] 2. stupně, hlubokou ránu přes žebra. V těžké zbroji (úroveň 3) by to byla Jizva 1. stupně.$r$), updated_at = now() where slug = 'defending';

update rulebook_pages set content = replace(content, $r$For hits in combat, the level comes from the damage roll:

::formula[scar level = damage roll − armour rating]$r$, $r$For hits in combat, the level comes from the threat die, halved:

::formula[scar level = (threat die − armour rating) ÷ 2, rounded up]$r$), updated_at = now() where slug = 'exhaustion';

update rulebook_pages set content = replace(content, $r$U zásahů v boji určí stupeň hod na zranění:

::formula[stupeň Jizvy = hod na zranění − úroveň zbroje]$r$, $r$U zásahů v boji určí stupeň kostka pro hrozbu, vydělená dvěma:

::formula[stupeň Jizvy = (kostka pro hrozbu − úroveň zbroje) ÷ 2, zaokrouhleno nahoru]$r$), updated_at = now() where slug = 'exhaustion';

update rulebook_pages set content = replace(content, $r$The mirror of Mighty. The character's hits with the named skill deal one damage die fewer to an NPC (minimum one die), or 1 less :soul or :charisma damage. A player character averts them for 1 point less (minimum 1). The character can't use Mighty.$r$, $r$The mirror of Mighty. The character adds **no class level** to damage with the named skill, on any track: only the dice count. A player character averts their hits for 1 point less (minimum 1), and a Scar from an NPC's Feeble hit is 1 level lower. The character can't use Mighty.$r$), updated_at = now() where slug = 'conditions';

update rulebook_pages set content = replace(content, $r$She hits a bandit and rolls d12 + her Fighter level. A greataxe has only one die, so it stays at one die, but she can't pay for Mighty to add another. Against a player character, the same swing would cost them 1 point less to avert.$r$, $r$She hits a bandit and rolls only the d12, without her Fighter level, and she can't pay for Mighty to add another die. Against a player character, the same swing would cost them 1 point less to avert.$r$), updated_at = now() where slug = 'conditions';

update rulebook_pages set content = replace(content, $r$Zrcadlo Mocně. Zásahy postavy s danou dovedností dávají NPC o jednu kostku zranění méně (nejméně jednu kostku), nebo o 1 méně zranění :soul[Duše] či :charisma[Vlivu]. Hráčská postava je odvrací o 1 bod levněji (nejméně za 1). Postava nemůže použít Mocně.$r$, $r$Zrcadlo Mocně. Postava si k zranění s danou dovedností **nepřičítá úroveň povolání**, na žádnou hodnotu: počítají se jen kostky. Hráčská postava její zásahy odvrací o 1 bod levněji (nejméně za 1) a Jizva z Chabého zásahu NPC je o 1 stupeň nižší. Postava nemůže použít Mocně.$r$), updated_at = now() where slug = 'conditions';

update rulebook_pages set content = replace(content, $r$Zasáhne banditu a hodí k12 + svou úroveň Bojovníka. Obouruční sekera má jen jednu kostku, takže zůstane u jedné kostky, ale Milka si nemůže zaplatit Mocně, aby přidala další. Proti hráčské postavě by stejné máchnutí stálo odvrátit o 1 bod méně.$r$, $r$Zasáhne banditu a hodí jen k12, bez své úrovně Bojovníka, a nemůže si zaplatit Mocně, aby přidala další kostku. Proti hráčské postavě by stejné máchnutí stálo odvrátit o 1 bod méně.$r$), updated_at = now() where slug = 'conditions';

update rulebook_pages set content = replace(content, $r$**:soul and :charisma damage** come from winning a roll against the NPC: a threat, a lie, a terrifying illusion. The DM decides how much the NPC has at stake at that moment, on the same scale as a Danger Level, and the track drops by that much plus the winner's class level. Players raise the stakes by preparing (digging up dirt, bringing the army); the NPC's situation can lower them (guards nearby, a powerful patron). The number isn't kept afterwards.

| What's at stake | Points |
|---|---|
| An empty threat | 1–2 |
| A blade at the throat | 4 |
| Their family held hostage | 5+ |

:::example[A blade at the throat]
Michal (Juggler 3) catches a guard alone in an alley and holds a knife to his throat, demanding the key. He wins the :charisma challenge. A blade at the throat is worth 4, and Michal adds his Juggler level: the guard's :charisma track of 6 drops by 7 to 0, and he hands over the key.
:::$r$, $r$**:soul and :charisma damage** come from winning a roll against the NPC: a threat, a lie, a flirt, a terrifying illusion. Whatever the approach, the winner rolls **d6 + their class level**, the same as a weapon, and the track drops by that much.

::formula[Soul or Charisma damage = d6 + class level]

Leverage doesn't change the die; it buys manoeuvres. A blade at the throat, dirt dug up on them or their family held hostage makes the roll **Precise**, or gives a free **Mighty** for one more d6.

:::example[A blade at the throat]
Michal (Juggler 3) catches a guard alone in an alley and holds a knife to his throat, demanding the key. The knife is real leverage, so the DM gives him a free Mighty. He wins the :charisma challenge and rolls :roll[d6 4 3] + 3 = 10: the guard's :charisma track of 6 drops to 0, and he hands over the key.
:::$r$), updated_at = now() where slug = 'npcs';

update rulebook_pages set content = replace(content, $r$**Zranění :soul[Duše] a :charisma[Vlivu]** přichází z vyhraného hodu proti NPC: výhrůžky, lži, děsivé iluze. PJ určí, kolik má NPC v té chvíli v sázce, na stejné stupnici jako Ohrožení, a hodnota klesne o tolik plus úroveň povolání vítěze. Hráči sázku zvyšují přípravou (vyhrabou špínu, přivedou armádu); situace NPC ji může snížit (stráže poblíž, mocný ochránce). Číslo se potom neuchovává.

| Co je v sázce | Body |
|---|---|
| Planá výhrůžka | 1–2 |
| Čepel u krku | 4 |
| Rodina jako rukojmí | 5+ |

:::example[Čepel u krku]
Michal (Kejklíř 3) chytí strážného samotného v uličce, přiloží mu nůž ke krku a chce klíč. Vyhraje střet :charisma[Vlivu]. Čepel u krku má hodnotu 4 a Michal přičte svou úroveň Kejklíře: strážného :charisma[Vliv] 6 klesne o 7 na 0 a klíč mu vydá.
:::$r$, $r$**Zranění :soul[Duše] a :charisma[Vlivu]** přichází z vyhraného hodu proti NPC: výhrůžky, lži, flirtu, děsivé iluze. Ať jde o cokoli, vítěz hodí **k6 + svou úroveň povolání**, stejně jako se zbraní, a hodnota klesne o tolik.

::formula[zranění Duše či Vlivu = k6 + úroveň povolání]

Páka nemění kostku; kupuje manévry. Čepel u krku, vyhrabaná špína nebo rodina jako rukojmí dá hodu **Přesně**, nebo **Mocně** zdarma za další k6.

:::example[Čepel u krku]
Michal (Kejklíř 3) chytí strážného samotného v uličce, přiloží mu nůž ke krku a chce klíč. Nůž je skutečná páka, takže mu PJ dá Mocně zdarma. Vyhraje střet :charisma[Vlivu] a hodí :roll[d6 4 3] + 3 = 10: strážného :charisma[Vliv] 6 klesne na 0 a klíč mu vydá.
:::$r$), updated_at = now() where slug = 'npcs';

update rulebook_pages set content = replace(content, $r$Against an NPC, the hit deals **one extra damage die**; on :soul or :charisma, 1 more is at stake.$r$, $r$Against an NPC, the hit deals **one extra damage die**, on any track.$r$), updated_at = now() where slug = 'manoeuvres';

update rulebook_pages set content = replace(content, $r$| **NPC, :body** | +1 damage die | +2 damage dice | If it defends, it first takes one damage die before rolling; then in any case +2 damage dice |
| **NPC, :soul or :charisma** | +1 at stake | +2 at stake | If it defends, it first takes damage equal to the attacker's class level; then in any case +2 at stake|

- The damage taken before defending against Cruelly mighty is **one die** of the attack's damage with no class level added, or the **attacker's class level** on :soul and :charisma. Fate doesn't prevent it.$r$, $r$| **NPC, any track** | +1 damage die | +2 damage dice | If it defends, it first takes one damage die before rolling; then in any case +2 damage dice |

- The damage taken before defending against Cruelly mighty is **one die** of the attack's damage with no class level added: a d6 on :soul and :charisma. Fate doesn't prevent it.$r$), updated_at = now() where slug = 'manoeuvres';

update rulebook_pages set content = replace(content, $r$Proti NPC dá zásah **kostku zranění navíc**; u :soul[Duše] nebo :charisma[Vlivu] je v sázce o 1 víc.$r$, $r$Proti NPC dá zásah **kostku zranění navíc**, na kteroukoli hodnotu.$r$), updated_at = now() where slug = 'manoeuvres';

update rulebook_pages set content = replace(content, $r$| **NPC, :body** | +1 kostka zranění | +2 kostky zranění | Když se brání, dostane nejdřív jednu kostku zranění, než hodí; pak v každém případě +2 kostky zranění |
| **NPC, :soul nebo :charisma** | +1 v sázce | +2 v sázce | Když se brání, dostane nejdřív zranění ve výši úrovně povolání útočníka; pak v každém případě +2 v sázce |

- Zranění před obranou proti Krutě mocně je **jedna kostka** zranění útoku bez přičtené úrovně povolání, nebo **úroveň povolání útočníka** u :soul[Duše] a :charisma[Vlivu]. Sudba ho nezastaví.$r$, $r$| **NPC, kterákoli hodnota** | +1 kostka zranění | +2 kostky zranění | Když se brání, dostane nejdřív jednu kostku zranění, než hodí; pak v každém případě +2 kostky zranění |

- Zranění před obranou proti Krutě mocně je **jedna kostka** zranění útoku bez přičtené úrovně povolání: k6 u :soul[Duše] a :charisma[Vlivu]. Sudba ho nezastaví.$r$), updated_at = now() where slug = 'manoeuvres';

update rulebook_pages set content = replace(content, $r$Then a Warlord 3 roars at the survivors with 4 at stake, as much as a blade at the throat, and wins: 7 off the watch's :charisma of 6, and they flee.$r$, $r$Then a Warlord 3 roars at the survivors and wins: :roll[d6 4] + 3 = 7 off the watch's :charisma of 6, and they flee.$r$), updated_at = now() where slug = 'units';

update rulebook_pages set content = replace(content, $r$Pak na přeživší zařve Vojevůdce 3 se 4 v sázce, tolik jako čepel na krku, a vyhraje: 7 z :charisma[Vlivu] hlídky, který je 6, a dají se na útěk.$r$, $r$Pak na přeživší zařve Vojevůdce 3 a vyhraje: :roll[d6 4] + 3 = 7 z :charisma[Vlivu] hlídky, který je 6, a dají se na útěk.$r$), updated_at = now() where slug = 'units';

update rulebook_pages set content = replace(content, $r$panics and takes :charisma damage at Danger Level 2.$r$, $r$panics and takes **1d6** :charisma damage.$r$), updated_at = now() where slug = 'battles';

update rulebook_pages set content = replace(content, $r$the loser's take :charisma damage at Danger Level 3. A commander who refuses without a good reason loses their units' trust: companion units lose 1 Bond, and others take :charisma damage at Danger Level 2.$r$, $r$the loser's take **2d6** :charisma damage. A commander who refuses without a good reason loses their units' trust: companion units lose 1 Bond, and others take **1d6** :charisma damage.$r$), updated_at = now() where slug = 'battles';

update rulebook_pages set content = replace(content, $r$the DM rolls :charisma damage at Danger Level 2 against each of his units,$r$, $r$the DM rolls 1d6 :charisma damage against each of his units,$r$), updated_at = now() where slug = 'battles';

update rulebook_pages set content = replace(content, $r$propadne panice a dostane zranění :charisma[Vlivu] při Ohrožení 2.$r$, $r$propadne panice a dostane **1k6** zranění :charisma[Vlivu].$r$), updated_at = now() where slug = 'battles';

update rulebook_pages set content = replace(content, $r$jednotky poraženého zranění :charisma[Vlivu] při Ohrožení 3. Velitel, který bez dobrého důvodu odmítne, ztratí důvěru svých jednotek: pomocné jednotky ztratí 1 Pouto a ostatní dostanou zranění :charisma[Vlivu] při Ohrožení 2.$r$, $r$jednotky poraženého **2k6** zranění :charisma[Vlivu]. Velitel, který bez dobrého důvodu odmítne, ztratí důvěru svých jednotek: pomocné jednotky ztratí 1 Pouto a ostatní dostanou **1k6** zranění :charisma[Vlivu].$r$), updated_at = now() where slug = 'battles';

update rulebook_pages set content = replace(content, $r$PJ hodí zranění :charisma[Vlivu] při Ohrožení 2 proti každé jeho jednotce$r$, $r$PJ hodí 1k6 zranění :charisma[Vlivu] proti každé jeho jednotce$r$), updated_at = now() where slug = 'battles';

update rulebook_pages set content = replace(content, $r$the garrison takes :charisma damage at Danger Level 3,$r$, $r$the garrison takes **2d6** :charisma damage,$r$), updated_at = now() where slug = 'sieges';

update rulebook_pages set content = replace(content, $r$dostane posádka zranění :charisma[Vlivu] při Ohrožení 3$r$, $r$dostane posádka **2k6** zranění :charisma[Vlivu]$r$), updated_at = now() where slug = 'sieges';

update rulebook_pages set content = replace(content, $r$The only exceptions are so-called *unique skills* that can be attempted only by the wielder of said class.
:::
$r$, $r$The only exceptions are so-called *unique skills* that can be attempted only by the wielder of said class.
:::

### Helping {#helping}

Anyone with **the same skill** can help with a skill check. The roll is then **Precise**, a free manoeuvre that counts as the action's one manoeuvre. Help is also exactly the kind of change that lets you try a failed roll again.

When the help only **complements** the skill, the helper first has to succeed at a skill check of their own. If they do, the roll is Precise; if they fail, they can avert it as usual, or the help simply doesn't come.

:::example[Lifting the log]{image="/img/rulebook/michal.webp"}
A fallen tree blocks the road. Karl strains at it with Strength, a Fighter skill. Michal can't add muscle, but he can lift with a gust of wind: a Wind magic skill check, and he makes it. Karl's Strength roll is Precise.
:::

### Group checks {#group-checks}

When the whole party does something together and each of them can fail on their own (hunting, gathering wood, sneaking past a camp, climbing a cliff), everyone rolls. **The group succeeds when at least half of them succeed.** Anyone who fails can still avert it by exhausting, which counts as a success.
$r$), updated_at = now() where slug = 'dice';

update rulebook_pages set content = replace(content, $r$Jedinou výjimkou jsou takzvané *jedinečné dovednosti*, které může zkusit jen ten, kdo má dané povolání.
:::
$r$, $r$Jedinou výjimkou jsou takzvané *jedinečné dovednosti*, které může zkusit jen ten, kdo má dané povolání.
:::

### Pomoc {#helping}

Se zkouškou může pomoct kdokoli, kdo má **stejnou dovednost**. Hod je pak **Přesně**, manévr zdarma, který se počítá jako jediný manévr akce. Pomoc je přesně ta změna situace, kvůli které smíš nepovedený hod zkusit znovu.

Když pomoc dovednost jen **doplňuje**, musí pomocník nejdřív uspět ve vlastní zkoušce. Když uspěje, hod je Přesně; když neuspěje, může to odvrátit jako obvykle, jinak pomoc nepřijde.

:::example[Zvedání kmene]{image="/img/rulebook/michal.webp"}
Cestu blokuje padlý strom. Karl se do něj opře Silou, dovedností Bojovníka. Michal svaly nepřidá, ale může kmen nadzvednout poryvem větru: zkouška magie Větru, a ta mu vyjde. Karlův hod na Sílu je Přesně.
:::

### Skupinová zkouška {#group-checks}

Když celá družina dělá něco společně a každý může selhat sám za sebe (lov, sběr dříví, plížení kolem tábora, šplh na útes), hází každý. **Skupina uspěje, když uspěje aspoň polovina.** Kdo selže, může to pořád odvrátit vyčerpáním, a pak se to počítá jako úspěch.
$r$), updated_at = now() where slug = 'dice';

update rulebook_pages set content = replace(content, $r$Once you decide to roll it, you keep the result, good or bad. Bonus dice usually disappear
$r$, $r$Once you decide to roll it, you keep the result, good or bad. Bonus dice usually disappear at the end of the encounter, used or not.

## How big a bonus

Everything that helps or hinders a character falls on one scale, measured in resource points (a manoeuvre costs 1, a merit gives 1). The DM can use it to decide what a clever idea is worth, and every perk, spell and merit sits somewhere on it.

| Tier | Help | Hindrance | Worth |
|---|---|---|---|
| **1. One roll** | A free manoeuvre, or a d4 bonus die | A penalty on one roll, or a free manoeuvre against you | Under 1 point: it's for one roll only, and it takes up the action's one manoeuvre |
| **2. A point to keep** | A resource point (a merit) | Exhaust 1 point, or a cost to attempt of 1 | 1 point, any pool, any time |
| **3. The whole scene** | Danger Level −1 | Danger Level +1 | 1 point for every failure averted in the scene, usually 2–4 |
| **4. Strong** | A strong manoeuvre, a d6–d8 bonus die, Danger Level −2 | A level-1 Scar, Danger Level +2 | Several points |

:::note[A rule of thumb for the DM]
Tier 1 for something clever, tier 2 for something great, tier 3 when the story changes the whole situation.
:::
$r$), updated_at = now() where slug = 'bonuses';

update rulebook_pages set content = replace(content, $r$Jakmile se rozhodneš jí hodit, výsledek platí, dobrý i špatný. Bonusové kostky obvykle zmizí
$r$, $r$Jakmile se rozhodneš jí hodit, výsledek platí, dobrý i špatný. Bonusové kostky obvykle zmizí na konci střetnutí, ať je použiješ, nebo ne.

## Jak velký bonus {#bonus-tiers}

Všechno, co postavě pomáhá nebo ji omezuje, leží na jedné stupnici, měřené v bodech zdrojů (manévr stojí 1, bonus dá 1). PJ podle ní může rozhodnout, kolik je chytrý nápad hoden, a každý perk, kouzlo i bonus na ní má své místo.

| Stupeň | Pomoc | Omezení | Hodnota |
|---|---|---|---|
| **1. Jeden hod** | Manévr zdarma, nebo bonusová kostka k4 | Postih na jeden hod, nebo manévr zdarma proti tobě | Méně než 1 bod: jen na jeden hod a zabere jediný manévr akce |
| **2. Bod do zásoby** | Bod zdroje (bonus) | Vyčerpat 1 bod, nebo cena za pokus 1 | 1 bod, z jakéhokoli zdroje, kdykoli |
| **3. Celá scéna** | Ohrožení −1 | Ohrožení +1 | 1 bod za každý neúspěch odvrácený ve scéně, obvykle 2–4 |
| **4. Silné** | Silný manévr, bonusová kostka k6–k8, Ohrožení −2 | Jizva 1. stupně, Ohrožení +2 | Několik bodů |

:::note[Pravidlo palce pro PJ]
Stupeň 1 za něco chytrého, stupeň 2 za něco skvělého, stupeň 3, když příběh změní celou situaci.
:::
$r$), updated_at = now() where slug = 'bonuses';
