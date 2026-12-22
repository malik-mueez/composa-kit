import { forwardRef, useId, type InputHTMLAttributes } from "react";
import { cn } from "../utils/cn";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label?: string;
  hint?: string;
  error?: string;
  size?: "sm" | "md" | "lg";
}

const sizes = { sm: "h-8 text-sm", md: "h-10 text-sm", lg: "h-12 text-base" };

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, size = "md", id, className, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error || hint ? `${inputId}-desc` : undefined;

  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        className={cn(
          "w-full rounded-[var(--ui-radius)] border bg-white px-3 text-zinc-900 placeholder:text-zinc-400 transition",
          "focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary",
          "dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500",
          "disabled:cursor-not-allowed disabled:opacity-50",
          error ? "border-red-500 focus:ring-red-500/30 focus:border-red-500" : "border-zinc-300 dark:border-zinc-700",
          sizes[size],
          className,
        )}
        {...props}
      />
      {(error || hint) && (
        <p id={describedBy} className={cn("text-xs", error ? "text-red-600 dark:text-red-400" : "text-zinc-500")}>
          {error || hint}
        </p>
      )}
    </div>
  );
});
