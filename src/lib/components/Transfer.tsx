import { useState, type ReactNode } from "react";
import { useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

/* Transfer: move items between two lists. Search, select all (with partly-selected state),
   paging for long lists, double-click to move, one-way mode and custom item rendering. */

export interface TransferItem { key: string; title: string; description?: string; disabled?: boolean }
export type TransferDirection = "left" | "right";
export interface TransferProps {
  dataSource: TransferItem[];
  targetKeys?: string[];
  defaultTargetKeys?: string[];
  /** New target keys, the direction and the keys that moved. */
  onChange?: (keys: string[], direction: TransferDirection, moved: string[]) => void;
  /** Controlled checked keys (both sides). */
  selectedKeys?: string[];
  onSelectChange?: (keys: string[]) => void;
  titles?: [ReactNode, ReactNode];
  showSearch?: boolean;
  /** Custom search match; default: title or description contains the text. */
  filterOption?: (query: string, item: TransferItem) => boolean;
  /** Draw each row yourself. */
  render?: (item: TransferItem) => ReactNode;
  /** Items per page in each list (paging appears when a list is longer). */
  pageSize?: number;
  /** Only move to the right; each chosen item gets a remove button. */
  oneWay?: boolean;
  disabled?: boolean;
  /** List height in px. */
  listHeight?: number;
  className?: string;
}

const matches = (q: string, i: TransferItem) => { const n = q.trim().toLowerCase(); return !n || i.title.toLowerCase().includes(n) || !!i.description?.toLowerCase().includes(n); };

export function Transfer({ dataSource, targetKeys, defaultTargetKeys = [], onChange, selectedKeys, onSelectChange, titles = ["Available", "Selected"], showSearch = true, filterOption = matches, render, pageSize, oneWay, disabled, listHeight = 256, className }: TransferProps) {
  const tr = useTr();
  const [inner, setInner] = useState(defaultTargetKeys);
  const target = targetKeys ?? inner;
  const [innerChecked, setInnerChecked] = useState<string[]>([]);
  const checked = selectedKeys ?? innerChecked;
  const [q, setQ] = useState(["", ""]);
  const [page, setPage] = useState([0, 0]);
  const [notice, setNotice] = useState("");
  const byKey = new Map(dataSource.map((d) => [d.key, d]));
  const setChecked = (next: string[]) => { if (!selectedKeys) setInnerChecked(next); onSelectChange?.(next); };

  const commit = (keys: string[], toRight: boolean) => {
    const ok = keys.filter((k) => !byKey.get(k)?.disabled && target.includes(k) !== toRight);
    if (!ok.length || disabled) return;
    const next = toRight ? [...target, ...ok] : target.filter((k) => !ok.includes(k));
    setInner(next);
    onChange?.(next, toRight ? "right" : "left", ok);
    setChecked(checked.filter((k) => !ok.includes(k)));
    setNotice(`${ok.length} ${tr(ok.length === 1 ? "item moved to" : "items moved to")} ${toRight ? (typeof titles[1] === "string" ? titles[1] : tr("Selected")) : (typeof titles[0] === "string" ? titles[0] : tr("Available"))}`);
  };
  const move = (toRight: boolean) => commit(checked, toRight);

  const pane = (side: 0 | 1) => {
    const right = side === 1;
    const items = (right ? target.map((k) => byKey.get(k)).filter((x): x is TransferItem => !!x) : dataSource.filter((d) => !target.includes(d.key))).filter((d) => filterOption(q[side], d));
    const usable = items.filter((i) => !i.disabled);
    const on = usable.filter((i) => checked.includes(i.key));
    const pages = pageSize ? Math.max(1, Math.ceil(items.length / pageSize)) : 1;
    const pg = Math.min(page[side], pages - 1);
    const shown = pageSize ? items.slice(pg * pageSize, pg * pageSize + pageSize) : items;
    const title = titles[side];
    const name = typeof title === "string" ? title : right ? tr("Selected") : tr("Available");
    const allOn = usable.length > 0 && on.length === usable.length;
    const checkMode = !(oneWay && right);
    return (
      <section aria-label={name} className={cn("flex w-full min-w-0 flex-col rounded-[var(--ui-radius)] border border-[var(--ui-border)] bg-[var(--ui-surface)] sm:w-60", disabled && "opacity-60")}>
        <header className="flex items-center gap-2 border-b border-[var(--ui-border)] px-3 py-2 text-xs">
          {checkMode && (
            <input type="checkbox" disabled={disabled || !usable.length} aria-label={`${tr("Select all")} ${name}`} checked={allOn}
              ref={(el) => { if (el) el.indeterminate = on.length > 0 && !allOn; }}
              onChange={() => setChecked(allOn ? checked.filter((k) => !usable.some((u) => u.key === k)) : [...new Set([...checked, ...usable.map((u) => u.key)])])}
              className="accent-[var(--ui-primary)]" />
          )}
          <span className="text-[var(--ui-text-secondary)]">{checkMode && on.length ? `${on.length}/` : ""}{items.length} {tr(items.length === 1 ? "item" : "items")}</span>
          <b className="ms-auto truncate text-[var(--ui-heading)]">{title}</b>
          {oneWay && right && target.length > 0 && <button type="button" disabled={disabled} onClick={() => commit(usable.map((u) => u.key), false)} className="text-primary hover:underline">{tr("Clear")}</button>}
        </header>
        {showSearch && (
          <div className="p-2">
            <input type="search" disabled={disabled} value={q[side]} onChange={(e) => { const v = e.target.value; setQ((s) => (right ? [s[0], v] : [v, s[1]])); setPage((p) => (right ? [p[0], 0] : [0, p[1]])); }}
              placeholder={tr("Search")} aria-label={`${tr("Search")} ${name}`}
              className="w-full rounded-[var(--ui-radius-sm,6px)] border border-[var(--ui-border)] bg-transparent px-2 py-1 text-sm outline-none focus:border-primary" />
          </div>
        )}
        <ul className="flex-1 overflow-y-auto" style={{ height: listHeight }}>
          {shown.map((i) => (
            <li key={i.key}>
              {checkMode ? (
                <label onDoubleClick={() => commit([i.key], !right)} className={cn("flex items-start gap-2 px-3 py-1.5 text-sm hover:bg-[var(--ui-row-hover,var(--ui-surface-raised))]", i.disabled || disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer")}>
                  <input type="checkbox" disabled={i.disabled || disabled} className="mt-0.5 accent-[var(--ui-primary)]" checked={checked.includes(i.key)} onChange={() => setChecked(checked.includes(i.key) ? checked.filter((k) => k !== i.key) : [...checked, i.key])} />
                  <span className="min-w-0 flex-1">{render ? render(i) : <><span className="block text-[var(--ui-heading)]">{i.title}</span>{i.description && <span className="text-xs text-[var(--ui-text-secondary)]">{i.description}</span>}</>}</span>
                </label>
              ) : (
                <div className="flex items-start gap-2 px-3 py-1.5 text-sm">
                  <span className="min-w-0 flex-1">{render ? render(i) : <><span className="block text-[var(--ui-heading)]">{i.title}</span>{i.description && <span className="text-xs text-[var(--ui-text-secondary)]">{i.description}</span>}</>}</span>
                  <button type="button" disabled={i.disabled || disabled} aria-label={`${tr("Remove")} ${i.title}`} onClick={() => commit([i.key], false)} className="rounded p-0.5 text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-raised)] hover:text-[var(--ui-heading)] disabled:opacity-40"><Icon name="x" size={13} /></button>
                </div>
              )}
            </li>
          ))}
          {!items.length && <li className="py-10 text-center text-xs text-[var(--ui-text-secondary)]">{q[side] ? tr("No matches") : tr("No data")}</li>}
        </ul>
        {pages > 1 && (
          <nav aria-label={`${name} ${tr("pages")}`} className="flex items-center justify-end gap-1 border-t border-[var(--ui-border)] px-2 py-1.5 text-xs text-[var(--ui-text-secondary)]">
            <button type="button" aria-label={tr("Previous page")} disabled={pg === 0} onClick={() => setPage((p) => (right ? [p[0], pg - 1] : [pg - 1, p[1]]))} className="rounded p-1 hover:bg-[var(--ui-surface-raised)] disabled:opacity-40"><Icon name="chevronLeft" size={13} className="rtl:-scale-x-100" /></button>
            <span>{pg + 1} / {pages}</span>
            <button type="button" aria-label={tr("Next page")} disabled={pg >= pages - 1} onClick={() => setPage((p) => (right ? [p[0], pg + 1] : [pg + 1, p[1]]))} className="rounded p-1 hover:bg-[var(--ui-surface-raised)] disabled:opacity-40"><Icon name="chevronRight" size={13} className="rtl:-scale-x-100" /></button>
          </nav>
        )}
      </section>
    );
  };
  const canRight = checked.some((k) => !target.includes(k) && byKey.has(k) && !byKey.get(k)!.disabled);
  const canLeft = !oneWay && checked.some((k) => target.includes(k) && !byKey.get(k)?.disabled);
  const arrow = "flex size-8 items-center justify-center rounded-md border border-[var(--ui-border)] transition enabled:bg-primary enabled:text-white disabled:opacity-40";
  return (
    <div className={cn("flex flex-col items-stretch gap-3 font-sans sm:flex-row sm:items-center", className)}>
      {pane(0)}
      <div className="flex justify-center gap-2 sm:flex-col">
        <button type="button" aria-label={tr("Move to selected")} disabled={disabled || !canRight} onClick={() => move(true)} className={arrow}><Icon name="chevronRight" size={15} className="rotate-90 sm:rotate-0 rtl:sm:-scale-x-100" /></button>
        {!oneWay && <button type="button" aria-label={tr("Move back")} disabled={disabled || !canLeft} onClick={() => move(false)} className={arrow}><Icon name="chevronLeft" size={15} className="rotate-90 sm:rotate-0 rtl:sm:-scale-x-100" /></button>}
      </div>
      {pane(1)}
      <p role="status" aria-live="polite" className="sr-only">{notice}</p>
    </div>
  );
}
