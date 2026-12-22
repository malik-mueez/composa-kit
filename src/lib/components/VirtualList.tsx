import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface VirtualListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  rowKey?: (item: T, index: number) => string | number;
  /** Row height in px. Rows of different heights work too: they are measured once drawn */
  itemHeight?: number;
  /** Height of the scroll box in px (or any CSS length) */
  height?: number | string;
  /** Extra rows drawn above and below the visible ones */
  overscan?: number;
  /** Called when the user scrolls near the end: load the next page here */
  onEndReached?: () => void;
  /** How many px from the end counts as "near" */
  endThreshold?: number;
  /** Shown at the bottom while the next page loads */
  loadingMore?: boolean;
  /** Shown when there are no items */
  empty?: ReactNode;
  /** Accessible name of the list */
  label?: string;
  className?: string;
}

/** First index whose end is past `y` (offsets are prefix sums: offsets[i] is the top of row i). */
function findRow(offsets: Float64Array, y: number) {
  let lo = 0, hi = offsets.length - 2;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (offsets[mid] <= y) lo = mid; else hi = mid - 1; }
  return Math.max(0, lo);
}

/** A list that only draws the rows on screen, so 100,000 items scroll as smoothly as 20. */
export function VirtualList<T>({ items, renderItem, rowKey, itemHeight = 44, height = 400, overscan = 6, onEndReached, endThreshold = 200, loadingMore, empty = "No items", label, className }: VirtualListProps<T>) {
  const box = useRef<HTMLDivElement>(null);
  const sizes = useRef(new Map<number, number>());
  const [version, setVersion] = useState(0);
  const [scroll, setScroll] = useState({ top: 0, view: typeof height === "number" ? height : 400 });
  const n = items.length;

  const offsets = useMemo(() => {
    const o = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) o[i + 1] = o[i] + (sizes.current.get(i) ?? itemHeight);
    return o;
  }, [n, itemHeight, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = useRef({ offsets, itemHeight });
  live.current = { offsets, itemHeight };

  // Measure drawn rows; one observer for all of them, updates batched per frame
  const pending = useRef(0);
  const ro = useRef<ResizeObserver | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const RO = el.ownerDocument.defaultView?.ResizeObserver ?? (typeof ResizeObserver === "undefined" ? undefined : ResizeObserver);
    if (!RO) return;
    ro.current = new RO((entries) => {
      let changed = false, shift = 0;
      const { offsets: o, itemHeight: est } = live.current;
      const first = findRow(o, el.scrollTop);
      for (const e of entries) {
        const row = e.target as HTMLElement;
        if (row === el) { setScroll((s) => ({ ...s, view: el.clientHeight })); continue; }
        const i = Number(row.dataset.index), h = row.offsetHeight;
        if (!Number.isFinite(i) || !h || sizes.current.get(i) === h) continue;
        if (i < first) shift += h - (sizes.current.get(i) ?? est);
        sizes.current.set(i, h);
        changed = true;
      }
      if (shift) el.scrollTop += shift; // keep what you are reading in place when rows above change height
      if (changed && !pending.current) pending.current = requestAnimationFrame(() => { pending.current = 0; setVersion((v) => v + 1); });
    });
    ro.current.observe(el);
    setScroll({ top: el.scrollTop, view: el.clientHeight });
    return () => { ro.current?.disconnect(); ro.current = null; cancelAnimationFrame(pending.current); pending.current = 0; };
  }, []);

  const measure = useCallback((row: HTMLDivElement | null) => { if (row) ro.current?.observe(row); }, []);

  const total = offsets[n];
  const start = Math.max(0, findRow(offsets, scroll.top) - overscan);
  const end = Math.min(n, findRow(offsets, scroll.top + scroll.view) + 1 + overscan);

  // Near the end: ask for more, once per length
  const asked = useRef(-1);
  useEffect(() => {
    if (!onEndReached || loadingMore || !n || asked.current === n) return;
    if (scroll.top + scroll.view >= total - endThreshold) { asked.current = n; onEndReached(); }
  }, [scroll, total, n, endThreshold, onEndReached, loadingMore]);

  if (!n && !loadingMore) return <div className={cn("grid place-items-center rounded-[var(--ui-radius)] border border-zinc-200 p-6 text-sm text-zinc-500 dark:border-zinc-800", className)} style={{ height }}>{empty}</div>;

  return (
    <div ref={box} tabIndex={0} role="list" aria-label={label} aria-busy={loadingMore || undefined}
      onScroll={(e) => { const t = e.currentTarget; setScroll({ top: t.scrollTop, view: t.clientHeight }); }}
      className={cn("relative overflow-y-auto overscroll-contain rounded-[var(--ui-radius)] border border-zinc-200 outline-none focus-visible:ring-2 focus-visible:ring-primary/40 dark:border-zinc-800", className)}
      style={{ height }}>
      <div style={{ height: total + (loadingMore ? 44 : 0), position: "relative" }}>
        {items.slice(start, end).map((item, k) => {
          const i = start + k;
          return (
            <div key={rowKey ? rowKey(item, i) : i} ref={measure} data-index={i} role="listitem" aria-setsize={n} aria-posinset={i + 1}
              style={{ position: "absolute", top: offsets[i], left: 0, right: 0 }}>
              {renderItem(item, i)}
            </div>
          );
        })}
        {loadingMore && <div className="absolute inset-x-0 flex h-11 items-center justify-center gap-2 text-xs text-zinc-500" style={{ top: total }}><span className="size-3.5 animate-spin rounded-full border-2 border-zinc-300 border-t-primary" />Loading more…</div>}
      </div>
    </div>
  );
}
