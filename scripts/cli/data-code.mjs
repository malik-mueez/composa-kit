// Rows of data -> Composa table / dashboard code. Pure (no Node APIs): used by the MCP tools make_table and make_dashboard.
import { human, ident, key as safeKey } from "./form-code.mjs";

const MONEY = /amount|price|revenue|total|cost|salary|mrr|arr|spend|budget|balance|fee|income|sales/i;
const PERCENT = /rate|percent|pct|share|ratio|conversion|churn|margin/i;
const STATUSY = /status|state|stage|priority|tier|plan|level|health/i;
const DATE_RE = /^\d{4}-\d{2}(-\d{2})?([T ][\d:.]+Z?)?$/;
const TONES = { success: /^(paid|active|done|complete|completed|won|approved|healthy|delivered|live|resolved|success|ok|shipped|open)$/i, danger: /^(failed|overdue|lost|cancel+ed|rejected|blocked|error|churned|critical|down|refunded)$/i, warning: /^(pending|due|trial|at risk|review|in review|waiting|draft|late|high|degraded|on hold)$/i, info: /^(new|processing|in progress|sent|scheduled|medium|todo|to do)$/i };

/** What each column holds: number (money / percent / plain), date, boolean, status (few repeating words), email or text. */
export function columnKinds(rows) {
  const keys = Object.keys(rows[0] ?? {});
  return keys.map((k) => {
    const vals = rows.map((r) => r[k]).filter((v) => v !== null && v !== undefined && v !== "");
    const all = (f) => vals.length > 0 && vals.every(f);
    let kind = "text";
    if (all((v) => typeof v === "boolean")) kind = "boolean";
    else if (all((v) => typeof v === "number" || (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))))) kind = MONEY.test(k) ? "money" : PERCENT.test(k) ? "percent" : "number";
    else if (all((v) => typeof v === "string" && DATE_RE.test(v))) kind = "date";
    else if (all((v) => typeof v === "string" && /^[^@\s]+@[^@\s]+\.\w+$/.test(v))) kind = "email";
    else if (all((v) => typeof v === "string")) {
      const distinct = new Set(vals.map((v) => v.toLowerCase())).size;
      // A status column: named like one, or a few repeating words that include a known status (paid, pending…).
      const known = vals.some((v) => toneOf(v) !== "neutral");
      if ((STATUSY.test(k) && distinct <= 8) || (known && rows.length >= 6 && distinct <= Math.min(6, rows.length / 2))) kind = "status";
    }
    const monthly = kind === "date" && vals.every((v) => /^\d{4}-\d{2}$/.test(v));
    return { key: k, id: safeKey(k), label: /^id$/i.test(k) ? "ID" : human(k).replace(/\bId\b/, "ID").replace(/\bUrl\b/, "URL"), kind, monthly, unique: new Set(vals.map(String)).size === rows.length && vals.length === rows.length };
  });
}
const toneOf = (v) => Object.keys(TONES).find((t) => TONES[t].test(String(v).trim())) ?? "neutral";
const acc = (k) => (/^[A-Za-z_$][\w$]*$/.test(k) ? `r.${k}` : `r[${JSON.stringify(k)}]`);

/** Column definitions as code (and which components they need). */
function columnsCode(cols) {
  const uses = new Set();
  const tones = {};
  const lines = cols.map((c, i) => {
    const p = [`key: ${JSON.stringify(c.key)}`, `header: ${JSON.stringify(c.label)}`];
    const a = acc(c.key);
    if (c.kind === "money") p.push(`align: "right"`, `render: (r) => money.format(Number(${a}))`);
    else if (c.kind === "percent") p.push(`align: "right"`, `render: (r) => \`\${Number(${a}).toLocaleString(undefined, { maximumFractionDigits: 1 })}%\``);
    else if (c.kind === "number") p.push(`align: "right"`, `render: (r) => Number(${a}).toLocaleString()`);
    // Date-only strings are read as UTC midnight, so format in UTC too (otherwise they show a day early west of London).
    else if (c.kind === "date") p.push(`render: (r) => new Date(${a}).toLocaleDateString(undefined, ${c.monthly ? '{ month: "short", year: "numeric", timeZone: "UTC" }' : '{ dateStyle: "medium", timeZone: "UTC" }'})`);
    else if (c.kind === "boolean") p.push(`align: "center"`, `render: (r) => (${a} ? "Yes" : "No")`);
    else if (c.kind === "email") p.push(`render: (r) => <a href={\`mailto:\${${a}}\`} className="text-primary hover:underline">{${a}}</a>`);
    else if (c.kind === "status") { uses.add("StatusTag"); tones[c.key] = true; p.push(`render: (r) => <StatusTag tone={toneOf(${a})}>{${a}}</StatusTag>`); }
    if (i >= 4) p.push(`hideBelow: "md"`);
    return `  { ${p.join(", ")} },`;
  });
  return { lines, uses };
}

