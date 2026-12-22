import { Fragment, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import { useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

/* Tree: WAI-ARIA tree view with keyboard navigation, checkboxes (with partly-checked parents),
   search with highlight, lazy-loaded children and drag-and-drop moves. */

export interface TreeNode {
  key: string;
  title: ReactNode;
  children?: TreeNode[];
  disabled?: boolean;
  icon?: ReactNode;
  /** With loadData: true means this node has no children to load. */
  isLeaf?: boolean;
}
export type TreeDropPosition = "before" | "after" | "inside";
export interface TreeProps {
  data: TreeNode[];
  /** Accessible name of the tree. */
  label?: string;
  checkable?: boolean;
  checkedKeys?: string[];
  defaultCheckedKeys?: string[];
  onCheck?: (keys: string[]) => void;
  selectedKey?: string;
  onSelect?: (key: string, node: TreeNode) => void;
  expandedKeys?: string[];
  defaultExpandedKeys?: string[];
  defaultExpandAll?: boolean;
  onExpand?: (keys: string[]) => void;
  /** Show only nodes whose text contains this (and their parents), with the match highlighted. */
  filter?: string;
  /** Load a node's children when it is first opened. Return the children. */
  loadData?: (node: TreeNode) => Promise<TreeNode[]>;
  /** Let people drag nodes to move them; you update data in onDrop. */
  draggable?: boolean;
  onDrop?: (info: { dragKey: string; dropKey: string; position: TreeDropPosition }) => void;
  showLine?: boolean;
  className?: string;
}

const text = (n: TreeNode) => (typeof n.title === "string" || typeof n.title === "number" ? String(n.title) : n.key);
const leafKeys = (n: TreeNode, kids: (n: TreeNode) => TreeNode[] | undefined): string[] => {
  const c = kids(n);
  return c?.length ? c.flatMap((x) => leafKeys(x, kids)) : n.disabled ? [] : [n.key];
};
const allKeys = (ns: TreeNode[]): string[] => ns.flatMap((n) => [n.key, ...allKeys(n.children ?? [])]);

function Highlight({ value, q }: { value: string; q: string }) {
  const i = q ? value.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{value}</>;
  return <>{value.slice(0, i)}<mark className="rounded-sm bg-amber-200/70 px-0.5 text-inherit dark:bg-amber-400/30">{value.slice(i, i + q.length)}</mark>{value.slice(i + q.length)}</>;
}

export function Tree({ data, label = "Tree", checkable, checkedKeys, defaultCheckedKeys = [], onCheck, selectedKey, onSelect, expandedKeys, defaultExpandedKeys, defaultExpandAll, onExpand, filter = "", loadData, draggable, onDrop, showLine, className }: TreeProps) {
  const tr = useTr();
  const [innerExpanded, setInnerExpanded] = useState<string[]>(() => (defaultExpandAll ? allKeys(data) : defaultExpandedKeys ?? data.map((n) => n.key)));
  const expanded = expandedKeys ?? innerExpanded;
  const [innerChecked, setInnerChecked] = useState(defaultCheckedKeys);
  const checked = checkedKeys ?? innerChecked;
  const [innerSel, setInnerSel] = useState<string>();
  const sel = selectedKey ?? innerSel;
  const [loaded, setLoaded] = useState<Record<string, TreeNode[]>>({});
  const [loading, setLoading] = useState<string[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const [drag, setDrag] = useState<string | null>(null);
  const [dropAt, setDropAt] = useState<{ key: string; position: TreeDropPosition } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const kids = (n: TreeNode) => n.children ?? loaded[n.key];
  const canOpen = (n: TreeNode) => !!kids(n)?.length || (!!loadData && !n.isLeaf && !loaded[n.key]);
  const q = filter.trim().toLowerCase();

  // With a filter: keys that match, plus every ancestor of a match (shown and opened).
  const shown = useMemo(() => {
    if (!q) return null;
    const keep = new Set<string>();
    const walk = (ns: TreeNode[]): boolean => ns.reduce((any, n) => {
      const hit = text(n).toLowerCase().includes(q);
      const child = walk(kids(n) ?? []);
      if (hit || child) keep.add(n.key);
      return any || hit || child;
    }, false);
    walk(data);
    return keep;
  }, [q, data, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  const isOpen = (n: TreeNode) => (shown ? !!kids(n)?.some((c) => shown.has(c.key)) : expanded.includes(n.key));

  // Visible rows in order, for keyboard movement.
  const rows = useMemo(() => {
    const out: { node: TreeNode; parent: string | null; depth: number }[] = [];
    const walk = (ns: TreeNode[], parent: string | null, depth: number) => ns.forEach((n) => {
      if (shown && !shown.has(n.key)) return;
      out.push({ node: n, parent, depth });
      if (isOpen(n)) walk(kids(n) ?? [], n.key, depth + 1);
    });
    walk(data, null, 0);
    return out;
  }, [data, expanded, loaded, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = focus && rows.some((r) => r.node.key === focus) ? focus : sel && rows.some((r) => r.node.key === sel) ? sel : rows[0]?.node.key;

  const setOpen = (n: TreeNode, open: boolean) => {
    if (open && loadData && !n.children && !loaded[n.key] && !n.isLeaf && !loading.includes(n.key)) {
      setLoading((l) => [...l, n.key]);
      loadData(n).then((c) => setLoaded((m) => ({ ...m, [n.key]: c }))).finally(() => setLoading((l) => l.filter((k) => k !== n.key)));
    }
    const next = open ? [...new Set([...expanded, n.key])] : expanded.filter((k) => k !== n.key);
    if (!expandedKeys) setInnerExpanded(next);
    onExpand?.(next);
  };
  const toggleCheck = (n: TreeNode) => {
    if (n.disabled) return;
    const leaves = leafKeys(n, kids), allOn = leaves.every((k) => checked.includes(k));
    const next = allOn ? checked.filter((k) => !leaves.includes(k)) : [...new Set([...checked, ...leaves])];
    if (!checkedKeys) setInnerChecked(next);
    onCheck?.(next);
  };
  const select = (n: TreeNode) => { if (n.disabled) return; setInnerSel(n.key); onSelect?.(n.key, n); };
  const moveTo = (key: string | undefined) => { if (key) setFocus(key); };
  useEffect(() => { if (focus && box.current?.contains(box.current.ownerDocument.activeElement)) box.current.querySelector<HTMLElement>(`[data-key="${CSS.escape(focus)}"]`)?.focus(); }, [focus]);

  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    const i = rows.findIndex((r) => r.node.key === current);
    const row = rows[i];
    if (!row) return;
    const n = row.node;
    const go = (k: string | undefined) => { e.preventDefault(); moveTo(k); };
    switch (e.key) {
      case "ArrowDown": return go(rows[i + 1]?.node.key);
      case "ArrowUp": return go(rows[i - 1]?.node.key);
      case "Home": return go(rows[0]?.node.key);
      case "End": return go(rows[rows.length - 1]?.node.key);
      case "ArrowRight":
        e.preventDefault();
        if (canOpen(n) && !isOpen(n)) setOpen(n, true); else if (isOpen(n)) moveTo(rows[i + 1]?.node.key);
        return;
      case "ArrowLeft":
        e.preventDefault();
        if (isOpen(n) && !shown) setOpen(n, false); else moveTo(row.parent ?? undefined);
        return;
      case "Enter": e.preventDefault(); return select(n);
      case " ": e.preventDefault(); return checkable ? toggleCheck(n) : select(n);
      case "*": e.preventDefault(); rows.filter((r) => r.parent === row.parent && canOpen(r.node)).forEach((r) => setOpen(r.node, true)); return;
    }
    if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : "") + e.key.toLowerCase(), at: now };
      const order = [...rows.slice(i + 1), ...rows.slice(0, i + 1)];
      moveTo(order.find((r) => text(r.node).toLowerCase().startsWith(typed.current.text))?.node.key);
    }
  };

  const dropPos = (e: DragEvent<HTMLElement>): TreeDropPosition => {
    const r = e.currentTarget.getBoundingClientRect(), y = (e.clientY - r.top) / r.height;
    return y < 0.25 ? "before" : y > 0.75 ? "after" : "inside";
  };
  const isInside = (parent: string, key: string): boolean => {
    const find = (ns: TreeNode[]): TreeNode | undefined => ns.reduce<TreeNode | undefined>((f, n) => f ?? (n.key === parent ? n : find(kids(n) ?? [])), undefined);
    const p = find(data);
    return !!p && allKeys(kids(p) ?? []).includes(key);
  };

  const render = (nodes: TreeNode[], depth: number): ReactNode => nodes.map((n, idx) => {
    if (shown && !shown.has(n.key)) return null;
    const open = isOpen(n), openable = canOpen(n), busy = loading.includes(n.key);
    const leaves = checkable ? leafKeys(n, kids) : [];
    const on = leaves.length > 0 && leaves.every((k) => checked.includes(k)), some = !on && leaves.some((k) => checked.includes(k));
    const target = dropAt?.key === n.key ? dropAt.position : null;
    return (
      <Fragment key={n.key}>
        <li role="treeitem" data-key={n.key} tabIndex={current === n.key ? 0 : -1} aria-level={depth + 1} aria-setsize={nodes.length} aria-posinset={idx + 1}
          aria-expanded={openable || kids(n)?.length ? open : undefined} aria-selected={sel === n.key} aria-checked={checkable ? (on ? true : some ? "mixed" : false) : undefined}
          aria-disabled={n.disabled || undefined} aria-busy={busy || undefined}
          onFocus={(e) => { if (e.target === e.currentTarget) setFocus(n.key); }}
          onClick={(e) => { e.stopPropagation(); setFocus(n.key); select(n); }}
          draggable={draggable && !n.disabled} onDragStart={(e) => { e.stopPropagation(); setDrag(n.key); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", n.key); }}
          onDragOver={(e) => { if (!drag || drag === n.key || isInside(drag, n.key)) return; e.preventDefault(); e.stopPropagation(); setDropAt({ key: n.key, position: dropPos(e) }); }}
          onDragLeave={(e) => { e.stopPropagation(); if (dropAt?.key === n.key) setDropAt(null); }}
          onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (drag && dropAt) onDrop?.({ dragKey: drag, dropKey: n.key, position: dropAt.position }); setDrag(null); setDropAt(null); }}
          onDragEnd={() => { setDrag(null); setDropAt(null); }}
          className="group/ti relative list-none outline-none">
          <div className={cn("relative flex cursor-pointer items-center gap-1 rounded-[var(--ui-radius-sm,6px)] py-0.5 pe-2 transition-colors group-focus-visible/ti:ring-2 group-focus-visible/ti:ring-primary",
            sel === n.key ? "bg-primary/10 text-primary" : "text-[var(--ui-heading)] hover:bg-[var(--ui-surface-raised)]", n.disabled && "cursor-not-allowed opacity-50", drag === n.key && "opacity-40", target === "inside" && "ring-2 ring-primary/60")}
            style={{ paddingInlineStart: depth * (showLine ? 18 : 20) }}>
            {showLine && depth > 0 && <span aria-hidden className="absolute inset-y-0 border-s border-dashed border-[var(--ui-border)]" style={{ insetInlineStart: depth * 18 - 9 }} />}
            <span aria-hidden onClick={(e) => { e.stopPropagation(); if (openable || kids(n)?.length) setOpen(n, !open); }}
              className={cn("flex size-5 shrink-0 items-center justify-center rounded text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-raised)]", !(openable || kids(n)?.length) && "invisible")}>
              {busy ? <span className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Icon name="chevronRight" size={13} className={cn("transition-transform rtl:-scale-x-100", open && "rotate-90 rtl:rotate-90")} />}
            </span>
            {checkable && (
              <span aria-hidden onClick={(e) => { e.stopPropagation(); setFocus(n.key); toggleCheck(n); }}
                className={cn("grid size-4 shrink-0 place-items-center rounded-[4px] border transition", on || some ? "border-primary bg-primary text-white" : "border-[var(--ui-border)] bg-[var(--ui-surface)]")}>
                {on ? <Icon name="check" size={11} /> : some ? <span className="h-0.5 w-2 rounded bg-current" /> : null}
              </span>
            )}
            {n.icon && <span aria-hidden className="shrink-0 text-[var(--ui-text-secondary)]">{n.icon}</span>}
            <span className={cn("truncate px-1 text-sm", sel === n.key && "font-medium")}>{typeof n.title === "string" ? <Highlight value={n.title} q={q} /> : n.title}</span>
            {target === "before" && <span aria-hidden className="absolute -top-px inset-x-0 h-0.5 rounded bg-primary" />}
            {target === "after" && <span aria-hidden className="absolute -bottom-px inset-x-0 h-0.5 rounded bg-primary" />}
          </div>
          {open && kids(n)?.length ? <ul role="group" className="m-0 p-0">{render(kids(n)!, depth + 1)}</ul> : null}
        </li>
        {busy && open && <li role="none" className="list-none py-1 text-xs text-[var(--ui-text-secondary)]" style={{ paddingInlineStart: (depth + 1) * 20 + 24 }}>{tr("Loading…")}</li>}
      </Fragment>
    );
  });

  return (
    <div ref={box} className={cn("font-sans", className)}>
      {rows.length === 0 ? <p role="status" className="py-4 text-center text-sm text-[var(--ui-text-secondary)]">{q ? tr("No matches") : tr("No data")}</p> : (
        <ul role="tree" aria-label={label} aria-multiselectable={checkable || undefined} onKeyDown={onKey} className="m-0 p-0">{render(data, 0)}</ul>
      )}
    </div>
  );
}

/** Return a copy of data with a node moved, for use in Tree's onDrop. */
export function moveTreeNode(data: TreeNode[], { dragKey, dropKey, position }: { dragKey: string; dropKey: string; position: TreeDropPosition }): TreeNode[] {
  let moving: TreeNode | undefined;
  const cut = (ns: TreeNode[]): TreeNode[] => ns.filter((n) => (n.key === dragKey ? ((moving = n), false) : true)).map((n) => (n.children ? { ...n, children: cut(n.children) } : n));
  const rest = cut(data);
  if (!moving || dragKey === dropKey) return data;
  const put = (ns: TreeNode[]): TreeNode[] => ns.flatMap((n) => {
    if (n.key !== dropKey) return [n.children ? { ...n, children: put(n.children) } : n];
    if (position === "inside") return [{ ...n, children: [...(n.children ?? []), moving!] }];
    return position === "before" ? [moving!, n] : [n, moving!];
  });
  return put(rest);
}
