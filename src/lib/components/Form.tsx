import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type FormEvent, type MutableRefObject, type ReactNode } from "react";
import { cn } from "../utils/cn";

/* ─────────────────────────── Rules ─────────────────────────── */

export interface Rule {
  required?: boolean;
  min?: number;
  max?: number;
  pattern?: RegExp;
  /** Exact length (characters, or items for a list). */
  len?: number;
  /** With required: text made only of spaces counts as empty. */
  whitespace?: boolean;
  type?: "email" | "number" | "url";
  /** Return an error message, or nothing when valid. May be async (e.g. "is this username taken?"). */
  validator?: (value: unknown, values: Record<string, unknown>) => string | undefined | void | Promise<string | undefined | void>;
  message?: string;
}

const isEmpty = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

type Checked = string | undefined | Promise<string | undefined>;

function check(rules: Rule[] | undefined, value: unknown, values: Record<string, unknown>, label: string, from = 0): Checked {
  const list = rules ?? [];
  for (let i = from; i < list.length; i++) {
    const r = list[i];
    if (r.required && (isEmpty(value) || (r.whitespace && typeof value === "string" && !value.trim()))) return r.message ?? `${label} is required`;
    if (isEmpty(value)) continue;
    const str = String(value);
    if (r.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str)) return r.message ?? "Enter a valid email address";
    if (r.type === "url" && !/^https?:\/\/\S+$/.test(str)) return r.message ?? "Enter a valid URL";
    if (r.type === "number" && Number.isNaN(Number(value))) return r.message ?? `${label} must be a number`;
    const size = typeof value === "number" ? value : Array.isArray(value) ? value.length : str.length;
    if (r.len !== undefined && size !== r.len) return r.message ?? `${label} must be exactly ${r.len} characters`;
    if (r.min !== undefined && size < r.min) return r.message ?? (typeof value === "number" ? `${label} must be at least ${r.min}` : `${label} needs at least ${r.min} characters`);
    if (r.max !== undefined && size > r.max) return r.message ?? (typeof value === "number" ? `${label} must be at most ${r.max}` : `${label} can be at most ${r.max} characters`);
    if (r.pattern && !r.pattern.test(str)) return r.message ?? `${label} is not valid`;
    const custom = r.validator?.(value, values);
    if (custom && typeof (custom as Promise<unknown>).then === "function") {
      return (custom as Promise<string | undefined | void>).then(
        (m) => m || check(list, value, values, label, i + 1),
        (e: unknown) => (e instanceof Error && e.message) || r.message || `${label} could not be checked`,
      );
    }
    if (custom) return custom as string;
  }
}

/* ─────────────────────────── Paths ─────────────────────────── */

/** Read "a.b.0.c" from nested values. */
export function getIn(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k]), obj);
}
/** Copy of obj with "a.b.0.c" set to value (arrays for numeric keys). */
export function setIn<T>(obj: T, path: string, value: unknown): T {
  const [k, ...rest] = path.split(".");
  const src = obj as unknown as Record<string, unknown> | unknown[] | undefined;
  const base: Record<string, unknown> = Array.isArray(src) ? ([...src] as unknown as Record<string, unknown>) : { ...(src as Record<string, unknown> | undefined) };
  base[k] = rest.length ? setIn(base[k] ?? (/^\d+$/.test(rest[0]) ? [] : {}), rest.join("."), value) : value;
  return base as unknown as T;
}

/* ─────────────────────────── Schemas ─────────────────────────── */

/**
 * Any Standard Schema (https://standardschema.dev): Zod 3.24+, Valibot 1, ArkType 2 and others.
 * Composa only calls `schema["~standard"].validate`, so there is nothing to install.
 */
export interface StandardSchema<T = unknown> {
  readonly "~standard": {
    readonly validate: (value: unknown) => StandardResult<T> | Promise<StandardResult<T>>;
  };
}
type StandardResult<T> = { value: T; issues?: undefined } | { issues: ReadonlyArray<{ message: string; path?: ReadonlyArray<PropertyKey | { key: PropertyKey }> }> };

