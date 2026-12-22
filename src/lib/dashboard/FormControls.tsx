import { useEffect, useId, useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent, type ReactNode, type TextareaHTMLAttributes } from "react";
import { useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon, renderIcon, type IconName } from "./icons";

const fieldBase = "w-full rounded-[var(--ui-radius)] border border-zinc-300 bg-white text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

function Field({ id, label, hint, error, children, className }: { id: string; label?: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn("w-full space-y-1.5", className)}>
      {label && <label htmlFor={id} className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">{label}</label>}
      {children}
      {error ? <p className="text-xs text-red-600 dark:text-red-400">{error}</p> : hint ? <p className="text-xs text-zinc-500">{hint}</p> : null}
    </div>
  );
}

/* ─────────────────────────── Checkbox ─────────────────────────── */

export interface CheckboxProps {
  label?: ReactNode;
  description?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  indeterminate?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  /** Marks the box as invalid (red border, aria-invalid) */
  invalid?: boolean;
  /** id of the text that describes an error: set as aria-describedby */
  describedBy?: string;
  className?: string;
}

export function Checkbox({ label, description, checked, defaultChecked = false, indeterminate = false, onChange, disabled, id, invalid, describedBy, className }: CheckboxProps) {
  const [inner, setInner] = useState(checked ?? defaultChecked);
  useEffect(() => { if (checked !== undefined) setInner(checked); }, [checked]);
  const on = inner || indeterminate;
  return (
    <label className={cn("group inline-flex cursor-pointer items-start gap-2.5 text-sm", disabled && "cursor-not-allowed opacity-50", className)}>
      <input type="checkbox" id={id} aria-invalid={invalid || undefined} aria-describedby={describedBy} className="peer sr-only" checked={inner} disabled={disabled} onChange={(e) => { setInner(e.target.checked); onChange?.(e.target.checked); }} />
      <span className={cn("mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30",
        on ? "border-primary bg-primary text-white" : invalid ? "border-red-500 bg-white dark:bg-zinc-900" : "border-zinc-300 bg-white group-hover:border-zinc-400 dark:border-zinc-600 dark:bg-zinc-900")}>
        {indeterminate ? <Icon name="minus" size={12} strokeWidth={3.5} /> : inner && <Icon name="check" size={12} strokeWidth={3.5} className="motion-safe:animate-[ui-zoom-in_.15s_ease-out]" />}
      </span>
      {(label || description) && (
        <span>
          {label && <span className="font-medium text-zinc-800 dark:text-zinc-200">{label}</span>}
          {description && <span className="block text-zinc-500">{description}</span>}
        </span>
      )}
    </label>
  );
}

/* ─────────────────────────── Radio group ─────────────────────────── */

export interface RadioOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  icon?: IconName | ReactNode;
  disabled?: boolean;
}
export interface RadioGroupProps {
  options: RadioOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** "cards" renders selectable tiles (plans, shipping options) */
  variant?: "default" | "cards" | "buttons";
  orientation?: "vertical" | "horizontal";
  label?: ReactNode;
  className?: string;
}

