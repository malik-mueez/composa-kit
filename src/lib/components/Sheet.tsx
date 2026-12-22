import { useEffect, useId, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode, type RefObject } from "react";
import { cn } from "../utils/cn";
import { useModal } from "../utils/useModal";
import { Icon } from "../dashboard/icons";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** Side used on wide screens. Below `breakpoint` it always opens from the bottom. "end" follows the reading direction (right in LTR, left in RTL). */
  side?: "end" | "start";
  /** Width (px) at which it switches from bottom sheet to side sheet. */
  breakpoint?: number;
  /** Side sheet width (CSS). */
  width?: string;
  /** Pixels to drag before letting go closes it. */
  swipeThreshold?: number;
  className?: string;
}

/** Media query against the sheet's own window (correct inside iframes too). */
function useWide(min: number, open: boolean, ref: RefObject<HTMLElement | null>) {
  const q = `(min-width: ${min}px)`;
  const [wide, setWide] = useState(() => typeof matchMedia !== "undefined" && matchMedia(q).matches);
  useEffect(() => {
    if (!open) return;
    const win = ref.current?.ownerDocument.defaultView ?? window;
    const m = win.matchMedia(q);
    const on = () => setWide(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [q, open, ref]);
  return wide;
}

/**
 * Bottom sheet on phones, side sheet on wider screens. Modal: focus moves in and is trapped, Esc and the
 * backdrop close it, focus returns to the trigger. Drag the handle (or the sheet edge) to swipe it closed.
 */
export function Sheet({ open, onClose, title, description, children, footer, side = "end", breakpoint = 640, width = "26rem", swipeThreshold = 90, className }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const wide = useWide(breakpoint, open, ref);
  const [drag, setDrag] = useState(0);
  const start = useRef<{ pos: number; t: number } | null>(null);
  useModal(open, ref, onClose);
  useEffect(() => { if (!open) setDrag(0); }, [open]);
  if (!open) return null;

  const rtl = ref.current ? getComputedStyle(ref.current).direction === "rtl" : typeof document !== "undefined" && document.dir === "rtl";
  // Which way "closing" points: down for bottom sheets, toward the screen edge for side sheets.
  const physicalRight = (side === "end") !== rtl;
  const sign = wide ? (physicalRight ? 1 : -1) : 1;
  const axis = (e: RPointerEvent) => (wide ? e.clientX : e.clientY);

  const onDown = (e: RPointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    start.current = { pos: axis(e), t: Date.now() };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: RPointerEvent) => { if (start.current) setDrag(Math.max(0, (axis(e) - start.current.pos) * sign)); };
  const onUp = () => {
    if (!start.current) return;
    const fast = drag / Math.max(1, Date.now() - start.current.t) > 0.6;
    start.current = null;
    if (drag > swipeThreshold || (fast && drag > 20)) onClose(); else setDrag(0);
  };

  const transform = drag ? (wide ? `translateX(${drag * sign}px)` : `translateY(${drag}px)`) : undefined;
  const panel = wide
    ? cn("inset-y-0 w-full max-w-[calc(100vw-2.5rem)]", physicalRight ? "right-0 border-s motion-safe:animate-[ui-slide-right_.25s_ease-out]" : "left-0 border-e motion-safe:animate-[ui-slide-left_.25s_ease-out]")
    : "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-2xl border-t motion-safe:animate-[ui-slide-up_.25s_ease-out]";
  const handle = (
    <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} aria-hidden
      className={cn("flex shrink-0 touch-none items-center justify-center", wide ? "absolute inset-y-0 w-4 cursor-ew-resize" : "h-6 cursor-grab active:cursor-grabbing", wide && (physicalRight ? "left-0" : "right-0"))}>
      <span className={cn("rounded-full bg-zinc-300 dark:bg-zinc-700", wide ? "h-10 w-1" : "h-1 w-10")} />
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100]">
      <div className="absolute inset-0 bg-zinc-950/40 motion-safe:animate-[ui-fade-in_.2s_ease-out]" style={{ opacity: drag ? Math.max(0.2, 1 - drag / 400) : undefined }} onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" tabIndex={-1} aria-labelledby={title ? `${id}-t` : undefined} aria-describedby={description ? `${id}-d` : undefined}
        className={cn("ui-anim absolute flex flex-col border-zinc-200 bg-white shadow-2xl outline-none dark:border-zinc-800 dark:bg-zinc-900", panel, !drag && "transition-transform duration-200 motion-reduce:transition-none", className)}
        style={{ width: wide ? width : undefined, transform }}>
        {handle}
        <div className={cn("flex items-start justify-between gap-4 px-5 pb-3", wide ? "pt-4" : "pt-1")}>
          <div className="min-w-0">
            {title && <h2 id={`${id}-t`} className="text-base font-semibold text-zinc-900 dark:text-white">{title}</h2>}
            {description && <p id={`${id}-d`} className="mt-0.5 text-sm text-zinc-500">{description}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-primary dark:hover:bg-zinc-800"><Icon name="x" size={18} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 text-sm text-zinc-700 dark:text-zinc-300">{children}</div>
        {footer && <div className="flex gap-2 border-t border-zinc-100 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] dark:border-zinc-800 [&>*]:flex-1">{footer}</div>}
      </div>
    </div>
  );
}
