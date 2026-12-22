// `composa-kit mcp`: a Model Context Protocol server over stdio (JSON-RPC 2.0, one message per line).
// Lets Claude, Cursor, VS Code and other assistants search Composa, read docs and source, and get install commands.
// No dependencies: it reads the public registry and llms-full.txt from the site.
import { createInterface } from "node:readline";

const PROTOCOL = "2025-06-18";

// Page Composer sections and presets (kept in step with src/composer/sections.ts by tests/mcp.test.mjs)
export const PAGE_SECTIONS = ["navbar", "hero", "features", "pricing", "testimonials", "faq", "cta", "footer", "logos", "stats", "steps", "team", "contact", "newsletter", "pro-hero", "pro-logos", "pro-statement", "pro-cta"];
export const PAGE_PRESETS = {
  saas: ["navbar", "hero", "logos", "features", "steps", "pricing", "testimonials", "faq", "cta", "footer"],
  launch: ["navbar", "hero", "features", "stats", "newsletter", "footer"],
  agency: ["navbar", "hero", "logos", "features", "team", "testimonials", "contact", "footer"],
  event: ["navbar", "hero", "steps", "stats", "pricing", "faq", "newsletter", "footer"],
};


const VIBES_INFO = {
  calm: { label: "Calm", keywords: "soft gentle minimal zen clean saas subtle", desc: "Soft corners, gentle shadows, unhurried motion (260ms)." },
  playful: { label: "Playful", keywords: "round bouncy fun friendly consumer startup", desc: "Round corners, bouncy overshoot motion (320ms), bold display type." },
  brutal: { label: "Brutal", keywords: "sharp square neo-brutalist bold border offset mono", desc: "0px corners, 2px borders, hard offset shadows, snappy 80ms linear motion." },
  luxury: { label: "Luxury", keywords: "serif editorial fashion high-end elegant slow", desc: "Playfair Display headings, fine 2px corners, airy spacing, 600ms reveals." },
  corporate: { label: "Corporate", keywords: "dense compact enterprise data b2b crisp", desc: "Compact 4px corners, subtle shadows, fast 140ms transitions for dense UI." },
  neon: { label: "Neon", keywords: "glow cyber dark gaming electric futuristic", desc: "Primary-tinted glow shadows and snappy 200ms transitions." },
};