/** First message per field path and per top-level field (issues without a path go under ""), and the parsed value when valid. */
async function runSchema(schema: StandardSchema | undefined, values: Record<string, unknown>): Promise<{ errors: Record<string, string>; value?: unknown }> {
  if (!schema) return { errors: {} };
  const res = await schema["~standard"].validate(values);
  if (!res.issues) return { errors: {}, value: res.value };
  const out: Record<string, string> = {};
  for (const i of res.issues ?? []) {
    const segs = (i.path ?? []).map((seg) => String(typeof seg === "object" && seg !== null ? seg.key : seg));
    out[segs.join(".")] ??= i.message;   // the exact field, e.g. "guests.0.email"
    out[segs[0] ?? ""] ??= i.message;   // and its top-level field, as before
  }
  return { errors: out };
}

/* ─────────────────────────── useForm ─────────────────────────── */

/** A field name: a top-level key, or a dotted path into nested values ("address.city", "guests.0.email"). */
export type FieldPath<T> = (keyof T & string) | (string & {});
export type ValidateOn = "submit" | "blur" | "change";

export interface FormInstance<T extends Record<string, unknown> = Record<string, unknown>> {
  values: T;
  errors: Partial<Record<FieldPath<T>, string>>;
  /** Fields the person has left at least once. */
  touched: Partial<Record<FieldPath<T>, boolean>>;
  /** Fields whose async check is running. */
  validating: Partial<Record<FieldPath<T>, boolean>>;
  /** True when the values differ from the initial values. */
  isDirty: boolean;
  getValue: (name: FieldPath<T>) => unknown;
  setValue: (name: FieldPath<T>, value: unknown) => void;
  setValues: (values: Partial<T>) => void;
  setError: (name: FieldPath<T>, error?: string) => void;
  /** Check one field now; resolves to its error, if any. */
  validateField: (name: FieldPath<T>) => Promise<string | undefined>;
  /** Check some fields (or all); resolves to the values, or rejects with the errors. */
  validateFields: (names?: FieldPath<T>[]) => Promise<T>;
  /** Runs every registered rule and the schema; resolves to the values (the schema output when there is one), or rejects with the errors */
  validate: () => Promise<T>;
  reset: () => void;
}

/** Holds the form state. Pass the result to <Form form={…}> to read or set values from outside. */
export interface UseFormOptions<T> {
  /** Validate with Zod, Valibot, ArkType or any Standard Schema, after the per-field rules */
  schema?: StandardSchema<T>;
  /** When fields are checked: on "submit" (then again as they change), when a field is left ("blur"), or on every "change". */
  validateOn?: ValidateOn;
}

type Reg = { rules?: Rule[]; label: string; deps?: string[] };
interface Internals {
  _rules: MutableRefObject<Record<string, Reg>>;
  _schema: MutableRefObject<StandardSchema | undefined>;
  _mode: MutableRefObject<ValidateOn>;
  _onChange: MutableRefObject<((name: string, value: unknown, all: Record<string, unknown>) => void) | undefined>;
  _blur: (name: string) => void;
  _clearErrors: (prefix: string) => void;
}

