import { forwardRef, useId, useState } from "react";
import { cn } from "../utils/cn";

export interface SwitchProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  { checked, defaultChecked = false, onCheckedChange, label, disabled, size = "md", className },
  ref,
) {
  const [inner, setInner] = useState(defaultChecked);
  const isOn = checked ?? inner;
  const id = useId();
  const track = size === "sm" ? "h-5 w-9" : "h-6 w-11";
  const thumb = size === "sm" ? "size-4" : "size-5";
  const shift = size === "sm" ? "translate-x-4 rtl:-translate-x-4" : "translate-x-5 rtl:-translate-x-5";

  const toggle = () => {
    if (disabled) return;
    if (checked === undefined) setInner(!isOn);
    onCheckedChange?.(!isOn);
  };

  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      <button
        ref={ref}
        id={id}
        type="button"
        role="switch"
        aria-checked={isOn}
        disabled={disabled}
        onClick={toggle}
        className={cn(
          "relative inline-flex shrink-0 items-center rounded-full p-0.5 transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
          "disabled:cursor-not-allowed disabled:opacity-50",
          isOn ? "bg-primary" : "bg-zinc-300 dark:bg-zinc-700",
          track,
        )}
      >
        <span className={cn("rounded-full bg-white shadow transition-transform", thumb, isOn && shift)} />
      </button>
      {label && (
        <label htmlFor={id} className="cursor-pointer text-sm text-zinc-800 select-none dark:text-zinc-200">
          {label}
        </label>
      )}
    </div>
  );
});
