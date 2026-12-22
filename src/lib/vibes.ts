// Vibe presets: one attribute switches the UI's personality: shape, depth, type, motion and density.
// <html data-vibe="playful">. Colours are untouched, so any brand theme combines with any vibe.
// vibes.css is generated from this file (npm run vibes:build); a test keeps them in sync.
import { useSyncExternalStore } from "react";

export const VIBE_NAMES = ["calm", "playful", "brutal", "luxury", "corporate", "neon"] as const;
export type VibeName = (typeof VIBE_NAMES)[number];

export interface Vibe {
  label: string;
  description: string;
  tokens: Record<string, string>;
  /** Default Motion FX for FxButton / FxText when no effect prop is given */
  fx: { button: string; text: string };
}

const SANS = '"Inter", ui-sans-serif, system-ui, sans-serif';
const MONO = 'ui-monospace, "SF Mono", "Cascadia Code", Menlo, Consolas, monospace';
const radius = (sm: number, md: number, lg: number, xl: number, x2: number, card: number) => ({
  "--radius-sm": `${sm}px`, "--radius-md": `${md}px`, "--radius-lg": `${lg}px`, "--radius-xl": `${xl}px`, "--radius-2xl": `${x2}px`,
  "--ui-radius": `${md}px`, "--ui-radius-sm": `${sm}px`, "--ui-radius-card": `${card}px`,
});
const shadows = (sm: string, md: string, lg: string, xl: string) => ({ "--shadow-sm": sm, "--shadow-md": md, "--shadow-lg": lg, "--shadow-xl": xl, "--ui-shadow-card": md });
const heading = (scale: number) => ({ "--text-3xl": `${(1.875 * scale).toFixed(3)}rem`, "--text-4xl": `${(2.25 * scale).toFixed(3)}rem`, "--text-5xl": `${(3 * scale).toFixed(3)}rem`, "--text-6xl": `${(3.75 * scale).toFixed(3)}rem` });
const motion = (ms: number, ease: string, overshoot = "0") => ({ "--default-transition-duration": `${ms}ms`, "--default-transition-timing-function": ease, "--ui-duration": `${ms}ms`, "--ui-ease": ease, "--ui-overshoot": overshoot });
const type = (sans: string, display: string, semibold: number, bold: number, tracking: string) => ({
  "--ui-font-sans": sans, "--ui-font-display": display, "--font-weight-semibold": String(semibold), "--font-weight-bold": String(bold), "--ui-tracking": tracking,
});

export const VIBES: Record<VibeName, Vibe> = {
  calm: {
    label: "Calm", description: "Soft corners, gentle shadows, unhurried motion.",
    tokens: { ...radius(6, 10, 12, 16, 20, 18), ...shadows("0 1px 2px rgb(0 0 0 / .04)", "0 4px 16px -4px rgb(0 0 0 / .08)", "0 12px 32px -8px rgb(0 0 0 / .10)", "0 24px 48px -12px rgb(0 0 0 / .12)"),
      "--ui-border-w": "1px", ...type(SANS, SANS, 600, 700, "0em"), ...heading(1), ...motion(260, "cubic-bezier(.4, 0, .2, 1)"), "--spacing": "0.26rem" },
    fx: { button: "slideFill", text: "blurIn" },
  },
  playful: {
    label: "Playful", description: "Round, bouncy and bold, with a little overshoot.",
    tokens: { ...radius(10, 14, 18, 24, 32, 28), ...shadows("0 2px 0 rgb(0 0 0 / .08)", "0 6px 0 -2px color-mix(in oklab, var(--ui-primary) 35%, transparent)", "0 10px 0 -4px color-mix(in oklab, var(--ui-primary) 35%, transparent)", "0 16px 0 -6px color-mix(in oklab, var(--ui-primary) 35%, transparent)"),
      "--ui-border-w": "1.5px", ...type(SANS, '"Poppins", "Inter", ui-sans-serif, system-ui, sans-serif', 700, 800, "0em"), ...heading(1.08), ...motion(320, "cubic-bezier(.34, 1.56, .64, 1)", "1.56"), "--spacing": "0.27rem" },
    fx: { button: "magnetic", text: "wave" },
  },
  brutal: {
    label: "Brutal", description: "Square, thick borders, hard offset shadows, no easing.",
    tokens: { ...radius(0, 0, 0, 0, 0, 0), ...shadows("2px 2px 0 0 var(--ui-heading)", "4px 4px 0 0 var(--ui-heading)", "6px 6px 0 0 var(--ui-heading)", "8px 8px 0 0 var(--ui-heading)"),
      "--ui-border-w": "2px", ...type(SANS, MONO, 700, 800, "-0.01em"), ...heading(1.05), ...motion(80, "linear"), "--spacing": "0.25rem" },
    fx: { button: "press3d", text: "outline" },
  },
  luxury: {
    label: "Luxury", description: "Serif headings, fine corners, airy spacing, slow reveals.",
    tokens: { ...radius(2, 2, 4, 4, 6, 4), ...shadows("0 1px 2px rgb(0 0 0 / .03)", "0 10px 30px -12px rgb(0 0 0 / .14)", "0 24px 60px -20px rgb(0 0 0 / .18)", "0 40px 80px -28px rgb(0 0 0 / .22)"),
      "--ui-border-w": "1px", ...type(SANS, '"Playfair Display", Georgia, serif', 500, 600, "0.01em"), ...heading(1.1), ...motion(600, "cubic-bezier(.22, 1, .36, 1)"), "--spacing": "0.3rem" },
    fx: { button: "shine", text: "blurIn" },
  },
  corporate: {
    label: "Corporate", description: "Compact, crisp and quick. Built for dense data.",
    tokens: { ...radius(2, 4, 6, 8, 10, 8), ...shadows("0 1px 1px rgb(0 0 0 / .05)", "0 1px 3px rgb(0 0 0 / .08)", "0 4px 10px rgb(0 0 0 / .08)", "0 10px 24px rgb(0 0 0 / .10)"),
      "--ui-border-w": "1px", ...type(SANS, SANS, 600, 700, "0em"), ...heading(0.95), ...motion(140, "cubic-bezier(0, 0, .2, 1)"), "--spacing": "0.235rem" },
    fx: { button: "ripple", text: "highlight" },
  },
  neon: {
    label: "Neon", description: "Glowing edges in your primary colour, snappy motion.",
    tokens: { ...radius(6, 8, 10, 14, 18, 14), ...shadows("0 0 0 1px color-mix(in oklab, var(--ui-primary) 40%, transparent)", "0 0 0 1px color-mix(in oklab, var(--ui-primary) 50%, transparent), 0 0 18px -2px color-mix(in oklab, var(--ui-primary) 55%, transparent)", "0 0 0 1px color-mix(in oklab, var(--ui-primary) 60%, transparent), 0 0 32px -4px color-mix(in oklab, var(--ui-primary) 60%, transparent)", "0 0 0 1px var(--ui-primary), 0 0 48px -6px var(--ui-primary)"),
      "--ui-border-w": "1px", ...type(SANS, '"Poppins", "Inter", ui-sans-serif, system-ui, sans-serif', 600, 800, "0.01em"), ...heading(1.05), ...motion(200, "cubic-bezier(.2, .8, .2, 1)"), "--spacing": "0.25rem" },
    fx: { button: "neon", text: "glitch" },
  },
};

