import Link from "next/link";
import { FaImage } from "react-icons/fa";
import { twMerge } from "tailwind-merge";
import { cardClass } from "./panel";

interface CardProps {
  title: string;
  /** Omit, or pass null, for a blank picture placeholder */
  imageUrl?: string | null;
  imageClassName?: string;
  /** Tags above the title, e.g. <Eyebrow />s */
  eyebrows?: React.ReactNode;
  /** Makes the whole card a link */
  link?: string;
  disabled?: boolean;
  children?: React.ReactNode;
}

/** An image on top, then the title and a few lines: campaigns, characters */
const Card: React.FC<CardProps> = ({
  title,
  imageUrl,
  imageClassName,
  eyebrows,
  link,
  disabled,
  children,
}) => {
  const body = (
    <div className={twMerge(cardClass, "flex h-full w-full flex-col overflow-hidden transition-colors group-hover/card:border-zinc-500")}>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={title}
          className={twMerge(
            "w-full h-44 object-cover",
            imageClassName,
          )}
        />
      ) : (
        <div className="w-full h-44 bg-zinc-800 flex items-center justify-center">
          <FaImage aria-hidden className="text-zinc-600 text-4xl" />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-1.5 p-4 text-sm text-zinc-400">
        {eyebrows && <div className="mb-1 flex flex-row gap-2">{eyebrows}</div>}
        <p className="text-base font-semibold text-zinc-100">{title}</p>
        {children}
      </div>
    </div>
  );

  if (link && !disabled) {
    return (
      <Link
        href={link}
        className="group/card block w-full h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-dnd-red"
      >
        {body}
      </Link>
    );
  }
  return (
    <div
      className={twMerge(
        "w-full h-full",
        disabled && "opacity-50 grayscale cursor-not-allowed",
      )}
    >
      {body}
    </div>
  );
};

export default Card;

export const SkeletonCard = () => {
  return (
    <div className="w-full h-full bg-skeleton/50 border border-line rounded-2xl overflow-hidden animate-pulse">
      <div className="w-full h-44 bg-skeleton" />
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
