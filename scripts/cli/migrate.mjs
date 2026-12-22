// npx composa-kit migrate antd [paths...] [--write]: move antd imports to Composa.
// Text-based (no parser dependency): rewrites `import { … } from "antd"`, the props that differ on
// Button and Modal, and reports what needs a manual look. Dry run unless --write.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { migrateMui } from "./migrate-mui.mjs";

/** antd names Composa exports under the same name (checked against src/lib/index.ts by tests). */
export const SAME = [
  "Affix", "Alert", "Anchor", "AutoComplete", "Avatar", "Badge", "Button", "Calendar", "Card", "Carousel", "Cascader", "Checkbox", "Col",
  "Collapse", "ColorPicker", "ConfigProvider", "DatePicker", "Descriptions", "Divider", "Drawer", "Dropdown", "Empty", "Flex", "FloatButton",
  "Form", "Image", "Input", "InputNumber", "Layout", "List", "Mentions", "Menu", "Modal", "Pagination", "Popconfirm", "Popover", "Progress",
  "QRCode", "Result", "Row", "Segmented", "Select", "Skeleton", "Slider", "Space", "Spin", "Splitter", "Statistic", "Steps", "Switch", "Tabs",
  "Tag", "TimePicker", "Timeline", "Tooltip", "Transfer", "Tree", "TreeSelect", "Typography", "Upload", "Watermark", "message", "notification",
];
/** antd names with a Composa equivalent under another name: imported with `as`, so JSX keeps working. */
export const RENAMED = { Breadcrumb: "Breadcrumbs", Rate: "Rating", Table: "DataTable" };
/** Where the API differs enough that a person should look. */
const REVIEW = {
  Table: "Table → DataTable: columns use { key, header, render(row) } instead of { dataIndex, title, render(value, row) }; rowKey is required.",
  Form: "Form.Item children: wrap the control in a function, {(f) => <Input id={f.id} value={f.value} onChange={(e) => f.onChange(e.target.value)} />}, or use useForm + schema.",
  Breadcrumb: "Breadcrumb → Breadcrumbs: pass items={[{ label, href }]}.",
  Rate: "Rate → Rating: value / onChange are the same; check count and allowHalf.",
  Upload: "Upload is FileDropzone: onFiles(files) instead of antd's request lifecycle (action, customRequest).",
};

