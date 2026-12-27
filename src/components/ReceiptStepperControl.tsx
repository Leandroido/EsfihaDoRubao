interface ReceiptStepperControlProps {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  decreaseLabel: string;
  increaseLabel: string;
  onChange: (nextValue: number) => void;
}

/**
 * Controle numérico incremental (- / +) usado na prévia da comanda para ajustes de margem, área útil e fonte.
 */
export function ReceiptStepperControl({
  label,
  value,
  unit,
  min,
  max,
  decreaseLabel,
  increaseLabel,
  onChange,
}: ReceiptStepperControlProps) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-[#5C534E]">{label}</span>
      <div className="flex items-center gap-1 rounded-lg bg-[#F5F5F4] p-1">
        <button
          type="button"
          aria-label={decreaseLabel}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
          className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-[#1E1916] hover:bg-white disabled:opacity-40"
        >
          -
        </button>
        <span className="min-w-[38px] text-center font-mono text-xs font-semibold tabular-nums text-[#1E1916]">
          {value}{unit}
        </span>
        <button
          type="button"
          aria-label={increaseLabel}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
          className="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold text-[#1E1916] hover:bg-white disabled:opacity-40"
        >
          +
        </button>
      </div>
    </div>
  );
}
