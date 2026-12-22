import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

/* Cascader: pick a path from nested options (country / region / city). Keyboard, search,
   lazy-loaded levels, pick-any-level and multiple selection with partly-checked parents. */

export interface CascaderOption { value: string; label: string; children?: CascaderOption[]; disabled?: boolean; isLeaf?: boolean }
interface CascaderBase {
  options: CascaderOption[];
  placeholder?: string;
  separator?: string;
  /** Accessible name when there is no visible label. */
  label?: string;
  /** Type to search every path. */
  showSearch?: boolean;
  /** Let people pick a parent too, not only the last level. */
  changeOnSelect?: boolean;
  /** Open the next level on hover instead of click. */
  expandTrigger?: "click" | "hover";
  /** Load a level's children when it is opened. Gets the path of options. */
  loadData?: (path: CascaderOption[]) => Promise<CascaderOption[]>;
  allowClear?: boolean;
  disabled?: boolean;
  /** With multiple: show at most this many tags, then "+N". */
  maxTagCount?: number;
  className?: string;
}
export interface CascaderSingleProps extends CascaderBase { multiple?: false; value?: string[]; defaultValue?: string[]; onChange?: (path: string[], labels: string[]) => void }
export interface CascaderMultipleProps extends CascaderBase { multiple: true; value?: string[][]; defaultValue?: string[][]; onChange?: (paths: string[][], labels: string[][]) => void }
export type CascaderProps = CascaderSingleProps | CascaderMultipleProps;

const SEP = "\u0001";
const keyOf = (p: string[]) => p.join(SEP);

