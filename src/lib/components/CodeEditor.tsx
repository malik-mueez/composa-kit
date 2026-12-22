import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { EDITOR_TEXT, fill } from "../utils/editorText";
import { useTr } from "../utils/i18n";
import { CODE_COLORS, CopyButton, tokenLines, type CodeLanguage } from "./CodeBlock";
import { backspace, indent, moveLines, newline, outdent, toggleComment, typeChar, type TextEdit } from "./codeEdit";

const LINE = 24, PAD = 12;

export interface CodeMarker {
  /** 1-based line */
  line: number;
  message: string;
  severity?: "error" | "warning";
}

export interface CodeEditorProps {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  language?: CodeLanguage;
  /** Shown above the code. */
  filename?: string;
  lineNumbers?: boolean;
  readOnly?: boolean;
  /** Spaces per Tab. */
  tabSize?: number;
  /** Problems to show: a tinted line plus a list under the editor that jumps to the line. */
  markers?: CodeMarker[];
  /** Ctrl/⌘+S and Ctrl/⌘+Enter */
  onSave?: (value: string) => void;
  /** Height in lines: grows with the code between these two. */
  minLines?: number;
  maxLines?: number;
  placeholder?: string;
  /** Show the copy button. */
  copyable?: boolean;
  /** Extra buttons in the header. */
  actions?: ReactNode;
  /** Form field name. */
  name?: string;
  /** Accessible name. */
  label?: string;
  className?: string;
}

/** A light code editor: highlighting, line numbers, auto-indent, bracket pairs, comment and move-line shortcuts, and problem
 *  markers. It is a real textarea underneath, so undo, paste, spell-checkers, phones and screen readers work as usual. */
