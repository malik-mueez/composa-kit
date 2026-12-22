import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { cn } from "../utils/cn";
import { Icon } from "./icons";

export type ThemeMode = "light" | "dark" | "system";

const KEY = "ui-theme";

/** Apply a theme to a document: toggles the `dark` class and sets `color-scheme` so native controls match. */
export function applyTheme(mode: ThemeMode, doc: Document = document) {
  const win = doc.defaultView ?? window;
  const dark = mode === "dark" || (mode === "system" && win.matchMedia?.("(prefers-color-scheme: dark)").matches);
  doc.documentElement.classList.toggle("dark", Boolean(dark));
  doc.documentElement.style.colorScheme = dark ? "dark" : "light";
  return Boolean(dark);
}

/**
 * Light / dark / system theme, saved in localStorage and kept in sync with the OS while on "system".
 * Add this script to <head> to avoid a flash of the wrong theme before React loads:
 *   <script>try{var t=localStorage.getItem("ui-theme")||"system";if(t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}</script>
 */
export function useTheme(options: { storageKey?: string; defaultMode?: ThemeMode; /** Document to theme; defaults to the current one */ target?: () => Document | null | undefined; /** false: only read state, never touch the document (for controlled toggles) */ manage?: boolean } = {}) {
  const { storageKey = KEY, defaultMode = "system", target, manage = true } = options;
  const getDoc = useRef(target);
  getDoc.current = target;
  const [mode, setModeState] = useState<ThemeMode>(() => {
    try { return (localStorage.getItem(storageKey) as ThemeMode) || defaultMode; } catch { return defaultMode; }
  });
  const [resolved, setResolved] = useState<"light" | "dark">(() =>
    mode === "dark" || (mode === "system" && typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) ? "dark" : "light");

  useEffect(() => {
    const doc = getDoc.current?.() ?? document;
    const root = doc.documentElement;
    const sync = () => setResolved(root.classList.contains("dark") ? "dark" : "light");
    // Track the real class, so the toggle stays right even if something else changes the theme
    const RO = doc.defaultView?.MutationObserver ?? MutationObserver;
    const mo = new RO(sync);
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    if (!manage) { sync(); return () => mo.disconnect(); }
    const run = () => { applyTheme(mode, doc); sync(); };
    run();
    const mq = mode === "system" ? (doc.defaultView ?? window).matchMedia?.("(prefers-color-scheme: dark)") : undefined;
    mq?.addEventListener("change", run);
    return () => { mo.disconnect(); mq?.removeEventListener("change", run); };
  }, [mode, manage]);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    try { localStorage.setItem(storageKey, m); } catch { /* storage unavailable */ }
  }, [storageKey]);

  const toggle = useCallback(() => setMode(resolved === "dark" ? "light" : "dark"), [resolved, setMode]);
  return { mode, resolved, setMode, toggle };
}

export interface ThemeToggleProps {
  /** "icon" flips light/dark; "segmented" offers light / system / dark */
  variant?: "icon" | "segmented";
  /** Controlled mode (e.g. from your own useTheme call) */
  mode?: ThemeMode;
  onChange?: (mode: ThemeMode) => void;
  className?: string;
}

const MODES: { value: ThemeMode; label: string; icon: "sun" | "monitor" | "moon" }[] = [
  { value: "light", label: "Light", icon: "sun" },
  { value: "system", label: "System", icon: "monitor" },
  { value: "dark", label: "Dark", icon: "moon" },
];

/** Theme switcher. Works on its own (uses useTheme), or controlled with `mode` + `onChange`. */
export function ThemeToggle({ variant = "icon", mode: modeProp, onChange, className }: ThemeToggleProps) {
  const ref = useRef<HTMLElement>(null);
  const own = useTheme({ target: () => ref.current?.ownerDocument, manage: modeProp === undefined });
  const mode = modeProp ?? own.mode;
  const set = (m: ThemeMode) => (onChange ? onChange(m) : own.setMode(m));

  if (variant === "segmented")
    return (
      <div ref={ref as RefObject<HTMLDivElement>} role="radiogroup" aria-label="Theme" className={cn("inline-flex rounded-full border border-zinc-200 bg-zinc-100 p-0.5 dark:border-zinc-700 dark:bg-zinc-800", className)}>
        {MODES.map((m) => (
          <button key={m.value} type="button" role="radio" aria-checked={mode === m.value} aria-label={m.label} title={m.label} onClick={() => set(m.value)}
            className={cn("flex size-7 items-center justify-center rounded-full transition", mode === m.value ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-white" : "text-zinc-500 hover:text-zinc-900 dark:hover:text-white")}>
            <Icon name={m.icon} size={15} />
          </button>
        ))}
      </div>
    );

  const dark = own.resolved === "dark";
  return (
    <button ref={ref as RefObject<HTMLButtonElement>} type="button" onClick={() => set(dark ? "light" : "dark")} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      className={cn("relative flex size-9 items-center justify-center overflow-hidden rounded-full text-zinc-600 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800", className)}>
      <Icon name="sun" size={19} className={cn("absolute transition duration-300", dark ? "scale-50 -rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100")} />
      <Icon name="moon" size={19} className={cn("absolute transition duration-300", dark ? "scale-100 rotate-0 opacity-100" : "scale-50 rotate-90 opacity-0")} />
    </button>
  );
}
