// Line diff and three-way merge, no dependencies. LCS by dynamic programming (fine for component-sized files).

export const splitLines = (s) => (s === "" ? [] : s.replace(/\r\n/g, "\n").split("\n"));

/** Index map a→b of an LCS between line arrays: match[i] = j or -1. */
export function lcsMatch(a, b) {
  const n = a.length, m = b.length, w = m + 1;
  const dp = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i * w + j] = a[i] === b[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
  const match = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[i] === b[j]) { match[i] = j; i++; j++; } else if (dp[(i + 1) * w + j] >= dp[i * w + j + 1]) i++; else j++;
  }
  return match;
}

/** Edit script: [{ op: " " | "-" | "+", line }] */
export function diffLines(a, b) {
  const match = lcsMatch(a, b), out = [];
  let j = 0;
  for (let i = 0; i < a.length; i++) {
    if (match[i] < 0) { out.push({ op: "-", line: a[i] }); continue; }
    while (j < match[i]) out.push({ op: "+", line: b[j++] });
    out.push({ op: " ", line: a[i] }); j++;
  }
  while (j < b.length) out.push({ op: "+", line: b[j++] });
  return out;
}

/** Unified-diff hunks with `context` lines around changes: [{ aStart, bStart, lines: [{ op, line }] }] */
export function hunks(a, b, context = 3) {
  let ai = 1, bi = 1;
  const rows = diffLines(a, b).map((o) => { const r = { ...o, a: ai, b: bi }; if (o.op !== "+") ai++; if (o.op !== "-") bi++; return r; });
  const spans = [];
  rows.forEach((r, k) => {
    if (r.op === " ") return;
    const lo = Math.max(0, k - context), hi = Math.min(rows.length - 1, k + context), last = spans[spans.length - 1];
    if (last && lo <= last.hi + 1) last.hi = hi; else spans.push({ lo, hi });
  });
  return spans.map(({ lo, hi }) => ({ aStart: rows[lo].a, bStart: rows[lo].b, lines: rows.slice(lo, hi + 1).map(({ op, line }) => ({ op, line })) }));
}

const same = (x, y) => x.length === y.length && x.every((l, i) => l === y[i]);

/**
 * Three-way merge. Returns { lines, conflicts }. Conflicts use git's diff3 markers:
 * <<<<<<< local / ||||||| base / ======= / >>>>>>> upstream.
 */
export function merge3(base, local, upstream, { labels = ["yours", "base", "upstream"] } = {}) {
  const mA = lcsMatch(base, local), mB = lcsMatch(base, upstream);
  const out = [];
  let conflicts = 0, i = 0, a = 0, b = 0;
  const resolve = (o, x, y) => {
    if (same(x, o)) out.push(...y);
    else if (same(y, o) || same(x, y)) out.push(...x);
    else { conflicts++; out.push(`<<<<<<< ${labels[0]}`, ...x, `||||||| ${labels[1]}`, ...o, "=======", ...y, `>>>>>>> ${labels[2]}`); }
  };
  for (;;) {
    let k = i;
    while (k < base.length && !(mA[k] >= a && mB[k] >= b)) k++;
    if (k >= base.length) { resolve(base.slice(i), local.slice(a), upstream.slice(b)); break; }
    if (k === i && mA[k] === a && mB[k] === b) { out.push(base[k]); i++; a++; b++; continue; }
    resolve(base.slice(i, k), local.slice(a, mA[k]), upstream.slice(b, mB[k]));
    i = k; a = mA[k]; b = mB[k];
  }
  return { lines: out, conflicts };
}
