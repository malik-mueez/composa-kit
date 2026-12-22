import type { CSSProperties, ReactNode } from "react";
import { useTr } from "../utils/i18n";
import { cn } from "../utils/cn";

/* ─────────────────────────── Skeletons ─────────────────────────── */

export interface SkeletonProps {
  width?: number | string;
  height?: number | string;
  /** Corner radius in px, or "full" for circles/pills */
  radius?: number | "full";
  /** "shimmer" sweeps a light band across; "pulse" fades in and out */
  animation?: "shimmer" | "pulse" | "none";
  className?: string;
  style?: CSSProperties;
}

/** One placeholder block. Compose these to match the shape of the content that is loading. */
export function Skeleton({ width = "100%", height = 12, radius = 6, animation = "shimmer", className, style }: SkeletonProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative block shrink-0 overflow-hidden bg-zinc-200/80 dark:bg-zinc-800",
        animation === "pulse" && "motion-safe:animate-pulse",
        animation === "shimmer" &&
          "before:absolute before:inset-0 before:-translate-x-full before:bg-linear-to-r before:from-transparent before:via-white/70 before:to-transparent motion-safe:before:animate-[ui-shimmer_1.4s_ease-in-out_infinite] dark:before:via-white/10",
        className,
      )}
      style={{ width, height, borderRadius: radius === "full" ? 9999 : radius, ...style }}
    />
  );
}

/** Announces loading to screen readers; children are the visual placeholders. */
export function LoadingRegion({ label = "Loading", className, children }: { label?: string; className?: string; children: ReactNode }) {
  const tr = useTr(); label = tr(label);
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  );
}

const WIDTHS = ["62%", "48%", "70%", "55%", "66%", "44%", "58%", "51%"];

export function TextSkeleton({ lines = 3, className, animation }: { lines?: number; className?: string; animation?: SkeletonProps["animation"] }) {
  return (
    <LoadingRegion className={cn("space-y-2.5", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} animation={animation} width={i === lines - 1 ? "60%" : i % 2 ? "92%" : "100%"} />
      ))}
    </LoadingRegion>
  );
}

export function StatSkeleton({ count = 4, className, animation }: { count?: number; className?: string; animation?: SkeletonProps["animation"] }) {
  return (
    <LoadingRegion label="Loading stats" className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <Skeleton animation={animation} width="45%" height={10} />
            <Skeleton animation={animation} width={36} height={36} radius={10} />
          </div>
          <Skeleton animation={animation} className="mt-4" width="60%" height={26} />
          <Skeleton animation={animation} className="mt-3" width="38%" height={10} />
        </div>
      ))}
    </LoadingRegion>
  );
}

export function TableSkeleton({ rows = 6, columns = 4, avatar = true, className, animation }: { rows?: number; columns?: number; avatar?: boolean; className?: string; animation?: SkeletonProps["animation"] }) {
  return (
    <LoadingRegion label="Loading table" className={cn("overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900", className)}>
      <div className="flex gap-6 border-b border-zinc-200 bg-zinc-50 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
        <Skeleton animation={animation} width="22%" height={10} />
        {Array.from({ length: columns - 1 }).map((_, i) => <Skeleton key={i} animation={animation} width="12%" height={10} />)}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-6 border-b border-zinc-100 px-5 py-3.5 last:border-0 dark:border-zinc-800/70">
          <div className="flex min-w-0 flex-[2] items-center gap-3">
            {avatar && <Skeleton animation={animation} width={34} height={34} radius="full" />}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton animation={animation} width={WIDTHS[r % WIDTHS.length]} />
              <Skeleton animation={animation} width="36%" height={9} />
            </div>
          </div>
          {Array.from({ length: columns - 1 }).map((_, c) => (
            <div key={c} className="flex-1">
              <Skeleton animation={animation} width={c === columns - 2 ? 60 : WIDTHS[(r + c + 3) % WIDTHS.length]} height={c === columns - 2 ? 20 : 10} radius={c === columns - 2 ? "full" : 6} />
            </div>
          ))}
        </div>
      ))}
    </LoadingRegion>
  );
}

