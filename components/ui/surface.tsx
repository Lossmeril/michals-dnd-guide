import { twMerge } from "tailwind-merge";

/** A dark card for tools used at the table: the play view's panels. Solid, never blurred. */
const Surface: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div
    className={twMerge(
      "rounded-2xl border border-line bg-surface font-sans text-zinc-100 shadow-lg shadow-black/30",
      className,
    )}
    {...props}
  />
);

export default Surface;
