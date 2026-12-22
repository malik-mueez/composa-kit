import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

type Kind = "success" | "error" | "warning" | "info" | "loading";
interface Msg { id: number; kind: Kind; content: ReactNode; duration: number }

let seq = 0;
let items: Msg[] = [];
const listeners = new Set<(m: Msg[]) => void>();
const emit = () => listeners.forEach((l) => l(items));
let mounted = false;

function MessageHost() {
  const [list, setList] = useState(items);
  useEffect(() => { listeners.add(setList); return () => { listeners.delete(setList); }; }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[200] flex flex-col items-center gap-2" aria-live="polite">
      {list.map((m) => (
        <div key={m.id} role="status" className="pointer-events-auto flex items-center gap-2 rounded-[calc(var(--ui-radius)+2px)] border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-800 shadow-lg motion-safe:animate-[ui-fade-up_.2s_ease-out] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100">
          {m.kind === "loading" ? <span className="size-4 animate-spin rounded-full border-2 border-primary/25 border-t-primary" /> : (
            <span className={cn("flex size-[18px] items-center justify-center rounded-full text-white",
              { success: "bg-emerald-500", error: "bg-red-500", warning: "bg-amber-500", info: "bg-primary" }[m.kind])}>
              <Icon name={m.kind === "success" ? "check" : m.kind === "error" ? "x" : m.kind === "warning" ? "alert" : "info"} size={11} strokeWidth={3} />
            </span>
          )}
          {m.content}
        </div>
      ))}
    </div>
  );
}

/** Mounts once into document.body the first time a message is shown */
function ensureHost() {
  if (mounted || typeof document === "undefined") return;
  mounted = true;
  const el = document.createElement("div");
  el.setAttribute("data-ui-message", "");
  document.body.appendChild(el);
  createRoot(el).render(<MessageHost />);
}

function show(kind: Kind, content: ReactNode, duration = kind === "loading" ? 0 : 3000) {
  ensureHost();
  const id = ++seq;
  items = [...items.slice(-4), { id, kind, content, duration }];
  emit();
  const close = () => { items = items.filter((m) => m.id !== id); emit(); };
  if (duration > 0) setTimeout(close, duration);
  return close;
}

/**
 * Light top-center feedback, callable from anywhere (no provider):
 * `message.success("Deal saved")`. Each call returns a function that closes it,
 * which is handy for `const hide = message.loading("Saving…")`.
 * For richer notifications with titles and actions, use ToastProvider.
 */
export const message = {
  success: (content: ReactNode, duration?: number) => show("success", content, duration),
  error: (content: ReactNode, duration?: number) => show("error", content, duration),
  warning: (content: ReactNode, duration?: number) => show("warning", content, duration),
  info: (content: ReactNode, duration?: number) => show("info", content, duration),
  loading: (content: ReactNode, duration?: number) => show("loading", content, duration),
  destroy: () => { items = []; emit(); },
};
