import { useEffect, useMemo, useRef, useState } from "react";
import { useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

import { tokenize, type CodeLanguage, type Token, type TokenType } from "./highlight";
export { tokenize, type CodeLanguage, type Token, type TokenType };

export const CODE_COLORS: Record<TokenType, string> = {
  comment: "text-zinc-500 italic dark:text-zinc-400", string: "text-emerald-700 dark:text-emerald-300", keyword: "text-violet-700 dark:text-violet-300",
  number: "text-amber-700 dark:text-amber-300", tag: "text-sky-700 dark:text-sky-300", attr: "text-rose-700 dark:text-rose-300",
  fn: "text-blue-700 dark:text-blue-300", punct: "text-zinc-500 dark:text-zinc-400", plain: "",
};

/** Highlighted tokens, one array per line. */
export function tokenLines(code: string, language: CodeLanguage = "tsx"): Token[][] {
  const rows: Token[][] = [[]];
  for (const t of tokenize(code, language)) {
    t.text.split("\n").forEach((p, k) => { if (k) rows.push([]); if (p) rows[rows.length - 1].push({ type: t.type, text: p }); });
  }
  return rows;
}

export interface CodeBlockProps {
  code: string;
  language?: CodeLanguage;
  /** Shown as a tab above the code. */
  filename?: string;
  lineNumbers?: boolean;
  /** 1-based line numbers to highlight. */
  highlightLines?: number[];
  /** Show the copy button. */
  copyable?: boolean;
  /** Max height before scrolling (CSS). */
  maxHeight?: string;
  className?: string;
}

/** Copy text; falls back to a hidden textarea where the Clipboard API is blocked. */
async function copyText(text: string, doc: Document) {
  try { await (doc.defaultView ?? window).navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  const ta = Object.assign(doc.createElement("textarea"), { value: text });
  ta.style.cssText = "position:fixed;opacity:0";
  doc.body.appendChild(ta);
  ta.select();
  const ok = doc.execCommand("copy");
  ta.remove();
  return ok;
}

export function CopyButton({ text, label = "Copy code", className }: { text: string; label?: string; className?: string }) {
  const tr = useTr(); label = tr(label);
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (state === "idle") return; const t = setTimeout(() => setState("idle"), 2000); return () => clearTimeout(t); }, [state]);
  return (
    <>
      <button ref={ref} type="button" onClick={async () => setState((await copyText(text, ref.current?.ownerDocument ?? document)) ? "copied" : "failed")}
        aria-label={state === "copied" ? tr("Copied") : label}
        className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-primary dark:hover:bg-zinc-800 dark:hover:text-white", className)}>
        <Icon name={state === "copied" ? "check" : "copy"} size={14} aria-hidden />
        <span>{state === "copied" ? tr("Copied") : state === "failed" ? "Press Ctrl+C" : tr("Copy")}</span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">{state === "copied" ? "Copied to clipboard" : state === "failed" ? "Copy failed. Select the code and press Ctrl+C." : ""}</span>
    </>
  );
}

/** Code with light syntax highlighting, optional line numbers, a filename tab and a copy button. */
export function CodeBlock({ code, language = "tsx", filename, lineNumbers = false, highlightLines = [], copyable = true, maxHeight = "28rem", className }: CodeBlockProps) {
  const lines = useMemo(() => tokenLines(code.replace(/\n$/, ""), language), [code, language]);
  const hl = new Set(highlightLines);
  return (
    <figure dir="ltr" className={cn("overflow-hidden rounded-[var(--ui-radius)] border border-zinc-200 bg-zinc-50 text-start dark:border-zinc-800 dark:bg-zinc-950", className)}>
      {(filename || copyable) && (
        <figcaption className="flex items-center gap-2 border-b border-zinc-200 bg-white/60 ps-3 pe-1.5 py-1 dark:border-zinc-800 dark:bg-zinc-900/60">
          {filename ? <span className="truncate font-mono text-xs text-zinc-600 dark:text-zinc-400">{filename}</span> : <span className="text-xs text-zinc-500 uppercase">{language}</span>}
          {copyable && <CopyButton text={code} className="ms-auto" />}
        </figcaption>
      )}
      <pre tabIndex={0} aria-label={filename ? `Code: ${filename}` : "Code"} className="overflow-auto py-3 font-mono text-[13px] leading-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary" style={{ maxHeight }}>
        <code className="grid min-w-max">
          {lines.map((row, i) => (
            <span key={i} className={cn("flex pe-4", hl.has(i + 1) ? "bg-primary/10 shadow-[inset_2px_0_0_var(--ui-primary)]" : "ps-0")}>
              {lineNumbers && <span aria-hidden className="w-10 shrink-0 select-none pe-3 text-end text-zinc-400 tabular-nums dark:text-zinc-600">{i + 1}</span>}
              <span className={cn("whitespace-pre text-zinc-800 dark:text-zinc-200", !lineNumbers && "ps-4")}>
                {row.length ? row.map((t, k) => <span key={k} className={CODE_COLORS[t.type]}>{t.text}</span>) : " "}
              </span>
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}
