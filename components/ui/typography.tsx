import { JSX } from "react/jsx-runtime";
import { twMerge } from "tailwind-merge";

interface HeadingProps {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  justStyle?: boolean;
  className?: string;
  children: React.ReactNode;
}

export const Heading: React.FC<HeadingProps> = ({
  level,
  justStyle = false,
  className = "",
  children,
}) => {
  // The app's headings are modern sans-serif; on parchment (.paper) they turn
  // back into the rulebook's serif capitals
  const baseStyles = "font-sans font-semibold tracking-tight text-zinc-100 in-[.paper]:font-libre-baskerville in-[.paper]:tracking-normal in-[.paper]:text-dnd-red";
  const headingStyles: Record<number, string> = {
    1: "text-2xl mb-6 in-[.paper]:text-3xl in-[.paper]:text-dnd-red-dark in-[.paper]:mb-10 in-[.paper]:uppercase in-[.paper]:first-letter:text-[1.2em] in-[.paper]:font-bold in-[.paper]:border-b-2 in-[.paper]:border-dnd-gold in-[.paper]:pb-2",
    2: "text-lg mb-4 in-[.paper]:text-xl in-[.paper]:mb-8 in-[.paper]:uppercase in-[.paper]:first-letter:text-[1.2em] in-[.paper]:font-bold",
    3: "text-base mb-3 in-[.paper]:text-lg in-[.paper]:mb-6 in-[.paper]:uppercase in-[.paper]:first-letter:text-[1.2em] in-[.paper]:font-normal in-[.paper]:border-b-2 in-[.paper]:border-dnd-gold in-[.paper]:pb-2",
    4: "text-sm in-[.paper]:text-base in-[.paper]:uppercase in-[.paper]:first-letter:text-[1.2em] in-[.paper]:font-normal",
    5: "text-sm text-zinc-300 in-[.paper]:uppercase in-[.paper]:first-letter:text-[1.2em] in-[.paper]:font-normal",
    6: "text-sm text-zinc-400 in-[.paper]:uppercase in-[.paper]:first-letter:text-[1.2em] in-[.paper]:font-normal in-[.paper]:text-dnd-ink",
  };

  const combinedClassName = twMerge(
    baseStyles,
    headingStyles[level],
    className,
  );

  if (justStyle) {
    return <div className={combinedClassName}>{children}</div>;
  }

  const HeadingTag = `h${level}` as keyof JSX.IntrinsicElements;
  return <HeadingTag className={combinedClassName}>{children}</HeadingTag>;
};

export const SkeletonInlineText: React.FC<{
  width?: string;
  height?: string;
}> = ({ width = "w-20", height = "h-4" }) => {
  return (
    <span
      className={twMerge(
        `skeleton translate-y-1/6 rounded-full inline-block `,
        width,
        height,
      )}
    />
  );
};

/** A small grey label over a group: "Preview", "Racial perks", "Aspects" */
export const Overline: React.FC<{
  /** On parchment (default) or a dark surface, where it sits tight to what it labels */
  tone?: "paper" | "dark";
  className?: string;
  children: React.ReactNode;
}> = ({ tone = "paper", className, children }) => (
  <p
    className={twMerge(
      "text-xs font-bold uppercase tracking-wider text-dnd-ink/60 mb-3",
      tone === "dark" && "mb-0 font-sans text-[11px] font-medium text-zinc-400",
      className,
    )}
  >
    {children}
  </p>
);

/** A perk's or trait's one-line gist, shown in bold italics before its rules */
export const Flavour: React.FC<{
  text: string | null | undefined;
  className?: string;
}> = ({ text, className }) =>
  text?.trim() ? (
    <p className={twMerge("font-bold italic libre leading-snug", className)}>
      {text.trim()}
    </p>
  ) : null;
