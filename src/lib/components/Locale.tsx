import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { LangContext } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";
import { useDismiss } from "../dashboard/Overlays";
import { Input, type InputProps } from "./Input";
import {
  cnicError, formatCnic, formatCurrency, formatGregorian, formatHijri, formatIban, formatLakh, formatNumber, formatPhone, hijriParts,
  isValidPhone, pkIbanError, PHONE_COUNTRIES, toDigits, toE164, weekStartFor,
  type CurrencyCode, type DigitStyle, type Lang, type PhoneCountry,
} from "../utils/locale";

/* ── Provider ─────────────────────────────────────────── */
export type ScriptFont = "naskh" | "none";
interface LocaleValue { lang: Lang; dir: "ltr" | "rtl"; digits: DigitStyle; region: string; currency: CurrencyCode }
const LocaleContext = createContext<LocaleValue>({ lang: "en", dir: "ltr", digits: "latn", region: "PK", currency: "PKR" });
export const useLocale = () => useContext(LocaleContext);

// Latin font first: it has no Arabic glyphs, so Arabic falls through to the script font and mixed text gets both.
const FONTS: Record<Exclude<ScriptFont, "none">, { family: string; lineHeight: number }> = {
  naskh: { family: 'var(--ui-font-sans), "Noto Naskh Arabic", "Noto Sans Arabic", serif', lineHeight: 1.8 },
};

export interface LocaleProviderProps {
  lang?: Lang;
  /** Defaults to rtl for ar */ dir?: "ltr" | "rtl";
  /** Digits for formatted numbers. Defaults: arab for ar, latn for the rest. */ digits?: DigitStyle;
  /** Region for week start and phone defaults (PK, IN, AE, SA…) */ region?: string;
  currency?: CurrencyCode;
  /** Script typography. Default: naskh for ar. Load the font yourself (see docs). */ font?: ScriptFont;
  className?: string;
  children: ReactNode;
}
/** Sets lang, dir, digits and Arabic typography for everything inside. */
export function LocaleProvider({ lang = "en", dir, digits, region = "PK", currency = "PKR", font, className, children }: LocaleProviderProps) {
  const value = useMemo<LocaleValue>(() => ({ lang, dir: dir ?? (lang === "ar" ? "rtl" : "ltr"), digits: digits ?? (lang === "ar" ? "arab" : "latn"), region, currency }), [lang, dir, digits, region, currency]);
  const f = font ?? (lang === "ar" ? "naskh" : "none");
  const style: CSSProperties | undefined = f === "none" ? undefined : { fontFamily: FONTS[f].family, lineHeight: FONTS[f].lineHeight };
  return <LocaleContext.Provider value={value}><LangContext.Provider value={lang}><div lang={lang} dir={value.dir} style={style} className={className}>{children}</div></LangContext.Provider></LocaleContext.Provider>;
}

/* ── Formatters ───────────────────────────────────────── */
export interface CurrencyProps { amount: number; code?: CurrencyCode; /** "1.5 lakh" for PKR/INR/BDT */ compact?: boolean; digits?: DigitStyle; className?: string }
/** Money in the locale's style: Rs 1,50,000 · ₹2 crore · AED 1,250.00 */
export function Currency({ amount, code, compact, digits, className }: CurrencyProps) {
  const l = useLocale();
  // <bdi> keeps "Rs 1,500" in one piece inside RTL text
  return <bdi className={cn("tabular-nums", className)}>{formatCurrency(amount, code ?? l.currency, { lang: l.lang, digits: digits ?? l.digits, compact })}</bdi>;
}
export interface LocaleNumberProps { value: number; grouping?: "indian" | "intl"; /** "1.5 lakh" / "2 crore" */ compact?: boolean; digits?: DigitStyle; decimals?: number; className?: string }
export function LocaleNumber({ value, grouping = "indian", compact, digits, decimals, className }: LocaleNumberProps) {
  const l = useLocale(), d = digits ?? l.digits;
  return <bdi className={cn("tabular-nums", className)}>{compact ? formatLakh(value, { lang: l.lang, digits: d }) : formatNumber(value, { grouping, digits: d, decimals })}</bdi>;
}

/* ── Inputs ───────────────────────────────────────────── */
type BaseInput = Omit<InputProps, "value" | "defaultValue" | "onChange" | "type">;

