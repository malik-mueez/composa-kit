import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Tr, useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { sankeyLayout, squarify, type SankeyLink, type SankeyNode } from "./chartLayout";
import { chartKeyStep, downsample, linearFit, toCsv, type Datum } from "./chartData";
// The helpers moved to chartData.ts and chartLayout.ts (#50) stay importable from here, as before
export { chartKeyStep, downsample, linearFit, toCsv, sankeyLayout, squarify };
export type { Datum, SankeyLink, SankeyNode };
export type { TreemapRect } from "./chartLayout";

/* ─────────────────────────── Shared helpers ─────────────────────────── */

/** Default series colors: theme primary first, then hues that stay distinct in light and dark. */
export const CHART_COLORS = ["var(--ui-primary)", "#0ea5e9", "#f59e0b", "#10b981", "#ec4899", "#8b5cf6", "#64748b"];

export interface ChartSeries {
  /** Column of `data` that holds this series */
  key: string;
  /** Name in the legend and tooltip (default: the `key`) */
  label?: string;
  /** CSS color (default: the next one from `CHART_COLORS`) */
  color?: string;
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
export const formatCompact = (n: number) => compact.format(n);

/** Measures an element's width (uses the element's own window, so it works inside iframes). */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const RO = el.ownerDocument.defaultView?.ResizeObserver ?? ResizeObserver;
    const ro = new RO((entries) => setWidth(entries[0].contentRect.width));
    ro.observe(el);
    setWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

function niceTicks(min: number, max: number, count = 4) {
  if (max === min) max = min + 1;
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  const out: number[] = [];
  for (let v = Math.floor(min / step) * step; v <= Math.ceil(max / step) * step + step / 2; v += step) out.push(+v.toFixed(10));
  return out;
}

function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    const t = 1 / 6;
    d += `C${p1[0] + (p2[0] - p0[0]) * t},${p1[1] + (p2[1] - p0[1]) * t} ${p2[0] - (p3[0] - p1[0]) * t},${p2[1] - (p3[1] - p1[1]) * t} ${p2[0]},${p2[1]}`;
  }
  return d;
}

const colorOf = (s: ChartSeries, i: number) => s.color ?? CHART_COLORS[i % CHART_COLORS.length];

function Legend({ series, hidden, onToggle, className }: { series: ChartSeries[]; hidden: Set<string>; onToggle?: (k: string) => void; className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-x-4 gap-y-1.5 text-xs", className)}>
      {series.map((s, i) => {
        const off = hidden.has(s.key);
        return (
          <button key={s.key} type="button" onClick={() => onToggle?.(s.key)} aria-pressed={!off}
            className={cn("inline-flex items-center gap-1.5 text-zinc-600 transition dark:text-zinc-400", off && "opacity-40", onToggle ? "cursor-pointer hover:text-zinc-900 dark:hover:text-white" : "cursor-default")}>
            <span className="size-2.5 rounded-[3px]" style={{ background: colorOf(s, i) }} />
            {s.label ?? s.key}
          </button>
        );
      })}
    </div>
  );
}

function Tooltip({ x, width, title, rows }: { x: number; width: number; title: ReactNode; rows: { label: string; value: string; color: string }[] }) {
  const left = Math.min(Math.max(x, 70), width - 70);
  return (
    <div className="pointer-events-none absolute top-1 z-10 min-w-32 -translate-x-1/2 rounded-lg border border-zinc-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/95" style={{ left }}>
      <p className="mb-1 font-semibold text-zinc-900 dark:text-white">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center justify-between gap-4 text-zinc-600 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: r.color }} />{r.label}</span>
          <span className="font-medium text-zinc-900 tabular-nums dark:text-white">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

function useHidden() {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const toggle = (k: string) => setHidden((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });
  return [hidden, toggle] as const;
}

/* ─────────────────── Accessibility, states, export, big data, locale ─────────────────── */

export type ChartStatus = "ready" | "loading" | "empty" | "error";
/** A horizontal target / threshold line, e.g. `{ value: 50000, label: "Goal" }` */
export interface RefLine { value: number; label?: string; color?: string }
/** A note pinned to one point, e.g. `{ index: 6, label: "Launch" }` */
export interface Annotation { index: number; label: string }

const num = (d: Datum, k: string) => Number(d[k]) || 0;

/** One plain sentence per series, read by screen readers before the data:
 *  "Revenue: 4k at Jan to 9k at Dec, up 125%, peak 9.4k." */
export function describeChart(data: Datum[], xKey: string, series: ChartSeries[], fmt: (v: number) => string = formatCompact) {
  if (!data.length) return "No data.";
  const first = String(data[0][xKey]), last = String(data[data.length - 1][xKey]);
  return series.map((s) => {
    const a = num(data[0], s.key), b = num(data[data.length - 1], s.key);
    const pct = a ? Math.round(((b - a) / Math.abs(a)) * 100) : 0;
    const trend = pct === 0 ? "flat" : pct > 0 ? `up ${pct}%` : `down ${-pct}%`;
    return `${s.label ?? s.key}: ${fmt(a)} at ${first} to ${fmt(b)} at ${last}, ${trend}, peak ${fmt(Math.max(...data.map((d) => num(d, s.key))))}.`;
  }).join(" ");
}

