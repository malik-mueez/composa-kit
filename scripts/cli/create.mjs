// npx composa-kit create <dir> [--template vite|next|react-router|astro]: a ready Vite, Next.js, React Router or Astro app with Tailwind v4 and Composa wired up.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const PKG = "composa-kit";

const DASHBOARD = `import { BarChart, Button, Card, LineChart, StatCard } from "${PKG}";

const revenue = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"].map((month, i) => ({ month, revenue: [18, 22, 21, 27, 31, 36][i] * 1000, target: 25000 }));
const channels = [{ name: "Organic", visits: 4200 }, { name: "Ads", visits: 3100 }, { name: "Social", visits: 2400 }, { name: "Email", visits: 1300 }];

export function Dashboard() {
  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--ui-heading)]">Overview</h1>
          <p className="text-sm text-[var(--ui-text-secondary)]">Built with Composa. Edit this file to make it yours.</p>
        </div>
        <Button onClick={() => alert("Hello from Composa")}>New report</Button>
      </header>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Revenue" value={36000} prefix="$" delta={16.1} trend={[18, 22, 21, 27, 31, 36]} />
        <StatCard label="Customers" value={1284} delta={8.4} trend={[900, 980, 1010, 1100, 1190, 1284]} />
        <StatCard label="Churn" value="1.9%" delta={-0.4} invertDelta trend={[2.6, 2.4, 2.3, 2.1, 2, 1.9]} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr] [&>*]:min-w-0">
        <Card className="p-5">
          <h2 className="mb-4 font-semibold text-[var(--ui-heading)]">Revenue</h2>
          <LineChart title="Revenue by month" data={revenue} xKey="month" series={[{ key: "revenue", label: "Revenue" }]} area refLines={[{ value: 25000, label: "Target" }]} exportable />
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 font-semibold text-[var(--ui-heading)]">Visits by channel</h2>
          <BarChart title="Visits by channel" data={channels} xKey="name" series={[{ key: "visits", label: "Visits" }]} horizontal />
        </Card>
      </div>
    </main>
  );
}
`;

const TSCONFIG = (extra = {}) => JSON.stringify({ compilerOptions: { target: "ES2022", lib: ["ES2022", "DOM", "DOM.Iterable"], module: "ESNext", moduleResolution: "bundler", jsx: "react-jsx", strict: true, skipLibCheck: true, noEmit: true, isolatedModules: true, ...extra.compilerOptions }, include: extra.include ?? ["src"], ...(extra.exclude ? { exclude: extra.exclude } : {}) }, null, 2) + "\n";
const CSS = (up) => `@import "tailwindcss";\n@import "${PKG}/theme.css";\n/* let Tailwind see the classes Composa components use */\n@source "${up}node_modules/${PKG}/dist";\n\nbody { background: var(--ui-bg-layout); color: var(--ui-text); }\n`;

const HTML_HEAD = (name) => `<meta charset="UTF-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>${name}</title>`;
const TYPES_REACT = { "@types/react": "^19.1.0", "@types/react-dom": "^19.1.0" };

export const TEMPLATES = { vite: "Vite", next: "Next.js", "react-router": "React Router", astro: "Astro" };

