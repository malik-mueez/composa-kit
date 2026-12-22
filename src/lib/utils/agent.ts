// Agent UI helpers: token cost maths and line diffs. Pure functions, no dependencies.

export interface Pricing { /** per million input tokens */ input: number; /** per million output tokens */ output: number }
export const costOf = (input: number, output: number, p: Pricing) => (input * p.input + output * p.output) / 1e6;
/** 950 → "950", 12_400 → "12.4k", 1_250_000 → "1.25M" */
export const formatTokens = (n: number) => (n < 1000 ? String(n) : n < 1e6 ? `${+(n / 1000).toFixed(1)}k` : `${+(n / 1e6).toFixed(2)}M`);
/** "$0.0042" for small amounts, "$1.23" otherwise. */
export const formatCost = (usd: number, symbol = "$") => `${symbol}${usd < 0.01 && usd > 0 ? usd.toFixed(4) : usd.toFixed(2)}`;
export type Level = "ok" | "warn" | "danger";
export const usageLevel = (used: number, max: number, warn = 0.7, danger = 0.9): Level => (max <= 0 ? "ok" : used / max >= danger ? "danger" : used / max >= warn ? "warn" : "ok");

export type DiffOp = { op: " " | "-" | "+"; text: string; old?: number; new?: number };
export interface Hunk { id: number; oldStart: number; newStart: number; lines: DiffOp[] }

/** Line diff (LCS) as ops with old/new line numbers. */
export function diffLines(a: string[], b: string[]): DiffOp[] {
  const n = a.length, m = b.length, w = m + 1, dp = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i * w + j] = a[i] === b[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
  const out: DiffOp[] = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { out.push({ op: " ", text: a[i], old: i + 1, new: j + 1 }); i++; j++; }
    else if (j < m && (i >= n || dp[i * w + j + 1] >= dp[(i + 1) * w + j])) { out.push({ op: "+", text: b[j], new: j + 1 }); j++; }
    else { out.push({ op: "-", text: a[i], old: i + 1 }); i++; }
  }
  return out;
}

/** Groups a diff into hunks with `context` unchanged lines around each change. */
export function toHunks(ops: DiffOp[], context = 3): Hunk[] {
  const spans: { lo: number; hi: number }[] = [];
  ops.forEach((o, k) => {
    if (o.op === " ") return;
    const lo = Math.max(0, k - context), hi = Math.min(ops.length - 1, k + context), last = spans[spans.length - 1];
    if (last && lo <= last.hi + 1) last.hi = hi; else spans.push({ lo, hi });
  });
  return spans.map(({ lo, hi }, id) => {
    const lines = ops.slice(lo, hi + 1);
    return { id, oldStart: lines.find((l) => l.old)?.old ?? 0, newStart: lines.find((l) => l.new)?.new ?? 0, lines };
  });
}

/**
 * Applies only the accepted hunks: rejected hunks keep the old lines.
 * Returns the resulting text.
 */
export function applyHunks(oldText: string, newText: string, accepted: ReadonlySet<number>, context = 3): string {
  const ops = diffLines(oldText.split("\n"), newText.split("\n")), hunks = toHunks(ops, context);
  const owner = new Map<DiffOp, number>();
  hunks.forEach((h) => h.lines.forEach((l) => owner.set(l, h.id)));
  const out: string[] = [];
  for (const o of ops) {
    if (o.op === " ") out.push(o.text);
    else { const take = accepted.has(owner.get(o) ?? -1); if ((o.op === "+" && take) || (o.op === "-" && !take)) out.push(o.text); }
  }
  return out.join("\n");
}