export const TOOLS = [
  { name: "list_components", description: "List Composa components you can copy into a project (free shadcn registry items), optionally filtered by a search word.", inputSchema: { type: "object", properties: { query: { type: "string", description: "Word to match in name or description, e.g. table, date, chat" } } } },
  { name: "get_component_docs", description: "Props, accessibility notes, import line and a usage example for a component, by name (e.g. Button, DataTable, Hijri date picker).", inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] } },
  { name: "get_component_source", description: "Full source files of a registry item (e.g. button, data-table, locale) with the paths they install to.", inputSchema: { type: "object", properties: { item: { type: "string" } }, required: ["item"] } },
  { name: "get_install_steps", description: "Install commands for a framework and method.", inputSchema: { type: "object", properties: { items: { type: "array", items: { type: "string" }, description: "Registry items, e.g. [\"button\",\"card\"]" }, method: { type: "string", enum: ["package", "shadcn", "cli"] }, framework: { type: "string", enum: ["next", "vite", "react-router", "astro", "tanstack", "laravel"] } } } },
  { name: "make_form", description: "Write a Composa form from a list of fields: labels, inputs, validation (Zod schema or built-in rules), error messages and accessible wiring. Returns one React component.", inputSchema: { type: "object", properties: { fields: { type: "array", description: "Fields in order", items: { type: "object", properties: { name: { type: "string" }, label: { type: "string" }, type: { type: "string", enum: FIELD_TYPES }, required: { type: "boolean" }, min: { type: "number", description: "Min length, or min value for numbers" }, max: { type: "number" }, options: { type: "array", items: { type: "string" }, description: "For select" }, placeholder: { type: "string" } }, required: ["name"] } }, validation: { type: "string", enum: ["zod", "rules"], description: "zod needs the zod package; rules needs nothing (default)" }, name: { type: "string", description: "Component name, e.g. SignupForm" }, submitLabel: { type: "string" } }, required: ["fields"] } },
  { name: "make_page", description: "Make a landing page in the Composa Page Composer: pick sections (or a preset), brand, headline and colour. Returns a link that opens the page ready to edit and export as one React file for Vite or Next.js.", inputSchema: { type: "object", properties: { preset: { type: "string", enum: Object.keys(PAGE_PRESETS) }, sections: { type: "array", items: { type: "string", enum: PAGE_SECTIONS }, description: "Overrides preset. Order is kept." }, brand: { type: "string" }, headline: { type: "string" }, subtitle: { type: "string" }, cta: { type: "string", description: "Main button text" }, primary: { type: "string", description: "Brand colour as #rrggbb" }, dark: { type: "boolean" }, rtl: { type: "boolean" } } } },
  { name: "make_chart", description: "Write Composa chart code for your data: give rows (array of objects) and a chart type; returns the JSX with import, the detected x and series, and an image URL of the chart for a README.", inputSchema: { type: "object", properties: { rows: { type: "array", items: { type: "object" }, description: "Data rows, e.g. [{\"month\":\"Jan\",\"sales\":120}]" }, type: { type: "string", enum: ["line", "area", "bar", "stacked-bar", "horizontal-bar", "combo", "donut"] }, title: { type: "string" } }, required: ["rows"] } },
  { name: "make_table", description: "Write a Composa DataTable for your rows: detects money, percent, number, date, yes/no, email and status columns (status words become coloured tags), right-aligns numbers, formats currency and dates, picks a row key, adds search and paging. Returns one typed React component.", inputSchema: { type: "object", properties: { rows: { type: "array", items: { type: "object" }, description: "Data rows, e.g. [{\"id\":1,\"customer\":\"Ayesha\",\"amount\":1200,\"status\":\"Paid\"}]" }, title: { type: "string" }, name: { type: "string", description: "Component name, e.g. OrdersTable" }, currency: { type: "string", description: "ISO code for money columns, e.g. USD, PKR, EUR (default USD)" }, selectable: { type: "boolean", description: "Row checkboxes" } }, required: ["rows"] } },
  { name: "make_dashboard", description: "Write a Composa dashboard page from your rows: KPI cards (totals or averages, change vs the previous period, sparkline), a line chart over time or a bar chart by category, a donut of a status column, and a searchable table. Returns one typed React component.", inputSchema: { type: "object", properties: { rows: { type: "array", items: { type: "object" }, description: "Data rows with at least one number column, e.g. [{\"month\":\"2026-01\",\"revenue\":12000,\"orders\":310}]" }, title: { type: "string" }, name: { type: "string", description: "Component name, e.g. SalesDashboard" }, currency: { type: "string", description: "ISO code for money columns (default USD)" } }, required: ["rows"] } },
  { name: "pick_vibe", description: "Pick a Composa vibe preset (calm, playful, brutal, luxury, corporate, neon) from a mood or style word and get the HTML attribute, runtime hook and CSS import.", inputSchema: { type: "object", properties: { mood: { type: "string", description: "Vibe name or mood description, e.g. 'playful', 'enterprise dashboard', 'neon cyberpunk'" } } } },
  { name: "generate_theme", description: "Generate Tailwind v4 CSS variables (--ui-primary, --ui-radius, dark mode and optional data-vibe) for a brand colour.", inputSchema: { type: "object", properties: { primary: { type: "string", description: "Brand colour as #rrggbb" }, radius: { type: "number", description: "Border radius in rem (default 0.375)" }, vibe: { type: "string", enum: Object.keys(VIBES_INFO) }, dark: { type: "boolean" } } } },
];

import { FIELD_TYPES, formCode, ident, key, str, human } from "./form-code.mjs";
import { dashboardCode, tableCode } from "./data-code.mjs";
export { formCode };

