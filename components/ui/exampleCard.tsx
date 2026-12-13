import { twMerge } from "tailwind-merge";

interface ExampleCardProps {
  /** Bold line under the eyebrow */
  title?: string;
  /** Small italic line above the title: "Example", "DM tip" */
  eyebrow?: string;
  /** A small portrait in the top-left corner: who it happened to */
  portrait?: string;
  /** A large picture in the card's footer */
  image?: string;
  /** A story example (green) or a DM tip (yellow) */
  tone?: "example" | "tip";
  children: React.ReactNode;
  className?: string;
}

/**
 * A story example or a DM tip in the rulebook, laid out as in the printed
 * book: a small portrait top-left, the text beside it, a large picture in the
 * footer. Quieter than StoryBox, which keeps the decorative corners for page intros.
 */
const ExampleCard: React.FC<ExampleCardProps> = ({
  title,
  eyebrow = "Example",
  portrait,
  image,
  tone = "example",
  children,
  className,
}) => (
  <aside
    className={twMerge(
      "clear-both my-10 overflow-hidden rounded-lg border border-dnd-gold shadow-md",
      tone === "tip" ? "bg-dnd-accent-yellow/70" : "bg-dnd-accent-green/40",
      className,
    )}
  >
    <div className="flex gap-4 px-5 py-5 lg:px-7">
      {portrait && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={portrait}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-20 w-20 shrink-0 rounded-md border border-dnd-gold object-cover object-top"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="mb-1 text-xs font-bold italic text-dnd-ink/70">{eyebrow}</p>
        {title && <p className="libre mb-3 text-lg font-bold leading-tight text-dnd-red-dark">{title}</p>}
        <div className="flex flex-col gap-3 text-sm leading-relaxed">{children}</div>
      </div>
    </div>
    {image && (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={image} alt="" loading="lazy" decoding="async" className="block max-h-96 w-full object-cover" />
    )}
  </aside>
);

export default ExampleCard;
