import { Children, createContext, isValidElement, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactElement, type ReactNode } from "react";
import { Tr } from "../utils/i18n";
import { createRoot } from "react-dom/client";
import { cn } from "../utils/cn";
import { Icon, type IconName } from "../dashboard/icons";

/* Display & navigation: Calendar, Carousel, QRCode, Statistic, Countdown, Timeline, Watermark, Masonry,
   Splitter, Anchor, Menu, FloatButton, Affix, notification, Layout (Header / Sider / Content / Footer). */

const card = "rounded-[calc(var(--ui-radius)+2px)] border border-[var(--ui-border)] bg-[var(--ui-surface)]";
const iconBtn = "flex size-8 items-center justify-center rounded-[var(--ui-radius)] text-[var(--ui-muted)] transition hover:bg-[var(--ui-surface-raised)] hover:text-[var(--ui-heading)]";

/* ───────────────────────── Calendar ───────────────────────── */

export interface CalendarProps {
  value?: Date;
  defaultValue?: Date;
  onSelect?: (date: Date) => void;
  /** Extra content inside each day cell (events, badges) */
  cellRender?: (date: Date) => ReactNode;
  /** Full page grid (default) or a compact card */
  fullscreen?: boolean;
  disabledDate?: (date: Date) => boolean;
  className?: string;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Month calendar like antd's Calendar: pick a day, render events in cells */
export function Calendar({ value, defaultValue, onSelect, cellRender, fullscreen = true, disabledDate, className }: CalendarProps) {
  const [inner, setInner] = useState(() => value ?? defaultValue ?? new Date());
  const selected = value ?? inner;
  const [view, setView] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1));
  const today = new Date();
  const days = useMemo(() => {
    const start = new Date(view);
    start.setDate(1 - ((view.getDay() + 6) % 7)); // weeks start on Monday
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [view]);
  const move = (n: number) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1));
  const pick = (d: Date) => {
    if (disabledDate?.(d)) return;
    setInner(d);
    if (d.getMonth() !== view.getMonth()) setView(new Date(d.getFullYear(), d.getMonth(), 1));
    onSelect?.(d);
  };

  return (
    <div className={cn(card, "p-3", !fullscreen && "max-w-80", className)}>
      <div className="mb-2 flex items-center gap-1">
        <span className="me-auto px-1 font-semibold text-[var(--ui-heading)]">{MONTHS[view.getMonth()]} {view.getFullYear()}</span>
        <button type="button" aria-label="Previous month" onClick={() => move(-1)} className={iconBtn}><Icon name="chevronLeft" size={16} /></button>
        <button type="button" onClick={() => { const t = new Date(); setView(new Date(t.getFullYear(), t.getMonth(), 1)); pick(t); }} className="rounded-[var(--ui-radius)] px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10"><Tr>Today</Tr></button>
        <button type="button" aria-label="Next month" onClick={() => move(1)} className={iconBtn}><Icon name="chevronRight" size={16} /></button>
      </div>
      <div className="grid grid-cols-7 text-sm">
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <div key={d} className={cn("pb-1 text-xs font-medium text-[var(--ui-muted)]", fullscreen ? "pe-2 text-end" : "text-center")}>{d}</div>)}
        {days.map((d) => {
          const out = d.getMonth() !== view.getMonth(), sel = sameDay(d, selected), now = sameDay(d, today), off = disabledDate?.(d);
          return fullscreen ? (
            <button type="button" aria-pressed={sel} key={d.toISOString()} onClick={() => pick(d)} disabled={off}
              className={cn("m-0.5 flex min-h-20 flex-col border-t-2 p-1.5 text-start transition", sel ? "border-primary bg-primary/10" : now ? "border-primary/50" : "border-[var(--ui-border)] hover:bg-[var(--ui-surface-raised)]", out && "opacity-40", off && "cursor-not-allowed opacity-30")}>
              <span className={cn("self-end text-xs", sel && "font-semibold text-primary")}>{d.getDate()}</span>
              <div className="mt-1 w-full min-w-0 text-xs">{cellRender?.(d)}</div>
            </button>
          ) : (
            <button type="button" aria-pressed={sel} key={d.toISOString()} onClick={() => pick(d)} disabled={off}
              className={cn("m-0.5 flex h-8 items-center justify-center rounded-[var(--ui-radius)] transition", sel ? "bg-primary text-white" : now ? "ring-1 ring-primary ring-inset" : "hover:bg-[var(--ui-surface-raised)]", out && !sel && "opacity-40", off && "cursor-not-allowed opacity-30")}>
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────────────────── Carousel ───────────────────────── */

export interface CarouselProps {
  children: ReactNode;
  autoplay?: boolean;
  /** Milliseconds per slide when autoplaying */
  interval?: number;
  effect?: "slide" | "fade";
  dots?: boolean;
  dotPosition?: "bottom" | "top";
  arrows?: boolean;
  height?: number | string;
  afterChange?: (index: number) => void;
  className?: string;
}

/** Slide or fade between children, with dots, arrows, autoplay and swipe */
export function Carousel({ children, autoplay = false, interval = 3000, effect = "slide", dots = true, dotPosition = "bottom", arrows = true, height = 220, afterChange, className }: CarouselProps) {
  const slides = Children.toArray(children);
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const startX = useRef<number | null>(null);
  const go = (n: number) => { const next = (n + slides.length) % slides.length; setI(next); afterChange?.(next); };
  useEffect(() => {
    if (!autoplay || hover || slides.length < 2) return;
    const t = setTimeout(() => go(i + 1), interval);
    return () => clearTimeout(t);
  });

  return (
    <div className={cn("group relative overflow-hidden rounded-[calc(var(--ui-radius)+2px)]", className)} style={{ height }} aria-roledescription="carousel"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onPointerDown={(e) => { startX.current = e.clientX; }}
      onPointerUp={(e) => { if (startX.current !== null && Math.abs(e.clientX - startX.current) > 40) go(i + (e.clientX < startX.current ? 1 : -1)); startX.current = null; }}>
      {effect === "slide" ? (
        <div className="flex h-full transition-transform duration-500 ease-out" style={{ transform: `translateX(-${i * 100}%)` }}>
          {slides.map((s, k) => <div key={k} aria-hidden={k !== i} className="h-full w-full shrink-0">{s}</div>)}
        </div>
      ) : slides.map((s, k) => <div key={k} aria-hidden={k !== i} className={cn("absolute inset-0 transition-opacity duration-500", k === i ? "opacity-100" : "pointer-events-none opacity-0")}>{s}</div>)}
      {arrows && slides.length > 1 && (["prev", "next"] as const).map((d) => (
        <button key={d} type="button" aria-label={d === "prev" ? "Previous slide" : "Next slide"} onClick={() => go(i + (d === "prev" ? -1 : 1))}
          className={cn("absolute top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white opacity-0 backdrop-blur transition group-hover:opacity-100 hover:bg-black/50", d === "prev" ? "start-3" : "end-3")}>
          <Icon name={d === "prev" ? "chevronLeft" : "chevronRight"} size={16} />
        </button>
      ))}
      {dots && slides.length > 1 && (
        <div className={cn("absolute inset-x-0 flex justify-center gap-1.5", dotPosition === "top" ? "top-3" : "bottom-3")}>
          {slides.map((_, k) => <button key={k} type="button" aria-label={`Slide ${k + 1}`} aria-current={k === i} onClick={() => go(k)} className={cn("h-1.5 rounded-full bg-white transition-all", k === i ? "w-6" : "w-3 opacity-50 hover:opacity-80")} />)}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── QRCode ───────────────────────── */

// Compact QR encoder (byte mode, error level M, versions 1–10, up to ~213 bytes), after Nayuki's reference design.
const ECC_PER_BLOCK = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const ECC_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const gfMul = (x: number, y: number) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z; };
const rawModules = (v: number) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
const dataCodewords = (v: number) => Math.floor(rawModules(v) / 8) - ECC_PER_BLOCK[v] * ECC_BLOCKS[v];

function rsRemainder(data: number[], degree: number) {
  const div = new Array(degree).fill(0); div[degree - 1] = 1;
  for (let i = 0, root = 1; i < degree; i++) { for (let j = 0; j < degree; j++) { div[j] = gfMul(div[j], root); if (j + 1 < degree) div[j] ^= div[j + 1]; } root = gfMul(root, 2); }
  const res = new Array(degree).fill(0);
  for (const b of data) { const f = b ^ res.shift()!; res.push(0); div.forEach((c, i) => { res[i] ^= gfMul(c, f); }); }
  return res;
}

/** Encode text into a QR module matrix (true = dark). Returns null when the text is too long. */
export function encodeQR(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  let ver = 1;
  while (ver <= 10 && 4 + (ver < 10 ? 8 : 16) + bytes.length * 8 > dataCodewords(ver) * 8) ver++;
  if (ver > 10) return null;
  const cap = dataCodewords(ver) * 8;
  const bits: number[] = [];
  const put = (val: number, len: number) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, cap - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));

  // Split into blocks, add error correction, interleave
  const nb = ECC_BLOCKS[ver], ecc = ECC_PER_BLOCK[ver], raw = Math.floor(rawModules(ver) / 8);
  const short = nb - (raw % nb), shortLen = Math.floor(raw / nb);
  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = data.slice(k, k + shortLen - ecc + (i < short ? 0 : 1)); k += d.length;
    const e = rsRemainder(d, ecc);
    if (i < short) d.push(0);
    blocks.push(d.concat(e));
  }
  const words: number[] = [];
  for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - ecc || j >= short) words.push(b[i]); });

  const size = ver * 4 + 17;
  const m = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const fn = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const set = (x: number, y: number, dark: boolean) => { m[y][x] = dark; fn[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
    if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
  }
  if (ver > 1) {
    const n = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2, pos = [6];
    for (let p = size - 7; pos.length < n; p -= step) pos.splice(1, 0, p);
    pos.forEach((a, i) => pos.forEach((b, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
  }
  const format = (mask: number) => {
    const d = mask; // error level M has format bits 00
    let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, bit = (i: number) => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  format(0);
  if (ver >= 7) {
    let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (ver << 12) | r;
    for (let i = 0; i < 18; i++) { const dark = ((b >>> i) & 1) === 1, a = size - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, dark); set(c, a, dark); }
  }
  let bi = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - v : v;
      if (!fn[y][x] && bi < words.length * 8) { m[y][x] = ((words[bi >>> 3] >>> (7 - (bi & 7))) & 1) === 1; bi++; }
    }
  }

  // Try all 8 masks and keep the one with the lowest penalty (runs, 2×2 blocks, dark balance)
  const masks = [
    (x: number, y: number) => (x + y) % 2 === 0, (_: number, y: number) => y % 2 === 0, (x: number) => x % 3 === 0,
    (x: number, y: number) => (x + y) % 3 === 0, (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3) === 0, (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];
  const apply = (k: number) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && masks[k](x, y)) m[y][x] = !m[y][x]; };
  const penalty = () => {
    let p = 0, dark = 0;
    for (let y = 0; y < size; y++) for (const horiz of [true, false]) {
      let run = 1;
      for (let x = 1; x <= size; x++) {
        const same = x < size && (horiz ? m[y][x] === m[y][x - 1] : m[x][y] === m[x - 1][y]);
        if (same) run++; else { if (run >= 5) p += run - 2; run = 1; }
      }
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (m[y][x]) dark++;
      if (x < size - 1 && y < size - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
    }
    return p + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
  };
  let best = 0, bestP = Infinity;
  for (let k = 0; k < 8; k++) { apply(k); format(k); const p = penalty(); if (p < bestP) { bestP = p; best = k; } apply(k); }
  apply(best); format(best);
  return m;
}

export interface QRCodeProps {
  value: string;
  size?: number;
  color?: string;
  bgColor?: string;
  /** Image or icon drawn in the middle */
  icon?: ReactNode;
  bordered?: boolean;
  status?: "active" | "loading" | "expired";
  onRefresh?: () => void;
  className?: string;
}

/** QR code rendered as crisp SVG, no dependency */
export function QRCode({ value, size = 160, color = "currentColor", bgColor = "transparent", icon, bordered = true, status = "active", onRefresh, className }: QRCodeProps) {
  const matrix = useMemo(() => encodeQR(value), [value]);
  const n = matrix?.length ?? 21;
  const path = useMemo(() => matrix?.flatMap((row, y) => row.map((d, x) => (d ? `M${x + 2} ${y + 2}h1v1h-1z` : ""))).join("") ?? "", [matrix]);
  return (
    <div className={cn("relative inline-flex p-2 text-[var(--ui-heading)]", bordered && card, className)} style={{ background: bordered ? undefined : bgColor }}>
      <svg role="img" aria-label={`QR code: ${value}`} width={size} height={size} viewBox={`0 0 ${n + 4} ${n + 4}`} shapeRendering="crispEdges">
        <rect width={n + 4} height={n + 4} fill={bgColor} />
        <path d={path} fill={color} />
      </svg>
      {icon && <span className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md bg-[var(--ui-surface)] p-1" style={{ width: size / 4.5, height: size / 4.5 }}>{icon}</span>}
      {!matrix && <span className="absolute inset-0 flex items-center justify-center p-3 text-center text-xs text-red-500">Text too long for a QR code</span>}
      {status !== "active" && (
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[inherit] bg-[var(--ui-surface)]/90 text-sm">
          {status === "loading" ? <span className="size-6 animate-spin rounded-full border-2 border-primary/25 border-t-primary" /> : (
            <>
              <span className="text-[var(--ui-muted)]">QR code expired</span>
              <button type="button" onClick={onRefresh} className="flex items-center gap-1 font-medium text-primary"><Icon name="refresh" size={14} />Refresh</button>
            </>
          )}
        </span>
      )}
    </div>
  );
}

/* ───────────────────────── Statistic & Countdown ───────────────────────── */

export interface StatisticProps {
  title?: ReactNode;
  value: number | string;
  precision?: number;
  prefix?: ReactNode;
  suffix?: ReactNode;
  groupSeparator?: string;
  loading?: boolean;
  valueStyle?: CSSProperties;
  className?: string;
}

const formatNum = (v: number | string, precision?: number, sep = ",") => {
  if (typeof v === "string") return v;
  const [int, dec] = (precision === undefined ? String(v) : v.toFixed(precision)).split(".");
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, sep) + (dec ? `.${dec}` : "");
};

/** A labelled number: revenue, users, uptime */
export function Statistic({ title, value, precision, prefix, suffix, groupSeparator = ",", loading, valueStyle, className }: StatisticProps) {
  return (
    <div className={className}>
      {title && <div className="mb-1 text-sm text-[var(--ui-muted)]">{title}</div>}
      {loading ? <div className="h-8 w-32 animate-pulse rounded bg-[var(--ui-surface-raised)]" /> : (
        <div className="flex flex-wrap items-baseline gap-1 text-2xl font-semibold wrap-anywhere text-[var(--ui-heading)] tabular-nums" style={valueStyle}>
          {prefix && <span className="flex items-center text-xl">{prefix}</span>}
          <span>{formatNum(value, precision, groupSeparator)}</span>
          {suffix && <span className="text-base font-medium">{suffix}</span>}
        </div>
      )}
    </div>
  );
}

export interface CountdownProps extends Omit<StatisticProps, "value" | "precision"> {
  /** Target time (timestamp in ms or Date) */
  value: number | Date;
  /** Tokens: D, HH, mm, ss, SSS */
  format?: string;
  onFinish?: () => void;
}

/** Live countdown to a deadline */
export function Countdown({ value, format = "HH:mm:ss", onFinish, ...rest }: CountdownProps) {
  const target = +value;
  const [now, setNow] = useState(() => Date.now());
  const done = useRef(false);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), format.includes("SSS") ? 50 : 1000);
    return () => clearInterval(t);
  }, [format]);
  const left = Math.max(0, target - now);
  useEffect(() => { if (left === 0 && !done.current) { done.current = true; onFinish?.(); } }, [left, onFinish]);
  const pad = (n: number, l = 2) => String(Math.floor(n)).padStart(l, "0");
  const hasD = format.includes("D");
  const text = format
    .replace("D", pad(left / 86_400_000, 1))
    .replace("HH", pad(hasD ? (left / 3_600_000) % 24 : left / 3_600_000))
    .replace("mm", pad((left / 60_000) % 60))
    .replace("ss", pad((left / 1000) % 60))
    .replace("SSS", pad(left % 1000, 3));
  return <Statistic {...rest} value={text} />;
}