export interface PhoneInputProps extends BaseInput {
  value?: string; defaultValue?: string;
  /** Formatted text and E.164 (+923001234567, or null while invalid) */ onChange?: (value: string, e164: string | null) => void;
  country?: PhoneCountry; defaultCountry?: PhoneCountry; onCountryChange?: (c: PhoneCountry) => void;
  countries?: PhoneCountry[];
}
/** Phone number with country presets (+92, +91, +971, +966) and local masks like 03XX-XXXXXXX. */
export function PhoneInput({ value, defaultValue = "", onChange, country, defaultCountry, onCountryChange, countries = ["PK", "IN", "AE", "SA"], label = "Phone number", error, hint, ...rest }: PhoneInputProps) {
  const l = useLocale();
  const [innerC, setInnerC] = useState<PhoneCountry>(defaultCountry ?? ((countries as string[]).includes(l.region) ? (l.region as PhoneCountry) : countries[0]));
  const c = country ?? innerC;
  const [inner, setInner] = useState(defaultValue);
  const text = value ?? inner;
  const [touched, setTouched] = useState(false);
  const invalid = touched && text !== "" && !isValidPhone(text, c);
  const set = (v: string, cc = c) => { const f = formatPhone(v, cc); setInner(f); onChange?.(f, toE164(f, cc)); };
  const selectId = useId();
  return (
    <div className="flex items-end gap-2" dir="ltr">
      <div className="shrink-0">
        <label htmlFor={selectId} className="sr-only">Country code</label>
        <select id={selectId} value={c} onChange={(e) => { const n = e.target.value as PhoneCountry; setInnerC(n); onCountryChange?.(n); set(text, n); }}
          className="h-10 rounded-[var(--ui-radius)] border border-zinc-300 bg-white px-2 text-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 dark:border-zinc-700 dark:bg-zinc-900">
          {countries.map((k) => <option key={k} value={k}>{PHONE_COUNTRIES[k].dial} {k}</option>)}
        </select>
      </div>
      <div className="min-w-0 flex-1">
        <Input {...rest} label={label} type="tel" inputMode="tel" autoComplete="tel-national" placeholder={PHONE_COUNTRIES[c].placeholder} value={text}
          onChange={(e) => set(e.target.value)} onBlur={() => setTouched(true)}
          error={error ?? (invalid ? `Enter a ${PHONE_COUNTRIES[c].name} number like ${PHONE_COUNTRIES[c].placeholder}.` : undefined)} hint={hint} />
      </div>
    </div>
  );
}

function MaskedInput({ value, defaultValue = "", onChange, format, validate, label, error, ...rest }: BaseInput & { value?: string; defaultValue?: string; onChange?: (v: string, valid: boolean) => void; format: (s: string) => string; validate: (s: string) => string | null }) {
  const [inner, setInner] = useState(defaultValue);
  const [touched, setTouched] = useState(false);
  const text = value ?? inner, problem = text ? validate(text) : null;
  return (
    <div dir="ltr">
      <Input {...rest} label={label} value={text} spellCheck={false} onBlur={() => setTouched(true)}
        onChange={(e) => { const f = format(e.target.value); setInner(f); onChange?.(f, !validate(f)); }}
        error={error ?? (touched && problem ? problem : undefined)} />
    </div>
  );
}
export interface CnicInputProps extends BaseInput { value?: string; defaultValue?: string; onChange?: (value: string, valid: boolean) => void }
/** Pakistani CNIC with the XXXXX-XXXXXXX-X mask. Validation checks the format (NADRA publishes no checksum). */
export function CnicInput({ label = "CNIC", ...p }: CnicInputProps) {
  return <MaskedInput {...p} label={label} inputMode="numeric" placeholder="XXXXX-XXXXXXX-X" maxLength={15} format={formatCnic} validate={cnicError} />;
}
export interface IbanInputProps extends BaseInput { value?: string; defaultValue?: string; onChange?: (value: string, valid: boolean) => void }
/** Pakistani IBAN, grouped in fours, with the mod-97 check. */
export function IbanInput({ label = "IBAN", ...p }: IbanInputProps) {
  return <MaskedInput {...p} label={label} autoCapitalize="characters" placeholder="PK36 SCBL 0000 0011 2345 6702" maxLength={29} format={formatIban} validate={pkIbanError} />;
}

/* ── Hijri / Gregorian date picker ───────────────────── */
export type CalendarKind = "gregorian" | "hijri";
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const sameDay = (a?: Date | null, b?: Date | null) => !!a && !!b && a.toDateString() === b.toDateString();
const noon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);

/** The days of the month (in `kind`) that contains `anchor`. */
function monthDays(anchor: Date, kind: CalendarKind): Date[] {
  if (kind === "gregorian") {
    const n = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
    return Array.from({ length: n }, (_, i) => new Date(anchor.getFullYear(), anchor.getMonth(), i + 1, 12));
  }
  let first = noon(anchor);
  first = addDays(first, 1 - hijriParts(first).day);
  const m = hijriParts(first).month, out: Date[] = [];
  for (let d = noon(first); hijriParts(d).month === m && out.length < 31; d = addDays(d, 1)) out.push(noon(d));
  return out;
}

