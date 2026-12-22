import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Tr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "./icons";
import { SearchInput } from "./Filters";
import { TableSkeleton } from "./Loaders";
import { Popover } from "./Overlays";
import { EmptyState } from "./Widgets";

/* ─────────────────────────── Pagination ─────────────────────────── */

export interface PaginationProps {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
  /** Pages shown on each side of the current one */
  siblings?: number;
  variant?: "numbers" | "simple";
  className?: string;
}

function pageList(page: number, count: number, sib: number): (number | "…")[] {
  const out: (number | "…")[] = [];
  const lo = Math.max(2, page - sib), hi = Math.min(count - 1, page + sib);
  out.push(1);
  if (lo > 2) out.push("…");
  for (let p = lo; p <= hi; p++) out.push(p);
  if (hi < count - 1) out.push("…");
  if (count > 1) out.push(count);
  return out;
}

const pgBtn = "inline-flex size-8 items-center justify-center rounded-[calc(var(--ui-radius)*0.8)] text-sm transition disabled:pointer-events-none disabled:opacity-40";

export function Pagination({ page, pageCount, onChange, siblings = 1, variant = "numbers", className }: PaginationProps) {
  const go = (p: number) => onChange(Math.max(1, Math.min(pageCount, p)));
  return (
    <nav aria-label="Pagination" className={cn("flex items-center gap-1", className)}>
      <button type="button" className={cn(pgBtn, "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800")} disabled={page <= 1} onClick={() => go(page - 1)} aria-label="Previous page"><Icon name="chevronLeft" size={16} /></button>
      {variant === "simple" ? (
        <span className="px-2 text-sm text-zinc-500 tabular-nums">Page <b className="text-zinc-900 dark:text-white">{page}</b> of {pageCount}</span>
      ) : (
        pageList(page, pageCount, siblings).map((p, i) =>
          p === "…" ? <span key={`e${i}`} className="w-6 text-center text-zinc-400">…</span> : (
            <button key={p} type="button" onClick={() => go(p)} aria-current={p === page ? "page" : undefined}
              className={cn(pgBtn, "tabular-nums", p === page ? "bg-primary font-semibold text-primary-foreground" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800")}>{p}</button>
          ),
        )
      )}
      <button type="button" className={cn(pgBtn, "text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800")} disabled={page >= pageCount} onClick={() => go(page + 1)} aria-label="Next page"><Icon name="chevronRight" size={16} /></button>
    </nav>
  );
}

/* ─────────────────────────── Data table ─────────────────────────── */

export interface Column<T> {
  key: string;
  header: ReactNode;
  /** Value used for sorting and search; defaults to row[key] */
  accessor?: (row: T) => string | number | boolean | null | undefined;
  render?: (row: T) => ReactNode;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  width?: number | string;
  /** Hide this column when the table is narrower than this */
  hideBelow?: "sm" | "md" | "lg";
  /** Users can hide it from the "Columns" menu (default true) */
  hideable?: boolean;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  rowKey: keyof T | ((row: T) => string);
  title?: ReactNode;
  description?: ReactNode;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Rows per page; 0 shows every row */
  pageSize?: number;
  pageSizes?: number[];
  selectable?: boolean;
  /** Rendered in a bar when rows are selected */
  bulkActions?: (selected: T[], clear: () => void) => ReactNode;
  /** Buttons/filters next to the search */
  toolbar?: ReactNode;
  /** Lets users show/hide columns */
  columnToggle?: boolean;
  loading?: boolean;
  density?: "compact" | "normal" | "comfortable";
  striped?: boolean;
  stickyHeader?: boolean;
  /** Max height of the scrolling body (CSS length); use with stickyHeader */
  maxHeight?: string;
  /** "cards" turns rows into stacked cards when the table is narrow; "scroll" scrolls sideways */
  mobile?: "cards" | "scroll";
  emptyState?: ReactNode;
  onRowClick?: (row: T) => void;
  className?: string;
}

const HIDE: Record<string, string> = { sm: "hidden @md:table-cell", md: "hidden @2xl:table-cell", lg: "hidden @4xl:table-cell" };
const PADY = { compact: "py-2", normal: "py-3", comfortable: "py-4" };
const ALIGN = { left: "text-start", center: "text-center", right: "text-end" };

function Checkbox({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate?: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={indeterminate ? "mixed" : checked} aria-label={label} onClick={(e) => { e.stopPropagation(); onChange(); }}
      className={cn("flex size-4 items-center justify-center rounded border transition", checked || indeterminate ? "border-primary bg-primary text-white" : "border-zinc-300 bg-white hover:border-zinc-400 dark:border-zinc-600 dark:bg-zinc-900")}>
      {indeterminate ? <Icon name="minus" size={12} strokeWidth={3} /> : checked && <Icon name="check" size={12} strokeWidth={3} />}
    </button>
  );
}

export function DataTable<T>({
  columns, data, rowKey, title, description, searchable = true, searchPlaceholder = "Search…", pageSize: initialSize = 10, pageSizes = [5, 10, 20, 50],
  selectable = false, bulkActions, toolbar, columnToggle = false, loading = false, density = "normal", striped = false, stickyHeader = false, maxHeight,
  mobile = "cards", emptyState, onRowClick, className,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(initialSize);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(new Set());
  useEffect(() => setSize(initialSize), [initialSize]);

  const keyOf = (r: T) => (typeof rowKey === "function" ? rowKey(r) : String(r[rowKey]));
  const val = (r: T, c: Column<T>) => (c.accessor ? c.accessor(r) : (r as Record<string, unknown>)[c.key]);
  const cols = columns.filter((c) => !hiddenCols.has(c.key));

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = q ? data.filter((r) => columns.some((c) => String(val(r, c) ?? "").toLowerCase().includes(q))) : data;
    if (sort) {
      const c = columns.find((x) => x.key === sort.key);
      if (c) out = [...out].sort((a, b) => {
        const va = val(a, c), vb = val(b, c);
        const r = typeof va === "number" && typeof vb === "number" ? va - vb : String(va ?? "").localeCompare(String(vb ?? ""), undefined, { numeric: true });
        return sort.dir === "asc" ? r : -r;
      });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, query, sort, columns]);

  const pageCount = size ? Math.max(1, Math.ceil(rows.length / size)) : 1;
  const safePage = Math.min(page, pageCount);
  const pageRows = size ? rows.slice((safePage - 1) * size, safePage * size) : rows;
  const selectedRows = data.filter((r) => selected.has(keyOf(r)));
  const allOnPage = pageRows.length > 0 && pageRows.every((r) => selected.has(keyOf(r)));
  const someOnPage = pageRows.some((r) => selected.has(keyOf(r)));

  const toggleSort = (k: string) => setSort((s) => (!s || s.key !== k ? { key: k, dir: "asc" } : s.dir === "asc" ? { key: k, dir: "desc" } : null));
  const toggleRow = (k: string) => setSelected((p) => { const n = new Set(p); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const togglePage = () => setSelected((p) => { const n = new Set(p); pageRows.forEach((r) => (allOnPage ? n.delete(keyOf(r)) : n.add(keyOf(r)))); return n; });
  const clear = () => setSelected(new Set());

  const showHeader = title || description || searchable || toolbar || columnToggle;
  const empty = emptyState ?? <EmptyState icon="inbox" title={query ? "No matching results" : "No data yet"} description={query ? `Nothing matches “${query}”. Try another search.` : "Rows will appear here once they are added."} size="sm" />;

  return (
    <div className={cn("@container overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900", className)}>
      {showHeader && (
        <div className="flex flex-wrap items-center gap-3 border-b border-zinc-200 px-4 py-3.5 sm:px-5 dark:border-zinc-800">
          {(title || description) && (
            <div className="me-auto min-w-0">
              {title && <h3 className="text-base font-semibold text-zinc-900 dark:text-white">{title}</h3>}
              {description && <p className="text-sm text-zinc-500">{description}</p>}
            </div>
          )}
          <div className="flex w-full flex-wrap items-center gap-2 @2xl:w-auto">
            {searchable && <SearchInput value={query} onChange={(v) => { setQuery(v); setPage(1); }} placeholder={searchPlaceholder} className="flex-1 @2xl:w-60 @2xl:flex-none" />}
            {columnToggle && (
              <Popover align="end" className="w-52"
                trigger={<button type="button" className="inline-flex h-10 items-center gap-2 rounded-[var(--ui-radius)] border border-zinc-300 px-3 text-sm hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800"><Icon name="columns" size={16} className="text-zinc-400" /><span className="hidden @md:inline"><Tr>Columns</Tr></span></button>}>
                <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-wide text-zinc-400 uppercase">Show columns</p>
                {columns.filter((c) => c.hideable !== false).map((c) => (
                  <button key={c.key} type="button" onClick={() => setHiddenCols((p) => { const n = new Set(p); n.has(c.key) ? n.delete(c.key) : n.add(c.key); return n; })}
                    className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-start text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
                    <span className={cn("flex size-4 items-center justify-center rounded border", !hiddenCols.has(c.key) ? "border-primary bg-primary text-white" : "border-zinc-300 dark:border-zinc-600")}>{!hiddenCols.has(c.key) && <Icon name="check" size={12} strokeWidth={3} />}</span>
                    {c.header}
                  </button>
                ))}
              </Popover>
            )}
            {toolbar}
          </div>
        </div>
      )}

      {selectable && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-primary/20 bg-primary/5 px-4 py-2.5 text-sm motion-safe:animate-[ui-fade-in_.15s_ease-out] sm:px-5">
          <span className="font-medium"><span className="tabular-nums">{selected.size}</span> selected</span>
          <button type="button" onClick={clear} className="text-zinc-500 hover:text-zinc-900 dark:hover:text-white"><Tr>Clear</Tr></button>
          <div className="ms-auto flex flex-wrap gap-2">{bulkActions?.(selectedRows, clear)}</div>
        </div>
      )}

      {loading ? (
        <TableSkeleton rows={Math.min(size || 6, 6)} columns={Math.min(cols.length, 5)} className="rounded-none border-0" />
      ) : !pageRows.length ? (
        <div className="py-10">{empty}</div>
      ) : (
        <>
          {/* Table: always for "scroll", from @2xl for "cards" */}
          <div className={cn("overflow-auto", mobile === "cards" && "hidden @2xl:block")} style={{ maxHeight }}>
            <table className="w-full border-collapse text-sm">
              <thead className={cn(stickyHeader && "sticky top-0 z-10")}>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
                  {selectable && <th className="w-10 py-2.5 ps-4 sm:ps-5"><Checkbox checked={allOnPage} indeterminate={!allOnPage && someOnPage} onChange={togglePage} label="Select all rows on this page" /></th>}
                  {cols.map((c) => {
                    const dir = sort?.key === c.key ? sort.dir : null;
                    return (
                      <th key={c.key} scope="col" aria-sort={dir ? (dir === "asc" ? "ascending" : "descending") : undefined} style={{ width: c.width }}
                        className={cn("px-4 py-2.5 font-medium whitespace-nowrap first:ps-4 last:pe-4 sm:first:ps-5 sm:last:pe-5", ALIGN[c.align ?? "left"], c.hideBelow && HIDE[c.hideBelow])}>
                        {c.sortable ? (
                          <button type="button" onClick={() => toggleSort(c.key)} className={cn("group inline-flex items-center gap-1 transition hover:text-zinc-900 dark:hover:text-white", dir && "text-zinc-900 dark:text-white")}>
                            {c.header}
                            <Icon name={dir === "asc" ? "arrowUp" : dir === "desc" ? "arrowDown" : "chevronsUpDown"} size={13} className={cn(!dir && "opacity-40 group-hover:opacity-100")} />
                          </button>
                        ) : c.header}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((r, i) => {
                  const k = keyOf(r);
                  const on = selected.has(k);
                  return (
                    <tr key={k} onClick={onRowClick ? () => onRowClick(r) : undefined}
                      className={cn("border-b border-zinc-100 transition-colors last:border-0 dark:border-zinc-800/70", striped && i % 2 === 1 && "bg-zinc-50/60 dark:bg-zinc-800/20",
                        on ? "bg-primary/5" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/40", onRowClick && "cursor-pointer")}>
                      {selectable && <td className={cn("ps-4 sm:ps-5", PADY[density])}><Checkbox checked={on} onChange={() => toggleRow(k)} label="Select row" /></td>}
                      {cols.map((c) => (
                        <td key={c.key} className={cn("px-4 text-zinc-700 first:ps-4 last:pe-4 sm:first:ps-5 sm:last:pe-5 dark:text-zinc-300", PADY[density], ALIGN[c.align ?? "left"], c.hideBelow && HIDE[c.hideBelow])}>
                          {c.render ? c.render(r) : String(val(r, c) ?? "")}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Cards for narrow containers */}
          {mobile === "cards" && (
            <ul className="divide-y divide-zinc-100 @2xl:hidden dark:divide-zinc-800">
              {pageRows.map((r) => {
                const k = keyOf(r);
                const [head, ...rest] = cols;
                return (
                  <li key={k} onClick={onRowClick ? () => onRowClick(r) : undefined} className={cn("flex gap-3 px-4 py-3.5", selected.has(k) && "bg-primary/5", onRowClick && "cursor-pointer")}>
                    {selectable && <div className="pt-0.5"><Checkbox checked={selected.has(k)} onChange={() => toggleRow(k)} label="Select row" /></div>}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{head.render ? head.render(r) : String(val(r, head) ?? "")}</div>
                      <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        {rest.map((c) => (
                          <div key={c.key} className="min-w-0">
                            <dt className="text-xs text-zinc-500">{c.header}</dt>
                            <dd className="truncate text-zinc-800 dark:text-zinc-200">{c.render ? c.render(r) : String(val(r, c) ?? "")}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {size > 0 && !loading && rows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 px-4 py-3 text-sm text-zinc-500 sm:px-5 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <span className="tabular-nums">{(safePage - 1) * size + 1}–{Math.min(safePage * size, rows.length)} of {rows.length}</span>
            <label className="hidden items-center gap-1.5 @md:flex">
              <span>Rows</span>
              <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }} className="h-8 rounded-md border border-zinc-300 bg-white px-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100">
                {pageSizes.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <Pagination page={safePage} pageCount={pageCount} onChange={setPage} />
        </div>
      )}
    </div>
  );
}
