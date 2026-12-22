// composa CLI: install components from the registry and update them later without losing local edits.
//   composa init [--dir src/components] [--force]
//   composa add <name...> [--force]
//   composa list
//   composa status
//   composa diff <name> [--json]
//   composa update <name...|--all> [--dry-run] [--force]
// Node 18+, built-ins only.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { hunks, merge3, splitLines } from "./diff3.mjs";

export const CONFIG = "composa.json", LOCK = "composa.lock.json";
const norm = (s) => s.replace(/\r\n/g, "\n");
export const sha = (s) => createHash("sha256").update(norm(s)).digest("hex");
const readJson = (p, fallback) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fallback);
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + "\n");
const semverGt = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

const color = (code) => (s) => (process.stdout.isTTY && !process.env.NO_COLOR ? `\x1b[${code}m${s}\x1b[0m` : s);
const c = { red: color(31), green: color(32), yellow: color(33), cyan: color(36), dim: color(2), bold: color(1) };

/** Context: cwd, fetch and log are swappable for tests. */
export function context({ cwd = process.cwd(), fetchImpl = globalThis.fetch, log = console.log, registry, gitDirty } = {}) {
  const cfg = readJson(join(cwd, CONFIG), null);
  const base = (registry || process.env.COMPOSA_REGISTRY || cfg?.registry || "https://composa.site/r").replace(/\/$/, "");
  const get = async (path) => {
    const res = await fetchImpl(`${base}/${path}`);
    if (!res.ok) throw new Error(`Registry ${res.status} for ${path}`);
    return res.json();
  };
  const dirty = gitDirty ?? (() => {
    try { return execFileSync("git", ["status", "--porcelain"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() !== ""; } catch { return false; } // not a git repo
  });
  return { cwd, log, base, get, cfg, dirty };
}

const dest = (ctx, target) => join(ctx.cwd, ctx.cfg?.componentsDir ?? "src/components", target.replace(/^@components\//, ""));
const readLocal = (p) => (existsSync(p) ? norm(readFileSync(p, "utf8")) : null);
const nameOfDep = (url) => url.split("/").pop().replace(/\.json$/, "");

const AI_GUIDE = (pkg) => `---
description: Rules for building React + Tailwind v4 UI with ${pkg} (Composa)
globs: ["**/*.tsx", "**/*.ts", "**/*.css"]
---

- Prefer components from \`${pkg}\` (Button, Input, Card, DataTable, Modal, Form, FormItem, LineChart, BarChart, LocaleProvider).
- Theme with CSS custom properties (\`--ui-primary\`, \`--ui-radius\`, \`--ui-surface\`, \`--ui-text\`) and \`data-vibe="calm|playful|brutal|luxury|corporate|neon"\`; avoid hardcoding brand hex colours.
- Use Tailwind logical spacing/alignment (\`ps-\`, \`pe-\`, \`ms-\`, \`me-\`, \`start-0\`, \`end-0\`, \`text-start\`) so RTL (\`dir="rtl"\` / \`LocaleProvider\`) works automatically.
- For validated forms use \`<Form schema={zodSchema} onFinish={...}>\` with \`<FormItem name="..." label="...">\`.
- Run \`npx -y ${pkg} mcp\` to query component props, docs and source.
`;

export function init(ctx, { dir, force, ai } = {}) {
  const p = join(ctx.cwd, CONFIG);
  let cfg = ctx.cfg;
  if (existsSync(p) && !force) {
    ctx.log(`${CONFIG} already exists (use --force to rewrite).`);
  } else {
    const pkg = readJson(join(ctx.cwd, "package.json"), {});
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    const framework = deps.next ? "next" : deps.vite ? "vite" : "react";
    const componentsDir = dir ?? (existsSync(join(ctx.cwd, "src")) ? "src/components" : "components");
    cfg = { $schema: "https://composa.site/schema/composa.json", registry: ctx.base, framework, componentsDir };
    writeJson(p, cfg);
    ctx.cfg = cfg;
    ctx.log(`${c.green("✓")} ${CONFIG}: ${framework}, components in ${componentsDir}/composa`);
  }
  if (ai) {
    const rule = join(ctx.cwd, ".cursor", "rules", "composa.mdc");
    mkdirSync(dirname(rule), { recursive: true });
    writeFileSync(rule, AI_GUIDE("composa-kit"));
    const mcpPath = join(ctx.cwd, ".vscode", "mcp.json");
    if (!existsSync(mcpPath)) {
      mkdirSync(dirname(mcpPath), { recursive: true });
      writeJson(mcpPath, { servers: { composa: { command: "npx", args: ["-y", "composa-kit", "mcp"] } } });
    }
    ctx.log(`${c.green("✓")} AI rules (.cursor/rules/composa.mdc) and MCP config (.vscode/mcp.json) written.`);
  }
  return cfg;
}

export async function add(ctx, names, { force } = {}) {
  if (!ctx.cfg) init(ctx);
  const lockPath = join(ctx.cwd, LOCK), lock = readJson(lockPath, { lockfileVersion: 1, components: {} });
  const seen = new Set();
  const one = async (name) => {
    if (seen.has(name)) return;
    seen.add(name);
    const item = await ctx.get(`${name}.json`);
    for (const d of item.registryDependencies ?? []) if (/^https?:/.test(d)) await one(nameOfDep(d));
    const files = {};
    for (const f of item.files) {
      const p = dest(ctx, f.target), local = readLocal(p);
      if (local !== null && local !== norm(f.content) && !force) {
        ctx.log(`${c.yellow("!")} ${f.target} exists with other content: kept. Use \`composa update ${name}\` or --force.`);
        files[f.target] = lock.components[name]?.files?.[f.target] ?? sha(f.content);
        continue;
      }
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, f.content);
      files[f.target] = sha(f.content);
    }
    lock.components[name] = { version: item.version, files };
    ctx.log(`${c.green("✓")} ${name}@${item.version}`);
  };
  for (const n of names) await one(n);
  writeJson(lockPath, lock);
  return lock;
}

export async function list(ctx) {
  const reg = await ctx.get("registry.json");
  for (const i of reg.items) ctx.log(`${c.bold(i.name.padEnd(16))} ${c.dim(i.description ?? "")}`);
  return reg.items.map((i) => i.name);
}

/** Per-component state: local = unchanged|modified, upstream = current|changed. */
export async function status(ctx, { quiet } = {}) {
  const lock = readJson(join(ctx.cwd, LOCK), { components: {} }), rows = [];
  for (const [name, entry] of Object.entries(lock.components)) {
    const latest = await ctx.get(`${name}.json`);
    const modified = Object.entries(entry.files).filter(([t, h]) => { const l = readLocal(dest(ctx, t)); return l === null || sha(l) !== h; }).map(([t]) => t);
    // Upstream changed = a file's content differs from what you installed (a newer version with the same files isn't)
    const upstream = latest.files.length !== Object.keys(entry.files).length || latest.files.some((f) => entry.files[f.target] !== sha(f.content));
    const state = upstream && modified.length ? "conflict-risk" : upstream ? "upstream-changed" : modified.length ? "locally-modified" : "up-to-date";
    const notes = Object.entries(latest.changelog ?? {}).filter(([v]) => semverGt(v, entry.version)).map(([v, t]) => `${v}: ${t}`);
    rows.push({ name, installed: entry.version, latest: latest.version, state, modified, changelog: notes });
  }
  if (!quiet) {
    if (!rows.length) ctx.log("No components installed with composa yet.");
    const label = { "up-to-date": c.green("up to date"), "upstream-changed": c.cyan("update available"), "locally-modified": c.yellow("locally modified"), "conflict-risk": c.red("update + local edits (review with diff)") };
    for (const r of rows) {
      ctx.log(`${c.bold(r.name.padEnd(16))} ${r.installed}${r.latest !== r.installed ? ` → ${r.latest}` : ""}  ${label[r.state]}`);
      for (const n of r.changelog) ctx.log(c.dim(`    ${n}`));
    }
  }
  return rows;
}

/** Base, local and upstream text for every file of a component. */
async function plan(ctx, name) {
  const lock = readJson(join(ctx.cwd, LOCK), { components: {} }), entry = lock.components[name];
  if (!entry) throw new Error(`${name} isn't installed with composa (run composa add ${name}).`);
  const [baseSnap, latest] = await Promise.all([ctx.get(`v/${name}/${entry.version}.json`), ctx.get(`${name}.json`)]);
  const targets = [...new Set([...baseSnap.files.map((f) => f.target), ...latest.files.map((f) => f.target)])];
  const files = targets.map((target) => {
    const b = baseSnap.files.find((f) => f.target === target), u = latest.files.find((f) => f.target === target);
    return { target, path: dest(ctx, target), base: b ? norm(b.content) : null, upstream: u ? norm(u.content) : null, local: readLocal(dest(ctx, target)) };
  });
  return { lock, entry, latest, files };
}

export async function diff(ctx, name, { json } = {}) {
  const { entry, latest, files } = await plan(ctx, name);
  const out = files.map((f) => ({
    target: f.target,
    local: f.local === null ? "deleted" : f.base !== null && f.local === f.base ? "unchanged" : "modified",
    upstream: f.base === null ? "added" : f.upstream === null ? "removed" : f.upstream === f.base ? "unchanged" : "changed",
    hunks: hunks(splitLines(f.local ?? ""), splitLines(f.upstream ?? "")),
  }));
  const result = { name, from: entry.version, to: latest.version, files: out };
  if (json) { ctx.log(JSON.stringify(result, null, 2)); return result; }
  ctx.log(c.bold(`${name}: ${entry.version} → ${latest.version}`));
  for (const f of out) {
    ctx.log(`\n${c.bold(f.target)}  ${c.dim(`yours: ${f.local}, upstream: ${f.upstream}`)}`);
    for (const h of f.hunks) {
      ctx.log(c.cyan(`@@ yours ${h.aStart} / upstream ${h.bStart} @@`));
      for (const l of h.lines) ctx.log(l.op === "+" ? c.green(`+${l.line}`) : l.op === "-" ? c.red(`-${l.line}`) : c.dim(` ${l.line}`));
    }
    if (!f.hunks.length) ctx.log(c.dim("  no difference between your file and upstream"));
  }
  return result;
}

export async function update(ctx, names, { dryRun, force } = {}) {
  if (!dryRun && !force && ctx.dirty()) throw new Error("Your git working tree has uncommitted changes. Commit or stash them first (or use --force).");
  const lockPath = join(ctx.cwd, LOCK), results = [];
  for (const name of names) {
    const { lock, latest, files } = await plan(ctx, name);
    const actions = [];
    for (const f of files) {
      const act = (kind, extra = {}) => actions.push({ target: f.target, kind, ...extra });
      if (f.upstream === null) { // removed upstream
        if (f.local === null) act("gone");
        else if (f.local === f.base) { act("delete"); if (!dryRun) rmSync(f.path); }
        else act("kept", { note: "removed upstream, but you changed it: kept" });
        continue;
      }
      if (f.local === null) {
        if (f.base === null) { act("add"); if (!dryRun) { mkdirSync(dirname(f.path), { recursive: true }); writeFileSync(f.path, f.upstream); } }
        else act("skipped", { note: f.upstream === f.base ? "deleted by you" : "deleted by you; upstream changed it: not restored" });
        continue;
      }
      if (f.local === f.upstream) { act("same"); continue; }
      const m = merge3(splitLines(f.base ?? ""), splitLines(f.local), splitLines(f.upstream));
      const text = m.lines.join("\n");
      act(m.conflicts ? "conflict" : f.local === f.base ? "updated" : "merged", { conflicts: m.conflicts });
      if (!dryRun) writeFileSync(f.path, text);
    }
    if (!dryRun) {
      lock.components[name] = { version: latest.version, files: Object.fromEntries(files.filter((f) => f.upstream !== null).map((f) => [f.target, sha(f.upstream)])) };
      writeJson(lockPath, lock);
    }
    const conflicts = actions.reduce((s, a) => s + (a.conflicts || 0), 0);
    results.push({ name, to: latest.version, actions, conflicts });
    ctx.log(`${conflicts ? c.red("✗") : c.green("✓")} ${name} → ${latest.version}${dryRun ? c.dim(" (dry run, nothing written)") : ""}`);
    for (const a of actions) if (a.kind !== "same" && a.kind !== "gone") ctx.log(`    ${a.kind.padEnd(9)} ${a.target}${a.conflicts ? c.red(` ${a.conflicts} conflict(s): search for <<<<<<<`) : ""}${a.note ? c.dim(` ${a.note}`) : ""}`);
  }
  return results;
}

export async function main(argv = process.argv.slice(2), opts = {}) {
  const args = [...argv], has = (f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
  const val = (f) => { const i = args.indexOf(f); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
  const flags = { force: has("--force"), dryRun: has("--dry-run"), json: has("--json"), write: has("--write"), all: has("--all"), ai: has("--ai"), dir: val("--dir"), template: val("--template") ?? (has("--next") ? "next" : has("--vite") ? "vite" : undefined), license: val("--license") };
  const [cmd, ...names] = args;
  const ctx = context(opts);
  try {
    switch (cmd) {
      case "mcp": { const [{ runMcp }, { SITE_URL }] = await Promise.all([import("./mcp.mjs"), import("../../site.config.js")]); return await runMcp({ site: SITE_URL }); }
      case "create": { const { create } = await import("./create.mjs"); const { version } = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")); const { SITE_URL } = await import("../../site.config.js"); return await create(ctx, names[0], { template: flags.template, version, force: flags.force, license: flags.license, site: process.env.COMPOSA_SITE ?? SITE_URL, fetchImpl: opts.fetchImpl ?? globalThis.fetch }); }
      case "migrate": { const { migrate } = await import("./migrate.mjs"); return migrate(ctx, names[0], names.slice(1), flags); }
      case "init": return init(ctx, flags);
      case "add": if (!names.length) throw new Error("Usage: composa-kit add <name...>"); return await add(ctx, names, flags);
      case "list": return await list(ctx);
      case "status": return await status(ctx);
      case "diff": if (!names[0]) throw new Error("Usage: composa-kit diff <name> [--json]"); return await diff(ctx, names[0], flags);
      case "update": {
        const lock = readJson(join(ctx.cwd, LOCK), { components: {} });
        const targets = flags.all ? Object.keys(lock.components) : names;
        if (!targets.length) throw new Error("Usage: composa-kit update <name...|--all> [--dry-run] [--force]");
        const r = await update(ctx, targets, flags);
        if (r.some((x) => x.conflicts)) process.exitCode = 1;
        return r;
      }
      default:
        ctx.log("composa: create <folder> [--template vite|next|react-router|astro|saas|next-saas] · init [--ai] · add <name> · list · status · diff <name> [--json] · update <name|--all> [--dry-run] [--force] · migrate antd|mui [paths] [--write]");
    }
  } catch (e) {
    ctx.log(c.red(`composa: ${e.message}`));
    process.exitCode = 1;
  }
}
