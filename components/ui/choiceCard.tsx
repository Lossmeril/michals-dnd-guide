import { twMerge } from "tailwind-merge";

interface ChoiceCardProps {
  title: string;
  description?: React.ReactNode;
  /** Small line under the title, e.g. a cost or why it's locked */
  note?: React.ReactNode;
  checked: boolean;
  disabled?: boolean;
  /** radio picks one of a group, checkbox toggles */
  type?: "radio" | "checkbox";
  /** Picture shown above the text */
  image?: React.ReactNode;
  onSelect: () => void;
}

export const ChoiceCard: React.FC<ChoiceCardProps> = ({
  title,
  description,
  note,
  checked,
  disabled = false,
  type = "radio",
  image,
  onSelect,
}) => (
  <label
    className={twMerge(
      "block p-4 rounded-xl border bg-surface cursor-pointer transition-colors",
      checked
        ? "border-dnd-red ring-2 ring-dnd-red/60"
        : "border-line hover:border-zinc-500",
      disabled && "opacity-50 cursor-not-allowed hover:border-line",
    )}
  >
    <input
      type={type}
      checked={checked}
      disabled={disabled}
      onChange={onSelect}
      className="sr-only"
    />
    <div className="flex flex-col gap-2">
      {image}
      <div className="min-w-0">
        <p className="font-semibold text-zinc-100">{title}</p>
        {note && <p className="text-xs text-zinc-500 mb-1">{note}</p>}
        {description && (
          <div className="text-xs text-zinc-400">{description}</div>
        )}
      </div>
    </div>
  </label>
);
