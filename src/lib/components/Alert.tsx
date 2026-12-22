import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../utils/cn";

export type AlertVariant = "info" | "success" | "warning" | "danger";

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  variant?: AlertVariant;
  title?: ReactNode;
  onDismiss?: () => void;
}

const variants: Record<AlertVariant, { box: string; icon: string }> = {
  info: { box: "border-primary/30 bg-primary/5 text-zinc-900 dark:text-zinc-100", icon: "text-primary" },
  success: { box: "border-emerald-500/30 bg-emerald-500/5 text-zinc-900 dark:text-zinc-100", icon: "text-emerald-600" },
  warning: { box: "border-amber-500/40 bg-amber-500/5 text-zinc-900 dark:text-zinc-100", icon: "text-amber-600" },
  danger: { box: "border-red-500/30 bg-red-500/5 text-zinc-900 dark:text-zinc-100", icon: "text-red-600" },
};

const paths: Record<AlertVariant, string> = {
  info: "M12 16v-4m0-4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  success: "m9 12 2 2 4-4m7 2a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  warning: "M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  danger: "m15 9-6 6m0-6 6 6m7-3a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
};

export function Alert({ variant = "info", title, onDismiss, className, children, ...props }: AlertProps) {
  const v = variants[variant];
  return (
    <div role="alert" className={cn("flex w-full gap-3 rounded-[var(--ui-radius)] border p-4", v.box, className)} {...props}>
      <svg className={cn("mt-0.5 size-5 shrink-0", v.icon)} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={paths[variant]} />
      </svg>
      <div className="flex-1 space-y-1 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-zinc-600 dark:text-zinc-400">{children}</div>}
      </div>
      {onDismiss && (
        <button onClick={onDismiss} aria-label="Dismiss" className="-m-1 h-fit rounded p-1 text-zinc-500 hover:bg-zinc-900/5 dark:hover:bg-white/10">
          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      )}
    </div>
  );
}