/** Visually hidden table with every value, so screen readers (and copy-paste) get the real numbers. */
export function ChartDataTable({ data, xKey, series, format = formatCompact, caption }: { data: Datum[]; xKey: string; series: ChartSeries[]; format?: (v: number) => string; caption?: string }) {
  return (
    <div className="sr-only"><table>
      {caption && <caption>{caption}</caption>}
      <thead><tr><th scope="col">{xKey}</th>{series.map((s) => <th key={s.key} scope="col">{s.label ?? s.key}</th>)}</tr></thead>
      <tbody>{data.map((d, i) => <tr key={i}><th scope="row">{String(d[xKey])}</th>{series.map((s) => <td key={s.key}>{format(num(d, s.key))}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

/** Loading skeleton, empty and error states with the chart's own height, so layouts don't jump. */
export function ChartPlaceholder({ status, height = 260, onRetry, emptyText = "No data for this period", errorText = "Couldn't load this chart", className }: { status: Exclude<ChartStatus, "ready">; height?: number; onRetry?: () => void; emptyText?: string; errorText?: string; className?: string }) {
  const tr = useTr(); emptyText = tr(emptyText);
  if (status === "loading") return (
    <div role="status" aria-label="Loading chart" className={cn("relative w-full overflow-hidden rounded-lg", className)} style={{ height }}>
      <div className="absolute inset-0 animate-pulse bg-gradient-to-t from-zinc-100 to-transparent dark:from-zinc-800/50" />
      <svg aria-hidden viewBox="0 0 100 40" preserveAspectRatio="none" className="absolute inset-0 size-full"><path d="M0 34 C15 30 25 14 40 20 S65 32 80 16 S95 10 100 10" fill="none" vectorEffect="non-scaling-stroke" strokeWidth={2} className="animate-pulse stroke-zinc-200 dark:stroke-zinc-700" /></svg>
    </div>
  );
  return (
    <div role={status === "error" ? "alert" : "status"} className={cn("flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-200 text-sm text-zinc-500 dark:border-zinc-800", className)} style={{ height }}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-6 fill-none stroke-current" strokeWidth={1.6}><path d={status === "error" ? "M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0" : "M3 3v18h18M7 15l4-4 3 3 5-6"} /></svg>
      <p>{status === "error" ? errorText : emptyText}</p>
      {status === "error" && onRetry && <button type="button" onClick={onRetry} className="rounded-md border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800">Retry</button>}
    </div>
  );
}

/** Numbers the South Asian way: `formatNumber(1250000, { lakh: true })` → "12,50,000";
 *  `{ lakh: true, compact: true }` → "12.5 Lakh"; `digits: "arabext"` → Persian digits ۱۲,۵۰,۰۰۰. */
export function formatNumber(n: number, { lakh = false, compact = false, digits = "latn" }: { lakh?: boolean; compact?: boolean; digits?: "latn" | "arab" | "arabext" } = {}) {
  const f = (v: number, loc: string, o?: Intl.NumberFormatOptions) => new Intl.NumberFormat(`${loc}-u-nu-${digits}`, o).format(v);
  if (!compact) return f(n, lakh ? "en-IN" : "en");
  if (!lakh) return f(n, "en", { notation: "compact", maximumFractionDigits: 1 });
  const a = Math.abs(n);
  const [v, unit] = a >= 1e7 ? [n / 1e7, " Cr"] : a >= 1e5 ? [n / 1e5, " Lakh"] : a >= 1e3 ? [n / 1e3, "K"] : [n, ""];
  return f(v, "en", { maximumFractionDigits: 1 }) + unit;
}

function saveAs(name: string, href: string) { const a = document.createElement("a"); a.href = href; a.download = name; a.click(); }
export function downloadCsv(data: Datum[], name = "chart.csv") {
  const u = URL.createObjectURL(new Blob([toCsv(data)], { type: "text/csv" }));
  saveAs(name, u); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
/** Saves a chart's SVG as a PNG, with theme colors baked in. */
export async function downloadPng(svg: SVGSVGElement, name = "chart.png", scale = 2) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const from = svg.querySelectorAll("*"), to = clone.querySelectorAll("*");
  from.forEach((el, i) => { const cs = getComputedStyle(el), t = to[i] as SVGElement; t.setAttribute("fill", cs.fill); t.setAttribute("stroke", cs.stroke); t.style.font = cs.font; t.style.animation = "none"; });
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const w = svg.clientWidth, h = svg.clientHeight;
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(clone));
  await img.decode();
  const c = document.createElement("canvas"); c.width = w * scale; c.height = h * scale;
  const ctx = c.getContext("2d")!; ctx.scale(scale, scale); ctx.drawImage(img, 0, 0, w, h);
  saveAs(name, c.toDataURL("image/png"));
}

function ExportButtons({ data, svg }: { data: Datum[]; svg: () => SVGSVGElement | null }) {
  const b = "rounded-md border border-zinc-200 px-2 py-0.5 text-[11px] font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800";
  return (
    <div className="ms-auto flex gap-1">
      <button type="button" className={b} onClick={() => downloadCsv(data)}>CSV</button>
      <button type="button" className={b} onClick={() => { const s = svg(); if (s) void downloadPng(s); }}>PNG</button>
    </div>
  );
}

/** Reads the element's text direction once it mounts, so axes can mirror in RTL. */
function useRtl(ref: { current: HTMLElement | null }) {
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => { const el = ref.current; if (el) setRtl(getComputedStyle(el).direction === "rtl"); }, [ref]);
  return rtl;
}

function navKeys(n: number, rtl: boolean, hover: number | null, set: (i: number | null) => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    const next = chartKeyStep(e.key, n, rtl, hover);
    if (next === undefined) return;
    e.preventDefault(); set(next);
  };
}

/** Shared frame: focusable group with a summary, a live readout of the active point, the hidden table and states. */
function ChartFrame({ title, summary, live, status, height, onRetry, table, onKeyDown, onBlur, top, children, className }: {
  title?: string; summary: string; live: string; status: ChartStatus; height: number; onRetry?: () => void; table: ReactNode;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void; onBlur: () => void; top?: ReactNode; children: ReactNode; className?: string;
}) {
  const id = useId();
  if (status !== "ready") return <div className={cn("w-full", className)}><ChartPlaceholder status={status} height={height} onRetry={onRetry} /></div>;
  return (
    <div role="group" tabIndex={0} aria-label={title ?? "Chart"} aria-describedby={id} onKeyDown={onKeyDown} onBlur={onBlur}
      className={cn("w-full rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--ui-primary)] focus-visible:ring-offset-4 dark:focus-visible:ring-offset-zinc-950", className)}>
      <p id={id} className="sr-only">{summary} Use arrow keys to read each point.</p>
      <p className="sr-only" aria-live="polite">{live}</p>
      {top}
      {children}
      {table}
    </div>
  );
}

/* ─────────────────────────── Line / Area ─────────────────────────── */

export interface LineChartProps {
  /** Rows, one per point on the x axis */
  data: Datum[];
  /** Column with the x axis labels */
  xKey: string;
  /** Lines to draw, one column of `data` each */
  series: ChartSeries[];
  /** Height of the plot in px (default 260) */
  height?: number;
  /** Fill under each line with a fading gradient */
  area?: boolean;
  /** Smooth the lines (default true); false draws straight segments */
  curved?: boolean;
  /** Horizontal grid lines (default true) */
  grid?: boolean;
  /** Mark every point, not only the active one (default false) */
  dots?: boolean;
  /** Legend above the chart; clicking a series hides it (default true) */
  legend?: boolean;
  /** Draw the lines on first render (default true) */
  animate?: boolean;
  /** Turns a value into text for the axis, tooltip and data table (default: compact, e.g. "4.2K") */
  yFormat?: (v: number) => string;
  /** Accessible name; the summary sentence and hidden data table are generated for you */
  title?: string;
  /** Target or threshold lines */
  refLines?: RefLine[];
  /** Notes pinned to points (index into data) */
  annotations?: Annotation[];
  /** Draw at most this many points (LTTB downsampling keeps the shape). Default 600. */
  maxPoints?: number;
  /** loading / empty / error placeholders at the same height */
  status?: ChartStatus;
  /** Adds a Retry button to the "error" state and is called when it is clicked */
  onRetry?: () => void;
  /** Show CSV and PNG download buttons */
  exportable?: boolean;
  /** Extra classes for the root element */
  className?: string;
}

const PAD = { top: 12, right: 12, bottom: 26, left: 44 };

export function LineChart({ data: raw, xKey, series, height = 260, area = false, curved = true, grid = true, dots = false, legend = true, animate = true, yFormat = formatCompact, title, refLines = [], annotations = [], maxPoints = 600, status, onRetry, exportable = false, className }: LineChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const rtl = useRtl(ref);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [hidden, toggle] = useHidden();
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const data = useMemo(() => (series[0] ? downsample(raw, series[0].key, maxPoints) : raw), [raw, series, maxPoints]);
  const visible = series.filter((s) => !hidden.has(s.key));
  const fx = (px: number) => (rtl ? width - px : px);

  const { ticks, y, x, plotW, plotH } = useMemo(() => {
    const vals = [...visible.flatMap((s) => data.map((d) => num(d, s.key))), ...refLines.map((r) => r.value)];
    const ticks = niceTicks(Math.min(0, ...vals), Math.max(1, ...vals));
    const plotW = Math.max(0, width - PAD.left - PAD.right), plotH = height - PAD.top - PAD.bottom;
    const lo = ticks[0], hi = ticks[ticks.length - 1];
    return {
      ticks, plotW, plotH,
      y: (v: number) => PAD.top + plotH - ((v - lo) / (hi - lo)) * plotH,
      x: (i: number) => fx(PAD.left + (data.length < 2 ? plotW / 2 : (i / (data.length - 1)) * plotW)),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, visible, width, height, refLines, rtl]);

  const every = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(plotW / 60))));
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = rtl ? r.right - e.clientX : e.clientX - r.left;
    setHover(Math.max(0, Math.min(data.length - 1, Math.round(((px - PAD.left) / plotW) * (data.length - 1)))));
  };
  const rowsAt = (i: number) => visible.map((s) => ({ label: s.label ?? s.key, value: yFormat(num(data[i], s.key)), color: colorOf(s, series.indexOf(s)) }));
  const live = hover === null || !data[hover] ? "" : `${data[hover][xKey]}: ${rowsAt(hover).map((r) => `${r.label} ${r.value}`).join(", ")}`;
  const axisX = fx(PAD.left - 8), anchorY = rtl ? "start" : "end";

  return (
    <ChartFrame title={title} summary={describeChart(raw, xKey, series, yFormat)} live={live} status={status ?? (raw.length ? "ready" : "empty")} height={height} onRetry={onRetry}
      table={<ChartDataTable data={raw.length > 200 ? data : raw} xKey={xKey} series={series} format={yFormat} caption={title} />}
      onKeyDown={navKeys(data.length, rtl, hover, setHover)} onBlur={() => setHover(null)} className={className}
      top={(legend || exportable) && <div className="mb-3 flex items-center gap-3">{legend && <Legend series={series} hidden={hidden} onToggle={toggle} />}{exportable && <ExportButtons data={raw} svg={() => svgRef.current} />}</div>}>
      <div ref={ref} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg ref={svgRef} width={width} height={height} className="block overflow-visible" onPointerMove={move} onPointerLeave={() => setHover(null)} aria-hidden>
            <defs>
              {series.map((s, i) => (
                <linearGradient key={s.key} id={`${gid}-${i}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor={colorOf(s, i)} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={colorOf(s, i)} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                {grid && <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="stroke-zinc-200 dark:stroke-zinc-800" strokeDasharray={t === 0 ? undefined : "3 4"} />}
                <text x={axisX} y={y(t)} dy="0.32em" textAnchor={anchorY} className="fill-zinc-400 text-[11px] tabular-nums">{yFormat(t)}</text>
              </g>
            ))}
            {data.map((d, i) => i % every === 0 && (
              <text key={i} x={x(i)} y={height - 6} textAnchor="middle" className="fill-zinc-400 text-[11px]">{String(d[xKey])}</text>
            ))}
            {series.map((s, si) => {
              if (hidden.has(s.key) || !data.length) return null;
              const pts = data.map((d, i) => [x(i), y(num(d, s.key))] as [number, number]);
              const line = curved ? smoothPath(pts) : "M" + pts.map((p) => p.join(",")).join("L");
              const base = y(Math.max(ticks[0], 0));
              return (
                <g key={s.key}>
                  {area && <path d={`${line}L${pts[pts.length - 1][0]},${base}L${pts[0][0]},${base}Z`} fill={`url(#${gid}-${si})`} className={cn(animate && "ui-anim")} style={animate ? { animation: "ui-fade-in 1s ease-out" } : undefined} />}
                  <path d={line} fill="none" stroke={colorOf(s, si)} strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" pathLength={1}
                    className={cn(animate && "ui-anim")} style={animate ? { strokeDasharray: 1, animation: `ui-draw 1.1s ${si * 0.12}s ease-out both` } : undefined} />
                  {(dots || hover !== null) && pts.map((p, i) => (dots || i === hover) && (
                    <circle key={i} cx={p[0]} cy={p[1]} r={i === hover ? 4.5 : 3} fill={colorOf(s, si)} className="stroke-white dark:stroke-zinc-950" strokeWidth={2} />
                  ))}
                </g>
              );
            })}
            {refLines.map((r) => (
              <g key={r.value + (r.label ?? "")}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(r.value)} y2={y(r.value)} stroke={r.color ?? "#ef4444"} strokeDasharray="6 4" strokeWidth={1.5} />
                {r.label && <text x={fx(width - PAD.right)} y={y(r.value) - 6} textAnchor={rtl ? "start" : "end"} fill={r.color ?? "#ef4444"} className="text-[11px] font-semibold">{r.label}</text>}
              </g>
            ))}
            {annotations.map((a) => {
              const s = visible[0];
              const i = Math.round((a.index / Math.max(1, raw.length - 1)) * (data.length - 1));
              if (!s || !data[i]) return null;
              const cx = x(i), cy = y(num(data[i], s.key));
              return (
                <g key={a.index + a.label}>
                  <circle cx={cx} cy={cy} r={5} fill="none" stroke={colorOf(s, series.indexOf(s))} strokeWidth={2} />
                  <line x1={cx} x2={cx} y1={cy - 7} y2={Math.max(PAD.top + 14, cy - 26)} className="stroke-zinc-400" />
                  <text x={cx} y={Math.max(PAD.top + 10, cy - 30)} textAnchor="middle" paintOrder="stroke" strokeWidth={4} className="fill-zinc-700 stroke-white text-[11px] font-semibold dark:fill-zinc-200 dark:stroke-zinc-950">{a.label}</text>
                </g>
              );
            })}
            {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} className="stroke-zinc-300 dark:stroke-zinc-700" strokeDasharray="3 3" />}
          </svg>
        )}
        {hover !== null && width > 0 && data[hover] && <Tooltip x={x(hover)} width={width} title={String(data[hover][xKey])} rows={rowsAt(hover)} />}
      </div>
    </ChartFrame>
  );
}

/** Line chart with filled areas. */
export function AreaChart(props: Omit<LineChartProps, "area">) {
  return <LineChart {...props} area />;
}

/* ─────────────────────────── Bar ─────────────────────────── */

export interface BarChartProps {
  /** Rows, one per category */
  data: Datum[];
  /** Column with the category labels */
  xKey: string;
  /** Bars to draw per category, one column of `data` each */
  series: ChartSeries[];
  /** Height of the plot in px (default 260); a `horizontal` chart grows to fit its rows */
  height?: number;
  /** Stack the series in one bar instead of placing them side by side (default false) */
  stacked?: boolean;
  /** Bars grow left-to-right with category labels on the left */
  horizontal?: boolean;
  /** Grid lines along the value axis (default true) */
  grid?: boolean;
  /** Legend above the chart, shown with two or more series; clicking a series hides it (default true) */
  legend?: boolean;
  /** Grow the bars on first render (default true) */
  animate?: boolean;
  /** Corner radius of the bars in px (default 4); not used when `stacked` */
  radius?: number;
  /** Turns a value into text for the axis, tooltip and data table (default: compact, e.g. "4.2K") */
  yFormat?: (v: number) => string;
  /** Accessible name; it is not drawn on the chart */
  title?: string;
  /** Target lines (vertical bars only) */
  refLines?: RefLine[];
  /** "loading", "empty" or "error" show a placeholder at the same height (default: "ready", or "empty" without data) */
  status?: ChartStatus;
  /** Adds a Retry button to the "error" state and is called when it is clicked */
  onRetry?: () => void;
  /** Show CSV and PNG download buttons (default false) */
  exportable?: boolean;
  /** Extra classes for the root element */
  className?: string;
}

