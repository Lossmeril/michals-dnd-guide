// The cheat sheet under the page editor

const ROWS: [string, string][] = [
  ["## Heading", "A section heading; ### and #### for smaller ones"],
  ["## Nadpis {#heading}", "Sets the heading's anchor; translated headings keep the English one so links still work"],
  ["**bold**, *italic*", "Emphasis"],
  ["[Scars](scars)", "A link to another rulebook page, by its slug; [Initiative](dice#initiative) links to a heading"],
  ["- item / 1. item", "Lists"],
  ["| a | b |", "Tables (header row, then |---|---|)"],
  ["2d6, d20, 1d8", "Dice get their icon automatically; write `d6` in backticks to skip it"],
  [":roll[d6 4 2]", "Rolled dice faces. dN switches the die (:roll[d6 4 d4 3]); (1) is a dropped die"],
  [":body :soul :charisma :coins :material", "A resource's name in its colour. Before a colon write :body[]: ; :body[2 Body] changes the text"],
  [':::example[Title]{portrait="…" image="…"}', "A story example, as in the book: a small portrait top-left, a large picture in the footer; both optional. Close with :::"],
  [':::tip[Title]{portrait="…" image="…"}', "A DM tip: the same card in yellow. Close with :::"],
  ['::cost{amount=3 resource=charisma unit="…"}', "In a perk's text: a second price line, worded as in the book (resource: body, soul, charisma, material, coin, body_scar, soul_scar, charisma_scar)"],
  [":::note[Title]", "A yellow side note. Close with :::"],
  ["::formula[2d6 + class level ≥ 9]", "A formula set apart"],
  ['::image{src="…" alt="…" layout="side"}', "A picture: header, side, left or inline; add caption=\"…\" for a caption"],
  ['::image{src="…" alt="…" layout="header" align="top"}', "A banner or side picture is cropped; align picks the part that shows: top, bottom, left, right, center (two words work, e.g. \"top left\"), a percentage from the top (\"30%\"), or across and down (\"20% 70%\")"],
  ['::image{src="…" alt="…" width="300"}', "An inline picture at a set size (px, or e.g. \"50%\"): width or height alone keeps its ratio, both crop it; align=\"left\", \"center\" or \"right\" (default center)"],
  ['::video{src="https://youtu.be/…" caption="…"}', "A video: a YouTube link (watch, youtu.be or shorts; t=90 starts it at 1:30) becomes an embedded player, any other link plays as a file. \"Upload video\" puts an MP4 or WebM (up to 50 MB) in storage and inserts this for you. Optional width=\"600\" and, for files, poster=\"…\" (a still shown before it plays)"],
  [':::stats[Caption] + ::stat{r="body" base="5" exhausted="2" scarred="1"}', "Resource bars, e.g. before and after"],
  ['::::cards + :::card[Title]{#id image="…" subtitle="…"}', "Cards in a column, e.g. conditions; {#id} lets links jump to one"],
  ['::::famous + :::character[Name]{image="…" from="…" classes="Ranger, Shaman"}', "Famous characters as small cards, three in a row: a thumbnail (initials when there's none; align=\"top\" picks the crop), where they're from, and class tags that link to the class pages. A sentence or two of text, then :::"],
  ["```npc (or companion, unit, network, organization, ritual-item)", "A stat block: `key: value` lines (name, subtitle, image, body, soul, charisma, …), then ## sections. emblem: a coat of arms or logo shown by the name, allegiance: whose side it's on. A ritual-item is a small card to fill in by hand: just name, subtitle and emblem. ```npc wide spans the page"],
  [":::en / :::cs", "Text for one language only, e.g. an example that only makes sense in Czech. Close with :::"],
  ['::creature{id="wyvern"}', "A creature's stat block from the bestiary, by its id (shown on the real page, not in the preview)"],
  ["Town guard |cs| Městský strážný", "A translated line inside a stat block (any field or section)"],
  ['::races ::backgrounds ::languages ::traits ::weapons ::armour ::aspects ::classes{rank="basic"} ::chapters ::travel-calculator', "Filled from the database on the real page"],
];

const ShortcodeHelp = () => (
  <details className="text-xs">
    <summary className="cursor-pointer font-bold text-dnd-red">
      Shortcodes and Markdown
    </summary>
    <p className="mt-2 mb-2 text-dnd-ink/70">
      A container that holds another (e.g. resource bars inside an example)
      needs more colons on the outside: <code>::::example</code> …{" "}
      <code>::::</code>.
    </p>
    <table className="w-full">
      <tbody>
        {ROWS.map(([code, text]) => (
          <tr key={code} className="border-t border-dnd-gold/40 align-top">
            <td className="py-1.5 pr-3 font-mono whitespace-pre-wrap break-all w-1/2">
              {code}
            </td>
            <td className="py-1.5">{text}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </details>
);

export default ShortcodeHelp;