/* ───────────────────────── Timeline ───────────────────────── */

export interface TimelineItem {
  children: ReactNode;
  /** Text on the opposite side (alternate mode) or above */
  label?: ReactNode;
  color?: "blue" | "green" | "red" | "gray" | "orange" | string;
  /** Custom dot, e.g. an icon */
  dot?: ReactNode;
}
export interface TimelineProps {
  items: TimelineItem[];
  mode?: "left" | "right" | "alternate";
  /** Show a trailing "in progress" item */
  pending?: ReactNode;
  reverse?: boolean;
  className?: string;
}

const DOT: Record<string, string> = { blue: "var(--ui-primary, #155dfc)", green: "#10b981", red: "#ef4444", gray: "#a1a1aa", orange: "#f59e0b" };

/** Vertical sequence of events */
export function Timeline({ items, mode = "left", pending, reverse, className }: TimelineProps) {
  const list: (TimelineItem & { pending?: boolean })[] = [...items, ...(pending ? [{ children: pending, color: "gray", pending: true }] : [])];
  if (reverse) list.reverse();
  return (
    <ol className={cn("text-sm", className)}>
      {list.map((it, i) => {
        const right = mode === "right" || (mode === "alternate" && i % 2 === 1);
        const c = DOT[it.color ?? "blue"] ?? it.color;
        const body = <div className={cn("pb-6", right && "text-end")}>{mode !== "alternate" && it.label && <div className="mb-0.5 text-xs text-[var(--ui-muted)]">{it.label}</div>}<div className="text-[var(--ui-heading)]">{it.children}</div></div>;
        const side = <div className={cn("pb-6 text-[var(--ui-muted)]", !right && "text-end")}>{it.label}</div>;
        const rail = (
          <div className="relative flex w-5 shrink-0 justify-center">
            {i < list.length - 1 && <span className={cn("absolute top-4 bottom-0 w-0.5", it.pending ? "border-s-2 border-dashed border-[var(--ui-border)]" : "bg-[var(--ui-border)]")} />}
            {it.dot ? <span className="relative mt-0.5 flex bg-[var(--ui-surface)]" style={{ color: c }}>{it.dot}</span>
              : it.pending ? <span className="relative mt-1 size-2.5 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
              : <span className="relative mt-1 size-2.5 rounded-full border-2 bg-[var(--ui-surface)]" style={{ borderColor: c }} />}
          </div>
        );
        return (
          <li key={i} className="flex gap-3">
            {mode === "alternate" ? <><div className="flex-1">{right ? side : body}</div>{rail}<div className="flex-1">{right ? body : side}</div></>
              : mode === "right" ? <><div className="flex-1">{body}</div>{rail}</> : <>{rail}<div className="flex-1">{body}</div></>}
          </li>
        );
      })}
    </ol>
  );
}

