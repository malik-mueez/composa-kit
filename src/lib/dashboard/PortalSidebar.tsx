import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { Icon, renderIcon, type IconName } from "./icons";
import type { NavItem } from "./Navigation";

/* Sales-portal style sidebar: floating rounded card, menu search, accordion sections, sub-menus with a
   guide line, smooth collapse to an icon rail (tooltips + flyout menus), drag-to-resize edge, an edge
   toggle, saved width / open sections, and a drawer mode for tablets and phones. */

export interface PortalNavGroup {
  label?: string;
  icon?: IconName | ReactNode;
  items: NavItem[];
}

export type PortalSidebarVariant = "navy" | "midnight" | "light" | "brand" | "aurora";
export type PortalSidebarActive = "text" | "fill" | "bar";

export interface PortalSidebarProps {
  groups: PortalNavGroup[];
  activeId?: string;
  onSelect?: (item: NavItem) => void;
  /** navy = sales portal; midnight = its dark mode; light, brand and aurora are extra looks */
  variant?: PortalSidebarVariant;
  /** text = coloured text only (portal), fill = tinted row, bar = accent bar on the left */
  activeStyle?: PortalSidebarActive;
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Expanded width in px (default 280, drag range 240–360) */
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  resizable?: boolean;
  /** Card floats 12px from the edges with 20px corners (portal); false = flush full-height panel */
  floating?: boolean;
  searchable?: boolean;
  /** Opening one section closes the others */
  accordion?: boolean;
  /** Expanded logo; falls back to a mark + title */
  logo?: ReactNode;
  /** Logo in the icon rail */
  logoMark?: ReactNode;
  title?: string;
  subtitle?: string;
  /** Extra button next to the logo (chat, notifications…) */
  headerExtra?: ReactNode;
  user?: { name: string; email?: string; avatar?: string };
  onUserClick?: () => void;
  onLogout?: () => void;
  /** Replaces the built-in user / logout / collapse footer */
  footer?: ReactNode;
  /** Render as an off-canvas drawer (use below 1200px) */
  drawer?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** localStorage key for width and closed sections */
  storageKey?: string;
  className?: string;
}

const RAIL = 80;
const GAP = 12;
const ANIM_MS = 300;
const COLLAPSE_BELOW = 180;

type Vars = Record<`--sb-${string}`, string>;
const SKINS: Record<PortalSidebarVariant, Vars> = {
  navy: { "--sb-bg": "#003366", "--sb-hover": "rgba(255,255,255,.07)", "--sb-fill": "rgba(255,255,255,.12)", "--sb-line": "rgba(255,255,255,.12)", "--sb-text": "#c9d6ea", "--sb-muted": "#9fb3d1", "--sb-strong": "#ffffff", "--sb-accent": "#fa8c15", "--sb-input": "rgba(255,255,255,.08)", "--sb-ring": "inset 0 0 0 1px rgba(255,255,255,.18), inset 0 1px 0 rgba(255,255,255,.2), 0 16px 40px rgba(0,51,102,.25)" },
  midnight: { "--sb-bg": "#0d1626", "--sb-hover": "rgba(255,255,255,.06)", "--sb-fill": "rgba(255,255,255,.1)", "--sb-line": "rgba(255,255,255,.08)", "--sb-text": "#c9d6ea", "--sb-muted": "#8394b0", "--sb-strong": "#ffffff", "--sb-accent": "#fa8c15", "--sb-input": "#142034", "--sb-ring": "inset 0 0 0 1px rgba(255,255,255,.08), 0 16px 40px rgba(0,0,0,.4)" },
  light: { "--sb-bg": "#ffffff", "--sb-hover": "#f1f4f9", "--sb-fill": "#eef4ff", "--sb-line": "#e4e9f2", "--sb-text": "#545454", "--sb-muted": "#8c8c8c", "--sb-strong": "#222222", "--sb-accent": "var(--ui-primary)", "--sb-input": "#f8fafd", "--sb-ring": "inset 0 0 0 1px #e4e9f2, 0 12px 32px rgba(15,27,45,.06)" },
  brand: { "--sb-bg": "var(--ui-primary)", "--sb-hover": "rgba(255,255,255,.1)", "--sb-fill": "rgba(255,255,255,.18)", "--sb-line": "rgba(255,255,255,.16)", "--sb-text": "rgba(255,255,255,.82)", "--sb-muted": "rgba(255,255,255,.62)", "--sb-strong": "#ffffff", "--sb-accent": "#ffffff", "--sb-input": "rgba(255,255,255,.12)", "--sb-ring": "inset 0 0 0 1px rgba(255,255,255,.2), 0 16px 40px color-mix(in oklab, var(--ui-primary) 35%, transparent)" },
  aurora: { "--sb-bg": "linear-gradient(165deg,#0b1f4d 0%,#1e1b4b 50%,#3b0764 100%)", "--sb-hover": "rgba(255,255,255,.07)", "--sb-fill": "rgba(240,171,252,.14)", "--sb-line": "rgba(255,255,255,.1)", "--sb-text": "#d4d8f0", "--sb-muted": "#a5a9d6", "--sb-strong": "#ffffff", "--sb-accent": "#f0abfc", "--sb-input": "rgba(255,255,255,.08)", "--sb-ring": "inset 0 0 0 1px rgba(255,255,255,.14), 0 18px 44px rgba(59,7,100,.35)" },
};

