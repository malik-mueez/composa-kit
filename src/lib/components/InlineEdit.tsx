import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

export interface InlineEditProps {
  value?: string;
  defaultValue?: string;
  /** Called with the new text. Return a promise to show a saving state; a rejected promise shows its message and keeps editing. */
  onSave?: (value: string) => void | Promise<void>;
  /** Return an error message to block saving, or null/undefined when the text is valid. */
  validate?: (value: string) => string | null | undefined;
  /** Accessible name, e.g. "Project name". Also used in the edit button label. */
  label: string;
  placeholder?: string;
  maxLength?: number;
  /** Text style of the display and the input. */
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  /** Custom display of the saved value. */
  renderValue?: (value: string) => ReactNode;
  className?: string;
}

const SIZES = { sm: "text-sm", md: "text-base", lg: "text-xl font-semibold" };

/**
 * Text that turns into an input on click or Enter. Enter or blur saves, Esc cancels.
 * Validation and async save errors are announced and keep the field open.
 */
export function InlineEdit({ value, defaultValue = "", onSave, validate, label, placeholder = "Click to edit", maxLength, size = "md", disabled = false, renderValue, className }: InlineEditProps) {
  const tr = useTr(); placeholder = tr(placeholder);
  const id = useId();
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const display = useRef<HTMLButtonElement>(null);
  const refocus = useRef(false);
  const skipBlur = useRef(false);

  useEffect(() => { if (editing) { input.current?.focus(); input.current?.select(); } }, [editing]);
  useEffect(() => { if (!editing && refocus.current) { refocus.current = false; display.current?.focus(); } }, [editing]);

  const start = () => { if (disabled) return; skipBlur.current = false; setDraft(current); setError(null); setStatus(""); setEditing(true); };
  const cancel = () => { skipBlur.current = true; refocus.current = true; setEditing(false); setError(null); setStatus("Edit cancelled"); };
  const save = async (keepFocus: boolean) => {
    if (saving) return;
    const next = draft.trim();
    if (next === current) { skipBlur.current = true; refocus.current = keepFocus; setEditing(false); return; }
    const msg = validate?.(next);
    if (msg) { setError(msg); return; }
    setSaving(true);
    try {
      await onSave?.(next);
      if (value === undefined) setInner(next);
      skipBlur.current = true; refocus.current = keepFocus;
      setEditing(false);
      setStatus("Saved");
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Couldn't save. Try again.");
    } finally { setSaving(false); }
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") { e.preventDefault(); save(true); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancel(); }
  };

  return (
    <div className={cn("inline-flex max-w-full flex-col", className)}>
      {editing ? (
        <span className="relative inline-flex items-center">
          <input ref={input} value={draft} onChange={(e) => { setDraft(e.target.value); if (error) setError(null); }} onKeyDown={onKey} onBlur={() => { if (!skipBlur.current) save(false); }}
            aria-label={label} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined} aria-busy={saving || undefined}
            maxLength={maxLength} placeholder={placeholder} readOnly={saving}
            className={cn("w-full min-w-[8rem] rounded-[calc(var(--ui-radius)*.75)] border bg-white px-2 py-1 text-zinc-900 outline-none focus:ring-2 dark:bg-zinc-900 dark:text-zinc-100", SIZES[size],
              error ? "border-red-500 focus:ring-red-500/20" : "border-primary focus:ring-primary/20", saving && "pe-8")} />
          {saving && <span aria-hidden className="absolute end-2 size-4 rounded-full border-2 border-zinc-300 border-t-primary motion-safe:animate-spin" />}
        </span>
      ) : (
        <button ref={display} type="button" onClick={start} disabled={disabled} aria-label={`${label}: ${current || "empty"}. Edit`}
          className={cn("group inline-flex max-w-full items-center gap-1.5 rounded-[calc(var(--ui-radius)*.75)] border border-transparent px-2 py-1 text-start text-zinc-900 transition hover:border-zinc-200 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60 dark:text-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/60", SIZES[size])}>
          <span className={cn("truncate", !current && "text-zinc-400")}>{current ? (renderValue ? renderValue(current) : current) : placeholder}</span>
          {!disabled && <Icon name="edit" size={14} aria-hidden className="shrink-0 text-zinc-400 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100" />}
        </button>
      )}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 px-2 text-xs text-red-600 dark:text-red-400">{error}</p>}
      <span role="status" aria-live="polite" className="sr-only">{saving ? "Saving…" : status}</span>
    </div>
  );
}
