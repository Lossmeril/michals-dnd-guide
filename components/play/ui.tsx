"use client";

// The play view's own small pieces, in a clean dark style (after shadcn/ui).
// Plain Tailwind on native elements: no component library, no blur
// (backdrop-filter is what makes laptops roar), no animation but colour fades.

import { useEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";

/** A solid dark card */
export const Surface: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  className,
  ...props
}) => (
  <div
    className={twMerge(
      "rounded-2xl border border-white/10 bg-zinc-900 text-zinc-100 shadow-lg shadow-black/30",
      className,
    )}
    {...props}
  />
);

/** A small grey label above a value or a group */
export const Label: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <span
    className={twMerge(
      "text-[11px] font-medium uppercase tracking-wider text-zinc-400",
      className,
    )}
  >
    {children}
  </span>
);

const VARIANTS = {
  primary: "bg-zinc-100 text-zinc-900 hover:bg-white",
  secondary: "bg-zinc-800 text-zinc-100 hover:bg-zinc-700 border border-white/10",
  ghost: "bg-transparent text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100",
  danger: "bg-red-600 text-white hover:bg-red-500",
} as const;

const SIZES = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-4 text-sm",
  icon: "h-8 w-8 p-0 text-sm",
} as const;

/** A button that overrides the site's red pill */
export const Btn: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: keyof typeof VARIANTS;
    size?: keyof typeof SIZES;
  }
> = ({ variant = "secondary", size = "md", className, type = "button", ...props }) => (
  <button
    type={type}
    className={twMerge(
      "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors duration-150 font-sans",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400",
      VARIANTS[variant],
      SIZES[size],
      className,
    )}
    {...props}
  />
);

/** A row of options, one selected (shadcn's Tabs / ToggleGroup look) */
export const Segmented = <T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T;
  options: { value: T; label: React.ReactNode }[];
  onChange: (v: T) => void;
  className?: string;
}) => (
  <div
    role="tablist"
    className={twMerge("inline-flex gap-1 rounded-lg bg-zinc-800 p-1", className)}
  >
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        role="tab"
        aria-selected={o.value === value}
        onClick={() => onChange(o.value)}
        className={twMerge(
          "h-7 rounded-md px-3 text-xs font-medium font-sans transition-colors duration-150",
          o.value === value
            ? "bg-zinc-100 text-zinc-900 hover:bg-zinc-100"
            : "bg-transparent text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100",
        )}
      >
        {o.label}
      </button>
    ))}
  </div>
);

/** − value + */
export const Stepper: React.FC<{
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label?: string;
}> = ({ value, onChange, min = 0, max = 99, label }) => (
  <div className="inline-flex items-center gap-1" aria-label={label}>
    <Btn size="icon" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Less">
      −
    </Btn>
    <span className="w-10 text-center text-lg font-semibold tabular-nums">{value}</span>
    <Btn size="icon" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="More">
      +
    </Btn>
  </div>
);

/** A native <dialog> in the dark style */
export const Sheet: React.FC<{
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, description, children, footer }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-white/10 bg-zinc-900 p-0 text-zinc-100 shadow-2xl backdrop:bg-black/70"
    >
      {open && (
        <div className="flex flex-col gap-4 p-5 font-sans">
          <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {description && <p className="mt-1 text-sm text-zinc-400">{description}</p>}
          </div>
          {children}
          {footer && <div className="flex justify-end gap-2 pt-1">{footer}</div>}
        </div>
      )}
    </dialog>
  );
};

/** A coloured note inside a dialog */
export const Note: React.FC<{ tone?: "info" | "warn" | "danger"; children: React.ReactNode }> = ({
  tone = "info",
  children,
}) => (
  <p
    className={twMerge(
      "rounded-lg border px-3 py-2 text-xs leading-relaxed",
      tone === "info" && "border-white/10 bg-zinc-800 text-zinc-300",
      tone === "warn" && "border-amber-500/30 bg-amber-500/10 text-amber-200",
      tone === "danger" && "border-red-500/40 bg-red-500/10 text-red-200",
    )}
  >
    {children}
  </p>
);