/* ───────────────────────── Watermark ───────────────────────── */

export interface WatermarkProps {
  content: string | string[];
  children?: ReactNode;
  /** Space between marks [x, y] */
  gap?: [number, number];
  rotate?: number;
  fontSize?: number;
  color?: string;
  className?: string;
}

/** Repeating text watermark over its children (SVG pattern, works with SSR) */
export function Watermark({ content, children, gap = [100, 100], rotate = -22, fontSize = 14, color = "rgba(0,0,0,.12)", className }: WatermarkProps) {
  const lines = Array.isArray(content) ? content : [content];
  const w = Math.max(...lines.map((l) => l.length)) * fontSize * 0.6 + gap[0];
  const h = lines.length * fontSize * 1.4 + gap[1];
  const esc = (s: string) => s.replace(/[<>&"]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[ch]!);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><g transform="rotate(${rotate} ${w / 2} ${h / 2})" fill="${color}" font-family="sans-serif" font-size="${fontSize}" text-anchor="middle">${lines.map((l, i) => `<text x="${w / 2}" y="${h / 2 + (i - (lines.length - 1) / 2) * fontSize * 1.4}">${esc(l)}</text>`).join("")}</g></svg>`;
  return (
    <div className={cn("relative", className)}>
      {children}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-10" style={{ backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")` }} />
    </div>
  );
}

/* ───────────────────────── Masonry ───────────────────────── */

export interface MasonryProps {
  children: ReactNode;
  columns?: number;
  gap?: number;
  className?: string;
}

/** Pinterest-style columns of uneven items */
export function Masonry({ children, columns = 3, gap = 12, className }: MasonryProps) {
  return (
    <div className={className} style={{ columnCount: columns, columnGap: gap }}>
      {Children.toArray(children).map((c, i) => <div key={i} style={{ breakInside: "avoid", marginBottom: gap }}>{c}</div>)}
    </div>
  );
}

/* ───────────────────────── Splitter ───────────────────────── */

export interface SplitterProps {
  children: ReactNode;
  layout?: "horizontal" | "vertical";
  /** Starting sizes in percent, one per panel */
  defaultSizes?: number[];
  /** Smallest panel size in percent */
  min?: number;
  onResize?: (sizes: number[]) => void;
  height?: number | string;
  className?: string;
}

/** Resizable panels with draggable dividers (keyboard: arrow keys on a divider) */
export function Splitter({ children, layout = "horizontal", defaultSizes, min = 10, onResize, height = 260, className }: SplitterProps) {
  const panels = Children.toArray(children);
  const [sizes, setSizes] = useState(() => defaultSizes ?? panels.map(() => 100 / panels.length));
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ i: number; start: number; sizes: number[] } | null>(null);
  const vert = layout === "vertical";
  const resize = (i: number, delta: number, base = sizes) => {
    const a = base[i] + delta, b = base[i + 1] - delta;
    if (a < min || b < min) return;
    const next = base.map((s, k) => (k === i ? a : k === i + 1 ? b : s));
    setSizes(next); onResize?.(next);
  };
  const move = (e: RPointerEvent) => {
    if (!drag.current || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const delta = (((vert ? e.clientY : e.clientX) - drag.current.start) / (vert ? r.height : r.width)) * 100;
    resize(drag.current.i, delta, drag.current.sizes);
  };
  return (
    <div ref={box} className={cn("flex overflow-hidden", card, vert && "flex-col", className)} style={{ height }}>
      {panels.map((p, i) => (
        <div key={i} className="contents">
          <div className="min-h-0 min-w-0 overflow-auto" style={{ flexBasis: `${sizes[i]}%`, flexGrow: 0, flexShrink: 0 }}>{p}</div>
          {i < panels.length - 1 && (
            <div role="separator" tabIndex={0} aria-orientation={vert ? "horizontal" : "vertical"} aria-valuenow={Math.round(sizes[i])}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { i, start: vert ? e.clientY : e.clientX, sizes }; }}
              onPointerMove={move} onPointerUp={() => { drag.current = null; }}
              onKeyDown={(e) => { const k = vert ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"]; if (k.includes(e.key)) { e.preventDefault(); resize(i, e.key === k[0] ? -2 : 2); } }}
              className={cn("group relative z-10 flex shrink-0 items-center justify-center bg-[var(--ui-border)] outline-none transition hover:bg-primary focus-visible:bg-primary", vert ? "h-px w-full cursor-row-resize" : "h-full w-px cursor-col-resize")}>
              <span className={cn("absolute", vert ? "inset-x-0 -inset-y-1.5" : "inset-y-0 -inset-x-1.5")} />
              <span className={cn("absolute rounded-full bg-[var(--ui-surface)] ring-1 ring-[var(--ui-border)] group-hover:ring-primary", vert ? "h-1.5 w-6" : "h-6 w-1.5")} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ───────────────────────── Anchor ───────────────────────── */

export interface AnchorItem { key: string; href: string; title: ReactNode; children?: AnchorItem[] }
export interface AnchorProps {
  items: AnchorItem[];
  direction?: "vertical" | "horizontal";
  /** Pixels from the top where a section counts as active */
  offset?: number;
  onChange?: (href: string) => void;
  className?: string;
}

/** In-page table of contents that highlights the section in view */
export function Anchor({ items, direction = "vertical", offset = 80, onChange, className }: AnchorProps) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(items[0]?.href ?? "");
  const flat = useMemo(() => { const out: AnchorItem[] = []; const walk = (l: AnchorItem[]) => l.forEach((it) => { out.push(it); if (it.children) walk(it.children); }); walk(items); return out; }, [items]);
  useEffect(() => {
    const doc = root.current?.ownerDocument; const win = doc?.defaultView;
    if (!doc || !win) return;
    const onScroll = () => {
      let cur = flat[0]?.href ?? "";
      for (const it of flat) { const el = doc.getElementById(it.href.slice(1)); if (el && el.getBoundingClientRect().top - offset <= 0) cur = it.href; }
      setActive((a) => { if (a !== cur) onChange?.(cur); return cur; });
    };
    win.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => win.removeEventListener("scroll", onScroll, { capture: true });
  }, [flat, offset, onChange]);
  const go = (href: string) => { root.current?.ownerDocument.getElementById(href.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }); setActive(href); onChange?.(href); };
  const render = (list: AnchorItem[], depth: number): ReactNode => list.map((it) => (
    <li key={it.key}>
      <a href={it.href} onClick={(e) => { e.preventDefault(); go(it.href); }} aria-current={active === it.href ? "location" : undefined}
        className={cn("block py-1 text-sm transition", direction === "vertical" && "-ms-px border-s-2 pe-2", active === it.href ? "border-primary font-medium text-primary" : "border-transparent text-[var(--ui-muted)] hover:text-[var(--ui-heading)]")}
        style={direction === "vertical" ? { paddingLeft: 12 + depth * 12 } : undefined}>{it.title}</a>
      {it.children && direction === "vertical" && <ul>{render(it.children, depth + 1)}</ul>}
    </li>
  ));
  return (
    <nav ref={root} aria-label="On this page" className={className}>
      <ul className={cn(direction === "vertical" ? "border-s border-[var(--ui-border)]" : "flex gap-5 border-b border-[var(--ui-border)]")}>{render(items, 0)}</ul>
    </nav>
  );
}

/* ───────────────────────── Menu ───────────────────────── */

export interface MenuNode {
  key: string;
  label?: ReactNode;
  icon?: IconName;
  children?: MenuNode[];
  /** "group" shows a heading over its children; "divider" draws a line */
  type?: "group" | "divider";
  disabled?: boolean;
  danger?: boolean;
}
export interface MenuProps {
  items: MenuNode[];
  mode?: "inline" | "vertical" | "horizontal";
  theme?: "light" | "dark";
  selectedKeys?: string[];
  defaultSelectedKeys?: string[];
  defaultOpenKeys?: string[];
  /** Icon-only rail (inline mode) */
  inlineCollapsed?: boolean;
  onClick?: (info: { key: string }) => void;
  className?: string;
}

/** Navigation menu: inline (sidebar), vertical (fly-out) or horizontal (top bar) */
export function Menu({ items, mode = "inline", theme = "light", selectedKeys, defaultSelectedKeys = [], defaultOpenKeys = [], inlineCollapsed: collapsedProp, onClick, className }: MenuProps) {
  const inSider = useContext(SiderCollapsed);
  const inlineCollapsed = collapsedProp ?? (mode !== "horizontal" && inSider);
  // Icon rail: the sub-menu is placed against the window, so a scrolling or clipped Sider doesn't cut it off
  const [at, setAt] = useState<CSSProperties>();
  const place = (el: HTMLElement) => { const r = el.getBoundingClientRect(), w = el.ownerDocument.documentElement.clientWidth; setAt(getComputedStyle(el).direction === "rtl" ? { position: "fixed", top: r.top, right: w - r.left, left: "auto" } : { position: "fixed", top: r.top, left: r.right, right: "auto" }); };
  const [selInner, setSel] = useState(defaultSelectedKeys);
  const sel = selectedKeys ?? selInner;
  const [open, setOpen] = useState<string[]>(defaultOpenKeys);
  const [hover, setHover] = useState<string | null>(null);
  const dark = theme === "dark";
  const contains = (n: MenuNode): boolean => sel.includes(n.key) || !!n.children?.some(contains);
  const pick = (k: string) => { setSel([k]); onClick?.({ key: k }); if (mode !== "inline") setHover(null); };
  const row = (on: boolean, n: MenuNode) => cn("flex w-full items-center gap-2.5 rounded-[var(--ui-radius)] px-3 text-sm whitespace-nowrap transition",
    mode === "horizontal" ? "h-12 rounded-none border-b-2" : "h-9",
    n.disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer",
    n.danger ? "text-red-500" : on ? (dark ? "bg-primary text-white" : "bg-primary/10 font-medium text-primary") : dark ? "text-zinc-300 hover:bg-white/10 hover:text-white" : "text-[var(--ui-text)] hover:bg-[var(--ui-surface-raised)]",
    mode === "horizontal" && (on ? "border-primary bg-transparent! text-primary" : "border-transparent hover:bg-transparent! hover:text-primary"),
    inlineCollapsed && "justify-center px-0");

  const render = (list: MenuNode[], depth: number, popup = false): ReactNode => list.map((n) => {
    if (n.type === "divider") return <li key={n.key} role="separator" className={cn("my-1 h-px", dark ? "bg-white/10" : "bg-[var(--ui-border)]")} />;
    if (n.type === "group") return (
      <li key={n.key} role="presentation">
        {!inlineCollapsed && <div className={cn("px-3 pt-3 pb-1 text-xs", dark ? "text-zinc-500" : "text-[var(--ui-muted)]")}>{n.label}</div>}
        <ul role="group">{render(n.children ?? [], depth, popup)}</ul>
      </li>
    );
    const pad = mode === "inline" && !inlineCollapsed ? { paddingLeft: 12 + depth * 16 } : undefined;
    const label = <>{n.icon && <Icon name={n.icon} size={16} />}{!(inlineCollapsed && depth === 0 && n.icon) && <span className="flex-1 truncate text-start">{n.label}</span>}</>;
    if (!n.children) return (
      <li key={n.key} role="none">
        <button type="button" role="menuitem" disabled={n.disabled} aria-current={sel.includes(n.key) ? "page" : undefined} title={inlineCollapsed ? String(n.label ?? "") : undefined}
          onClick={() => pick(n.key)} className={row(sel.includes(n.key), n)} style={pad}>{label}</button>
      </li>
    );
    const inline = mode === "inline" && !inlineCollapsed && !popup;
    const isOpen = inline ? open.includes(n.key) : hover === n.key;
    const sub = contains(n);
    return (
      <li key={n.key} role="none" className="relative" onMouseEnter={(e) => { if (inline) return; if (inlineCollapsed && depth === 0) place(e.currentTarget); setHover(n.key); }} onMouseLeave={() => !inline && setHover(null)}>
        <button type="button" role="menuitem" aria-haspopup aria-expanded={isOpen} disabled={n.disabled}
          aria-label={inlineCollapsed && depth === 0 ? String(n.label ?? "") : undefined} onClick={(e) => inline ? setOpen((o) => (o.includes(n.key) ? o.filter((k) => k !== n.key) : [...o, n.key])) : (inlineCollapsed && depth === 0 && place(e.currentTarget.parentElement!), setHover(isOpen ? null : n.key))}
          className={cn(row(mode === "horizontal" && sub, n), sub && mode !== "horizontal" && (dark ? "text-white" : "text-primary"))} style={pad}>
          {label}
          {!(inlineCollapsed && depth === 0) && <Icon name={inline ? "chevronDown" : mode === "horizontal" && depth === 0 ? "chevronDown" : "chevronRight"} size={14} className={cn("opacity-60 transition", inline && isOpen && "rotate-180")} />}
        </button>
        {inline ? (
          <div className={cn("grid transition-all duration-200", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}><ul role="menu" className="overflow-hidden">{render(n.children, depth + 1)}</ul></div>
        ) : isOpen && (
          <ul role="menu" style={inlineCollapsed && depth === 0 ? at : undefined} className={cn("absolute z-50 min-w-44 rounded-[var(--ui-radius)] border p-1 shadow-lg animate-[ui-fade-in_.12s_ease-out]", dark ? "border-white/10 bg-zinc-900" : "border-[var(--ui-border)] bg-[var(--ui-surface)]",
            mode === "horizontal" && depth === 0 ? "top-full start-0" : inlineCollapsed && depth === 0 ? "" : "top-0 start-full ms-1")}>{render(n.children, depth + 1, true)}</ul>
        )}
      </li>
    );
  });

  return (
    <nav className={cn(dark ? "bg-zinc-950" : "bg-[var(--ui-surface)]", mode === "horizontal" ? "border-b border-[var(--ui-border)] px-2" : "p-1.5", inlineCollapsed && "mx-auto w-14", className)}>
      <ul role="menubar" aria-orientation={mode === "horizontal" ? "horizontal" : "vertical"} className={cn(mode === "horizontal" ? "flex flex-wrap" : "flex flex-col gap-0.5")}>{render(items, 0)}</ul>
    </nav>
  );
}

/* ───────────────────────── FloatButton ───────────────────────── */

export interface FloatButtonProps {
  icon?: IconName;
  description?: ReactNode;
  tooltip?: string;
  type?: "default" | "primary";
  shape?: "circle" | "square";
  /** Number badge, or true for a dot */
  badge?: number | boolean;
  onClick?: () => void;
  /** Fixed to the viewport corner (default) or placed inline */
  fixed?: boolean;
  style?: CSSProperties;
  className?: string;
}

const fabCls = (type: string, shape: string) => cn("relative flex size-11 flex-col items-center justify-center gap-0.5 border shadow-lg transition hover:shadow-xl active:scale-95",
  shape === "circle" ? "rounded-full" : "rounded-[calc(var(--ui-radius)+2px)]",
  type === "primary" ? "border-primary bg-primary text-white hover:brightness-110" : "border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-heading)] hover:bg-[var(--ui-surface-raised)]");

/** Floating action button */
export function FloatButton({ icon = "plus", description, tooltip, type = "default", shape = "circle", badge, onClick, fixed = true, style, className }: FloatButtonProps) {
  return (
    <button type="button" aria-label={tooltip ?? (typeof description === "string" ? description : icon)} title={tooltip} onClick={onClick}
      className={cn(fabCls(type, shape), description !== undefined && "h-12 w-12", fixed && "fixed end-6 bottom-6 z-40", className)} style={style}>
      <Icon name={icon} size={description !== undefined ? 16 : 18} />
      {description !== undefined && <span className="text-[10px] leading-none">{description}</span>}
      {badge !== undefined && badge !== false && (
        <span className={cn("absolute -top-1 -end-1 flex items-center justify-center rounded-full bg-red-500 text-[10px] font-semibold text-white ring-2 ring-[var(--ui-surface)]", badge === true ? "size-2.5" : "h-4 min-w-4 px-1")}>{badge === true ? "" : badge}</span>
      )}
    </button>
  );
}

export interface FloatButtonGroupProps {
  children: ReactNode;
  /** With a trigger the group opens from a main button; without, all buttons are always shown */
  trigger?: "click" | "hover";
  icon?: IconName;
  type?: "default" | "primary";
  shape?: "circle" | "square";
  fixed?: boolean;
  className?: string;
}

/** A stack of float buttons, optionally behind a main button */
FloatButton.Group = function FloatButtonGroup({ children, trigger, icon = "plus", type = "primary", shape = "circle", fixed = true, className }: FloatButtonGroupProps) {
  const [open, setOpen] = useState(false);
  const items = Children.map(children, (c) => (isValidElement(c) ? <c.type {...(c.props as object)} fixed={false} shape={shape} /> : c));
  const show = !trigger || open;
  return (
    <div className={cn("flex flex-col items-center gap-3", fixed && "fixed end-6 bottom-6 z-40", className)}
      onMouseEnter={() => trigger === "hover" && setOpen(true)} onMouseLeave={() => trigger === "hover" && setOpen(false)}>
      {show && <div className={cn("flex flex-col gap-3 animate-[ui-fade-up_.15s_ease-out]", shape === "square" && !trigger && "gap-0 overflow-hidden rounded-[calc(var(--ui-radius)+2px)] shadow-lg [&>button]:rounded-none [&>button]:shadow-none [&>button+button]:border-t-0")}>{items}</div>}
      {trigger && (
        <button type="button" aria-label={open ? "Close actions" : "Open actions"} aria-expanded={open} onClick={() => setOpen(!open)} className={fabCls(type, shape)}>
          <Icon name={open ? "x" : icon} size={18} className="transition" />
        </button>
      )}
    </div>
  );
};

/** Scroll-to-top float button that appears after scrolling down */
FloatButton.BackTop = function BackTop({ visibilityHeight = 300, ...rest }: Omit<FloatButtonProps, "onClick"> & { visibilityHeight?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const win = ref.current?.ownerDocument.defaultView;
    if (!win) return;
    const on = () => setShow(win.scrollY > visibilityHeight);
    on(); win.addEventListener("scroll", on, { passive: true });
    return () => win.removeEventListener("scroll", on);
  }, [visibilityHeight]);
  return <span ref={ref}>{show && <FloatButton icon="arrowUp" tooltip="Back to top" {...rest} onClick={() => ref.current?.ownerDocument.defaultView?.scrollTo({ top: 0, behavior: "smooth" })} />}</span>;
};

/* ───────────────────────── Affix ───────────────────────── */

export interface AffixProps {
  children: ReactNode;
  /** Distance from the top of the scroll area once stuck */
  offsetTop?: number;
  /** Stick to the bottom instead */
  offsetBottom?: number;
  className?: string;
}

/** Pins its content while the page scrolls past it */
export function Affix({ children, offsetTop = 0, offsetBottom, className }: AffixProps) {
  return <div className={cn("sticky z-30", className)} style={offsetBottom !== undefined ? { bottom: offsetBottom } : { top: offsetTop }}>{children}</div>;
}

/* ───────────────────────── notification ───────────────────────── */

type NoteKind = "success" | "error" | "warning" | "info" | "open";
type Placement = "topRight" | "topLeft" | "bottomRight" | "bottomLeft";
export interface NotificationArgs {
  message: ReactNode;
  description?: ReactNode;
  /** Seconds; 0 keeps it open */
  duration?: number;
  placement?: Placement;
  /** Action buttons under the text */
  btn?: ReactNode;
  icon?: ReactNode;
  key?: string;
}
interface Note extends NotificationArgs { id: string; kind: NoteKind }

let notes: Note[] = [];
let noteSeq = 0;
const noteSubs = new Set<(n: Note[]) => void>();
const noteEmit = () => noteSubs.forEach((s) => s(notes));
let noteRoot: { doc: Document } | null = null;
const closeNote = (id: string) => { notes = notes.filter((n) => n.id !== id); noteEmit(); };

function NotificationHost() {
  const [list, setList] = useState(notes);
  useEffect(() => { noteSubs.add(setList); return () => { noteSubs.delete(setList); }; }, []);
  const places: Placement[] = ["topRight", "topLeft", "bottomRight", "bottomLeft"];
  const tone = { success: ["check", "bg-emerald-500"], error: ["x", "bg-red-500"], warning: ["alert", "bg-amber-500"], info: ["info", "bg-primary"], open: ["", ""] } as const;
  return (
    <>
      {places.map((p) => {
        const items = list.filter((n) => (n.placement ?? "topRight") === p);
        if (!items.length) return null;
        return (
          <div key={p} aria-live="polite" className={cn("pointer-events-none fixed z-[210] flex w-[min(380px,calc(100vw-32px))] flex-col gap-3", p.startsWith("top") ? "top-4" : "bottom-4 flex-col-reverse", p.endsWith("Right") ? "end-4" : "start-4")}>
            {items.map((n) => (
              <div key={n.id} role="alert" className="pointer-events-auto flex gap-3 rounded-[calc(var(--ui-radius)+4px)] border border-zinc-200 bg-white p-4 text-sm text-zinc-700 shadow-xl motion-safe:animate-[ui-fade-up_.2s_ease-out] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                {n.icon ?? (n.kind !== "open" && <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-white", tone[n.kind][1])}><Icon name={tone[n.kind][0] as IconName} size={12} strokeWidth={3} /></span>)}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-zinc-900 dark:text-white">{n.message}</div>
                  {n.description && <div className="mt-1">{n.description}</div>}
                  {n.btn && <div className="mt-3 flex justify-end gap-2">{n.btn}</div>}
                </div>
                <button type="button" aria-label="Close" onClick={() => closeNote(n.id)} className="-m-1 flex size-6 shrink-0 items-center justify-center rounded text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"><Icon name="x" size={14} /></button>
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}

function notify(kind: NoteKind, args: NotificationArgs) {
  // Mount next to whatever the user is interacting with (so it also works inside iframes)
  const doc = (typeof document !== "undefined" && (document.activeElement?.ownerDocument ?? document)) || null;
  if (!doc) return () => {};
  const target = (doc.activeElement instanceof HTMLIFrameElement && doc.activeElement.contentDocument) || doc;
  if (noteRoot?.doc !== target) {
    noteRoot = { doc: target };
    const el = target.createElement("div");
    el.setAttribute("data-ui-notification", "");
    target.body.appendChild(el);
    createRoot(el).render(<NotificationHost />);
  }
  const id = args.key ?? `n${++noteSeq}`;
  notes = [...notes.filter((n) => n.id !== id), { ...args, id, kind }];
  noteEmit();
  const secs = args.duration ?? 4.5;
  if (secs > 0) setTimeout(() => closeNote(id), secs * 1000);
  return () => closeNote(id);
}

/**
 * Corner notifications with a title, text and actions, callable from anywhere:
 * `notification.success({ message: "Deal won", description: "Helio Energy signed." })`.
 */
export const notification = {
  open: (a: NotificationArgs) => notify("open", a),
  success: (a: NotificationArgs) => notify("success", a),
  error: (a: NotificationArgs) => notify("error", a),
  warning: (a: NotificationArgs) => notify("warning", a),
  info: (a: NotificationArgs) => notify("info", a),
  destroy: (key?: string) => { notes = key ? notes.filter((n) => n.id !== key) : []; noteEmit(); },
};

/* ───────────────────────── Layout ───────────────────────── */

interface Box { children?: ReactNode; className?: string; style?: CSSProperties }
export interface SiderProps extends Box {
  width?: number;
  collapsedWidth?: number;
  collapsible?: boolean;
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  /** Collapses by itself when the window is narrower than this many px (and opens again when wider) */
  breakpoint?: number;
  onCollapse?: (collapsed: boolean) => void;
  theme?: "light" | "dark";
}

/** Tells a Menu inside a collapsed Layout.Sider to show icons only */
const SiderCollapsed = createContext(false);

function Sider({ children, width = 220, collapsedWidth = 64, collapsible, collapsed, defaultCollapsed = false, breakpoint, onCollapse, theme = "dark", className, style }: SiderProps) {
  const [inner, setInner] = useState(defaultCollapsed);
  const c = collapsed ?? inner;
  const ref = useRef<HTMLElement>(null);
  const notify = useRef(onCollapse);
  useEffect(() => { notify.current = onCollapse; });
  useEffect(() => {
    const mq = breakpoint ? ref.current?.ownerDocument.defaultView?.matchMedia(`(max-width: ${breakpoint - 0.02}px)`) : undefined;
    if (!mq) return;
    const apply = () => { setInner(mq.matches); notify.current?.(mq.matches); };
    if (mq.matches) apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [breakpoint]);
  return (
    <aside ref={ref} className={cn("relative flex shrink-0 flex-col transition-[width] duration-200", theme === "dark" ? "bg-zinc-950 text-zinc-300" : "border-e border-[var(--ui-border)] bg-[var(--ui-surface)]", className)} style={{ width: c ? collapsedWidth : width, ...style }}>
      <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto"><SiderCollapsed.Provider value={c}>{children}</SiderCollapsed.Provider></div>
      {collapsible && (
        <button type="button" aria-label={c ? "Expand sidebar" : "Collapse sidebar"} onClick={() => { setInner(!c); onCollapse?.(!c); }}
          className={cn("flex h-10 items-center justify-center border-t", theme === "dark" ? "border-white/10 hover:bg-white/10" : "border-[var(--ui-border)] hover:bg-[var(--ui-surface-raised)]")}>
          <Icon name={c ? "chevronRight" : "chevronLeft"} size={16} />
        </button>
      )}
    </aside>
  );
}

/** Page frame like antd Layout: `<Layout><Layout.Sider/><Layout><Layout.Header/><Layout.Content/><Layout.Footer/></Layout></Layout>` */
export function Layout({ children, className, style }: Box) {
  const hasSider = Children.toArray(children).some((c) => isValidElement(c) && (c as ReactElement).type === Sider);
  return <section className={cn("flex min-h-0 min-w-0 flex-1 bg-[var(--ui-layout,#f5f5f5)] dark:bg-zinc-950", hasSider ? "flex-row" : "flex-col", className)} style={style}>{children}</section>;
}
Layout.Header = function Header({ children, className, style }: Box) {
  return <header className={cn("flex h-14 shrink-0 items-center gap-4 border-b border-[var(--ui-border)] bg-[var(--ui-surface)] px-6", className)} style={style}>{children}</header>;
};
Layout.Content = function Content({ children, className, style }: Box) {
  return <main className={cn("min-h-0 flex-1 overflow-auto p-6", className)} style={style}>{children}</main>;
};
Layout.Footer = function Footer({ children, className, style }: Box) {
  return <footer className={cn("shrink-0 px-6 py-4 text-center text-sm text-[var(--ui-muted)]", className)} style={style}>{children}</footer>;
};
Layout.Sider = Sider;
