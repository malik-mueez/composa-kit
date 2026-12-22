import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = 'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

// Open modals, innermost last: only the top one handles Escape and Tab.
const stack: RefObject<HTMLElement | null>[] = [];
// Open modals per document, so the body stays locked until the last one closes.
const locks = new WeakMap<Document, { count: number; overflow: string; paddingRight: string }>();

const focusables = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.hasAttribute("disabled") && el.getClientRects().length > 0);

/**
 * Modal dialog behaviour: moves focus in on open, traps Tab / Shift+Tab, closes on Escape,
 * locks body scroll and returns focus to the trigger on close. Works with several open at once
 * and inside iframes (uses the element's own document).
 */
export function useModal(open: boolean, ref: RefObject<HTMLElement | null>, onClose: () => void, opts: { initialFocus?: RefObject<HTMLElement | null> } = {}) {
  const cb = useRef(onClose);
  cb.current = onClose;
  const initial = useRef(opts.initialFocus);
  initial.current = opts.initialFocus;

  useEffect(() => {
    if (!open) return;
    const root = ref.current;
    if (!root) return;
    const doc = root.ownerDocument;
    const trigger = doc.activeElement as HTMLElement | null;
    stack.push(ref);

    // Lock scroll, keeping the layout from shifting where the scrollbar was
    const lock = locks.get(doc);
    if (lock) lock.count++;
    else {
      const body = doc.body;
      const gap = (doc.defaultView?.innerWidth ?? 0) - doc.documentElement.clientWidth;
      locks.set(doc, { count: 1, overflow: body.style.overflow, paddingRight: body.style.paddingRight });
      body.style.overflow = "hidden";
      if (gap > 0) body.style.paddingRight = `${gap}px`;
    }

    (initial.current?.current ?? focusables(root)[0] ?? root).focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== ref) return;
      if (e.key === "Escape") { e.stopPropagation(); cb.current(); return; }
      if (e.key !== "Tab") return;
      const items = focusables(root);
      if (!items.length) { e.preventDefault(); root.focus(); return; }
      const first = items[0], last = items[items.length - 1];
      const active = doc.activeElement;
      if (e.shiftKey && (active === first || !root.contains(active))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !root.contains(active))) { e.preventDefault(); first.focus(); }
    };
    doc.addEventListener("keydown", onKey);

    return () => {
      doc.removeEventListener("keydown", onKey);
      stack.splice(stack.lastIndexOf(ref), 1);
      const l = locks.get(doc);
      if (l && --l.count === 0) {
        doc.body.style.overflow = l.overflow;
        doc.body.style.paddingRight = l.paddingRight;
        locks.delete(doc);
      }
      if (trigger && trigger.isConnected && trigger !== doc.body) trigger.focus({ preventScroll: true });
    };
  }, [open, ref]);
}
