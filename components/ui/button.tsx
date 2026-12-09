// One button for the whole app, in the clean style of shadcn/ui: variants
// for parchment and for dark surfaces, three sizes. A plain <button> still
// gets the red primary look from globals.scss; use this one for the rest.

import { twMerge } from "tailwind-merge";

const VARIANTS = {
  /** The main action, on any surface */
  primary: "bg-dnd-red text-white hover:bg-dnd-red-dark border border-transparent",
  /** The lesser of two actions, on parchment */
  secondary: "bg-transparent text-dnd-red border border-dnd-red/60 hover:bg-dnd-red/10",
  /** Quiet, on parchment */
  ghost: "bg-transparent text-dnd-ink hover:bg-dnd-ink/10 border border-transparent",
  /** The main action on a dark surface */
  light: "bg-zinc-100 text-zinc-900 hover:bg-white border border-transparent",
  /** Any other action on a dark surface */
  dark: "bg-zinc-800 text-zinc-100 hover:bg-zinc-700 border border-white/10",
  /** Quiet, on a dark surface */
  "dark-ghost": "bg-transparent text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 border border-transparent",
  /** Something that hurts: a Scar, a delete */
  danger: "bg-red-600 text-white hover:bg-red-500 border border-transparent",
} as const;

const SIZES = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-4 text-sm",
  icon: "h-8 w-8 p-0 text-sm",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

/** The classes of a button, for a link that looks like one */
export const buttonClass = (variant: ButtonVariant = "primary", size: keyof typeof SIZES = "md", className?: string) =>
  twMerge(
    "inline-flex items-center justify-center gap-1.5 rounded-lg font-sans font-medium whitespace-nowrap transition-colors duration-150",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current",
    VARIANTS[variant],
    SIZES[size],
    className,
  );

const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: keyof typeof SIZES;
  }
> = ({ variant = "primary", size = "md", className, type = "button", ...props }) => (
  <button type={type} className={buttonClass(variant, size, className)} {...props} />
);

export default Button;