function Mark({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return i < 0 ? <>{text}</> : <>{text.slice(0, i)}<mark className="rounded-sm bg-amber-200/70 text-inherit dark:bg-amber-400/30">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

export function Cascader(props: CascaderProps) {
  const { options, placeholder = "Please select", separator = " / ", label, showSearch, changeOnSelect, expandTrigger = "click", loadData, allowClear, disabled, maxTagCount, className } = props;
  const tr = useTr();
  const uid = useId();
  const multiple = props.multiple === true;
  const [innerOne, setInnerOne] = useState<string[]>(() => (!props.multiple ? props.defaultValue ?? [] : []));
  const [innerMany, setInnerMany] = useState<string[][]>(() => (props.multiple ? props.defaultValue ?? [] : []));
  const one = !props.multiple ? props.value ?? innerOne : [];
  const many = props.multiple ? props.value ?? innerMany : [];
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string[]>([]);
  const [focus, setFocus] = useState({ col: 0, idx: 0 });
  const [q, setQ] = useState("");
  const [loaded, setLoaded] = useState<Record<string, CascaderOption[]>>({});
  const [loading, setLoading] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const control = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const doc = ref.current?.ownerDocument ?? document;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    doc.addEventListener("mousedown", h);
    return () => doc.removeEventListener("mousedown", h);
  });

  const kids = (o: CascaderOption, path: string[]) => o.children ?? loaded[keyOf(path)];
  const canExpand = (o: CascaderOption, path: string[]) => !!kids(o, path)?.length || (!!loadData && !o.isLeaf && !o.children && !loaded[keyOf(path)]);
  const optsAt = (path: string[]) => { let lvl = options; const out: CascaderOption[] = []; for (let i = 0; i < path.length; i++) { const o = lvl.find((x) => x.value === path[i]); if (!o) break; out.push(o); lvl = kids(o, path.slice(0, i + 1)) ?? []; } return out; };
  const labelsOf = (path: string[]) => { const os = optsAt(path); return path.map((v, i) => os[i]?.label ?? v); };

  const columns = useMemo(() => {
    const cols: CascaderOption[][] = [options];
    let lvl = options;
    active.forEach((v, i) => { const o = lvl.find((x) => x.value === v); const c = o && kids(o, active.slice(0, i + 1)); if (c?.length) { cols.push(c); lvl = c; } });
    return cols;
  }, [options, active, loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // Search results: every reachable path (leaves, or any level with changeOnSelect) whose labels contain the query.
  const results = useMemo(() => {
    if (!showSearch || !q.trim()) return [];
    const needle = q.trim().toLowerCase(), out: { path: string[]; labels: string[]; disabled: boolean }[] = [];
    const walk = (lvl: CascaderOption[], path: string[], labels: string[], dis: boolean) => lvl.forEach((o) => {
      const p = [...path, o.value], l = [...labels, o.label], d = dis || !!o.disabled, c = kids(o, p);
      if ((!c?.length || changeOnSelect || multiple) && l.some((x) => x.toLowerCase().includes(needle))) out.push({ path: p, labels: l, disabled: d });
      if (c?.length) walk(c, p, l, d);
    });
    walk(options, [], [], false);
    return out.slice(0, 50);
  }, [q, options, loaded, showSearch, changeOnSelect, multiple]); // eslint-disable-line react-hooks/exhaustive-deps
  const searching = showSearch && q.trim().length > 0;

  // Multiple: leaf paths under a path, and whether a path is fully / partly chosen.
  const leavesUnder = (path: string[]): string[][] => {
    const o = optsAt(path).at(-1);
    if (!o || o.disabled) return [];
    const c = kids(o, path);
    return c?.length ? c.flatMap((x) => leavesUnder([...path, x.value])) : [path];
  };
  const chosen = useMemo(() => new Set(many.map(keyOf)), [many]);
  const stateOf = (path: string[]) => {
    const k = keyOf(path);
    if (chosen.has(k)) return "on";
    const ls = leavesUnder(path);
    if (ls.length && ls.every((l) => chosen.has(keyOf(l)))) return "on";
    return many.some((m) => keyOf(m).startsWith(k + SEP)) ? "some" : "off";
  };

  function close() { setOpen(false); setQ(""); }
  const openUp = () => {
    if (disabled) return;
    const start = multiple ? [] : one;
    const up = start.slice(0, -1), parent = up.length ? optsAt(up).at(-1) : undefined;
    const siblings = parent ? kids(parent, up) ?? [] : options;
    setActive(start);
    setFocus({ col: Math.max(0, start.length - 1), idx: Math.max(0, siblings.findIndex((o) => o.value === start.at(-1))) });
    setOpen(true);
  };
  const commitOne = (path: string[]) => { if (!props.multiple) { setInnerOne(path); props.onChange?.(path, labelsOf(path)); } };
  const commitMany = (paths: string[][]) => { if (props.multiple) { setInnerMany(paths); props.onChange?.(paths, paths.map(labelsOf)); } };
  const toggle = (path: string[]) => {
    const ls = leavesUnder(path), k = keyOf(path);
    const target = ls.length ? ls : [path];
    const allOn = stateOf(path) === "on";
    const rest = many.filter((m) => { const mk = keyOf(m); return !(mk === k || mk.startsWith(k + SEP)) && !target.some((t) => keyOf(t) === mk); });
    commitMany(allOn ? rest : [...rest, ...target]);
  };

  const expand = (col: number, o: CascaderOption) => {
    const path = [...active.slice(0, col), o.value];
    setActive(path);
    if (loadData && !o.isLeaf && !o.children && !loaded[keyOf(path)]) {
      setLoading(keyOf(path));
      loadData(optsAt(path)).then((c) => setLoaded((m) => ({ ...m, [keyOf(path)]: c }))).finally(() => setLoading((l) => (l === keyOf(path) ? null : l)));
    }
    return path;
  };
  const choose = (col: number, idx: number) => {
    const o = columns[col]?.[idx];
    if (!o || o.disabled) return;
    setFocus({ col, idx });
    const path = expand(col, o);
    const more = canExpand(o, path);
    if (multiple) { if (!more) toggle(path); return; }
    if (!more || changeOnSelect) commitOne(path);
    if (!more) close();
  };
  const pickResult = (i: number) => {
    const r = results[i];
    if (!r || r.disabled) return;
    if (multiple) toggle(r.path); else { commitOne(r.path); close(); }
    if (!multiple) setQ("");
  };

  const move = (col: number, from: number, dir: 1 | -1) => {
    const list = columns[col] ?? [];
    for (let i = 1; i <= list.length; i++) { const j = (from + dir * i + list.length) % list.length; if (!list[j].disabled) return j; }
    return from;
  };
  const onKey = (e: KeyboardEvent) => {
    if (disabled) return;
    if (!open) { if (["ArrowDown", "Enter", " "].includes(e.key) && !(showSearch && e.key === " ")) { e.preventDefault(); openUp(); } return; }
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key === "Tab") { close(); return; }
    if (searching) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setFocus((f) => ({ col: -1, idx: Math.max(0, Math.min(results.length - 1, (f.col === -1 ? f.idx : -1) + (e.key === "ArrowDown" ? 1 : -1))) })); }
      if (e.key === "Enter") { e.preventDefault(); pickResult(focus.col === -1 ? focus.idx : 0); }
      return;
    }
    const { col, idx } = focus;
    const cur = columns[col]?.[idx];
    const rtl = ref.current?.closest("[dir=rtl]") != null;
    const fwd = rtl ? "ArrowLeft" : "ArrowRight", back = rtl ? "ArrowRight" : "ArrowLeft";
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setFocus({ col, idx: move(col, idx, e.key === "ArrowDown" ? 1 : -1) }); }
    else if (e.key === "Home" || e.key === "End") { e.preventDefault(); setFocus({ col, idx: e.key === "Home" ? 0 : (columns[col]?.length ?? 1) - 1 }); }
    else if (e.key === fwd && cur && !cur.disabled) { e.preventDefault(); const path = expand(col, cur); if (canExpand(cur, path)) setFocus({ col: col + 1, idx: 0 }); }
    else if (e.key === back && col > 0) { e.preventDefault(); setActive(active.slice(0, col - 1)); setFocus({ col: col - 1, idx: Math.max(0, (columns[col - 1] ?? []).findIndex((o) => o.value === active[col - 1])) }); }
    else if (e.key === "Enter" || (e.key === " " && !showSearch)) {
      e.preventDefault();
      if (multiple && cur && !cur.disabled && e.key === " ") toggle([...active.slice(0, col), cur.value]);
      else choose(col, idx);
    }
  };

  const activeId = !open ? undefined : searching ? (results.length ? `${uid}-s${focus.col === -1 ? focus.idx : 0}` : undefined) : columns[focus.col]?.[focus.idx] ? `${uid}-c${focus.col}-${focus.idx}` : undefined;
  const text = !multiple && one.length ? labelsOf(one).join(separator) : "";
  const tags = multiple ? many.slice(0, maxTagCount ?? many.length) : [];
  const hidden = multiple ? many.length - tags.length : 0;
  const listId = `${uid}-list`;
  const comboProps = {
    role: "combobox" as const, "aria-expanded": open, "aria-haspopup": "listbox" as const, "aria-controls": open ? listId : undefined,
    "aria-activedescendant": activeId, "aria-label": label ?? placeholder, "aria-disabled": disabled || undefined, onKeyDown: onKey,
  };
  const check = (state: string) => (
    <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-[4px] border transition", state !== "off" ? "border-primary bg-primary text-white" : "border-[var(--ui-border)] bg-[var(--ui-surface)]")}>
      {state === "on" ? <Icon name="check" size={11} /> : state === "some" ? <span className="h-0.5 w-2 rounded bg-current" /> : null}
    </span>
  );

  return (
    <div ref={ref} className={cn("relative font-sans", className)}>
      <div onClick={() => { if (!open) openUp(); control.current?.focus(); }}
        className={cn("flex min-h-[var(--ui-control-h,36px)] w-full flex-wrap items-center gap-1 rounded-[var(--ui-radius)] border border-[var(--ui-border)] bg-[var(--ui-surface)] px-2 py-1 text-sm text-[var(--ui-heading)] transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
        {tags.map((p) => (
          <span key={keyOf(p)} className="inline-flex max-w-full items-center gap-1 rounded bg-[var(--ui-surface-raised)] py-0.5 ps-2 pe-1 text-xs">
            <span className="truncate">{labelsOf(p).at(-1)}</span>
            <button type="button" disabled={disabled} aria-label={`${tr("Remove")} ${labelsOf(p).join(separator)}`} onClick={(e) => { e.stopPropagation(); commitMany(many.filter((m) => keyOf(m) !== keyOf(p))); }} className="rounded p-0.5 text-[var(--ui-text-secondary)] hover:text-[var(--ui-heading)]"><Icon name="x" size={11} /></button>
          </span>
        ))}
        {hidden > 0 && <span className="rounded bg-[var(--ui-surface-raised)] px-2 py-0.5 text-xs">+{hidden}</span>}
        {showSearch ? (
          <input ref={control as RefObject<HTMLInputElement>} {...comboProps} aria-autocomplete="list" disabled={disabled} value={q}
            onChange={(e) => { setQ(e.target.value); setFocus({ col: -1, idx: 0 }); if (!open) setOpen(true); }}
            placeholder={(multiple ? many.length : text) ? (multiple ? "" : text) : tr(placeholder)}
            className={cn("min-w-16 flex-1 bg-transparent px-1 py-0.5 outline-none placeholder:text-[var(--ui-text-secondary)]", !multiple && text && !q && "placeholder:text-[var(--ui-heading)]")} />
        ) : (
          <span ref={control as RefObject<HTMLSpanElement>} {...comboProps} tabIndex={disabled ? -1 : 0} className={cn("min-w-0 flex-1 truncate px-1 py-0.5 outline-none", !text && !(multiple && many.length) && "text-[var(--ui-text-secondary)]")}>
            {text || (multiple && many.length ? "" : tr(placeholder))}
          </span>
        )}
        {allowClear && !disabled && (multiple ? many.length > 0 : one.length > 0) ? (
          <button type="button" aria-label={tr("Clear")} onClick={(e) => { e.stopPropagation(); if (multiple) commitMany([]); else commitOne([]); }} className="rounded p-0.5 text-[var(--ui-text-secondary)] hover:text-[var(--ui-heading)]"><Icon name="x" size={13} /></button>
        ) : <Icon name="chevronDown" size={14} className={cn("shrink-0 text-[var(--ui-text-secondary)] transition-transform", open && "rotate-180")} />}
      </div>
      {open && (
        <div id={listId} className="absolute z-50 mt-1 flex max-w-[calc(100vw-2rem)] overflow-x-auto rounded-[var(--ui-radius)] border border-[var(--ui-border)] bg-[var(--ui-surface)] text-sm shadow-lg animate-[ui-fade-up_.12s_ease-out]">
          {searching ? (
            <ul role="listbox" aria-label={label ?? placeholder} aria-multiselectable={multiple || undefined} className="max-h-64 min-w-56 overflow-y-auto py-1">
              {results.map((r, i) => {
                const on = multiple ? stateOf(r.path) : keyOf(one) === keyOf(r.path);
                return (
                  <li key={keyOf(r.path)} id={`${uid}-s${i}`} role="option" aria-selected={on === "on" || on === true} aria-disabled={r.disabled || undefined}
                    onMouseDown={(e) => e.preventDefault()} onClick={() => pickResult(i)}
                    className={cn("flex cursor-pointer items-center gap-2 px-3 py-1.5", (focus.col === -1 ? focus.idx : 0) === i && "bg-[var(--ui-surface-raised)]", r.disabled && "cursor-not-allowed opacity-50")}>
                    {multiple && check(on as string)}
                    <span>{r.labels.map((l, j) => <span key={j}>{j > 0 && <span className="text-[var(--ui-text-secondary)]">{separator}</span>}<Mark text={l} q={q.trim()} /></span>)}</span>
                  </li>
                );
              })}
              {!results.length && <li role="presentation" className="px-3 py-6 text-center text-xs text-[var(--ui-text-secondary)]">{tr("No matches")}</li>}
            </ul>
          ) : columns.map((col, c) => (
            <ul key={c} role="listbox" aria-label={c === 0 ? label ?? placeholder : labelsOf(active.slice(0, c)).at(-1)} aria-multiselectable={multiple || undefined} className="max-h-64 min-w-40 shrink-0 overflow-y-auto border-e border-[var(--ui-border-soft,var(--ui-border))] py-1 last:border-e-0">
              {col.map((o, i) => {
                const path = [...active.slice(0, c), o.value];
                const more = canExpand(o, path), busy = loading === keyOf(path);
                const sel = multiple ? stateOf(path) : one[c] === o.value && keyOf(one.slice(0, c)) === keyOf(active.slice(0, c));
                return (
                  <li key={o.value} id={`${uid}-c${c}-${i}`} role="option" aria-selected={sel === "on" || sel === true} aria-disabled={o.disabled || undefined}
                    onMouseDown={(e) => e.preventDefault()} onClick={() => choose(c, i)}
                    onMouseEnter={() => { if (expandTrigger === "hover" && more && !o.disabled) { expand(c, o); setFocus({ col: c, idx: i }); } }}
                    className={cn("flex cursor-pointer items-center gap-2 px-3 py-1.5", active[c] === o.value && "bg-primary/5", focus.col === c && focus.idx === i && "bg-[var(--ui-surface-raised)]", sel === true && "font-semibold text-primary", o.disabled && "cursor-not-allowed opacity-50")}>
                    {multiple && <span onClick={(e) => { e.stopPropagation(); if (!o.disabled) toggle(path); }}>{check(sel as string)}</span>}
                    <span className="flex-1 whitespace-nowrap">{o.label}</span>
                    {busy ? <span aria-hidden className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent text-[var(--ui-text-secondary)]" />
                      : more ? <Icon name="chevronRight" size={13} className="text-[var(--ui-text-secondary)] rtl:-scale-x-100" /> : null}
                  </li>
                );
              })}
            </ul>
          ))}
          {loading && <p role="status" className="sr-only">{tr("Loading…")}</p>}
        </div>
      )}
    </div>
  );
}