function prepare(rows, max = 5000) {
  const data = (Array.isArray(rows) ? rows : []).slice(0, max).filter((r) => r && typeof r === "object" && !Array.isArray(r));
  if (!data.length) throw new Error('Give rows: an array of objects, e.g. [{ "customer": "Ayesha", "amount": 1200, "status": "Paid" }].');
  return data;
}
/** The status words in the data, mapped to a tone (so the generated file has no guessing at runtime). */
function toneTable(rows, cols) {
  const words = new Set();
  for (const c of cols) if (c.kind === "status") for (const r of rows) if (r[c.key] != null) words.add(String(r[c.key]));
  return words.size ? `const TONES: Record<string, StatusTone> = ${JSON.stringify(Object.fromEntries([...words].map((w) => [w, toneOf(w)])))};\nconst toneOf = (v: unknown): StatusTone => TONES[String(v)] ?? "neutral";` : "";
}
const rowType = (name, cols) => `type ${name} = { ${cols.map((c) => `${JSON.stringify(c.key)}: ${c.kind === "boolean" ? "boolean" : ["money", "percent", "number"].includes(c.kind) ? "number" : "string"}`).join("; ")} };`;
/** Row values as their detected types (numbers that came as strings become numbers). */
const tidy = (n) => Number(Number(n).toPrecision(12)); // 2.3000000000000003 → 2.3
const clean = (rows, cols) => rows.map((r) => Object.fromEntries(cols.map((c) => [c.key, ["money", "percent", "number"].includes(c.kind) && r[c.key] !== "" && r[c.key] != null ? tidy(r[c.key]) : r[c.key] ?? null])));
const rowKeyOf = (cols) => { const c = cols.find((x) => /^(id|uuid|key|code|sku|email)$/i.test(x.key) && x.unique) ?? cols.find((x) => x.unique); return c ? `(r) => String(${acc(c.key)})` : null; };

