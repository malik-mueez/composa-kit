import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode, type RefObject } from "react";
import { Tr, useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

/* Data entry: AutoComplete, Cascader, ColorPicker, Mentions, Transfer, Tree, TreeSelect. */

const field = "flex min-h-[var(--ui-control-h,36px)] w-full items-center rounded-[var(--ui-radius)] border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-heading)] transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15";
const pop = "absolute z-50 mt-1 overflow-hidden rounded-[var(--ui-radius)] border border-[var(--ui-border)] bg-[var(--ui-surface)] py-1 text-sm shadow-lg animate-[ui-fade-up_.12s_ease-out]";
const optCls = (on: boolean, sel?: boolean) => cn("flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-start", on && "bg-[var(--ui-surface-raised)]", sel && "font-semibold text-primary");

/** Close a popup when clicking outside `ref` (works inside iframes) */
function useOutside(ref: RefObject<HTMLElement | null>, onOut: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const doc = ref.current?.ownerDocument ?? document;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) onOut(); };
    doc.addEventListener("mousedown", h);
    return () => doc.removeEventListener("mousedown", h);
  });
}

/* ── AutoComplete ── */
export interface AutoCompleteProps { options: string[]; value?: string; defaultValue?: string; onChange?: (v: string) => void; onSelect?: (v: string) => void; placeholder?: string; label?: string; highlight?: boolean; className?: string }
export function AutoComplete({ options, value, defaultValue = "", onChange, onSelect, placeholder = "Type to search…", label, highlight = true, className }: AutoCompleteProps) {
  const tr = useTr(); placeholder = tr(placeholder);
  const [inner, setInner] = useState(defaultValue);
  const v = value ?? inner;
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useOutside(ref, () => setOpen(false), open);
  const list = v ? options.filter((o) => o.toLowerCase().includes(v.toLowerCase())).slice(0, 8) : [];
  const set = (s: string) => { setInner(s); onChange?.(s); };
  const pick = (s: string) => { set(s); onSelect?.(s); setOpen(false); };
  const mark = (o: string) => { if (!highlight || !v) return o; const i = o.toLowerCase().indexOf(v.toLowerCase()); return <>{o.slice(0, i)}<mark className="bg-transparent font-semibold text-primary">{o.slice(i, i + v.length)}</mark>{o.slice(i + v.length)}</>; };
  return (
    <div ref={ref} className={cn("relative font-sans", className)}>
      {label && <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-[var(--ui-heading)]">{label}</label>}
      <div className={field}><input id={id} value={v} placeholder={placeholder} role="combobox" aria-expanded={open && list.length > 0} aria-autocomplete="list" autoComplete="off"
        onChange={(e) => { set(e.target.value); setOpen(true); setIdx(0); }} onFocus={() => setOpen(true)}
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(list.length - 1, i + 1)); } if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); } if (e.key === "Enter" && list[idx]) { e.preventDefault(); pick(list[idx]); } if (e.key === "Escape") setOpen(false); }}
        className="w-full bg-transparent outline-none placeholder:text-[var(--ui-text-secondary)]" /></div>
      {open && list.length > 0 && <ul role="listbox" className={cn(pop, "w-full")}>{list.map((o, i) => <li key={o} role="option" aria-selected={i === idx} onMouseDown={(e) => { e.preventDefault(); pick(o); }} onMouseEnter={() => setIdx(i)} className={optCls(i === idx)}>{mark(o)}</li>)}</ul>}
    </div>
  );
}

/* ── Cascader ── */
export { Cascader, type CascaderOption, type CascaderProps, type CascaderSingleProps, type CascaderMultipleProps } from "./Cascader";

