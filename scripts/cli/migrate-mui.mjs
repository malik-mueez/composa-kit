// npx composa-kit migrate mui [paths...] [--write]: move @mui/material imports to Composa.
// Text-based like the antd migration, but JSX opening tags are read with a small scanner that understands
// strings and {…} (so `onClick={() => a > b}` does not end a tag early). Only components whose props map
// cleanly move; the rest stay on MUI and are listed.

/** MUI name → Composa export. JSX keeps the MUI name through `import { Modal as Dialog }`. */
export const MUI_MAP = {
  Button: "Button", TextField: "Input", Dialog: "Modal", Alert: "Alert", Chip: "Tag", Stack: "Flex", Tooltip: "Tooltip",
  Drawer: "Drawer", Avatar: "Avatar", Divider: "Divider", Skeleton: "Skeleton", CircularProgress: "Spin", LinearProgress: "Progress",
};
const NOTES = {
  Dialog: "Dialog → Modal: move <DialogTitle> into title=\"…\" and <DialogActions> into footer={…}; DialogContent can go (Modal pads its body).",
  TextField: "TextField → Input: multiline fields should become <Textarea>; select fields <Select options={…}>; InputProps / slotProps adornments need a look.",
  Alert: "Alert: <AlertTitle> becomes title=\"…\"; filled / outlined variants have no match (one look).",
  Avatar: "Avatar needs name=\"…\" (used for initials and the alt text); sizes are sm | md | lg | xl.",
};
const SIZE = { small: "sm", medium: "md", large: "lg" };
const COLOR = { error: "danger", primary: "primary", secondary: "purple", success: "success", warning: "warning", info: "info", default: "default" };
const ALIGN = { "flex-start": "start", start: "start", center: "center", "flex-end": "end", end: "end", stretch: "stretch", baseline: "baseline" };
const JUSTIFY = { "flex-start": "start", start: "start", center: "center", "flex-end": "end", end: "end", "space-between": "between", "space-around": "around", "space-evenly": "evenly" };

/* ── a tiny JSX opening-tag reader ── */

