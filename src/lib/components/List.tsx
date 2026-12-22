import type { ReactNode } from "react";
import { useTr } from "../utils/i18n";
import { cn } from "../utils/cn";

export interface ListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  rowKey?: (item: T, index: number) => string | number;
  header?: ReactNode;
  footer?: ReactNode;
  /** Card-style border around the list */
  bordered?: boolean;
  /** Lines between rows */
  split?: boolean;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  /** Shown when items is empty */
  empty?: ReactNode;
  className?: string;
}

const pads = { sm: "px-3 py-2", md: "px-4 py-3", lg: "px-5 py-4" };

export function List<T>({ items, renderItem, rowKey, header, footer, bordered, split = true, size = "md", loading, empty = "No data", className }: ListProps<T>) {
  const tr = useTr(); empty = tr(empty);
  return (
    <div className={cn(bordered && "overflow-hidden rounded-[calc(var(--ui-radius)+4px)] border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900", "relative", className)}>
      {header && <div className={cn(pads[size], "border-b border-zinc-200 text-sm font-semibold dark:border-zinc-800")}>{header}</div>}
      <ul className={cn(split && "divide-y divide-zinc-200 dark:divide-zinc-800", loading && "opacity-50")} aria-busy={loading || undefined}>
        {items.length === 0 && !loading ? (
          <li className={cn(pads[size], "py-8 text-center text-sm text-zinc-400")}>{empty}</li>
        ) : (
          items.map((item, i) => <li key={rowKey ? rowKey(item, i) : i} className={pads[size]}>{renderItem(item, i)}</li>)
        )}
      </ul>
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="size-6 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
        </div>
      )}
      {footer && <div className={cn(pads[size], "border-t border-zinc-200 text-sm text-zinc-500 dark:border-zinc-800")}>{footer}</div>}
    </div>
  );
}

export interface ListItemProps {
  avatar?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Right side: buttons, a value or a tag */
  actions?: ReactNode;
  onClick?: () => void;
  className?: string;
}

/** A standard row: avatar, title and description on the left, actions on the right. */
export function ListItem({ avatar, title, description, actions, onClick, className }: ListItemProps) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp type={onClick ? "button" : undefined} onClick={onClick}
      className={cn("flex w-full items-center gap-3 text-start", onClick && "-mx-2 rounded-md px-2 py-1 transition hover:bg-zinc-50 dark:hover:bg-zinc-800/50", className)}>
      {avatar && <span className="shrink-0">{avatar}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</span>
        {description && <span className="block truncate text-sm text-zinc-500">{description}</span>}
      </span>
      {actions && <span className="flex shrink-0 items-center gap-2">{actions}</span>}
    </Comp>
  );
}

List.Item = ListItem;
