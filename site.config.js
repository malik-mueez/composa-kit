// The one public site URL. Everything that links to the live site (canonical, og tags, sitemap,
// robots.txt, shadcn registry + install commands, READMEs, CLI, alerts) reads it from here.
// Override per environment with the SITE_URL env var (build time for the site, runtime for /api).
export const DEFAULT_SITE_URL = "https://www.composa.site";

// Vite replaces import.meta.env.SITE_URL in browser builds (see vite.config.ts); Node reads process.env.
const fromEnv =
  (import.meta.env && import.meta.env.SITE_URL) ||
  (typeof process !== "undefined" && process.env ? process.env.SITE_URL : "") ||
  "";

/** No trailing slash, e.g. "https://composa.site" */
export const SITE_URL = (fromEnv || DEFAULT_SITE_URL).replace(/\/+$/, "");
