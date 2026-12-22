import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "../utils/cn";
import { useTr } from "../utils/i18n";

/** Raw cell text by address, e.g. { A1: "Rent", B1: "1200", B3: "=SUM(B1:B2)" }. */
export type SheetCells = Record<string, string>;
export type SheetValue = number | string;

export const colName = (i: number): string => (i >= 26 ? colName(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
const colIndex = (s: string) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const split = (ref: string) => { const m = /^([A-Z]+)(\d+)$/.exec(ref)!; return { c: colIndex(m[1]), r: Number(m[2]) - 1 }; };

const FNS: Record<string, (a: number[]) => number> = {
  SUM: (a) => a.reduce((x, y) => x + y, 0),
  AVG: (a) => { if (!a.length) throw new Error("#DIV/0"); return FNS.SUM(a) / a.length; },
  MIN: (a) => (a.length ? Math.min(...a) : 0),
  MAX: (a) => (a.length ? Math.max(...a) : 0),
  COUNT: (a) => a.length,
  ROUND: (a) => { const p = 10 ** (a[1] ?? 0); return Math.round(a[0] * p) / p; },
  ABS: (a) => Math.abs(a[0]),
};
FNS.AVERAGE = FNS.AVG;

type Tok = { k: "ref" | "range" | "fn" | "num" | "op"; v: string };
function tokenize(src: string): Tok[] {
  const re = /\s*(?:([A-Z]+\d+:[A-Z]+\d+)|([A-Z]+\d+)|([A-Z]+)\s*\(|(\d*\.?\d+(?:E[-+]?\d+)?)|([-+*/^(),%]))/y;
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    if (!src.slice(i).trim()) break;
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) throw new Error("#ERR");
    out.push(m[1] ? { k: "range", v: m[1] } : m[2] ? { k: "ref", v: m[2] } : m[3] ? { k: "fn", v: m[3] } : m[4] ? { k: "num", v: m[4] } : { k: "op", v: m[5] });
    i = re.lastIndex;
  }
  return out;
}

/** Works out every cell. Formulas start with "=" and may use + - * / ^ %, cell refs, ranges (A1:B3) and
 *  SUM, AVG/AVERAGE, MIN, MAX, COUNT, ROUND, ABS. Errors: #ERR, #VALUE, #DIV/0, #CYCLE, #NAME. */
export function evalSheet(cells: SheetCells): Record<string, SheetValue> {
  const out: Record<string, SheetValue> = {};
  const busy = new Set<string>();
  const val = (ref: string): SheetValue => {
    if (ref in out) return out[ref];
    if (busy.has(ref)) throw new Error("#CYCLE");
    busy.add(ref);
    const raw = (cells[ref] ?? "").trim();
    let v: SheetValue;
    try { v = raw.startsWith("=") ? formula(raw.slice(1).toUpperCase()) : raw === "" ? "" : Number.isFinite(Number(raw)) ? Number(raw) : raw; }
    catch (e) { const msg = (e as Error).message; v = msg.startsWith("#") ? msg : "#ERR"; }
    busy.delete(ref);
    out[ref] = v;
    return v;
  };
  const num = (ref: string, strict: boolean): number | null => {
    const v = val(ref);
    if (typeof v === "number") return v;
    if (v.startsWith("#")) throw new Error(v);
    if (v === "") return strict ? 0 : null;
    if (strict) throw new Error("#VALUE");
    return null;
  };
  const formula = (src: string): number => {
    const toks = tokenize(src);
    let p = 0;
    const peek = () => toks[p];
    const eat = (v: string) => { if (peek()?.v !== v) throw new Error("#ERR"); p++; };
    const expr = (): number => { let x = term(); while (peek()?.v === "+" || peek()?.v === "-") x = toks[p++].v === "+" ? x + term() : x - term(); return x; };
    const term = (): number => {
      let x = power();
      while (peek()?.v === "*" || peek()?.v === "/") {
        if (toks[p++].v === "*") x *= power();
        else { const d = power(); if (d === 0) throw new Error("#DIV/0"); x /= d; }
      }
      return x;
    };
    const power = (): number => { const x = unary(); if (peek()?.v === "^") { p++; return x ** power(); } return x; };
    const unary = (): number => {
      if (peek()?.v === "-") { p++; return -unary(); }
      if (peek()?.v === "+") { p++; return unary(); }
      let x = primary();
      while (peek()?.v === "%") { p++; x /= 100; }
      return x;
    };
    const primary = (): number => {
      const t = toks[p++];
      if (!t) throw new Error("#ERR");
      if (t.k === "num") return Number(t.v);
      if (t.k === "ref") return num(t.v, true)!;
      if (t.v === "(") { const x = expr(); eat(")"); return x; }
      if (t.k === "fn") {
        const fn = FNS[t.v];
        if (!fn) throw new Error("#NAME");
        const args: number[] = [];
        if (peek()?.v !== ")") {
          do {
            if (peek()?.v === ",") p++;
            const a = peek();
            if (a?.k === "range") {
              p++;
              const [s, e] = a.v.split(":").map(split);
              for (let r = Math.min(s.r, e.r); r <= Math.max(s.r, e.r); r++)
                for (let c = Math.min(s.c, e.c); c <= Math.max(s.c, e.c); c++) { const n = num(colName(c) + (r + 1), false); if (n !== null) args.push(n); }
            } else args.push(expr());
          } while (peek()?.v === ",");
        }
        eat(")");
        return fn(args);
      }
      throw new Error("#ERR");
    };
    const x = expr();
    if (p < toks.length) throw new Error("#ERR");
    if (!Number.isFinite(x)) throw new Error("#DIV/0");
    return x;
  };
  for (const ref of Object.keys(cells)) if (/^[A-Z]+\d+$/.test(ref)) val(ref);
  return out;
}

/** Moves the relative references in a formula by dr rows and dc columns (used by fill down / right). */
export const shiftFormula = (raw: string, dr: number, dc = 0) =>
  raw.startsWith("=") ? raw.toUpperCase().replace(/\b([A-Z]+)(\d+)\b/g, (_, c: string, r: string) => colName(Math.max(0, colIndex(c) + dc)) + Math.max(1, Number(r) + dr)) : raw;

const show = (v: SheetValue | undefined) => (typeof v === "number" ? String(Math.round(v * 1e10) / 1e10) : v ?? "");

export interface SpreadsheetProps {
  rows?: number;
  cols?: number;
  defaultCells?: SheetCells;
  /** Controlled cells. Use with onChange. */
  cells?: SheetCells;
  onChange?: (cells: SheetCells) => void;
  /** Accessible name of the grid. */
  label?: string;
  className?: string;
}

/** A small spreadsheet: type in cells, formulas with live results, arrow-key moves, Enter/F2 to edit,
 *  Ctrl+D / Ctrl+R to fill down / right, Delete to clear, and copy-paste of blocks from Excel or Sheets. */
export function Spreadsheet({ rows = 12, cols = 6, defaultCells = {}, cells: controlled, onChange, label = "Spreadsheet", className }: SpreadsheetProps) {
  const tr = useTr();
  const [inner, setInner] = useState<SheetCells>(defaultCells);
  const cells = controlled ?? inner;
  const values = useMemo(() => evalSheet(cells), [cells]);
  const [sel, setSel] = useState({ r: 0, c: 0 });
  const [draft, setDraft] = useState<string | null>(null);
  const [bar, setBar] = useState(false);
  const table = useRef<HTMLTableElement>(null);
  const at = (r: number, c: number) => colName(c) + (r + 1);
  const ref = at(sel.r, sel.c);

  const write = (patch: SheetCells) => {
    const next = { ...cells };
    for (const [k, v] of Object.entries(patch)) { if (v === "") delete next[k]; else next[k] = v; }
    if (!controlled) setInner(next);
    onChange?.(next);
  };
  const go = (r: number, c: number) => setSel({ r: Math.max(0, Math.min(rows - 1, r)), c: Math.max(0, Math.min(cols - 1, c)) });
  const commit = (dr = 0, dc = 0) => { if (draft !== null) write({ [ref]: draft }); setDraft(null); go(sel.r + dr, sel.c + dc); };
  useEffect(() => { if (draft === null) table.current?.querySelector<HTMLElement>(`[data-ref="${ref}"]`)?.focus(); }, [ref, draft]);

  const onKey = (e: KeyboardEvent<HTMLTableElement>) => {
    if (draft !== null) return;
    const mod = e.ctrlKey || e.metaKey;
    const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Enter: [0, 0], Tab: [0, e.shiftKey ? -1 : 1] };
    if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); setDraft(cells[ref] ?? ""); return; }
    if (moves[e.key] && e.key !== "Enter") {
      if (e.key === "Tab" && ((sel.c === cols - 1 && !e.shiftKey) || (sel.c === 0 && e.shiftKey))) return;
      e.preventDefault();
      const rtl = getComputedStyle(e.currentTarget).direction === "rtl" && e.key.startsWith("Arrow") ? -1 : 1;
      const [dr, dc] = moves[e.key];
      go(sel.r + dr, sel.c + dc * rtl);
      return;
    }
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); write({ [ref]: "" }); return; }
    if (mod && (e.key === "d" || e.key === "r")) {
      e.preventDefault();
      const down = e.key === "d";
      if (down ? sel.r > 0 : sel.c > 0) write({ [ref]: shiftFormula(cells[at(sel.r - (down ? 1 : 0), sel.c - (down ? 0 : 1))] ?? "", down ? 1 : 0, down ? 0 : 1) });
      return;
    }
    if (!mod && !e.altKey && e.key.length === 1) { e.preventDefault(); setDraft(e.key); }
  };
  const onCopy = (e: ClipboardEvent) => { if (draft !== null) return; e.preventDefault(); e.clipboardData.setData("text/plain", cells[ref] ?? ""); };
  const onCut = (e: ClipboardEvent) => { onCopy(e); if (draft === null) write({ [ref]: "" }); };
  const onPaste = (e: ClipboardEvent) => {
    if (draft !== null) return;
    e.preventDefault();
    const patch: SheetCells = {};
    e.clipboardData.getData("text/plain").replace(/\r?\n$/, "").split(/\r?\n/).forEach((line, i) =>
      line.split("\t").forEach((v, j) => { if (sel.r + i < rows && sel.c + j < cols) patch[at(sel.r + i, sel.c + j)] = v; }));
    write(patch);
  };

  const field = "h-8 w-full bg-transparent px-2 text-sm outline-none";
  return (
    <div className={cn("overflow-hidden rounded-[var(--ui-radius-card)] border border-[var(--ui-border)] bg-[var(--ui-surface)] font-sans text-[var(--ui-text)]", className)}>
      <div className="flex items-center border-b border-[var(--ui-border)] bg-[var(--ui-surface-raised)]">
        <span className="w-14 shrink-0 border-e border-[var(--ui-border)] px-2 text-center font-mono text-xs font-semibold text-[var(--ui-heading)]">{ref}</span>
        <span aria-hidden className="px-2 text-xs text-[var(--ui-text-secondary)] italic">fx</span>
        <input aria-label={`Contents of ${ref}`} value={draft ?? cells[ref] ?? ""} onChange={(e) => setDraft(e.target.value)} className={cn(field, "font-mono")}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(1); } else if (e.key === "Escape") { setDraft(null); } }} onFocus={() => setBar(true)} onBlur={() => { setBar(false); if (draft !== null) commit(); }} />
      </div>
      <div className="overflow-auto">
        <table ref={table} role="grid" aria-label={tr(label)} onKeyDown={onKey} onCopy={onCopy} onCut={onCut} onPaste={onPaste} className="border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky start-0 z-10 w-10 border-e border-b border-[var(--ui-border)] bg-[var(--ui-surface-raised)]"><span className="sr-only">Row</span></th>
              {Array.from({ length: cols }, (_, c) => <th key={c} scope="col" className={cn("min-w-28 border-e border-b border-[var(--ui-border)] bg-[var(--ui-surface-raised)] py-1 text-xs font-medium text-[var(--ui-text-secondary)]", c === sel.c && "text-primary")}>{colName(c)}</th>)}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, r) => (
              <tr key={r}>
                <th scope="row" className={cn("sticky start-0 z-10 border-e border-b border-[var(--ui-border)] bg-[var(--ui-surface-raised)] px-2 text-xs font-medium text-[var(--ui-text-secondary)]", r === sel.r && "text-primary")}>{r + 1}</th>
                {Array.from({ length: cols }, (_, c) => {
                  const k = at(r, c), on = r === sel.r && c === sel.c, v = values[k];
                  const isErr = typeof v === "string" && v.startsWith("#");
                  return (
                    <td key={c} role="gridcell" data-ref={k} tabIndex={on ? 0 : -1} aria-selected={on} aria-label={`${k}${cells[k]?.startsWith("=") ? `, formula ${cells[k]}` : ""}`}
                      onClick={() => { if (!on) { commit(); go(r, c); } }} onDoubleClick={() => { go(r, c); setDraft(cells[k] ?? ""); }}
                      className={cn("relative h-8 border-e border-b border-[var(--ui-border-soft)] p-0 outline-none", on && "outline-2 -outline-offset-2 outline-primary")}>
                      {on && draft !== null && !bar ? (
                        <input autoFocus aria-label={`Edit ${k}`} value={draft} onChange={(e) => setDraft(e.target.value)} className={field}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") { e.preventDefault(); commit(e.shiftKey ? -1 : 1); }
                            else if (e.key === "Tab") { e.preventDefault(); commit(0, e.shiftKey ? -1 : 1); }
                            else if (e.key === "Escape") { e.preventDefault(); setDraft(null); }
                          }} onBlur={() => commit()} />
                      ) : (
                        <span className={cn("block truncate px-2 leading-8", typeof v === "number" && "text-end tabular-nums", isErr && "font-medium text-red-600 dark:text-red-400")}>{show(v)}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
