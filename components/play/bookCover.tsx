// The journal's closed cover: leather in the player's colour, a tooled frame,
// an optional symbol, the title and the subtitle, all in the chosen leaf.
// Sized in cqw, so the same face works on the table and in the cover dialog.

import { twMerge } from "tailwind-merge";
import { COVER_H, COVER_W, type BookCover, type Sticker } from "@/lib/rules/playerSettings";

export const symbolUrl = (id: string) => `/img/new-web/symbols/${id}.svg`;

/** The cover's text: the player's own, or the defaults; "" means none */
export const coverText = (
  cover: BookCover,
  defaults: { title: string; subtitle: string },
) => ({
  title: cover.title ?? defaults.title,
  subtitle: cover.subtitle ?? defaults.subtitle,
});

/** A symbol in leaf, for the cover and the dialog's picker */
export const LeafSymbol: React.FC<{ id: string; className?: string }> = ({
  id,
  className,
}) => (
  <span
    aria-hidden
    className={twMerge("leaf-symbol block", className)}
    style={{ "--symbol": `url("${symbolUrl(id)}")` } as React.CSSProperties}
  />
);

/**
 * The title's size: 8.5cqw, smaller when its longest word wouldn't fit inside
 * the frame (about 62cqw wide; a bold capital is about 0.78em).
 */
const titleSize = (title: string) => {
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length));
  return `${Math.max(4, Math.min(8.5, 62 / (longest * 0.78))).toFixed(2)}cqw`;
};

/** Where a sticker sits, in percent of the cover, so it scales with it */
export const stickerBox = (s: Sticker): React.CSSProperties => ({
  left: `${(s.x / COVER_W) * 100}%`,
  top: `${(s.y / COVER_H) * 100}%`,
  width: `${(s.w / COVER_W) * 100}%`,
  height: `${(s.w / s.ratio / COVER_H) * 100}%`,
  transform: s.r ? `rotate(${s.r}deg)` : undefined,
});

/** The picture inside a sticker's box; flipping it here leaves the box alone */
export const StickerImage: React.FC<{ sticker: Sticker }> = ({ sticker }) => (
  // eslint-disable-next-line @next/next/no-img-element -- many small pictures, positioned by hand
  <img
    src={sticker.src}
    alt=""
    draggable={false}
    loading="lazy"
    className="pointer-events-none size-full object-contain select-none"
    style={sticker.flip ? { transform: "scaleX(-1)" } : undefined}
  />
);

/** The stickers, clipped to the cover's shape */
export const CoverStickers: React.FC<{ stickers: Sticker[] }> = ({ stickers }) =>
  stickers.length > 0 && (
    <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {stickers.map((s) => (
        <span key={s.id} className="absolute block" style={stickerBox(s)}>
          <StickerImage sticker={s} />
        </span>
      ))}
    </span>
  );

const CoverFace: React.FC<{
  cover: BookCover;
  title: string;
  subtitle: string;
  className?: string;
  /** The sticker editor draws its own */
  hideStickers?: boolean;
}> = ({ cover, title, subtitle, className, hideStickers }) => (
  <span
    data-leather={cover.leather}
    data-leaf={cover.leaf}
    className={twMerge(
      "book-cover relative block aspect-[2/3] rounded-l-md rounded-r-xl [container-type:inline-size]",
      className,
    )}
  >
    {/* Tooled frame and the lettering, sitting right of the spine */}
    <span className="absolute inset-y-[6%] left-[14%] right-[7%] rounded-sm border-2 border-double border-[var(--leaf-line)] opacity-60" />
    <span className="absolute inset-y-[6%] left-[8%] w-px bg-black/40" />
    <span className="absolute inset-y-[6%] left-[14%] right-[7%] flex flex-col items-center justify-center gap-[4cqw] px-[6cqw] text-center">
      {cover.symbol && (
        <LeafSymbol
          id={cover.symbol}
          className="mb-[1cqw] aspect-[274/310] w-[18cqw]"
        />
      )}
      {title && (
        <span
          className="libre caps leaf font-bold leading-tight [overflow-wrap:anywhere] [text-wrap:balance]"
          style={{ fontSize: titleSize(title) }}
        >
          {title}
        </span>
      )}
      {title && subtitle && (
        <svg viewBox="0 0 136 9" className="w-[38%]" aria-hidden>
          <g fill="var(--leaf-line)">
            <rect x="0" y="4" width="56" height="1.1" />
            <path d="M68 0.6 72.6 4.5 68 8.4 63.4 4.5Z" />
            <rect x="80" y="4" width="56" height="1.1" />
          </g>
        </svg>
      )}
      {subtitle && (
        <span className="libre leaf text-[4.6cqw] italic leading-snug">
          {subtitle}
        </span>
      )}
    </span>
    {!hideStickers && <CoverStickers stickers={cover.stickers} />}
  </span>
);

export default CoverFace;
