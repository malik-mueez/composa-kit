import { useState, type AnchorHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

export type TextTone = "default" | "secondary" | "muted" | "primary" | "success" | "warning" | "danger";

const tones: Record<TextTone, string> = {
  default: "text-zinc-900 dark:text-zinc-100",
  secondary: "text-zinc-600 dark:text-zinc-400",
  muted: "text-zinc-400 dark:text-zinc-500",
  primary: "text-primary",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  danger: "text-red-600 dark:text-red-400",
};

/* ─────────────────────────── Title ─────────────────────────── */

export interface TitleProps extends HTMLAttributes<HTMLHeadingElement> {
  /** 1 = page title … 5 = small section label */
  level?: 1 | 2 | 3 | 4 | 5;
  tone?: TextTone;
}

const titleSizes = {
  1: "text-3xl font-bold tracking-tight",
  2: "text-2xl font-bold tracking-tight",
  3: "text-xl font-semibold",
  4: "text-lg font-semibold",
  5: "text-base font-semibold",
} as const;

export function Title({ level = 2, tone = "default", className, ...props }: TitleProps) {
  const Tag = `h${level}` as const;
  return <Tag className={cn("font-display", titleSizes[level], tones[tone], className)} {...props} />;
}

/* ─────────────────────────── Text ─────────────────────────── */

export interface TextProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: TextTone;
  size?: "xs" | "sm" | "md" | "lg";
  strong?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** Strike-through */
  deleted?: boolean;
  /** Highlighted */
  mark?: boolean;
  /** Inline code */
  code?: boolean;
  /** Cut to one line with … */
  truncate?: boolean;
  /** Adds a copy-to-clipboard button; pass a string to copy something other than the children */
  copyable?: boolean | string;
}

const textSizes = { xs: "text-xs", sm: "text-sm", md: "text-base", lg: "text-lg" } as const;

export function Text({ tone = "default", size = "sm", strong, italic, underline, deleted, mark, code, truncate, copyable, className, children, ...props }: TextProps) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    const text = typeof copyable === "string" ? copyable : typeof children === "string" || typeof children === "number" ? String(children) : "";
    navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); });
  };
  return (
    <span
      className={cn(
        textSizes[size], tones[tone],
        strong && "font-semibold", italic && "italic", underline && "underline underline-offset-2", deleted && "line-through",
        mark && "rounded-sm bg-amber-200/70 px-0.5 dark:bg-amber-400/30",
        code && "rounded-md border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.85em] dark:border-zinc-700 dark:bg-zinc-800",
        truncate && "inline-block max-w-full truncate align-bottom",
        className,
      )}
      {...props}
    >
      {children}
      {copyable && (
        <button type="button" onClick={copy} aria-label="Copy" className="ms-1 inline-flex align-middle text-zinc-400 transition hover:text-primary">
          <Icon name={copied ? "check" : "copy"} size={14} />
        </button>
      )}
    </span>
  );
}

/* ─────────────────────────── Paragraph ─────────────────────────── */

export interface ParagraphProps extends HTMLAttributes<HTMLParagraphElement> {
  tone?: TextTone;
  size?: "sm" | "md";
  /** Clamp to this many lines */
  lines?: number;
}

export function Paragraph({ tone = "secondary", size = "sm", lines, className, style, ...props }: ParagraphProps) {
  return (
    <p
      className={cn(size === "sm" ? "text-sm leading-6" : "text-base leading-7", tones[tone], lines && "overflow-hidden", className)}
      style={lines ? { display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", ...style } : style}
      {...props}
    />
  );
}

/* ─────────────────────────── Link ─────────────────────────── */

export interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** Opens in a new tab and shows an arrow */
  external?: boolean;
  disabled?: boolean;
  children?: ReactNode;
}

export function Link({ external, disabled, className, children, ...props }: LinkProps) {
  return (
    <a
      aria-disabled={disabled || undefined}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className={cn("inline-flex items-center gap-0.5 text-sm font-medium text-primary underline-offset-2 hover:underline", disabled && "pointer-events-none opacity-50", className)}
      {...props}
    >
      {children}
      {external && <span aria-hidden="true">↗</span>}
    </a>
  );
}

/** antd-style namespace: Typography.Title, Typography.Text, … */
export const Typography = { Title, Text, Paragraph, Link };
