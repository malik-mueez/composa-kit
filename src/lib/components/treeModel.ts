import type { ReactNode } from "react";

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

/** Return a copy of data with a node moved, for use in Tree's onDrop.
 *  Returns data unchanged if either key is missing, or the drop target is the dragged node or one of its children. */
export function moveTreeNode(data: TreeNode[], { dragKey, dropKey, position }: { dragKey: string; dropKey: string; position: TreeDropPosition }): TreeNode[] {
  let moving: TreeNode | undefined, placed = false;
  const cut = (ns: TreeNode[]): TreeNode[] => ns.filter((n) => (n.key === dragKey ? ((moving = n), false) : true)).map((n) => (n.children ? { ...n, children: cut(n.children) } : n));
  const rest = cut(data);
  if (!moving || dragKey === dropKey) return data;
  const put = (ns: TreeNode[]): TreeNode[] => ns.flatMap((n) => {
    if (n.key !== dropKey) return [n.children ? { ...n, children: put(n.children) } : n];
    placed = true;
    if (position === "inside") return [{ ...n, children: [...(n.children ?? []), moving!] }];
    return position === "before" ? [moving!, n] : [n, moving!];
  });
  const out = put(rest);
  // The target was cut out with the dragged node (it is its child), or never existed: keep the tree as it was
  return placed ? out : data;
}
