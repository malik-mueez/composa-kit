import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Tr, useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon, renderIcon, type IconName } from "./icons";
import { Popover } from "./Overlays";

const control = "inline-flex items-center gap-2 rounded-[var(--ui-radius)] border border-zinc-300 bg-white text-sm text-zinc-900 transition outline-none hover:border-zinc-400 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-600";
const HEIGHT = { sm: "h-8 px-2.5", md: "h-10 px-3" };

export interface Option {
  value: string;
  label: string;
  icon?: IconName | ReactNode;
  /** Small count/hint shown on the right */
  hint?: string | number;
}
const toOptions = (opts: (string | Option)[]): Option[] => opts.map((o) => (typeof o === "string" ? { value: o, label: o } : o));

/* ─────────────────────────── Search ─────────────────────────── */

export interface SearchInputProps {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  /** Shows a keyboard hint like ⌘K and focuses the field on that key */
  shortcut?: string;
  /** Wait this many ms after typing stops before calling onChange */
  debounce?: number;
  size?: "sm" | "md";
  className?: string;
}

export function SearchInput({ value, defaultValue = "", onChange, placeholder = "Search…", shortcut, debounce = 0, size = "md", className }: SearchInputProps) {
  const tr = useTr(); placeholder = tr(placeholder);
  const [inner, setInner] = useState(value ?? defaultValue);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  useEffect(() => {
    if (!debounce) return;
    const t = setTimeout(() => onChange?.(inner), debounce);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inner, debounce]);
  useEffect(() => {
    if (!shortcut) return;
    const doc = ref.current?.ownerDocument ?? document;
    const key = shortcut.slice(-1).toLowerCase();
    const h = (e: globalThis.KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === key) { e.preventDefault(); ref.current?.focus(); } };
    doc.addEventListener("keydown", h);
    return () => doc.removeEventListener("keydown", h);
  }, [shortcut]);
  const set = (v: string) => { setInner(v); if (!debounce) onChange?.(v); };
  return (
    <label className={cn(control, HEIGHT[size], "w-full cursor-text focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 sm:w-64", className)}>
      <Icon name="search" size={16} className="shrink-0 text-zinc-400" />
      <input ref={ref} type="search" value={inner} onChange={(e) => set(e.target.value)} placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-zinc-400 [&::-webkit-search-cancel-button]:hidden" />
      {inner ? (
        <button type="button" onClick={() => set("")} aria-label="Clear search" className="rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"><Icon name="x" size={14} /></button>
      ) : shortcut ? (
        <kbd className="hidden rounded border border-zinc-200 px-1.5 font-sans text-[11px] text-zinc-400 sm:inline dark:border-zinc-700">{shortcut}</kbd>
      ) : null}
    </label>
  );
}

/* ─────────────────────────── Select ─────────────────────────── */

export interface SelectProps {
  options: (string | Option)[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  /** Label shown inside the trigger before the value, e.g. "Status:" */
  prefix?: string;
  icon?: IconName;
  size?: "sm" | "md";
  searchable?: boolean;
  className?: string;
  /** id of the trigger button: lets a <label htmlFor> (or FormItem) name the select */
  id?: string;
  disabled?: boolean;
  /** Marks the field invalid for assistive tech and styles the border red */
  invalid?: boolean;
  /** id of help or error text (FormItem gives it as f.describedBy) */
  describedBy?: string;
  /** Accessible name when there is no visible label */
  "aria-label"?: string;
}

function useListKeys(count: number, onPick: (i: number) => void) {
  const [active, setActive] = useState(0);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % Math.max(1, count)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + count) % Math.max(1, count)); }
    else if (e.key === "Enter") { e.preventDefault(); onPick(active); }
  };
  return { active, setActive, onKeyDown };
}

function OptionSearch({ value, onChange, onKeyDown }: { value: string; onChange: (v: string) => void; onKeyDown: (e: KeyboardEvent) => void }) {
  return (
    <div className="mb-1 flex items-center gap-2 border-b border-zinc-100 px-2 pb-2 dark:border-zinc-800">
      <Icon name="search" size={14} className="text-zinc-400" />
      <input autoFocus value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} placeholder="Search…" className="w-full bg-transparent py-1 text-sm outline-none placeholder:text-zinc-400" />
    </div>
  );
}

