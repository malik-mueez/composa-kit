import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Icon, type IconName } from "../dashboard/icons";

/* ── Store: a tiny module-level queue, so `toast()` works anywhere without a provider or hook ── */

export type ToastType = "default" | "success" | "error" | "warning" | "info" | "loading";
export interface ToastData {
  id: number;
  type: ToastType;
  title: ReactNode;
  description?: ReactNode;
  action?: { label: string; onClick: () => void };
  /** ms; 0 keeps it until dismissed. Defaults: 4000, errors 6000, loading 0. */
  duration?: number;
}
export type ToastInput = Omit<ToastData, "id" | "type" | "title"> & { id?: number };

let items: ToastData[] = [];
let seq = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => { subs.add(f); return () => subs.delete(f); };

function push(type: ToastType, title: ReactNode, opts: ToastInput = {}): number {
  const id = opts.id ?? ++seq;
  const next: ToastData = { ...opts, id, type, title };
  items = items.some((t) => t.id === id) ? items.map((t) => (t.id === id ? next : t)) : [...items, next].slice(-20);
  emit();
  return id;
}

/** Show a toast. `toast.success / error / warning / info / loading / promise / dismiss` for the rest. */
export const toast = Object.assign((title: ReactNode, opts?: ToastInput) => push("default", title, opts), {
  success: (title: ReactNode, opts?: ToastInput) => push("success", title, opts),
  error: (title: ReactNode, opts?: ToastInput) => push("error", title, opts),
  warning: (title: ReactNode, opts?: ToastInput) => push("warning", title, opts),
  info: (title: ReactNode, opts?: ToastInput) => push("info", title, opts),
  loading: (title: ReactNode, opts?: ToastInput) => push("loading", title, opts),
  /** Loading toast that turns into success or error when the promise settles. Returns the promise. */
  promise<T>(p: Promise<T> | (() => Promise<T>), msg: { loading: ReactNode; success: ReactNode | ((v: T) => ReactNode); error: ReactNode | ((e: unknown) => ReactNode) }) {
    const id = push("loading", msg.loading);
    const run = typeof p === "function" ? p() : p;
    run.then((v) => push("success", typeof msg.success === "function" ? msg.success(v) : msg.success, { id }),
      (e) => push("error", typeof msg.error === "function" ? msg.error(e) : msg.error, { id }));
    return run;
  },
  /** Dismiss one toast, or all of them with no id. */
  dismiss: (id?: number) => { items = id === undefined ? [] : items.filter((t) => t.id !== id); emit(); },
});

/* ── Toaster ── */

export type ToasterPosition = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";
export interface ToasterProps {
  position?: ToasterPosition;
  /** How many toasts show at once; older ones wait. */
  visibleToasts?: number;
  /** Always show the stack spread out instead of only on hover/focus. */
  expand?: boolean;
  /** Use absolute instead of fixed positioning (keeps toasts inside a container). */
  contained?: boolean;
  className?: string;
}

const META: Record<ToastType, { icon?: IconName; cls: string }> = {
  default: { cls: "" }, loading: { cls: "" },
  success: { icon: "checkCircle", cls: "text-emerald-600 dark:text-emerald-400" },
  error: { icon: "alert", cls: "text-red-600 dark:text-red-400" },
  warning: { icon: "alert", cls: "text-amber-600 dark:text-amber-400" },
  info: { icon: "info", cls: "text-sky-600 dark:text-sky-400" },
};
const GAP = 10, PEEK = 12;

