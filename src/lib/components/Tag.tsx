import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../utils/cn";
import { Icon, renderIcon, type IconName } from "../dashboard/icons";

export type TagColor = "default" | "primary" | "success" | "warning" | "danger" | "info" | "purple" | "pink";

export interface TagProps extends Omit<HTMLAttributes<HTMLSpanElement>, "color"> {
  color?: TagColor;
  variant?: "soft" | "outline" | "solid";
  size?: "sm" | "md";
  icon?: IconName | ReactNode;
  /** Shows an × button */
  closable?: boolean;
  onClose?: () => void;
}

const palette: Record<TagColor, { soft: string; outline: string; solid: string }> = {
  default: { soft: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300", outline: "border-zinc-300 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300", solid: "bg-zinc-700 text-white" },
  primary: { soft: "bg-primary/10 text-primary", outline: "border-primary/50 text-primary", solid: "bg-primary text-primary-foreground" },
  success: { soft: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400", outline: "border-emerald-500/50 text-emerald-700 dark:text-emerald-400", solid: "bg-emerald-600 text-white" },
  warning: { soft: "bg-amber-500/15 text-amber-700 dark:text-amber-400", outline: "border-amber-500/50 text-amber-700 dark:text-amber-400", solid: "bg-amber-500 text-white" },
  danger: { soft: "bg-red-500/10 text-red-700 dark:text-red-400", outline: "border-red-500/50 text-red-700 dark:text-red-400", solid: "bg-red-600 text-white" },
  info: { soft: "bg-sky-500/10 text-sky-700 dark:text-sky-400", outline: "border-sky-500/50 text-sky-700 dark:text-sky-400", solid: "bg-sky-600 text-white" },
  purple: { soft: "bg-violet-500/10 text-violet-700 dark:text-violet-400", outline: "border-violet-500/50 text-violet-700 dark:text-violet-400", solid: "bg-violet-600 text-white" },
  pink: { soft: "bg-pink-500/10 text-pink-700 dark:text-pink-400", outline: "border-pink-500/50 text-pink-700 dark:text-pink-400", solid: "bg-pink-600 text-white" },
};

/** Label for categories, statuses and filters. For workflow statuses with a dot, see StatusTag. */
export function Tag({ color = "default", variant = "soft", size = "md", icon, closable, onClose, className, children, ...props }: TagProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[calc(var(--ui-radius)*0.75)] font-medium whitespace-nowrap",
        size === "sm" ? "h-5 px-1.5 text-[11px]" : "h-6 px-2 text-xs",
        variant === "outline" && "border",
        palette[color][variant],
        className,
      )}
      {...props}
    >
      {icon && renderIcon(icon, size === "sm" ? 11 : 13)}
      {children}
      {closable && (
        <button type="button" onClick={onClose} aria-label="Remove" className="-me-0.5 rounded-sm opacity-60 transition hover:opacity-100">
          <Icon name="x" size={size === "sm" ? 10 : 12} strokeWidth={2.5} />
        </button>
      )}
    </span>
  );
}
