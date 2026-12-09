// The journal's size. The book is laid out once at a fixed size and scaled to
// fit the space it has, like zooming out: the text sits in the same place on
// every screen (so ink and stickers drawn on a page stay on the words they
// mark), and a small screen gets the whole spread, smaller. A page is
// 460 × 690; the binding adds 20 px a side and 16 px top and bottom.

export const PAGE_W = 460;
export const PAGE_H = 690;
export const BIND_X = 20;
/** The text area's inset on a page (6% a side, 5.5% top and bottom); ink is measured from its corner */
export const TEXT_X = PAGE_W * 0.06;
export const TEXT_Y = PAGE_H * 0.055;
/** The text's own padding inside the text area (5% of its width) */
export const TEXT_PAD = (PAGE_W - 2 * TEXT_X) * 0.05;
export const BIND_Y = 16;
export const SPREAD_W = PAGE_W * 2 + BIND_X * 2;
export const SINGLE_W = PAGE_W + BIND_X * 2;
export const BOOK_H = PAGE_H + BIND_Y * 2;
/** Two pages side by side while the spread is at least this big; below it, one page at a time, larger */
export const MIN_SPREAD_SCALE = 0.7;
/** Room kept beside the book for the ribbons (the open one sticks out further) */
export const RIBBONS_W = 36;
/** Each chevron beside the book (previous on the left, next on the right) */
export const CHEVRON_W = 44;
/** The buttons under the book (Previous, Next, Close) and the gap above them */
export const BOOK_FOOTER_H = 40;

/** How big the spread would be in a space of w × h, the ribbons, chevrons and the buttons under it included */
export const spreadScaleIn = (w: number, h: number) =>
  Math.min((w - RIBBONS_W - 2 * CHEVRON_W) / SPREAD_W, (h - BOOK_FOOTER_H) / BOOK_H);

/** Whether the two pages fit side by side in that space at a readable size */
export const spreadFits = (w: number, h: number) => spreadScaleIn(w, h) >= MIN_SPREAD_SCALE;
