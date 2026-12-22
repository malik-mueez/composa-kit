import { Children, Fragment, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "../utils/cn";

type Gap = "none" | "xs" | "sm" | "md" | "lg" | "xl" | number;
const gapPx = (g: Gap) => (typeof g === "number" ? g : { none: 0, xs: 4, sm: 8, md: 16, lg: 24, xl: 32 }[g]);

/* ─────────────────────────── Flex ─────────────────────────── */

export interface FlexProps extends HTMLAttributes<HTMLDivElement> {
  vertical?: boolean;
  gap?: Gap;
  align?: "start" | "center" | "end" | "stretch" | "baseline";
  justify?: "start" | "center" | "end" | "between" | "around" | "evenly";
  wrap?: boolean;
  inline?: boolean;
}

const alignMap = { start: "items-start", center: "items-center", end: "items-end", stretch: "items-stretch", baseline: "items-baseline" };
const justifyMap = { start: "justify-start", center: "justify-center", end: "justify-end", between: "justify-between", around: "justify-around", evenly: "justify-evenly" };

export function Flex({ vertical, gap = "sm", align, justify, wrap, inline, className, style, ...props }: FlexProps) {
  return (
    <div
      className={cn(inline ? "inline-flex" : "flex", vertical && "flex-col", align && alignMap[align], justify && justifyMap[justify], wrap && "flex-wrap", className)}
      style={{ gap: gapPx(gap), ...style }}
      {...props}
    />
  );
}

/* ─────────────────────────── Space ─────────────────────────── */

export interface SpaceProps extends Omit<FlexProps, "vertical" | "justify"> {
  direction?: "horizontal" | "vertical";
  /** Placed between every child, e.g. <Divider vertical /> */
  split?: ReactNode;
  /** Stretch to full width (vertical) */
  block?: boolean;
}

/** Evenly spaces inline items (buttons, tags). Wraps by default when horizontal. */
export function Space({ direction = "horizontal", gap = "sm", align, split, block, wrap = direction === "horizontal", children, className, ...props }: SpaceProps) {
  const items = Children.toArray(children).filter(Boolean);
  return (
    <Flex inline={!block} vertical={direction === "vertical"} gap={gap} align={align ?? (direction === "horizontal" ? "center" : undefined)} wrap={wrap} className={cn(block && "w-full", className)} {...props}>
      {split ? items.map((c, i) => <Fragment key={i}>{i > 0 && split}{c}</Fragment>) : items}
    </Flex>
  );
}

/* ─────────────────────────── Row / Col (24-column grid) ─────────────────────────── */

export interface RowProps extends HTMLAttributes<HTMLDivElement> {
  /** Gap between columns, or [horizontal, vertical] */
  gutter?: number | [number, number];
  align?: "start" | "center" | "end" | "stretch";
  justify?: FlexProps["justify"];
}

export function Row({ gutter = 16, align, justify, className, style, ...props }: RowProps) {
  const [x, y] = Array.isArray(gutter) ? gutter : [gutter, 0];
  return <div className={cn("grid grid-cols-24", align && alignMap[align], justify && justifyMap[justify], className)} style={{ /* 23 gaps must fit: on phones the gap shrinks instead of pushing the page wider */ columnGap: typeof x === "number" ? `min(${x}px, 4%)` : x, rowGap: y, gridTemplateColumns: "repeat(24, minmax(0, 1fr))", ...style }} {...props} />;
}

type Span = number;
export interface ColProps extends HTMLAttributes<HTMLDivElement> {
  /** Columns out of 24 at every size */
  span?: Span;
  /** ≥ 640px */
  sm?: Span;
  /** ≥ 768px */
  md?: Span;
  /** ≥ 1024px */
  lg?: Span;
  /** ≥ 1280px */
  xl?: Span;
}

/** Uses a CSS variable per breakpoint so any span 1–24 works without generating classes */
export function Col({ span = 24, sm, md, lg, xl, className, style, ...props }: ColProps) {
  const s = sm ?? span, m = md ?? s, l = lg ?? m, x = xl ?? l;
  return (
    <div
      className={cn("[grid-column:span_var(--c)/span_var(--c)] sm:[grid-column:span_var(--c-sm)/span_var(--c-sm)] md:[grid-column:span_var(--c-md)/span_var(--c-md)] lg:[grid-column:span_var(--c-lg)/span_var(--c-lg)] xl:[grid-column:span_var(--c-xl)/span_var(--c-xl)] min-w-0", className)}
      style={{ "--c": span, "--c-sm": s, "--c-md": m, "--c-lg": l, "--c-xl": x, ...style } as CSSProperties}
      {...props}
    />
  );
}

/* ─────────────────────────── Divider ─────────────────────────── */

export interface DividerProps extends HTMLAttributes<HTMLDivElement> {
  vertical?: boolean;
  dashed?: boolean;
  /** Text in the middle of a horizontal divider */
  label?: ReactNode;
  labelAlign?: "left" | "center" | "right";
}

export function Divider({ vertical, dashed, label, labelAlign = "center", className, ...props }: DividerProps) {
  const line = cn("border-zinc-200 dark:border-zinc-800", dashed && "border-dashed");
  if (vertical) return <span role="separator" aria-orientation="vertical" className={cn("inline-block h-4 self-center border-s", line, className)} {...props} />;
  if (!label) return <div role="separator" className={cn("my-4 w-full border-t", line, className)} {...props} />;
  return (
    <div role="separator" className={cn("my-4 flex items-center gap-3 text-sm font-medium text-zinc-600 dark:text-zinc-400", className)} {...props}>
      <span className={cn("border-t", line, labelAlign === "left" ? "w-6" : "flex-1")} />
      {label}
      <span className={cn("border-t", line, labelAlign === "right" ? "w-6" : "flex-1")} />
    </div>
  );
}
