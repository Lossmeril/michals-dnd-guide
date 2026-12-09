import { twMerge } from "tailwind-merge";

const KINDS = {
  paper: {
    info: "bg-dnd-accent-green/60 border-dnd-ink",
    warning: "bg-dnd-accent-yellow border-dnd-ink",
    danger: "bg-dnd-accent-red/40 border-dnd-red",
  },
  dark: {
    info: "bg-zinc-800 border-zinc-500 text-zinc-300",
    warning: "bg-amber-500/10 border-amber-400 text-amber-200",
    danger: "bg-red-500/10 border-red-400 text-red-200",
  },
};

/** A notice above a form or page, or inside a dialog: a bad link, a warning, a hint */
const Alert: React.FC<{
  kind?: "info" | "warning" | "danger";
  /** Parchment (default) or a dark surface */
  tone?: "paper" | "dark";
  className?: string;
  children: React.ReactNode;
}> = ({ kind = "info", tone = "paper", className, children }) => (
  <div
    role={kind === "danger" ? "alert" : "status"}
    className={twMerge(
      "mb-6 rounded-r-lg border-l-4 p-3 text-sm",
      tone === "dark" && "mb-0 text-xs leading-relaxed",
      KINDS[tone][kind],
      className,
    )}
  >
    {children}
  </div>
);

export default Alert;
