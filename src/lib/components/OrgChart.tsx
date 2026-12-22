import { useState, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Avatar } from "./Avatar";

export interface OrgNode { id: string; name: string; title?: string; avatar?: string; children?: OrgNode[] }
export interface OrgChartProps {
  data: OrgNode;
  /** Levels open at first (deeper ones start folded) */
  defaultDepth?: number;
  onSelect?: (node: OrgNode) => void;
  renderNode?: (node: OrgNode) => ReactNode;
  className?: string;
}

// Connector lines: each child draws half of the bar above it, and a stem from the parent.
const LINES = `.ui-org ul{display:flex;justify-content:center;padding-top:20px;position:relative}
.ui-org li{position:relative;padding:20px 6px 0;list-style:none;display:flex;flex-direction:column;align-items:center}
.ui-org li::before,.ui-org li::after{content:"";position:absolute;top:0;inset-inline-end:50%;width:50%;height:20px;border-top:1.5px solid var(--org-line)}
.ui-org li::after{inset-inline-end:auto;inset-inline-start:50%;border-inline-start:1.5px solid var(--org-line)}
.ui-org li:only-child::before,.ui-org li:only-child::after{display:none}.ui-org li:only-child{padding-top:0}
.ui-org li:first-child::before,.ui-org li:last-child::after{border:0}
.ui-org li:last-child::before{border-inline-end:1.5px solid var(--org-line);border-start-end-radius:6px}
.ui-org li:first-child::after{border-start-start-radius:6px}
.ui-org ul ul::before{content:"";position:absolute;top:0;inset-inline-start:50%;height:20px;border-inline-start:1.5px solid var(--org-line)}`;

/** Team structure as a tree: people with their reports, folding branches, scrolls sideways when wide. */
export function OrgChart({ data, defaultDepth = 2, onSelect, renderNode, className }: OrgChartProps) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isOpen = (n: OrgNode, depth: number) => open[n.id] ?? depth < defaultDepth;
  const count = (n: OrgNode): number => (n.children ?? []).reduce((s, c) => s + 1 + count(c), 0);
  const node = (n: OrgNode, depth: number): ReactNode => {
    const kids = n.children ?? [], shown = kids.length > 0 && isOpen(n, depth);
    return (
      <li key={n.id} role="treeitem" aria-expanded={kids.length ? shown : undefined} aria-level={depth + 1} aria-label={`${n.name}${n.title ? `, ${n.title}` : ""}`}>
        <div className="flex flex-col items-center">
          <button type="button" onClick={() => onSelect?.(n)} className={cn("w-40 rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-center shadow-sm transition dark:border-zinc-800 dark:bg-zinc-900", onSelect && "hover:border-primary hover:shadow-md")}>
            {renderNode ? renderNode(n) : (
              <span className="flex flex-col items-center gap-1.5">
                <Avatar name={n.name} src={n.avatar} size="sm" />
                <span className="block w-full truncate text-sm font-semibold text-zinc-900 dark:text-white">{n.name}</span>
                {n.title && <span className="block w-full truncate text-xs text-zinc-500">{n.title}</span>}
              </span>
            )}
          </button>
          {kids.length > 0 && (
            <button type="button" onClick={() => setOpen((o) => ({ ...o, [n.id]: !shown }))} aria-label={`${shown ? "Hide" : "Show"} ${count(n)} people under ${n.name}`}
              className="relative z-[1] -mt-2.5 rounded-full border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-600 tabular-nums hover:text-primary dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
              {shown ? "−" : `+${count(n)}`}
            </button>
          )}
        </div>
        {shown && <ul role="group">{kids.map((c) => node(c, depth + 1))}</ul>}
      </li>
    );
  };
  return (
    <div className={cn("ui-org w-full overflow-x-auto pb-2 [--org-line:#d4d4d8] dark:[--org-line:#3f3f46]", className)}>
      <style>{LINES}</style>
      <ul role="tree" aria-label={`Organisation of ${data.name}`} className="mx-auto w-max !pt-0">{node(data, 0)}</ul>
    </div>
  );
}