/* ── ColorPicker ── */
const hsvToHex = (h: number, s: number, v: number) => { const f = (n: number) => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0"); }; return `#${f(5)}${f(3)}${f(1)}`; };
const hexToHsv = (hex: string) => {
  const m = hex.replace("#", "").match(/^([\da-f]{6})$/i); if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return { h: (h + 360) % 360, s: max ? d / max : 0, v: max };
};
export interface ColorPickerProps { value?: string; defaultValue?: string; onChange?: (hex: string) => void; presets?: string[]; showText?: boolean; inline?: boolean; className?: string }
export function ColorPicker({ value, defaultValue = "#155dfc", onChange, presets = ["#155dfc", "#003366", "#fa8c15", "#10b981", "#ef4444", "#a855f7", "#0ea5e9", "#18181b"], showText = true, inline, className }: ColorPickerProps) {
  const [inner, setInner] = useState(defaultValue);
  const hex = value ?? inner;
  const [hsv, setHsv] = useState(() => hexToHsv(hex) ?? { h: 220, s: 0.9, v: 0.99 });
  const [text, setText] = useState(hex);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false), open && !inline);
  const emit = (n: { h: number; s: number; v: number }) => { setHsv(n); const h = hsvToHex(n.h, n.s, n.v); setInner(h); setText(h); onChange?.(h); };
  const drag = (el: HTMLElement, fn: (x: number, y: number) => void) => (e: RPointerEvent) => {
    const go = (ev: { clientX: number; clientY: number }) => { const r = el.getBoundingClientRect(); fn(Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))); };
    go(e); const win = el.ownerDocument.defaultView!;
    const up = () => { win.removeEventListener("pointermove", go); win.removeEventListener("pointerup", up); };
    win.addEventListener("pointermove", go); win.addEventListener("pointerup", up);
  };
  const sv = useRef<HTMLDivElement>(null), hue = useRef<HTMLDivElement>(null);
  const panel = (
    <div className={cn("w-60 space-y-3 rounded-[var(--ui-radius-card)] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 shadow-lg", !inline && "absolute z-50 mt-1 animate-[ui-fade-up_.12s_ease-out]")}>
      <div ref={sv} onPointerDown={(e) => sv.current && drag(sv.current, (x, y) => emit({ ...hsv, s: x, v: 1 - y }))(e)} className="relative h-36 cursor-crosshair touch-none rounded-md" style={{ background: `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${hsv.h} 100% 50%))` }}>
        <span className="pointer-events-none absolute size-3.5 -translate-1/2 rounded-full border-2 border-white shadow" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
      </div>
      <div ref={hue} role="slider" aria-label="Hue" aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)} tabIndex={0} onKeyDown={(e) => { if (e.key === "ArrowRight") emit({ ...hsv, h: (hsv.h + 5) % 360 }); if (e.key === "ArrowLeft") emit({ ...hsv, h: (hsv.h + 355) % 360 }); }}
        onPointerDown={(e) => hue.current && drag(hue.current, (x) => emit({ ...hsv, h: x * 359 }))(e)} className="relative h-3 cursor-pointer touch-none rounded-full" style={{ background: "linear-gradient(to right,red,#ff0,lime,cyan,blue,#f0f,red)" }}>
        <span className="pointer-events-none absolute top-1/2 size-4 -translate-1/2 rounded-full border-2 border-white shadow" style={{ left: `${(hsv.h / 359) * 100}%`, background: `hsl(${hsv.h} 100% 50%)` }} />
      </div>
      <div className="flex items-center gap-2"><span className="size-8 shrink-0 rounded-md border border-[var(--ui-border)]" style={{ background: hex }} />
        <input value={text} aria-label="Hex colour" onChange={(e) => { setText(e.target.value); const n = hexToHsv(e.target.value); if (n) emit(n); }} className="h-8 w-full rounded-md border border-[var(--ui-border)] bg-transparent px-2 font-mono text-xs uppercase outline-none focus:border-primary" /></div>
      <div className="grid grid-cols-8 gap-1.5">{presets.map((p) => <button key={p} type="button" aria-label={p} onClick={() => emit(hexToHsv(p)!)} className={cn("size-6 rounded-md ring-offset-2 ring-offset-[var(--ui-surface)] transition hover:scale-110", hex.toLowerCase() === p.toLowerCase() && "ring-2 ring-primary")} style={{ background: p }} />)}</div>
    </div>
  );
  if (inline) return <div className={cn("font-sans", className)}>{panel}</div>;
  return (
    <div ref={ref} className={cn("relative inline-block font-sans", className)}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={cn(field, "w-auto gap-2 px-1.5")}><span className="size-6 rounded" style={{ background: hex }} />{showText && <span className="pe-1.5 font-mono text-xs uppercase">{hex}</span>}</button>
      {open && panel}
    </div>
  );
}

