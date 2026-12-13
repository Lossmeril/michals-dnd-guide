import Link from "next/link";
import { FaImage } from "react-icons/fa";
import { twMerge } from "tailwind-merge";
import { cardClass } from "./panel";

interface CardProps {
  title: string;
  /** Under the title, on the picture: a level, a DM's name */
  subtitle?: React.ReactNode;
  /** Omit, or pass null, for a blank picture placeholder */
  imageUrl?: string | null;
  imageClassName?: string;
  /** The picture's shape: wide (a campaign's cover) or portrait (a character, 3:4) */
  aspect?: "wide" | "portrait";
  /** Something for a missing picture, instead of the generic icon */
  placeholder?: React.ReactNode;
  /** Tags above the title, e.g. <Eyebrow />s */
  eyebrows?: React.ReactNode;
  /** Makes the whole card a link */
  link?: string;
  disabled?: boolean;
  /** Actions in a row at the bottom, under a line (not inside the link) */
  footer?: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * One card for campaigns and characters: the picture at its own shape, the
 * title and subtitle on a dark fade at its bottom, a few quiet lines under
 * it, and the actions in a footer row.
 */
const Card: React.FC<CardProps> = ({
  title,
  subtitle,
  imageUrl,
  imageClassName,
  aspect = "wide",
  placeholder,
  eyebrows,
  link,
  disabled,
  footer,
  children,
}) => {
  const picture = (
    <div className={twMerge("relative overflow-hidden bg-zinc-800", aspect === "portrait" ? "aspect-[3/4]" : "aspect-video")}>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className={twMerge("absolute inset-0 size-full object-cover", aspect === "portrait" && "object-top", imageClassName)}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-4xl text-zinc-600">
          {placeholder ?? <FaImage aria-hidden />}
        </div>
      )}
      {/* The title on a fade, so it reads on any picture */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-3 pt-10 pb-2.5">
        {eyebrows && <div className="mb-1.5 flex flex-row gap-2">{eyebrows}</div>}
        <p className="truncate text-base leading-tight font-semibold text-white">{title}</p>
        {subtitle && <p className="mt-0.5 truncate text-xs text-zinc-300">{subtitle}</p>}
      </div>
    </div>
  );
  const body = children && <div className="flex flex-1 flex-col gap-1.5 px-3 py-3 text-xs text-zinc-400">{children}</div>;

  return (
    <div
      className={twMerge(
        cardClass,
        "group/card flex h-full w-full flex-col overflow-hidden transition-colors",
        link && !disabled && "hover:border-zinc-500",
        disabled && "cursor-not-allowed opacity-50 grayscale",
      )}
    >
      {link && !disabled ? (
        <Link
          href={link}
          className="flex flex-1 flex-col text-inherit no-underline hover:no-underline focus-visible:outline-2 focus-visible:outline-dnd-red"
        >
          {picture}
          {body}
        </Link>
      ) : (
        <>
          {picture}
          {body}
        </>
      )}
      {footer && <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5">{footer}</div>}
    </div>
  );
};

export default Card;

export const SkeletonCard = () => {
  return (
    <div className="w-full h-full bg-skeleton/50 border border-line rounded-2xl overflow-hidden animate-pulse">
      <div className="w-full aspect-video bg-skeleton" />
      <div className="p-4">
        <div className="h-6 bg-skeleton rounded-full w-3/4 mb-4" />
        <div className="h-4 bg-skeleton rounded-full w-full mb-2" />
        <div className="h-4 bg-skeleton rounded-full w-full mb-2" />
        <div className="h-4 bg-skeleton rounded-full w-full" />
      </div>
    </div>
  );
};

/**
 * Cards in one to three columns. While loading it shows a skeleton card;
 * with no cards, the `empty` text.
 */
export const CardGrid: React.FC<{
  loading?: boolean;
  empty?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}> = ({ loading, empty = "Nothing here yet.", className, children }) => {
  const hasCards = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <div
      className={twMerge(
        "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4",
        className,
      )}
    >
      {loading ? <SkeletonCard /> : hasCards ? children : <p>{empty}</p>}
    </div>
  );
};
