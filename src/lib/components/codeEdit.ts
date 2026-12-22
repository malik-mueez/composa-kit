// Text edits for CodeEditor: what Tab, Enter, brackets and shortcuts do. Pure, so it is easy to test.
import type { CodeLanguage } from "./highlight";

/** Replace value[from, to) with text, then select [start, end) */
export interface TextEdit { from: number; to: number; text: string; start: number; end: number }

const lineStart = (v: string, i: number) => v.lastIndexOf("\n", i - 1) + 1;
const lineEnd = (v: string, i: number) => { const e = v.indexOf("\n", i); return e < 0 ? v.length : e; };
/** Whole lines touched by the selection. A selection that ends at the very start of a line doesn't include that line. */
function block(v: string, s: number, e: number) {
  const last = e > s && v[e - 1] === "\n" ? e - 1 : e;
  return { from: lineStart(v, s), to: lineEnd(v, last) };
}

function mapLines(v: string, s: number, e: number, fn: (line: string) => string): TextEdit | null {
  const { from, to } = block(v, s, e), old = v.slice(from, to).split("\n"), next = old.map(fn);
  const text = next.join("\n");
  if (text === v.slice(from, to)) return null;
  if (s !== e) return { from, to, text, start: from, end: from + text.length };
  const caret = Math.max(from, s + next[0].length - old[0].length);
  return { from, to, text, start: caret, end: caret };
}

export function indent(v: string, s: number, e: number, unit: string): TextEdit {
  if (!v.slice(s, e).includes("\n")) return { from: s, to: e, text: unit, start: s + unit.length, end: s + unit.length };
  return mapLines(v, s, e, (l) => (l ? unit + l : l)) ?? { from: s, to: e, text: v.slice(s, e), start: s, end: e };
}

export function outdent(v: string, s: number, e: number, unit: string): TextEdit | null {
  return mapLines(v, s, e, (l) => l.replace(new RegExp(`^(\\t| {1,${unit === "\t" ? 4 : unit.length}})`), ""));
}

/** Enter keeps the indentation; after an opening bracket it adds one level. */
export function newline(v: string, s: number, e: number, unit: string): TextEdit {
  const before = v.slice(lineStart(v, s), s), pad = before.match(/^[ \t]*/)![0];
  const open = /[{([]\s*$/.test(before), closes = open && /^[ \t]*[})\]]/.test(v.slice(e));
  const head = "\n" + pad + (open ? unit : "");
  return { from: s, to: e, text: head + (closes ? "\n" + pad : ""), start: s + head.length, end: s + head.length };
}

const PAIRS: Record<string, string> = { "(": ")", "[": "]", "{": "}", '"': '"', "'": "'", "`": "`" };
const CLOSERS = new Set(Object.values(PAIRS));

/** Typing a bracket or quote: wraps a selection, adds the closing one, or steps over one that is already there. */
export function typeChar(v: string, s: number, e: number, ch: string): TextEdit | null {
  const next = v[e] ?? "", prev = v[s - 1] ?? "";
  if (s === e && CLOSERS.has(ch) && next === ch) return { from: s, to: s, text: "", start: s + 1, end: s + 1 };
  const close = PAIRS[ch];
  if (!close) return null;
  if (s !== e) return { from: s, to: e, text: ch + v.slice(s, e) + close, start: s + 1, end: e + 1 };
  if (close === ch && /[\w"'`\\]/.test(prev)) return null; // don't, or the end of a string
  if (next && !/[\s)\]},;:>]/.test(next)) return null;
  return { from: s, to: s, text: ch + close, start: s + 1, end: s + 1 };
}

/** Backspace between an empty pair removes both. */
export function backspace(v: string, s: number, e: number): TextEdit | null {
  return s === e && s > 0 && PAIRS[v[s - 1]] !== undefined && PAIRS[v[s - 1]] === v[s] ? { from: s - 1, to: s + 1, text: "", start: s - 1, end: s - 1 } : null;
}

const COMMENT: Partial<Record<CodeLanguage, [string, string]>> = { bash: ["# ", ""], css: ["/* ", " */"], html: ["<!-- ", " -->"], json: undefined, text: undefined };
export function toggleComment(v: string, s: number, e: number, lang: CodeLanguage): TextEdit | null {
  const mark = lang in COMMENT ? COMMENT[lang] : (["// ", ""] as [string, string]);
  if (!mark) return null;
  const [a, z] = mark, { from, to } = block(v, s, e);
  const full = v.slice(from, to).split("\n").filter((l) => l.trim());
  if (!full.length) return null;
  const on = full.every((l) => l.trim().startsWith(a.trim()) && l.trim().endsWith(z.trim()));
  const pad = Math.min(...full.map((l) => l.match(/^\s*/)![0].length));
  return mapLines(v, s, e, (l) => {
    if (!l.trim()) return l;
    if (!on) return l.slice(0, pad) + a + l.slice(pad) + z;
    const i = l.indexOf(a.trim()), rest = l.slice(i + a.trim().length).replace(/^ /, "");
    return l.slice(0, i) + (z ? rest.slice(0, rest.lastIndexOf(z.trim())).replace(/ $/, "") : rest);
  });
}

/** Alt+Up / Alt+Down */
export function moveLines(v: string, s: number, e: number, dir: -1 | 1): TextEdit | null {
  const { from, to } = block(v, s, e), mine = v.slice(from, to);
  if (dir < 0) {
    if (!from) return null;
    const p = lineStart(v, from - 1), d = p - from;
    return { from: p, to, text: mine + "\n" + v.slice(p, from - 1), start: s + d, end: e + d };
  }
  if (to >= v.length) return null;
  const n = lineEnd(v, to + 1), d = n - to;
  return { from, to: n, text: v.slice(to + 1, n) + "\n" + mine, start: s + d, end: Math.min(e + d, v.length) };
}

export const apply = (v: string, t: TextEdit) => v.slice(0, t.from) + t.text + v.slice(t.to);
