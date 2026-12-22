import { useState } from "react";
import { cn } from "../utils/cn";
import { useTr } from "../utils/i18n";

export interface Cohort {
  /** e.g. "Jan 2026" */
  label: string;
  /** People who joined in this cohort. */
  size: number;
  /** People still active in each period after joining; period 0 first. Missing periods are in the future. */
  retained: number[];
}
export interface CohortChartProps {
  cohorts: Cohort[];
  /** Word for one period: "Month", "Week", "Day". */
  period?: string;
  /** Start with percentages or with people. People can switch. */
  defaultShow?: "percent" | "people";
  title?: string;
  className?: string;
}

const pct = (n: number, d: number) => (d ? (n / d) * 100 : 0);

/** Retention table: one row per sign-up cohort, one column per period after joining, shaded by how many
 *  stayed. The last row is the average over cohorts that have reached that period, weighted by size. */
export function CohortChart({ cohorts, period = "Month", defaultShow = "percent", title = "Retention by cohort", className }: CohortChartProps) {
  const tr = useTr();
  const [show, setShow] = useState(defaultShow);
  const periods = Math.max(0, ...cohorts.map((c) => c.retained.length));
  const avg = Array.from({ length: periods }, (_, i) => {
    const has = cohorts.filter((c) => c.retained[i] !== undefined);
    const size = has.reduce((t, c) => t + c.size, 0);
    return { p: pct(has.reduce((t, c) => t + c.retained[i], 0), size), n: Math.round(has.reduce((t, c) => t + c.retained[i], 0) / (has.length || 1)) };
  });
  const cell = (p: number, n: number, key: number, strong?: boolean) => (
    <td key={key} className="p-0.5">
      <span className={cn("block rounded px-2 py-1.5 text-center text-xs tabular-nums", p > 55 ? "text-white" : "text-[var(--ui-heading)]", strong && "font-semibold")}
        style={{ background: `color-mix(in oklab, var(--ui-primary) ${Math.round(Math.max(4, p))}%, var(--ui-surface))` }}
        title={`${n.toLocaleString()} people, ${p.toFixed(1)}%`}>
        {show === "percent" ? `${p < 10 ? p.toFixed(1) : Math.round(p)}%` : n.toLocaleString()}
      </span>
    </td>
  );
  const seg = (v: "percent" | "people", l: string) => (
    <button type="button" aria-pressed={show === v} onClick={() => setShow(v)}
      className={cn("rounded-[calc(var(--ui-radius)-2px)] px-2.5 py-1 text-xs font-medium", show === v ? "bg-[var(--ui-surface)] text-[var(--ui-heading)] shadow-sm" : "text-[var(--ui-text-secondary)]")}>{l}</button>
  );

  return (
    <div className={cn("rounded-[var(--ui-radius-card)] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4 font-sans", className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-base font-semibold text-[var(--ui-heading)]">{tr(title)}</h3>
        <div className="flex rounded-[var(--ui-radius)] bg-[var(--ui-surface-raised)] p-0.5">{seg("percent", "%")}{seg("people", tr("People"))}</div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">{title}: share of each cohort still active, by {period.toLowerCase()} after joining</caption>
          <thead>
            <tr className="text-xs text-[var(--ui-text-secondary)]">
              <th scope="col" className="px-2 py-1.5 text-start font-medium">{tr("Cohort")}</th>
              <th scope="col" className="px-2 py-1.5 text-end font-medium">{tr("People")}</th>
              {Array.from({ length: periods }, (_, i) => <th key={i} scope="col" className="px-1 py-1.5 text-center font-medium whitespace-nowrap">{tr(period)} {i}</th>)}
            </tr>
          </thead>
          <tbody>
            {cohorts.map((c) => (
              <tr key={c.label}>
                <th scope="row" className="px-2 py-1 text-start font-medium whitespace-nowrap text-[var(--ui-heading)]">{c.label}</th>
                <td className="px-2 py-1 text-end text-xs text-[var(--ui-text-secondary)] tabular-nums">{c.size.toLocaleString()}</td>
                {Array.from({ length: periods }, (_, i) => (c.retained[i] === undefined ? <td key={i} /> : cell(pct(c.retained[i], c.size), c.retained[i], i)))}
              </tr>
            ))}
            <tr className="border-t">
              <th scope="row" className="border-t border-[var(--ui-border)] px-2 pt-2 pb-1 text-start text-xs font-semibold text-[var(--ui-heading)]">{tr("Average")}</th>
              <td className="border-t border-[var(--ui-border)]" />
              {avg.map((a, i) => cell(a.p, a.n, i, true))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
