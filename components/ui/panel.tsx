import { twMerge } from "tailwind-merge";

/**
 * A UI card's look, for elements Panel can't be (a <details>): slightly
 * see-through on the backdrop, no blur; on parchment it turns paper and gold.
 */
export const cardClass = "rounded-2xl border border-line bg-surface shadow-lg shadow-black/20";
export const panelClass = `${cardClass} p-6`;

/**
 * A see-through card holding a whole thing that works together (a campaign,
 * a character's sheet, the character editor), so it reads as one piece on
 * the backdrop; the cards inside stand out on it.
 */
export const groupClass = "rounded-3xl border border-line bg-surface/45 p-4 sm:p-6";

export const Group: React.FC<{ className?: string; children: React.ReactNode }> = ({ className, children }) => (
  <div className={twMerge(groupClass, className)}>{children}</div>
);

interface PanelProps {
  as?: "div" | "section" | "aside" | "li" | "form";
  /** Smaller padding, for cards in a list */
  tight?: boolean;
  id?: string;
  /** Only with as="form" */
  onSubmit?: React.FormEventHandler<HTMLFormElement>;
  /** Only with as="form", e.g. from useActionState */
  action?: (formData: FormData) => void | Promise<void>;
  className?: string;
  children?: React.ReactNode;
}

/** A UI card: forms, lists and side boxes */
const Panel: React.FC<PanelProps> = ({
  as = "div",
  tight,
  className,
  ...props
}) => {
  const Tag = as as React.ElementType;
  return (
    <Tag className={twMerge(panelClass, tight && "p-4", className)} {...props} />
  );
};

export default Panel;