export function CardGridSkeleton({ count = 6, media = true, className, animation }: { count?: number; media?: boolean; className?: string; animation?: SkeletonProps["animation"] }) {
  return (
    <LoadingRegion label="Loading items" className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {media && <Skeleton animation={animation} height={120} radius={0} />}
          <div className="space-y-2.5 p-4">
            <Skeleton animation={animation} width="70%" height={14} />
            <Skeleton animation={animation} width="100%" height={9} />
            <Skeleton animation={animation} width="80%" height={9} />
          </div>
        </div>
      ))}
    </LoadingRegion>
  );
}

export function ListSkeleton({ rows = 4, avatar = true, className, animation }: { rows?: number; avatar?: boolean; className?: string; animation?: SkeletonProps["animation"] }) {
  return (
    <LoadingRegion label="Loading list" className={cn("divide-y divide-zinc-100 dark:divide-zinc-800", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 py-3">
          {avatar && <Skeleton animation={animation} width={40} height={40} radius="full" />}
          <div className="flex-1 space-y-2">
            <Skeleton animation={animation} width={WIDTHS[i % WIDTHS.length]} />
            <Skeleton animation={animation} width="30%" height={9} />
          </div>
          <Skeleton animation={animation} width={48} height={10} />
        </div>
      ))}
    </LoadingRegion>
  );
}

const BAR_HEIGHTS = [45, 70, 55, 85, 40, 65, 90, 60, 75, 50, 80, 58];
export function ChartSkeleton({ height = 220, type = "bar", className, animation }: { height?: number; type?: "bar" | "line" | "donut"; className?: string; animation?: SkeletonProps["animation"] }) {
  return (
    <LoadingRegion label="Loading chart" className={cn("w-full", className)}>
      {type === "donut" ? (
        <div className="flex items-center gap-6" style={{ height }}>
          <Skeleton animation={animation} width={height * 0.8} height={height * 0.8} radius="full" />
          <div className="flex-1 space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} animation={animation} width={WIDTHS[i]} />)}</div>
        </div>
      ) : type === "line" ? (
        <div className="relative" style={{ height }}>
          {[0, 1, 2, 3].map((i) => <div key={i} className="absolute inset-x-0 border-t border-dashed border-zinc-200 dark:border-zinc-800" style={{ top: `${i * 30 + 5}%` }} />)}
          <Skeleton animation={animation} className="absolute inset-x-0 bottom-0" height="55%" radius={8} style={{ clipPath: "polygon(0 70%,12% 50%,25% 62%,38% 30%,52% 45%,66% 18%,80% 35%,100% 10%,100% 100%,0 100%)" }} />
        </div>
      ) : (
        <div className="flex items-end gap-2" style={{ height }}>
          {BAR_HEIGHTS.map((h, i) => <Skeleton key={i} animation={animation} className="flex-1" height={`${h}%`} radius={4} />)}
        </div>
      )}
    </LoadingRegion>
  );
}

/* ─────────────────────────── Spinners ─────────────────────────── */

export type SpinnerVariant = "ring" | "dots" | "bars" | "pulse" | "orbit";
export interface SpinnerProps {
  variant?: SpinnerVariant;
  size?: "sm" | "md" | "lg";
  /** Visible label next to the spinner; always announced to screen readers */
  label?: string;
  showLabel?: boolean;
  className?: string;
}

const SPIN_PX = { sm: 16, md: 24, lg: 40 };

