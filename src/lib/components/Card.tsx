import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../utils/cn";

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  elevated?: boolean;
}

export function Card({ title, description, footer, elevated = false, className, children, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "w-full rounded-[calc(var(--ui-radius)*1.5)] border border-zinc-200 bg-white text-zinc-900",
        "dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100",
        elevated && "shadow-lg shadow-zinc-900/5 dark:shadow-black/30",
        className,
      )}
      {...props}
    >
      {(title || description) && (
        <div className="space-y-1 p-5 pb-0 sm:p-6 sm:pb-0">
          {title && <h3 className="text-base font-semibold sm:text-lg">{title}</h3>}
          {description && <p className="text-sm text-zinc-500 dark:text-zinc-400">{description}</p>}
        </div>
      )}
      {children && <div className="p-5 sm:p-6">{children}</div>}
      {footer && (
        <div className="flex flex-col gap-2 border-t border-zinc-200 p-4 sm:flex-row sm:justify-end sm:px-6 dark:border-zinc-800">
          {footer}
        </div>
      )}
    </div>
  );
}
