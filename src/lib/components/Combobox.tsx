import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

export interface ComboboxOption { value: string; label: string; description?: string; disabled?: boolean }

export interface ComboboxProps {
  /** Static options. Filtered by the typed text (case-insensitive). Ignored when `loadOptions` is set. */
  options?: ComboboxOption[];
  /** Async search: called (debounced) with the typed text; return the matching options. */
  loadOptions?: (query: string, signal: AbortSignal) => Promise<ComboboxOption[]>;
  /** Pick several values (shown as removable chips). */
  multiple?: boolean;
  /** Controlled value: a value string, or an array of them with `multiple`. */
  value?: string | string[] | null;
  defaultValue?: string | string[] | null;
  onChange?: (value: string | string[] | null) => void;
  label?: ReactNode;
  placeholder?: string;
  hint?: ReactNode;
  error?: ReactNode;
  disabled?: boolean;
  /** Shown when nothing matches. */
  emptyText?: ReactNode;
  loadingText?: ReactNode;
  /** Debounce for `loadOptions`, in ms. */
  debounce?: number;
  className?: string;
}

const asList = (v: string | string[] | null | undefined) => (v == null ? [] : Array.isArray(v) ? v : [v]);

/**
 * Searchable select following the WAI-ARIA combobox pattern (editable, list autocomplete):
 * focus stays in the input, the active option is announced via aria-activedescendant.
 * Keys: ↓/↑ move, Home/End jump, Enter selects, Esc closes (or clears the text), Backspace removes the last chip.
 */
