import { useEffect, useMemo, useRef, useState } from "react";
import { Tr, useLang, useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";
import { useDismiss } from "../dashboard/Overlays";

const trigger = "flex h-10 w-full items-center gap-2 rounded-[var(--ui-radius)] border border-zinc-300 bg-white px-3 text-start text-sm text-zinc-900 outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";
const panel = "absolute start-0 top-full z-50 mt-2 rounded-[calc(var(--ui-radius)+4px)] border border-zinc-200 bg-white p-3 shadow-xl motion-safe:animate-[ui-zoom-in_.12s_ease-out] dark:border-zinc-800 dark:bg-zinc-900";

const sameDay = (a?: Date | null, b?: Date | null) => !!a && !!b && a.toDateString() === b.toDateString();
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export interface DatePickerProps {
  value?: Date | null;
  defaultValue?: Date | null;
  onChange?: (date: Date | null) => void;
  placeholder?: string;
  /** Intl options for the field text */
  format?: Intl.DateTimeFormatOptions;
  locale?: string;
  minDate?: Date;
  maxDate?: Date;
  /** Return true to block a day (weekends, holidays) */
  disabledDate?: (date: Date) => boolean;
  /** 0 = Sunday, 1 = Monday */
  weekStartsOn?: 0 | 1;
  allowClear?: boolean;
  showToday?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
}

/** Single-date picker with a month grid. For ranges, use DateRangePicker. */
export function DatePicker({ value, defaultValue = null, onChange, placeholder = "Select date", format = { day: "numeric", month: "short", year: "numeric" }, locale, minDate, maxDate, disabledDate, weekStartsOn = 1, allowClear = true, showToday = true, disabled, id, className }: DatePickerProps) {
  const ctxLang = useLang(); locale ??= ctxLang === "en" ? undefined : ctxLang;
  const tr = useTr(); placeholder = tr(placeholder);
  const [inner, setInner] = useState<Date | null>(value ?? defaultValue);
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => inner ?? new Date());
  const [mode, setMode] = useState<"days" | "months">("days");
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  useEffect(() => { if (open) { setView(inner ?? new Date()); setMode("days"); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (d: Date | null) => { setInner(d); onChange?.(d); setOpen(false); };
  const blocked = (d: Date) => (minDate && d < startOfDay(minDate)) || (maxDate && d > maxDate) || disabledDate?.(d) || false;

  const days = useMemo(() => {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const offset = (first.getDay() - weekStartsOn + 7) % 7;
    return Array.from({ length: 42 }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i - offset + 1));
  }, [view, weekStartsOn]);
  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(new Date(2024, 0, i + weekStartsOn))), [locale, weekStartsOn]);
  const shift = (n: number) => setView(new Date(view.getFullYear(), view.getMonth() + (mode === "days" ? n : n * 12), 1));
  const today = new Date();

  return (
    <div ref={ref} className={cn("relative w-full", className)}>
      <button id={id} type="button" disabled={disabled} onClick={() => setOpen(!open)} aria-haspopup="dialog" aria-expanded={open} className={cn(trigger, open && "border-primary ring-2 ring-primary/20")}>
        <Icon name="calendar" size={16} className="shrink-0 text-zinc-400" />
        <span className={cn("flex-1 truncate", !inner && "text-zinc-400")}>{inner ? new Intl.DateTimeFormat(locale, format).format(inner) : placeholder}</span>
        {allowClear && inner && !disabled && (
          <span role="button" tabIndex={-1} aria-label="Clear" onClick={(e) => { e.stopPropagation(); pick(null); }} className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"><Icon name="x" size={14} /></span>
        )}
      </button>
      {open && (
        <div role="dialog" className={cn(panel, "w-72")}>
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => shift(-1)} aria-label="Previous" className="flex size-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">‹</button>
            <button type="button" onClick={() => setMode(mode === "days" ? "months" : "days")} className="rounded-md px-2 py-1 text-sm font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800">
              {mode === "days" ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(view) : view.getFullYear()}
            </button>
            <button type="button" onClick={() => shift(1)} aria-label="Next" className="flex size-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">›</button>
          </div>
          {mode === "days" ? (
            <div className="grid grid-cols-7 gap-0.5 text-center text-sm">
              {weekdays.map((w, i) => <span key={i} className="py-1 text-xs font-medium text-zinc-400">{w}</span>)}
              {days.map((d) => {
                const out = d.getMonth() !== view.getMonth();
                const sel = sameDay(d, inner);
                const off = blocked(d);
                return (
                  <button key={d.toISOString()} type="button" disabled={off} onClick={() => pick(d)}
                    className={cn("relative flex h-9 items-center justify-center rounded-md transition",
                      sel ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-zinc-100 dark:hover:bg-zinc-800",
                      out && !sel && "text-zinc-400 dark:text-zinc-600", off && "cursor-not-allowed opacity-30 hover:bg-transparent",
                      sameDay(d, today) && !sel && "font-semibold text-primary")}>
                    {d.getDate()}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1">
              {Array.from({ length: 12 }, (_, m) => (
                <button key={m} type="button" onClick={() => { setView(new Date(view.getFullYear(), m, 1)); setMode("days"); }}
                  className={cn("rounded-md py-2.5 text-sm transition hover:bg-zinc-100 dark:hover:bg-zinc-800", m === view.getMonth() && "bg-primary/10 font-semibold text-primary")}>
                  {new Intl.DateTimeFormat(locale, { month: "short" }).format(new Date(2024, m, 1))}
                </button>
              ))}
            </div>
          )}
          {showToday && (
            <div className="mt-2 border-t border-zinc-100 pt-2 text-center dark:border-zinc-800">
              <button type="button" disabled={blocked(startOfDay(today))} onClick={() => pick(startOfDay(today))} className="text-sm font-medium text-primary hover:underline disabled:opacity-40"><Tr>Today</Tr></button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── TimePicker ─────────────────────────── */

export interface TimePickerProps {
  /** "HH:mm" in 24-hour time */
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (time: string | null) => void;
  placeholder?: string;
  /** Minutes between options */
  minuteStep?: 1 | 5 | 10 | 15 | 30;
  /** Show 12-hour time with AM/PM in the field */
  use12Hours?: boolean;
  allowClear?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const display = (t: string, h12: boolean) => {
  if (!h12) return t;
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
};

export function TimePicker({ value, defaultValue = null, onChange, placeholder = "Select time", minuteStep = 5, use12Hours = false, allowClear = true, disabled, id, className }: TimePickerProps) {
  const tr = useTr(); placeholder = tr(placeholder);
  const [inner, setInner] = useState<string | null>(value ?? defaultValue);
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const [h, m] = (inner ?? "").split(":").map(Number);
  const set = (hh: number, mm: number) => { const t = `${pad(hh)}:${pad(mm)}`; setInner(t); onChange?.(t); };
  const col = "max-h-56 w-16 overflow-y-auto overscroll-contain py-1 [scrollbar-width:thin]";
  const cell = (on: boolean) => cn("block w-full rounded-md py-1.5 text-center text-sm tabular-nums transition", on ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-zinc-100 dark:hover:bg-zinc-800");

  return (
    <div ref={ref} className={cn("relative w-full", className)}>
      <button id={id} type="button" disabled={disabled} onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} className={cn(trigger, open && "border-primary ring-2 ring-primary/20")}>
        <Icon name="clock" size={16} className="shrink-0 text-zinc-400" />
        <span className={cn("flex-1 truncate tabular-nums", !inner && "text-zinc-400")}>{inner ? display(inner, use12Hours) : placeholder}</span>
        {allowClear && inner && !disabled && (
          <span role="button" tabIndex={-1} aria-label="Clear" onClick={(e) => { e.stopPropagation(); setInner(null); onChange?.(null); }} className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"><Icon name="x" size={14} /></span>
        )}
      </button>
      {open && (
        <div className={cn(panel, "flex gap-1 p-1.5")}>
          <div className={col} role="listbox" aria-label="Hour">
            {Array.from({ length: 24 }, (_, i) => <button key={i} type="button" onClick={() => set(i, Number.isNaN(m) ? 0 : m)} className={cell(i === h)}>{pad(i)}</button>)}
          </div>
          <div className={cn(col, "border-s border-zinc-100 ps-1 dark:border-zinc-800")} role="listbox" aria-label="Minute">
            {Array.from({ length: 60 / minuteStep }, (_, i) => i * minuteStep).map((mm) => <button key={mm} type="button" onClick={() => set(Number.isNaN(h) ? 9 : h, mm)} className={cell(mm === m)}>{pad(mm)}</button>)}
          </div>
        </div>
      )}
    </div>
  );
}
