-- Mountain that rides: say outright that a versatile weapon deals its
-- two-handed damage in one hand, whatever the other hand holds.
update public.perks
set description = 'Your sheer strength allows you to wield two-handed weapons with one hand, allowing you to use a shield or another weapon in your off-hand. **A versatile weapon deals its two-handed damage** even with something else in your other hand: a longsword deals 1d10 with a shield on your arm. |cs| Díky své síle dokážeš držet obouruční zbraně jednou rukou, takže ve vedlejší ruce můžeš mít štít nebo další zbraň. **Univerzální zbraň zraňuje jako obouruční**, i když máš v druhé ruce něco jiného: dlouhý meč zraní za 1k10, i když máš na ruce štít.'
where id = 'mountain-that-rides';
