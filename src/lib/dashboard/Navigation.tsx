import { Fragment, useState, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { useLocale } from "../components/Locale";
import { toDigits } from "../utils/locale";
import { Icon, renderIcon, type IconName } from "./icons";
import { DropdownMenu, type MenuItem } from "./Overlays";

/* ─────────────────────────── Sidebar ─────────────────────────── */

export interface NavItem {
  id: string;
  label: string;
  icon?: IconName | ReactNode;
  badge?: string | number;
  href?: string;
  children?: NavItem[];
}
export interface NavGroup {
  label?: string;
  items: NavItem[];
}

export type SidebarVariant = "light" | "dark" | "navy" | "brand" | "floating" | "glass";

export interface SidebarProps {
  groups: NavGroup[];
  activeId?: string;
  onSelect?: (item: NavItem) => void;
  variant?: SidebarVariant;
  /** Icon-only rail; labels show as tooltips */
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Show the collapse toggle button */
  collapsible?: boolean;
  /** Logo mark (letters or a node) and product name */
  logo?: ReactNode;
  title?: string;
  /** Bottom area: user card, upgrade banner… */
  footer?: ReactNode;
  /** Active item style */
  indicator?: "fill" | "bar" | "pill";
  className?: string;
}

interface Skin {
  root: string; item: string; active: string; group: string; muted: string; border: string; badge: string; activeBar: string;
}
const SKINS: Record<SidebarVariant, Skin> = {
  light: { root: "bg-white text-zinc-700 border-e border-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-800", item: "hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white", active: "bg-primary/10 text-primary dark:bg-primary/15", group: "text-zinc-400", muted: "text-zinc-400", border: "border-zinc-200 dark:border-zinc-800", badge: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300", activeBar: "bg-primary" },
  dark: { root: "bg-zinc-950 text-zinc-400 border-e border-zinc-800", item: "hover:bg-white/5 hover:text-white", active: "bg-white/10 text-white", group: "text-zinc-500", muted: "text-zinc-500", border: "border-zinc-800", badge: "bg-white/10 text-zinc-200", activeBar: "bg-primary" },
  navy: { root: "bg-[#003366] text-white/70", item: "hover:bg-white/10 hover:text-white", active: "bg-white text-[#003366]", group: "text-white/40", muted: "text-white/50", border: "border-white/10", badge: "bg-[#fa8c15] text-white", activeBar: "bg-[#fa8c15]" },
  brand: { root: "bg-primary text-white/75", item: "hover:bg-white/10 hover:text-white", active: "bg-white/20 text-white", group: "text-white/50", muted: "text-white/60", border: "border-white/15", badge: "bg-white text-primary", activeBar: "bg-white" },
  floating: { root: "m-3 rounded-2xl border border-zinc-200 bg-white text-zinc-700 shadow-xl shadow-zinc-950/5 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300", item: "hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white", active: "bg-zinc-900 text-white shadow-md dark:bg-white dark:text-zinc-900", group: "text-zinc-400", muted: "text-zinc-400", border: "border-zinc-100 dark:border-zinc-800", badge: "bg-primary text-primary-foreground", activeBar: "bg-primary" },
  glass: { root: "border-e border-white/40 bg-white/60 text-zinc-700 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/60 dark:text-zinc-300", item: "hover:bg-white/70 dark:hover:bg-white/5", active: "bg-white text-zinc-900 shadow-sm dark:bg-white/10 dark:text-white", group: "text-zinc-400", muted: "text-zinc-400", border: "border-white/50 dark:border-white/10", badge: "bg-primary/15 text-primary", activeBar: "bg-primary" },
};

function containsActive(item: NavItem, id?: string): boolean {
  return item.id === id || Boolean(item.children?.some((c) => containsActive(c, id)));
}

export function Sidebar({ groups, activeId, onSelect, variant = "light", collapsed = false, onCollapsedChange, collapsible = true, logo, title = "Workspace", footer, indicator = "fill", className }: SidebarProps) {
  const skin = SKINS[variant];
  const [openIds, setOpenIds] = useState<string[]>(() => groups.flatMap((g) => g.items).filter((i) => i.children && containsActive(i, activeId)).map((i) => i.id));
  const toggleOpen = (id: string) => setOpenIds((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const renderItem = (item: NavItem, depth = 0): ReactNode => {
    const active = item.id === activeId;
    const parentActive = !active && containsActive(item, activeId);
    const hasKids = Boolean(item.children?.length);
    const open = openIds.includes(item.id);
    const Tag = item.href && !hasKids ? "a" : "button";
    return (
      <li key={item.id} className="relative">
        <Tag
          {...(Tag === "a" ? { href: item.href } : { type: "button" as const })}
          aria-current={active ? "page" : undefined}
          aria-expanded={hasKids ? open : undefined}
          title={collapsed ? item.label : undefined}
          onClick={(e) => { if (hasKids && !collapsed) { e.preventDefault(); toggleOpen(item.id); } else onSelect?.(item); }}
          className={cn(
            "group/item relative flex w-full items-center gap-3 rounded-[calc(var(--ui-radius)*1.2)] text-sm font-medium transition-colors",
            collapsed ? "size-11 justify-center" : depth ? "h-9 pe-3 ps-11 text-[13px]" : "h-10 px-3",
            indicator === "pill" && !collapsed && "rounded-full",
            active && indicator !== "bar" ? skin.active : skin.item,
            active && indicator === "bar" && "font-semibold",
            parentActive && "font-semibold",
          )}
        >
          {active && indicator === "bar" && <span className={cn("absolute top-1.5 bottom-1.5 -start-3 w-1 rounded-e-full", skin.activeBar)} />}
          {depth === 0 && item.icon && <span className={cn("shrink-0", !active && "opacity-80 group-hover/item:opacity-100")}>{renderIcon(item.icon, 19)}</span>}
          {depth > 0 && <span className={cn("absolute start-[22px] size-1.5 rounded-full", active ? "bg-current" : "bg-current opacity-30")} />}
          {!collapsed && <span className="flex-1 truncate text-start">{item.label}</span>}
          {!collapsed && item.badge !== undefined && <span className={cn("rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums", skin.badge)}>{item.badge}</span>}
          {!collapsed && hasKids && <Icon name="chevronDown" size={15} className={cn("shrink-0 opacity-60 transition-transform duration-200", open && "rotate-180")} />}
          {collapsed && item.badge !== undefined && <span className={cn("absolute top-1.5 end-1.5 size-2 rounded-full", skin.activeBar)} />}
          {collapsed && (
            <span className="pointer-events-none absolute start-full z-50 ms-3 rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium whitespace-nowrap text-white opacity-0 shadow-lg transition group-hover/item:opacity-100 dark:bg-zinc-100 dark:text-zinc-900">{item.label}</span>
          )}
        </Tag>
        {hasKids && !collapsed && (
          <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
            <ul className="mt-0.5 space-y-0.5 overflow-hidden">{item.children!.map((c) => renderItem(c, depth + 1))}</ul>
          </div>
        )}
      </li>
    );
  };

  return (
    <aside className={cn("flex h-full shrink-0 flex-col transition-[width] duration-300 ease-out", collapsed ? "w-[76px]" : "w-64", skin.root, className)}>
      <div className={cn("flex h-16 shrink-0 items-center gap-3 border-b px-4", skin.border, collapsed && "justify-center px-0")}>
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold", variant === "navy" ? "bg-[#fa8c15] text-white" : variant === "brand" ? "bg-white text-primary" : "bg-primary text-primary-foreground")}>
          {logo ?? title.slice(0, 2).toUpperCase()}
        </span>
        {!collapsed && <span className="flex-1 truncate font-display text-base font-bold tracking-tight text-current">{title}</span>}
        {collapsible && !collapsed && (
          <button type="button" onClick={() => onCollapsedChange?.(true)} aria-label="Collapse sidebar" className={cn("rounded-md p-1.5 transition", skin.item)}><Icon name="panelLeft" size={18} /></button>
        )}
      </div>
      {collapsible && collapsed && (
        <button type="button" onClick={() => onCollapsedChange?.(false)} aria-label="Expand sidebar" className={cn("mx-auto mt-3 rounded-md p-2 transition", skin.item)}><Icon name="panelLeft" size={18} /></button>
      )}
      <nav className={cn("flex-1 overflow-y-auto py-4", collapsed ? "px-4" : "px-3")}>
        {groups.map((g, gi) => (
          <div key={gi} className={cn(gi > 0 && "mt-6")}>
            {g.label && (collapsed ? <div className={cn("mx-auto mb-2 h-px w-6", skin.border, "border-t")} /> : <p className={cn("mb-2 px-3 text-[11px] font-semibold tracking-wider uppercase", skin.group)}>{g.label}</p>)}
            <ul className="space-y-0.5">{g.items.map((i) => renderItem(i))}</ul>
          </div>
        ))}
      </nav>
      {footer && <div className={cn("shrink-0 border-t p-3", skin.border)}>{footer}</div>}
    </aside>
  );
}

/** Compact user row for the sidebar footer or topbar. */
export function UserCard({ name, email, avatar, collapsed = false, menu, className }: { name: string; email?: string; avatar?: string; collapsed?: boolean; menu?: MenuItem[]; className?: string }) {
  const initials = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const body = (
    <button type="button" className={cn("flex w-full items-center gap-3 rounded-[var(--ui-radius)] p-1.5 text-start transition hover:bg-black/5 dark:hover:bg-white/5", collapsed && "justify-center", className)}>
      {avatar ? <img src={avatar} alt="" className="size-9 shrink-0 rounded-full object-cover" /> : <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-[color-mix(in_oklab,var(--ui-primary)_50%,#0f172a)] text-xs font-semibold text-white">{initials}</span>}
      {!collapsed && (
        <>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{name}</span>
            {email && <span className="block truncate text-xs opacity-60">{email}</span>}
          </span>
          {menu && <Icon name="chevronsUpDown" size={15} className="opacity-50" />}
        </>
      )}
    </button>
  );
  return menu ? <DropdownMenu trigger={body} items={menu} align="start" className="bottom-full top-auto mb-2 mt-0" /> : body;
}

/* ─────────────────────────── Topbar ─────────────────────────── */

export interface TopbarProps {
  title?: ReactNode;
  breadcrumbs?: ReactNode;
  /** Shows the hamburger (for opening the sidebar drawer on small screens) */
  onMenuClick?: () => void;
  search?: ReactNode;
  notifications?: number;
  onNotificationsClick?: () => void;
  user?: { name: string; role?: string; avatar?: string };
  userMenu?: MenuItem[];
  actions?: ReactNode;
  variant?: "default" | "transparent" | "blur";
  sticky?: boolean;
  className?: string;
}

export function Topbar({ title, breadcrumbs, onMenuClick, search, notifications, onNotificationsClick, user, userMenu, actions, variant = "default", sticky = true, className }: TopbarProps) {
  const initials = user?.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const userBtn = user && (
    <button type="button" className="flex items-center gap-2.5 rounded-full p-1 pe-2 transition hover:bg-zinc-100 dark:hover:bg-zinc-800">
      {user.avatar ? <img src={user.avatar} alt="" className="size-8 rounded-full object-cover" /> : <span className="flex size-8 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{initials}</span>}
      <span className="hidden text-start leading-tight md:block">
        <span className="block text-sm font-semibold">{user.name}</span>
        {user.role && <span className="block text-xs text-zinc-500">{user.role}</span>}
      </span>
      <Icon name="chevronDown" size={14} className="hidden text-zinc-400 md:block" />
    </button>
  );
  return (
    <header className={cn("z-30 flex h-16 shrink-0 items-center gap-3 px-4 sm:px-6", sticky && "sticky top-0",
      variant === "default" && "border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900",
      variant === "blur" && "border-b border-zinc-200/70 bg-white/70 backdrop-blur-xl dark:border-zinc-800/70 dark:bg-zinc-950/70", className)}>
      {onMenuClick && (
        <button type="button" onClick={onMenuClick} aria-label="Open menu" className="-ms-1 rounded-md p-2 text-zinc-600 hover:bg-zinc-100 lg:hidden dark:text-zinc-300 dark:hover:bg-zinc-800"><Icon name="menu" size={20} /></button>
      )}
      <div className="min-w-0">
        {breadcrumbs}
        {title && <h1 className="truncate text-base font-semibold text-zinc-900 dark:text-white">{title}</h1>}
      </div>
      {search && <div className="hidden flex-1 justify-center md:flex">{search}</div>}
      <div className="ms-auto flex items-center gap-1.5">
        {actions}
        {notifications !== undefined && (
          <button type="button" onClick={onNotificationsClick} aria-label={`Notifications (${notifications} unread)`} className="relative rounded-full p-2 text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800">
            <Icon name="bell" size={20} />
            {notifications > 0 && (
              <span className="absolute top-1 end-1 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] leading-4 font-bold text-white ring-2 ring-white dark:ring-zinc-900">{notifications > 99 ? "99+" : notifications}</span>
            )}
          </button>
        )}
        {userBtn && (userMenu ? <DropdownMenu trigger={userBtn} items={userMenu} /> : userBtn)}
      </div>
    </header>
  );
}

/* ─────────────────────────── Breadcrumbs ─────────────────────────── */

export interface Crumb {
  label: string;
  href?: string;
  icon?: IconName;
}
export function Breadcrumbs({ items, separator = "chevron", className }: { items: Crumb[]; separator?: "chevron" | "slash" | "dot"; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-sm text-zinc-500">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <Fragment key={i}>
              <li className="inline-flex items-center gap-1.5">
                {c.icon && <Icon name={c.icon} size={15} />}
                {c.href && !last ? <a href={c.href} className="transition hover:text-zinc-900 dark:hover:text-white">{c.label}</a> : <span aria-current={last ? "page" : undefined} className={cn(last && "font-medium text-zinc-900 dark:text-white")}>{c.label}</span>}
              </li>
              {!last && <li aria-hidden className="text-zinc-300 dark:text-zinc-600">{separator === "chevron" ? <Icon name="chevronRight" size={14} /> : separator === "slash" ? "/" : "•"}</li>}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

/* ─────────────────────────── Stepper / wizard ─────────────────────────── */

export interface Step {
  title: string;
  description?: string;
}
export interface StepperProps {
  steps: Step[];
  current: number;
  onChange?: (index: number) => void;
  /** "compact" is a phone-friendly segmented bar with "Step 2 of 4" */
  variant?: "horizontal" | "vertical" | "compact" | "dots";
  className?: string;
}

export function Stepper({ steps, current, onChange, variant = "horizontal", className }: StepperProps) {
  const { digits } = useLocale();
  const num = (n: number) => toDigits(String(n), digits);
  if (variant === "compact")
    return (
      <div className={className}>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-base font-semibold text-zinc-900 dark:text-white">{steps[current]?.title}</span>
          <span className="shrink-0 text-xs font-medium text-zinc-500">Step {num(current + 1)} of {num(steps.length)}</span>
        </div>
        <div className="mt-3 flex gap-1.5">
          {steps.map((s, i) => (
            <button key={s.title} type="button" aria-label={s.title} aria-current={i === current ? "step" : undefined} onClick={() => onChange?.(i)}
              className={cn("h-1.5 flex-1 rounded-full transition-colors duration-300", i <= current ? "bg-primary" : "bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800")} />
          ))}
        </div>
      </div>
    );
  if (variant === "dots")
    return (
      <div className={cn("flex items-center justify-center gap-2", className)}>
        {steps.map((s, i) => (
          <button key={s.title} type="button" aria-label={s.title} aria-current={i === current ? "step" : undefined} onClick={() => onChange?.(i)}
            className={cn("h-2 rounded-full transition-all duration-300", i === current ? "w-6 bg-primary" : i < current ? "w-2 bg-primary/50" : "w-2 bg-zinc-300 dark:bg-zinc-700")} />
        ))}
      </div>
    );
  const vertical = variant === "vertical";
  return (
    <ol className={cn(vertical ? "space-y-0" : "flex w-full items-start", className)}>
      {steps.map((s, i) => {
        const state = i < current ? "done" : i === current ? "current" : "todo";
        const last = i === steps.length - 1;
        return (
          <li key={s.title} className={cn("relative", vertical ? "flex gap-4 pb-7 last:pb-0" : "flex flex-1 flex-col items-center text-center last:flex-none sm:flex-row sm:items-start sm:text-start")}>
            <button type="button" onClick={() => onChange?.(i)} disabled={!onChange} aria-current={state === "current" ? "step" : undefined} aria-label={`Step ${i + 1}: ${s.title}${state === "done" ? " (done)" : ""}`}
              className={cn("relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition",
                state === "done" && "bg-primary text-primary-foreground",
                state === "current" && "bg-primary text-primary-foreground ring-4 ring-primary/20",
                state === "todo" && "border-2 border-zinc-200 bg-white text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900")}>
              {state === "done" ? <Icon name="check" size={16} strokeWidth={3} /> : num(i + 1)}
            </button>
            <div className={cn(vertical ? "pt-1" : "mt-2 px-1 sm:mt-1 sm:ms-3 sm:min-w-0 sm:pe-3")}>
              <p className={cn("text-sm font-semibold whitespace-nowrap", state === "todo" ? "text-zinc-400" : "text-zinc-900 dark:text-white")}>{s.title}</p>
              {s.description && <p className={cn("mt-0.5 text-xs text-zinc-500", !vertical && "hidden sm:block")}>{s.description}</p>}
            </div>
            {!last && (vertical
              ? <span className={cn("absolute top-9 bottom-1 start-[15px] w-0.5 rounded-full", i < current ? "bg-primary" : "bg-zinc-200 dark:bg-zinc-800")} />
              : <span className={cn("absolute top-4 start-[calc(50%+1.25rem)] h-0.5 w-[calc(100%-2.5rem)] rounded-full sm:static sm:mt-4 sm:block sm:min-w-6 sm:flex-1", i < current ? "bg-primary" : "bg-zinc-200 dark:bg-zinc-800")} />)}
          </li>
        );
      })}
    </ol>
  );
}