export function BarChart({ data, xKey, series, height = 260, stacked = false, horizontal = false, grid = true, legend = true, animate = true, radius = 4, yFormat = formatCompact, title, refLines = [], status, onRetry, exportable = false, className }: BarChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const rtl = useRtl(ref);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [hidden, toggle] = useHidden();
  const visible = series.filter((s) => !hidden.has(s.key));
  const h = horizontal ? Math.max(height, data.length * 34 + 30) : height;
  const pad = horizontal ? { top: 4, right: 16, bottom: 22, left: 84 } : PAD;
  const fx = (px: number) => (rtl ? width - px : px);

  const totals = data.map((d) => (stacked ? visible.reduce((a, s) => a + num(d, s.key), 0) : Math.max(0, ...visible.map((s) => num(d, s.key)))));
  const ticks = niceTicks(0, Math.max(1, ...totals, ...(horizontal ? [] : refLines.map((r) => r.value))));
  const hi = ticks[ticks.length - 1];
  const valueLen = horizontal ? width - pad.left - pad.right : h - pad.top - pad.bottom;
  const catLen = horizontal ? h - pad.top - pad.bottom : width - pad.left - pad.right;
  const band = catLen / Math.max(1, data.length);
  const scale = (v: number) => (v / hi) * valueLen;
  const groupW = Math.min(band * (stacked ? 0.55 : 0.72), stacked ? 48 : 22 * Math.max(1, visible.length));
  const barW = stacked ? groupW : groupW / Math.max(1, visible.length);
  const every = horizontal ? 1 : Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(catLen / 48))));
  /** x of a box that starts at px and is w wide, mirrored in RTL */
  const bx = (px: number, w: number) => (rtl ? width - px - w : px);
  const rowsAt = (i: number) => visible.map((s) => ({ label: s.label ?? s.key, value: yFormat(num(data[i], s.key)), color: colorOf(s, series.indexOf(s)) }));
  const live = hover === null || !data[hover] ? "" : `${data[hover][xKey]}: ${rowsAt(hover).map((r) => `${r.label} ${r.value}`).join(", ")}`;

  return (
    <ChartFrame title={title} summary={describeChart(data, xKey, series, yFormat)} live={live} status={status ?? (data.length ? "ready" : "empty")} height={h} onRetry={onRetry}
      table={<ChartDataTable data={data} xKey={xKey} series={series} format={yFormat} caption={title} />}
      onKeyDown={navKeys(data.length, rtl && !horizontal, hover, setHover)} onBlur={() => setHover(null)} className={className}
      top={((legend && series.length > 1) || exportable) && <div className="mb-3 flex items-center gap-3">{legend && series.length > 1 && <Legend series={series} hidden={hidden} onToggle={toggle} />}{exportable && <ExportButtons data={data} svg={() => svgRef.current} />}</div>}>
      <div ref={ref} className="relative w-full" style={{ height: h }} onPointerLeave={() => setHover(null)}>
        {width > 0 && (
          <svg ref={svgRef} width={width} height={h} className="block overflow-visible" aria-hidden>
            {ticks.map((t) => {
              const p = horizontal ? fx(pad.left + scale(t)) : pad.top + valueLen - scale(t);
              return horizontal ? (
                <g key={t}>
                  {grid && <line x1={p} x2={p} y1={pad.top} y2={h - pad.bottom} className="stroke-zinc-200 dark:stroke-zinc-800" strokeDasharray={t ? "3 4" : undefined} />}
                  <text x={p} y={h - 6} textAnchor="middle" className="fill-zinc-400 text-[11px] tabular-nums">{yFormat(t)}</text>
                </g>
              ) : (
                <g key={t}>
                  {grid && <line x1={pad.left} x2={width - pad.right} y1={p} y2={p} className="stroke-zinc-200 dark:stroke-zinc-800" strokeDasharray={t ? "3 4" : undefined} />}
                  <text x={fx(pad.left - 8)} y={p} dy="0.32em" textAnchor={rtl ? "start" : "end"} className="fill-zinc-400 text-[11px] tabular-nums">{yFormat(t)}</text>
                </g>
              );
            })}
            {data.map((d, i) => {
              const c0 = (horizontal ? pad.top : pad.left) + i * band;
              let acc = 0;
              return (
                <g key={i} onPointerEnter={() => setHover(i)}>
                  <rect x={horizontal ? bx(pad.left, valueLen) : bx(c0, band)} y={horizontal ? c0 : pad.top} width={horizontal ? valueLen : band} height={horizontal ? band : valueLen}
                    className={cn("fill-zinc-500 transition-opacity", hover === i ? "opacity-[0.06]" : "opacity-0")} />
                  {(horizontal || i % every === 0) && (
                    horizontal
                      ? <text x={fx(pad.left - 10)} y={c0 + band / 2} dy="0.32em" textAnchor={rtl ? "start" : "end"} className="fill-zinc-500 text-[11px]">{String(d[xKey])}</text>
                      : <text x={fx(c0 + band / 2)} y={h - 6} textAnchor="middle" className="fill-zinc-400 text-[11px]">{String(d[xKey])}</text>
                  )}
                  {visible.map((s, vi) => {
                    const v = num(d, s.key);
                    const len = scale(v);
                    const off = stacked ? scale(acc) : 0;
                    acc += v;
                    const cat = c0 + (band - groupW) / 2 + (stacked ? 0 : vi * barW);
                    const thick = stacked ? barW : Math.max(2, barW - 3);
                    const rx = stacked ? 2 : Math.min(radius, thick / 2);
                    const rect = horizontal
                      ? { x: bx(pad.left + off, len), y: cat, width: len, height: thick }
                      : { x: bx(cat, thick), y: pad.top + valueLen - off - len, width: thick, height: len };
                    return (
                      <rect key={s.key} {...rect} rx={rx} fill={colorOf(s, series.indexOf(s))}
                        className={cn(animate && "ui-anim")}
                        style={animate ? { transformBox: "fill-box", transformOrigin: horizontal ? (rtl ? "right" : "left") : "bottom", animation: `${horizontal ? "ui-grow-x" : "ui-grow-y"} .7s ${i * 0.03}s cubic-bezier(.2,.8,.2,1) both` } : undefined} />
                    );
                  })}
                </g>
              );
            })}
            {!horizontal && refLines.map((r) => {
              const p = pad.top + valueLen - scale(r.value);
              return (
                <g key={r.value + (r.label ?? "")}>
                  <line x1={pad.left} x2={width - pad.right} y1={p} y2={p} stroke={r.color ?? "#ef4444"} strokeDasharray="6 4" strokeWidth={1.5} />
                  {r.label && <text x={fx(width - pad.right)} y={p - 6} textAnchor={rtl ? "start" : "end"} fill={r.color ?? "#ef4444"} className="text-[11px] font-semibold">{r.label}</text>}
                </g>
              );
            })}
          </svg>
        )}
        {hover !== null && width > 0 && data[hover] && (
          <Tooltip x={horizontal ? width / 2 : fx(pad.left + hover * band + band / 2)} width={width} title={String(data[hover][xKey])} rows={rowsAt(hover)} />
        )}
      </div>
    </ChartFrame>
  );
}

/* ─────────────────────────── Combo (bars + line, optional second axis) ─────────────────────────── */

export interface ComboChartProps {
  /** Rows, one per category */
  data: Datum[];
  /** Column with the x axis labels */
  xKey: string;
  /** Drawn as bars on the left axis */
  bars: ChartSeries[];
  /** Drawn as lines; on a second (right) axis when `dualAxis` */
  lines: ChartSeries[];
  /** Give the lines their own axis on the right (default false) */
  dualAxis?: boolean;
  /** Height of the plot in px (default 280) */
  height?: number;
  /** Legend above the chart; clicking a series hides it (default true) */
  legend?: boolean;
  /** Animate the bars and lines on first render (default true) */
  animate?: boolean;
  /** Turns a value of the left axis into text (default: compact, e.g. "4.2K") */
  yFormat?: (v: number) => string;
  /** Turns a value of the `lines` into text for the right axis and tooltip (default: `yFormat`) */
  y2Format?: (v: number) => string;
  /** Accessible name; it is not drawn on the chart */
  title?: string;
  /** Target or threshold lines, measured on the left axis */
  refLines?: RefLine[];
  /** "loading", "empty" or "error" show a placeholder at the same height (default: "ready", or "empty" without data) */
  status?: ChartStatus;
  /** Adds a Retry button to the "error" state and is called when it is clicked */
  onRetry?: () => void;
  /** Show CSV and PNG download buttons (default false) */
  exportable?: boolean;
  /** Extra classes for the root element */
  className?: string;
}

export function ComboChart({ data, xKey, bars, lines, dualAxis = false, height = 280, legend = true, animate = true, yFormat = formatCompact, y2Format = yFormat, title, refLines = [], status, onRetry, exportable = false, className }: ComboChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const rtl = useRtl(ref);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [hidden, toggle] = useHidden();
  const all = [...bars, ...lines];
  const vb = bars.filter((s) => !hidden.has(s.key)), vl = lines.filter((s) => !hidden.has(s.key));
  const pad = { ...PAD, right: dualAxis ? 44 : PAD.right };
  const fx = (px: number) => (rtl ? width - px : px);
  const plotW = Math.max(0, width - pad.left - pad.right), plotH = height - pad.top - pad.bottom;
  const scaleOf = (vals: number[]) => { const t = niceTicks(0, Math.max(1, ...vals)); const hi = t[t.length - 1]; return { t, y: (v: number) => pad.top + plotH - (v / hi) * plotH }; };
  const left = scaleOf([...vb.flatMap((s) => data.map((d) => num(d, s.key))), ...(dualAxis ? [] : vl.flatMap((s) => data.map((d) => num(d, s.key)))), ...refLines.map((r) => r.value)]);
  const right = dualAxis ? scaleOf(vl.flatMap((s) => data.map((d) => num(d, s.key)))) : left;
  const band = plotW / Math.max(1, data.length);
  const groupW = Math.min(band * 0.6, 20 * Math.max(1, vb.length)), barW = groupW / Math.max(1, vb.length);
  const cx = (i: number) => fx(pad.left + i * band + band / 2);
  const every = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(plotW / 52))));
  const colorAll = (s: ChartSeries) => colorOf(s, all.indexOf(s));
  const rowsAt = (i: number) => [...vb.map((s) => ({ s, f: yFormat })), ...vl.map((s) => ({ s, f: y2Format }))].map(({ s, f }) => ({ label: s.label ?? s.key, value: f(num(data[i], s.key)), color: colorAll(s) }));
  const live = hover === null || !data[hover] ? "" : `${data[hover][xKey]}: ${rowsAt(hover).map((r) => `${r.label} ${r.value}`).join(", ")}`;
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = rtl ? r.right - e.clientX : e.clientX - r.left;
    setHover(Math.max(0, Math.min(data.length - 1, Math.floor((px - pad.left) / band))));
  };

  return (
    <ChartFrame title={title} summary={describeChart(data, xKey, all, yFormat)} live={live} status={status ?? (data.length ? "ready" : "empty")} height={height} onRetry={onRetry}
      table={<ChartDataTable data={data} xKey={xKey} series={all} format={yFormat} caption={title} />}
      onKeyDown={navKeys(data.length, rtl, hover, setHover)} onBlur={() => setHover(null)} className={className}
      top={(legend || exportable) && <div className="mb-3 flex items-center gap-3">{legend && <Legend series={all} hidden={hidden} onToggle={toggle} />}{exportable && <ExportButtons data={data} svg={() => svgRef.current} />}</div>}>
      <div ref={ref} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg ref={svgRef} width={width} height={height} className="block overflow-visible" onPointerMove={move} onPointerLeave={() => setHover(null)} aria-hidden>
            {left.t.map((t) => (
              <g key={"l" + t}>
                <line x1={pad.left} x2={width - pad.right} y1={left.y(t)} y2={left.y(t)} className="stroke-zinc-200 dark:stroke-zinc-800" strokeDasharray={t ? "3 4" : undefined} />
                <text x={fx(pad.left - 8)} y={left.y(t)} dy="0.32em" textAnchor={rtl ? "start" : "end"} className="fill-zinc-400 text-[11px] tabular-nums">{yFormat(t)}</text>
              </g>
            ))}
            {dualAxis && right.t.map((t) => (
              <text key={"r" + t} x={fx(width - pad.right + 8)} y={right.y(t)} dy="0.32em" textAnchor={rtl ? "end" : "start"} className="fill-zinc-400 text-[11px] tabular-nums">{y2Format(t)}</text>
            ))}
            {data.map((d, i) => (
              <g key={i}>
                {hover === i && <rect x={fx(pad.left + i * band) - (rtl ? band : 0)} y={pad.top} width={band} height={plotH} className="fill-zinc-500 opacity-[0.06]" />}
                {i % every === 0 && <text x={cx(i)} y={height - 6} textAnchor="middle" className="fill-zinc-400 text-[11px]">{String(d[xKey])}</text>}
                {vb.map((s, vi) => {
                  const top = left.y(num(d, s.key)), w = Math.max(2, barW - 3);
                  const x0 = pad.left + i * band + (band - groupW) / 2 + vi * barW;
                  return <rect key={s.key} x={rtl ? width - x0 - w : x0} y={top} width={w} height={pad.top + plotH - top} rx={Math.min(4, w / 2)} fill={colorAll(s)} className={cn(animate && "ui-anim")}
                    style={animate ? { transformBox: "fill-box", transformOrigin: "bottom", animation: `ui-grow-y .7s ${i * 0.03}s cubic-bezier(.2,.8,.2,1) both` } : undefined} />;
                })}
              </g>
            ))}
            {vl.map((s, li) => {
              const pts = data.map((d, i) => [cx(i), right.y(num(d, s.key))] as [number, number]);
              return (
                <g key={s.key}>
                  <path d={smoothPath(pts)} fill="none" stroke={colorAll(s)} strokeWidth={2.5} strokeLinecap="round" pathLength={1} className={cn(animate && "ui-anim")}
                    style={animate ? { strokeDasharray: 1, animation: `ui-draw 1.1s ${0.3 + li * 0.12}s ease-out both` } : undefined} />
                  {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === hover ? 4.5 : 2.5} fill={colorAll(s)} className="stroke-white dark:stroke-zinc-950" strokeWidth={1.5} />)}
                </g>
              );
            })}
            {refLines.map((r) => (
              <g key={r.value + (r.label ?? "")}>
                <line x1={pad.left} x2={width - pad.right} y1={left.y(r.value)} y2={left.y(r.value)} stroke={r.color ?? "#ef4444"} strokeDasharray="6 4" strokeWidth={1.5} />
                {r.label && <text x={fx(width - pad.right)} y={left.y(r.value) - 6} textAnchor={rtl ? "start" : "end"} fill={r.color ?? "#ef4444"} className="text-[11px] font-semibold">{r.label}</text>}
              </g>
            ))}
          </svg>
        )}
        {hover !== null && width > 0 && data[hover] && <Tooltip x={cx(hover)} width={width} title={String(data[hover][xKey])} rows={rowsAt(hover)} />}
      </div>
    </ChartFrame>
  );
}