export function useForm<T extends Record<string, unknown> = Record<string, unknown>>(initialValues: Partial<T> = {}, options: UseFormOptions<T> = {}): FormInstance<T> & Internals {
  const initial = useRef(initialValues);
  const schema = useRef<StandardSchema | undefined>(options.schema);
  if (options.schema) schema.current = options.schema;
  const mode = useRef<ValidateOn>(options.validateOn ?? "submit");
  const onChange = useRef<Internals["_onChange"]["current"]>(undefined);
  const [values, setAll] = useState<T>(initialValues as T);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [validating, setValidating] = useState<Record<string, boolean>>({});
  const rules = useRef<Record<string, Reg>>({});
  const latest = useRef(values);
  const errs = useRef(errors);
  errs.current = errors;
  const runs = useRef<Record<string, number>>({});
  const submitted = useRef(false);

  const validateField = useCallback(async (name: string) => {
    const r = rules.current[name];
    const all = latest.current as Record<string, unknown>;
    const run = (runs.current[name] = (runs.current[name] ?? 0) + 1);
    let res = check(r?.rules, getIn(all, name), all, r?.label ?? name);
    if (res instanceof Promise) {
      setValidating((s) => ({ ...s, [name]: true }));
      try { res = await res; } finally { if (runs.current[name] === run) setValidating(({ [name]: _, ...s }) => s); }
    }
    let err = res as string | undefined;
    if (!err && schema.current) err = (await runSchema(schema.current, latest.current).catch(() => ({ errors: {} as Record<string, string> }))).errors[name];
    if (runs.current[name] === run) setErrors((e) => ({ ...e, [name]: err }));
    return err;
  }, []);

  // A field is re-checked as it changes once it shows an error, after a submit, or always in "change" mode.
  const live = (name: string) => mode.current === "change" || !!errs.current[name] || (submitted.current && !!touched[name]);

  const setValue = useCallback((name: string, value: unknown) => {
    latest.current = setIn(latest.current, name, value);
    setAll(latest.current);
    onChange.current?.(name, value, latest.current);
    if (live(name)) void validateField(name);
    // Fields that depend on this one (e.g. "confirm password") re-check if they already show a result.
    for (const [other, r] of Object.entries(rules.current)) if (other !== name && r.deps?.includes(name) && (errs.current[other] || touched[other])) void validateField(other);
  }, [validateField, touched]); // eslint-disable-line react-hooks/exhaustive-deps

  const validateFields = useCallback(async (names?: string[]) => {
    submitted.current = true;
    const all = latest.current as Record<string, unknown>;
    const list = names ?? Object.keys(rules.current);
    const next: Record<string, string> = {};
    setValidating((s) => ({ ...s, ...Object.fromEntries(list.map((n) => [n, true])) }));
    try {
      await Promise.all(list.map(async (name) => {
        const r = rules.current[name];
        runs.current[name] = (runs.current[name] ?? 0) + 1;
        const err = await check(r?.rules, getIn(all, name), all, r?.label ?? name);
        if (err) next[name] = err;
      }));
    } finally { setValidating((s) => Object.fromEntries(Object.entries(s).filter(([n]) => !list.includes(n)))); }
    const parsed = await runSchema(schema.current, all);
    for (const [name, msg] of Object.entries(parsed.errors)) if (!names || names.includes(name)) next[name] ??= msg;
    setErrors((e) => (names ? { ...e, ...Object.fromEntries(names.map((n) => [n, next[n]])) } : next));
    setTouched((t) => ({ ...t, ...Object.fromEntries(list.map((n) => [n, true])) }));
    if (Object.keys(next).length) throw next;
    // With a schema, return its output (coerced / transformed), like a resolver would
    return (schema.current && !names ? parsed.value : all) as T;
  }, []);

  const isDirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(initial.current), [values]);

  return useMemo(() => ({
    values, errors: errors as FormInstance<T>["errors"], touched: touched as FormInstance<T>["touched"], validating: validating as FormInstance<T>["validating"], isDirty,
    _rules: rules, _schema: schema, _mode: mode, _onChange: onChange,
    _blur: (name: string) => { setTouched((t) => (t[name] ? t : { ...t, [name]: true })); if (mode.current !== "submit" || errs.current[name]) void validateField(name); },
    _clearErrors: (prefix: string) => setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith(prefix)))),
    getValue: (n: string) => getIn(latest.current, n),
    setValue,
    setValues: (v: Partial<T>) => { latest.current = { ...latest.current, ...v }; setAll(latest.current); },
    setError: (n: string, err?: string) => setErrors((e) => ({ ...e, [n]: err })),
    validateField,
    validateFields,
    validate: () => validateFields(),
    reset: () => { latest.current = initial.current as T; setAll(latest.current); setErrors({}); setTouched({}); submitted.current = false; },
  }), [values, errors, touched, validating, isDirty, setValue, validateField, validateFields]);
}

/* ─────────────────────────── Form ─────────────────────────── */

type AnyForm = ReturnType<typeof useForm>;
const FormCtx = createContext<{ form: AnyForm; layout: "vertical" | "horizontal"; disabled?: boolean } | null>(null);

