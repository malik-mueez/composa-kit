import { cn } from "../utils/cn";

export interface BuiltWithProps {
  /** Text before the name. */
  label?: string;
  name?: string;
  href?: string;
  /** "pill" a rounded badge, "minimal" plain text link, "floating" fixed in a corner of the page. */
  variant?: "pill" | "minimal" | "floating";
  /** Corner for "floating". */
  corner?: "bottom-end" | "bottom-start";
  className?: string;
}

/** The Composa mark: a C built like a page layout, with the orange block that completes it. Inherits the text colour. */
function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" aria-hidden className={className}>
      <path d="M28 0H93a3 3 0 0 1 3 3V25a3 3 0 0 1-3 3H36a8 8 0 0 0-8 8V60a8 8 0 0 0 8 8H93a3 3 0 0 1 3 3V93a3 3 0 0 1-3 3H28A28 28 0 0 1 0 68V28A28 28 0 0 1 28 0Z" fill="currentColor" />
      <rect x="68" y="34" width="28" height="28" rx="3" fill="#FF6B1A" />
    </svg>
  );
}

/** A small "Built with Composa" credit for footers and corners. Links out in a new tab, works in light and dark. */
export function BuiltWith({ label = "Built with", name = "Composa", href = "https://www.composa.site/?ref=built-with", variant = "pill", corner = "bottom-end", className }: BuiltWithProps) {
  const text = <><Mark className="size-3.5 shrink-0" /><span>{label} <strong className="font-semibold">{name}</strong></span></>;
  if (variant === "minimal") {
    return <a href={href} target="_blank" rel="noopener" className={cn("inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 focus-visible:underline focus-visible:outline-none dark:text-zinc-400 dark:hover:text-white", className)}>{text}<span className="sr-only"> (opens in a new tab)</span></a>;
  }
  return (
    <a href={href} target="_blank" rel="noopener"
      className={cn("inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white/90 px-3 py-1.5 text-xs text-zinc-700 shadow-sm backdrop-blur transition hover:border-zinc-300 hover:text-zinc-950 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none dark:border-zinc-700 dark:bg-zinc-900/90 dark:text-zinc-300 dark:hover:text-white",
        variant === "floating" && cn("fixed bottom-4 z-40", corner === "bottom-start" ? "start-4" : "end-4"), className)}>
      {text}<span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
