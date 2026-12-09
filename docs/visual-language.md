# Visual language

How the app should look and feel. Taken from the `guide2.0` branch and carried into this version.
Claude loads this file every session (imported from `CLAUDE.md`), so keep it current.

## Principles

1. **Parchment pages on a dark desk** *(redesign in progress on the `player-experience` branch, 2026-12-09; after vvd.world)*. The app around the content (the sidebar, footer, play tools, forms and lists) is modern and dark, in the clean style of shadcn/ui: zinc greys, rounded-lg controls, system sans-serif for UI text. What's read (rulebook pages, stat blocks, the character's journal, the printed sheet) lies on parchment: warm paper, ink text, serif headings, gold rules.
1. **Cards on a blurred backdrop** *(2026-12-09, after vvd.world)*: behind everything lies a dark (or, in light mode, pale) blurred picture, tinted by the theme; every block of the app is a card on top of it. VVD blurs live with a see-through UI; ours bakes the blur into a 3 KB picture (`public/img/new-web/backdrops/`, made from `auth/gate.webp`) in a fixed layer of its own (`.app-backdrop`), and cards are only slightly see-through (88%), with no `backdrop-filter`. Sticky bars stay solid, since content scrolls under them.
1. **Performance first.** No `backdrop-filter` blur, no fixed background pictures, no 3D or page-turn animation. The one exception is the dice tray's 3D dice (2026-12-09): they load only when the tray first opens, and the player can switch them off. Colour fades only. Server-rendered HTML wherever nothing changes live; no component library (the shadcn look is plain Tailwind on native elements).
2. **Story and rules look different.** The DM's voice (story beats, examples, flavour, the guard at the gate) goes in a **story box** (in-character intros) or an **example card** (rulebook examples). Rules, forms and numbers stay plain. A reader should be able to skim only the rules, or only the story.
3. **Red means "you can act".** Buttons, links and selected things are red. Ink is for reading, gold for structure (dividers, card borders).
4. **Resources have fixed colours.** Body, Soul and Charisma keep their colours everywhere: stat blocks, perk costs, skill tags.
5. **Pictures carry the fantasy.** Classes, races and characters get big portrait images; the UI around them stays quiet.
6. **Dry, short copy.** Same tone as the rulebook writing guidelines in [ruleset-overview.md](ruleset-overview.md#rulebook-pages): plain, a bit joking, no flowery filler.

## Colour tokens

Defined in `app/globals.scss` under `@theme`; use them as Tailwind colours (`bg-dnd-bg`, `text-dnd-red`, …).

| Token | Value | Use |
|---|---|---|
| `dnd-bg` | `#fff7df` (guide2.0: `#f4efe6`) | Panels, cards, modals: the parchment |
| `dnd-ink` | `#4a4138` | Body text; story box borders and corners |
| `dnd-red` | `oklch(44.4% 0.177 26.899)` | Buttons, links, selected states |
| `dnd-red-dark` | `#68211b` | Page titles, card borders, hover on red |
| `dnd-gold` | `#cdb37a` | Heading underlines, dividers, quiet card borders (guide2.0 called it `dnd-underline`) |
| `dnd-accent-green` | `#d1e2b6` | Story box and example card background; "info" alerts |
| `dnd-accent-yellow` | `#f5ebd1` | Aspect cards; "warning" alerts |
| `dnd-accent-red` | `#edabab` | Text selection; error alerts and invalid fields |
| `body` / `soul` / `charisma` | palevioletred / mediumslateblue / goldenrod | The three resource pools |
| `coin` / `material` | khaki / lightgray | Secondary resources |
| `accent-*` | red, blue, green, yellow, purple | Eyebrow tags and badges only |

- `app` (`#0c0c10`): the ground under the backdrop picture (shows on overscroll). `surface` and `chrome`: the slightly see-through card and sidebar colours; `line`: hairlines.
- **Dark surfaces** use Tailwind's `zinc` scale: `bg-zinc-900` cards with `border-white/10`, `text-zinc-100`, labels `text-zinc-400`.
- **Dark by default, `.paper` for parchment** *(2026-12-09)*: the `dnd-*` tokens hold dark values (red `#dc2626`, ink `#d4d4d8`, bg `#18181b`, gold `#3f3f46`, `dnd-field` `#09090b` for inputs), so every page and form that uses them is dark. Put `.paper` on an element and the same tokens switch back to the parchment values inside it (the table above): the rulebook article, stat blocks, the journal's pages, the printed sheet.
- **Page padding:** `MainBox` gives 16px on phones, 24px on tablets, 32px on desktops, up to `max-w-7xl`. A page that brings its own ground (the play view) marks its root `full-bleed` and gets no padding or width limit.
- **Sidebar** (`components/layout/appSidebar.tsx`, drawn by `components/navbar.tsx`): the menu on the left from `md` up, 240px open or 64px as icons; the choice is kept in the `sidebar` cookie so the server draws it the same. It holds Home, Rulebook, Characters, Campaigns, the admin links (one icon when collapsed), the flags, the profile and Log out. On phones it's a top bar with a menu button that opens it over the page. No width animation.

## Modes and themes

Each device picks a **mode** and a **colour theme** (cookies `mode` and `theme`, `lib/theme.ts`); the layout puts them on `<html>` as `data-mode` and `data-theme`, and `app/globals.scss` does the rest. Pickers: `AppearancePicker` (in the play view's Options and on the profile page) and the sidebar's sun/moon `ModeToggle`. **Parchment (`.paper`) looks the same in every mode and theme:** the book is paper.

| Theme | Czech | Accent (dark / light) | Backdrop tint | Feel |
|---|---|---|---|---|
| **Ember** (default) | Žár | `#dc2626` / `#b91c1c` | Deep red | The rulebook's red; warm, a tavern fire |
| **Arcane** | Arkána | `#6366f1` / `#4f46e5` | Indigo | The first play view's blue; cool, a mage's tower |
| **Verdant** | Hvozd | `#059669` / `#047857` | Forest green | The wilds, druids and rangers |
| **Gilded** | Zlato | `#d97706` / `#b45309` | Amber | Courts, coin and candlelight |
| **Dusk** | Soumrak | `#9333ea` / `#7e22ce` | Violet | Night, fiends and the spirit world |

- **What a theme changes:** the accent (`dnd-red`, "you can act": buttons, links, selection) and its title shade (`dnd-red-dark`), and the backdrop's tint. Resource colours, danger and dying reds never change.
- **What a mode changes:**
  - **Dark** (default): the tokens in `@theme`.
  - **Light:** the Tailwind grey scale (`zinc-50` … `zinc-950`) runs the other way, so components written for dark (`bg-zinc-900`, `text-zinc-100`, `text-zinc-400`) turn pale with dark text without changes; the `dnd-*` tokens, `surface`, `chrome` and `line` get light values; a pale backdrop.
- **Rules for components:** hairlines use `border-line` (never `border-white/10`); dark tool cards use `bg-surface` (`Surface`); the sidebar and footer `bg-chrome`. `text-white` is only for text on an accent or a picture.
- **Adding a theme:** one `html[data-theme="…"]` block (accent dark and light, title dark and light, tint), its name in `THEMES` and `THEME_SWATCH`, and `site.themes` in both dictionaries. A theme can later bring its own backdrop picture (`--backdrop`).
- **Later:** remember the choice on the account, so it follows the player to another device; the book's leather and leaf (per seat, in the play options).

## Typography

- **The app is sans-serif** *(2026-12-09)*: the system UI font for everything around the content, like the play view. Headings (`Heading`) are semibold sans, sentence case, no underline.
- **Parchment is serif:** inside `.paper` (rulebook pages, the journal, stat blocks, the printed sheet) the body text is Merriweather and `Heading` turns back into the rulebook's Libre Baskerville capitals with the gold underline. Components that appear on both write their paper look as `in-[.paper]:` variants (`Heading`, breadcrumbs, tables, citations).
- **Story text** stays Libre Baskerville italic, in a story box: the DM's voice is the book's voice.
- **Flavour text:** the one-line gist of a perk or trait, in bold italics before its rules text (`Flavour` in `components/ui/typography.tsx`).
- **Links in text:** the accent colour, dotted underline (`.link`).

## Components

**Where they live:** `components/ui` holds generic pieces with no game rules in them (panels, cards, tables, form controls, alerts). `components/game` holds rules-aware ones (perk card and tree, class portrait card, trait card, stat block, magic badge, resource colours). `components/rulebook` holds the Markdown renderer and its elements. Reach for these before writing new markup; a style repeated in two places becomes a component.

Shared hooks live in `lib/hooks`: `useLoad` (browser data loading with `reload`) and `useImageUpload` / `prepareImage` (shrink to WebP, size check, send to an action). Server actions return `Result` from `lib/result.ts` (`toResult`, `check`, `fileFrom`).

### Story box (`components/ui/storyBox.tsx`)

The DM's voice. In guide2.0 this was the `.rulebox` style with `DecorativeBorder`.

- Pale green background, 2px ink border on top and bottom only, soft shadow.
- **Decorative corners** (`components/ui/decorativeBorder.tsx`, CSS `.corner`): four small ink triangles hanging off the corners. The box needs `relative` and vertical margin (`my-8`) for them.
- Italic serif text, optional small-caps title ("Example", a speaker's name).
- Use it for: page intros in character (the guard on the login page), flavour on success screens. Not for: rulebook examples (too busy there; use an example card), warnings, errors, instructions.

guide2.0 also used the same ink top/bottom borders and corners on **modals**, making them look like a page torn from the book. The current modal (`components/ui/modal.tsx`) has a plain border; switch it if the book look is wanted there too.

### Example card and DM tip (`components/ui/exampleCard.tsx`; `NoteCard` in `components/game/perkMeta.tsx`)

A story example or a DM tip, laid out as in the printed book *(2026-12-09)*.

- Rounded card, gold border, soft shadow; no decorative corners. Examples are pale green, DM tips pale yellow.
- An optional **small portrait in the top-left corner** (who it happened to), the text beside it, and an optional **large picture in the card's footer**.
- A small italic eyebrow ("Example", "DM tip"), a bold red serif title, then plain text. It can hold resource bars and rolled dice.
- In the rulebook: `:::example[Title]{portrait="…" image="…"}` and `:::tip[…]`. On perks: the perk editor's *Examples and DM tips* list (`perks.notes`), shown under the perk's text on the full card and in the journal; `NoteCard` is the smaller version for there.

### Dice (`components/ui/dice.tsx`)

- **Die icons:** dice notation in the rulebook (2d6, d20, 1d8) gets a red icon of that die's shape in front of it, automatically.
- **Rolled faces:** the old site's die-face SVGs (`public/img/dice/D6_4.svg` …), drawn in ink with a CSS mask, show actual rolls in examples. A dropped die (e.g. from advantage) is faded.

### Buttons

`Button` (`components/ui/button.tsx`; `buttonClass()` for links) has the variants: `primary` (red), `secondary` (red outline) and `ghost` on parchment; `light`, `dark` and `dark-ghost` on dark surfaces; `danger`. Sizes `sm`, `md`, `icon`. All are rounded-lg with sans-serif labels.

| Style | Class | Use |
|---|---|---|
| Primary | any `<button>`, or `.button` on links | The main action: red, rounded-lg |
| Secondary | `.button-secondary` | The lesser of two actions: red outline |
| Text link with arrow | `.button-link` + "→" in the label | Moving elsewhere: "Create an account →" (guide2.0's `transparent` mode) |

guide2.0 also had `inverted` (outline that fills on hover) and `monochrome` (ink outline) modes, and disabled buttons faded to 20% opacity.

### Forms

- `Field` (`components/ui/field.tsx`) wraps every control: bold label, control, then a grey hint or a red error. guide2.0's `Field` laid fields out on a 12-column grid (`full`, `half`, `third`); here use a CSS grid on the form.
- Group forms in a parchment **panel**: `Panel` (`components/ui/panel.tsx`; `panelClass` for elements it can't be).
- Controlled inputs: `TextField`, `NumberField`, `SelectField`, `Select`, `Checkbox`, `CheckboxGroup` in `components/ui/formControls.tsx`.
- Forms posting to a server action: `FormMessage`, `SubmitButton`, `EmailField`, `DisplayNameField`, and `PasswordFields` with `usePasswordPair` in `components/ui/form.tsx`.
- Rich text: `RichTextEditor` (`components/ui/richTextEditor.tsx`, TipTap, writes Markdown, optional picture upload) and `MarkdownText` to show it; both use the `.rich-text` styles.
- Buttons fade out on their own when disabled; no `disabled:opacity-*` classes needed. `FileButton` opens a file picker.
- Check as the user types where it helps (password confirmation), and validate again on the server.

### UI cards *(2026-12-09)*

Everything in the app that isn't parchment is a **UI card** on the backdrop: `cardClass` in `components/ui/panel.tsx` (`rounded-2xl border-line bg-surface`, a soft shadow). The sidebar and the footer are cards too (`bg-chrome`), the rulebook and campaign menus (`SidebarNav`, `MobileNav`, `TabsNav`), panels, tables, choice cards and every grid card. Inside `.paper` the same classes turn paper and gold by themselves (`.paper` resets `surface` and `line`). Menus: grey text, the current item on a `zinc-800` pill. Hover on a card lightens its border; no scaling.

### Cards

- **Portrait card** (`components/ui/portraitCard.tsx`): a large 3:4 image cropped from the top, the title over a dark gradient, controls in a footer. States: selected (red ring), dimmed, locked (greyscale and a lock).
- **Card** and **CardGrid** (`components/ui/card.tsx`): picture on top, title and a few lines under it; the grid shows a skeleton while loading and a note when empty.
- **Character card** (`app/(app)/characters/characterCard.tsx`, 2026-12-01): small, two to five in a row (`CharacterGrid`). A 3:4 picture cropped from the top (no badge on it: a number there reads as notifications), then the name, level and race, classes, unspent levels (a red up arrow), a red warning circle *Not ready for play* when the build has problems (`buildStatus`: unfinished, or a perk removed from the rules), and "Played by …" on other people's characters; a DM's *Grant a level* sits at the bottom. The characters page groups them: yours, one section per campaign you play in or run, your co-players' characters, your players' characters, and for admins everyone else.
- **Class portrait card** (`components/game/classPortraitCard.tsx`): a portrait card with the magic badge over the picture.
- **Data table** (`components/ui/dataTable.tsx`): admin lists and rulebook tables; rows can link to a page. `SimpleTable` takes a header row and plain arrays.
- **Media object** (`components/ui/mediaObject.tsx`): a 3:4 portrait beside its text, e.g. a class's or race's details.
- **Card rows** in the rulebook (`::::cards{cols="3"}`): one column on phones, two on tablets, three on extra-wide screens. Cards in a row of three put their picture on top.
- **Famous characters** (`::::famous` with `:::character[Name]{image="…" from="…" classes="Ranger, Shaman (Warg)"}`; `FamousCharacter` in `components/rulebook/elements.tsx`): small cards, three in a row on wide screens, with an 80px 3:4 thumbnail (the initials in a dashed gold box until a picture is uploaded), the source in italics, class tags that link to the class pages (names from `lib/rules/classNames.ts`, English or Czech; an aspect goes in brackets) and a sentence or two.
- **Items** (`components/game/itemIcon.tsx`): a small square picture, or an ink icon of the item's kind (crossed swords, armour, shield, shirt, toolbox, knapsack). Broken items are greyed out and struck through.
- **Stat blocks** (`components/game/statBlocks.tsx`): 5E-style blocks for NPCs, companions, units, networks, organizations and ritual items, gold bars top and bottom, tick boxes for tracks and Bond. No rules reminders or advice: players look the rules up in the rulebook, so the block holds only the creature's own numbers and abilities. An `emblem:` (coat of arms, guild mark) sits by the name to show allegiance. The ritual item is a small card to fill in by hand (stored points, the charging table and the link to renew; `components/game/ritualCharging.tsx`). Preview: `/dev/stat-blocks`.
- **Arms picker** (`components/game/armsPicker.tsx`): weapons and a shield, and armour pieces, within the arms fortune, with the armour totals and what breaks the limits. **Jumpstart tables** (`components/game/jumpstartTables.tsx`): a background's d8 tables with the ninth "make up your own" line; in the editor each line has *Use* and each table *Roll d8*.
- **Stepper** (`components/ui/stepper.tsx`): numbered steps of a multi-page form, joined by gold lines; the current step is filled red, a step with something to fix has a light red fill and red border (a red ring when current). Labels show from `lg` up; every step can be jumped to.
- **Merit counter** (`components/game/meritCounter.tsx`): a character's merit points in one campaign, with − for whoever may spend and + for the DM.
- **Perk text** (`components/game/ruleText.tsx`): renders a perk's description as Markdown, with resource shortcodes in colour. Game terms (manoeuvres, conditions, Danger Level, Scars, kinds of rolls…) turn bold on their own in both languages; the list is in `lib/rules/gameTerms.ts`, so texts don't need `**` for them.
- **A perk's head, as in the book** (`components/game/perkMeta.tsx`, 2026-12-09): the name, then a **type line** (*Core spell*, *Spell (Requires Incantor: 3)*, *Passive perk (Incantor)*: what it requires in brackets, or else whose it is), then one **price line** per price in its resource's colour, lowercase with `N×`: *exhaust 1× Soul* / *vyčerpej 1× Duši*, *spend 10× Material* / *spotřebuj 10× Materiál*, *take a level-1 Soul Scar* / *uděl si 1× Duševní jizvu*, or *no activation* / *bez aktivace*. A price for a stronger version sits in the text where it applies: `::cost{amount=3 resource=charisma}`. Then flavour, the spell's table (school, casting time, components, range, duration, damage), the text, and the examples and tips.
- **Perk card** (`components/game/perkCard.tsx`): square image (the art carries its own frame; a default picture when the perk has none), red serif name, coloured cost pill, corner ribbon for Spell (blue), and Core spell or Core perk (dark red). **Aspects** are vertical cards on the yellow accent background: the picture across the top, fading into the card, then a small *Aspect* eyebrow, the name, the description and requirements; no ribbon and no flavour line. In a perk tree the aspect takes the first of the three columns and its perks fill the other two (`components/game/perkTree.tsx`), so it reads as the head of its branch, the same size as a perk.
- Clicking a picture or card opens the details; the actions sit in the footer.

### Page layouts

- **Printed character sheet** (`/characters/[id]/print`): white A4 pages. Page 1 is the front and fills one sheet: pools as boxes to strike in pencil (/ exhausted, X scarred) with the character's skills listed under their resource, a Danger Level track (1–5+) at their side for a token, armour, weapons, purse, Scars and dying. No player name, merits or rules crib (a separate rules sheet is planned). Perks and spells flow on in two columns over as many sheets as needed; gear, an Incantor's ritual item card, traits and story close it. The front and the last page each fill one A4 sheet: the Scars and the notes stretch or shrink to take what's left. The gear list has a blank second column, *Gathered on the way*, for items picked up in play; items left behind are marked in the first. Above the sheet, *Picture for this print* and *Coat of arms for this print* swap in a picture and add a coat of arms beside it, for that printout only: they stay in the browser and are never uploaded. All printing is A4 (`@page` in `globals.scss`); the navbar and the admin bar are `print:hidden`.
- **Breadcrumbs** (`components/ui/breadcrumbs.tsx`) open every page except home and the auth pages: `Home › Characters › Zara › Edit`. Pass the trail from the top down; Home is added for you and the last crumb is the current page. Admin pages start with `Admin` (`ADMIN_CRUMB`), via `AdminHeader`'s `crumbs`.

- **Phones** *(2026-11-15)*: desktop comes first, phones just have to work. Below `lg` the rulebook's contents fold into a *Contents* dropdown (`MobileNav`), so tablets keep the room for the page and short sidebars become tabs (`TabsNav`), both in `components/layout/sidebarNav.tsx`. The app's menu becomes a top bar with a menu button. Wide tables scroll sideways.
- **Auth pages** (`app/(auth)/authShell.tsx`, from guide2.0's `EditorShell` with sidebar): an image card on the side (the city gate) with the link to the other auth page, and the title, story box and form panel in the main column.
- **Footer** (`components/layout/footer.tsx`) on every page, linking the rulebook and the public **credits** page (`/credits`). Credits are listed in `lib/credits.ts`; add an entry for every borrowed picture, rule or library.
- **Editors and sheets** share their sections; editing only adds controls (see the character sheet).
- **The character editor** is split into pages (*Who are you?* with the starting level, name, portrait and pools; race; classes; perks; background with fortunes and languages; gear; traits; story with the jumpstart tables, personality and backstory). Each page opens with a short italic guide under its heading (`StepIntro` in `sections.tsx`, text in `editor.steps`), lists its own problems at the bottom, and has Back and Next; the last page holds the full checklist and Save. Build problems carry the step they belong to (`validateBuild`'s `issues`), which flags the stepper.
- guide2.0 used a 12-column grid with the content in columns 2–11 on wide screens, and a navbar with the user's avatar and a dropdown whose arrow was an ink diamond.

### Languages (English and Czech)

The app speaks English and Czech (`CZECH_PUBLISHED` in `lib/i18n/localize.ts` turns Czech on for readers; it's on since 2026-11-15). The reader picks one with the flag switch in the navbar (`components/langSwitch.tsx`, flags in `components/ui/flag.tsx`): the active flag has a red border, the other is grey and faded. The choice is kept in the `lang` cookie, and a first visit follows the browser (Slovak counts as Czech).

- **App text** (buttons, labels, the stat blocks' own words) lives in dictionaries: `lib/i18n/dictionaries.ts`. Server components use `getDict()` / `getLang()` (`lib/i18n/server.ts`), client ones `useDict()` and `useL()` (`lib/i18n/client.tsx`). Being moved over page by page; the rulebook frame and stat blocks are done.
- **Data from the database** keeps both languages in one field: `English |cs| Czech`. No marker means English for both; an empty side falls back to the other. `localize` / `localizeDeep` (`lib/i18n/localize.ts`) pick one; `fetchRulebook()` and the rulebook page fetchers do it for you, and admin pages fetch raw (`fetchRulebook(true)`).
- **Admin forms:** `TextField` with `localized` shows an English and a Czech box side by side and saves them as one field. Use it for names and descriptions, not for values the rules read (damage type, properties).
- **Rulebook pages:** the page editor has English and Czech tabs. Inside a page, `:::en` … `:::` and `:::cs` … `:::` hold text for one language only, and stat block lines can use `|cs|`.
- **Translated headings** keep the English anchor: `## Zkouška dovednosti {#skill-check}`, so links like `dice#skill-check` work in both languages.
- **Czech rules vocabulary** (confirmed except the class names): PJ (DM), povolání (class), úroveň povolání, dovednost (skill), perk, zkouška (skill check), střet (challenge), obranný hod (defense roll), nástraha (hazard), výhoda / nevýhoda, bonusová kostka, bonus (merit point), nový level (level-up point), vyčerpat (exhaust), kampaň (campaign), hráčská postava. Classes as in DrD2: Bojovník, Lovec, Kejklíř, Mastičkář, Zaříkávač; Válečník, Hraničář, Vědmák, Zvěd, Šaman, Druid, Lupič, Alchymista, Čaroděj, Mág.
- **Czech terms** (confirmed): Tělo, Duše, Vliv; Sudba, Pouto, Jizva, Ohrožení, Postavení, Dosah; Hrstka, Tlupa, Horda; manoeuvres Přesně, Mocně, Lstivě, Rychle, Obrana, Rozsáhle; penalties (2026-11-15) Nepřesně, Pomalu, Chabě, Hloupě, used as adverbs (*útočí Chabě*, *postih Hloupě*); úroveň zbroje (armour rating), kostka pro hrozbu (threat die); NPC stays NPC.
- **Czech terms** (drafted 2026-11-15, to confirm): hodnota (an NPC's track), záchranný hod (saving throw), kritický zásah, bonusová akce, reakce, volný útok, odpoutání (disengage), v sázce (at stake), kryt poloviční / tříčtvrteční / úplný; silné (*velmi*) and kruté (*krutě*) manoeuvres. Conditions: Oslepený, Okouzlený, Ohlušený, Vystrašený, Chycený, Neschopný, Neviditelný, Paralyzovaný, Zkamenělý, Ležící, Zadržený, Omráčený, V bezvědomí.
- **Czech terms** (used in the translation, 2026-11-15, to confirm): běs (fiend), Materiál, Ochrana / Zátěž (protection / burden), omezení (encumbrance), Deník postavy (character sheet), Původ (background), Půlčík, magie Spící / Probuzená / Skrytá with magický stav (magic mode); size units chaloupka, statek, vesnice; coins zlatý, stříbrný, měďák; weapon properties Střelivo, Finesa, Těžká, Lehká, Nabíjení, Dosah, Vrhací, Obouruční, Univerzální; damage types sečné, bodné, drtivé, ohnivé, …
- **Machine-translation notice:** Czech readers see a yellow alert at the top of every rulebook page and a line in the footer: the Czech is machine-translated and in progress, and the English wording is the official one (`site.translationNotice` in the dictionaries; null in English).
- **Every page follows the reader's language:** account, character, campaign and credits pages, toasts and server-action errors all read the dictionaries. Admin pages stay English. Credits' *Used for* and *Medium* are stored as `English |cs| Czech` like other data.
- **Czech dice** are written k6, k20 (2k6 + 1); the die icon recognises both. Inside `:roll[…]` the die stays `d6`.

### Tone: paper or dark

Shared components that appear on both grounds take `tone="paper" | "dark"`: `Modal` (also `size="sm"`, `description`, `footer`, `bodyClassName`), `NumberStepper`, `Alert`, `Overline`, `Segmented` (`components/ui/segmented.tsx`, a row of options like shadcn's Tabs). `Surface` (`components/ui/surface.tsx`) is the dark card.

### The play view *(`/campaigns/[id]/play/[characterId]`)*

The table view of one seat (`components/play/playView.tsx`), outside the campaign's navigation so it can fill the screen. A slim bar on top: back to the campaign, a switcher between the characters (the DM; a player only between their own), and the Options button. `/campaigns/[id]/play` opens the user's own character there, or the first one for the DM. Ways in: the *Play* tab in the campaign's navigation, *Play [name]* on the player's own card, *Open in play* on every card for the DM.
- **Live:** the play view and the DM table listen for changes (Supabase Realtime on `character_play_state`, `characters`, `character_items`), so what the DM changes shows on the player's screen and back. While one of a screen's own saves is on its way, live changes of that kind wait.
- **DM table** (`/campaigns/[id]/table`, `components/play/dmTable.tsx`; a tab for the DM only): a dark card per character with pools as boxes, Scars, dying and their Danger Level, and one control setting everyone's Danger Level at once. Exhausting, scarring and healing are done by opening the character in play.


The player's screen at the table (`components/play`): a dark character panel (pools as boxes, Scars as units, armour, Danger Level, skills, gear) beside the **journal**, a parchment book with one spread per topic (front: who the character is and their story; equipment: the rules in effect, then the inventory; the race; one spread per class with its skills, each with what it covers, and its perks). Ribbons on the book's edge switch spreads; each page scrolls on its own.
- **Pages keep 2 : 3** (`.book-page`): a spread is as wide as the screen's height allows; below `xl` the two pages stack. The page border (`public/img/new-web/textures/page-border.webp`) lies over each page at 30%, stretched to fit.
- **One column, one font size** on a page (`text-sm`); only the page title is bigger. Tags and notes are set apart by italics or colour, not size.
- **Parchment texture:** the photo doesn't tile, so it's stood on end. `.parchment` fills a journal page with it (`cover`); `.parchment-top` lays it across the top of a long page (the rulebook's article), fading into plain parchment (`parchment-top.webp`, the fade baked in). Not on stat blocks or the printed sheet.
- **The book** (after vvd.world's journal): it starts **closed**, a leather cover (`.book-cover`, `leather.webp`) with the character's name, level and race in gold leaf (`.gold-leaf`: a gradient clipped to the text, no SVG filters). A click opens it; *Close the book* shuts it. No 3D cover turn, unlike VVD: it simply swaps. Open, the pages are parchment (`.parchment`, 2 : 3) with gently uneven edges (a fixed clip-path polygon per page, `tornEdge` in `journal.tsx`; the spine side stays straight). Behind each page its half of a stack of deckled pages (`.book-stack`, VVD's `pages.webp` at twice the width) peeks out, all in a leather binding (`.book-binding`). A page's scrollbar is thin and ink-coloured, inside the border (`.page-scroll`); where more text lies past the top or bottom, the text fades out towards that end (a mask, switched by `data-more-above` / `data-more-below`, set only when an end flips). The two pages touch at the spine, each with a soft shade where the paper bends in. *Previous* on the first page and *Next* on the last close the book. A class's spread lists all its aspects side by side (picture, name, requirements); the ones not held yet are grey and faded. Skill and perk descriptions are a size smaller with tighter leading. `paper.webp` is in the folder, unused.
- **The play page never scrolls as a whole:** it fills the screen (no footer), the panel scrolls on its own, and the book takes the height left, its pages scrolling inside the border. Below `xl` the book shows one page at a time; below `lg` a switch shows either the panel or the book.
- **The store** (`components/play/playStore.tsx`: `PlaySession` loads a seat, `usePlay` reads it): pools, purse, Material, items and the player's options, shared by the panel and the book, so both manage the same things. Every change shows at once and is saved behind it (`lib/endpoints/play.ts`); a failed save rolls it back with a toast.
- **Options** (`optionsDialog.tsx`, the gear button): the player's settings in this campaign, things that would clutter the book. Round silver for now; the book's leather, leaf, cover text and the theme come later.
- **Pools in play:** a Scar that overflows the pool shows the part that doesn't fit as see-through dashed boxes above the bar; they belong to that Scar and heal with it. Once a dying character has three successes (or three failures), the roll button gives way to *Stabilised* (or the end).
- **Dice tray** (`components/play/dice/`, 2026-12-09): a dark modal with the picker on the left and the tray on the right. The dice are Fantastic Dice (`@3d-dice/dice-box`: Babylon.js with Ammo physics in a web worker, assets in `public/dice-box/`; its install script is switched off in `package.json`). One dice world per page, built on the first roll and moved into the tray each time it opens. The roll's own dice take the theme's accent; bonus dice are gold. *Roll 3D dice* in Options turns them off for plain numbers (`campaign_players.settings.diceAnimation`).
  - **Picker:** the kind of roll (free, skill check 2d6 ≥ 9, challenge d20; a dying roll is its own), advantage or disadvantage (one more die, keep the best or worst), the extra dice d4–d20 (damage, or a bonus die), the bonus.
  - **Result:** every die as a face (dropped ones faded), the bonus, the total; success or failure for a skill check; a critical hit on double 6 or a natural 20; successes and failures for a dying roll.
  - **Opened already set** (`useDice().open(setup, { options, onResult })`): the dice button in the panel's header (empty tray); each skill (a skill check with its class level, e.g. *Juggler 3*); each weapon (attack as a challenge, undefended attack, damage, and two-handed damage for versatile weapons, with the class level of Alchemist for firearms, Hunter for ammunition, the better of Fighter and Juggler for finesse and thrown, Fighter otherwise); the dying track's *Roll* (the result is written to the track).
  - The rules part is `lib/rules/dice.ts` (what to throw and what a result means), so the tray can throw however it likes.
  - **Sharp on high-density screens:** the library sizes its drawing buffer from the canvas's CSS size, so the canvas reports its size in device pixels (capped at 2×; `sharpen` in `diceBox.ts`).
  - **Todo:** show roll results in a campaign log, so the DM and the table see them. Rolls are private to the roller's screen for now.
- **Coin pouch** (`pouch.tsx`, rules in `lib/rules/purse.ts`): under the Danger Level and on the book's inventory page. One sum in copper, shown as coins, so spending a copper with none left breaks a silver. Copper is a bronze triangle, silver a silver square with cut corners, gold a gold disc (`coinIcon.tsx`); with *round silver* on, a big silver disc worth 10 sp joins them. Material sits under the coins, with its icon (`GiSwapBag`, now in `RESOURCE_STYLES.material`).
- **Items** (`itemControls.tsx`): one more, one fewer, scar it (it breaks; again to repair), left behind, remove. In the panel's Gear tab (ammunition and supplies first, with counters) and on every line of the book's inventory, where they show on hover (always on touch screens).

### Alerts

`Alert` (`components/ui/alert.tsx`), from guide2.0: a 4px left border, coloured by kind: info green, warning yellow, danger red (red border). Use it for notices above a form, like an expired link.

### Toasts

Sonner toasts look like small story boxes: pale green, ink lines on top and bottom, decorative corners. Errors use the same shape in the error red. Styles: `.story-toast` in `app/globals.scss`; the Toaster is set up in `app/layout.tsx`.

### Assets from guide2.0

- `public/img/auth/gate.webp`: the city gate for the auth pages (restored).
- `img/character-creator/menu-banner.svg`: a red ribbon banner used behind menu headings (`.menu-banner`). Not restored yet.