/* ─────────────────────────── Donut / Pie / Semi ─────────────────────────── */

export interface DonutDatum {
  /** Name of the slice; must be unique, it is used as the key */
  label: string;
  /** Size of the slice */
  value: number;
  /** CSS color (default: the next one from `CHART_COLORS`) */
  color?: string;
}
export interface DonutChartProps {
  /** Slices, drawn clockwise in this order */
  data: DonutDatum[];
  /** "donut" is a ring (default), "pie" is a full circle, "semi" is a half ring */
  variant?: "donut" | "pie" | "semi";
  /** Diameter in px (default 200) */
  size?: number;
  /** Width of the ring in px (default 22); not used by "pie" */
  thickness?: number;
  /** Caption shown in the middle (donut/semi) */
  label?: string;
  /** Legend with the share of each slice (default true) */
  legend?: boolean;
  /** Draw the slices on first render (default true) */
  animate?: boolean;
  /** Turns the value in the middle into text (default `toLocaleString`) */
  valueFormat?: (v: number) => string;
  /** Extra classes for the root element */
  className?: string;
}

function arcPath(cx: number, cy: number, r: number, a0: number, a1: number) {
  const span = Math.min(a1 - a0, Math.PI * 2 - 1e-4);
  const end = a0 + span;
  const [x0, y0] = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
  const [x1, y1] = [cx + r * Math.cos(end), cy + r * Math.sin(end)];
  return `M${x0},${y0}A${r},${r} 0 ${span > Math.PI ? 1 : 0} 1 ${x1},${y1}`;
}