const keyOf = (g: PortalNavGroup, i: number) => g.label ?? `group-${i}`;
const has = (text: string, q: string) => text.toLowerCase().includes(q);
const initials = (name: string) => name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

function readStore(key?: string): { width?: number; closed?: string[] } {
  if (!key) return {};
  try { return JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch { return {}; }
}
function writeStore(key: string | undefined, value: object) {
  if (!key) return;
  try { localStorage.setItem(key, JSON.stringify({ ...readStore(key), ...value })); } catch { /* storage unavailable */ }
}

/** Where the active item lives: its section key and parent item id */
function locate(groups: PortalNavGroup[], id?: string) {
  for (let gi = 0; gi < groups.length; gi++)
    for (const item of groups[gi].items) {
      if (item.id === id) return { section: keyOf(groups[gi], gi), parent: null as string | null };
      if (item.children?.some((c) => c.id === id)) return { section: keyOf(groups[gi], gi), parent: item.id };
    }
  return null;
}

export function PortalSidebar({
  groups, activeId, onSelect, variant = "navy", activeStyle = "text", collapsed, defaultCollapsed = false, onCollapsedChange,
  defaultWidth = 280, minWidth = 240, maxWidth = 360, resizable = true, floating = true, searchable = true, accordion = true,
  logo, logoMark, title = "Composa", subtitle, headerExtra, user, onUserClick, onLogout, footer,
  drawer = false, open = false, onOpenChange, storageKey, className,
}: PortalSidebarProps) {
  const clamp = useCallback((w: number) => Math.round(Math.min(maxWidth, Math.max(minWidth, w))), [minWidth, maxWidth]);
  const sectionKeys = useMemo(() => groups.map(keyOf).filter((_, i) => groups[i].label), [groups]);
  const here = locate(groups, activeId);

  const [innerCollapsed, setInnerCollapsed] = useState(defaultCollapsed);
  const isCollapsed = !drawer && (collapsed ?? innerCollapsed);
  const setCollapsed = (v: boolean) => { setInnerCollapsed(v); onCollapsedChange?.(v); };

  const [width, setWidth] = useState(() => clamp(readStore(storageKey).width ?? defaultWidth));
  const [closed, setClosed] = useState<string[]>(() => readStore(storageKey).closed ?? (accordion ? sectionKeys.filter((k) => k !== here?.section) : []));
  const [openSub, setOpenSub] = useState<string | null>(here?.parent ?? null);
  const [query, setQuery] = useState("");
  const [resizing, setResizing] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const navRef = useRef<HTMLElement>(null);

  /* Smooth collapse: labels fade while the card shrinks, the rail layout takes over once it's done */
  const [rail, setRail] = useState(isCollapsed);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (!isCollapsed) { setRail(false); setClosing(false); return; }
    setClosing(true);
    const t = setTimeout(() => { setRail(true); setClosing(false); }, ANIM_MS);
    return () => clearTimeout(t);
  }, [isCollapsed]);

  /* Follow the active item: open its section and sub-menu, keep it in view */
  useEffect(() => {
    const at = locate(groups, activeId);
    if (!at) return;
    if (accordion) setClosed(sectionKeys.filter((k) => k !== at.section));
    else setClosed((p) => p.filter((k) => k !== at.section));
    setOpenSub(at.parent);
  }, [activeId, groups, accordion, sectionKeys]);
  useEffect(() => { navRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: "nearest" }); }, [activeId, rail]);
  useEffect(() => { writeStore(storageKey, { closed }); }, [closed, storageKey]);

  const q = query.trim().toLowerCase();
  const searching = q.length > 0;
  const visible = useMemo(() => {
    const all = groups.map((g, i) => ({ ...g, key: keyOf(g, i) }));
    if (!q) return all;
    return all.flatMap((g) => {
      if (g.label && has(g.label, q)) return [g];
      const items = g.items.flatMap((it) => {
        if (has(it.label, q)) return [it];
        const kids = it.children?.filter((c) => has(c.label, q));
        return kids?.length ? [{ ...it, children: kids }] : [];
      });
      return items.length ? [{ ...g, items }] : [];
    });
  }, [groups, q]);

  const toggleSection = (k: string) => setClosed((p) => (p.includes(k) ? (accordion ? sectionKeys.filter((x) => x !== k) : p.filter((x) => x !== k)) : [...p, k]));
  const select = (item: NavItem) => { setQuery(""); onSelect?.(item); if (drawer) onOpenChange?.(false); };
  const expandForSearch = () => { setCollapsed(false); setTimeout(() => searchRef.current?.focus(), 250); };

  /* ── Rail tooltips and flyout menus (fixed, so the scrolling nav never clips them) ── */
  const [pop, setPop] = useState<{ item: NavItem; top: number; left: number; h: number } | null>(null);
  const popTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const showPop = (item: NavItem, el: HTMLElement) => { clearTimeout(popTimer.current); const r = el.getBoundingClientRect(); setPop({ item, top: r.top, left: r.right + 12, h: r.height }); };
  const hidePop = () => { popTimer.current = setTimeout(() => setPop(null), 120); };
  useEffect(() => { if (!rail) setPop(null); }, [rail]);

  /* ── Resize: drag the right edge, double-click resets, arrows / Home / End from the keyboard ── */
  const startResize = (e: PointerEvent) => {
    if (rail || drawer || e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX, startW = width;
    let raw = startW, frame = 0;
    setResizing(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const move = (ev: globalThis.PointerEvent) => {
      raw = startW + ev.clientX - startX;
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; setWidth(clamp(raw)); });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      cancelAnimationFrame(frame);
      setResizing(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      if (raw < COLLAPSE_BELOW) { setWidth(startW); setCollapsed(true); return; }
      setWidth(clamp(raw));
      writeStore(storageKey, { width: clamp(raw) });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const setAndSave = (w: number) => { const v = clamp(w); setWidth(v); writeStore(storageKey, { width: v }); };
  const onResizerKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 40 : 16;
    const next = { ArrowLeft: width - step, ArrowRight: width + step, Home: minWidth, End: maxWidth }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setAndSave(next);
  };

  /* ── pieces ── */
  const fade = cn("transition-opacity duration-150", closing && "opacity-0");
  const activeCls = (on: boolean) =>
    on && cn("font-semibold text-[var(--sb-accent)] hover:text-[var(--sb-accent)]", activeStyle === "fill" && "bg-[var(--sb-fill)] hover:bg-[var(--sb-fill)]");
  const rowCls = "relative flex w-full items-center gap-3 rounded-lg border-0 bg-transparent text-start text-[13.5px] leading-tight text-[var(--sb-text)] no-underline transition-colors duration-100 hover:bg-[var(--sb-hover)] hover:text-[var(--sb-strong)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--sb-accent)] cursor-pointer";
  const iconCls = (on: boolean) => cn("flex size-5 shrink-0 items-center justify-center", on ? "text-[var(--sb-accent)]" : "text-[var(--sb-muted)] group-hover/row:text-[var(--sb-strong)]");
  const bar = (on: boolean) => on && activeStyle === "bar" && <span aria-hidden className="absolute top-2 bottom-2 start-0 w-[3px] rounded-e-full bg-[var(--sb-accent)]" />;

  const renderLeaf = (item: NavItem) => {
    const on = item.id === activeId;
    const Tag = item.href ? "a" : "button";
    return (
      <li key={item.id}>
        <Tag {...(item.href ? { href: item.href } : { type: "button" as const })} aria-current={on ? "page" : undefined} aria-label={rail ? item.label : undefined}
          onClick={(e) => { if (!item.href) e.preventDefault(); select(item); }}
          onMouseEnter={rail ? (e) => showPop(item, e.currentTarget) : undefined} onMouseLeave={rail ? hidePop : undefined} onFocus={rail ? (e) => showPop(item, e.currentTarget) : undefined} onBlur={rail ? hidePop : undefined}
          className={cn(rowCls, "group/row", rail ? "mx-auto size-11 justify-center p-0" : "min-h-[38px] py-2 pe-9 ps-[18px]", activeCls(on))}>
          {bar(on)}
          <span className={iconCls(on)} aria-hidden>{renderIcon(item.icon ?? "grid", 19)}</span>
          {!rail && <span className={cn("min-w-0 flex-1 truncate", fade)}>{item.label}</span>}
          {item.badge !== undefined && (rail
            ? <span className="absolute top-2 end-2 size-2 rounded-full bg-[var(--sb-accent)]" />
            : <span className={cn("absolute end-3 rounded-full bg-[var(--sb-accent)] px-1.5 text-[11px] leading-[18px] font-semibold tabular-nums", variant === "brand" ? "text-[var(--ui-primary)]" : "text-white", fade)}>{item.badge}</span>)}
        </Tag>
      </li>
    );
  };

  const renderParent = (item: NavItem) => {
    const kids = item.children!;
    const parentOn = kids.some((c) => c.id === activeId);
    const isOpen = !rail && (searching || openSub === item.id);
    if (rail)
      return (
        <li key={item.id}>
          <button type="button" aria-label={item.label} aria-haspopup="menu" aria-expanded={pop?.item.id === item.id}
            onMouseEnter={(e) => showPop(item, e.currentTarget)} onMouseLeave={hidePop} onClick={(e) => showPop(item, e.currentTarget)}
            className={cn(rowCls, "group/row mx-auto size-11 justify-center p-0", activeCls(parentOn))}>
            {bar(parentOn)}
            <span className={iconCls(parentOn)} aria-hidden>{renderIcon(item.icon ?? "layers", 19)}</span>
          </button>
        </li>
      );
    return (
      <li key={item.id}>
        <button type="button" aria-expanded={isOpen} onClick={() => setOpenSub(isOpen ? null : item.id)}
          className={cn(rowCls, "group/row min-h-[38px] py-2 pe-9 ps-[18px]", parentOn && "font-semibold text-[var(--sb-strong)]")}>
          <span className={iconCls(parentOn)} aria-hidden>{renderIcon(item.icon ?? "layers", 19)}</span>
          <span className={cn("min-w-0 flex-1 truncate", fade)}>{item.label}</span>
          <Icon name="chevronRight" size={16} className={cn("absolute end-3 text-[var(--sb-muted)] transition-transform duration-200", isOpen && "rotate-90", fade)} />
        </button>
        <div className={cn("grid transition-[grid-template-rows] duration-200 ease-out", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <ul className="mt-0.5 mb-1.5 ms-7 flex flex-col gap-0.5 overflow-hidden border-s border-[var(--sb-line)]">
            {kids.map((c) => {
              const on = c.id === activeId;
              const Tag = c.href ? "a" : "button";
              return (
                <li key={c.id}>
                  <Tag {...(c.href ? { href: c.href } : { type: "button" as const })} aria-current={on ? "page" : undefined} tabIndex={isOpen ? undefined : -1}
                    onClick={(e) => { if (!c.href) e.preventDefault(); select(c); }}
                    className={cn(rowCls, "group/sub min-h-9 rounded-s-none py-2 pe-9 ps-[21px] text-[13px]", on && "font-semibold text-[var(--sb-accent)] hover:bg-transparent hover:text-[var(--sb-accent)]", on && activeStyle === "fill" && "bg-[var(--sb-fill)] hover:bg-[var(--sb-fill)]")}>
                    <span aria-hidden className={cn("absolute top-2 bottom-2 -start-px w-0.5 rounded-sm transition-colors", on ? "bg-[var(--sb-accent)]" : "group-hover/sub:bg-[var(--sb-muted)]")} />
                    <span className={cn("min-w-0 flex-1 truncate", fade)}>{c.label}</span>
                    {c.badge !== undefined && <span className="text-[11px] font-semibold text-[var(--sb-muted)] tabular-nums">{c.badge}</span>}
                  </Tag>
                </li>
              );
            })}
          </ul>
        </div>
      </li>
    );
  };

  const sections = visible.map((g, i) => {
    const sOpen = rail || searching || !g.label || !closed.includes(g.key);
    return (
      <div key={g.key} className={cn(i > 0 && (rail ? "mt-2 border-t border-[var(--sb-line)] pt-2" : "mt-1"))}>
        {g.label && !rail && (
          <button type="button" aria-expanded={sOpen} onClick={() => toggleSection(g.key)}
            className={cn("flex w-full cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent px-[18px] pt-3 pb-1.5 text-start text-[11px] font-semibold tracking-[.08em] uppercase transition-colors hover:text-[var(--sb-strong)]", sOpen ? "text-[var(--sb-strong)]" : "text-[var(--sb-muted)]", fade)}>
            {g.icon && <span className="flex text-[var(--sb-muted)]" aria-hidden>{renderIcon(g.icon, 14)}</span>}
            <span className="flex-1 truncate">{g.label}</span>
            <Icon name="chevronDown" size={14} className={cn("transition-transform duration-200", !sOpen && "-rotate-90")} />
          </button>
        )}
        <div className={cn("grid transition-[grid-template-rows,visibility] duration-200 ease-out", sOpen ? "grid-rows-[1fr]" : "invisible grid-rows-[0fr]")}>
          <ul className="flex flex-col gap-0.5 overflow-hidden">{g.items.map((it) => (it.children?.length ? renderParent(it) : renderLeaf(it)))}</ul>
        </div>
      </div>
    );
  });

  const footerBtn = "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-[var(--sb-muted)] transition-colors hover:bg-[var(--sb-hover)] hover:text-[var(--sb-strong)] focus-visible:outline-2 focus-visible:outline-[var(--sb-accent)]";
  const builtInFooter = (
    <div className={cn("flex gap-1", rail ? "flex-col items-center" : "items-center")}>
      {user && (
        <button type="button" onClick={onUserClick} aria-label={rail ? user.name : undefined} className={cn("flex min-w-0 cursor-pointer items-center gap-3 rounded-lg border-0 bg-transparent p-1.5 text-start transition-colors hover:bg-[var(--sb-hover)]", !rail && "flex-1")}>
          {user.avatar ? <img src={user.avatar} alt="" className="size-8 shrink-0 rounded-full object-cover" />
            : <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--sb-accent)] text-xs font-semibold text-white">{initials(user.name)}</span>}
          {!rail && (
            <span className={cn("min-w-0", fade)}>
              <span className="block truncate text-[13px] font-semibold text-[var(--sb-strong)]">{user.name}</span>
              {user.email && <span className="block truncate text-xs text-[var(--sb-muted)]">{user.email}</span>}
            </span>
          )}
        </button>
      )}
      <div className={cn("flex gap-1", rail ? "flex-col" : "ms-auto", fade)}>
        {onLogout && <button type="button" aria-label="Logout" title="Logout" onClick={onLogout} className={footerBtn}><Icon name="logout" size={18} /></button>}
        {!drawer && <button type="button" aria-label={rail ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!rail} title={rail ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed(!isCollapsed)} className={footerBtn}><Icon name="panelLeft" size={18} className={cn(rail && "-scale-x-100")} /></button>}
      </div>
    </div>
  );

  const card = (
    <div className={cn("relative flex h-full min-h-0 flex-col overflow-hidden text-[var(--sb-text)] [background:var(--sb-bg)]", floating && !drawer ? "rounded-[var(--ui-radius-card,20px)]" : "", "shadow-[var(--sb-ring)]")}>
      <div className={cn("flex min-h-0 flex-1 flex-col self-start", !rail && !closing && "animate-[ui-fade-in_.28s_ease-out]")} style={{ width: rail ? "100%" : width - (floating && !drawer ? GAP : 0) }}>
        {/* Brand */}
        <div className={cn("flex min-h-[72px] shrink-0 items-center gap-2 border-b border-[var(--sb-line)]", rail ? "justify-center px-0" : "py-3 pe-[18px] ps-[22px]")}>
          <div className={cn("flex min-w-0 flex-1 items-center gap-3", rail && "justify-center")}>
            {rail ? (logoMark ?? <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--sb-accent)] text-sm font-bold text-white">{title.slice(0, 2).toUpperCase()}</span>)
              : (logo ?? (
                <>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--sb-accent)] text-sm font-bold text-white">{logoMark ?? title.slice(0, 2).toUpperCase()}</span>
                  <span className={cn("flex min-w-0 flex-col leading-tight whitespace-nowrap", fade)}>
                    <span className="truncate font-display text-lg font-bold text-[var(--sb-strong)]">{title}</span>
                    {subtitle && <span className="truncate text-[11px] tracking-wide text-[var(--sb-muted)]">{subtitle}</span>}
                  </span>
                </>
              ))}
          </div>
          {!rail && !drawer && headerExtra && <div className={cn("shrink-0", fade)}>{headerExtra}</div>}
          {drawer && <button type="button" aria-label="Close menu" onClick={() => onOpenChange?.(false)} className={footerBtn}><Icon name="x" size={20} /></button>}
        </div>

        {/* Search */}
        {searchable && (rail ? (
          <div className="flex justify-center pt-3">
            <button type="button" aria-label="Search menu" onClick={expandForSearch} onMouseEnter={(e) => showPop({ id: "__search", label: "Search menu" }, e.currentTarget)} onMouseLeave={hidePop} className={cn(rowCls, "group/row size-11 justify-center p-0")}>
              <span className={iconCls(false)}><Icon name="search" size={18} /></span>
            </button>
          </div>
        ) : (
          <div role="search" className={cn("relative mx-3.5 mt-3.5 mb-1", fade)}>
            <Icon name="search" size={16} className="pointer-events-none absolute top-1/2 start-3 -translate-y-1/2 text-[var(--sb-muted)]" />
            <input ref={searchRef} type="text" autoComplete="off" aria-label="Search menu" placeholder="Search menu…" value={query}
              onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQuery("")}
              className="h-9 w-full rounded-lg border border-[var(--sb-line)] bg-[var(--sb-input)] pe-8 ps-9 text-[13px] text-[var(--sb-strong)] outline-none placeholder:text-[var(--sb-muted)] focus:border-[var(--sb-accent)]" />
            {searching && <button type="button" aria-label="Clear search" onClick={() => { setQuery(""); searchRef.current?.focus(); }} className="absolute top-1/2 end-1.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-[var(--sb-muted)] hover:text-[var(--sb-strong)]"><Icon name="x" size={14} /></button>}
          </div>
        ))}

        {/* Menu */}
        <nav ref={navRef} aria-label="Main navigation" className={cn("min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain py-2 [scrollbar-width:thin]", rail ? "px-0" : "px-2.5")}>
          {sections}
          {searching && visible.length === 0 && (
            <div role="status" className="mx-1 my-5 rounded-[10px] border border-dashed border-[var(--sb-line)] p-4 text-[13px] leading-relaxed">
              No menu items match “{query}”.
              <button type="button" onClick={() => setQuery("")} className="mt-2 block cursor-pointer border-0 bg-transparent p-0 font-semibold text-[var(--sb-accent)]">Clear search</button>
            </div>
          )}
        </nav>

        {/* Footer */}
        {(footer || user || onLogout || !drawer) && <div className={cn("shrink-0 border-t border-[var(--sb-line)]", rail ? "px-0 py-3" : "px-3 py-2.5")}>{footer ?? builtInFooter}</div>}
      </div>
    </div>
  );

  const popover = pop && (
    <div style={{ top: pop.item.children?.length ? pop.top : pop.top + pop.h / 2, left: pop.left }} onMouseEnter={() => clearTimeout(popTimer.current)} onMouseLeave={hidePop}
      className={cn("fixed z-[1050] animate-[ui-fade-in_.12s_ease-out]", !pop.item.children?.length && "pointer-events-none -translate-y-1/2")}>
      {pop.item.children?.length ? (
        <div role="menu" className="min-w-48 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-xl shadow-zinc-950/10 dark:border-zinc-700 dark:bg-zinc-900">
          <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wider text-zinc-400 uppercase">{pop.item.label}</p>
          {pop.item.children.map((c) => (
            <button key={c.id} type="button" role="menuitem" aria-current={c.id === activeId ? "page" : undefined} onClick={() => { setPop(null); select(c); }}
              className={cn("flex w-full cursor-pointer items-center rounded-lg border-0 bg-transparent px-2.5 py-2 text-start text-[13px] text-zinc-700 transition-colors hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800", c.id === activeId && "font-semibold text-[#fa8c15] dark:text-[#fa8c15]")}>
              {c.label}
            </button>
          ))}
        </div>
      ) : (
        <span className="block rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium whitespace-nowrap text-white shadow-lg">{pop.item.label}</span>
      )}
    </div>
  );

  const vars = SKINS[variant] as CSSProperties;

  if (drawer)
    return (
      <div className={cn("fixed inset-0 z-50", !open && "pointer-events-none")} style={vars} aria-hidden={!open}>
        <div onClick={() => onOpenChange?.(false)} className={cn("absolute inset-0 bg-zinc-950/45 transition-opacity duration-300", open ? "opacity-100" : "opacity-0")} />
        <aside className={cn("absolute inset-y-0 left-0 max-w-[85vw] transition-transform duration-300 ease-[cubic-bezier(.2,0,0,1)]", open ? "translate-x-0" : "-translate-x-full", className)} style={{ width }}>{card}</aside>
      </div>
    );

  return (
    <aside style={{ ...vars, width: (isCollapsed ? RAIL : width) + (floating ? GAP : 0) }}
      className={cn("group/sb relative h-full shrink-0", floating && "py-3 ps-3", !resizing && "transition-[width] duration-300 ease-[cubic-bezier(.2,0,0,1)]", className)}>
      {card}
      {/* Edge: resize handle + collapse toggle */}
      {resizable && (
        <div role="separator" aria-orientation="vertical" aria-label="Resize sidebar" aria-valuemin={minWidth} aria-valuemax={maxWidth} aria-valuenow={width}
          tabIndex={rail ? -1 : 0} aria-hidden={rail || undefined} title="Drag to resize · double-click to reset"
          onPointerDown={startResize} onDoubleClick={() => setAndSave(defaultWidth)} onKeyDown={onResizerKey}
          className={cn("absolute inset-y-3 -right-1.5 z-10 w-3 outline-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:rounded-full after:transition-colors focus-visible:after:bg-[var(--ui-primary)]",
            rail ? "pointer-events-none" : "cursor-col-resize hover:after:bg-[var(--ui-primary)]", resizing && "after:bg-[var(--ui-primary)]")} />
      )}
      <button type="button" onClick={() => setCollapsed(!isCollapsed)} aria-label={rail ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!rail}
        className="absolute top-[86px] -end-3 z-20 flex size-6 cursor-pointer items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 opacity-0 shadow-md transition hover:text-[var(--ui-primary)] focus-visible:opacity-100 group-hover/sb:opacity-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
        <Icon name={rail ? "chevronRight" : "chevronLeft"} size={14} />
      </button>
      {popover}
    </aside>
  );
}