export function Spinner({ variant = "ring", size = "md", label = "Loading", showLabel = false, className }: SpinnerProps) {
  const tr = useTr(); label = tr(label);
  const px = SPIN_PX[size];
  let mark: ReactNode;
  if (variant === "dots")
    mark = (
      <span className="flex items-center" style={{ gap: px / 6 }}>
        {[0, 1, 2].map((i) => <span key={i} className="ui-anim rounded-full bg-primary" style={{ width: px / 3.2, height: px / 3.2, animation: `ui-dot 1.2s ${i * 0.16}s ease-in-out infinite` }} />)}
      </span>
    );
  else if (variant === "bars")
    mark = (
      <span className="flex items-center" style={{ height: px, gap: px / 10 }}>
        {[0, 1, 2, 3].map((i) => <span key={i} className="ui-anim h-full rounded-full bg-primary" style={{ width: px / 6, animation: `ui-bars 1s ${i * 0.12}s ease-in-out infinite` }} />)}
      </span>
    );
  else if (variant === "pulse")
    mark = (
      <span className="relative inline-flex" style={{ width: px, height: px }}>
        <span className="ui-anim absolute inset-0 rounded-full bg-primary/60" style={{ animation: "ui-ping 1.2s cubic-bezier(0,0,.2,1) infinite" }} />
        <span className="relative m-auto rounded-full bg-primary" style={{ width: px / 2, height: px / 2 }} />
      </span>
    );
  else if (variant === "orbit")
    mark = (
      <span className="relative inline-block motion-safe:animate-spin" style={{ width: px, height: px }}>
        <span className="absolute top-0 left-1/2 -translate-x-1/2 rounded-full bg-primary" style={{ width: px / 4, height: px / 4 }} />
        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full bg-primary/40" style={{ width: px / 4, height: px / 4 }} />
      </span>
    );
  else
    mark = (
      <svg className="text-primary motion-safe:animate-spin" width={px} height={px} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
        <path d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  return (
    <span role="status" className={cn("inline-flex items-center gap-2.5 text-sm text-zinc-500", className)}>
      {mark}
      {showLabel ? <span>{label}…</span> : <span className="sr-only">{label}</span>}
    </span>
  );
}

/* ─────────────────────────── Progress ─────────────────────────── */

export interface ProgressBarProps {
  /** 0–100. Omit for an indeterminate bar. */
  value?: number;
  label?: string;
  showValue?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  /** Color by meaning: default uses the theme primary */
  tone?: "primary" | "success" | "warning" | "danger";
  striped?: boolean;
  className?: string;
}

const BAR_H = { xs: "h-1", sm: "h-1.5", md: "h-2.5", lg: "h-4" };
const TONE = { primary: "bg-primary", success: "bg-emerald-500", warning: "bg-amber-500", danger: "bg-red-500" };

export function ProgressBar({ value, label, showValue = true, size = "sm", tone = "primary", striped = false, className }: ProgressBarProps) {
  const indeterminate = value === undefined;
  const v = Math.max(0, Math.min(100, value ?? 0));
  return (
    <div className={cn("w-full", className)}>
      {(label || (showValue && !indeterminate)) && (
        <div className="mb-1.5 flex justify-between text-xs">
          <span className="font-medium text-zinc-700 dark:text-zinc-300">{label}</span>
          {showValue && !indeterminate && <span className="text-zinc-500 tabular-nums">{Math.round(v)}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={indeterminate ? undefined : Math.round(v)}
        className={cn("relative w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800", BAR_H[size])}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-500 ease-out",
            TONE[tone],
            indeterminate && "ui-anim absolute w-2/5 animate-[ui-indeterminate_1.3s_ease-in-out_infinite]",
            striped && "bg-[linear-gradient(45deg,rgb(255_255_255/.25)_25%,transparent_25%,transparent_50%,rgb(255_255_255/.25)_50%,rgb(255_255_255/.25)_75%,transparent_75%)] bg-[length:1rem_1rem]",
          )}
          style={indeterminate ? undefined : { width: `${v}%` }}
        />
      </div>
    </div>
  );
}

/** Thin bar pinned to the top of the page or a card, like route-change loaders. */
export function TopLoader({ active = true, className }: { active?: boolean; className?: string }) {
  if (!active) return null;
  return (
    <div role="progressbar" aria-label="Loading" className={cn("pointer-events-none absolute inset-x-0 top-0 z-50 h-0.5 overflow-hidden", className)}>
      <div className="ui-anim h-full w-2/5 bg-primary shadow-[0_0_8px_var(--ui-primary)] animate-[ui-indeterminate_1.1s_ease-in-out_infinite]" />
    </div>
  );
}

/** Dims its content and shows a spinner on top while `loading` is true; content keeps its size. */
export function LoadingOverlay({ loading, label = "Loading", variant = "ring", blur = true, children, className }: { loading: boolean; label?: string; variant?: SpinnerVariant; blur?: boolean; children: ReactNode; className?: string }) {
  const tr = useTr(); label = tr(label);
  return (
    <div className={cn("relative", className)} aria-busy={loading}>
      <div className={cn("transition", loading && "pointer-events-none opacity-50", loading && blur && "blur-[1px]")}>{children}</div>
      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center motion-safe:animate-[ui-fade-in_.2s_ease-out]">
          <span className="rounded-xl border border-zinc-200 bg-white/90 px-4 py-3 shadow-lg dark:border-zinc-700 dark:bg-zinc-900/90">
            <Spinner variant={variant} label={label} showLabel />
          </span>
        </div>
      )}
    </div>
  );
}
