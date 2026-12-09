import Button from "./button";

interface NumberStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Extra condition for the + button, e.g. points left to spend */
  canIncrease?: boolean;
  label?: string;
  /** On parchment (default) or on a dark surface */
  tone?: "paper" | "dark";
}

/** − value + */
const NumberStepper: React.FC<NumberStepperProps> = ({
  value,
  onChange,
  min = 0,
  max = Infinity,
  canIncrease = true,
  label,
  tone = "paper",
}) => {
  const variant = tone === "dark" ? "dark" : "secondary";
  return (
    <div className="inline-flex items-center gap-1">
      <Button
        variant={variant}
        size="icon"
        aria-label={`Decrease ${label ?? ""}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </Button>
      <span className="w-9 text-center text-base font-bold tabular-nums">{value}</span>
      <Button
        variant={variant}
        size="icon"
        aria-label={`Increase ${label ?? ""}`}
        disabled={value >= max || !canIncrease}
        onClick={() => onChange(value + 1)}
      >
        +
      </Button>
    </div>
  );
};

export default NumberStepper;