const IMPORT_RE = /import\s*(type\s+)?\{([^}]*)\}\s*from\s*["']antd["'];?/g;
const SIZES = { large: "lg", middle: "md", small: "sm" };
const BUTTON_TYPES = { primary: "primary", default: "outline", dashed: "outline", text: "ghost", link: "ghost" };

/** Rewrites one file's text. Returns the new text and what happened. */
export function migrateAntd(src, pkg = "composa-kit") {
  const notes = [], kept = [], moved = [];
  let out = src.replace(IMPORT_RE, (_all, typeOnly, list) => {
    const specs = list.split(",").map((s) => s.trim()).filter(Boolean);
    const to = [], stay = [];
    for (const spec of specs) {
      const m = /^(type\s+)?(\w+)(?:\s+as\s+(\w+))?$/.exec(spec);
      if (!m) { stay.push(spec); continue; }
      const [, t = "", name, local] = m;
      if (t || typeOnly || name.endsWith("Props")) { stay.push(spec); continue; } // antd types have no 1:1 match
      if (SAME.includes(name)) to.push(local ? `${name} as ${local}` : name);
      else if (RENAMED[name]) to.push(`${RENAMED[name]} as ${local ?? name}`);
      else stay.push(spec);
      if (REVIEW[name]) notes.push(REVIEW[name]);
    }
    moved.push(...to); kept.push(...stay.map((s) => s.replace(/^type\s+/, "")));
    const lines = [];
    if (to.length) lines.push(`import { ${to.join(", ")} } from "${pkg}";`);
    if (stay.length) lines.push(`import ${typeOnly ?? ""}{ ${stay.join(", ")} } from "antd";`);
    return lines.join("\n");
  });
  if (!moved.length) return { text: src, changed: false, moved, kept, notes, props: 0 };

  // Props that differ, only on tags whose name came from antd
  let props = 0;
  const local = (name) => { const hit = moved.find((m) => m === name || m.startsWith(`${name} as `) || m.endsWith(` as ${name}`)); return hit ? (hit.split(" as ")[1] ?? hit) : null; };
  const button = local("Button");
  if (button) out = out.replace(new RegExp(`<${button}\\b([^<>]*?)(/?)>`, "g"), (all, attrs, self) => {
    let a = attrs;
    const antdType = /\s*\btype=["'](primary|default|dashed|text|link)["']/, danger = /\bdanger(=\{true\})?(?=[\s/]|$)/;
    if (danger.test(a)) { props++; a = a.replace(danger, 'variant="danger"').replace(antdType, ""); } // red wins over the type
    else a = a.replace(antdType, (m, t) => { props++; return ` variant="${BUTTON_TYPES[t]}"`; });
    a = a.replace(/\bhtmlType=["'](submit|reset|button)["']/, (_m, t) => { props++; return `type="${t}"`; });
    a = a.replace(/\bsize=["'](large|middle|small)["']/, (_m, s) => { props++; return `size="${SIZES[s]}"`; });
    a = a.replace(/\bblock(=\{true\})?(?=[\s/]|$)/, () => { props++; return "fullWidth"; });
    return `<${button}${a}${self}>`;
  });
  for (const name of ["Modal", "Drawer"]) {
    const tag = local(name);
    if (tag) out = out.replace(new RegExp(`<${tag}\\b([^<>]*?)(/?)>`, "g"), (all, attrs, self) => {
      const a = attrs.replace(/\bonCancel=/, () => { props++; return "onClose="; }).replace(/\bvisible=/, () => { props++; return "open="; });
      return `<${tag}${a}${self}>`;
    });
  }
  if (/\b(Input|Select|InputNumber|DatePicker)\b[^<>]*size=["'](large|small|middle)["']/.test(out)) notes.push('size="large" / "small" on inputs: Composa uses "lg" / "sm" (Button is converted for you).');
  return { text: out, changed: out !== src, moved, kept, notes: [...new Set(notes)], props };
}

const EXTS = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"]);
function* walk(p) {
  const st = statSync(p);
  if (st.isFile()) { if (EXTS.has(extname(p))) yield p; return; }
  for (const e of readdirSync(p)) if (!e.startsWith(".") && e !== "node_modules" && e !== "dist" && e !== "build") yield* walk(join(p, e));
}

const FROM = {
  antd: { label: "antd", test: /from\s*["']antd["']/, run: (src) => migrateAntd(src) },
  mui: { label: "MUI", test: /from\s*["']@mui\/material(\/\w+)?["']/, run: (src) => migrateMui(src) },
};

export function migrate(ctx, what, paths, { write = false } = {}) {
  const from = FROM[what];
  if (!from) throw new Error("Usage: composa-kit migrate antd|mui [paths...] [--write]");
  const roots = (paths.length ? paths : ["src"]).map((p) => join(ctx.cwd, p));
  const files = [], allNotes = new Set(), allKept = new Set();
  for (const root of roots) for (const f of walk(root)) {
    const src = readFileSync(f, "utf8");
    if (!from.test.test(src)) continue;
    const r = from.run(src);
    if (!r.changed) continue;
    files.push({ file: relative(ctx.cwd, f).replace(/\\/g, "/"), ...r });
    r.notes.forEach((n) => allNotes.add(n)); r.kept.forEach((k) => allKept.add(k));
    if (write) writeFileSync(f, r.text);
  }
  for (const f of files) ctx.log(`${write ? "✓" : "•"} ${f.file}: ${f.moved.length} import(s) to Composa${f.props ? `, ${f.props} prop(s) renamed` : ""}${f.kept.length ? `, kept from ${from.label}: ${f.kept.join(", ")}` : ""}`);
  if (!files.length) ctx.log(`No ${from.label} imports Composa can take over were found.`);
  if (allNotes.size) ctx.log(`\nCheck by hand:\n${[...allNotes].map((n) => `  - ${n}`).join("\n")}`);
  if (allKept.size) ctx.log(`\nStill from ${from.label} (no Composa match yet): ${[...allKept].join(", ")}. Keep ${what === "mui" ? "@mui/material" : "antd"} installed for these, or tell us at https://composa.site/request`);
  if (files.length) ctx.log(write ? `\n${files.length} file(s) updated. Add the theme: @import "composa-kit/theme.css"; in your CSS.` : `\nDry run: nothing written. Run again with --write to apply.`);
  return files;
}