export function templateFiles(name, template, version) {
  const kit = `^${version}`;
  if (template === "react-router") return {
    "package.json": JSON.stringify({ name, private: true, type: "module", scripts: { dev: "react-router dev", build: "react-router build", start: "react-router-serve ./build/server/index.js", typecheck: "react-router typegen && tsc" }, dependencies: { [PKG]: kit, "@react-router/node": "^7.6.0", "@react-router/serve": "^7.6.0", isbot: "^5.1.0", react: "^19.1.0", "react-dom": "^19.1.0", "react-router": "^7.6.0" }, devDependencies: { "@react-router/dev": "^7.6.0", "@tailwindcss/vite": "^4.1.0", tailwindcss: "^4.1.0", typescript: "^5.8.0", vite: "^6.3.0", "@types/node": "^22.0.0", ...TYPES_REACT } }, null, 2) + "\n",
    "react-router.config.ts": `import type { Config } from "@react-router/dev/config";\n\nexport default { ssr: true } satisfies Config;\n`,
    "vite.config.ts": `import { reactRouter } from "@react-router/dev/vite";\nimport tailwindcss from "@tailwindcss/vite";\nimport { defineConfig } from "vite";\n\nexport default defineConfig({ plugins: [tailwindcss(), reactRouter()] });\n`,
    "tsconfig.json": TSCONFIG({ compilerOptions: { types: ["node", "vite/client"], rootDirs: [".", "./.react-router/types"] }, include: ["**/*", "**/.server/**/*", "**/.client/**/*", ".react-router/types/**/*"], exclude: ["node_modules", "build"] }),
    "app/app.css": CSS("../"),
    "app/root.tsx": `import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";\nimport stylesheet from "./app.css?url";\n\nexport const links = () => [{ rel: "stylesheet", href: stylesheet }];\n\nexport function Layout({ children }: { children: React.ReactNode }) {\n  return (\n    <html lang="en">\n      <head>\n        <meta charSet="utf-8" />\n        <meta name="viewport" content="width=device-width, initial-scale=1" />\n        <Meta />\n        <Links />\n      </head>\n      <body>\n        {children}\n        <ScrollRestoration />\n        <Scripts />\n      </body>\n    </html>\n  );\n}\n\nexport default function App() {\n  return <Outlet />;\n}\n`,
    "app/routes.ts": `import { type RouteConfig, index } from "@react-router/dev/routes";\n\nexport default [index("routes/home.tsx")] satisfies RouteConfig;\n`,
    "app/routes/home.tsx": `import { Dashboard } from "../dashboard";\n\nexport function meta() {\n  return [{ title: "${name}" }];\n}\n\nexport default function Home() {\n  return <Dashboard />;\n}\n`,
    "app/dashboard.tsx": DASHBOARD,
    ".gitignore": "node_modules\nbuild\n.react-router\n",
    "README.md": readme(name, template),
  };
  if (template === "astro") return {
    "package.json": JSON.stringify({ name, private: true, type: "module", scripts: { dev: "astro dev", build: "astro build", preview: "astro preview" }, dependencies: { [PKG]: kit, astro: "^5.8.0", "@astrojs/react": "^4.3.0", "@tailwindcss/vite": "^4.1.0", tailwindcss: "^4.1.0", react: "^19.1.0", "react-dom": "^19.1.0" }, devDependencies: { typescript: "^5.8.0", ...TYPES_REACT } }, null, 2) + "\n",
    "astro.config.mjs": `import { defineConfig } from "astro/config";\nimport react from "@astrojs/react";\nimport tailwindcss from "@tailwindcss/vite";\n\nexport default defineConfig({ integrations: [react()], vite: { plugins: [tailwindcss()] } });\n`,
    "tsconfig.json": JSON.stringify({ extends: "astro/tsconfigs/strict", include: [".astro/types.d.ts", "**/*"], exclude: ["dist"], compilerOptions: { jsx: "react-jsx", jsxImportSource: "react" } }, null, 2) + "\n",
    "src/styles/global.css": CSS("../../"),
    "src/pages/index.astro": `---\nimport "../styles/global.css";\nimport { Dashboard } from "../components/Dashboard";\n---\n\n<html lang="en">\n  <head>\n    ${HTML_HEAD(name)}\n  </head>\n  <body>\n    <!-- client:load hydrates the React island so charts and buttons are interactive -->\n    <Dashboard client:load />\n  </body>\n</html>\n`,
    "src/components/Dashboard.tsx": DASHBOARD,
    ".gitignore": "node_modules\ndist\n.astro\n",
    "README.md": readme(name, template),
  };
  if (template === "next") return {
    "package.json": JSON.stringify({ name, private: true, scripts: { dev: "next dev", build: "next build", start: "next start" }, dependencies: { [PKG]: kit, next: "^15.3.0", react: "^19.1.0", "react-dom": "^19.1.0" }, devDependencies: { "@tailwindcss/postcss": "^4.1.0", tailwindcss: "^4.1.0", typescript: "^5.8.0", "@types/react": "^19.1.0", "@types/node": "^22.0.0" } }, null, 2) + "\n",
    "postcss.config.mjs": `export default { plugins: { "@tailwindcss/postcss": {} } };\n`,
    "next.config.mjs": `/** @type {import("next").NextConfig} */\nexport default {};\n`,
    "tsconfig.json": TSCONFIG({ compilerOptions: { allowJs: false, incremental: true, plugins: [{ name: "next" }], paths: { "@/*": ["./*"] }, esModuleInterop: true, resolveJsonModule: true, jsx: "preserve" }, include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"], exclude: ["node_modules"] }),
    "app/globals.css": CSS("../"),
    "app/layout.tsx": `import "./globals.css";\n\nexport const metadata = { title: "${name}" };\n\nexport default function RootLayout({ children }: { children: React.ReactNode }) {\n  return (\n    <html lang="en">\n      <body>{children}</body>\n    </html>\n  );\n}\n`,
    "app/page.tsx": `import { Dashboard } from "./dashboard";\n\nexport default function Page() {\n  return <Dashboard />;\n}\n`,
    "app/dashboard.tsx": `"use client";\n\n${DASHBOARD}`,
    ".gitignore": "node_modules\n.next\nnext-env.d.ts\n",
    "README.md": readme(name, "next"),
  };
  return {
    "package.json": JSON.stringify({ name, private: true, type: "module", scripts: { dev: "vite", build: "tsc -b && vite build", preview: "vite preview" }, dependencies: { [PKG]: kit, react: "^19.1.0", "react-dom": "^19.1.0" }, devDependencies: { "@tailwindcss/vite": "^4.1.0", "@vitejs/plugin-react": "^4.4.0", tailwindcss: "^4.1.0", typescript: "^5.8.0", vite: "^6.3.0", ...TYPES_REACT } }, null, 2) + "\n",
    "vite.config.ts": `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\nimport tailwindcss from "@tailwindcss/vite";\n\nexport default defineConfig({ plugins: [react(), tailwindcss()] });\n`,
    "tsconfig.json": TSCONFIG(),
    "index.html": `<!doctype html>\n<html lang="en">\n  <head>\n    ${HTML_HEAD(name)}\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.tsx"></script>\n  </body>\n</html>\n`,
    "src/index.css": CSS("../"),
    "src/main.tsx": `import { StrictMode } from "react";\nimport { createRoot } from "react-dom/client";\nimport "./index.css";\nimport { Dashboard } from "./Dashboard";\n\ncreateRoot(document.getElementById("root")!).render(\n  <StrictMode>\n    <Dashboard />\n  </StrictMode>,\n);\n`,
    "src/Dashboard.tsx": DASHBOARD,
    ".gitignore": "node_modules\ndist\n",
    "README.md": readme(name, "vite"),
  };
}

function readme(name, template) {
  return `# ${name}\n\nA ${TEMPLATES[template]} + Tailwind v4 app with [Composa](https://composa.site).\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n\n- Components: https://composa.site/components\n- Charts playground: https://composa.site/charts\n- Theme from your brand: https://composa.site/theme\n- AI: \`claude mcp add composa -- npx -y ${PKG} mcp\`\n`;
}

const PRO = { saas: "SaaS starter: sign-in, dashboard, settings", "next-saas": "Next.js SaaS starter: landing, pricing, auth screens, protected dashboard" };

export async function create(ctx, dir, { template = "vite", version = "0.0.0", force = false, license, site = "https://composa.site", fetchImpl = globalThis.fetch } = {}) {
  if (!dir) throw new Error("Usage: composa-kit create <folder> [--template vite|next|react-router|astro|saas|next-saas] [--license <key>]");
  if (![...Object.keys(TEMPLATES), ...Object.keys(PRO)].includes(template)) throw new Error(`Unknown template "${template}". Use ${Object.keys(TEMPLATES).join(", ")} saas (Pro) or next-saas (Pro).`);
  const root = resolve(ctx.cwd ?? process.cwd(), dir);
  if (existsSync(root) && readdirSync(root).length && !force) throw new Error(`${dir} is not empty (use --force to write into it)`);
  const name = basename(root).toLowerCase().replace(/[^a-z0-9-_.]/g, "-") || "composa-app";
  let files;
  if (Object.hasOwn(PRO, template)) {
    const key = license ?? process.env.COMPOSA_LICENSE;
    if (!key) throw new Error(`"${template}" is a Pro starter. Pass your license: --license <key> (or set COMPOSA_LICENSE). Get Pro at ${site}/#pricing`);
    const res = await fetchImpl(`${site}/api/starter`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ template, name, licenseKey: key, version }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.files) throw new Error(body.error ?? `Starter download failed (${res.status})`);
    files = Object.fromEntries(Object.entries(body.files).filter(([p, t]) => typeof t === "string" && /^[\w.()-]+(\/[\w.()-]+)*$/.test(p) && !p.split("/").includes("..")));
  } else files = templateFiles(name, template, version);
  for (const [p, text] of Object.entries(files)) { const f = join(root, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text); }
  ctx.log(`✓ Created ${dir} (${PRO[template] ?? TEMPLATES[template]} + Tailwind v4 + Composa), ${Object.keys(files).length} files\n\n  cd ${dir}\n  npm install\n  npm run dev\n`);
  return { root, files: Object.keys(files) };
}
