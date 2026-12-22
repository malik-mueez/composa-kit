import { useEffect, useId, useState, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";
import { costOf, formatCost, formatTokens, usageLevel, type Pricing } from "../utils/agent";

const LEVEL = { ok: "bg-primary", warn: "bg-amber-500", danger: "bg-red-500" };

export interface TokenCostMeterProps {
  input: number; output: number;
  /** USD per million tokens */ pricing?: Pricing;
  /** Context window size and tokens currently in context */ contextWindow?: number; contextUsed?: number;
  /** Fractions where the bar turns amber and red */ warnAt?: number; dangerAt?: number;
  currency?: string; compact?: boolean; className?: string;
}
/** Input/output tokens, running cost and a context-window bar with warning thresholds. */
export function TokenCostMeter({ input, output, pricing, contextWindow, contextUsed, warnAt = 0.7, dangerAt = 0.9, currency = "$", compact, className }: TokenCostMeterProps) {
  const used = contextUsed ?? input + output, level = contextWindow ? usageLevel(used, contextWindow, warnAt, dangerAt) : "ok";
  const pct = contextWindow ? Math.min(100, (used / contextWindow) * 100) : 0;
  return (
    <div className={cn("space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400", className)}>
      <div className={cn("flex flex-wrap gap-x-3 gap-y-1 tabular-nums", compact && "gap-x-2")}>
        <span title="Input tokens">↑ {formatTokens(input)}</span>
        <span title="Output tokens">↓ {formatTokens(output)}</span>
        {pricing && <span className="font-medium text-zinc-900 dark:text-zinc-100" title="Cost so far">{formatCost(costOf(input, output, pricing), currency)}</span>}
      </div>
      {contextWindow ? (
        <div>
          <div role="meter" aria-label="Context window used" aria-valuemin={0} aria-valuemax={contextWindow} aria-valuenow={used} aria-valuetext={`${formatTokens(used)} of ${formatTokens(contextWindow)} tokens`}
            className="h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div className={cn("h-full rounded-full transition-[width] motion-reduce:transition-none", LEVEL[level])} style={{ width: `${pct}%` }} />
          </div>
          {!compact && <p className={cn("mt-1", level === "danger" && "text-red-600 dark:text-red-400", level === "warn" && "text-amber-700 dark:text-amber-400")}>
            {formatTokens(used)} / {formatTokens(contextWindow)} context{level === "danger" ? " · almost full: start a new thread or summarise" : level === "warn" ? " · getting full" : ""}
          </p>}
        </div>
      ) : null}
    </div>
  );
}

export interface AttachmentChipProps {
  name: string; size?: number;
  /** 0–100 while uploading */ progress?: number;
  status?: "uploading" | "done" | "error";
  onRemove?: () => void; className?: string;
}
const fmtSize = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1048576).toFixed(1)} MB`);
/** A file attached to a prompt, with upload progress and remove. */
export function AttachmentChip({ name, size, progress, status = progress !== undefined && progress < 100 ? "uploading" : "done", onRemove, className }: AttachmentChipProps) {
  return (
    <span className={cn("relative inline-flex max-w-60 items-center gap-2 overflow-hidden rounded-[var(--ui-radius)] border py-1 ps-2 pe-1 text-xs", status === "error" ? "border-red-300 text-red-700 dark:border-red-500/50 dark:text-red-300" : "border-zinc-200 dark:border-zinc-700", className)}>
      <Icon name="file" size={14} className="shrink-0 opacity-70" />
      <span className="min-w-0 truncate font-medium">{name}</span>
      {size !== undefined && <span className="shrink-0 text-zinc-500">{fmtSize(size)}</span>}
      {status === "uploading" && <span className="sr-only" role="status">Uploading {name}, {Math.round(progress ?? 0)}%</span>}
      {status === "error" && <span className="shrink-0">Failed</span>}
      {onRemove && <button type="button" onClick={onRemove} aria-label={`Remove ${name}`} className="shrink-0 rounded p-0.5 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-primary dark:hover:bg-zinc-800"><Icon name="x" size={12} /></button>}
      {status === "uploading" && <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-primary transition-[width] motion-reduce:transition-none" style={{ width: `${progress ?? 0}%` }} />}
    </span>
  );
}

export interface CitationChipProps { index: number; title: string; url: string; className?: string }
/** Numbered source link, e.g. after a sentence: [1] example.com */
export function CitationChip({ index, title, url, className }: CitationChipProps) {
  let host = url; try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* keep raw */ }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" title={title} aria-label={`Source ${index}: ${title} (${host}, opens in a new tab)`}
      className={cn("inline-flex max-w-48 items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 align-middle text-[11px] font-medium text-zinc-700 hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-primary dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700", className)}>
      <span className="text-primary">{index}</span><span className="truncate">{host}</span>
    </a>
  );
}

export interface ThinkingBlockProps {
  content: ReactNode;
  streaming?: boolean;
  durationMs?: number;
  title?: string;
  defaultOpen?: boolean;
  className?: string;
}
/** Collapsible AI reasoning / chain-of-thought block with live elapsed timer while streaming. */
export function ThinkingBlock({ content, streaming = false, durationMs, title, defaultOpen = false, className }: ThinkingBlockProps) {
  const [open, setOpen] = useState(defaultOpen || streaming);
  const [elapsed, setElapsed] = useState(0);
  const bodyId = useId();
  useEffect(() => {
    if (!streaming) return;
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - t0), 100);
    return () => clearInterval(id);
  }, [streaming]);
  const ms = streaming ? elapsed : durationMs;
  const label = title ?? (streaming ? "Thinking…" : "Thought process");
  return (
    <div className={cn("rounded-[var(--ui-radius)] border border-zinc-200 bg-zinc-50/70 text-xs dark:border-zinc-800 dark:bg-zinc-900/60", className)}>
      <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-3 py-2 text-start font-medium text-zinc-700 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-primary dark:text-zinc-300 dark:hover:text-white">
        <span aria-hidden className={cn("size-2 rounded-full", streaming ? "bg-primary motion-safe:animate-pulse" : "bg-zinc-400 dark:bg-zinc-500")} />
        <span className="flex-1">{label}</span>
        {ms !== undefined && <span className="tabular-nums text-zinc-500">{(ms / 1000).toFixed(1)}s</span>}
        <Icon name="chevronDown" size={14} className={cn("text-zinc-400 transition-transform", open && "rotate-180")} />
      </button>
      {open && <div id={bodyId} className="border-t border-zinc-200 px-3 py-2 leading-relaxed whitespace-pre-wrap text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">{content}</div>}
    </div>
  );
}

export type AgentRunStatus = "pending" | "running" | "done" | "failed";
export interface AgentRunNode {
  id: string;
  label: string;
  role?: string;
  status: AgentRunStatus;
  durationMs?: number;
  tokens?: number;
  children?: AgentRunNode[];
}
export interface AgentRunTreeProps { nodes: AgentRunNode[]; title?: string; defaultExpanded?: boolean; className?: string }
const RUN_DOT: Record<AgentRunStatus, string> = {
  pending: "border-2 border-zinc-300 dark:border-zinc-600",
  running: "border-2 border-primary border-t-transparent motion-safe:animate-spin",
  done: "bg-emerald-500",
  failed: "bg-red-500",
};
function RunBranch({ node, defaultExpanded }: { node: AgentRunNode; defaultExpanded: boolean }) {
  const [open, setOpen] = useState(defaultExpanded);
  const hasKids = !!node.children?.length;
  return (
    <li role="treeitem" aria-expanded={hasKids ? open : undefined} className="space-y-1">
      <div className="flex items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50">
        {hasKids ? (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-label={`${open ? "Collapse" : "Expand"} ${node.label}`}
            className="grid size-4 shrink-0 place-items-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200">
            <Icon name="chevronRight" size={12} className={cn("transition-transform rtl:rotate-180", open && "rotate-90 rtl:rotate-90")} />
          </button>
        ) : <span className="w-4 shrink-0" />}
        <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", RUN_DOT[node.status])} />
        <span className="min-w-0 flex-1 truncate font-medium text-zinc-800 dark:text-zinc-200">{node.label}</span>
        {node.role && <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{node.role}</span>}
        {node.tokens !== undefined && <span className="tabular-nums text-zinc-400">{formatTokens(node.tokens)}</span>}
        {node.durationMs !== undefined && <span className="tabular-nums text-zinc-500">{(node.durationMs / 1000).toFixed(1)}s</span>}
        <span className="sr-only">, {node.status}</span>
      </div>
      {hasKids && open && (
        <ul role="group" className="ms-4 space-y-1 border-s border-zinc-200 ps-2 dark:border-zinc-800">
          {node.children!.map((c) => <RunBranch key={c.id} node={c} defaultExpanded={defaultExpanded} />)}
        </ul>
      )}
    </li>
  );
}
/** Nested subagent & parallel tool execution tree with status, tokens and duration. */
export function AgentRunTree({ nodes, title = "Agent run", defaultExpanded = true, className }: AgentRunTreeProps) {
  return (
    <section aria-label={title} className={cn("rounded-[var(--ui-radius)] border border-zinc-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900", className)}>
      <h3 className="mb-1.5 px-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">{title}</h3>
      <ul role="tree" className="space-y-1">
        {nodes.map((n) => <RunBranch key={n.id} node={n} defaultExpanded={defaultExpanded} />)}
      </ul>
    </section>
  );
}