export function DonutChart({ data, variant = "donut", size = 200, thickness = 22, label = "Total", legend = true, animate = true, valueFormat = (v) => v.toLocaleString(), className }: DonutChartProps) {
  const tr = useTr(); label = tr(label);
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  const semi = variant === "semi";
  const pie = variant === "pie";
  const stroke = pie ? size / 2 : thickness;
  const r = pie ? size / 4 : (size - thickness) / 2 - 4;
  const cx = size / 2, cy = size / 2;
  const startA = semi ? Math.PI : -Math.PI / 2;
  const sweep = semi ? Math.PI : Math.PI * 2;
  const gap = pie || data.length < 2 ? 0 : 0.025;
  let a = startA;
  const shown = hover !== null ? data[hover] : null;

  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-6", className)}>
      <div className="relative" style={{ width: size, height: semi ? size / 2 + stroke / 2 + 4 : size }}>
        <svg width={size} height={semi ? size / 2 + stroke / 2 + 4 : size} className="block overflow-visible" role="img" aria-label={data.map((d) => `${d.label} ${d.value}`).join(", ")}>
          {!pie && <path d={arcPath(cx, cy, r, startA, startA + sweep)} fill="none" strokeWidth={stroke} className="stroke-zinc-100 dark:stroke-zinc-800" strokeLinecap={semi ? "round" : "butt"} />}
          {data.map((d, i) => {
            const span = (d.value / total) * sweep;
            const a0 = a + gap / 2, a1 = a + span - gap / 2;
            a += span;
            if (a1 <= a0) return null;
            return (
              <path key={d.label} d={arcPath(cx, cy, r, a0, a1)} fill="none" stroke={d.color ?? CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={hover === i ? stroke + 5 : stroke}
                pathLength={1} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}
                className={cn("cursor-pointer transition-[stroke-width,opacity] duration-200", hover !== null && hover !== i && "opacity-50", animate && "ui-anim")}
                style={animate ? { strokeDasharray: 1, animation: `ui-draw .9s ${i * 0.1}s ease-out both` } : undefined} />
            );
          })}
        </svg>
        {!pie && (
          <div className={cn("pointer-events-none absolute inset-x-0 flex flex-col items-center", semi ? "bottom-0" : "inset-y-0 justify-center")}>
            <span className="text-xs text-zinc-500">{shown ? shown.label : label}</span>
            <span className="font-display text-2xl font-bold tracking-tight tabular-nums">{valueFormat(shown ? shown.value : total)}</span>
            {shown && <span className="text-xs text-zinc-500 tabular-nums">{((shown.value / total) * 100).toFixed(1)}%</span>}
          </div>
        )}
      </div>
      {legend && (
        <ul className="min-w-36 space-y-2 text-sm">
          {data.map((d, i) => (
            <li key={d.label} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} className={cn("flex cursor-default items-center justify-between gap-4 transition", hover !== null && hover !== i && "opacity-50")}>
              <span className="inline-flex items-center gap-2 text-zinc-600 dark:text-zinc-400"><span className="size-2.5 rounded-full" style={{ background: d.color ?? CHART_COLORS[i % CHART_COLORS.length] }} />{d.label}</span>
              <span className="font-medium tabular-nums">{((d.value / total) * 100).toFixed(0)}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ─────────────────────────── Sparkline ─────────────────────────── */

export interface SparklineProps {
  /** Values, oldest first */
  data: number[];
  /** CSS color (default: the primary color) */
  color?: string;
  /** Height in px (default 36); the width fills the container */
  height?: number;
  /** Fill under the line (default true); not used by "bar" */
  area?: boolean;
  /** "line" or tiny "bar" columns */
  type?: "line" | "bar";
  /** Extra classes for the root element */
  className?: string;
}

export function Sparkline({ data, color = "var(--ui-primary)", height = 36, area = true, type = "line", className }: SparklineProps) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (!data.length) return null;
  const lo = Math.min(...data), hi = Math.max(...data);
  const ny = (v: number) => 28 - ((v - lo) / (hi - lo || 1)) * 26;
  if (type === "bar") {
    const w = 100 / data.length;
    return (
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={cn("block w-full", className)} style={{ height }} aria-hidden="true">
        {data.map((v, i) => <rect key={i} x={i * w + w * 0.15} width={w * 0.7} y={ny(v)} height={30 - ny(v)} rx={0.8} fill={color} opacity={i === data.length - 1 ? 1 : 0.45} />)}
      </svg>
    );
  }
  const pts = data.map((v, i) => [(i / Math.max(1, data.length - 1)) * 100, ny(v)] as [number, number]);
  const line = smoothPath(pts);
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={cn("ui-anim block w-full overflow-visible", className)} style={{ height, animation: "ui-fade-up .6s ease-out both" }} aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity={0.3} /><stop offset="1" stopColor={color} stopOpacity={0} /></linearGradient>
      </defs>
      {area && <path d={`${line}L100,30L0,30Z`} fill={`url(#${gid})`} />}
      <path d={line} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}

/* ─────────────────────────── Progress ring / gauge ─────────────────────────── */

export interface ProgressRingProps {
  /** 0–100 */
  value: number;
  /** Diameter in px (default 120) */
  size?: number;
  /** Width of the ring in px (default 10) */
  thickness?: number;
  /** CSS color of the filled part (default: the primary color) */
  color?: string;
  /** Half circle gauge instead of a full ring */
  semi?: boolean;
  /** Small text under the percentage; a string is also the accessible name */
  label?: ReactNode;
  /** Content for the middle, in place of the percentage and `label` */
  children?: ReactNode;
  /** Extra classes for the root element */
  className?: string;
}

export function ProgressRing({ value, size = 120, thickness = 10, color = "var(--ui-primary)", semi = false, label, children, className }: ProgressRingProps) {
  const v = Math.max(0, Math.min(100, value));
  const r = (size - thickness) / 2;
  const c = size / 2;
  const d = semi ? arcPath(c, c, r, Math.PI, Math.PI * 2) : arcPath(c, c, r, -Math.PI / 2, Math.PI * 1.5);
  const h = semi ? size / 2 + thickness / 2 : size;
  return (
    <div className={cn("relative inline-flex", className)} style={{ width: size, height: h }} role="meter" aria-label={typeof label === "string" ? label : "Progress"} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <svg width={size} height={h} className="block overflow-visible">
        <path d={d} fill="none" strokeWidth={thickness} strokeLinecap="round" className="stroke-zinc-100 dark:stroke-zinc-800" />
        <path d={d} fill="none" stroke={color} strokeWidth={thickness} strokeLinecap="round" pathLength={100} strokeDasharray={`${v} 100`}
          className="ui-anim transition-[stroke-dasharray] duration-700" style={{ animation: "ui-dash 1s ease-out" }} />
      </svg>
      <div className={cn("absolute inset-x-0 flex flex-col items-center", semi ? "bottom-0" : "inset-y-0 justify-center")}>
        {children ?? (
          <>
            <span className="font-display text-xl font-bold tabular-nums">{Math.round(v)}%</span>
            {label && <span className="text-xs text-zinc-500">{label}</span>}
          </>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────── Heatmap ─────────────────────────── */

export interface HeatmapProps {
  /** One value per day, oldest first; laid out as weeks (columns) × 7 days */
  data: number[];
  /** CSS color of the highest level; lower levels are lighter mixes of it (default: the primary color) */
  color?: string;
  /** Side of each cell in px (default 13) */
  cellSize?: number;
  /** Show the "Less … More" scale (default true) */
  legend?: boolean;
  /** Text for a cell's tooltip */
  cellLabel?: (value: number, index: number) => string;
  /** Extra classes for the root element */
  className?: string;
}

export function Heatmap({ data, color = "var(--ui-primary)", cellSize = 13, legend = true, cellLabel = (v) => `${v} activities`, className }: HeatmapProps) {
  const max = Math.max(1, ...data);
  const level = (v: number) => (v <= 0 ? 0 : Math.ceil((v / max) * 4));
  const fill = (l: number) => (l === 0 ? undefined : `color-mix(in oklab, ${color} ${l * 25}%, transparent)`);
  return (
    <div className={cn("w-full", className)}>
      <div className="overflow-x-auto pb-1">
        <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
          {data.map((v, i) => (
            <span key={i} title={cellLabel(v, i)} className={cn("rounded-[3px]", level(v) === 0 && "bg-zinc-100 dark:bg-zinc-800")} style={{ width: cellSize, height: cellSize, background: fill(level(v)) }} />
          ))}
        </div>
      </div>
      {legend && (
        <div className="mt-2 flex items-center justify-end gap-1 text-[11px] text-zinc-500">
          Less {[0, 1, 2, 3, 4].map((l) => <span key={l} className={cn("size-2.5 rounded-[2px]", l === 0 && "bg-zinc-100 dark:bg-zinc-800")} style={{ background: fill(l) }} />)} More
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── Funnel ─────────────────────────── */

export interface FunnelStage {
  /** Name of the stage; must be unique, it is used as the key */
  label: string;
  /** Amount that reached the stage */
  value: number;
}
export interface FunnelChartProps {
  /** Stages, first to last; the first one is the 100% bar */
  stages: FunnelStage[];
  /** CSS color of the first bar; later bars get greyer (default: the primary color) */
  color?: string;
  /** Turns the value inside a bar into text (default `toLocaleString`) */
  valueFormat?: (v: number) => string;
  /** Extra classes for the root element */
  className?: string;
}

/** Pipeline / conversion funnel: each bar shows its share of the first stage and the step conversion. */
export function FunnelChart({ stages, color = "var(--ui-primary)", valueFormat = (v) => v.toLocaleString(), className }: FunnelChartProps) {
  const first = stages[0]?.value || 1;
  return (
    <ol className={cn("space-y-2.5", className)}>
      {stages.map((s, i) => {
        const pct = (s.value / first) * 100;
        const step = i ? (s.value / (stages[i - 1].value || 1)) * 100 : 100;
        return (
          <li key={s.label} className="grid grid-cols-[minmax(80px,140px)_1fr_auto] items-center gap-3 text-sm">
            <span className="truncate text-zinc-600 dark:text-zinc-400">{s.label}</span>
            <div className="h-8 overflow-hidden rounded-md bg-zinc-100 dark:bg-zinc-800">
              <div className="ui-anim flex h-full items-center rounded-md px-2 text-xs font-semibold text-white"
                style={{ width: `${Math.max(pct, 4)}%`, background: `color-mix(in oklab, ${color} ${100 - i * 14}%, #64748b)`, transformOrigin: "left", animation: `ui-grow-x .8s ${i * 0.08}s cubic-bezier(.2,.8,.2,1) both` }}>
                {pct >= 14 && valueFormat(s.value)}
              </div>
            </div>
            <span className="w-14 text-end text-xs text-zinc-500 tabular-nums">{i ? `${step.toFixed(0)}%` : "—"}</span>
          </li>
        );
      })}
    </ol>
  );
}

/* ─────────────────────────── Scatter ─────────────────────────── */

export interface ScatterChartProps {
  /** Rows, one per point */
  data: Datum[];
  /** Column with the x value (a number) */
  xKey: string;
  /** Column with the y value (a number) */
  yKey: string;
  /** Bubble size from this column (bubble chart) */
  sizeKey?: string;
  /** Colour and legend by this column, e.g. "region" */
  groupKey?: string;
  /** Name shown in the tooltip and readout, e.g. "name" */
  labelKey?: string;
  /** Name of the x axis, also used in the tooltip (default: `xKey`, tooltip only) */
  xLabel?: string;
  /** Name of the y axis, also used in the tooltip (default: `yKey`, tooltip only) */
  yLabel?: string;
  /** Height of the plot in px (default 300) */
  height?: number;
  /** Turns an x value into text (default: compact, e.g. "4.2K") */
  xFormat?: (v: number) => string;
  /** Turns a y value into text (default: compact, e.g. "4.2K") */
  yFormat?: (v: number) => string;
  /** Least-squares trend line; the summary reports the correlation */
  trendline?: boolean;
  /** Legend of the groups, shown with `groupKey`; clicking a group hides it (default true) */
  legend?: boolean;
  /** Fade the points in on first render (default true) */
  animate?: boolean;
  /** Accessible name; it is not drawn on the chart */
  title?: string;
  /** Horizontal target or threshold lines; their `label` is not drawn on this chart */
  refLines?: RefLine[];
  /** "loading", "empty" or "error" show a placeholder at the same height (default: "ready", or "empty" without data) */
  status?: ChartStatus;
  /** Adds a Retry button to the "error" state and is called when it is clicked */
  onRetry?: () => void;
  /** Show CSV and PNG download buttons (default false) */
  exportable?: boolean;
  /** Extra classes for the root element */
  className?: string;
}

const strength = (r: number) => { const a = Math.abs(r); return `${a >= 0.7 ? "strong" : a >= 0.4 ? "moderate" : a >= 0.2 ? "weak" : "no clear"} ${a >= 0.2 ? (r > 0 ? "positive" : "negative") + " " : ""}relationship (r = ${r.toFixed(2)})`; };

export function ScatterChart({ data, xKey, yKey, sizeKey, groupKey, labelKey, xLabel, yLabel, height = 300, xFormat = formatCompact, yFormat = formatCompact, trendline = false, legend = true, animate = true, title, refLines = [], status, onRetry, exportable = false, className }: ScatterChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const rtl = useRtl(ref);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [hidden, toggle] = useHidden();
  const clipId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const groups = useMemo(() => (groupKey ? [...new Set(data.map((d) => String(d[groupKey])))].map((g) => ({ key: g, label: g })) : []), [data, groupKey]);
  const colorFor = (d: Datum) => (groupKey ? colorOf(groups.find((g) => g.key === String(d[groupKey]))!, groups.findIndex((g) => g.key === String(d[groupKey]))) : CHART_COLORS[0]);
  // Visible points in reading order (by x, then y), so arrow keys move left to right
  const pts = useMemo(() => data.map((d, i) => ({ d, i })).filter(({ d }) => !groupKey || !hidden.has(String(d[groupKey]))).sort((a, b) => num(a.d, xKey) - num(b.d, xKey) || num(a.d, yKey) - num(b.d, yKey)), [data, groupKey, hidden, xKey, yKey]);
  const pad = { top: 12, right: 16, bottom: xLabel ? 42 : 26, left: yLabel ? 58 : 44 };
  const fx = (px: number) => (rtl ? width - px : px);
  const xs = pts.map((p) => num(p.d, xKey)), ys = [...pts.map((p) => num(p.d, yKey)), ...refLines.map((r) => r.value)];
  const xt = niceTicks(Math.min(...xs, Infinity) === Infinity ? 0 : Math.min(...xs), Math.max(1, ...xs)), yt = niceTicks(Math.min(...ys, Infinity) === Infinity ? 0 : Math.min(...ys), Math.max(1, ...ys));
  const plotW = Math.max(0, width - pad.left - pad.right), plotH = height - pad.top - pad.bottom;
  const x = (v: number) => fx(pad.left + ((v - xt[0]) / (xt[xt.length - 1] - xt[0])) * plotW);
  const y = (v: number) => pad.top + plotH - ((v - yt[0]) / (yt[yt.length - 1] - yt[0])) * plotH;
  const sizes = sizeKey ? data.map((d) => num(d, sizeKey)) : [];
  const smax = Math.max(1, ...sizes);
  const radius = (d: Datum) => (sizeKey ? 4 + 14 * Math.sqrt(num(d, sizeKey) / smax) : 5);
  const fit = linearFit(pts.map((p) => [num(p.d, xKey), num(p.d, yKey)]));
  const nameOf = (d: Datum) => (labelKey ? String(d[labelKey]) : `${xFormat(num(d, xKey))}, ${yFormat(num(d, yKey))}`);
  const rowsOf = (d: Datum) => [
    { label: xLabel ?? xKey, value: xFormat(num(d, xKey)), color: colorFor(d) },
    { label: yLabel ?? yKey, value: yFormat(num(d, yKey)), color: colorFor(d) },
    ...(sizeKey ? [{ label: sizeKey, value: formatCompact(num(d, sizeKey)), color: colorFor(d) }] : []),
    ...(groupKey ? [{ label: groupKey, value: String(d[groupKey]), color: colorFor(d) }] : []),
  ];
  const cur = hover !== null ? pts[hover] : undefined;
  const live = cur ? `${nameOf(cur.d)}: ${rowsOf(cur.d).map((r) => `${r.label} ${r.value}`).join(", ")}` : "";
  const summary = !data.length ? "No data." : `${data.length} points. ${xLabel ?? xKey} from ${xFormat(Math.min(...data.map((d) => num(d, xKey))))} to ${xFormat(Math.max(...data.map((d) => num(d, xKey))))}, ${yLabel ?? yKey} from ${yFormat(Math.min(...data.map((d) => num(d, yKey))))} to ${yFormat(Math.max(...data.map((d) => num(d, yKey))))}. ${strength(linearFit(data.map((d) => [num(d, xKey), num(d, yKey)])).r)}.`;
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    let best = -1, bd = 900; // within 30px
    pts.forEach((p, i) => { const dd = (x(num(p.d, xKey)) - px) ** 2 + (y(num(p.d, yKey)) - py) ** 2; if (dd < bd) { bd = dd; best = i; } });
    setHover(best < 0 ? null : best);
  };
  const tableSeries = [{ key: xKey, label: xLabel ?? xKey }, { key: yKey, label: yLabel ?? yKey }, ...(sizeKey ? [{ key: sizeKey }] : [])];
  return (
    <ChartFrame title={title} summary={summary} live={live} status={status ?? (data.length ? "ready" : "empty")} height={height} onRetry={onRetry}
      table={<ChartDataTable data={data} xKey={labelKey ?? groupKey ?? xKey} series={tableSeries} caption={title} />}
      onKeyDown={navKeys(pts.length, rtl, hover, setHover)} onBlur={() => setHover(null)} className={className}
      top={((legend && groups.length > 0) || exportable) && <div className="mb-3 flex items-center gap-3">{legend && groups.length > 0 && <Legend series={groups} hidden={hidden} onToggle={toggle} />}{exportable && <ExportButtons data={data} svg={() => svgRef.current} />}</div>}>
      <div ref={ref} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg ref={svgRef} width={width} height={height} className="block overflow-visible" onPointerMove={move} onPointerLeave={() => setHover(null)} aria-hidden>
            {yt.map((t) => (
              <g key={`y${t}`}>
                <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} className="stroke-zinc-200 dark:stroke-zinc-800" strokeDasharray="3 4" />
                <text x={fx(pad.left - 8)} y={y(t)} dy="0.32em" textAnchor={rtl ? "start" : "end"} className="fill-zinc-400 text-[11px] tabular-nums">{yFormat(t)}</text>
              </g>
            ))}
            {xt.map((t) => <text key={`x${t}`} x={x(t)} y={pad.top + plotH + 18} textAnchor="middle" className="fill-zinc-400 text-[11px] tabular-nums">{xFormat(t)}</text>)}
            {xLabel && <text x={fx(pad.left + plotW / 2)} y={height - 4} textAnchor="middle" className="fill-zinc-500 text-[11px] font-medium">{xLabel}</text>}
            {yLabel && <text transform={`translate(${fx(12)},${pad.top + plotH / 2}) rotate(-90)`} textAnchor="middle" className="fill-zinc-500 text-[11px] font-medium">{yLabel}</text>}
            {refLines.map((r) => <line key={r.value} x1={pad.left} x2={width - pad.right} y1={y(r.value)} y2={y(r.value)} stroke={r.color ?? "#ef4444"} strokeDasharray="6 4" strokeWidth={1.5} />)}
            <defs><clipPath id={`${clipId}-plot`}><rect x={pad.left} y={pad.top} width={plotW} height={plotH} /></clipPath></defs>
            {trendline && pts.length > 1 && <line clipPath={`url(#${clipId}-plot)`} x1={x(xt[0])} x2={x(xt[xt.length - 1])} y1={y(fit.intercept + fit.slope * xt[0])} y2={y(fit.intercept + fit.slope * xt[xt.length - 1])} className="stroke-zinc-500 dark:stroke-zinc-400" strokeWidth={1.5} strokeDasharray="5 4" />}
            {pts.map((p, i) => (
              <circle key={p.i} cx={x(num(p.d, xKey))} cy={y(num(p.d, yKey))} r={radius(p.d) + (i === hover ? 2 : 0)} fill={colorFor(p.d)} fillOpacity={sizeKey ? 0.55 : 0.8}
                className={cn("stroke-white dark:stroke-zinc-950", animate && "ui-anim")} strokeWidth={i === hover ? 2.5 : 1} style={animate ? { animation: `ui-fade-in .5s ${Math.min(i, 40) * 0.012}s ease-out both` } : undefined} />
            ))}
          </svg>
        )}
        {cur && width > 0 && <Tooltip x={x(num(cur.d, xKey))} width={width} title={nameOf(cur.d)} rows={rowsOf(cur.d)} />}
      </div>
    </ChartFrame>
  );
}

/* ─────────────────────────── Radar ─────────────────────────── */

export interface RadarChartProps {
  /** One row per axis, e.g. [{ skill: "Speed", us: 8, them: 6 }] */
  data: Datum[];
  /** Column with the name of each axis */
  axisKey: string;
  /** Shapes to draw, one column of `data` each */
  series: ChartSeries[];
  /** Outer ring value; defaults to the largest value */
  max?: number;
  /** Largest size in px (default 320); it shrinks to fit a narrower container */
  size?: number;
  /** Number of rings (default 4) */
  levels?: number;
  /** Turns a value into text for the tooltip and data table (default: compact, e.g. "4.2K") */
  valueFormat?: (v: number) => string;
  /** Fill the shapes with a light tint (default true) */
  fill?: boolean;
  /** Legend above the chart, shown with two or more series; clicking a series hides it (default true) */
  legend?: boolean;
  /** Animate the shapes on first render (default true) */
  animate?: boolean;
  /** Accessible name; it is not drawn on the chart */
  title?: string;
  /** "loading", "empty" or "error" show a placeholder at the same height (default: "ready", or "empty" without data) */
  status?: ChartStatus;
  /** Adds a Retry button to the "error" state and is called when it is clicked */
  onRetry?: () => void;
  /** Extra classes for the root element */
  className?: string;
}

export function RadarChart({ data, axisKey, series, max, size = 320, levels = 4, valueFormat = formatCompact, fill = true, legend = true, animate = true, title, status, onRetry, className }: RadarChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [hidden, toggle] = useHidden();
  const visible = series.filter((s) => !hidden.has(s.key));
  const S = Math.min(size, width || size), cx = (width || S) / 2, cy = S / 2, R = Math.max(10, S / 2 - 40), n = data.length;
  const top = max ?? Math.max(1, ...series.flatMap((s) => data.map((d) => num(d, s.key))));
  const ang = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(1, n);
  const pt = (i: number, v: number): [number, number] => [cx + Math.cos(ang(i)) * R * (v / top), cy + Math.sin(ang(i)) * R * (v / top)];
  const poly = (f: (i: number) => number) => data.map((_, i) => pt(i, f(i)).join(",")).join(" ");
  const rows = (i: number) => visible.map((s) => ({ label: s.label ?? s.key, value: valueFormat(num(data[i], s.key)), color: colorOf(s, series.indexOf(s)) }));
  const live = hover === null || !data[hover] ? "" : `${data[hover][axisKey]}: ${rows(hover).map((r) => `${r.label} ${r.value}`).join(", ")}`;
  const summary = !n ? "No data." : series.map((s) => {
    const vals = data.map((d) => num(d, s.key)), hi = vals.indexOf(Math.max(...vals)), lo = vals.indexOf(Math.min(...vals));
    return `${s.label ?? s.key}: highest ${data[hi][axisKey]} (${valueFormat(vals[hi])}), lowest ${data[lo][axisKey]} (${valueFormat(vals[lo])}).`;
  }).join(" ");
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const a = Math.atan2(e.clientY - r.top - cy, e.clientX - r.left - cx) + Math.PI / 2;
    setHover(((Math.round((a / (2 * Math.PI)) * n) % n) + n) % n);
  };
  return (
    <ChartFrame title={title} summary={summary} live={live} status={status ?? (n ? "ready" : "empty")} height={S} onRetry={onRetry}
      table={<ChartDataTable data={data} xKey={axisKey} series={series} format={valueFormat} caption={title} />}
      onKeyDown={navKeys(n, false, hover, setHover)} onBlur={() => setHover(null)} className={className}
      top={legend && series.length > 1 && <div className="mb-3 flex items-center gap-3"><Legend series={series} hidden={hidden} onToggle={toggle} /></div>}>
      <div ref={ref} className="relative w-full" style={{ height: S }}>
        {width > 0 && (
          <svg width={width} height={S} className="block overflow-visible" onPointerMove={move} onPointerLeave={() => setHover(null)} aria-hidden>
            {Array.from({ length: levels }, (_, l) => <polygon key={l} points={poly(() => (top * (l + 1)) / levels)} fill="none" className="stroke-zinc-200 dark:stroke-zinc-800" />)}
            {data.map((d, i) => {
              const [ex, ey] = pt(i, top), [lx, ly] = pt(i, top * 1.14), c = Math.cos(ang(i));
              return (
                <g key={i}>
                  <line x1={cx} y1={cy} x2={ex} y2={ey} className={i === hover ? "stroke-zinc-400 dark:stroke-zinc-500" : "stroke-zinc-200 dark:stroke-zinc-800"} />
                  <text x={lx} y={ly} dy="0.32em" textAnchor={Math.abs(c) < 0.2 ? "middle" : c > 0 ? "start" : "end"} className={cn("text-[11px]", i === hover ? "fill-zinc-900 font-semibold dark:fill-white" : "fill-zinc-500")}>{String(d[axisKey])}</text>
                </g>
              );
            })}
            {visible.map((s) => {
              const si = series.indexOf(s), col = colorOf(s, si);
              return (
                <g key={s.key} className={cn(animate && "ui-anim")} style={animate ? { transformOrigin: `${cx}px ${cy}px`, animation: `ui-radar-in .6s ${si * 0.1}s ease-out both` } : undefined}>
                  <polygon points={poly((i) => num(data[i], s.key))} fill={fill ? col : "none"} fillOpacity={0.15} stroke={col} strokeWidth={2} strokeLinejoin="round" />
                  {data.map((d, i) => { const [px, py] = pt(i, num(d, s.key)); return <circle key={i} cx={px} cy={py} r={i === hover ? 4.5 : 3} fill={col} className="stroke-white dark:stroke-zinc-950" strokeWidth={1.5} />; })}
                </g>
              );
            })}
          </svg>
        )}
        {hover !== null && width > 0 && data[hover] && <Tooltip x={pt(hover, top)[0]} width={width} title={String(data[hover][axisKey])} rows={rows(hover)} />}
      </div>
    </ChartFrame>
  );
}

/* ─────────────────────────── Treemap ─────────────────────────── */

export interface TreemapProps {
  /** Rows, one per tile, in any order; the largest tiles come first */
  data: Datum[];
  /** Column with the name of the tile (default "label") */
  labelKey?: string;
  /** Column with the size of the tile (default "value"); zero and negative values are not drawn */
  valueKey?: string;
  /** Per-tile colour column; otherwise the chart palette */
  colorKey?: string;
  /** Height in px (default 300) */
  height?: number;
  /** Turns a value into text (default: compact, e.g. "4.2K") */
  valueFormat?: (v: number) => string;
  /** Accessible name; it is not drawn on the chart */
  title?: string;
  /** "loading", "empty" or "error" show a placeholder at the same height (default: "ready", or "empty" without data) */
  status?: ChartStatus;
  /** Adds a Retry button to the "error" state and is called when it is clicked */
  onRetry?: () => void;
  /** Extra classes for the root element */
  className?: string;
}

const lightHex = (c: string) => /^#[0-9a-f]{6}$/i.test(c) && (() => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); const lin = (u: number) => (u <= 0.03928 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.179; })();

export function Treemap({ data, labelKey = "label", valueKey = "value", colorKey, height = 300, valueFormat = formatCompact, title, status, onRetry, className }: TreemapProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const rtl = useRtl(ref);
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((s, d) => s + Math.max(0, num(d, valueKey)), 0);
  const rects = useMemo(() => squarify(data.map((d) => num(d, valueKey)), 0, 0, width, height), [data, valueKey, width, height]);
  const share = (v: number) => `${total ? Math.round((v / total) * 1000) / 10 : 0}%`;
  const color = (i: number) => (colorKey && data[i][colorKey] ? String(data[i][colorKey]) : CHART_COLORS[i % CHART_COLORS.length]);
  const cur = hover !== null ? rects[hover] : undefined;
  const live = cur ? `${data[cur.i][labelKey]}: ${valueFormat(num(data[cur.i], valueKey))}, ${share(num(data[cur.i], valueKey))} of the total` : "";
  const ranked = [...data].sort((a, b) => num(b, valueKey) - num(a, valueKey));
  const summary = !data.length ? "No data." : `${data.length} items, total ${valueFormat(total)}. Largest: ${ranked.slice(0, 3).map((d) => `${d[labelKey]} ${share(num(d, valueKey))}`).join(", ")}.`;
  return (
    <ChartFrame title={title} summary={summary} live={live} status={status ?? (data.length ? "ready" : "empty")} height={height} onRetry={onRetry}
      table={<ChartDataTable data={data} xKey={labelKey} series={[{ key: valueKey, label: "Value" }]} format={valueFormat} caption={title} />}
      onKeyDown={navKeys(rects.length, false, hover, setHover)} onBlur={() => setHover(null)} className={className}>
      <div ref={ref} className="relative w-full overflow-hidden rounded-lg" style={{ height }} onPointerLeave={() => setHover(null)} aria-hidden>
        {rects.map((r, k) => {
          const d = data[r.i], c = color(r.i), dark = lightHex(c);
          return (
            <div key={r.i} onPointerEnter={() => setHover(k)}
              className={cn("absolute overflow-hidden border-2 border-[var(--ui-surface,#fff)] p-2 transition-[filter] dark:border-zinc-950", hover === k && "brightness-110", dark ? "text-zinc-900" : "text-white")}
              style={{ [rtl ? "right" : "left"]: r.x, top: r.y, width: r.w, height: r.h, background: c, outline: hover === k ? "2px solid currentColor" : undefined, outlineOffset: -4 }}>
              {r.w > 56 && r.h > 34 && <><p className="truncate text-xs font-semibold">{String(d[labelKey])}</p><p className="truncate text-[11px] opacity-85 tabular-nums">{valueFormat(num(d, valueKey))}</p></>}
            </div>
          );
        })}
        {cur && <Tooltip x={Math.min(width - 70, (rtl ? width - cur.x - cur.w : cur.x) + cur.w / 2)} width={width} title={String(data[cur.i][labelKey])} rows={[{ label: "Value", value: valueFormat(num(data[cur.i], valueKey)), color: color(cur.i) }, { label: "Share", value: share(num(data[cur.i], valueKey)), color: color(cur.i) }]} />}
      </div>
    </ChartFrame>
  );
}

/* ─────────────────────────── Candlestick ─────────────────────────── */

export interface CandlestickChartProps {
  /** Rows with open, high, low and close (and optional volume) */
  data: Datum[];
  /** Column with the x axis labels (default "date") */
  xKey?: string;
  /** Column with the opening price (default "open") */
  openKey?: string;
  /** Column with the highest price (default "high") */
  highKey?: string;
  /** Column with the lowest price (default "low") */
  lowKey?: string;
  /** Column with the closing price (default "close") */
  closeKey?: string;
  /** Volume bars along the bottom */
  volumeKey?: string;
  /** Height of the plot in px, volume bars included (default 300) */
  height?: number;
  /** Turns a price into text for the axis, tooltip and data table (default: compact, e.g. "4.2K") */
  yFormat?: (v: number) => string;
  /** CSS color of candles that close at or above the open, drawn hollow (default "#10b981") */
  upColor?: string;
  /** CSS color of candles that close below the open, drawn solid (default "#ef4444") */
  downColor?: string;
  /** Horizontal price lines, e.g. a target */
  refLines?: RefLine[];
  /** Fade the candles in on first render (default true) */
  animate?: boolean;
  /** Accessible name; it is not drawn on the chart */
  title?: string;
  /** "loading", "empty" or "error" show a placeholder at the same height (default: "ready", or "empty" without data) */
  status?: ChartStatus;
  /** Adds a Retry button to the "error" state and is called when it is clicked */
  onRetry?: () => void;
  /** Show CSV and PNG download buttons (default false) */
  exportable?: boolean;
  /** Extra classes for the root element */
  className?: string;
}

export function CandlestickChart({ data, xKey = "date", openKey = "open", highKey = "high", lowKey = "low", closeKey = "close", volumeKey, height = 300, yFormat = formatCompact, upColor = "#10b981", downColor = "#ef4444", refLines = [], animate = true, title, status, onRetry, exportable = false, className }: CandlestickChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const rtl = useRtl(ref);
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const n = data.length;
  const fx = (px: number) => (rtl ? width - px : px);
  const lows = [...data.map((d) => num(d, lowKey)), ...refLines.map((r) => r.value)], highs = [...data.map((d) => num(d, highKey)), ...refLines.map((r) => r.value)];
  const ticks = niceTicks(Math.min(...lows, Infinity) === Infinity ? 0 : Math.min(...lows), Math.max(1, ...highs));
  const plotW = Math.max(0, width - PAD.left - PAD.right), full = height - PAD.top - PAD.bottom;
  const volH = volumeKey ? Math.round(full * 0.2) : 0, plotH = full - (volumeKey ? volH + 8 : 0);
  const lo = ticks[0], hi = ticks[ticks.length - 1];
  const y = (v: number) => PAD.top + plotH - ((v - lo) / (hi - lo)) * plotH;
  const band = n ? plotW / n : 0, bodyW = Math.max(1, Math.min(18, band * 0.62));
  const cx = (i: number) => fx(PAD.left + band * (i + 0.5));
  const vmax = volumeKey ? Math.max(1, ...data.map((d) => num(d, volumeKey))) : 1;
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(plotW / 64))));
  const change = (i: number) => { const o = num(data[i], openKey), c = num(data[i], closeKey); return o ? ((c - o) / o) * 100 : 0; };
  const rows = (i: number) => {
    const d = data[i], up = num(d, closeKey) >= num(d, openKey), col = up ? upColor : downColor;
    return [
      { label: "Open", value: yFormat(num(d, openKey)), color: col }, { label: "High", value: yFormat(num(d, highKey)), color: col },
      { label: "Low", value: yFormat(num(d, lowKey)), color: col }, { label: "Close", value: yFormat(num(d, closeKey)), color: col },
      { label: "Change", value: `${change(i) >= 0 ? "+" : ""}${change(i).toFixed(2)}%`, color: col },
      ...(volumeKey ? [{ label: "Volume", value: formatCompact(num(d, volumeKey)), color: "#94a3b8" }] : []),
    ];
  };
  const live = hover === null || !data[hover] ? "" : `${data[hover][xKey]}: ${num(data[hover], closeKey) >= num(data[hover], openKey) ? "up" : "down"}, ${rows(hover).map((r) => `${r.label} ${r.value}`).join(", ")}`;
  const summary = !n ? "No data." : (() => {
    const a = num(data[0], closeKey), b = num(data[n - 1], closeKey), pct = a ? Math.round(((b - a) / a) * 1000) / 10 : 0, ups = data.filter((d) => num(d, closeKey) >= num(d, openKey)).length;
    return `Close went from ${yFormat(a)} on ${data[0][xKey]} to ${yFormat(b)} on ${data[n - 1][xKey]}, ${pct === 0 ? "flat" : pct > 0 ? `up ${pct}%` : `down ${-pct}%`}. Range ${yFormat(Math.min(...data.map((d) => num(d, lowKey))))} to ${yFormat(Math.max(...data.map((d) => num(d, highKey))))}. ${ups} up and ${n - ups} down.`;
  })();
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), px = rtl ? r.right - e.clientX : e.clientX - r.left;
    setHover(band ? Math.max(0, Math.min(n - 1, Math.floor((px - PAD.left) / band))) : null);
  };
  const tableSeries = [openKey, highKey, lowKey, closeKey, ...(volumeKey ? [volumeKey] : [])].map((k) => ({ key: k, label: k[0].toUpperCase() + k.slice(1) }));
  return (
    <ChartFrame title={title} summary={summary} live={live} status={status ?? (n ? "ready" : "empty")} height={height} onRetry={onRetry}
      table={<ChartDataTable data={data} xKey={xKey} series={tableSeries} format={yFormat} caption={title} />}
      onKeyDown={navKeys(n, rtl, hover, setHover)} onBlur={() => setHover(null)} className={className}
      top={exportable && <div className="mb-3 flex items-center gap-3"><ExportButtons data={data} svg={() => svgRef.current} /></div>}>
      <div ref={ref} className="relative w-full" style={{ height }}>
        {width > 0 && (
          <svg ref={svgRef} width={width} height={height} className="block overflow-visible" onPointerMove={move} onPointerLeave={() => setHover(null)} aria-hidden>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="stroke-zinc-200 dark:stroke-zinc-800" strokeDasharray="3 4" />
                <text x={fx(PAD.left - 8)} y={y(t)} dy="0.32em" textAnchor={rtl ? "start" : "end"} className="fill-zinc-400 text-[11px] tabular-nums">{yFormat(t)}</text>
              </g>
            ))}
            {data.map((d, i) => i % every === 0 && <text key={i} x={cx(i)} y={height - 6} textAnchor="middle" className="fill-zinc-400 text-[11px]">{String(d[xKey])}</text>)}
            {hover !== null && <rect x={cx(hover) - band / 2} y={PAD.top} width={band} height={full} className="fill-zinc-100 dark:fill-zinc-800/60" />}
            {data.map((d, i) => {
              const o = num(d, openKey), c = num(d, closeKey), up = c >= o, col = up ? upColor : downColor;
              const top = y(Math.max(o, c)), h = Math.max(1, Math.abs(y(o) - y(c)));
              return (
                <g key={i} className={cn(animate && "ui-anim")} style={animate ? { animation: `ui-fade-in .4s ${Math.min(i, 60) * 0.008}s ease-out both` } : undefined}>
                  {volumeKey && <rect x={cx(i) - bodyW / 2} width={bodyW} y={PAD.top + full - (num(d, volumeKey) / vmax) * volH} height={(num(d, volumeKey) / vmax) * volH} fill={col} opacity={0.3} />}
                  <line x1={cx(i)} x2={cx(i)} y1={y(num(d, highKey))} y2={y(num(d, lowKey))} stroke={col} strokeWidth={1.25} />
                  {/* Up candles are hollow and down candles solid, so direction reads without colour */}
                  <rect x={cx(i) - bodyW / 2} y={top} width={bodyW} height={h} rx={1} stroke={col} strokeWidth={1.25} fill={up ? "var(--ui-surface, #fff)" : col} />
                </g>
              );
            })}
            {refLines.map((r) => (
              <g key={r.value + (r.label ?? "")}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(r.value)} y2={y(r.value)} stroke={r.color ?? "#6366f1"} strokeDasharray="6 4" strokeWidth={1.5} />
                {r.label && <text x={fx(width - PAD.right)} y={y(r.value) - 6} textAnchor={rtl ? "start" : "end"} fill={r.color ?? "#6366f1"} className="text-[11px] font-semibold">{r.label}</text>}
              </g>
            ))}
          </svg>
        )}
        {hover !== null && width > 0 && data[hover] && <Tooltip x={cx(hover)} width={width} title={String(data[hover][xKey])} rows={rows(hover)} />}
      </div>
    </ChartFrame>
  );
}