/** Render once (e.g. in your root layout). Hover or focus the stack to expand it; swipe a toast sideways to dismiss. */
export function Toaster({ position = "bottom-right", visibleToasts = 3, expand = false, contained = false, className }: ToasterProps) {
  const all = useSyncExternalStore(subscribe, () => items, () => items);
  const [open, setOpen] = useState(false);
  const [heights, setHeights] = useState<Record<number, number>>({});
  const top = position.startsWith("top");
  const shown = all.slice(-visibleToasts).reverse(); // newest first
  const spread = expand || open;
  const x = position.endsWith("left") ? "start-4 items-start" : position.endsWith("right") ? "end-4 items-end" : "left-1/2 -translate-x-1/2 items-center";

  // Live regions stay mounted; toasts announce by changing their text (regions inserted already filled are often skipped).
  const latest = all[all.length - 1];
  const say = (t?: ToastData) => (t ? <>{t.title}{t.description ? <>. {t.description}</> : null}</> : null);
  let offset = 0;
  return (
    <section aria-label="Notifications" tabIndex={-1} onPointerEnter={() => setOpen(true)} onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}
      className={cn("pointer-events-none z-[110] flex w-[min(24rem,calc(100%-2rem))] flex-col", contained ? "absolute" : "fixed", top ? "top-4" : "bottom-4", x, className)}>
      <ol className="relative w-full" style={{ height: spread ? shown.reduce((h, t) => h + (heights[t.id] ?? 64) + GAP, 0) : (heights[shown[0]?.id] ?? 64) + (shown.length > 1 ? PEEK * (shown.length - 1) : 0) }}>
        {shown.map((t, i) => {
          const y = spread ? offset : i * PEEK;
          offset += (heights[t.id] ?? 64) + GAP;
          return <ToastRow key={t.id} t={t} index={i} y={top ? y : -y} top={top} collapsed={!spread} paused={open}
            onHeight={(h) => setHeights((m) => (m[t.id] === h ? m : { ...m, [t.id]: h }))} />;
        })}
      </ol>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">{latest?.type !== "error" ? say(latest) : null}</div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">{latest?.type === "error" ? say(latest) : null}</div>
    </section>
  );
}

function ToastRow({ t, index, y, top, collapsed, paused, onHeight }: { t: ToastData; index: number; y: number; top: boolean; collapsed: boolean; paused: boolean; onHeight: (h: number) => void }) {
  const ref = useRef<HTMLLIElement>(null);
  const [dx, setDx] = useState(0);
  const start = useRef<number | null>(null);
  const duration = t.duration ?? (t.type === "loading" ? 0 : t.type === "error" ? 6000 : 4000);
  const left = useRef(duration);

  useEffect(() => { left.current = duration; }, [duration, t.type]);
  const heightCb = useRef(onHeight);
  heightCb.current = onHeight;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => heightCb.current(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Auto-dismiss; the clock pauses while the stack is hovered or focused, and when the tab is hidden.
  useEffect(() => {
    if (!duration || paused) return;
    const began = Date.now();
    const timer = setTimeout(() => toast.dismiss(t.id), left.current);
    return () => { clearTimeout(timer); left.current -= Date.now() - began; };
  }, [duration, paused, t.id, t.type]);

  const onDown = (e: RPointerEvent) => { if ((e.target as HTMLElement).closest("button")) return; start.current = e.clientX; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const onMove = (e: RPointerEvent) => { if (start.current !== null) setDx(e.clientX - start.current); };
  const onUp = () => { if (start.current === null) return; start.current = null; if (Math.abs(dx) > 80) toast.dismiss(t.id); else setDx(0); };

  const meta = META[t.type];
  return (
    <li ref={ref}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      className={cn("pointer-events-auto absolute inset-x-0 touch-pan-y overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg dark:border-zinc-800 dark:bg-zinc-900",
        top ? "top-0" : "bottom-0", !dx && "transition-[transform,opacity] duration-300 motion-reduce:transition-none", "motion-safe:animate-[ui-fade-up_.22s_ease-out]")}
      style={{
        transform: `translate(${dx}px, ${y}px) scale(${collapsed ? 1 - index * 0.05 : 1})`, transformOrigin: top ? "bottom" : "top",
        zIndex: 100 - index, opacity: dx ? Math.max(0, 1 - Math.abs(dx) / 200) : collapsed && index > 0 ? 0.9 : 1,
      }}>
      <div aria-hidden={collapsed && index > 0 ? true : undefined} className={cn("flex gap-3 p-3.5 pe-10", collapsed && index > 0 && "invisible")}>
        {t.type === "loading" ? <span aria-hidden className="mt-0.5 size-[18px] shrink-0 rounded-full border-2 border-zinc-300 border-t-primary motion-safe:animate-spin" />
          : meta.icon && <Icon name={meta.icon} size={18} aria-hidden className={cn("mt-0.5 shrink-0", meta.cls)} />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">{t.title}</p>
          {t.description && <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{t.description}</p>}
          {t.action && <button type="button" onClick={() => { t.action!.onClick(); toast.dismiss(t.id); }} className="mt-2 rounded text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary">{t.action.label}</button>}
        </div>
      </div>
      <button type="button" onClick={() => toast.dismiss(t.id)} aria-label="Dismiss notification" tabIndex={collapsed && index > 0 ? -1 : undefined}
        className="absolute top-3 end-3 rounded p-0.5 text-zinc-400 hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-primary dark:hover:text-zinc-200"><Icon name="x" size={16} /></button>
    </li>
  );
}