export function RadioGroup({ options, value, defaultValue, onChange, variant = "default", orientation = "vertical", label, className }: RadioGroupProps) {
  const name = useId();
  const [inner, setInner] = useState(value ?? defaultValue ?? "");
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  const pick = (v: string) => { setInner(v); onChange?.(v); };
  return (
    <fieldset className={className}>
      {label && <legend className="mb-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">{label}</legend>}
      <div className={cn(variant === "buttons" ? "inline-flex overflow-hidden rounded-[var(--ui-radius)] border border-zinc-300 dark:border-zinc-700" :
        variant === "cards" ? "grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]" : orientation === "horizontal" ? "flex flex-wrap gap-5" : "space-y-3")}>
        {options.map((o) => {
          const on = o.value === inner;
          const input = <input type="radio" name={name} value={o.value} checked={on} disabled={o.disabled} onChange={() => pick(o.value)} className="peer sr-only" />;
          if (variant === "buttons")
            return (
              <label key={o.value} className={cn("cursor-pointer border-e border-zinc-300 px-4 py-2 text-sm font-medium transition last:border-0 dark:border-zinc-700", on ? "bg-primary text-primary-foreground" : "bg-white text-zinc-700 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800", o.disabled && "cursor-not-allowed opacity-50")}>
                {input}{o.label}
              </label>
            );
          if (variant === "cards")
            return (
              <label key={o.value} className={cn("relative flex cursor-pointer flex-col gap-1 rounded-xl border p-4 transition", on ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900", o.disabled && "cursor-not-allowed opacity-50")}>
                {input}
                {o.icon && <span className={cn("mb-1", on ? "text-primary" : "text-zinc-400")}>{renderIcon(o.icon, 22)}</span>}
                <span className="text-sm font-semibold">{o.label}</span>
                {o.description && <span className="text-xs text-zinc-500">{o.description}</span>}
                <span className={cn("absolute top-3.5 end-3.5 flex size-[18px] items-center justify-center rounded-full border-2 transition", on ? "border-primary bg-primary text-white" : "border-zinc-300 dark:border-zinc-600")}>
                  {on && <Icon name="check" size={11} strokeWidth={3.5} />}
                </span>
              </label>
            );
          return (
            <label key={o.value} className={cn("flex cursor-pointer items-start gap-2.5 text-sm", o.disabled && "cursor-not-allowed opacity-50")}>
              {input}
              <span className={cn("mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-primary/30", on ? "border-primary" : "border-zinc-300 dark:border-zinc-600")}>
                <span className={cn("size-2 rounded-full bg-primary transition-transform", on ? "scale-100" : "scale-0")} />
              </span>
              <span>
                <span className="font-medium text-zinc-800 dark:text-zinc-200">{o.label}</span>
                {o.description && <span className="block text-zinc-500">{o.description}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/* ─────────────────────────── Textarea ─────────────────────────── */

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Shows "12 / 200" and stops input at the limit */
  maxLength?: number;
  /** Grow with the content */
  autoResize?: boolean;
  onChange?: (value: string, e: ChangeEvent<HTMLTextAreaElement>) => void;
}

export function Textarea({ label, hint, error, maxLength, autoResize = false, onChange, className, rows = 4, value, defaultValue, id, ...props }: TextareaProps) {
  const auto = useId();
  const tid = id ?? auto;
  const ref = useRef<HTMLTextAreaElement>(null);
  const [len, setLen] = useState(String(value ?? defaultValue ?? "").length);
  const resize = () => { const el = ref.current; if (autoResize && el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } };
  useEffect(resize, [value, autoResize]);
  // Measure again when the field's width changes or it becomes visible (hidden tab, late stylesheet)
  useEffect(() => {
    const el = ref.current;
    if (!autoResize || !el || typeof ResizeObserver === "undefined") return;
    let w = el.offsetWidth;
    const ro = new ResizeObserver(() => { if (el.offsetWidth !== w) { w = el.offsetWidth; resize(); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, [autoResize]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Field id={tid} label={label} hint={hint} error={error} className={className}>
      <div className="relative">
        <textarea ref={ref} id={tid} rows={rows} maxLength={maxLength} value={value} defaultValue={defaultValue} aria-invalid={Boolean(error)}
          onChange={(e) => { setLen(e.target.value.length); resize(); onChange?.(e.target.value, e); }}
          className={cn(fieldBase, "resize-y px-3 py-2", autoResize && "resize-none overflow-hidden", maxLength && "pb-6", error && "border-red-500 focus:border-red-500 focus:ring-red-500/20")} {...props} />
        {maxLength && <span className={cn("pointer-events-none absolute end-3 bottom-2 text-[11px] tabular-nums", len >= maxLength ? "text-red-500" : "text-zinc-400")}>{len} / {maxLength}</span>}
      </div>
    </Field>
  );
}

/* ─────────────────────────── Number input ─────────────────────────── */

export interface NumberInputProps {
  label?: ReactNode;
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  hint?: ReactNode;
  disabled?: boolean;
  className?: string;
}

export function NumberInput({ label, value, defaultValue = 0, onChange, min = -Infinity, max = Infinity, step = 1, prefix, suffix, hint, disabled, className }: NumberInputProps) {
  const id = useId();
  const [inner, setInner] = useState(value ?? defaultValue);
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  const set = (n: number) => { const v = Math.min(max, Math.max(min, +n.toFixed(6))); setInner(v); onChange?.(v); };
  const btn = "flex w-9 items-center justify-center text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-30 dark:hover:bg-zinc-800 dark:hover:text-white";
  return (
    <Field id={id} label={label} hint={hint} className={className}>
      <div className={cn(fieldBase, "flex h-10 items-stretch overflow-hidden focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20", disabled && "opacity-50")}>
        <button type="button" className={cn(btn, "border-e border-zinc-200 dark:border-zinc-700")} onClick={() => set(inner - step)} disabled={disabled || inner <= min} aria-label="Decrease"><Icon name="minus" size={15} /></button>
        <div className="flex flex-1 items-center gap-1 px-3">
          {prefix && <span className="text-zinc-400">{prefix}</span>}
          <input id={id} type="number" inputMode="decimal" value={Number.isNaN(inner) ? "" : inner} min={min} max={max} step={step} disabled={disabled}
            onChange={(e) => set(Number(e.target.value))}
            className="w-full min-w-0 bg-transparent text-center tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
          {suffix && <span className="text-zinc-400">{suffix}</span>}
        </div>
        <button type="button" className={cn(btn, "border-s border-zinc-200 dark:border-zinc-700")} onClick={() => set(inner + step)} disabled={disabled || inner >= max} aria-label="Increase"><Icon name="plus" size={15} /></button>
      </div>
    </Field>
  );
}

/* ─────────────────────────── Slider ─────────────────────────── */

export interface SliderProps {
  label?: ReactNode;
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Tick labels under the track */
  marks?: number[];
  showValue?: boolean;
  format?: (v: number) => string;
  disabled?: boolean;
  className?: string;
}

export function Slider({ label, value, defaultValue = 50, onChange, min = 0, max = 100, step = 1, marks, showValue = true, format = String, disabled, className }: SliderProps) {
  const id = useId();
  const [inner, setInner] = useState(value ?? defaultValue);
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  const pct = ((inner - min) / (max - min)) * 100;
  return (
    <div className={cn("w-full", disabled && "opacity-50", className)}>
      {(label || showValue) && (
        <div className="mb-2 flex justify-between text-sm">
          <label htmlFor={id} className="font-medium text-zinc-800 dark:text-zinc-200">{label}</label>
          {showValue && <span className="rounded-md bg-zinc-100 px-1.5 text-xs leading-5 font-semibold tabular-nums dark:bg-zinc-800">{format(inner)}</span>}
        </div>
      )}
      <div className="relative flex h-5 items-center">
        <div className="absolute inset-x-0 h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <input id={id} type="range" min={min} max={max} step={step} value={inner} disabled={disabled}
          onChange={(e) => { const v = Number(e.target.value); setInner(v); onChange?.(v); }}
          className="relative w-full cursor-pointer appearance-none bg-transparent focus:outline-none disabled:cursor-not-allowed
            [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:transition [&::-webkit-slider-thumb]:hover:scale-110
            focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-primary/25
            [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-white" />
      </div>
      {marks && (
        <div className="relative mt-1.5 h-4 text-[11px] text-zinc-400">
          {marks.map((m) => <span key={m} className="absolute -translate-x-1/2 tabular-nums" style={{ left: `${((m - min) / (max - min)) * 100}%` }}>{format(m)}</span>)}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── Rating ─────────────────────────── */

export interface RatingProps {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  count?: number;
  size?: number;
  readOnly?: boolean;
  color?: string;
  className?: string;
}

export function Rating({ value, defaultValue = 0, onChange, count = 5, size = 22, readOnly = false, color = "#f59e0b", className }: RatingProps) {
  const [inner, setInner] = useState(value ?? defaultValue);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => { if (value !== undefined) setInner(value); }, [value]);
  const shown = hover ?? inner;
  return (
    <div role={readOnly ? "img" : "radiogroup"} aria-label={`${inner} of ${count} stars`} className={cn("inline-flex gap-0.5", className)} onPointerLeave={() => setHover(null)}>
      {Array.from({ length: count }).map((_, i) => {
        const fill = Math.max(0, Math.min(1, shown - i));
        return (
          <button key={i} type="button" disabled={readOnly} role={readOnly ? undefined : "radio"} aria-checked={readOnly ? undefined : Math.round(inner) === i + 1} aria-label={`${i + 1} star${i ? "s" : ""}`}
            onPointerEnter={() => !readOnly && setHover(i + 1)} onClick={() => { setInner(i + 1); onChange?.(i + 1); }}
            className={cn("relative transition", !readOnly && "cursor-pointer hover:scale-110")} style={{ width: size, height: size }}>
            <Icon name="star" size={size} className="absolute inset-0 text-zinc-200 dark:text-zinc-700" fill="currentColor" stroke="none" />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%`, color }}><Icon name="star" size={size} fill="currentColor" stroke="none" /></span>
          </button>
        );
      })}
    </div>
  );
}

/* ─────────────────────────── File dropzone ─────────────────────────── */

export interface FileDropzoneProps {
  onFiles?: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  /** Bytes */
  maxSize?: number;
  title?: ReactNode;
  hint?: ReactNode;
  /** Show the chosen files with a fake upload progress (for demos) — pass false to manage your own list */
  showList?: boolean;
  className?: string;
}

const prettySize = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1048576).toFixed(1)} MB`);

export function FileDropzone({ onFiles, accept, multiple = true, maxSize, title = "Drop files here or click to upload", hint = "PNG, JPG or PDF up to 10 MB", showList = true, className }: FileDropzoneProps) {
  const [drag, setDrag] = useState(false);
  const [files, setFiles] = useState<{ file: File; error?: string }[]>([]);
  const ref = useRef<HTMLInputElement>(null);
  const take = (list: FileList | null) => {
    if (!list) return;
    const arr = [...list].slice(0, multiple ? undefined : 1);
    setFiles((p) => [...(multiple ? p : []), ...arr.map((f) => ({ file: f, error: maxSize && f.size > maxSize ? `Larger than ${prettySize(maxSize)}` : undefined }))]);
    onFiles?.(arr.filter((f) => !maxSize || f.size <= maxSize));
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files); };
  return (
    <div className={cn("w-full", className)}>
      <button type="button" onClick={() => ref.current?.click()} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
        className={cn("flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition",
          drag ? "scale-[1.01] border-primary bg-primary/5" : "border-zinc-300 hover:border-primary/60 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/40")}>
        <span className={cn("flex size-12 items-center justify-center rounded-full transition", drag ? "bg-primary text-primary-foreground" : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800")}><Icon name="upload" size={22} /></span>
        <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">{title}</span>
        {hint && <span className="text-xs text-zinc-500">{hint}</span>}
      </button>
      <input ref={ref} type="file" accept={accept} multiple={multiple} className="hidden" aria-label="Choose files" tabIndex={-1} onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
      {showList && files.length > 0 && (
        <ul className="mt-3 space-y-2">
          {files.map(({ file, error }, i) => (
            <li key={i} className="flex items-center gap-3 rounded-lg border border-zinc-200 px-3 py-2.5 motion-safe:animate-[ui-fade-up_.2s_ease-out] dark:border-zinc-800">
              <span className={cn("flex size-9 items-center justify-center rounded-lg", error ? "bg-red-500/10 text-red-500" : "bg-primary/10 text-primary")}><Icon name="file" size={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{file.name}</p>
                <p className={cn("text-xs", error ? "text-red-500" : "text-zinc-500")}>{error ?? prettySize(file.size)}</p>
                {!error && <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800"><div className="ui-anim h-full origin-left rounded-full bg-primary" style={{ animation: "ui-grow-x 1.2s ease-out both" }} /></div>}
              </div>
              <button type="button" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} aria-label={`Remove ${file.name}`} className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"><Icon name="trash" size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ─────────────────────────── Tag input ─────────────────────────── */

export interface TagInputProps {
  label?: ReactNode;
  value?: string[];
  defaultValue?: string[];
  onChange?: (tags: string[]) => void;
  placeholder?: string;
  max?: number;
  hint?: ReactNode;
  className?: string;
}

/** Type and press Enter or comma to add; Backspace removes the last tag. */
export function TagInput({ label, value, defaultValue = [], onChange, placeholder = "Add a tag…", max, hint = "Press Enter to add", className }: TagInputProps) {
  const tr = useTr(); placeholder = tr(placeholder);
  const id = useId();
  const [tags, setTags] = useState<string[]>(value ?? defaultValue);
  const [draft, setDraft] = useState("");
  useEffect(() => { if (value) setTags(value); }, [value]);
  const set = (t: string[]) => { setTags(t); onChange?.(t); };
  const add = () => { const t = draft.trim(); if (t && !tags.includes(t) && (!max || tags.length < max)) set([...tags, t]); setDraft(""); };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
    else if (e.key === "Backspace" && !draft && tags.length) set(tags.slice(0, -1));
  };
  return (
    <Field id={id} label={label} hint={max ? `${tags.length}/${max} · ${hint}` : hint} className={className}>
      <div className={cn(fieldBase, "flex min-h-10 flex-wrap items-center gap-1.5 px-2 py-1.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20")}>
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-md bg-primary/10 py-0.5 pe-1 ps-2 text-xs font-medium text-primary motion-safe:animate-[ui-zoom-in_.15s_ease-out]">
            {t}
            <button type="button" onClick={() => set(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`} className="rounded p-0.5 hover:bg-primary/15"><Icon name="x" size={11} strokeWidth={2.5} /></button>
          </span>
        ))}
        <input id={id} value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} onBlur={add} placeholder={tags.length ? "" : placeholder}
          className="min-w-24 flex-1 bg-transparent px-1 py-0.5 outline-none placeholder:text-zinc-400" />
      </div>
    </Field>
  );
}

/* ─────────────────────────── PIN / OTP ─────────────────────────── */

export interface PinInputProps {
  length?: number;
  /** Called on every change with the current code (may be partial). */
  onChange?: (code: string) => void;
  /** Called once all boxes are filled. */
  onComplete?: (code: string) => void;
  /** "numeric" (default) accepts 0-9; "alphanumeric" accepts letters and digits (stored upper-case). */
  type?: "numeric" | "alphanumeric";
  /** Hide characters like a password */
  mask?: boolean;
  /** Error state. Pass a string to show (and announce) a message under the boxes. */
  error?: boolean | string;
  disabled?: boolean;
  /** Accessible name of the group, e.g. "Verification code". */
  label?: string;
  /** Focus the first box on mount. */
  autoFocus?: boolean;
  className?: string;
}

/**
 * One-time code input. Typing auto-advances, Backspace on an empty box goes back and clears it, arrows move,
 * and pasting a full code (into any box) fills every box. The first box carries autocomplete="one-time-code"
 * so phones can offer the code from SMS.
 */
export function PinInput({ length = 6, onChange, onComplete, type = "numeric", mask = false, error = false, disabled = false, label = "Verification code", autoFocus = false, className }: PinInputProps) {
  const id = useId();
  const [vals, setVals] = useState<string[]>(Array(length).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => setVals(Array(length).fill("")), [length]);
  useEffect(() => { if (autoFocus) refs.current[0]?.focus(); }, [autoFocus]);
  const clean = (v: string) => (type === "numeric" ? v.replace(/\D/g, "") : v.replace(/[^a-z0-9]/gi, "").toUpperCase());
  const update = (next: string[]) => {
    setVals(next);
    const code = next.join("");
    onChange?.(code);
    if (next.every(Boolean)) onComplete?.(code);
  };
  const fill = (i: number, raw: string) => {
    const chars = clean(raw);
    if (!chars) return false;
    const next = [...vals];
    chars.slice(0, length - i).split("").forEach((c, k) => (next[i + k] = c));
    update(next);
    refs.current[Math.min(length - 1, i + chars.length)]?.focus();
    return true;
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const next = [...vals];
      if (vals[i]) next[i] = "";
      else if (i > 0) { next[i - 1] = ""; refs.current[i - 1]?.focus(); }
      update(next);
    } else if (e.key === "Delete") { e.preventDefault(); const next = [...vals]; next[i] = ""; update(next); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
      const step = (e.key === "ArrowRight") !== rtl ? 1 : -1;
      refs.current[Math.max(0, Math.min(length - 1, i + step))]?.focus();
    } else if (e.key === "Home") { e.preventDefault(); refs.current[0]?.focus(); }
    else if (e.key === "End") { e.preventDefault(); refs.current[length - 1]?.focus(); }
  };
  const message = typeof error === "string" && error ? error : null;
  return (
    <div className={cn("max-w-full space-y-2", className)}>
      <div role="group" aria-label={label} aria-describedby={message ? `${id}-err` : undefined} className="flex gap-1.5 sm:gap-2">
        {vals.map((v, i) => (
          <input key={i} ref={(el) => { refs.current[i] = el; }} value={v} disabled={disabled}
            inputMode={type === "numeric" ? "numeric" : "text"} pattern={type === "numeric" ? "[0-9]*" : undefined}
            autoComplete={i === 0 ? "one-time-code" : "off"} autoCapitalize="characters" spellCheck={false}
            aria-label={`${type === "numeric" ? "Digit" : "Character"} ${i + 1} of ${length}`} aria-invalid={error ? true : undefined}
            type={mask ? "password" : "text"}
            onChange={(e) => {
              const raw = e.target.value;
              if (!raw) { const next = [...vals]; next[i] = ""; update(next); return; }
              // Typing over a filled box: keep only the new character.
              fill(i, v && raw.length === v.length + 1 ? raw.replace(v, "") : raw);
            }}
            onPaste={(e) => { e.preventDefault(); fill(i, e.clipboardData.getData("text")); }}
            onKeyDown={(e) => onKey(i, e)}
            onFocus={(e) => e.target.select()}
            className={cn(fieldBase, "size-11 min-w-0 px-0 text-center text-lg font-semibold tabular-nums sm:size-12", v && "border-primary",
              error && "border-red-500 focus:border-red-500 focus:ring-red-500/20 motion-safe:animate-[ui-zoom-in_.2s]")} />
        ))}
      </div>
      {message && <p id={`${id}-err`} role="alert" className="text-xs text-red-600 dark:text-red-400">{message}</p>}
    </div>
  );
}