export function Select({ options, value, defaultValue, onChange, placeholder = "Select…", prefix, icon, size = "md", searchable = false, className, id, disabled, invalid, describedBy, "aria-label": ariaLabel }: SelectProps) {
  const tr = useTr(); placeholder = tr(placeholder);
  const listId = useId();
  const opts = toOptions(options);
  const [inner, setInner] = useState(value ?? defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  const shown = opts.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  const pick = (o?: Option) => { if (!o) return; setInner(o.value); onChange?.(o.value); setOpen(false); setQ(""); };
  const keys = useListKeys(shown.length, (i) => pick(shown[i]));
  const current = opts.find((o) => o.value === inner);
  return (
    <Popover open={open} onOpenChange={setOpen} className="w-max min-w-full"
      trigger={
        <button type="button" id={id} disabled={disabled} aria-haspopup="listbox" aria-controls={open ? listId : undefined} aria-invalid={invalid || undefined} aria-describedby={describedBy} aria-label={ariaLabel}
          onKeyDown={open && !searchable ? keys.onKeyDown : undefined} className={cn(control, HEIGHT[size], "justify-between disabled:cursor-not-allowed disabled:opacity-60", invalid && "border-red-500", className)}>
          {icon && <Icon name={icon} size={16} className="text-zinc-400" />}
          {prefix && <span className="text-zinc-500">{prefix}</span>}
          <span className={cn("truncate", !current && "text-zinc-400")}>{current?.label ?? placeholder}</span>
          <Icon name="chevronDown" size={15} className={cn("ms-auto shrink-0 text-zinc-400 transition", open && "rotate-180")} />
        </button>
      }>
      {searchable && <OptionSearch value={q} onChange={(v) => { setQ(v); keys.setActive(0); }} onKeyDown={keys.onKeyDown} />}
      <div role="listbox" id={listId} aria-label={ariaLabel} className="max-h-64 overflow-y-auto">
        {shown.map((o, i) => (
          <button key={o.value} type="button" role="option" aria-selected={o.value === inner} onClick={() => pick(o)} onPointerEnter={() => keys.setActive(i)}
            className={cn("flex w-full items-center gap-2 rounded-[calc(var(--ui-radius)*0.75)] px-2.5 py-2 text-start text-sm", i === keys.active ? "bg-zinc-100 dark:bg-zinc-800" : "")}>
            {o.icon && <span className="text-zinc-400">{renderIcon(o.icon, 16)}</span>}
            <span className="flex-1">{o.label}</span>
            {o.hint !== undefined && <span className="text-xs text-zinc-400 tabular-nums">{o.hint}</span>}
            {o.value === inner && <Icon name="check" size={15} className="text-primary" />}
          </button>
        ))}
        {!shown.length && <p className="px-2.5 py-3 text-center text-sm text-zinc-400">No matches</p>}
      </div>
    </Popover>
  );
}

/* ─────────────────────────── Multi select ─────────────────────────── */

export interface MultiSelectProps {
  options: (string | Option)[];
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
  label?: string;
  icon?: IconName;
  size?: "sm" | "md";
  searchable?: boolean;
  className?: string;
}

/** Checkbox list in a popover. The trigger shows the first choice and "+N". */
export function MultiSelect({ options, value, defaultValue = [], onChange, label = "Filter", icon = "filter", size = "md", searchable = true, className }: MultiSelectProps) {
  const tr = useTr(); label = tr(label);
  const opts = toOptions(options);
  const [inner, setInner] = useState<string[]>(value ?? defaultValue);
  const [q, setQ] = useState("");
  useEffect(() => { if (value) setInner(value); }, [value]);
  const set = (v: string[]) => { setInner(v); onChange?.(v); };
  const toggle = (v: string) => set(inner.includes(v) ? inner.filter((x) => x !== v) : [...inner, v]);
  const shown = opts.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  const keys = useListKeys(shown.length, (i) => shown[i] && toggle(shown[i].value));
  const first = opts.find((o) => o.value === inner[0]);
  return (
    <Popover className="w-64"
      trigger={
        <button type="button" className={cn(control, HEIGHT[size], inner.length ? "border-dashed border-primary/60" : "border-dashed", className)}>
          <Icon name={icon} size={15} className="text-zinc-400" />
          <span>{label}</span>
          {inner.length > 0 && (
            <>
              <span className="h-4 w-px bg-zinc-200 dark:bg-zinc-700" />
              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">{inner.length > 1 ? `${first?.label} +${inner.length - 1}` : first?.label}</span>
            </>
          )}
        </button>
      }>
      {searchable && <OptionSearch value={q} onChange={(v) => { setQ(v); keys.setActive(0); }} onKeyDown={keys.onKeyDown} />}
      <div role="listbox" aria-multiselectable="true" className="max-h-64 overflow-y-auto">
        {shown.map((o, i) => {
          const on = inner.includes(o.value);
          return (
            <button key={o.value} type="button" role="option" aria-selected={on} onClick={() => toggle(o.value)} onPointerEnter={() => keys.setActive(i)}
              className={cn("flex w-full items-center gap-2.5 rounded-[calc(var(--ui-radius)*0.75)] px-2.5 py-2 text-start text-sm", i === keys.active && "bg-zinc-100 dark:bg-zinc-800")}>
              <span className={cn("flex size-4 items-center justify-center rounded border transition", on ? "border-primary bg-primary text-white" : "border-zinc-300 dark:border-zinc-600")}>
                {on && <Icon name="check" size={12} strokeWidth={3} />}
              </span>
              {o.icon && <span className="text-zinc-400">{renderIcon(o.icon, 16)}</span>}
              <span className="flex-1">{o.label}</span>
              {o.hint !== undefined && <span className="text-xs text-zinc-400 tabular-nums">{o.hint}</span>}
            </button>
          );
        })}
      </div>
      {inner.length > 0 && (
        <button type="button" onClick={() => set([])} className="mt-1 w-full border-t border-zinc-100 pt-2 pb-1 text-center text-sm text-zinc-500 hover:text-zinc-900 dark:border-zinc-800 dark:hover:text-white"><Tr>Clear filters</Tr></button>
      )}
    </Popover>
  );
}

/* ─────────────────────────── Segmented control ─────────────────────────── */

export interface SegmentedControlProps {
  options: (string | Option)[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  size?: "sm" | "md";
  fullWidth?: boolean;
  /** Accessible name for the group, e.g. "Package manager". */
  label?: string;
  className?: string;
}

/** Compact switcher for views and ranges (Day / Week / Month). The pill slides between options. */
export function SegmentedControl({ options, value, defaultValue, onChange, size = "md", fullWidth = false, label, className }: SegmentedControlProps) {
  const opts = toOptions(options);
  const [inner, setInner] = useState(value ?? defaultValue ?? opts[0]?.value);
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  const found = opts.findIndex((o) => o.value === inner);
  const idx = Math.max(0, found);
  const pick = (v: string) => { setInner(v); onChange?.(v); };
  // Arrow keys move and select, Home/End jump; the group is one tab stop (radio group pattern). Left/right follow the reading direction.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[e.key];
    const next = e.key === "Home" ? 0 : e.key === "End" ? opts.length - 1 : step !== undefined ? (idx + step + opts.length) % opts.length : -1;
    if (next < 0) return;
    e.preventDefault();
    pick(opts[next].value);
    (e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next])?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKey} className={cn("relative inline-grid rounded-[var(--ui-radius)] bg-zinc-100 p-1 dark:bg-zinc-800", fullWidth && "w-full", className)}
      style={{ gridTemplateColumns: `repeat(${opts.length}, minmax(0, 1fr))` }}>
      <span aria-hidden className="absolute inset-y-1 start-1 rounded-[calc(var(--ui-radius)*0.75)] bg-white shadow-sm transition-transform duration-300 ease-out dark:bg-zinc-950"
        style={{ width: `calc((100% - 0.5rem) / ${opts.length})`, transform: `translateX(${idx * 100}%)`, opacity: found < 0 ? 0 : 1 }} />
      {opts.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === inner} tabIndex={o.value === opts[idx]?.value ? 0 : -1} onClick={() => pick(o.value)}
          className={cn("relative z-10 inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap transition", size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3.5 text-sm",
            o.value === inner ? "text-zinc-900 dark:text-white" : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200")}>
          {o.icon && renderIcon(o.icon, 15)}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ─────────────────────────── Status tabs ─────────────────────────── */

export interface StatusTab {
  value: string;
  label: string;
  count?: number;
  /** Dot color: a Tailwind-free CSS color */
  color?: string;
}
export interface StatusTabsProps {
  tabs: StatusTab[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  variant?: "underline" | "pills" | "cards";
  className?: string;
}

/** Filter a list by status, each tab showing how many rows it holds. */
export function StatusTabs({ tabs, value, defaultValue, onChange, variant = "underline", className }: StatusTabsProps) {
  const [inner, setInner] = useState(value ?? defaultValue ?? tabs[0]?.value);
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  const pick = (v: string) => { setInner(v); onChange?.(v); };
  if (variant === "cards")
    return (
      <div role="tablist" className={cn("grid grid-cols-2 gap-3 sm:grid-cols-4", className)}>
        {tabs.map((t) => {
          const on = t.value === inner;
          return (
            <button key={t.value} role="tab" aria-selected={on} onClick={() => pick(t.value)}
              className={cn("rounded-xl border p-3.5 text-start transition", on ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900")}>
              <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">{t.color && <span className="size-2 rounded-full" style={{ background: t.color }} />}{t.label}</span>
              <span className="mt-1 block font-display text-2xl font-bold tabular-nums">{t.count ?? "—"}</span>
            </button>
          );
        })}
      </div>
    );
  return (
    <div role="tablist" className={cn("flex gap-1 overflow-x-auto", variant === "underline" ? "border-b border-zinc-200 dark:border-zinc-800" : "", className)}>
      {tabs.map((t) => {
        const on = t.value === inner;
        return (
          <button key={t.value} role="tab" aria-selected={on} onClick={() => pick(t.value)}
            className={cn("inline-flex shrink-0 items-center gap-2 text-sm font-medium whitespace-nowrap transition",
              variant === "underline"
                ? cn("-mb-px border-b-2 px-3 py-2.5", on ? "border-primary text-zinc-900 dark:text-white" : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200")
                : cn("rounded-full px-3.5 py-1.5", on ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"))}>
            {t.color && <span className="size-2 rounded-full" style={{ background: t.color }} />}
            {t.label}
            {t.count !== undefined && (
              <span className={cn("rounded-full px-1.5 py-px text-[11px] tabular-nums", on ? (variant === "pills" ? "bg-white/20" : "bg-primary/10 text-primary") : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800")}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ─────────────────────────── Date range ─────────────────────────── */

export interface DateRange {
  from: Date;
  to: Date;
}
export interface DateRangePickerProps {
  value?: DateRange;
  onChange?: (range: DateRange, preset?: string) => void;
  /** Preset keys to offer, in order */
  presets?: string[];
  defaultPreset?: string;
  size?: "sm" | "md";
  className?: string;
}

const day = (d: Date, add = 0) => { const n = new Date(d); n.setHours(0, 0, 0, 0); n.setDate(n.getDate() + add); return n; };
export const DATE_PRESETS: Record<string, () => DateRange> = {
  Today: () => ({ from: day(new Date()), to: day(new Date()) }),
  Yesterday: () => ({ from: day(new Date(), -1), to: day(new Date(), -1) }),
  "Last 7 days": () => ({ from: day(new Date(), -6), to: day(new Date()) }),
  "Last 30 days": () => ({ from: day(new Date(), -29), to: day(new Date()) }),
  "Last 90 days": () => ({ from: day(new Date(), -89), to: day(new Date()) }),
  "This month": () => { const n = new Date(); return { from: new Date(n.getFullYear(), n.getMonth(), 1), to: day(n) }; },
  "Last month": () => { const n = new Date(); return { from: new Date(n.getFullYear(), n.getMonth() - 1, 1), to: new Date(n.getFullYear(), n.getMonth(), 0) }; },
  "This year": () => { const n = new Date(); return { from: new Date(n.getFullYear(), 0, 1), to: day(n) }; },
};
const fmt = (d: Date) => d.toLocaleDateString("en", { month: "short", day: "numeric" });
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Preset ranges plus a custom from/to, for report and dashboard filters. */
export function DateRangePicker({ value, onChange, presets = Object.keys(DATE_PRESETS), defaultPreset = "Last 30 days", size = "md", className }: DateRangePickerProps) {
  const [preset, setPreset] = useState<string | undefined>(value ? undefined : defaultPreset);
  const [range, setRange] = useState<DateRange>(() => value ?? (DATE_PRESETS[defaultPreset] ?? DATE_PRESETS["Last 30 days"])());
  const [draft, setDraft] = useState({ from: iso(range.from), to: iso(range.to) });
  useEffect(() => { if (value) setRange(value); }, [value]);
  const label = preset ?? `${fmt(range.from)} – ${fmt(range.to)}`;
  return (
    <Popover align="start" className="w-[min(30rem,calc(100vw-2rem))] p-0"
      trigger={
        <button type="button" className={cn(control, HEIGHT[size], className)}>
          <Icon name="calendar" size={16} className="text-zinc-400" />
          <span className="whitespace-nowrap">{label}</span>
          <Icon name="chevronDown" size={15} className="text-zinc-400" />
        </button>
      }>
      {(close) => (
        <div className="flex flex-col sm:flex-row">
          <div className="flex gap-1 overflow-x-auto border-b border-zinc-100 p-1.5 sm:w-40 sm:flex-col sm:border-e sm:border-b-0 dark:border-zinc-800">
            {presets.map((p) => (
              <button key={p} type="button" onClick={() => { const r = DATE_PRESETS[p](); setPreset(p); setRange(r); setDraft({ from: iso(r.from), to: iso(r.to) }); onChange?.(r, p); close(); }}
                className={cn("shrink-0 rounded-md px-2.5 py-1.5 text-start text-sm whitespace-nowrap transition", preset === p ? "bg-primary/10 font-medium text-primary" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800")}>
                {p}
              </button>
            ))}
          </div>
          <div className="flex-1 space-y-3 p-4">
            <p className="text-xs font-semibold tracking-wide text-zinc-400 uppercase">Custom range</p>
            {(["from", "to"] as const).map((k) => (
              <label key={k} className="block space-y-1 text-sm">
                <span className="text-zinc-500 capitalize">{k}</span>
                <input type="date" value={draft[k]} onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))} className={cn(control, "h-9 w-full px-2.5")} />
              </label>
            ))}
            <button type="button" disabled={!draft.from || !draft.to || draft.from > draft.to}
              onClick={() => { const r = { from: new Date(draft.from + "T00:00"), to: new Date(draft.to + "T00:00") }; setPreset(undefined); setRange(r); onChange?.(r); close(); }}
              className="h-9 w-full rounded-[var(--ui-radius)] bg-primary text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-40">
              Apply
            </button>
          </div>
        </div>
      )}
    </Popover>
  );
}

/* ─────────────────────────── Filter chips ─────────────────────────── */

export interface FilterChip {
  key: string;
  label: string;
  value: string;
}
export function FilterChips({ chips, onRemove, onClear, className }: { chips: FilterChip[]; onRemove?: (key: string) => void; onClear?: () => void; className?: string }) {
  if (!chips.length) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {chips.map((c) => (
        <span key={c.key} className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 py-1 pe-1 ps-2.5 text-xs motion-safe:animate-[ui-zoom-in_.15s_ease-out] dark:border-zinc-700 dark:bg-zinc-800/60">
          <span className="text-zinc-500">{c.label}:</span>
          <span className="font-medium">{c.value}</span>
          <button type="button" onClick={() => onRemove?.(c.key)} aria-label={`Remove ${c.label} filter`} className="rounded-full p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"><Icon name="x" size={12} /></button>
        </span>
      ))}
      {onClear && <button type="button" onClick={onClear} className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white"><Tr>Clear all</Tr></button>}
    </div>
  );
}

/* ─────────────────────────── Filter bar ─────────────────────────── */

export interface FilterBarProps {
  /** Search field or anything that should always stay visible on the left */
  search?: ReactNode;
  /** Filter controls; folded into a "Filters" panel when the bar is narrow */
  filters?: ReactNode;
  /** Buttons on the right (Export, New …); always visible */
  actions?: ReactNode;
  /** Number of active filters, shown on the collapsed "Filters" button */
  activeCount?: number;
  /** Chips row under the bar */
  chips?: ReactNode;
  className?: string;
}

/**
 * One-line toolbar: search + filters on the left, actions on the right.
 * Responds to its own width (container query), so it also folds inside narrow cards, not just on phones.
 */
export function FilterBar({ search, filters, actions, activeCount = 0, chips, className }: FilterBarProps) {
  const [open, setOpen] = useState(false);
  const hasFilters = useMemo(() => Boolean(filters), [filters]);
  return (
    <div className={cn("@container w-full", className)}>
      <div className="flex flex-wrap items-center gap-2.5">
        {search && <div className="min-w-0 flex-1 @3xl:flex-none">{search}</div>}
        {hasFilters && <div className="hidden flex-wrap items-center gap-2 @3xl:flex">{filters}</div>}
        {hasFilters && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
            className={cn(control, "h-10 px-3 @3xl:hidden", open && "border-primary")}>
            <Icon name="sliders" size={16} className="text-zinc-400" />
            <span className="hidden @sm:inline">Filters</span>
            {activeCount > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">{activeCount}</span>}
          </button>
        )}
        {actions && <div className="ms-auto flex items-center gap-2">{actions}</div>}
      </div>
      {hasFilters && open && (
        <div className="mt-2.5 flex flex-wrap gap-2 rounded-[var(--ui-radius)] border border-zinc-200 bg-zinc-50 p-2.5 motion-safe:animate-[ui-fade-up_.18s_ease-out] @3xl:hidden dark:border-zinc-800 dark:bg-zinc-900/60 [&>*]:flex-1">
          {filters}
        </div>
      )}
      {chips && <div className="mt-3">{chips}</div>}
    </div>
  );
}
