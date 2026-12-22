import { cloneElement, createContext, useCallback, useContext, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent, type ReactElement, type ReactNode, type RefObject } from "react";
import { cn } from "../utils/cn";
import { useModal } from "../utils/useModal";
import { Icon, renderIcon, type IconName } from "./icons";

/* ─────────────────────────── Dismiss helper ─────────────────────────── */

/** Close on outside pointer-down and Escape. Listens on the element's own document (works in iframes). */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, onClose: () => void) {
  const cb = useRef(onClose);
  cb.current = onClose;
  useEffect(() => {
    if (!open) return;
    const doc = ref.current?.ownerDocument ?? document;
    const down = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) cb.current(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") cb.current(); };
    doc.addEventListener("pointerdown", down);
    doc.addEventListener("keydown", key);
    return () => { doc.removeEventListener("pointerdown", down); doc.removeEventListener("keydown", key); };
  }, [open, ref]);
}

const panel = "rounded-[var(--ui-radius)] border border-zinc-200 bg-white shadow-xl shadow-zinc-950/5 dark:border-zinc-800 dark:bg-zinc-900";
type Trigger = ReactElement<{ onClick?: (e: MouseEvent) => void; "aria-expanded"?: boolean; "aria-haspopup"?: boolean | "menu" | "listbox" | "dialog" }>;

/* ─────────────────────────── Popover ─────────────────────────── */