export const TOKEN_KEYS = Object.keys(VIBES.calm.tokens);
const block = (sel: string, vars: Record<string, string>) => `${sel} {\n${Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}`;

/** CSS for one vibe, scoped to a selector (":root" for an export). */
export const vibeCss = (name: VibeName, selector = `[data-vibe="${name}"]`) => block(selector, VIBES[name].tokens);

/** The whole vibes.css file. */
export function allVibesCss() {
  return [
    "/* Generated from src/lib/vibes.ts by `npm run vibes:build`. Do not edit by hand. */",
    ...VIBE_NAMES.map((n) => vibeCss(n)),
    "/* Tracking and border width have no Tailwind variable, so vibes set them here */",
    "[data-vibe] { letter-spacing: var(--ui-tracking); }",
    "[data-vibe] :where(.border, .border-2) { border-width: var(--ui-border-w); }",
    "/* Reduced motion beats every vibe */",
    "@media (prefers-reduced-motion: reduce) {\n  [data-vibe] { --default-transition-duration: 0ms; --ui-duration: 0ms; --ui-overshoot: 0; }\n}",
    "",
  ].join("\n\n");
}

/* ── Runtime ─────────────────────────────────────────── */
const isVibe = (v: unknown): v is VibeName => VIBE_NAMES.includes(v as VibeName);
const read = (): VibeName | null => (typeof document === "undefined" ? null : isVibe(document.documentElement.dataset.vibe) ? (document.documentElement.dataset.vibe as VibeName) : null);
function subscribe(cb: () => void) {
  if (typeof MutationObserver === "undefined") return () => {};
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-vibe"] });
  return () => mo.disconnect();
}
/** The current vibe on <html data-vibe>, or null. Re-renders when it changes. */
export const useVibe = () => useSyncExternalStore(subscribe, read, () => null);

/** Sets <html data-vibe> (null removes it). Uses a View Transition when available and motion is allowed. */
export function setVibe(name: VibeName | null, { persist = false, animate = true } = {}) {
  const apply = () => { if (name) document.documentElement.dataset.vibe = name; else delete document.documentElement.dataset.vibe; };
  if (persist) try { if (name) localStorage.setItem("composa:vibe", name); else localStorage.removeItem("composa:vibe"); } catch { /* storage off */ }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (animate && !reduce && doc.startViewTransition) doc.startViewTransition(apply); else apply();
}
/** The saved vibe from setVibe(…, { persist: true }). */
export const savedVibe = (): VibeName | null => { try { const v = localStorage.getItem("composa:vibe"); return isVibe(v) ? v : null; } catch { return null; } };