export interface FormProps<T extends Record<string, unknown>> {
  form?: FormInstance<T>;
  initialValues?: Partial<T>;
  /** Zod, Valibot, ArkType or any Standard Schema. Errors show on the FormItem with the same name. */
  schema?: StandardSchema<T>;
  /** When fields are checked: "submit" (default; then live once shown), "blur" or "change". */
  validateOn?: ValidateOn;
  /** Called with the values after every rule passes */
  onFinish?: (values: T) => void | Promise<void>;
  onFinishFailed?: (errors: Record<string, string>) => void;
  /** Called on every change, with the field that changed and all values. */
  onValuesChange?: (changed: { name: string; value: unknown }, values: T) => void;
  layout?: "vertical" | "horizontal";
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function Form<T extends Record<string, unknown>>({ form: external, initialValues, schema, validateOn, onFinish, onFinishFailed, onValuesChange, layout = "vertical", disabled, className, children }: FormProps<T>) {
  const own = useForm<T>(initialValues);
  const form = (external ?? own) as unknown as AnyForm;
  if (schema) form._schema.current = schema as StandardSchema;
  if (validateOn) form._mode.current = validateOn;
  form._onChange.current = onValuesChange ? (name, value, all) => onValuesChange({ name, value }, all as T) : undefined;
  const [busy, setBusy] = useState(false);
  const formEl = useRef<HTMLFormElement>(null);
  // After a failed submit, focus the first invalid field once the errors have rendered.
  const [focusTick, setFocusTick] = useState(0);
  useEffect(() => {
    if (!focusTick) return;
    const first = formEl.current?.querySelector<HTMLElement>('[aria-invalid="true"], [id$="-error"]');
    const target = first?.id.endsWith("-error")
      ? first.parentElement?.querySelector<HTMLElement>("input:not([type=hidden]), textarea, select, button") ?? null
      : first;
    target?.focus();
  }, [focusTick]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const values = await form.validate();
      setBusy(true);
      await onFinish?.(values as T);
    } catch (errs) {
      if (errs && typeof errs === "object" && !(errs instanceof Error)) { setFocusTick((t) => t + 1); onFinishFailed?.(errs as Record<string, string>); }
      else throw errs;
    } finally {
      setBusy(false);
    }
  };
  return (
    <FormCtx.Provider value={{ form, layout, disabled: disabled || busy }}>
      <form ref={formEl} noValidate onSubmit={submit} className={cn("space-y-4", className)}>{children}</form>
    </FormCtx.Provider>
  );
}

/* ─────────────────────────── Form.Item ─────────────────────────── */

export interface FieldControl {
  id: string;
  value: unknown;
  onChange: (value: unknown) => void;
  invalid: boolean;
  /** id of the error (or help) text: pass as aria-describedby */
  describedBy?: string;
  disabled?: boolean;
  /** Call when the control loses focus (FormItem also catches blur from inputs inside it). */
  onBlur: () => void;
  /** An async check is running. */
  validating: boolean;
}

export interface FormItemProps {
  /** Key in the form values. Leave out for a purely visual row (e.g. the submit buttons). */
  name?: string;
  label?: ReactNode;
  rules?: Rule[];
  /** Re-check this field when these fields change (e.g. "password" for a confirm field). */
  dependencies?: string[];
  /** Show this error instead of the form's: for react-hook-form (`errors.email?.message`) or server errors */
  error?: string;
  /** Show the required asterisk without a rule (e.g. when a schema makes the field required) */
  required?: boolean;
  /** Shown under the field when there is no error */
  help?: ReactNode;
  /** Text after the label, e.g. "(optional)" */
  extra?: ReactNode;
  /**
   * Render the control. Wire `value` and `onChange` to any input:
   * `{(f) => <Input id={f.id} value={f.value} onChange={(e) => f.onChange(e.target.value)} />}`
   */
  children: ReactNode | ((field: FieldControl) => ReactNode);
  className?: string;
}

