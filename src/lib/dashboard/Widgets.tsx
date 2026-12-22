import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Icon, renderIcon, type IconName } from "./icons";
import { Sparkline } from "./Charts";
import { Skeleton } from "./Loaders";

/* ─────────────────────────── Animated number ─────────────────────────── */

export interface AnimatedNumberProps {
  value: number;
  /** ms */
  duration?: number;
  format?: Intl.NumberFormatOptions;
  locale?: string;
  prefix?: string;
  suffix?: string;
  className?: string;
}

/** Counts up to `value` (and between values when it changes). Jumps straight there for reduced-motion users. */
export function AnimatedNumber({ value, duration = 900, format, locale = "en", prefix = "", suffix = "", className }: AnimatedNumberProps) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const win = ref.current?.ownerDocument.defaultView ?? window;
    if (win.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setShown(value); from.current = value; return; }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(a + (value - a) * e);
      if (p < 1) raf = win.requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = win.requestAnimationFrame(tick);
    return () => win.cancelAnimationFrame(raf);
  }, [value, duration]);
  const decimals = format?.maximumFractionDigits ?? (Number.isInteger(value) ? 0 : 1);
  return (
    <span ref={ref} className={cn("tabular-nums", className)} aria-label={`${prefix}${value.toLocaleString(locale, format)}${suffix}`}>
      {prefix}{shown.toLocaleString(locale, { maximumFractionDigits: decimals, minimumFractionDigits: format?.minimumFractionDigits, ...format })}{suffix}
    </span>
  );
}

/* ─────────────────────────── Trend badge ─────────────────────────── */

export interface TrendBadgeProps {
  /** Percent change, e.g. 12.4 or -3 */
  value: number;
  /** Set when a drop is good (costs, churn, response time) */
  invert?: boolean;
  variant?: "soft" | "plain";
  className?: string;
}

export function TrendBadge({ value, invert = false, variant = "soft", className }: TrendBadgeProps) {
  const up = value > 0, flat = value === 0;
  const good = flat ? null : up !== invert;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums",
      variant === "soft" && "rounded-full px-1.5 py-0.5",
      good === null ? "text-zinc-500" : good ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400",
      variant === "soft" && (good === null ? "bg-zinc-100 dark:bg-zinc-800" : good ? "bg-emerald-500/10" : "bg-red-500/10"), className)}>
      {!flat && <Icon name={up ? "arrowUp" : "arrowDown"} size={12} strokeWidth={2.5} />}
      {Math.abs(value).toFixed(Math.abs(value) < 10 ? 1 : 0)}%
    </span>
  );
}

/* ─────────────────────────── Stat / KPI card ─────────────────────────── */

export type StatCardVariant = "default" | "filled" | "gradient" | "outline" | "compact";
export interface StatCardProps {
  label: string;
  value: number | string;
  prefix?: string;
  suffix?: string;
  /** Percent change vs the comparison period */
  delta?: number;
  /** e.g. "vs last month" — say what the delta compares against */
  deltaLabel?: string;
  invertDelta?: boolean;
  icon?: IconName | ReactNode;
  /** Small trend line at the bottom */
  trend?: number[];
  trendType?: "line" | "bar";
  /** Goal progress 0–100, shown as a thin bar */
  progress?: number;
  variant?: StatCardVariant;
  /** Accent color for icon, sparkline and the filled/gradient variants */
  accent?: string;
  animate?: boolean;
  loading?: boolean;
  footer?: ReactNode;
  className?: string;
}