export function CodeEditor({ value: valueProp, defaultValue = "", onChange, language = "tsx", filename, lineNumbers = true, readOnly = false, tabSize = 2, markers = [], onSave, minLines = 4, maxLines = 20, placeholder, copyable = true, actions, name, label, className }: CodeEditorProps) {
  const tr = useTr(EDITOR_TEXT);
  const [inner, setInner] = useState(defaultValue);
  const value = valueProp ?? inner;
  const ta = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null);
  const pending = useRef<{ start: number; end: number } | null>(null);
  const tabLeaves = useRef(false);
  const [line, setLine] = useState(1);
  const [top, setTop] = useState(0);
  const hint = useId();

  const lines = useMemo(() => tokenLines(value, language), [value, language]);
  const rows = Math.min(Math.max(lines.length, minLines), Math.max(minLines, maxLines));
  // Only the lines on screen (plus a margin) are drawn, so long files stay quick to type in.
  const first = Math.max(0, Math.floor(top / LINE) - 10), last = Math.min(lines.length, first + rows + 24);
  const marks = new Map<number, CodeMarker>();
  for (const m of markers) if (!marks.has(m.line) || m.severity !== "warning") marks.set(m.line, m);

  const set = (v: string) => { setInner(v); onChange?.(v); };
  const sync = () => {
    const t = ta.current;
    if (!t) return;
    if (layer.current) layer.current.style.transform = `translate(${-t.scrollLeft}px, ${-t.scrollTop}px)`;
    if (gutter.current) gutter.current.style.transform = `translateY(${-t.scrollTop}px)`;
    setTop(Math.floor(t.scrollTop / LINE) * LINE);
  };
  useLayoutEffect(() => {
    const p = pending.current;
    if (p && ta.current) ta.current.setSelectionRange(p.start, p.end);
    pending.current = null;
    sync();
  }, [value]);

  const caret = () => { const t = ta.current; if (t) setLine(t.value.slice(0, t.selectionStart).split("\n").length); };

  const run = (edit: TextEdit | null) => {
    const t = ta.current;
    if (!edit || !t) return;
    if (edit.from !== edit.to || edit.text) {
      t.setSelectionRange(edit.from, edit.to);
      pending.current = { start: edit.start, end: edit.end };
      // execCommand keeps the browser's own undo history; where it is missing, set the text directly
      let ok = false;
      try { ok = !!t.ownerDocument.execCommand?.(edit.text ? "insertText" : "delete", false, edit.text); } catch { /* fall through */ }
      if (!ok) { t.setRangeText(edit.text, edit.from, edit.to, "end"); set(t.value); }
    }
    t.setSelectionRange(edit.start, edit.end);
    caret();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const t = e.currentTarget, v = t.value, s = t.selectionStart, n = t.selectionEnd, unit = " ".repeat(tabSize), mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && (e.key.toLowerCase() === "s" || e.key === "Enter") && onSave) { e.preventDefault(); onSave(v); return; }
    if (e.key === "Escape") { tabLeaves.current = true; return; }
    if (readOnly || e.nativeEvent.isComposing) return;
    const use = (edit: TextEdit | null, always = false) => { if (edit || always) e.preventDefault(); run(edit); };
    if (e.key === "Tab" && !mod && !e.altKey) { if (!tabLeaves.current) use(e.shiftKey ? outdent(v, s, n, unit) : indent(v, s, n, unit), true); return; }
    if (e.key !== "Shift") tabLeaves.current = false;
    if (mod && e.key === "/") return use(toggleComment(v, s, n, language), true);
    if (e.altKey && !mod && (e.key === "ArrowUp" || e.key === "ArrowDown")) return use(moveLines(v, s, n, e.key === "ArrowUp" ? -1 : 1), true);
    if (mod || e.altKey) return;
    if (e.key === "Enter" && !e.shiftKey) return use(newline(v, s, n, unit));
    if (e.key === "Backspace") return use(backspace(v, s, n));
    if (e.key.length === 1 && language !== "text") use(typeChar(v, s, n, e.key));
  };

  const jump = (l: number) => {
    const t = ta.current;
    if (!t) return;
    const at = t.value.split("\n").slice(0, l - 1).join("\n").length + (l > 1 ? 1 : 0);
    t.focus();
    t.setSelectionRange(at, at);
    t.scrollTop = Math.max(0, (l - 1) * LINE - t.clientHeight / 2);
    setLine(l);
  };

  const tint = (n: number) => { const m = marks.get(n); return m ? (m.severity === "warning" ? "bg-amber-500/15" : "bg-red-500/15") : n === line && !readOnly ? "bg-zinc-500/[0.07]" : ""; };
  const text = "font-mono text-[13px] leading-6 tracking-normal whitespace-pre [font-variant-ligatures:none]";
  const gutterW = `${Math.max(2, String(lines.length).length) + 3}ch`;

  return (
    <div dir="ltr" className={cn("overflow-hidden rounded-[var(--ui-radius)] border border-zinc-200 bg-white text-start focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 dark:border-zinc-800 dark:bg-zinc-950", className)}>
      {(filename || copyable || actions) && (
        <div className="flex items-center gap-2 border-b border-zinc-200 bg-zinc-50 py-1 ps-3 pe-1.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          {filename ? <span className="truncate font-mono text-xs text-zinc-600 dark:text-zinc-400">{filename}</span> : <span className="text-xs text-zinc-500 uppercase dark:text-zinc-400">{language}</span>}
          {readOnly && <span className="rounded bg-zinc-200 px-1.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">{tr("Read only")}</span>}
          <span className="ms-auto flex shrink-0 items-center gap-1">{actions}{copyable && <CopyButton text={value} />}</span>
        </div>
      )}
      <div className="flex" style={{ height: rows * LINE + PAD * 2 + 14 }}>
        {lineNumbers && (
          <div aria-hidden className={cn(text, "relative shrink-0 overflow-hidden border-e border-zinc-200 text-zinc-400 select-none dark:border-zinc-800 dark:text-zinc-500")} style={{ width: gutterW }}>
            <div ref={gutter} className="absolute inset-x-0 top-0">
              {lines.slice(first, last).map((_, i) => <div key={first + i} className={cn("absolute inset-x-0 h-6 pe-2 text-end tabular-nums", tint(first + i + 1), first + i + 1 === line && "text-zinc-700 dark:text-zinc-200")} style={{ top: PAD + (first + i) * LINE }}>{first + i + 1}</div>)}
            </div>
          </div>
        )}
        <div className="relative min-w-0 flex-1 overflow-hidden">
          <div ref={layer} aria-hidden className={cn(text, "pointer-events-none absolute inset-0 text-zinc-800 dark:text-zinc-200")} style={{ tabSize }}>
            {lines.slice(first, last).map((row, i) => (
              <div key={first + i} className={cn("absolute start-0 h-6 w-max min-w-full px-3", tint(first + i + 1))} style={{ top: PAD + (first + i) * LINE }}>
                {row.map((t, k) => <span key={k} className={cn(CODE_COLORS[t.type], "not-italic")}>{t.text}</span>)}
              </div>
            ))}
          </div>
          <textarea ref={ta} name={name} value={value} readOnly={readOnly} placeholder={placeholder} wrap="off" spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off"
            aria-label={label ?? (filename ? `${tr("Code editor")}: ${filename}` : tr("Code editor"))} aria-describedby={hint} aria-invalid={markers.some((m) => m.severity !== "warning") || undefined}
            onChange={(e) => { set(e.target.value); caret(); }} onSelect={caret} onScroll={sync} onKeyDown={onKeyDown} onFocus={() => { tabLeaves.current = false; }}
            className={cn(text, "absolute inset-0 size-full resize-none overflow-auto border-0 bg-transparent p-3 text-transparent caret-zinc-900 outline-none selection:bg-primary/25 selection:text-transparent placeholder:text-zinc-500 dark:caret-white dark:placeholder:text-zinc-400")} style={{ tabSize }} />
        </div>
      </div>
      <p id={hint} className="sr-only">{tr(readOnly ? "Read only" : "Tab indents. Press Escape, then Tab, to leave the editor.")}</p>
      <div role="status" className={markers.length ? "border-t border-zinc-200 dark:border-zinc-800" : undefined}>
        {markers.length > 0 && (
          <ul className="max-h-28 overflow-auto py-1 text-xs">
            {markers.map((m, i) => (
              <li key={i}>
                <button type="button" onClick={() => jump(m.line)} className="flex w-full items-baseline gap-2 px-3 py-1 text-start hover:bg-zinc-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary dark:hover:bg-zinc-900">
                  <span className={cn("shrink-0 font-semibold", m.severity === "warning" ? "text-amber-700 dark:text-amber-400" : "text-red-700 dark:text-red-400")}>{tr(m.severity === "warning" ? "Warning" : "Error")}</span>
                  <span dir="auto" className="min-w-0 break-words text-zinc-700 dark:text-zinc-300">{m.message}</span>
                  <span className="ms-auto shrink-0 text-zinc-500 tabular-nums dark:text-zinc-400">{fill(tr("Line {a}"), { a: m.line })}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