const b64url = (buf) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** Same encoding as the Page Composer's share links: deflate-raw JSON, base64url. */
export async function composerLink(base, { preset = "saas", sections, brand, headline, subtitle, cta, primary, dark = false, rtl = false } = {}) {
  const picked = (Array.isArray(sections) && sections.length ? sections : PAGE_PRESETS[preset] ?? PAGE_PRESETS.saas).filter((x) => PAGE_SECTIONS.includes(x)).slice(0, 40);
  if (!picked.length) throw new Error(`No known sections. Use: ${PAGE_SECTIONS.join(", ")}.`);
  const t = (v) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 300) : undefined);
  const props = {
    navbar: { brand: t(brand), cta: t(cta) }, footer: { brand: t(brand), note: t(brand) && `© ${new Date().getFullYear()} ${t(brand)}. All rights reserved.` },
    hero: { title: t(headline), subtitle: t(subtitle), cta: t(cta) }, "pro-hero": { title: t(headline), subtitle: t(subtitle), cta: t(cta) },
  };
  const clean = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== undefined));
  const theme = { primary: /^#[0-9a-f]{6}$/i.test(String(primary)) ? String(primary).toLowerCase() : "#155dfc", neutral: "zinc", radius: 8, font: "inter", density: "default" };
  const state = { b: picked.map((type) => ({ type, props: clean(props[type]) })), t: theme, d: Boolean(dark), r: Boolean(rtl) };
  const stream = new Blob([JSON.stringify(state)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return { url: `${base}/compose#s=${b64url(await new Response(stream).arrayBuffer())}`, sections: picked };
}

export function createServer({ site = "https://composa.site", pkg = "composa-kit", fetchImpl = globalThis.fetch } = {}) {
  const base = site.replace(/\/$/, "");
  const cache = new Map();
  const get = async (path, json = true) => {
    if (!cache.has(path)) cache.set(path, (async () => {
      const res = await fetchImpl(`${base}/${path}`);
      if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
      return json ? res.json() : res.text();
    })());
    return cache.get(path);
  };
  const text = (t) => ({ content: [{ type: "text", text: t }] });

  const tools = {
    async list_components({ query = "" } = {}) {
      const reg = await get("r/registry.json");
      const q = String(query).toLowerCase();
      const items = reg.items.filter((i) => !q || `${i.name} ${i.title ?? ""} ${i.description ?? ""}`.toLowerCase().includes(q));
      return text(items.map((i) => `${i.name}: ${i.description ?? ""}`).join("\n") || "No match. Try a shorter word.");
    },
    async get_component_docs({ name }) {
      const full = await get("llms-full.txt", false);
      const sections = full.split(/\n(?=## )/);
      const want = String(name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const hit = sections.find((s) => s.startsWith("## ") && s.slice(3, s.indexOf("\n")).toLowerCase().replace(/[^a-z0-9]/g, "") === want)
        ?? sections.find((s) => s.startsWith("## ") && s.slice(3, s.indexOf("\n")).toLowerCase().replace(/[^a-z0-9]/g, "").includes(want));
      return text(hit ?? `No component called "${name}". Use list_components, or see ${base}/llms.txt.`);
    },
    async get_component_source({ item }) {
      const safe = String(item ?? "").toLowerCase();
      if (!/^[a-z0-9-]+$/.test(safe)) return text("Item names use letters, numbers and dashes, e.g. data-table.");
      const data = await get(`r/${safe}.json`);
      const files = (data.files ?? []).map((f) => `// ${String(f.target).replace(/^@components\//, "components/")}\n${f.content}`).join("\n\n");
      return text(`${data.name} ${data.version ?? ""}: ${data.description ?? ""}\nInstall: npx shadcn@latest add ${base}/r/${safe}.json\n\n${files}`);
    },
    async get_install_steps({ items = ["button"], method = "package", framework = "next" } = {}) {
      const list = (Array.isArray(items) ? items : [items]).map(String).filter((i) => /^[a-z0-9-]+$/.test(i));
      const steps = method === "shadcn"
        ? [`npx shadcn@latest init`, `npx shadcn@latest add ${list.map((i) => `${base}/r/${i}.json`).join(" ")}`]
        : method === "cli"
          ? [`npx ${pkg} init`, `npx ${pkg} add ${list.join(" ")}`]
          : [`npm i ${pkg}`, `In your CSS (Tailwind v4): @import "tailwindcss"; @import "${pkg}/theme.css"; @source "../node_modules/${pkg}/dist";`, `Without Tailwind: import "${pkg}/styles.css" once in your root file.`, `import { Button } from "${pkg}";`];
      const notes = { astro: "Astro: interactive components need a client directive, e.g. <Button client:load>.", next: "Next.js: the package is marked \"use client\", so it can be imported from server pages." };
      return text([...steps, ...(notes[framework] ? [notes[framework]] : []), `Full guide: ${base}/docs/installation?fw=${framework}&method=${method}`].join("\n"));
    },
    async make_form(args = {}) {
      const code = formCode(args, pkg);
      const zod = args.validation === "zod";
      return text(`${code}\nInstall: npm i ${pkg}${zod ? " zod" : ""}\n${zod ? "onFinish gets the values parsed by the schema (numbers coerced, dates as Date)." : "Validation uses Composa's built-in rules; pass validation: \"zod\" for a Zod schema."}\nDocs: ${base}/components/form`);
    },
    async make_page(args = {}) {
      const { url, sections } = await composerLink(base, args);
      const pro = sections.filter((x) => x.startsWith("pro-"));
      return text(`Open this link to see and edit the page:\n${url}\n\nSections: ${sections.join(", ")}.${pro.length ? `\n${pro.join(", ")} are Pro sections (exports need a license).` : ""}\nIn the Composer: click any text to edit it, drag to reorder, then Export → one React file for Vite or Next.js.`);
    },
    async make_chart({ rows = [], type = "line", title = "" } = {}) {
      const data = (Array.isArray(rows) ? rows : []).slice(0, 5000).filter((r) => r && typeof r === "object");
      if (!data.length) return text('Give rows: an array of objects, e.g. [{ "month": "Jan", "sales": 120 }].');
      const keys = Object.keys(data[0]);
      const isNum = (k) => data.every((r) => r[k] === "" || r[k] == null || !Number.isNaN(Number(r[k])));
      const xKey = keys.find((k) => !isNum(k)) ?? keys[0];
      const nums = keys.filter((k) => k !== xKey && isNum(k));
      if (!nums.length) return text("No numeric columns found. Each row needs a label column and at least one number column.");
      const label = (k) => k.replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase());
      const ser = (ks) => "[" + ks.map((k) => `{ key: "${k}", label: "${label(k)}" }`).join(", ") + "]";
      const comp = { line: "LineChart", area: "AreaChart", bar: "BarChart", "stacked-bar": "BarChart", "horizontal-bar": "BarChart", combo: "ComboChart", donut: "DonutChart" }[type] ?? "LineChart";
      const props = [title && `title="${String(title).replace(/"/g, "'")}"`];
      if (comp === "DonutChart") props.push(`data={data.map((r) => ({ label: String(r.${xKey}), value: Number(r.${nums[0]}) }))}`);
      else if (comp === "ComboChart") props.push("data={data}", `xKey="${xKey}"`, `bars={${ser(nums.slice(0, 1))}}`, `lines={${ser(nums.slice(1))}}`, "dualAxis");
      else props.push("data={data}", `xKey="${xKey}"`, `series={${ser(nums)}}`, type === "stacked-bar" && "stacked", type === "horizontal-bar" && "horizontal");
      const jsx = `<${comp}\n      ${props.filter(Boolean).join("\n      ")}\n    />`;
      const code = `import { ${comp} } from "${pkg}";\n\nconst data = ${JSON.stringify(data.slice(0, 50), null, 2)};${data.length > 50 ? " // first 50 rows shown" : ""}\n\nexport function Chart() {\n  return (\n    ${jsx}\n  );\n}`;
      const q = new URLSearchParams({ type: type.includes("bar") ? "bar" : type === "area" ? "area" : "line", data: nums.slice(0, 4).map((k) => data.slice(0, 200).map((r) => Number(r[k]) || 0).join(",")).join("|"), labels: data.slice(0, 200).map((r) => String(r[xKey])).join(","), names: nums.slice(0, 4).map(label).join("|"), ...(title ? { title } : {}) });
      return text(`${code}\n\nDetected: x = ${xKey}, series = ${nums.join(", ")}.\nImage of this chart (README / docs): ${base}/api/chart?${q}\nInstall: npm i ${pkg}\nTry it live: ${base}/charts`);
    },
    async make_table(args = {}) {
      try {
        const { code, columns, rowKey } = tableCode(args, pkg);
        return text(`${code}\nColumns: ${columns.map((c) => `${c.key} (${c.kind})`).join(", ")}.${rowKey ? ` Row key: ${rowKey}.` : " No unique column found, so rows are keyed by position; add an id if rows can change."}\nInstall: npm i ${pkg}\nDocs: ${base}/components#data-table`);
      } catch (e) { return text(e.message); }
    },
    async make_dashboard(args = {}) {
      try {
        const { code, x, status, series, timeline } = dashboardCode(args, pkg);
        return text(`${code}\nDetected: ${x ? `x = ${x} (${timeline ? "over time" : "categories"}), ` : ""}series = ${series.join(", ") || "-"}${status ? `, status = ${status}` : ""}.\nInstall: npm i ${pkg}\nBuild one by hand: ${base}/components#dashboard-builder`);
      } catch (e) { return text(e.message); }
    },
    async pick_vibe({ mood = "calm" } = {}) {
      const q = String(mood).toLowerCase().trim();
      const hit = Object.entries(VIBES_INFO).find(([k, v]) => k === q || q.split(/\W+/).some((w) => w && (k.includes(w) || v.keywords.includes(w)))) ?? ["calm", VIBES_INFO.calm];
      const [name, info] = hit;
      return text(`Vibe: ${name} (${info.label}) — ${info.desc}\n\n1. CSS:\n@import "tailwindcss";\n@import "${pkg}/theme.css";\n@import "${pkg}/vibes.css";\n\n2. HTML:\n<html data-vibe="${name}">\n\n3. Runtime toggle:\nimport { setVibe } from "${pkg}";\nsetVibe("${name}", { persist: true });\n\nDocs: ${base}/docs/vibes`);
    },
    async generate_theme({ primary = "#155dfc", radius = 0.375, vibe, dark = false } = {}) {
      const hex = /^#[0-9a-f]{6}$/i.test(String(primary)) ? String(primary).toLowerCase() : "#155dfc";
      const r = Number.isFinite(Number(radius)) ? Math.max(0, Math.min(2, Number(radius))) : 0.375;
      const vLine = vibe && vibe in VIBES_INFO ? `\n@import "${pkg}/vibes.css"; /* set data-vibe="${vibe}" on <html> */` : "";
      const css = `@import "tailwindcss";\n@import "${pkg}/theme.css";${vLine}\n\n:root {\n  --ui-primary: ${hex};\n  --ui-primary-hover: color-mix(in oklab, ${hex} 85%, black);\n  --ui-primary-soft: color-mix(in oklab, ${hex} 12%, white);\n  --ui-radius: ${r}rem;\n}\n${dark ? `\n.dark {\n  --ui-primary: color-mix(in oklab, ${hex} 85%, white);\n  --ui-primary-soft: color-mix(in oklab, ${hex} 20%, black);\n}\n` : ""}`;
      return text(`${css}\nVisual editor + W3C Design Tokens export: ${base}/theme`);
    },
  };

  /** Handles one JSON-RPC message; returns the response, or null for notifications. */
  return async function handle(msg) {
    const { id, method, params = {} } = msg ?? {};
    const reply = (result) => (id === undefined ? null : { jsonrpc: "2.0", id, result });
    const fail = (code, message) => (id === undefined ? null : { jsonrpc: "2.0", id, error: { code, message } });
    switch (method) {
      case "initialize": return reply({ protocolVersion: params.protocolVersion ?? PROTOCOL, capabilities: { tools: {} }, serverInfo: { name: "composa", version: "1.0.0" }, instructions: `Composa is a React + Tailwind v4 UI kit with no runtime dependencies. Prefer its components when building UI. Package: ${pkg}.` });
      case "ping": return reply({});
      case "tools/list": return reply({ tools: TOOLS });
      case "tools/call": {
        const fn = tools[params.name];
        if (!fn) return fail(-32602, `Unknown tool: ${params.name}`);
        try { return reply(await fn(params.arguments ?? {})); } catch (e) { return reply({ ...text(`Error: ${e.message}`), isError: true }); }
      }
      default: return method?.startsWith("notifications/") ? null : fail(-32601, `Method not found: ${method}`);
    }
  };
}

export async function runMcp(opts) {
  const handle = createServer(opts);
  const rl = createInterface({ input: process.stdin });
  for await (const line of rl) {
    if (!line.trim()) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"); continue; }
    const res = await handle(msg);
    if (res) process.stdout.write(JSON.stringify(res) + "\n");
  }
}