export function FormItem({ name, label, rules, dependencies, error: errorProp, required: requiredProp, help, extra, children, className }: FormItemProps) {
  const ctx = useContext(FormCtx);
  const id = useId();
  const required = requiredProp ?? rules?.some((r) => r.required);
  const labelText = typeof label === "string" ? label : name ?? "This field";
  const entry = { rules, label: labelText, deps: dependencies };
  if (ctx && name) ctx.form._rules.current[name] = entry;
  const reg = ctx?.form._rules;
  const entryRef = useRef(entry);
  entryRef.current = entry;
  // Re-register after Strict Mode's test unmount; forget the field when it really goes away (e.g. a removed list row).
  useEffect(() => { if (!reg || !name) return; reg.current[name] = entryRef.current; return () => { delete reg.current[name]; }; }, [reg, name]);
  const validating = !!(ctx && name && (ctx.form.validating as Record<string, boolean | undefined>)[name]);
  const blur = () => { if (ctx && name) ctx.form._blur(name); };
  const error = errorProp ?? (ctx && name ? (ctx.form.errors as Record<string, string | undefined>)[name] : undefined);
  const field: FieldControl = {
    id,
    value: ctx && name ? getIn(ctx.form.values, name) ?? "" : undefined,
    onChange: (v) => { if (ctx && name) ctx.form.setValue(name, v); },
    invalid: Boolean(error),
    describedBy: error ? `${id}-error` : help || validating ? `${id}-help` : undefined,
    disabled: ctx?.disabled,
    onBlur: blur,
    validating,
  };
  const horizontal = ctx?.layout === "horizontal";
  return (
    <div className={cn(horizontal ? "grid gap-1.5 sm:grid-cols-[10rem_1fr] sm:items-start sm:gap-4" : "space-y-1.5", className)}>
      {label ? (
        <label htmlFor={id} className={cn("block text-sm font-medium text-zinc-800 dark:text-zinc-200", horizontal && "sm:pt-2.5")}>
          {label}
          {required && <span className="ms-0.5 text-red-500" aria-hidden="true">*</span>}
          {extra && <span className="ms-1 font-normal text-zinc-400">{extra}</span>}
        </label>
      ) : horizontal ? <span /> : null}
      <div onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) blur(); }} aria-busy={validating || undefined} className={cn("space-y-1.5", error && "[&_input]:border-red-500 [&_select]:border-red-500 [&_textarea]:border-red-500 [&_button[aria-haspopup]]:border-red-500")}>
        {typeof children === "function" ? children(field) : children}
        {error ? <p id={`${id}-error`} role="alert" className="text-xs text-red-600 motion-safe:animate-[ui-fade-in_.15s] dark:text-red-400">{error}</p> : validating ? <p id={`${id}-help`} role="status" className="flex items-center gap-1.5 text-xs text-zinc-500"><span aria-hidden className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent" />Checking…</p> : help ? <p id={`${id}-help`} className="text-xs text-zinc-500">{help}</p> : null}
      </div>
    </div>
  );
}

/** Read the surrounding form, e.g. to disable the submit button while it sends. */
export function useFormContext() {
  const ctx = useContext(FormCtx);
  if (!ctx) throw new Error("useFormContext must be used inside <Form>");
  return ctx;
}

/* ─────────────────────────── Form.List ─────────────────────────── */

export interface FormListField { key: string; name: string; index: number }
export interface FormListOps {
  add: (value?: unknown, at?: number) => void;
  remove: (index: number) => void;
  move: (from: number, to: number) => void;
}
export interface FormListProps {
  /** Key (or path) of an array in the form values. */
  name: string;
  /** Render one row per item; give its FormItems names like `${field.name}.email`. */
  children: (fields: FormListField[], ops: FormListOps) => ReactNode;
}

let listSeq = 0;
/** A repeating group of fields (guests, line items, phone numbers) with add, remove and reorder. */
export function FormList({ name, children }: FormListProps) {
  const ctx = useContext(FormCtx);
  if (!ctx) throw new Error("FormList must be used inside <Form>");
  const list = (getIn(ctx.form.values, name) as unknown[] | undefined) ?? [];
  const keys = useRef<string[]>([]);
  while (keys.current.length < list.length) keys.current.push(`f${++listSeq}`);
  keys.current.length = list.length;
  const commit = (next: unknown[], nextKeys: string[]) => { keys.current = nextKeys; ctx.form._clearErrors(`${name}.`); ctx.form.setValue(name, next); };
  const ops: FormListOps = {
    add: (value = {}, at = list.length) => { const n = [...list], k = [...keys.current]; n.splice(at, 0, value); k.splice(at, 0, `f${++listSeq}`); commit(n, k); },
    remove: (i) => commit(list.filter((_, j) => j !== i), keys.current.filter((_, j) => j !== i)),
    move: (from, to) => {
      if (to < 0 || to >= list.length || from === to) return;
      const n = [...list], k = [...keys.current];
      n.splice(to, 0, n.splice(from, 1)[0]); k.splice(to, 0, k.splice(from, 1)[0]);
      commit(n, k);
    },
  };
  return <>{children(list.map((_, i) => ({ key: keys.current[i], name: `${name}.${i}`, index: i })), ops)}</>;
}

Form.Item = FormItem;
Form.List = FormList;
