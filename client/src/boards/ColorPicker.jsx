import { Check } from "lucide-react";
import { BOARD_COLORS } from "../lib/constants";
import { cn } from "../lib/utils";

export function ColorPicker({ value, onChange }) {
  return (
    <div role="radiogroup" aria-label="Board color" className="flex gap-2">
      {BOARD_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={c}
          onClick={() => onChange(c)}
          className={cn("grid size-8 place-items-center rounded-full ring-offset-2 transition", value === c && "ring-2 ring-slate-400")}
          style={{ backgroundColor: c }}
        >
          {value === c && <Check className="size-4 text-white" />}
        </button>
      ))}
    </div>
  );
}