export function StatCard({ label, value, prefix = "", suffix = "", delta, deltaLabel, invertDelta, icon, trend, trendType = "line", progress, variant = "default", accent = "var(--ui-primary)", animate = true, loading = false, footer, className }: StatCardProps) {
  const filled = variant === "filled" || variant === "gradient";
  const num = typeof value === "number";
  return (
    <div
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-zinc-950/5",
        variant === "compact" ? "p-4" : "p-5",
        variant === "outline" ? "border-2 border-dashed border-zinc-200 dark:border-zinc-800" : !filled && "border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900",
        filled && "text-white",
        className,
      )}
      style={variant === "filled" ? { background: accent } : variant === "gradient" ? { background: `linear-gradient(135deg, ${accent}, color-mix(in oklab, ${accent} 55%, #0f172a))` } : undefined}
    >
      {variant === "gradient" && <span aria-hidden className="pointer-events-none absolute -top-10 -end-10 size-36 rounded-full bg-white/10" />}
      <div className="flex items-start justify-between gap-3">
        <p className={cn("text-sm font-medium", filled ? "text-white/80" : "text-zinc-500")}>{label}</p>
        {icon && (
          <span className={cn("flex shrink-0 items-center justify-center rounded-lg", variant === "compact" ? "size-8" : "size-10", filled ? "bg-white/15" : "")}
            style={filled ? undefined : { background: `color-mix(in oklab, ${accent} 12%, transparent)`, color: accent }}>
            {renderIcon(icon, variant === "compact" ? 16 : 20)}
          </span>
        )}
      </div>
      {loading ? (
        <div className="mt-3 space-y-2"><Skeleton width="60%" height={28} /><Skeleton width="40%" height={10} /></div>
      ) : (
        <>
          <p className={cn("font-display font-bold tracking-tight", variant === "compact" ? "mt-1 text-2xl" : "mt-2 text-3xl")}>
            {num && animate ? <AnimatedNumber value={value} prefix={prefix} suffix={suffix} /> : <span className="tabular-nums">{prefix}{num ? value.toLocaleString() : value}{suffix}</span>}
          </p>
          {(delta !== undefined || deltaLabel) && (
            <p className={cn("mt-1.5 flex items-center gap-1.5 text-xs", filled ? "text-white/75" : "text-zinc-500")}>
              {delta !== undefined && (filled ? <span className="font-semibold text-white">{delta > 0 ? "▲" : delta < 0 ? "▼" : ""} {Math.abs(delta)}%</span> : <TrendBadge value={delta} invert={invertDelta} />)}
              {deltaLabel}
            </p>
          )}
        </>
      )}
      {progress !== undefined && (
        <div className={cn("mt-4 h-1.5 overflow-hidden rounded-full", filled ? "bg-white/20" : "bg-zinc-100 dark:bg-zinc-800")}>
          <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.min(100, progress)}%`, background: filled ? "#fff" : accent }} />
        </div>
      )}
      {trend && trend.length > 1 && <Sparkline data={trend} type={trendType} color={filled ? "#ffffff" : accent} height={variant === "compact" ? 28 : 40} className={cn("mt-4", loading && "opacity-40 blur-[1px]")} />}
      {footer && <div className={cn("mt-4 border-t pt-3 text-sm", filled ? "border-white/20" : "border-zinc-100 dark:border-zinc-800")}>{footer}</div>}
    </div>
  );
}

/* ─────────────────────────── Widget (card with header) ─────────────────────────── */

export interface WidgetProps {
  title?: ReactNode;
  subtitle?: ReactNode;
  icon?: IconName | ReactNode;
  /** Right side of the header: filters, segmented control, menu */
  extra?: ReactNode;
  footer?: ReactNode;
  /** Removes body padding (tables, maps, charts edge to edge) */
  flush?: boolean;
  loading?: boolean;
  children?: ReactNode;
  className?: string;
  bodyClassName?: string;
}

/** The base dashboard card: header with title and actions, body, optional footer. */
export function Widget({ title, subtitle, icon, extra, footer, flush = false, loading = false, children, className, bodyClassName }: WidgetProps) {
  return (
    <section className={cn("relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900", className)}>
      {loading && (
        <div className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden"><div className="ui-anim h-full w-2/5 animate-[ui-indeterminate_1.1s_ease-in-out_infinite] bg-primary" /></div>
      )}
      {(title || extra) && (
        <header className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-zinc-100 px-5 py-3 dark:border-zinc-800">
          {icon && <span className="text-zinc-400">{renderIcon(icon, 18)}</span>}
          <div className="me-auto min-w-0">
            {title && <h3 className="truncate text-base font-semibold text-zinc-900 dark:text-white">{title}</h3>}
            {subtitle && <p className="truncate text-xs text-zinc-500">{subtitle}</p>}
          </div>
          {extra && <div className="flex flex-wrap items-center gap-2">{extra}</div>}
        </header>
      )}
      <div className={cn("min-h-0 flex-1", !flush && "p-5", bodyClassName)}>{children}</div>
      {footer && <footer className="border-t border-zinc-100 px-5 py-3 text-sm dark:border-zinc-800">{footer}</footer>}
    </section>
  );
}

/* ─────────────────────────── Section header ─────────────────────────── */

export interface SectionHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** "accent" draws a short colored bar under the title */
  variant?: "plain" | "accent" | "divider";
  className?: string;
}

export function SectionHeader({ title, description, actions, variant = "accent", className }: SectionHeaderProps) {
  return (
    <div className={cn("relative flex flex-wrap items-end justify-between gap-3", variant !== "plain" && "border-b border-zinc-200 pb-3.5 dark:border-zinc-800", className)}>
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-white">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-zinc-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      {variant === "accent" && <span aria-hidden className="absolute -bottom-px start-0 h-[3px] w-11 rounded-full bg-primary" />}
    </div>
  );
}

/** Page title row: breadcrumbs above, title + description, actions on the right. */
export function PageHeader({ title, description, breadcrumbs, actions, className }: { title: ReactNode; description?: ReactNode; breadcrumbs?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {breadcrumbs && <div className="mb-2">{breadcrumbs}</div>}
        <h1 className="font-display text-2xl font-bold tracking-tight wrap-anywhere text-zinc-900 sm:text-3xl dark:text-white">{title}</h1>
        {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ─────────────────────────── Status tag ─────────────────────────── */

export type StatusTone = "success" | "info" | "warning" | "danger" | "neutral" | "primary";
export interface StatusTagProps {
  tone?: StatusTone;
  children: ReactNode;
  dot?: boolean;
  /** Pulsing dot for live states ("Online", "Processing") */
  pulse?: boolean;
  variant?: "soft" | "outline" | "solid";
  className?: string;
}

const TONES: Record<StatusTone, { soft: string; outline: string; solid: string; dot: string }> = {
  success: { soft: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400", outline: "border-emerald-300 text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-400", solid: "bg-emerald-600 text-white", dot: "bg-emerald-500" },
  info: { soft: "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-400", outline: "border-sky-300 text-sky-700 dark:border-sky-500/40 dark:text-sky-400", solid: "bg-sky-600 text-white", dot: "bg-sky-500" },
  warning: { soft: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400", outline: "border-amber-300 text-amber-700 dark:border-amber-500/40 dark:text-amber-400", solid: "bg-amber-500 text-white", dot: "bg-amber-500" },
  danger: { soft: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400", outline: "border-red-300 text-red-700 dark:border-red-500/40 dark:text-red-400", solid: "bg-red-600 text-white", dot: "bg-red-500" },
  neutral: { soft: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300", outline: "border-zinc-300 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300", solid: "bg-zinc-700 text-white", dot: "bg-zinc-400" },
  primary: { soft: "bg-primary/10 text-primary", outline: "border-primary/40 text-primary", solid: "bg-primary text-primary-foreground", dot: "bg-primary" },
};

/** Pill tag with a status dot (Active, Invited, Pending, Inactive…). */
export function StatusTag({ tone = "neutral", children, dot = true, pulse = false, variant = "soft", className }: StatusTagProps) {
  const t = TONES[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", variant === "outline" && "border", t[variant], className)}>
      {dot && (
        <span className="relative flex size-1.5">
          {pulse && <span className={cn("ui-anim absolute inset-0 rounded-full", variant === "solid" ? "bg-white" : t.dot)} style={{ animation: "ui-ping 1.4s cubic-bezier(0,0,.2,1) infinite" }} />}
          <span className={cn("relative size-1.5 rounded-full", variant === "solid" ? "bg-white" : t.dot)} />
        </span>
      )}
      {children}
    </span>
  );
}

/* ─────────────────────────── Quick actions ─────────────────────────── */

export interface QuickAction {
  label: string;
  icon: IconName | ReactNode;
  description?: string;
  color?: string;
  href?: string;
  onClick?: () => void;
}
export interface QuickActionsProps {
  actions: QuickAction[];
  variant?: "tiles" | "list" | "outline";
  columns?: 2 | 3 | 4 | 6;
  className?: string;
}

const COLS = { 2: "grid-cols-2", 3: "grid-cols-2 sm:grid-cols-3", 4: "grid-cols-2 sm:grid-cols-4", 6: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6" };

/** Shortcut tiles to the most common tasks ("Create deal", "Send offer"…). */
export function QuickActions({ actions, variant = "tiles", columns = 3, className }: QuickActionsProps) {
  return (
    <div className={cn(variant === "list" ? "divide-y divide-zinc-100 dark:divide-zinc-800" : cn("grid gap-3", COLS[columns]), className)}>
      {actions.map((a, i) => {
        const color = a.color ?? "var(--ui-primary)";
        const Tag = a.href ? "a" : "button";
        return (
          <Tag key={a.label} {...(a.href ? { href: a.href } : { type: "button" as const })} onClick={a.onClick}
            className={cn("group flex text-start transition motion-safe:animate-[ui-fade-up_.4s_ease-out_both]",
              variant === "list" ? "w-full items-center gap-3 py-3" : "flex-col items-start gap-3 rounded-xl p-4",
              variant === "tiles" && "border border-zinc-200 bg-white hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900",
              variant === "outline" && "border-2 bg-white hover:bg-[color-mix(in_oklab,var(--qa)_6%,transparent)] dark:bg-zinc-900")}
            style={{ animationDelay: `${i * 40}ms`, ...(variant === "outline" ? { borderColor: `color-mix(in oklab, ${color} 45%, transparent)`, ["--qa" as string]: color } : {}) }}>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl transition group-hover:scale-110" style={{ background: `color-mix(in oklab, ${color} 12%, transparent)`, color }}>
              {renderIcon(a.icon, 22)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-zinc-900 dark:text-white">{a.label}</span>
              {a.description && <span className="mt-0.5 block text-xs text-zinc-500">{a.description}</span>}
            </span>
            {variant === "list" && <Icon name="chevronRight" size={16} className="text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-zinc-500" />}
          </Tag>
        );
      })}
    </div>
  );
}

/* ─────────────────────────── Activity feed / timeline ─────────────────────────── */

export interface ActivityItem {
  id: string | number;
  title: ReactNode;
  description?: ReactNode;
  time: string;
  icon?: IconName | ReactNode;
  /** Avatar initials or image URL instead of an icon */
  avatar?: string;
  tone?: StatusTone;
  unread?: boolean;
}
export interface ActivityFeedProps {
  items: ActivityItem[];
  variant?: "timeline" | "list" | "notifications";
  className?: string;
}

const TONE_ICON: Record<StatusTone, string> = {
  success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", info: "bg-sky-500/10 text-sky-600 dark:text-sky-400", warning: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  danger: "bg-red-500/10 text-red-600 dark:text-red-400", neutral: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800", primary: "bg-primary/10 text-primary",
};

function Marker({ item }: { item: ActivityItem }) {
  if (item.avatar) {
    const img = /^(https?:|\/|data:)/.test(item.avatar);
    return img ? <img src={item.avatar} alt="" className="size-9 rounded-full object-cover" /> : <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{item.avatar}</span>;
  }
  return <span className={cn("flex size-9 items-center justify-center rounded-full", TONE_ICON[item.tone ?? "neutral"])}>{renderIcon(item.icon ?? "clock", 16)}</span>;
}

export function ActivityFeed({ items, variant = "timeline", className }: ActivityFeedProps) {
  return (
    <ol className={cn(variant !== "timeline" && "divide-y divide-zinc-100 dark:divide-zinc-800", className)}>
      {items.map((it, i) => (
        <li key={it.id} className={cn("relative flex gap-3 motion-safe:animate-[ui-fade-up_.35s_ease-out_both]", variant === "timeline" ? "pb-5 last:pb-0" : "py-3",
          variant === "notifications" && it.unread && "-mx-3 rounded-lg bg-primary/5 px-3")} style={{ animationDelay: `${i * 50}ms` }}>
          {variant === "timeline" && i < items.length - 1 && <span aria-hidden className="absolute top-10 bottom-1 start-[17px] w-px bg-zinc-200 dark:bg-zinc-800" />}
          <div className="relative shrink-0"><Marker item={it} /></div>
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-zinc-800 dark:text-zinc-200">{it.title}</p>
              <span className="shrink-0 text-xs whitespace-nowrap text-zinc-400">{it.time}</span>
            </div>
            {it.description && <p className="mt-0.5 text-sm text-zinc-500">{it.description}</p>}
          </div>
          {variant === "notifications" && it.unread && <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
        </li>
      ))}
    </ol>
  );
}

/* ─────────────────────────── Progress list / leaderboard ─────────────────────────── */

export interface ProgressListItem {
  label: string;
  value: number;
  /** Target or max; defaults to the largest value */
  max?: number;
  sublabel?: string;
  avatar?: string;
  color?: string;
}
export function ProgressList({ items, ranked = false, valueFormat = (v: number) => v.toLocaleString(), className }: { items: ProgressListItem[]; ranked?: boolean; valueFormat?: (v: number) => string; className?: string }) {
  const top = Math.max(1, ...items.map((i) => i.max ?? i.value));
  return (
    <ul className={cn("space-y-4", className)}>
      {items.map((it, i) => {
        const pct = (it.value / (it.max ?? top)) * 100;
        return (
          <li key={it.label} className="flex items-center gap-3">
            {ranked && <span className={cn("w-5 text-center text-sm font-bold tabular-nums", i < 3 ? "text-primary" : "text-zinc-400")}>{i + 1}</span>}
            {it.avatar && <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{it.avatar}</span>}
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">{it.label}{it.sublabel && <span className="ms-1.5 text-xs font-normal text-zinc-400">{it.sublabel}</span>}</span>
                <span className="text-zinc-500 tabular-nums">{valueFormat(it.value)}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <div className="ui-anim h-full rounded-full" style={{ width: `${pct}%`, background: it.color ?? "var(--ui-primary)", transformOrigin: "left", animation: `ui-grow-x .8s ${i * 0.06}s cubic-bezier(.2,.8,.2,1) both` }} />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/* ─────────────────────────── Empty state / result ─────────────────────────── */

export interface EmptyStateProps {
  icon?: IconName | ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** Dashed bordered box around it */
  bordered?: boolean;
  className?: string;
}

export function EmptyState({ icon = "inbox", title, description, action, size = "md", bordered = false, className }: EmptyStateProps) {
  return (
    <div className={cn("mx-auto flex max-w-sm flex-col items-center text-center", size === "lg" ? "py-14" : size === "md" ? "py-10" : "py-4",
      bordered && "max-w-none rounded-xl border-2 border-dashed border-zinc-200 px-6 dark:border-zinc-800", className)}>
      <span className={cn("relative mb-4 flex items-center justify-center rounded-2xl bg-zinc-100 text-zinc-400 dark:bg-zinc-800", size === "sm" ? "size-12" : "size-16")}>
        <span aria-hidden className="absolute inset-0 -rotate-6 rounded-2xl border border-zinc-200 dark:border-zinc-700" />
        {renderIcon(icon, size === "sm" ? 22 : 28)}
      </span>
      <h3 className="text-base font-semibold text-zinc-900 dark:text-white">{title}</h3>
      {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export interface ResultProps {
  status: "success" | "error" | "warning" | "info" | "404" | "403";
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}
const RESULT: Record<ResultProps["status"], { icon: IconName; cls: string; big?: string }> = {
  success: { icon: "checkCircle", cls: "bg-emerald-500/10 text-emerald-600" },
  error: { icon: "x", cls: "bg-red-500/10 text-red-600" },
  warning: { icon: "alert", cls: "bg-amber-500/15 text-amber-600" },
  info: { icon: "info", cls: "bg-sky-500/10 text-sky-600" },
  "404": { icon: "search", cls: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800", big: "404" },
  "403": { icon: "shield", cls: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800", big: "403" },
};

/** Full result screen after an action, or for not-found / no-access pages. */
export function Result({ status, title, description, action, className }: ResultProps) {
  const r = RESULT[status];
  return (
    <div className={cn("mx-auto flex max-w-md flex-col items-center py-12 text-center motion-safe:animate-[ui-fade-up_.4s_ease-out]", className)}>
      {r.big ? (
        <p className="font-display text-7xl font-black tracking-tighter text-zinc-200 dark:text-zinc-800">{r.big}</p>
      ) : (
        <span className={cn("flex size-16 items-center justify-center rounded-full", r.cls)}><Icon name={r.icon} size={30} strokeWidth={2.2} /></span>
      )}
      <h2 className="mt-5 text-xl font-semibold text-zinc-900 dark:text-white">{title}</h2>
      {description && <p className="mt-2 text-sm text-zinc-500">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

/* ─────────────────────────── Descriptions (key/value) ─────────────────────────── */

export interface DescriptionItem {
  label: ReactNode;
  value: ReactNode;
  /** Take the full row */
  span?: boolean;
}
export function Descriptions({ items, columns = 2, bordered = false, title, className }: { items: DescriptionItem[]; columns?: 1 | 2 | 3; bordered?: boolean; title?: ReactNode; className?: string }) {
  const grid = { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-2 lg:grid-cols-3" }[columns];
  return (
    <div className={className}>
      {title && <h3 className="mb-3 text-base font-semibold">{title}</h3>}
      <dl className={cn("grid grid-cols-1", grid, bordered ? "overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 [&>div]:border-b [&>div]:border-zinc-100 dark:[&>div]:border-zinc-800" : "gap-x-8 gap-y-4")}>
        {items.map((it, i) => (
          <div key={i} className={cn(it.span && "col-span-full", bordered && "px-4 py-3")}>
            <dt className="text-xs font-medium text-zinc-500">{it.label}</dt>
            <dd className="mt-1 text-sm text-zinc-900 dark:text-zinc-100">{it.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ─────────────────────────── Accordion ─────────────────────────── */

export interface AccordionItem {
  value: string;
  title: ReactNode;
  content: ReactNode;
  icon?: IconName;
}
export interface AccordionProps {
  items: AccordionItem[];
  /** Allow several panels open at once */
  multiple?: boolean;
  defaultOpen?: string[];
  variant?: "bordered" | "separated" | "ghost";
  className?: string;
}

export function Accordion({ items, multiple = false, defaultOpen = [], variant = "bordered", className }: AccordionProps) {
  const [open, setOpen] = useState<string[]>(defaultOpen);
  const toggle = (v: string) => setOpen((p) => (p.includes(v) ? p.filter((x) => x !== v) : multiple ? [...p, v] : [v]));
  return (
    <div className={cn(variant === "bordered" && "divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800", variant === "separated" && "space-y-2", variant === "ghost" && "divide-y divide-zinc-200 dark:divide-zinc-800", className)}>
      {items.map((it) => {
        const on = open.includes(it.value);
        return (
          <div key={it.value} className={cn(variant === "separated" && "rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900", variant === "bordered" && "bg-white dark:bg-zinc-900")}>
            <button type="button" aria-expanded={on} onClick={() => toggle(it.value)}
              className={cn("flex w-full items-center gap-3 py-3.5 text-start text-sm font-medium transition hover:text-primary", variant === "ghost" ? "px-0" : "px-4")}>
              {it.icon && <Icon name={it.icon} size={17} className="text-zinc-400" />}
              <span className="flex-1">{it.title}</span>
              <Icon name="chevronDown" size={16} className={cn("text-zinc-400 transition-transform duration-300", on && "rotate-180")} />
            </button>
            <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out", on ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
              <div className="overflow-hidden">
                <div className={cn("pb-4 text-sm text-zinc-600 dark:text-zinc-400", variant === "ghost" ? "px-0" : "px-4")}>{it.content}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