export interface PopoverProps {
  /** The element that opens the popover (a button) */
  trigger: Trigger;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "start" | "end" | "center";
  side?: "bottom" | "top";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export function Popover({ trigger, children, align = "start", side = "bottom", open: openProp, onOpenChange, className }: PopoverProps) {
  const [inner, setInner] = useState(false);
  const open = openProp ?? inner;
  const ref = useRef<HTMLDivElement>(null);
  const setOpen = useCallback((v: boolean) => { setInner(v); onOpenChange?.(v); }, [onOpenChange]);
  useDismiss(ref, open, () => setOpen(false));
  return (
    <div ref={ref} className="relative inline-flex">
      {cloneElement(trigger, {
        "aria-expanded": open,
        "aria-haspopup": trigger.props["aria-haspopup"] ?? "dialog",
        onClick: (e: MouseEvent) => { trigger.props.onClick?.(e); setOpen(!open); },
      })}
      {open && (
        <div className={cn("absolute z-50 min-w-48 p-1.5 motion-safe:animate-[ui-zoom-in_.12s_ease-out]", panel,
          side === "bottom" ? "top-full mt-2 origin-top" : "bottom-full mb-2 origin-bottom",
          align === "end" ? "end-0" : align === "center" ? "start-1/2 -translate-x-1/2 rtl:translate-x-1/2" : "start-0", className)}>
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── Dropdown menu ─────────────────────────── */

export type MenuItem =
  | { type?: "item"; label: string; icon?: IconName | ReactNode; shortcut?: string; danger?: boolean; disabled?: boolean; onSelect?: () => void }
  | { type: "divider" }
  | { type: "label"; label: string };

export interface DropdownMenuProps {
  trigger: Trigger;
  items: MenuItem[];
  align?: "start" | "end";
  className?: string;
}

export function DropdownMenu({ trigger, items, align = "end", className }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  useEffect(() => { if (open) listRef.current?.querySelector<HTMLButtonElement>("[role=menuitem]:not([disabled])")?.focus(); }, [open]);

  const onKey = (e: ReactKeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const btns = [...(listRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not([disabled])") ?? [])];
    if (!btns.length) return;
    if (e.key === "Home") { btns[0].focus(); return; }
    if (e.key === "End") { btns[btns.length - 1].focus(); return; }
    const i = btns.indexOf(e.target as HTMLButtonElement);
    btns[(i + (e.key === "ArrowDown" ? 1 : -1) + btns.length) % btns.length]?.focus();
  };

  return (
    <div ref={ref} className="relative inline-flex">
      {cloneElement(trigger, { "aria-expanded": open, "aria-haspopup": "menu", onClick: (e: MouseEvent) => { trigger.props.onClick?.(e); setOpen(!open); } })}
      {open && (
        <div ref={listRef} role="menu" onKeyDown={onKey}
          className={cn("absolute top-full z-50 mt-2 min-w-52 p-1.5 motion-safe:animate-[ui-zoom-in_.12s_ease-out]", panel, align === "end" ? "end-0 origin-top-right rtl:origin-top-left" : "start-0 origin-top-left rtl:origin-top-right", className)}>
          {items.map((it, i) => {
            if (it.type === "divider") return <div key={i} className="my-1 h-px bg-zinc-100 dark:bg-zinc-800" />;
            if (it.type === "label") return <p key={i} className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-zinc-400 uppercase">{it.label}</p>;
            return (
              <button key={i} type="button" role="menuitem" disabled={it.disabled} onClick={() => { it.onSelect?.(); setOpen(false); }}
                className={cn("flex w-full items-center gap-2.5 rounded-[calc(var(--ui-radius)*0.75)] px-2.5 py-2 text-start text-sm outline-none transition disabled:cursor-not-allowed disabled:opacity-40",
                  it.danger ? "text-red-600 hover:bg-red-50 focus:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10 dark:focus:bg-red-500/10" : "text-zinc-700 hover:bg-zinc-100 focus:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus:bg-zinc-800")}>
                {it.icon && <span className="text-zinc-400">{renderIcon(it.icon, 16)}</span>}
                <span className="flex-1">{it.label}</span>
                {it.shortcut && <kbd className="font-sans text-[11px] text-zinc-400">{it.shortcut}</kbd>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── Tooltip ─────────────────────────── */

export interface TooltipProps {
  content: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  children: ReactNode;
  className?: string;
}

const TIP_SIDE = {
  top: "bottom-full left-1/2 mb-2 -translate-x-1/2",
  bottom: "top-full left-1/2 mt-2 -translate-x-1/2",
  left: "right-full top-1/2 me-2 -translate-y-1/2",
  right: "left-full top-1/2 ms-2 -translate-y-1/2",
};

/** Shows on hover and keyboard focus. Pure CSS, no positioning library. */
export function Tooltip({ content, side = "top", children, className }: TooltipProps) {
  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span role="tooltip" className={cn("pointer-events-none absolute z-50 w-max max-w-60 scale-95 rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white opacity-0 shadow-lg transition delay-75 group-hover/tip:scale-100 group-hover/tip:opacity-100 group-focus-within/tip:scale-100 group-focus-within/tip:opacity-100 dark:bg-zinc-100 dark:text-zinc-900", TIP_SIDE[side], className)}>
        {content}
      </span>
    </span>
  );
}

/* ─────────────────────────── Modal ─────────────────────────── */

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl" | "full";
  /** Icon badge above the title, for confirm dialogs */
  icon?: IconName;
  tone?: "default" | "danger";
  closeOnOverlay?: boolean;
  className?: string;
}

const MODAL_W = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl", full: "max-w-[calc(100vw-2rem)] h-[calc(100vh-2rem)]" };

/** Centered dialog. Rendered in place with fixed positioning (no portal), so it also works inside iframes.
 * Focus moves in and is trapped, Escape closes, body scroll is locked, focus returns to the trigger.
 * tone="danger" makes it an alertdialog. */
export function Modal({ open, onClose, title, description, children, footer, size = "md", icon, tone = "default", closeOnOverlay = true, className }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useModal(open, ref, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-4 sm:items-center">
      <div className="absolute inset-0 bg-zinc-950/50 backdrop-blur-[2px] motion-safe:animate-[ui-fade-in_.15s_ease-out]" onClick={closeOnOverlay ? onClose : undefined} />
      <div ref={ref} role={tone === "danger" ? "alertdialog" : "dialog"} aria-modal="true" tabIndex={-1}
        aria-labelledby={title ? `${id}-title` : undefined} aria-describedby={description ? `${id}-desc` : undefined}
        className={cn("relative flex max-h-full w-full flex-col overflow-hidden outline-none motion-safe:animate-[ui-zoom-in_.18s_ease-out]", panel, "rounded-[calc(var(--ui-radius)*1.5)]", MODAL_W[size], className)}>
        <div className="flex items-start gap-4 px-6 pt-5 pb-4">
          {icon && (
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", tone === "danger" ? "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400" : "bg-primary/10 text-primary")}>
              <Icon name={icon} size={20} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            {title && <h2 id={`${id}-title`} className="text-base font-semibold text-zinc-900 dark:text-white">{title}</h2>}
            {description && <p id={`${id}-desc`} className="mt-1 text-sm text-zinc-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mt-1 -me-2 rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200">
            <Icon name="x" size={18} />
          </button>
        </div>
        {children && <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5 text-sm text-zinc-700 dark:text-zinc-300">{children}</div>}
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-zinc-100 bg-zinc-50/70 px-6 py-3.5 sm:flex-row sm:justify-end dark:border-zinc-800 dark:bg-zinc-900/60">{footer}</div>}
      </div>
    </div>
  );
}

/* ─────────────────────────── Drawer ─────────────────────────── */

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  side?: "right" | "left" | "bottom";
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** Width for left/right drawers (CSS length) */
  width?: string;
  className?: string;
}

/** Side sheet for filters, details and forms. On phones a bottom drawer works like a sheet. */
export function Drawer({ open, onClose, side = "right", title, description, children, footer, width = "24rem", className }: DrawerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useModal(open, ref, onClose);
  if (!open) return null;
  const pos = { right: "inset-y-0 right-0 animate-[ui-slide-right_.25s_ease-out]", left: "inset-y-0 left-0 animate-[ui-slide-left_.25s_ease-out]", bottom: "inset-x-0 bottom-0 max-h-[85vh] rounded-t-2xl animate-[ui-slide-up_.25s_ease-out]" }[side];
  return (
    <div className="fixed inset-0 z-[100]">
      <div className="absolute inset-0 bg-zinc-950/40 motion-safe:animate-[ui-fade-in_.2s_ease-out]" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" tabIndex={-1}
        aria-labelledby={title ? `${id}-title` : undefined} aria-describedby={description ? `${id}-desc` : undefined}
        className={cn("ui-anim absolute flex flex-col border-zinc-200 bg-white shadow-2xl outline-none dark:border-zinc-800 dark:bg-zinc-900", pos, side !== "bottom" && "w-full max-w-[calc(100vw-2.5rem)]", className)}
        style={side !== "bottom" ? { width } : undefined}>
        {side === "bottom" && <span className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />}
        <div className="flex items-start justify-between gap-4 border-b border-zinc-100 px-5 py-4 dark:border-zinc-800">
          <div>
            {title && <h2 id={`${id}-title`} className="text-base font-semibold text-zinc-900 dark:text-white">{title}</h2>}
            {description && <p id={`${id}-desc`} className="mt-0.5 text-sm text-zinc-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"><Icon name="x" size={18} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-5 text-sm text-zinc-700 dark:text-zinc-300">{children}</div>
        {footer && <div className="flex gap-2 border-t border-zinc-100 px-5 py-3.5 dark:border-zinc-800 [&>*]:flex-1">{footer}</div>}
      </div>
    </div>
  );
}

/* ─────────────────────────── Toasts ─────────────────────────── */

export type ToastVariant = "default" | "success" | "error" | "warning" | "info" | "loading";
export interface ToastOptions {
  title: ReactNode;
  description?: ReactNode;
  variant?: ToastVariant;
  /** ms before auto-dismiss; 0 keeps it until closed */
  duration?: number;
  action?: { label: string; onClick: () => void };
}
interface ToastItem extends ToastOptions { id: number }

const ToastCtx = createContext<{ toast: (t: ToastOptions) => number; dismiss: (id: number) => void } | null>(null);

export interface ToastProviderProps {
  children: ReactNode;
  position?: "top-right" | "top-center" | "bottom-right" | "bottom-center" | "bottom-left";
  /** Use absolute instead of fixed positioning, to keep toasts inside a container */
  contained?: boolean;
}

const TOAST_POS = {
  "top-right": "top-4 right-4 items-end",
  "top-center": "top-4 left-1/2 -translate-x-1/2 items-center",
  "bottom-right": "bottom-4 right-4 items-end flex-col-reverse",
  "bottom-center": "bottom-4 left-1/2 -translate-x-1/2 items-center flex-col-reverse",
  "bottom-left": "bottom-4 left-4 items-start flex-col-reverse",
};
const TOAST_ICON: Record<ToastVariant, { icon?: IconName; cls: string }> = {
  default: { cls: "" },
  success: { icon: "checkCircle", cls: "text-emerald-500" },
  error: { icon: "alert", cls: "text-red-500" },
  warning: { icon: "alert", cls: "text-amber-500" },
  info: { icon: "info", cls: "text-sky-500" },
  loading: { cls: "" },
};

/** Wrap your app once, then call `useToast().toast({...})` anywhere. */
export function ToastProvider({ children, position = "bottom-right", contained = false }: ToastProviderProps) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const dismiss = useCallback((id: number) => setItems((p) => p.filter((t) => t.id !== id)), []);
  const toast = useCallback((t: ToastOptions) => {
    const id = ++seq.current;
    setItems((p) => [...p.slice(-4), { ...t, id }]);
    return id;
  }, []);
  return (
    <ToastCtx.Provider value={{ toast, dismiss }}>
      {children}
      <div aria-live="polite" className={cn("pointer-events-none z-[110] flex w-[min(24rem,calc(100%-2rem))] flex-col gap-2", contained ? "absolute" : "fixed", TOAST_POS[position])}>
        {items.map((t) => <Toast key={t.id} item={t} onClose={() => dismiss(t.id)} />)}
      </div>
    </ToastCtx.Provider>
  );
}

function Toast({ item, onClose }: { item: ToastItem; onClose: () => void }) {
  const variant = item.variant ?? "default";
  const duration = item.duration ?? (variant === "loading" ? 0 : 4000);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!duration || paused) return;
    const t = setTimeout(onClose, duration);
    return () => clearTimeout(t);
  }, [duration, paused, onClose]);
  const meta = TOAST_ICON[variant];
  return (
    <div role="status" onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}
      className={cn("pointer-events-auto relative w-full overflow-hidden motion-safe:animate-[ui-fade-up_.22s_ease-out]", panel)}>
      <div className="flex gap-3 p-3.5 pe-10">
        {variant === "loading" ? (
          <svg className="mt-0.5 size-[18px] shrink-0 text-primary motion-safe:animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" /><path d="M22 12a10 10 0 0 1-10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
        ) : meta.icon && <Icon name={meta.icon} size={18} className={cn("mt-0.5 shrink-0", meta.cls)} />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-zinc-900 dark:text-white">{item.title}</p>
          {item.description && <p className="mt-0.5 text-sm text-zinc-500">{item.description}</p>}
          {item.action && <button type="button" onClick={() => { item.action!.onClick(); onClose(); }} className="mt-2 text-sm font-semibold text-primary hover:underline">{item.action.label}</button>}
        </div>
      </div>
      <button type="button" onClick={onClose} aria-label="Dismiss" className="absolute top-3 right-3 rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"><Icon name="x" size={16} /></button>
      {duration > 0 && (
        <span className="ui-anim absolute inset-x-0 bottom-0 h-0.5 origin-left bg-primary/60"
          style={{ animation: `ui-shrink ${duration}ms linear forwards`, animationPlayState: paused ? "paused" : "running" }} />
      )}
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
