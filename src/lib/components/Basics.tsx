import { cloneElement, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactElement, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { useDismiss, type MenuItem } from "../dashboard/Overlays";
import { Icon, renderIcon } from "../dashboard/icons";

const panel = "rounded-[var(--ui-radius)] border border-zinc-200 bg-white shadow-xl shadow-zinc-950/5 dark:border-zinc-800 dark:bg-zinc-900";
const itemCls = "flex w-full items-center gap-2.5 rounded-[calc(var(--ui-radius)*0.75)] px-2.5 py-2 text-start text-sm outline-none transition disabled:cursor-not-allowed disabled:opacity-40";

/** Arrow keys, Home and End move focus between the menu's enabled items. */
function menuKeys(e: ReactKeyboardEvent, list: HTMLElement | null) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  e.preventDefault();
  const btns = [...(list?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not([disabled])") ?? [])];
  if (!btns.length) return;
  if (e.key === "Home") return btns[0].focus();
  if (e.key === "End") return btns[btns.length - 1].focus();
  const i = btns.indexOf(e.target as HTMLButtonElement);
  btns[(i + (e.key === "ArrowDown" ? 1 : -1) + btns.length) % btns.length]?.focus();
}

/* ─────────────────────────── Context menu ─────────────────────────── */

export interface ContextMenuProps {
  /** The area that opens the menu on right-click, long-press, Shift+F10 or the Menu key. */
  children: ReactNode;
  items: MenuItem[];
  /** Label read to screen readers for the area. */
  label?: string;
  className?: string;
  menuClassName?: string;
}

/** Right-click menu for an area: opens at the pointer, stays inside the area's window, and works from the keyboard. */
export function ContextMenu({ children, items, label = "Press Shift+F10 for options", className, menuClassName }: ContextMenuProps) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const press = useRef<ReturnType<typeof setTimeout>>(undefined);
  const close = () => { setPos(null); area.current?.focus(); };
  useDismiss(list, pos !== null, close);

  const openAt = (x: number, y: number) => {
    const r = area.current!.getBoundingClientRect();
    setPos({ x: x - r.left, y: y - r.top });
  };
  // Keep the menu inside the area's window.
  useLayoutEffect(() => {
    if (!pos || !list.current || !area.current) return;
    const m = list.current.getBoundingClientRect(), win = area.current.ownerDocument.defaultView ?? window;
    const dx = Math.min(0, win.innerWidth - 8 - m.right), dy = Math.min(0, win.innerHeight - 8 - m.bottom);
    if (dx || dy) list.current.style.transform = `translate(${dx}px, ${dy}px)`;
    list.current.querySelector<HTMLButtonElement>("[role=menuitem]:not([disabled])")?.focus();
  }, [pos]);

  return (
    <div ref={area} tabIndex={0} aria-label={label} aria-haspopup="menu"
      onContextMenu={(e) => { e.preventDefault(); openAt(e.clientX, e.clientY); }}
      onKeyDown={(e) => { if ((e.shiftKey && e.key === "F10") || e.key === "ContextMenu") { e.preventDefault(); const r = area.current!.getBoundingClientRect(); openAt(r.left + 16, r.top + 16); } }}
      onPointerDown={(e) => { if (e.pointerType === "touch") press.current = setTimeout(() => openAt(e.clientX, e.clientY), 550); }}
      onPointerUp={() => clearTimeout(press.current)} onPointerMove={() => clearTimeout(press.current)}
      className={cn("relative rounded-[var(--ui-radius)] outline-none focus-visible:ring-2 focus-visible:ring-primary/40", className)}>
      {children}
      {pos && (
        <div ref={list} role="menu" onKeyDown={(e) => menuKeys(e, list.current)} style={{ left: pos.x, top: pos.y }}
          className={cn("absolute z-50 min-w-52 p-1.5 motion-safe:animate-[ui-zoom-in_.1s_ease-out]", panel, menuClassName)}>
          {items.map((it, i) => {
            if (it.type === "divider") return <div key={i} className="my-1 h-px bg-zinc-100 dark:bg-zinc-800" />;
            if (it.type === "label") return <p key={i} className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-zinc-400 uppercase">{it.label}</p>;
            return (
              <button key={i} type="button" role="menuitem" disabled={it.disabled} onClick={() => { it.onSelect?.(); close(); }}
                className={cn(itemCls, it.danger ? "text-red-600 hover:bg-red-50 focus:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10 dark:focus:bg-red-500/10" : "text-zinc-700 hover:bg-zinc-100 focus:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800 dark:focus:bg-zinc-800")}>
                {it.icon && <span className="text-zinc-400">{renderIcon(it.icon, 16)}</span>}
                <span className="flex-1">{it.label}</span>
                {it.shortcut && <Kbd className="border-0 bg-transparent">{it.shortcut}</Kbd>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────── Hover card ─────────────────────────── */

export interface HoverCardProps {
  /** A link or button; the card opens when it is hovered or focused. */
  trigger: ReactElement;
  children: ReactNode;
  side?: "bottom" | "top";
  align?: "start" | "center" | "end";
  /** Milliseconds before opening and closing, so passing the pointer over does not flash it. */
  openDelay?: number;
  closeDelay?: number;
  className?: string;
}

/** Rich preview on hover or keyboard focus (a profile, a link preview). Extra detail only: the trigger still works on its own. */
export function HoverCard({ trigger, children, side = "bottom", align = "center", openDelay = 300, closeDelay = 150, className }: HoverCardProps) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = useId();
  const later = (v: boolean) => { clearTimeout(timer.current); timer.current = setTimeout(() => setOpen(v), v ? openDelay : closeDelay); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <span className="relative inline-flex" onPointerEnter={() => later(true)} onPointerLeave={() => later(false)}
      onFocus={() => later(true)} onBlur={() => later(false)} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      {cloneElement(trigger as ReactElement<{ "aria-describedby"?: string }>, { "aria-describedby": open ? id : undefined })}
      {open && (
        <div id={id} role="tooltip"
          className={cn("absolute z-50 w-72 p-4 text-sm motion-safe:animate-[ui-zoom-in_.12s_ease-out]", panel,
            side === "bottom" ? "top-full mt-2" : "bottom-full mb-2",
            align === "start" ? "start-0" : align === "end" ? "end-0" : "start-1/2 -translate-x-1/2 rtl:translate-x-1/2", className)}>
          {children}
        </div>
      )}
    </span>
  );
}

/* ─────────────────────────── Collapsible ─────────────────────────── */

export interface CollapsibleProps {
  /** Text or node on the toggle button. */
  trigger: ReactNode;
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/** One section that shows and hides its content, with a height animation (off for reduced motion). */
export function Collapsible({ trigger, children, open: openProp, defaultOpen = false, onOpenChange, className }: CollapsibleProps) {
  const [inner, setInner] = useState(defaultOpen);
  const open = openProp ?? inner;
  const id = useId();
  const toggle = () => { setInner(!open); onOpenChange?.(!open); };
  return (
    <div className={cn("w-full", className)}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={toggle}
        className="flex w-full items-center justify-between gap-3 rounded-[var(--ui-radius)] px-3 py-2 text-start text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none dark:text-zinc-100 dark:hover:bg-zinc-800">
        <span className="flex-1">{trigger}</span>
        <Icon name="chevronDown" size={16} className={cn("text-zinc-400 transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </button>
      <div id={id} className={cn("grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")} inert={!open}>
        <div className="overflow-hidden"><div className="px-3 pt-1 pb-2">{children}</div></div>
      </div>
    </div>
  );
}

/* ─────────────────────────── Scroll area ─────────────────────────── */

export interface ScrollAreaProps {
  children: ReactNode;
  /** CSS max height, e.g. "18rem". */
  maxHeight?: string;
  /** Scroll sideways instead of down. */
  horizontal?: boolean;
  /** Names the region for screen readers. */
  label?: string;
  className?: string;
}

/** A scrolling box with thin themed scrollbars and soft edge shadows that show there is more to see. Reachable by keyboard. */
export function ScrollArea({ children, maxHeight = "18rem", horizontal = false, label = "Scrollable content", className }: ScrollAreaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: false, end: false });
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const pos = horizontal ? Math.abs(el.scrollLeft) : el.scrollTop, size = horizontal ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
    setEdge({ start: pos > 2, end: pos < size - 2 });
  };
  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [horizontal]); // eslint-disable-line react-hooks/exhaustive-deps
  const fade = horizontal ? ["start-0 inset-y-0 w-6 bg-gradient-to-r rtl:bg-gradient-to-l", "end-0 inset-y-0 w-6 bg-gradient-to-l rtl:bg-gradient-to-r"] : ["top-0 inset-x-0 h-6 bg-gradient-to-b", "bottom-0 inset-x-0 h-6 bg-gradient-to-t"];
  return (
    <div className={cn("relative rounded-[var(--ui-radius)] border border-zinc-200 dark:border-zinc-800", className)}>
      <div ref={ref} role="region" aria-label={label} tabIndex={0} onScroll={measure} style={horizontal ? undefined : { maxHeight }}
        className={cn("outline-none focus-visible:ring-2 focus-visible:ring-primary/40 [scrollbar-color:theme(colors.zinc.300)_transparent] [scrollbar-width:thin] dark:[scrollbar-color:theme(colors.zinc.700)_transparent]",
          horizontal ? "overflow-x-auto overflow-y-hidden" : "overflow-y-auto")}>
        {children}
      </div>
      <span aria-hidden className={cn("pointer-events-none absolute from-white transition-opacity dark:from-zinc-900", fade[0], edge.start ? "opacity-100" : "opacity-0")} />
      <span aria-hidden className={cn("pointer-events-none absolute from-white transition-opacity dark:from-zinc-900", fade[1], edge.end ? "opacity-100" : "opacity-0")} />
    </div>
  );
}

/* ─────────────────────────── Toggle group ─────────────────────────── */

export interface ToggleGroupOption { value: string; label?: ReactNode; icon?: Parameters<typeof renderIcon>[0]; /** Read to screen readers when the option shows only an icon. */ ariaLabel?: string; disabled?: boolean }
export interface ToggleGroupProps {
  options: ToggleGroupOption[];
  /** "multiple" lets several be on at once (bold + italic); "single" allows one or none. */
  type?: "single" | "multiple";
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[]) => void;
  size?: "sm" | "md";
  /** Names the group for screen readers. */
  label?: string;
  className?: string;
}

/** A row of toggle buttons, e.g. a text toolbar. Each button reports its own on/off state. */
export function ToggleGroup({ options, type = "multiple", value, defaultValue = [], onChange, size = "md", label = "Options", className }: ToggleGroupProps) {
  const [inner, setInner] = useState(defaultValue);
  const val = value ?? inner;
  const flip = (v: string) => {
    const next = type === "single" ? (val.includes(v) ? [] : [v]) : val.includes(v) ? val.filter((x) => x !== v) : [...val, v];
    setInner(next); onChange?.(next);
  };
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
    const btns = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not([disabled])")];
    const i = btns.indexOf(e.target as HTMLButtonElement), rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step = (e.key === "ArrowRight") !== rtl ? 1 : -1;
    btns[(i + step + btns.length) % btns.length]?.focus();
  };
  return (
    <div role="group" aria-label={label} onKeyDown={onKey} className={cn("inline-flex gap-1 rounded-[var(--ui-radius)] border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900", className)}>
      {options.map((o) => {
        const on = val.includes(o.value);
        return (
          <button key={o.value} type="button" aria-pressed={on} aria-label={o.ariaLabel} disabled={o.disabled} onClick={() => flip(o.value)}
            className={cn("inline-flex items-center justify-center gap-1.5 rounded-[calc(var(--ui-radius)*0.75)] font-medium transition focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none disabled:opacity-40",
              size === "sm" ? "h-7 min-w-7 px-2 text-xs" : "h-9 min-w-9 px-2.5 text-sm",
              on ? "bg-primary/10 text-primary dark:bg-primary/20" : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800")}>
            {o.icon && renderIcon(o.icon, size === "sm" ? 14 : 16)}{o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ─────────────────────────── Range slider ─────────────────────────── */

export interface RangeSliderProps {
  label?: string;
  value?: [number, number];
  defaultValue?: [number, number];
  onChange?: (value: [number, number]) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Smallest gap allowed between the two handles. */
  minGap?: number;
  format?: (n: number) => string;
  disabled?: boolean;
  className?: string;
}

const thumb = "pointer-events-none absolute inset-0 w-full appearance-none bg-transparent focus:outline-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-primary [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-primary/25 [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-white";

/** Two handles for a from–to range (price, dates, ages). Each handle is a native range input, so keys and screen readers work as usual. */
export function RangeSlider({ label, value, defaultValue = [20, 80], onChange, min = 0, max = 100, step = 1, minGap = 0, format = String, disabled, className }: RangeSliderProps) {
  const [inner, setInner] = useState<[number, number]>(value ?? defaultValue);
  useEffect(() => { if (value) setInner(value); }, [value]);
  const [lo, hi] = inner;
  const pct = (n: number) => ((n - min) / (max - min)) * 100;
  const set = (next: [number, number]) => { setInner(next); onChange?.(next); };
  const id = useId();
  return (
    <div role="group" aria-labelledby={label ? id : undefined} className={cn("w-full", disabled && "opacity-50", className)}>
      <div className="mb-2 flex justify-between text-sm">
        {label && <span id={id} className="font-medium text-zinc-800 dark:text-zinc-200">{label}</span>}
        <span className="ms-auto rounded-md bg-zinc-100 px-1.5 text-xs leading-5 font-semibold tabular-nums dark:bg-zinc-800">{format(lo)} – {format(hi)}</span>
      </div>
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-zinc-200 dark:bg-zinc-800">
          <div className="absolute h-full rounded-full bg-primary" style={{ insetInlineStart: `${pct(lo)}%`, width: `${pct(hi) - pct(lo)}%` }} />
        </div>
        <input type="range" aria-label={`${label ?? "Range"} minimum`} aria-valuetext={format(lo)} min={min} max={max} step={step} value={lo} disabled={disabled}
          onChange={(e) => set([Math.min(Number(e.target.value), hi - minGap), hi])} className={thumb} style={{ zIndex: lo > max - (max - min) * 0.1 ? 2 : 1 }} />
        <input type="range" aria-label={`${label ?? "Range"} maximum`} aria-valuetext={format(hi)} min={min} max={max} step={step} value={hi} disabled={disabled}
          onChange={(e) => set([lo, Math.max(Number(e.target.value), lo + minGap)])} className={thumb} />
      </div>
    </div>
  );
}

/* ─────────────────────────── Kbd ─────────────────────────── */

export interface KbdProps {
  /** One key ("K") or several (["⌘", "K"]), shown as a combination. */
  children: ReactNode | string[];
  className?: string;
}

/** Keyboard key, for shortcuts in menus, tooltips and docs. */
export function Kbd({ children, className }: KbdProps) {
  const keys = Array.isArray(children) ? children : [children];
  return (
    <span className="inline-flex items-center gap-1">
      {keys.map((k, i) => (
        <kbd key={i} className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded border border-zinc-200 bg-zinc-50 px-1 font-sans text-[11px] font-medium text-zinc-500 shadow-[0_1px_0] shadow-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:shadow-zinc-950", className)}>{k}</kbd>
      ))}
    </span>
  );
}

/* ─────────────────────────── Navbar ─────────────────────────── */

export interface NavbarLink { label: string; href: string; active?: boolean }
export interface NavbarProps {
  /** Logo or product name, linking home. */
  brand: ReactNode;
  links: NavbarLink[];
  /** Buttons on the end side (sign in, a call to action). */
  actions?: ReactNode;
  /** Stick to the top with a blurred background. */
  sticky?: boolean;
  onNavigate?: (href: string, e: ReactMouseEvent) => void;
  className?: string;
}

/** Top navigation bar: links in a row on wide screens, a menu button with a panel on phones. */
export function Navbar({ brand, links, actions, sticky = false, onNavigate, className }: NavbarProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLElement>(null);
  useDismiss(ref, open, () => setOpen(false));
  const link = (l: NavbarLink, mobile = false) => (
    <a key={l.href} href={l.href} aria-current={l.active ? "page" : undefined} onClick={(e) => { onNavigate?.(l.href, e); setOpen(false); }}
      className={cn("rounded-[var(--ui-radius)] text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none",
        mobile ? "block px-3 py-2.5" : "px-3 py-2",
        l.active ? "text-primary" : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white")}>
      {l.label}
    </a>
  );
  return (
    <header ref={ref} className={cn("w-full border-b border-zinc-200 bg-white/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85", sticky && "sticky top-0 z-40", className)}>
      <nav aria-label="Main" className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <div className="shrink-0 font-semibold text-zinc-900 dark:text-white">{brand}</div>
        <div className="hidden flex-1 items-center gap-1 md:flex">{links.map((l) => link(l))}</div>
        <div className="ms-auto hidden items-center gap-2 md:flex">{actions}</div>
        <button type="button" aria-expanded={open} aria-controls={id} aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}
          className="ms-auto inline-flex size-9 items-center justify-center rounded-[var(--ui-radius)] text-zinc-600 hover:bg-zinc-100 focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none md:hidden dark:text-zinc-300 dark:hover:bg-zinc-800">
          <Icon name={open ? "x" : "menu"} size={20} />
        </button>
      </nav>
      {open && (
        <div id={id} className="border-t border-zinc-200 px-4 pt-2 pb-4 md:hidden dark:border-zinc-800">
          {links.map((l) => link(l, true))}
          {actions && <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">{actions}</div>}
        </div>
      )}
    </header>
  );
}

export interface BackToTopProps {
  /** Show the button after the page scrolls this many pixels. Default 600. */
  offset?: number;
  label?: string;
  /** Corner it sits in. Default "end" (right in left-to-right pages). */
  side?: "start" | "end";
  className?: string;
}

/** Round button that appears after scrolling down and takes you back to the top. Smooth unless reduced motion is on; focus moves to the top of the page. */
export function BackToTop({ offset = 600, label = "Back to top", side = "end", className }: BackToTopProps) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > offset);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [offset]);
  const top = () => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    const first = document.querySelector<HTMLElement>("main, [role=main], body");
    if (first) { const had = first.hasAttribute("tabindex"); if (!had) first.setAttribute("tabindex", "-1"); first.focus({ preventScroll: true }); if (!had) first.addEventListener("blur", () => first.removeAttribute("tabindex"), { once: true }); }
  };
  return (
    <button type="button" onClick={top} aria-label={label} title={label} tabIndex={show ? 0 : -1} aria-hidden={!show}
      className={cn("fixed bottom-5 z-50 grid size-11 place-items-center rounded-full bg-[var(--ui-text,#18181b)] text-white shadow-lg ring-1 ring-white/10 transition duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none dark:bg-white dark:text-zinc-900",
        side === "end" ? "end-5" : "start-5", show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0", className)}>
      <Icon name="arrowUp" size={18} aria-hidden />
    </button>
  );
}