/** Index just past the `}` that closes the `{` at i (skips strings and template literals). */
function closeBrace(s, i) {
  let depth = 0;
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (c === '"' || c === "'" || c === "`") { const q = c; k++; while (k < s.length && s[k] !== q) { if (s[k] === "\\") k++; k++; } continue; }
    if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return k + 1;
  }
  return -1;
}
/** Every opening tag <name …> / <name … />: { start, end, attrs, self }. */
export function findTags(s, name) {
  const out = [], re = new RegExp(`<${name}(?=[\\s/>])`, "g");
  let m;
  while ((m = re.exec(s))) {
    let k = m.index + name.length + 1, ok = false;
    while (k < s.length) {
      const c = s[k];
      if (c === "{") { k = closeBrace(s, k); if (k < 0) break; continue; }
      if (c === '"' || c === "'") { k = s.indexOf(c, k + 1) + 1; if (k <= 0) break; continue; }
      if (c === ">") { ok = true; break; }
      k++;
    }
    if (!ok) continue;
    const self = s[k - 1] === "/";
    out.push({ start: m.index, end: k + 1, attrs: s.slice(m.index + name.length + 1, self ? k - 1 : k), self });
  }
  return out;
}
/** Attributes as [{ name, value }] (value is the raw `"x"` / `{x}` text, or null for a bare flag); spreads keep { raw }. */
export function parseAttrs(s) {
  const out = [];
  let k = 0;
  while (k < s.length) {
    if (/\s/.test(s[k])) { k++; continue; }
    if (s[k] === "{") { const e = closeBrace(s, k); out.push({ raw: s.slice(k, e) }); k = e; continue; }
    const m = /^[\w:.-]+/.exec(s.slice(k));
    if (!m) { k++; continue; }
    const name = m[0];
    k += name.length;
    let value = null;
    if (s[k] === "=") {
      k++;
      if (s[k] === "{") { const e = closeBrace(s, k); value = s.slice(k, e); k = e; }
      else { const q = s[k], e = s.indexOf(q, k + 1); value = s.slice(k, e + 1); k = e + 1; }
    }
    out.push({ name, value });
  }
  return out;
}
const printAttrs = (list) => list.map((a) => (a.raw ?? (a.value == null ? a.name : `${a.name}=${a.value}`))).map((t) => ` ${t}`).join("");
/** The text of a string attribute ("x", 'x' or {"x"}), else undefined. */
const lit = (v) => { const m = v && /^(?:"([^"]*)"|'([^']*)'|\{\s*["']([^"']*)["']\s*\})$/.exec(v); return m ? (m[1] ?? m[2] ?? m[3]) : undefined; };
/** The expression inside {…}, or the quoted string as-is. */
const inner = (v) => (v?.startsWith("{") ? v.slice(1, -1).trim() : v);

/* ── per-component prop changes; each returns the new attribute list ── */

const RULES = {
  Button(a, note) {
    const variant = lit(get(a, "variant")) ?? "text", color = lit(get(a, "color"));
    let v = { contained: "primary", outlined: "outline", text: "ghost" }[variant] ?? "primary";
    if (color === "error") v = "danger"; else if (color === "secondary" && variant === "contained") v = "secondary";
    a = drop(a, "variant", "color", "disableElevation", "disableRipple");
    a = set(a, "variant", `"${v}"`);
    a = mapLit(a, "size", SIZE);
    if (has(a, "startIcon") || has(a, "endIcon")) note("Button startIcon / endIcon: put the icon inside the button text.");
    if (has(a, "href")) note("Button with href: use <a> or your router's Link styled with buttonClass, or wrap the Button.");
    return a;
  },
  TextField(a, note) {
    const help = get(a, "helperText"), err = get(a, "error");
    a = drop(a, "variant", "fullWidth", "helperText", "error", "margin");
    if (err !== undefined && help) a.push({ name: "error", value: err === null ? help : `{${inner(err)} ? ${lit(help) !== undefined ? JSON.stringify(lit(help)) : inner(help)} : undefined}` });
    else if (help) a.push({ name: "hint", value: help });
    else if (err !== undefined) note("TextField error without helperText: Composa's error takes the message text, e.g. error=\"Required\".");
    a = mapLit(a, "size", SIZE);
    if (has(a, "multiline") || has(a, "select") || has(a, "InputProps") || has(a, "slotProps")) note(NOTES.TextField);
    return a;
  },
  Dialog(a, note) {
    const max = lit(get(a, "maxWidth")), full = has(a, "fullScreen");
    a = drop(a, "maxWidth", "fullWidth", "fullScreen", "scroll", "TransitionComponent");
    if (full) a = set(a, "size", '"full"'); else if (max) a = set(a, "size", `"${{ xs: "sm", sm: "sm", md: "md", lg: "lg", xl: "xl" }[max] ?? "md"}"`);
    note(NOTES.Dialog);
    return a;
  },
  Alert(a, note) {
    a = mapLit(a, "severity", { error: "danger", warning: "warning", info: "info", success: "success" }, "variant");
    a = drop(a, "icon", "action").map((x) => (x.name === "onClose" ? { ...x, name: "onDismiss" } : x));
    a = a.filter((x) => !(x.name === "variant" && ["\"filled\"", "\"outlined\"", "\"standard\""].includes(x.value)));
    if (/AlertTitle/.test(note.file)) note(NOTES.Alert);
    return a;
  },
  Chip(a, note, tag) {
    const label = get(a, "label");
    a = drop(a, "label", "clickable");
    a = mapLit(a, "color", COLOR);
    a = mapLit(a, "variant", { outlined: "outline", filled: "soft" });
    a = mapLit(a, "size", SIZE);
    a = a.flatMap((x) => (x.name === "onDelete" ? [{ name: "closable", value: null }, { ...x, name: "onClose" }] : [x]));
    if (has(a, "avatar")) note("Chip avatar has no match: use icon={…} or put the picture in the text.");
    if (label !== undefined) tag.children = lit(label) ?? `{${inner(label)}}`;
    return a;
  },
  Stack(a, note) {
    const dir = lit(get(a, "direction")), sp = get(a, "spacing");
    a = drop(a, "direction", "spacing", "useFlexGap");
    // MUI's Stack is a column unless direction says row.
    if (dir !== "row" && dir !== "row-reverse") a.unshift({ name: "vertical", value: null });
    if (dir && dir !== "row" && dir !== "column") note(`Stack direction="${dir}": set the order yourself (Flex has vertical only).`);
    if (sp !== undefined) { const n = Number(lit(sp) ?? inner(sp)); if (Number.isFinite(n)) a.push({ name: "gap", value: `{${n * 8}}` }); else note("Stack spacing given as an expression or object: set gap={px} by hand."); }
    a = mapLit(a, "alignItems", ALIGN, "align");
    a = mapLit(a, "justifyContent", JUSTIFY, "justify");
    a = a.map((x) => (x.name === "flexWrap" && lit(x.value) === "wrap" ? { name: "wrap", value: null } : x));
    if (has(a, "divider")) note("Stack divider has no match: put <Divider /> between the children.");
    return a;
  },
  Tooltip(a) {
    a = a.map((x) => (x.name === "title" ? { ...x, name: "content" } : x));
    const p = lit(get(a, "placement"));
    a = drop(a, "placement", "arrow", "enterDelay", "leaveDelay");
    if (p) a.push({ name: "side", value: `"${p.split("-")[0]}"` });
    return a;
  },
  Drawer(a, note) {
    const at = lit(get(a, "anchor"));
    a = drop(a, "anchor", "variant", "ModalProps");
    if (at === "top") note("Drawer anchor=\"top\" has no match: Composa drawers open from left, right or bottom.");
    else if (at) a.push({ name: "side", value: `"${at}"` });
    return a;
  },
  Avatar(a, note) {
    a = a.map((x) => (x.name === "alt" ? { ...x, name: "name" } : x));
    a = drop(a, "variant");
    if (!has(a, "name")) note(NOTES.Avatar);
    return a;
  },
  Divider(a) {
    const vertical = lit(get(a, "orientation")) === "vertical";
    a = drop(a, "orientation", "flexItem", "variant");
    if (vertical) a.unshift({ name: "vertical", value: null });
    return a;
  },
  Skeleton(a) {
    const v = lit(get(a, "variant"));
    a = drop(a, "variant", "animation");
    if (v === "circular") a.push({ name: "radius", value: "{999}" }); else if (v === "rectangular") a.push({ name: "radius", value: "{0}" });
    return a;
  },
  CircularProgress(a, note) {
    const n = Number(lit(get(a, "size")) ?? inner(get(a, "size")));
    a = drop(a, "size", "color", "thickness", "disableShrink");
    if (Number.isFinite(n)) a.push({ name: "size", value: `"${n <= 24 ? "sm" : n >= 48 ? "lg" : "md"}"` });
    if (lit(get(a, "variant")) === "determinate") { a = drop(a, "variant", "value"); note("CircularProgress with a value: use <ProgressRing value={…} /> for a filled ring."); }
    return a;
  },
  LinearProgress(a, note) {
    a = drop(a, "variant", "color", "valueBuffer");
    if (!has(a, "value")) note("LinearProgress without value (endless bar): Composa's Progress needs a value; use <Spin /> while waiting.");
    return a;
  },
};
const get = (a, n) => { const x = a.find((y) => y.name === n); return x ? x.value : undefined; };
const has = (a, n) => a.some((y) => y.name === n);
const drop = (a, ...names) => a.filter((y) => !names.includes(y.name));
const set = (a, n, value) => [...drop(a, n), { name: n, value }];
/** Maps a string attribute's value through `table` (and optionally renames it); unknown values are left alone. */
const mapLit = (a, n, table, rename = n) => a.map((x) => { if (x.name !== n) return x; const v = lit(x.value); return v !== undefined && table[v] ? { name: rename, value: `"${table[v]}"` } : x; });

const NAMED_RE = /import\s*(type\s+)?\{([^}]*)\}\s*from\s*["']@mui\/material["'];?/g;
const DEFAULT_RE = /import\s+(\w+)\s+from\s*["']@mui\/material\/(\w+)["'];?/g;

/** Rewrites one file's text. Returns the new text and what happened. */
export function migrateMui(src, pkg = "composa-kit") {
  const notes = new Set(), kept = [], moved = [], locals = {};
  const take = (name, local) => { if (!MUI_MAP[name]) return false; moved.push(name); locals[name] = local ?? name; return true; };
  const spec = (name, local) => { const to = MUI_MAP[name], as = local ?? name; return to === as ? to : `${to} as ${as}`; };
  let out = src.replace(NAMED_RE, (_all, typeOnly, list) => {
    const to = [], stay = [];
    for (const s of list.split(",").map((x) => x.trim()).filter(Boolean)) {
      const m = /^(type\s+)?(\w+)(?:\s+as\s+(\w+))?$/.exec(s);
      if (!m || m[1] || typeOnly || !take(m[2], m[3])) { stay.push(s); continue; }
      to.push(spec(m[2], m[3]));
    }
    kept.push(...stay.map((x) => x.replace(/^type\s+/, "").split(/\s+as\s+/)[0]));
    const lines = [];
    if (to.length) lines.push(`import { ${to.join(", ")} } from "${pkg}";`);
    if (stay.length) lines.push(`import ${typeOnly ?? ""}{ ${stay.join(", ")} } from "@mui/material";`);
    return lines.join("\n");
  });
  out = out.replace(DEFAULT_RE, (all, local, name) => (take(name, local) ? `import { ${spec(name, local)} } from "${pkg}";` : (kept.push(name), all)));
  if (!moved.length) return { text: src, changed: false, moved, kept, notes: [], props: 0 };

  let props = 0;
  for (const name of moved) {
    const tag = locals[name];
    const note = Object.assign((n) => notes.add(n), { file: out });
    // Right to left, so earlier offsets stay valid.
    for (const t of findTags(out, tag).reverse()) {
      const before = parseAttrs(t.attrs), info = {};
      if (before.some((x) => x.name === "sx")) notes.add("sx is not supported on Composa components: use className with Tailwind classes.");
      const after = RULES[name](before.map((x) => ({ ...x })), note, info);
      const same = printAttrs(after) === printAttrs(before) && !info.children;
      if (same) continue;
      props++;
      const open = `<${tag}${printAttrs(after)}`;
      const rep = info.children !== undefined && t.self ? `${open}>${info.children}</${tag}>` : `${open}${t.self ? " />" : ">"}`;
      out = out.slice(0, t.start) + rep + out.slice(t.end);
    }
  }
  return { text: out, changed: out !== src, moved: [...new Set(moved)], kept, notes: [...notes], props };
}
