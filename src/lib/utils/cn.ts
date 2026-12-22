// Joins class names and lets later Tailwind classes win over earlier ones in the same group,
// so `cn("px-4 text-sm", className)` with className="px-8" gives "text-sm px-8". No dependencies.

export type ClassValue = string | number | bigint | boolean | null | undefined | ClassValue[] | { [key: string]: unknown };

function flatten(v: ClassValue, out: string[]) {
  if (!v) return;
  if (typeof v === "string" || typeof v === "number" || typeof v === "bigint") out.push(String(v));
  else if (Array.isArray(v)) for (const x of v) flatten(x, out);
  else if (typeof v === "object") for (const k in v) if ((v as Record<string, unknown>)[k]) out.push(k);
}

const SIZES = /^(xs|sm|base|lg|[2-9]?xl|\d+xl)$/;
const ALIGN = /^(left|center|right|justify|start|end)$/;
const WEIGHTS = /^(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/;
const SHADOW_SIZES = /^(2xs|xs|sm|md|lg|xl|2xl|none|inner)?$/;
const BORDER_WIDTH = /^(\d+|\[\d[^\]]*\])?$/;
const DISPLAY = new Set(["block", "inline-block", "inline", "flex", "inline-flex", "grid", "inline-grid", "table", "contents", "hidden", "flow-root", "list-item"]);
const POSITION = new Set(["static", "fixed", "absolute", "relative", "sticky"]);

const PREFIXES = ["grid-cols", "grid-rows", "col-span", "col-start", "col-end", "row-span", "row-start", "row-end", "min-w", "min-h", "max-w", "max-h", "gap-x", "gap-y", "space-x", "space-y", "translate-x", "translate-y", "scale-x", "scale-y", "skew-x", "skew-y", "inset-x", "inset-y", "border-x", "border-y", "border-t", "border-b", "border-l", "border-r", "border-s", "border-e", "rounded-tl", "rounded-tr", "rounded-bl", "rounded-br", "rounded-t", "rounded-b", "rounded-l", "rounded-r", "rounded-s", "rounded-e", "scroll-m", "scroll-p", "line-clamp", "justify-items", "justify-self", "place-items", "place-content", "place-self", "overflow-x", "overflow-y", "divide-x", "divide-y", "ring-offset", "outline-offset", "underline-offset", "drop-shadow", "backdrop-blur", "flex-row", "flex-col", "flex-wrap", "flex-nowrap"]
  .sort((x, y) => y.length - x.length);