/** Rows -> a DataTable component with typed, formatted columns. Exported for tests. */
export function tableCode({ rows, title = "", name = "DataView", currency = "USD", selectable = false } = {}, pkg = "composa-kit") {
  const data = prepare(rows);
  const cols = columnKinds(data);
  const comp = ident(name, "DataView"), T = `${comp}Row`;
  const { lines, uses } = columnsCode(cols);
  const imports = ["DataTable", "type Column", ...uses, ...(uses.has("StatusTag") ? ["type StatusTone"] : [])];
  const rk = rowKeyOf(cols);
  const shown = clean(data.slice(0, 100), cols);
  const pre = [
    cols.some((c) => c.kind === "money") && `const money = new Intl.NumberFormat(undefined, { style: "currency", currency: ${JSON.stringify(String(currency).toUpperCase().slice(0, 3))}, maximumFractionDigits: 0 });`,
    toneTable(data, cols),
  ].filter(Boolean).join("\n");
  const code = `import { ${imports.join(", ")} } from "${pkg}";

${rowType(T, cols)}

const rows: ${T}[] = [\n  ${shown.map((o) => JSON.stringify(o)).join(",\n  ")},\n];${data.length > 100 ? ` // first 100 of ${data.length} rows` : ""}
${pre ? `\n${pre}\n` : ""}
const columns: Column<${T}>[] = [
${lines.join("\n")}
];

export function ${comp}() {
  return (
    <DataTable
      ${[title && `title=${JSON.stringify(String(title))}`, "data={rows}", "columns={columns}", `rowKey={${rk ?? "(r) => String(rows.indexOf(r))"}}`, "searchable", data.length > 10 && "pageSize={10}", selectable && "selectable"].filter(Boolean).join("\n      ")}
    />
  );
}
`;
  return { code, columns: cols, lines, pre, uses, rowKey: rk ? rk.replace("(r) => String(", "").replace(/\)$/, "") : null };
}

/** Rows -> a dashboard: KPI cards (totals with change vs the previous row), a chart over time or by category,
 *  a donut of a status column, and the table. Exported for tests. */
export function dashboardCode({ rows, title = "Dashboard", name = "Dashboard", currency = "USD" } = {}, pkg = "composa-kit") {
  const data = prepare(rows);
  const cols = columnKinds(data);
  const comp = ident(name, "Dashboard"), T = `${comp}Row`;
  const nums = cols.filter((c) => ["money", "percent", "number"].includes(c.kind) && !/^(id|year)$/i.test(c.key));
  if (!nums.length) throw new Error("No number columns found: a dashboard needs at least one column of numbers.");
  const texts = cols.filter((c) => c.kind === "text");
  const x = cols.find((c) => c.kind === "date") ?? texts.find((c) => /month|week|day|date|year|quarter|period/i.test(c.key)) ?? texts[0] ?? cols.find((c) => c.kind === "status");
  const status = cols.find((c) => c.kind === "status" && c !== x);
  const timeline = x?.kind === "date" || (x && /month|week|day|date|year|quarter|period/i.test(x.key));
  const cur = String(currency).toUpperCase().slice(0, 3);
  const uses = new Set(["StatCard"]);

  // Chart data: rows totalled per period (per month when there are many separate days) or per category (top 12).
  const groups = new Map();
  if (x) {
    const days = new Set(data.map((r) => String(r[x.key]))).size;
    const bucket = (v) => (x.kind === "date" && days > 12 ? String(v).slice(0, 7) : String(v ?? "—"));
    for (const r of data) {
      const g = bucket(r[x.key]);
      const cur = groups.get(g) ?? { n: 0, sums: {} };
      cur.n++;
      for (const c of nums) cur.sums[c.key] = (cur.sums[c.key] ?? 0) + (Number(r[c.key]) || 0);
      groups.set(g, cur);
    }
  }
  const avgOf = (c, g) => (c.kind === "percent" ? g.sums[c.key] / g.n : g.sums[c.key]);
  let periods = [...groups.entries()];
  if (timeline) periods.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  else periods = periods.sort(([, a], [, b]) => avgOf(nums[0], b) - avgOf(nums[0], a)).slice(0, 12);
  const round = (n) => Math.round(n * 100) / 100;
  const perPeriod = (c) => periods.map(([, g]) => round(avgOf(c, g)));

  // KPIs: sum for money / counts, average for percentages; change = last period vs the one before (time data only).
  const kpis = nums.slice(0, 4).map((c) => {
    const vals = data.map((r) => Number(r[c.key])).filter(Number.isFinite);
    const avg = c.kind === "percent";
    const total = avg ? vals.reduce((a, b) => a + b, 0) / (vals.length || 1) : vals.reduce((a, b) => a + b, 0);
    const series = timeline ? perPeriod(c) : [];
    const last = series.at(-1), prev = series.at(-2);
    const delta = timeline && prev ? Math.round(((last - prev) / Math.abs(prev)) * 1000) / 10 : undefined;
    return { label: avg ? `Avg ${c.label.toLowerCase()}` : `Total ${c.label.toLowerCase()}`, value: Math.round(total * 100) / 100, ...(c.kind === "money" ? { prefix: cur === "USD" ? "$" : `${cur} ` } : {}), ...(avg ? { suffix: "%" } : {}), ...(delta !== undefined ? { delta, deltaLabel: "vs previous" } : {}), ...(series.length > 1 ? { trend: series.slice(-12) } : {}) };
  });
  const span = { 1: "lg:col-span-12", 2: "lg:col-span-6", 3: "lg:col-span-4", 4: "lg:col-span-3" }[kpis.length];
  const widgets = kpis.map((_, i) => `        <div className="${span}"><StatCard {...kpis[${i}]} /></div>`);

  const series = nums.filter((c) => c.kind !== "percent").slice(0, 2);
  const chartSeries = (series.length ? series : nums.slice(0, 1)).map((c) => `{ key: ${JSON.stringify(c.key)}, label: ${JSON.stringify(c.label)} }`).join(", ");
  if (x) {
    const chart = timeline ? "LineChart" : "BarChart";
    uses.add(chart);
    widgets.push(`        <div className="${status ? "lg:col-span-8" : "lg:col-span-12"} ${BOX}"><${chart} title=${JSON.stringify(`${(series[0] ?? nums[0]).label}${timeline ? " over time" : ` by ${x.label.toLowerCase()}`}`)} data={chart} xKey=${JSON.stringify(x.key)} series={[${chartSeries}]} height={260}${timeline ? " area" : ""} /></div>`);
  }
  let donut = "";
  if (status) {
    uses.add("DonutChart");
    const counts = {};
    for (const r of data) { const v = String(r[status.key] ?? "—"); counts[v] = (counts[v] ?? 0) + 1; }
    donut = `const byStatus = ${JSON.stringify(Object.entries(counts).map(([label, value]) => ({ label, value })))};`;
    widgets.push(`        <div className="${x ? "lg:col-span-4" : "lg:col-span-12"} ${BOX} grid place-items-center"><DonutChart data={byStatus} size={200} label=${JSON.stringify(status.label)} /></div>`);
  }
  const table = tableCode({ rows: data, currency, name: `${comp}Table` }, pkg);
  uses.add("DataTable");
  table.uses.forEach((u) => uses.add(u));
  const tableCols = `const columns: Column<${T}>[] = [\n${table.lines.join("\n")}\n];`;
  const tablePre = table.pre;
  widgets.push(`        <div className="lg:col-span-12"><DataTable title="All rows" data={rows} columns={columns} rowKey={${rowKeyOf(cols) ?? "(r) => String(rows.indexOf(r))"}} searchable${data.length > 10 ? " pageSize={10}" : ""} /></div>`);

  const imports = [...uses, "type Column", ...(uses.has("StatusTag") ? ["type StatusTone"] : [])];
  const code = `import { ${imports.join(", ")} } from "${pkg}";

${rowType(T, cols)}

const rows: ${T}[] = [\n  ${clean(data.slice(0, 200), cols).map((o) => JSON.stringify(o)).join(",\n  ")},\n];${data.length > 200 ? ` // first 200 of ${data.length} rows` : ""}

const kpis = [\n  ${kpis.map((k) => JSON.stringify(k)).join(",\n  ")},\n];
${x ? `\n// ${timeline ? "Totals per period" : "Totals per category"}, worked out from the rows when this file was made.\nconst chart = [\n  ${periods.map(([g]) => [g, Object.fromEntries([[x.key, g], ...(series.length ? series : nums.slice(0, 1)).map((c) => [c.key, round(avgOf(c, groups.get(g)))])])]).map(([, o]) => JSON.stringify(o)).join(",\n  ")},\n];\n` : ""}${donut ? `${donut}\n` : ""}${tablePre ? `${tablePre}\n` : ""}
${tableCols}

export function ${comp}() {
  return (
    <div className="space-y-4 p-4 sm:p-6">
      <h1 className="font-display text-2xl font-semibold text-[var(--ui-heading)]">${String(title).replace(/[<>{}]/g, "")}</h1>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
${widgets.join("\n")}
      </div>
    </div>
  );
}
`;
  return { code, kpis, x: x?.key ?? null, status: status?.key ?? null, series: series.map((c) => c.key), timeline: !!timeline };
}
const BOX = "rounded-[var(--ui-radius-card)] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-4";