export function Combobox({ options = [], loadOptions, multiple = false, value, defaultValue = null, onChange, label, placeholder = "Search…", hint, error,
  disabled = false, emptyText = "No results", loadingText = "Loading…", debounce = 250, className }: ComboboxProps) {
  const tr = useTr(); placeholder = tr(placeholder); emptyText = tr(emptyText);
  const id = useId();
  const [inner, setInner] = useState<string[]>(asList(defaultValue));
  const selected = value !== undefined ? asList(value) : inner;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [remote, setRemote] = useState<ComboboxOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [known, setKnown] = useState<Record<string, string>>({});
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Async search, debounced and cancelled when the text changes.
  useEffect(() => {
    if (!loadOptions || !open) return;
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(() => {
      loadOptions(query, ctrl.signal).then((r) => { if (!ctrl.signal.aborted) { setRemote(r); setLoading(false); } })
        .catch(() => { if (!ctrl.signal.aborted) { setRemote([]); setLoading(false); } });
    }, debounce);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [loadOptions, query, open, debounce]);

  const list = useMemo(() => {
    if (loadOptions) return remote;
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [loadOptions, remote, options, query]);
  useEffect(() => setActive(0), [list]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const doc = root.current?.ownerDocument ?? document;
    const on = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    doc.addEventListener("pointerdown", on);
    return () => doc.removeEventListener("pointerdown", on);
  }, [open]);

  const labelOf = (v: string) => known[v] ?? options.find((o) => o.value === v)?.label ?? v;
  const commit = (next: string[]) => {
    if (value === undefined) setInner(next);
    onChange?.(multiple ? next : next[0] ?? null);
  };
  const pick = (o: ComboboxOption) => {
    if (o.disabled) return;
    setKnown((k) => ({ ...k, [o.value]: o.label }));
    if (multiple) { commit(selected.includes(o.value) ? selected.filter((v) => v !== o.value) : [...selected, o.value]); setQuery(""); }
    else { commit([o.value]); setQuery(""); setOpen(false); }
    input.current?.focus();
  };
  const move = (to: number) => {
    if (!list.length) return;
    let i = (to + list.length) % list.length, n = 0;
    while (list[i].disabled && n++ < list.length) i = (i + (to < active ? -1 : 1) + list.length) % list.length;
    setActive(i);
    root.current?.querySelector(`#${CSS.escape(`${id}-opt-${i}`)}`)?.scrollIntoView({ block: "nearest" });
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) setOpen(true); else move(active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (!open) setOpen(true); else move(active - 1); }
    else if (e.key === "Home" && open) { e.preventDefault(); move(0); }
    else if (e.key === "End" && open) { e.preventDefault(); move(list.length - 1); }
    else if (e.key === "Enter" && open && list[active]) { e.preventDefault(); pick(list[active]); }
    else if (e.key === "Escape") { if (open) { e.preventDefault(); setOpen(false); } else if (query) setQuery(""); }
    else if (e.key === "Backspace" && multiple && !query && selected.length) commit(selected.slice(0, -1));
    else if (e.key === "Tab") setOpen(false);
  };

  const single = !multiple && selected[0] ? labelOf(selected[0]) : "";
  const listId = `${id}-list`;
  const shown = open && !disabled;
  const activeId = shown && list[active] ? `${id}-opt-${active}` : undefined;

  return (
    <div ref={root} className={cn("relative w-full space-y-1.5", className)}>
      {label && <label htmlFor={`${id}-input`} id={`${id}-label`} className="block text-sm font-medium text-zinc-800 dark:text-zinc-200">{label}</label>}
      <div onClick={() => { if (!disabled) { input.current?.focus(); setOpen(true); } }}
        className={cn("flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-[var(--ui-radius)] border bg-white px-2.5 py-1.5 text-sm transition focus-within:ring-2 dark:bg-zinc-900",
          error ? "border-red-500 focus-within:ring-red-500/20" : "border-zinc-300 focus-within:border-primary focus-within:ring-primary/20 dark:border-zinc-700",
          disabled && "cursor-not-allowed opacity-50")}>
        {multiple && selected.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-md bg-zinc-100 py-0.5 ps-2 pe-1 text-xs font-medium text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
            {labelOf(v)}
            <button type="button" disabled={disabled} onClick={(e) => { e.stopPropagation(); commit(selected.filter((x) => x !== v)); }} aria-label={`Remove ${labelOf(v)}`}
              className="rounded p-0.5 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-primary dark:hover:bg-zinc-700 dark:hover:text-white"><Icon name="x" size={12} /></button>
          </span>
        ))}
        <input ref={input} id={`${id}-input`} role="combobox" aria-expanded={shown} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={activeId}
          aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-help` : undefined} disabled={disabled} autoComplete="off"
          value={open || multiple ? query : single} placeholder={multiple && selected.length ? "" : single || placeholder}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onFocus={() => setQuery("")} onKeyDown={onKey}
          className="min-w-[6rem] flex-1 bg-transparent py-0.5 text-zinc-900 outline-none placeholder:text-zinc-400 disabled:cursor-not-allowed dark:text-zinc-100" />
        {loading && shown ? <span aria-hidden className="size-4 shrink-0 rounded-full border-2 border-zinc-300 border-t-primary motion-safe:animate-spin" />
          : <Icon name="search" size={16} aria-hidden className="shrink-0 text-zinc-400" />}
      </div>
      {shown && (
        <div className="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-[var(--ui-radius)] border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
          <ul id={listId} role="listbox" aria-labelledby={label ? `${id}-label` : undefined} aria-label={label ? undefined : placeholder} aria-multiselectable={multiple || undefined} aria-busy={loading || undefined}
            className="max-h-60 overflow-y-auto p-1">
            {list.map((o, i) => {
              const sel = selected.includes(o.value);
              return (
                <li key={o.value} id={`${id}-opt-${i}`} role="option" aria-selected={sel} aria-disabled={o.disabled || undefined}
                  onPointerDown={(e) => e.preventDefault()} onClick={() => pick(o)} onPointerMove={() => !o.disabled && setActive(i)}
                  className={cn("flex cursor-pointer items-center gap-2 rounded-[calc(var(--ui-radius)*.75)] px-2.5 py-2 text-sm text-zinc-800 dark:text-zinc-200",
                    i === active && "bg-zinc-100 dark:bg-zinc-800", o.disabled && "cursor-not-allowed opacity-50")}>
                  <span className="min-w-0 flex-1"><span className="block truncate">{o.label}</span>{o.description && <span className="block truncate text-xs text-zinc-500">{o.description}</span>}</span>
                  {sel && <Icon name="check" size={16} aria-hidden className="shrink-0 text-primary" />}
                </li>
              );
            })}
          </ul>
          <div role="status" aria-live="polite" className={cn(!(loading || !list.length) && "sr-only")}>
            {loading ? <p className="px-3 py-2.5 text-sm text-zinc-500">{loadingText}</p>
              : !list.length ? <p className="px-3 py-2.5 text-sm text-zinc-500">{emptyText}</p>
              : `${list.length} result${list.length === 1 ? "" : "s"}`}
          </div>
        </div>
      )}
      {(error || hint) && <p id={`${id}-help`} className={cn("text-xs", error ? "text-red-600 dark:text-red-400" : "text-zinc-500")}>{error || hint}</p>}
    </div>
  );
}