/* ── Mentions ── */
export interface MentionsProps { options: { value: string; label?: string; avatar?: string }[]; prefix?: string; value?: string; defaultValue?: string; onChange?: (v: string) => void; rows?: number; placeholder?: string; className?: string }
export function Mentions({ options, prefix = "@", value, defaultValue = "", onChange, rows = 3, placeholder = `Type ${"@"} to mention someone`, className }: MentionsProps) {
  const [inner, setInner] = useState(defaultValue);
  const v = value ?? inner;
  const [q, setQ] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const ta = useRef<HTMLTextAreaElement>(null);
  const list = q === null ? [] : options.filter((o) => (o.label ?? o.value).toLowerCase().includes(q.toLowerCase())).slice(0, 6);
  const update = (s: string, caret: number) => { setInner(s); onChange?.(s); const m = s.slice(0, caret).match(new RegExp(`\\${prefix}(\\w*)$`)); setQ(m ? m[1] : null); setIdx(0); };
  const insert = (o: { value: string }) => {
    const el = ta.current!, caret = el.selectionStart, start = v.slice(0, caret).lastIndexOf(prefix);
    const next = `${v.slice(0, start)}${prefix}${o.value} ${v.slice(caret)}`;
    setInner(next); onChange?.(next); setQ(null);
    requestAnimationFrame(() => { el.focus(); const p = start + o.value.length + 2; el.setSelectionRange(p, p); });
  };
  return (
    <div className={cn("relative font-sans", className)}>
      <textarea ref={ta} rows={rows} value={v} placeholder={placeholder} aria-label="Message with mentions" onChange={(e) => update(e.target.value, e.target.selectionStart)} onBlur={() => setTimeout(() => setQ(null), 120)}
        onKeyDown={(e) => { if (!list.length) return; if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => (i + 1) % list.length); } if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => (i - 1 + list.length) % list.length); } if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); insert(list[idx]); } if (e.key === "Escape") setQ(null); }}
        className="w-full resize-y rounded-[var(--ui-radius)] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 text-sm text-[var(--ui-heading)] outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" />
      {list.length > 0 && <ul role="listbox" className={cn(pop, "w-56")}>{list.map((o, i) => <li key={o.value} role="option" aria-selected={i === idx} onMouseDown={(e) => { e.preventDefault(); insert(o); }} className={optCls(i === idx)}>
        <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">{(o.label ?? o.value).slice(0, 2).toUpperCase()}</span>{o.label ?? o.value}<span className="ms-auto text-xs text-[var(--ui-text-secondary)]">{prefix}{o.value}</span></li>)}</ul>}
    </div>
  );
}

/* ── Transfer (own file) ── */
export { Transfer, type TransferItem, type TransferProps, type TransferDirection } from "./Transfer";

/* ── Tree (own file, re-exported here for existing imports) ── */
import { Tree, type TreeNode } from "./Tree";
export { Tree, moveTreeNode, type TreeNode, type TreeProps, type TreeDropPosition } from "./Tree";

/* ── TreeSelect ── */
export interface TreeSelectProps { data: TreeNode[]; multiple?: boolean; value?: string[]; defaultValue?: string[]; onChange?: (keys: string[]) => void; placeholder?: string; className?: string }
export function TreeSelect({ data, multiple, value, defaultValue = [], onChange, placeholder = "Please select", className }: TreeSelectProps) {
  const tr = useTr(); placeholder = tr(placeholder);
  const [inner, setInner] = useState(defaultValue);
  const val = value ?? inner;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false), open);
  const titles = useMemo(() => { const m = new Map<string, ReactNode>(); const walk = (ns: TreeNode[]) => ns.forEach((n) => { m.set(n.key, n.title); walk(n.children ?? []); }); walk(data); return m; }, [data]);
  const set = (k: string[]) => { setInner(k); onChange?.(k); };
  return (
    <div ref={ref} className={cn("relative font-sans", className)}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={cn(field, "h-auto flex-wrap justify-between gap-1 py-1 text-start")}>
        {val.length ? <span className="flex flex-wrap gap-1">{multiple ? val.map((k) => <span key={k} className="flex items-center gap-1 rounded bg-[var(--ui-surface-raised)] px-1.5 py-0.5 text-xs">{titles.get(k)}<span role="button" tabIndex={0} aria-label="Remove" onClick={(e) => { e.stopPropagation(); set(val.filter((x) => x !== k)); }}>×</span></span>) : titles.get(val[0])}</span>
          : <span className="text-[var(--ui-text-secondary)]">{placeholder}</span>}
        <Icon name="chevronDown" size={14} className={cn("ms-auto transition-transform", open && "rotate-180")} />
      </button>
      {open && <div className={cn(pop, "max-h-72 w-full overflow-y-auto p-1")}>
        <Tree data={data} defaultExpandAll checkable={multiple} checkedKeys={multiple ? val : undefined} onCheck={set} selectedKey={multiple ? undefined : val[0]} onSelect={(k, n) => { if (!multiple && !n.children?.length) { set([k]); setOpen(false); } }} />
      </div>}
    </div>
  );
}
