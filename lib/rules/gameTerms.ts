// The game terms set in bold wherever a perk's text is shown: manoeuvres,
// conditions, the Danger Level, Scars, kinds of rolls and the like.

import type { Lang } from "@/lib/i18n/localize";

// Capital letters matter: "Quick" is the manoeuvre, "quick" is just a word
const EN = [
  "(?:Very|Cruelly) (?:precise|mighty|cunning|quick)",
  "Precise|Mighty|Cunning|Widespread|Quick|Defense(?: manoeuvres?)?",
  "Danger Level",
  "(?:level-\\d+ )?(?:(?:Body|Soul|Charisma) )?Scars?",
  "[Cc]osts? to attempt",
  "[Ss]kill checks?|[Ss]aving throws?|[Dd]efense rolls?|[Dd]ying rolls?|[Cc]hallenges?",
  "[Bb]onus actions?|[Bb]onus (?:die|dice)|[Rr]eactions?",
  "(?:[Dd]is)?[Aa]dvantaged?",
  "Fate|Bond|[Mm]agic mode|[Aa]rmour rating|[Cc]oncentrat(?:e|es|ing|ion)",
  "[Rr]esistance(?: bonus)?|[Ww]eakness(?: bonus)?|[Ii]mmunity",
  "Blinded|Charmed|Deafened|Frightened|Grappled|Incapacitated|Invisible|Paralyzed|Petrified|[Pp]rone|Restrained|Stunned|Unconscious",
  "Imprecise|Slow|Feeble|Foolish",
].join("|");

const CS = [
  "(?:Velmi|Krutě) (?:přesně|mocně|lstivě|rychle)",
  "Přesně|Mocně|Lstivě|Rychle|Rozsáhle|[Mm]anévr\\p{L}* Obrana|Obran(?:a|u|y|ě|ou)",
  "Ohrožení(?:m|ch)?",
  "[Jj]iz(?:va|vu|vy|vě|vou|ev|vám|vách|vami)(?: (?:(?:na )?Těl[ao]|(?:na )?Duš[ei]|(?:na )?Vlivu?))?",
  "[Cc]en\\p{L} za pokus",
  "[Zz]kouš(?:ka|ku|ky|kou|ce|ek)(?: dovednosti)?|[Zz]áchrann\\p{L}+ hod\\p{L}*|[Oo]brann\\p{L}+ hod\\p{L}*|[Ss]třet(?:u|em|y|ů|ech)?",
  "[Bb]onusov\\p{L}+ (?:akc|kost(?:k|ek))\\p{L}*|[Rr]eakc\\p{L}+",
  "[Nn]evýhod(?:a|u|y|ou|ě)|[Vv]ýhod(?:a|u|y|ou|ě)",
  "Sudb(?:a|u|y|ou|ě)|Pout(?:o|a|u|em)|[Mm]agick\\p{L}+ stav\\p{L}*|[Úú]rove(?:ň|ní) zbroje|[Úú]rovně zbroje",
  "[Ss]oustře(?:dit|dí|díš|dění|ď)",
  "[Oo]dolnost(?:i|í)?|[Ss]labin(?:a|u|y|ou|ě)|[Ii]munit(?:a|u|y|ou|ě)",
  "(?:Oslepen|Okouzlen|Ohlušen|Vystrašen|Chycen|Paralyzovan|Zadržen|Omráčen)(?:ý|á|é|ého|ému|ým|í|a|o|i)?|Neviditelný|Zkamenělý|Ležící|[Vv] [Bb]ezvědomí",
  "Nepřesně|Pomalu|Chabě|Hloupě",
].join("|");

// JavaScript's \b doesn't know Czech letters, so word ends are spelled out.
// Being in one capturing group, the terms are the odd parts of a split.
const pattern = (terms: string) =>
  new RegExp(`(?<![\\p{L}\\d])(${terms})(?![\\p{L}\\d])`, "u");

const PATTERNS: Record<Lang, RegExp> = { en: pattern(EN), cs: pattern(CS) };

/** Splits text so that every odd part is a game term */
export const splitGameTerms = (text: string, lang: Lang) =>
  text.split(PATTERNS[lang]);