const T = {
  en: { gregorian: "Gregorian", hijri: "Hijri", prev: "Previous month", next: "Next month", choose: "Select date", today: "Today", clear: "Clear" },
  ar: { gregorian: "ميلادي", hijri: "هجري", prev: "الشهر السابق", next: "الشهر التالي", choose: "اختر التاريخ", today: "اليوم", clear: "مسح" },
};

export interface HijriDatePickerProps {
  value?: Date | null; defaultValue?: Date | null; onChange?: (date: Date | null) => void;
  /** Calendar shown first; users can switch */ calendar?: CalendarKind;
  /** 0 Sunday, 1 Monday, 6 Saturday. Default from the locale region. */ weekStartsOn?: 0 | 1 | 6;
  minDate?: Date; maxDate?: Date; disabledDate?: (d: Date) => boolean;
  label?: string; placeholder?: string; disabled?: boolean;
  /** Render the calendar inline instead of in a popover */ inline?: boolean;
  className?: string;
}
/** Date picker with a Gregorian / Hijri (Umm al-Qura) toggle; every day shows both dates. Arrow keys, PageUp/Down, Home/End. */
export function HijriDatePicker({ value, defaultValue = null, onChange, calendar = "gregorian", weekStartsOn, minDate, maxDate, disabledDate, label, placeholder, disabled, inline, className }: HijriDatePickerProps) {
  const l = useLocale(), t = T[l.lang as keyof typeof T] ?? T.en, rtl = l.dir === "rtl";
  const ws = weekStartsOn ?? weekStartFor(l.region);
  const [inner, setInner] = useState<Date | null>(value ?? defaultValue);
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  const [kind, setKind] = useState<CalendarKind>(calendar);
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<Date>(() => noon(inner ?? new Date()));
  const ref = useRef<HTMLDivElement>(null), grid = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const labelId = useId(), headId = useId();
  useDismiss(ref, open && !inline, () => setOpen(false));
  useEffect(() => { if (open) setFocus(noon(inner ?? new Date())); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (moved.current) { grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(); moved.current = false; } });

  const days = useMemo(() => monthDays(focus, kind), [focus, kind]);
  const lead = (days[0].getDay() - ws + 7) % 7;
  const blocked = (d: Date) => (minDate && d < new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate())) || (maxDate && d > maxDate) || !!disabledDate?.(d);
  const fmt = (d: Date, k: CalendarKind, month: "long" | "short" | "numeric" = "long") => (k === "hijri" ? formatHijri(d, { lang: l.lang, digits: l.digits, month }) : formatGregorian(d, { lang: l.lang, digits: l.digits, month }));
  const monthTitle = (k: CalendarKind) => {
    const f = new Intl.DateTimeFormat(`${l.lang}-u-ca-${k === "hijri" ? "islamic-umalqura" : "gregory"}-nu-${l.digits}`, { month: "long", year: "numeric" });
    const a = f.format(days[0]), b = f.format(days[days.length - 1]);
    return a === b ? a : `${a} – ${b}`; // a Hijri month spans two Gregorian months and vice versa
  };
  const dayNum = (d: Date, k: CalendarKind) => toDigits(String(k === "hijri" ? hijriParts(d).day : d.getDate()), l.digits);
  const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(l.lang === "en" ? "en" : l.lang, { weekday: "short" }).format(new Date(2024, 0, 7 + ((i + ws) % 7))));

  const pick = (d: Date | null) => { if (d && blocked(d)) return; setInner(d); onChange?.(d); if (!inline) setOpen(false); };
  const go = (d: Date) => { moved.current = true; setFocus(noon(d)); };
  const shiftMonth = (n: number) => go(n < 0 ? addDays(days[0], -1) : addDays(days[days.length - 1], 1));
  const onKey = (e: KeyboardEvent) => {
    const side = rtl ? -1 : 1;
    const map: Record<string, () => void> = {
      ArrowRight: () => go(addDays(focus, side)), ArrowLeft: () => go(addDays(focus, -side)),
      ArrowDown: () => go(addDays(focus, 7)), ArrowUp: () => go(addDays(focus, -7)),
      Home: () => go(addDays(focus, -((focus.getDay() - ws + 7) % 7))), End: () => go(addDays(focus, 6 - ((focus.getDay() - ws + 7) % 7))),
      PageUp: () => shiftMonth(-1), PageDown: () => shiftMonth(1),
      Enter: () => pick(focus), " ": () => pick(focus), Escape: () => { if (!inline) setOpen(false); },
    };
    if (map[e.key]) { e.preventDefault(); map[e.key](); }
  };
  const other: CalendarKind = kind === "hijri" ? "gregorian" : "hijri";

  const cal = (
    <div className="w-[19rem] space-y-2" role="dialog" aria-modal={inline ? undefined : false} aria-labelledby={headId}>
      <div role="radiogroup" aria-label="Calendar" className="grid grid-cols-2 gap-1 rounded-[var(--ui-radius)] bg-zinc-100 p-1 text-xs dark:bg-zinc-800">
        {(["gregorian", "hijri"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
            className={cn("rounded-[calc(var(--ui-radius)-2px)] py-1 font-medium focus-visible:outline-2 focus-visible:outline-primary", kind === k ? "bg-white shadow-sm dark:bg-zinc-900" : "text-zinc-500")}>{t[k]}</button>
        ))}
      </div>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => shiftMonth(-1)} aria-label={t.prev} className="rounded p-1.5 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-primary dark:hover:bg-zinc-800"><Icon name={rtl ? "chevronRight" : "chevronLeft"} size={16} /></button>
        <div className="flex-1 text-center">
          <p id={headId} aria-live="polite" className="text-sm font-semibold">{monthTitle(kind)}</p>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{monthTitle(other)}</p>
        </div>
        <button type="button" onClick={() => shiftMonth(1)} aria-label={t.next} className="rounded p-1.5 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-primary dark:hover:bg-zinc-800"><Icon name={rtl ? "chevronLeft" : "chevronRight"} size={16} /></button>
      </div>
      <div ref={grid} role="grid" aria-labelledby={headId} onKeyDown={onKey}>
        <div role="row" className="grid grid-cols-7 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
          {weekdays.map((w) => <span key={w} role="columnheader" className="py-1">{w}</span>)}
        </div>
        {Array.from({ length: Math.ceil((lead + days.length) / 7) }, (_, row) => (
          <div key={row} role="row" className="grid grid-cols-7 gap-0.5">
            {Array.from({ length: 7 }, (_, col) => {
              const d = days[row * 7 + col - lead];
              if (!d) return <span key={col} role="gridcell" />;
              const sel = sameDay(d, inner), foc = sameDay(d, focus), off = blocked(d), today = sameDay(d, new Date());
              return (
                <span key={col} role="gridcell" aria-selected={sel}>
                  <button type="button" tabIndex={foc ? 0 : -1} disabled={off} onClick={() => pick(d)} onFocus={() => setFocus(d)}
                    aria-label={`${fmt(d, kind)}, ${fmt(d, other)}`} aria-current={today ? "date" : undefined}
                    className={cn("flex h-11 w-full flex-col items-center justify-center rounded-[var(--ui-radius)] leading-none outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-30",
                      sel ? "bg-primary text-[var(--ui-primary-foreground)]" : "hover:bg-zinc-100 dark:hover:bg-zinc-800", today && !sel && "font-bold text-primary")}>
                    <span className="text-sm">{dayNum(d, kind)}</span>
                    <span className={cn("mt-0.5 text-[10px]", sel ? "opacity-80" : "text-zinc-400")}>{dayNum(d, other)}</span>
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="flex justify-between text-xs">
        <button type="button" onClick={() => pick(noon(new Date()))} className="font-medium text-primary hover:underline">{t.today}</button>
        {inner && <button type="button" onClick={() => pick(null)} className="text-zinc-500 hover:underline">{t.clear}</button>}
      </div>
    </div>
  );

  if (inline) return <div className={className}>{label && <p id={labelId} className="mb-1.5 text-sm font-medium">{label}</p>}{cal}</div>;
  return (
    <div ref={ref} className={cn("relative w-full", className)}>
      {label && <p id={labelId} className="mb-1.5 text-sm font-medium">{label}</p>}
      <button type="button" disabled={disabled} onClick={() => setOpen(!open)} aria-haspopup="dialog" aria-expanded={open} aria-labelledby={label ? labelId : undefined}
        className="flex h-10 w-full items-center gap-2 rounded-[var(--ui-radius)] border border-zinc-300 bg-white px-3 text-start text-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900">
        <Icon name="calendar" size={16} className="shrink-0 text-zinc-400" />
        <span className={cn("flex-1 truncate", !inner && "text-zinc-400")}>{inner ? `${fmt(inner, kind, "short")} · ${fmt(inner, other, "short")}` : placeholder ?? t.choose}</span>
      </button>
      {open && <div className="absolute start-0 top-full z-50 mt-2 rounded-[calc(var(--ui-radius)+4px)] border border-zinc-200 bg-white p-3 shadow-xl motion-safe:animate-[ui-zoom-in_.12s_ease-out] dark:border-zinc-800 dark:bg-zinc-900">{cal}</div>}
    </div>
  );
}
