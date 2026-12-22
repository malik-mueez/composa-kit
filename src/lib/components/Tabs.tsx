import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../utils/cn";

export interface TabItem {
  value: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: "underline" | "pills";
  fullWidth?: boolean;
  className?: string;
}

export function Tabs({ items, value, defaultValue, onValueChange, variant = "underline", fullWidth = false, className }: TabsProps) {
  const [inner, setInner] = useState(defaultValue ?? items[0]?.value);
  const active = value ?? inner;
  const select = (next: string) => {
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  const current = items.find((i) => i.value === active);
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  // WAI-ARIA tabs: arrows move and select (mirrored in RTL), Home / End jump to the ends
  const onKeyDown = (e: KeyboardEvent) => {
    const i = items.findIndex((t) => t.value === active), last = items.length - 1;
    const rtl = list.current?.closest("[dir]")?.getAttribute("dir") === "rtl";
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
    let next = step ? (i + step + items.length) % items.length : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
    if (next < 0) return;
    e.preventDefault();
    const dir = step ?? (e.key === "Home" ? 1 : -1);
    let tries = 0;
    while (items[next]?.disabled && tries++ < items.length) next = (next + dir + items.length) % items.length;
    if (items[next]?.disabled) return;
    select(items[next].value);
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div className={cn("w-full", className)}>
      <div
        role="tablist"
        ref={list}
        onKeyDown={onKeyDown}
        className={cn(
          "flex gap-1 overflow-x-auto",
          variant === "underline" ? "border-b border-zinc-200 dark:border-zinc-800" : "rounded-[var(--ui-radius)] bg-zinc-100 p-1 dark:bg-zinc-800",
        )}
      >
        {items.map((item) => {
          const on = item.value === active;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              id={`${id}-tab-${item.value}`}
              aria-selected={on}
              aria-controls={`${id}-panel`}
              disabled={item.disabled}
              tabIndex={on ? 0 : -1}
              onClick={() => !item.disabled && select(item.value)}
              className={cn(
                "px-3 py-2 text-sm font-medium whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-40",
                fullWidth && "flex-1",
                variant === "underline"
                  ? cn("-mb-px border-b-2", on ? "border-primary text-primary" : "border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200")
                  : cn("rounded-[calc(var(--ui-radius)*0.75)]", on ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-zinc-100" : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"),
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={current ? `${id}-tab-${current.value}` : undefined} tabIndex={0} className="pt-4 text-sm text-zinc-700 dark:text-zinc-300">
        {current?.content}
      </div>
    </div>
  );
}