/* ─────────────────────────── Gauge ─────────────────────────── */

export interface GaugeBand { to: number; color: string; label?: string }
export interface GaugeProps {
  /** Current value; the arc and needle stop at `min` and `max` */
  value: number;
  /** Value at the left end (default 0) */
  min?: number;
  /** Value at the right end (default 100) */
  max?: number;
  /** Coloured ranges in order, e.g. [{ to: 50, color: "#ef4444", label: "Poor" }, …]. The value arc takes its band's colour */
  bands?: GaugeBand[];
  /** Goal marker across the arc */
  target?: number;
  /** Width in px (default 220) */
  size?: number;
  /** Width of the arc in px (default 16) */
  thickness?: number;
  /** What is measured, e.g. "CPU load"; also the accessible name */
  label?: string;
  /** Turns the value, `min`, `max` and `target` into text (default `toLocaleString`) */
  valueFormat?: (v: number) => string;
  /** Show the needle (default true) */
  needle?: boolean;
  /** Move the needle smoothly when the value changes (default true) */
  animate?: boolean;
  /** Extra classes for the root element */
  className?: string;
}

const gaugePoint = (cx: number, cy: number, r: number, t: number) => { const a = Math.PI + t * Math.PI; return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const; };
const gaugeArc = (cx: number, cy: number, r: number, t0: number, t1: number) => { const [x0, y0] = gaugePoint(cx, cy, r, t0), [x1, y1] = gaugePoint(cx, cy, r, t1); return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`; };

/** Half-circle meter: one value against a range, with optional coloured bands, a target and a needle. */
export function Gauge({ value, min = 0, max = 100, bands, target, size = 220, thickness = 16, label, valueFormat = (v) => v.toLocaleString(), needle = true, animate = true, className }: GaugeProps) {
  const pos = (v: number) => Math.min(1, Math.max(0, (v - min) / (max - min || 1)));
  const t = pos(value);
  const ring = bands?.length ? 8 : 0;
  const r = size / 2 - thickness / 2 - ring - 2, cx = size / 2, cy = r + thickness / 2 + ring + 2, h = cy + 18;
  const band = bands?.find((b) => value <= b.to) ?? bands?.[bands.length - 1];
  const color = band?.color ?? "var(--ui-primary)";
  const text = `${valueFormat(value)}${band?.label ? `, ${band.label}` : ""}${target !== undefined ? `, target ${valueFormat(target)}` : ""}`;
  return (
    <div role="meter" aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={text} aria-label={label ?? "Gauge"}
      className={cn("inline-flex flex-col items-center", className)} style={{ width: size }}>
      <svg width={size} height={h} viewBox={`0 0 ${size} ${h}`} aria-hidden>
        <path d={gaugeArc(cx, cy, r, 0, 1)} fill="none" stroke="currentColor" strokeWidth={thickness} className="text-zinc-200 dark:text-zinc-800" />
        {bands?.map((b, i) => <path key={i} d={gaugeArc(cx, cy, r + thickness / 2 + 5, pos(i ? bands[i - 1].to : min), pos(b.to))} fill="none" stroke={b.color} strokeWidth={3} />)}
        {t > 0 && <path d={gaugeArc(cx, cy, r, 0, t)} fill="none" stroke={color} strokeWidth={thickness} />}
        {target !== undefined && (() => { const [x0, y0] = gaugePoint(cx, cy, r - thickness / 2 - 3, pos(target)), [x1, y1] = gaugePoint(cx, cy, r + thickness / 2 + 3, pos(target)); return <line x1={x0} y1={y0} x2={x1} y2={y1} strokeWidth={2.5} className="stroke-zinc-900 dark:stroke-white" />; })()}
        {needle && (
          <g style={{ transform: `rotate(${t * 180}deg)`, transformOrigin: `${cx}px ${cy}px` }} className={cn(animate && "transition-transform duration-700 ease-out motion-reduce:transition-none")}>
            <path d={`M${cx - r + thickness / 2 + 6} ${cy}L${cx} ${cy - 3.5}L${cx} ${cy + 3.5}Z`} className="fill-zinc-800 dark:fill-zinc-100" />
          </g>
        )}
        {needle && <circle cx={cx} cy={cy} r={6} className="fill-zinc-800 dark:fill-zinc-100" />}
        <text x={cx - r} y={cy + 16} textAnchor="middle" className="fill-zinc-500 text-[10px] tabular-nums">{valueFormat(min)}</text>
        <text x={cx + r} y={cy + 16} textAnchor="middle" className="fill-zinc-500 text-[10px] tabular-nums">{valueFormat(max)}</text>
      </svg>
      <p className="-mt-1 text-2xl font-semibold text-zinc-900 tabular-nums dark:text-white">{valueFormat(value)}</p>
      {(label || band?.label) && <p className="text-xs text-zinc-500 dark:text-zinc-400">{[label, band?.label].filter(Boolean).join(" · ")}</p>}
    </div>
  );
}

/* ─────────────────────────── Sankey ─────────────────────────── */

export interface SankeyChartProps {
  /** Stages; each one is placed in a column by its longest path from a source */
  nodes: SankeyNode[];
  /** Flows between two node ids; links to unknown ids, to the same node or without a positive value are left out */
  links: SankeyLink[];
  /** Height of the plot in px (default 320) */
  height?: number;
  /** Width of the node bars in px (default 12) */
  nodeWidth?: number;
  /** Turns an amount into text (default: compact, e.g. "4.2K") */
  valueFormat?: (v: number) => string;
  /** Accessible name; it is not drawn on the chart */
  title?: string;
  /** "loading", "empty" or "error" show a placeholder at the same height (default: "ready", or "empty" without flows) */
  status?: ChartStatus;
  /** Adds a Retry button to the "error" state and is called when it is clicked */
  onRetry?: () => void;
  /** Extra classes for the root element */
  className?: string;
}

/** Flows between stages: where money, users or energy go. Link width is the amount. Arrow keys walk the flows. */
export function SankeyChart({ nodes, links, height = 320, nodeWidth = 12, valueFormat = formatCompact, title, status, onRetry, className }: SankeyChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const name = (i: number) => nodes[i].label ?? nodes[i].id;
  // Room on the right for the last column's labels, so no label sits on top of another
  const right = Math.min(width * 0.3, 8 + 6.4 * Math.max(0, ...nodes.map((n) => (n.label ?? n.id).length + 6)));
  const lay = useMemo(() => sankeyLayout(nodes, links, Math.max(0, width - right), height, nodeWidth), [nodes, links, width, right, height, nodeWidth]);
  const color = (i: number) => nodes[i].color ?? CHART_COLORS[i % CHART_COLORS.length];
  const pct = (v: number, of: number) => `${of ? Math.round((v / of) * 100) : 0}%`;
  const cur = hover !== null ? lay.links[hover] : undefined;
  const live = cur ? `${name(cur.s)} to ${name(cur.t)}: ${valueFormat(cur.value)}, ${pct(cur.value, lay.val[cur.s])} of ${name(cur.s)}` : "";
  const top = [...lay.links].sort((a, b) => b.value - a.value).slice(0, 3);
  const summary = !lay.links.length ? "No data." : `${nodes.length} stages, ${lay.links.length} flows. Largest: ${top.map((l) => `${name(l.s)} to ${name(l.t)} ${valueFormat(l.value)}`).join(", ")}.`;
  const rows = lay.links.map((l) => ({ flow: `${name(l.s)} → ${name(l.t)}`, value: l.value }));
  return (
    <ChartFrame title={title} summary={summary} live={live} status={status ?? (lay.links.length ? "ready" : "empty")} height={height} onRetry={onRetry}
      table={<ChartDataTable data={rows} xKey="flow" series={[{ key: "value", label: "Value" }]} format={valueFormat} caption={title} />}
      onKeyDown={navKeys(lay.links.length, false, hover, setHover)} onBlur={() => setHover(null)} className={className}>
      <div ref={ref} className="relative w-full" style={{ height }} onPointerLeave={() => setHover(null)} aria-hidden>
        {width > 0 && (
          <svg width={width} height={height} className="overflow-visible">
            {lay.links.map((l, k) => {
              const x0 = lay.box[l.s].x + nodeWidth, x1 = lay.box[l.t].x, m = (x0 + x1) / 2;
              return <path key={k} d={`M${x0} ${l.y0}C${m} ${l.y0} ${m} ${l.y1} ${x1} ${l.y1}`} fill="none" stroke={color(l.s)} strokeWidth={Math.max(1, l.w)}
                strokeOpacity={hover === null ? 0.3 : hover === k ? 0.7 : 0.1} className="transition-[stroke-opacity]" onPointerEnter={() => setHover(k)} />;
            })}
            {nodes.map((_, i) => {
              const b = lay.box[i];
              return (
                <g key={i}>
                  <rect x={b.x} y={b.y} width={nodeWidth} height={b.h} rx={2} fill={color(i)} />
                  <text x={b.x + nodeWidth + 6} y={b.y + b.h / 2} dy="0.35em" paintOrder="stroke" strokeWidth={4} strokeLinejoin="round"
                    className="fill-zinc-800 stroke-white text-[11px] font-medium dark:fill-zinc-100 dark:stroke-zinc-950">{name(i)} <tspan className="fill-zinc-600 font-normal tabular-nums dark:fill-zinc-300">{valueFormat(lay.val[i])}</tspan></text>
                </g>
              );
            })}
          </svg>
        )}
        {cur && <Tooltip x={(lay.box[cur.s].x + lay.box[cur.t].x) / 2} width={width} title={`${name(cur.s)} → ${name(cur.t)}`} rows={[{ label: "Amount", value: valueFormat(cur.value), color: color(cur.s) }, { label: `Share of ${name(cur.s)}`, value: pct(cur.value, lay.val[cur.s]), color: color(cur.s) }]} />}
      </div>
    </ChartFrame>
  );
}

/* ─────────────────────────── Gantt ─────────────────────────── */

export interface GanttTask {
  /** Unique id, used by `dependsOn` */
  id: string;
  /** Name of the task */
  label: string;
  /** "2026-06-01" or a Date; the end day is included */
  start: string | Date;
  /** Last day of the task */
  end: string | Date;
  /** 0 to 1 */
  progress?: number;
  /** CSS color (default: the color of its `group`) */
  color?: string;
  /** Ids of tasks that must finish first (drawn as arrows) */
  dependsOn?: string[];
  /** A single-day marker (diamond) */
  milestone?: boolean;
  /** Tasks in one group share a colour */
  group?: string;
}
export interface GanttChartProps {
  /** Tasks, one per row in this order */
  tasks: GanttTask[];
  /** Height of each row in px (default 36) */
  rowHeight?: number;
  /** Width of the task name column in px (default 150) */
  labelWidth?: number;
  /** Day for the "Today" line and overdue check; false hides it */
  today?: string | Date | false;
  /** Locale of the dates (default: the one of the browser) */
  locale?: string;
  /** Accessible name; it is not drawn on the chart */
  title?: string;
  /** "loading", "empty" or "error" show a placeholder at the same height (default: "ready", or "empty" without tasks) */
  status?: ChartStatus;
  /** Adds a Retry button to the "error" state and is called when it is clicked */
  onRetry?: () => void;
  /** Extra classes for the root element */
  className?: string;
}

const DAY_MS = 86_400_000;
/** Whole UTC days since 1970, so a plan looks the same in every time zone */
export const ganttDay = (d: string | Date) => (typeof d === "string" ? Math.floor(Date.parse(d.length <= 10 ? `${d}T00:00:00Z` : d) / DAY_MS) : Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS));

/** Project plan on a time axis: bars with progress, milestones, dependency arrows and a today line. Arrow keys walk the tasks. */
export function GanttChart({ tasks, rowHeight = 36, labelWidth = 150, today = new Date(), locale, title, status, onRetry, className }: GanttChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const rows = tasks.map((t) => { const s = ganttDay(t.start); return { ...t, s, e: Math.max(s, ganttDay(t.end)) }; });
  const d0 = Math.min(...rows.map((r) => r.s)) - 1, d1 = Math.max(...rows.map((r) => r.e)) + 2, days = Math.max(1, d1 - d0);
  const tw = Math.max(width - labelWidth, days * 12, 200), px = tw / days, x = (d: number) => (d - d0) * px;
  const dayFmt = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", timeZone: "UTC" });
  const monFmt = new Intl.DateTimeFormat(locale, { month: "short", year: "2-digit", timeZone: "UTC" });
  const fmt = (d: number) => dayFmt.format(new Date(d * DAY_MS));
  const ticks: { d: number; label: string }[] = [];
  for (let d = d0; d <= d1; d++) {
    const date = new Date(d * DAY_MS);
    if (px >= 56 ? true : px * 7 >= 56 ? date.getUTCDay() === 1 : date.getUTCDate() === 1) ticks.push({ d, label: px * 7 >= 56 ? fmt(d) : monFmt.format(date) });
  }
  const groups = [...new Set(rows.map((r) => r.group ?? ""))];
  const color = (r: (typeof rows)[number]) => r.color ?? CHART_COLORS[groups.indexOf(r.group ?? "") % CHART_COLORS.length];
  const now = today === false ? null : ganttDay(today);
  const showNow = now !== null && now >= d0 && now <= d1;
  const head = showNow ? 40 : 28, h = head + rows.length * rowHeight;
  const byId = new Map(rows.map((r, i) => [r.id, i]));
  const pct = (r: (typeof rows)[number]) => Math.round(Math.min(1, Math.max(0, r.progress ?? 0)) * 100);
  const late = now === null ? [] : rows.filter((r) => r.e < now && pct(r) < 100);
  const cur = hover !== null ? rows[hover] : undefined;
  const after = (r: (typeof rows)[number]) => (r.dependsOn ?? []).filter((d) => byId.has(d)).map((d) => rows[byId.get(d)!].label);
  const live = cur ? `${cur.label}: ${cur.milestone ? fmt(cur.s) : `${fmt(cur.s)} to ${fmt(cur.e)}, ${cur.e - cur.s + 1} days, ${pct(cur)}% done`}${after(cur).length ? `, after ${after(cur).join(" and ")}` : ""}${late.includes(cur) ? ", overdue" : ""}` : "";
  const summary = !rows.length ? "No data." : `${rows.length} tasks from ${fmt(d0 + 1)} to ${fmt(d1 - 2)}. ${rows.filter((r) => pct(r) === 100).length} done${now !== null ? `, ${late.length} overdue` : ""}.`;
  const table = (
    <div className="sr-only"><table>
      {title && <caption>{title}</caption>}
      <thead><tr><th scope="col">Task</th><th scope="col">Start</th><th scope="col">End</th><th scope="col"><Tr>Done</Tr></th><th scope="col">After</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><th scope="row">{r.label}</th><td>{fmt(r.s)}</td><td>{fmt(r.e)}</td><td>{pct(r)}%</td><td>{after(r).join(", ")}</td></tr>)}</tbody>
    </table></div>
  );
  return (
    <ChartFrame title={title} summary={summary} live={live} status={status ?? (rows.length ? "ready" : "empty")} height={h} onRetry={onRetry} table={table}
      onKeyDown={navKeys(rows.length, false, hover, setHover)} onBlur={() => setHover(null)} className={className}>
      <div ref={ref} className="w-full overflow-x-auto" onPointerLeave={() => setHover(null)} aria-hidden>
        {width > 0 && (
          <div className="grid" style={{ gridTemplateColumns: `${labelWidth}px ${tw}px` }}>
            <div className="sticky start-0 z-[1] border-e border-zinc-200 bg-surface dark:border-zinc-800">
              <div style={{ height: head }} />
              {rows.map((r, i) => (
                <div key={r.id} onPointerEnter={() => setHover(i)} style={{ height: rowHeight }}
                  className={cn("flex items-center gap-2 truncate pe-3 text-xs text-zinc-700 dark:text-zinc-300", hover === i && "font-semibold text-zinc-900 dark:text-white")}>
                  <span className="size-2 shrink-0 rounded-full" style={{ background: color(r) }} /><span className="truncate">{r.label}</span>
                </div>
              ))}
            </div>
            <svg width={tw} height={h}>
              <defs><marker id={`${uid}a`} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L6 3L0 6Z" className="fill-zinc-400 dark:fill-zinc-500" /></marker></defs>
              {rows.map((_, i) => hover === i && <rect key={i} x={0} y={head + i * rowHeight} width={tw} height={rowHeight} className="fill-zinc-100 dark:fill-zinc-800/60" />)}
              {ticks.map((t) => (
                <g key={t.d}>
                  <line x1={x(t.d)} x2={x(t.d)} y1={head - 6} y2={h} className="stroke-zinc-200 dark:stroke-zinc-800" />
                  <text x={x(t.d) + 4} y={head - 10} className="fill-zinc-500 text-[10px] tabular-nums">{t.label}</text>
                </g>
              ))}
              {rows.map((r, i) => (r.dependsOn ?? []).filter((d) => byId.has(d)).map((d) => {
                const j = byId.get(d)!, p = rows[j], x0 = x(p.e + 1), y0 = head + j * rowHeight + rowHeight / 2, x1 = x(r.s) + (r.milestone ? px / 2 - 7 : 0), y1 = head + i * rowHeight + rowHeight / 2;
                const path = x1 - x0 >= 12 ? `M${x0} ${y0}H${x0 + 6}V${y1}H${x1 - 1}` : `M${x0} ${y0}H${x0 + 6}V${y1 - (y1 > y0 ? 1 : -1) * rowHeight / 2}H${x1 - 8}V${y1}H${x1 - 1}`;
                return <path key={`${r.id}-${d}`} d={path} fill="none" strokeWidth={1.25} markerEnd={`url(#${uid}a)`} className="stroke-zinc-400 dark:stroke-zinc-500" />;
              }))}
              {rows.map((r, i) => {
                const y = head + i * rowHeight, bh = Math.round(rowHeight * 0.56), by = y + (rowHeight - bh) / 2, c = color(r), w = Math.max(px, x(r.e + 1) - x(r.s)), p = pct(r);
                if (r.milestone) { const cx = x(r.s) + px / 2, cy = y + rowHeight / 2, k = bh * 0.42; return <path key={r.id} d={`M${cx} ${cy - k}L${cx + k} ${cy}L${cx} ${cy + k}L${cx - k} ${cy}Z`} fill={c} onPointerEnter={() => setHover(i)} className={cn(hover === i && "stroke-zinc-900 dark:stroke-white")} strokeWidth={2} />; }
                return (
                  <g key={r.id} onPointerEnter={() => setHover(i)}>
                    <rect x={x(r.s)} y={by} width={w} height={bh} rx={4} fill={c} fillOpacity={0.3} className={cn(hover === i && "stroke-zinc-900 dark:stroke-white", late.includes(r) && "stroke-red-500")} strokeWidth={late.includes(r) || hover === i ? 1.5 : 0} />
                    {p > 0 && <rect x={x(r.s)} y={by} width={(w * p) / 100} height={bh} rx={4} fill={c} />}
                    {w > 40 && <text x={x(r.s) + 6} y={by + bh / 2} dy="0.35em" paintOrder="stroke" strokeWidth={2.5} className="fill-zinc-900 stroke-white/80 text-[10px] font-semibold tabular-nums dark:fill-white dark:stroke-zinc-950/70">{p}%</text>}
                  </g>
                );
              })}
              {showNow && (
                <g>
                  <line x1={x(now!) + px / 2} x2={x(now!) + px / 2} y1={18} y2={h} strokeDasharray="3 3" className="stroke-red-500" strokeWidth={1.5} />
                  <rect x={x(now!) + px / 2 - 18} y={2} width={36} height={14} rx={7} className="fill-red-500" />
                  <text x={x(now!) + px / 2} y={12} textAnchor="middle" className="fill-white text-[9px] font-semibold"><Tr>Today</Tr></text>
                </g>
              )}
            </svg>
          </div>
        )}
      </div>
    </ChartFrame>
  );
}