/** Group a utility belongs to; two classes in the same group (and variant) conflict. */
function group(raw: string): string {
  if (DISPLAY.has(raw)) return "display";
  if (POSITION.has(raw)) return "position";
  const u = raw.replace(/^-/, "");
  const p = PREFIXES.find((x) => u === x || u.startsWith(x + "-"));
  const base = p ?? u.split("-")[0];
  const rest = u.slice(base.length + 1);
  const arbitraryLength = /^\[(length:|\d|calc)/.test(rest);
  switch (base) {
    case "text": return SIZES.test(rest) || arbitraryLength ? "text-size" : ALIGN.test(rest) ? "text-align" : /^(ellipsis|clip|wrap|nowrap|balance|pretty)$/.test(rest) ? "text-wrap" : "text-color";
    case "font": return WEIGHTS.test(rest) || /^\[\d/.test(rest) ? "font-weight" : "font-family";
    case "shadow": return SHADOW_SIZES.test(rest) || arbitraryLength ? "shadow" : "shadow-color";
    case "border": case "border-x": case "border-y": case "border-t": case "border-b": case "border-l": case "border-r": case "border-s": case "border-e":
      return BORDER_WIDTH.test(rest) || arbitraryLength ? `${base}-w` : /^(solid|dashed|dotted|double|none|hidden)$/.test(rest) ? "border-style" : `${base}-color`;
    case "ring": return BORDER_WIDTH.test(rest) ? "ring-w" : /^inset$/.test(rest) ? "ring-inset" : "ring-color";
    case "outline": return BORDER_WIDTH.test(rest) ? "outline-w" : /^(solid|dashed|dotted|double|none|hidden)$/.test(rest) ? "outline-style" : "outline-color";
    case "bg": if (/^\[(url|image:|linear|radial|conic)/.test(rest)) return "bg-image";
      return /^(fixed|local|scroll|clip|origin|no-repeat|repeat|cover|contain|auto|center|top|bottom|left|right|none|linear|radial|conic|gradient)/.test(rest) ? `bg-${rest.split("-")[0]}` : "bg-color";
    case "flex-row": case "flex-col": return "flex-direction";
    case "flex-wrap": case "flex-nowrap": return "flex-wrap";
    case "overflow": case "overflow-x": case "overflow-y": return base;
    case "w": case "h": case "size": case "p": case "px": case "py": case "m": case "mx": case "my": return base;
    default: return base;
  }
}

/** Groups a class removes when it comes later: p-4 replaces earlier px-2, but px-2 after p-4 keeps both. */
const COVERS: Record<string, string[]> = {
  p: ["px", "py", "pt", "pr", "pb", "pl", "ps", "pe"], px: ["pr", "pl", "ps", "pe"], py: ["pt", "pb"],
  m: ["mx", "my", "mt", "mr", "mb", "ml", "ms", "me"], mx: ["mr", "ml", "ms", "me"], my: ["mt", "mb"],
  inset: ["inset-x", "inset-y", "top", "right", "bottom", "left", "start", "end"], "inset-x": ["left", "right", "start", "end"], "inset-y": ["top", "bottom"],
  size: ["w", "h"], gap: ["gap-x", "gap-y"], rounded: ["rounded-t", "rounded-b", "rounded-l", "rounded-r", "rounded-s", "rounded-e", "rounded-tl", "rounded-tr", "rounded-bl", "rounded-br"],
  "border-w": ["border-x-w", "border-y-w", "border-t-w", "border-b-w", "border-l-w", "border-r-w", "border-s-w", "border-e-w"],
  "border-color": ["border-x-color", "border-y-color", "border-t-color", "border-b-color", "border-l-color", "border-r-color", "border-s-color", "border-e-color"],
};

/** Splits "md:hover:!px-4" into its variant prefix and utility, ignoring colons inside [brackets]. */
function parse(cls: string): { key: string; utility: string } {
  let depth = 0, cut = -1;
  for (let i = 0; i < cls.length; i++) {
    const ch = cls[i];
    if (ch === "[" || ch === "(") depth++;
    else if (ch === "]" || ch === ")") depth--;
    else if (ch === ":" && depth === 0) cut = i;
  }
  const variants = cut < 0 ? "" : cls.slice(0, cut + 1).split(":").filter(Boolean).sort().join(":");
  let utility = cls.slice(cut + 1);
  const important = utility.startsWith("!") || utility.endsWith("!");
  utility = utility.replace(/^!|!$/g, "");
  return { key: `${variants}${important ? "!" : ""}|`, utility };
}

export function mergeClasses(classes: string[]): string {
  const out: (string | null)[] = [];
  const seen = new Map<string, number>(); // variant|group → index in out
  for (const cls of classes) {
    if (cls.startsWith("[") && cls.includes(":") && !cls.includes("]:")) { out.push(cls); continue; } // arbitrary property: keep
    const { key, utility } = parse(cls);
    const g = group(utility);
    for (const covered of [g, ...(COVERS[g] ?? [])]) {
      const at = seen.get(key + covered);
      if (at !== undefined) { out[at] = null; seen.delete(key + covered); }
    }
    seen.set(key + g, out.length);
    out.push(cls);
  }
  return out.filter(Boolean).join(" ");
}

export function cn(...inputs: ClassValue[]): string {
  const parts: string[] = [];
  flatten(inputs, parts);
  return mergeClasses(parts.join(" ").split(/\s+/).filter(Boolean));
}
