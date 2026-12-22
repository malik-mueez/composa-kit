# Changelog

## 0.9.0 (2026-12-22)

- **A new look for Composa.** Composa has a new logo, new colours and a new typeface. The mark is a C built like a page layout, and the last block completes the screen. Nothing changes in your project: the package is still `composa-kit`, and the default component theme is the same. (The small `BuiltWith` credit now shows the new mark.) Logo files, colours and rules: [/docs/brand](https://composa.site/docs/brand).
- Cascader, rebuilt in its own file: arrow keys across levels, `showSearch` over every path with highlight, `multiple` with partly-checked parents and removable tags (`maxTagCount`), `changeOnSelect`, `expandTrigger="hover"`, `loadData` for on-demand levels, `allowClear`, `disabled` options and a `label`.
- Transfer, rebuilt in its own file: `onChange` also gets the direction and moved keys, double-click to move, `pageSize` paging, `oneWay` with remove buttons, custom `render` and `filterOption`, controlled `selectedKeys`, `disabled`, and moves announced to screen readers. It stacks on phones.
- Form validation: async rules with a "Checking…" state, `len` and `whitespace` rules, `validateOn` ("submit", "blur" or "change"), `dependencies` to re-check confirm fields, dotted field paths ("guests.0.name"), `FormList` (`Form.List`) for repeating rows with add, remove and move, `validateField` / `validateFields`, `touched`, `isDirty`, `onValuesChange`, and new `getIn` / `setIn` helpers.
- Tree, rebuilt: full keyboard support (arrows, Home/End, type to jump, `*` opens siblings), checkboxes with partly-checked parents, `filter` to search with highlight, `loadData` for lazy children, `draggable` + `onDrop` to move nodes (with the new `moveTreeNode` helper), controlled `expandedKeys`, and a `label`. Moved to its own file; imports stay the same.
- Upload, rebuilt as its own component (it was a name for FileDropzone): you pass `onUpload(file, { onProgress, signal })` and get real per-file progress, cancel, retry, remove, image thumbnails, a `picture` grid, and `accept`, `maxSize` and `maxFiles` checks announced to screen readers. Old props (`onFiles`, `title`, `showList`) still work. New helpers `formatBytes` and `matchesAccept`.

## 0.8.0 (2026-12-21)

- Site: homepage section "Make it yours in one click": eight ready looks (colour plus vibe, light or dark) re-theme a live dashboard and a components view built from the kit; copy the theme CSS or open it in the theme generator.
- Pricing: Pro is now $89 and Extended (up to 10 developers) $249, one-time. Prices come from brand.config.ts everywhere on the site.
- New, Pro: **Restaurant template** (`/templates/restaurant`): menu with sections and dietary filters, online ordering for pickup or delivery with a free-delivery threshold and checkout, table booking with full slots, hours and location.
- New, Pro: **Portfolio template** (`/templates/portfolio`): dark personal site with availability, filterable case studies (problem, what I did, results), services, experience, clients and a contact form with project type and budget.
- New, Pro: **Online courses (LMS) template** (`/templates/lms`): course catalogue with search, popular topics, category and level filters and sort, a course drawer with outcomes, syllabus and enrol, a My learning area with progress and a lesson checklist, teachers, monthly or yearly plans, a teach call and FAQ.
- New, free: `BackToTop`, a button that appears after scrolling and returns to the top. The site uses it on every page.
- Site: template demos keep their own sticky header visible under the demo bar.
- New, Pro: **Real estate template** (`/templates/real-estate`): buy or rent search, bedroom and type filters, sort, saved homes, a grid or map view, a home drawer with pictures, facts and a viewing booker, a mortgage calculator, neighbourhoods, agents, a free valuation form and FAQ. Homes without photos get a drawn illustration of their type (`HomeArt`). All words and homes in one content file.
- Fixed: `PinMap` pin card stays inside the map near the edges. `FxCard` border effects (glowBorder, borderBeam) fill their full height, so cards in a row line up.
- Site: homepage "Parts in. Finished screen out." section, where pieces fly in and snap into a dashboard; template cards in a 3-column grid with aligned links.
- Site: moving between site pages (home, components, docs, theme, charts, proof, builder) no longer reloads the page. The next page's code starts loading when you point at a link; Back and Forward keep your scroll; title and description follow the page. Every URL still has its own HTML for search engines.
- Site: the install page and the homepage copy buttons now use the kit's own `SegmentedControl`, `Checkbox` and `CopyButton`.
- Improved: `SegmentedControl` takes a `label` (its accessible name), and arrow keys, Home and End move between options with the group as one tab stop.
- New, Pro: **App blocks**, second batch of the Blocks library: `AppShellBlock` (sidebar, top nav, sidebar with section tabs; phone menu; sizes to its container), `StatsBlock` (cards, inline, sparkline, progress), `ApiKeysBlock` (create with a one-time secret and copy, last used, revoke with confirm) and `AuditLogBlock` (search, filter by type, paging, CSV download).
- Fixed: testimonial star ratings now use `role="img"` so their label is valid ARIA; this also made CI and the site deploy fail.
- New, Pro: **Blocks library**, first batch: `HeroBlock` (centered, split, signup, minimal), `FeatureBlock` (grid, cards, list, alternating), `CtaBlock` (banner, split, card, newsletter), `TestimonialBlock` (grid, featured, masonry; placeholder quotes that ask for real ones) and `FooterBlock` (columns, simple, newsletter): 17 looks, themed, light and dark, RTL. New "Blocks" tab in the playground.
- New, free: `BuiltWith`, a small "Built with Composa" credit (pill, plain link or floating; shadcn: `built-with`). The site footer uses it.
- `Button` takes `href` (plus `target` and `rel`) and renders a link styled as the button; a disabled link drops its href. The Pricing page now uses it instead of hand-written links.
- CI: size budgets updated for the new files (Analytics includes the chart engine).
- Site: the homepage **compares Composa with a typical component library and building it yourself** (dependencies, charts, finished apps, starter, accessibility report, cost), and shows a **trust row built from real numbers**: automated tests, previews with zero axe issues, the latest release and the 14-day refund (`src/playground/trust.generated.json`, written by `scripts/site-build.mjs`). Dependabot opens weekly grouped update PRs that CI tests.
- New, Pro: **5 apps.** `ProjectsApp` (list grouped by status, drag-or-button board, timeline from start to due; search, person filter, add, tick done, overdue marks), `ContactsApp` (CRM: search, stage tabs, sortable columns, detail pane with stage, activity timeline and notes), `BookingApp` (service, day and free slot, details, confirmation; days off and taken slots disabled; async `onBook`), `AnalyticsApp` (7/30/90 days vs the period before, metric tiles that pick the chart, top pages, sources, countries) and `SupportInbox` (status tabs, priority, reply-by countdowns, replies or internal notes, saved replies, assignment, Ctrl/⌘+Enter). 15 Pro apps now.
- New, free: **8 everyday components** in `components/Basics` (shadcn: `basics`). `ContextMenu` (right-click, long-press, Shift+F10 or the Menu key; stays inside the window), `HoverCard` (hover or focus, with delays), `Collapsible`, `ScrollArea` (thin scrollbars, edge shadows, keyboard focus), `ToggleGroup` (single or multiple, aria-pressed, arrow keys), `RangeSlider` (two native range handles, minimum gap, formatted values), `Kbd` and `Navbar` (row of links on wide screens, menu panel on phones, optional sticky). 138 components now, 130 free.
- Site: **search engines see a page for every URL.** After the build, `scripts/seo-build.mjs` writes an HTML file for each page and each component (`/components/button` and 203 more), with its own title, description, canonical link and a short text summary. The sitemap lists all 226, the site URL is now `https://www.composa.site` (the address the site really answers on), the homepage has product details for search results, and the Components page updates its tab title and canonical link for the open component.
- Site: **clearer pricing.** The Pro card shows 6 highlights with the full list under "See all Pro features", plus a "Try the Pro templates live first" link. The homepage hero says "Free under MIT · Pro one-time price · 14-day refund", the nav "Get Pro" goes to pricing, and the homepage FAQ answers subscription, try-before-buy, refund and client-work questions.
- Site: **requests by email.** Set `RESEND_API_KEY` and `NOTIFY_EMAIL` in Vercel and every new request arrives as an email with the whole request; replying answers the visitor (Reply-To). `/admin` → Settings shows which alerts (email, Telegram, Discord) are on.
- Site: **admin panel at `/admin`** (password `ADMIN_PASSWORD`). Overview: sales and revenue for today, 7 and 30 days from Gumroad, with a revenue chart and the latest sales. Customers: every Gumroad buyer, search by email. Licenses: look up a key (buyer, plan, how often it downloaded starters or exported here), block it on this site or disable it at Gumroad. Components: hide, mark New or Featured, or rewrite the description of any component, and order or hide the homepage "New" cards. Requests and missing blocks in one place. Settings: an announcement bar and a switch to close the request form. Changes go live in about 30 seconds without a deploy (needs the KV store; sales need `GUMROAD_ACCESS_TOKEN`). The old `/admin/missing` and `/admin/requests` links open their section.
- Site API: `/api/admin` and `/api/site` replace `admin-login`, `admin-missing`, `sales-count` and the request admin, leaving 11 functions (Vercel Hobby allows 12). License checks for starters, exports and Page Composer unlocks now refuse keys blocked in the admin and count each use.

- Site: the **Request page is open again**. Requests go to the site's own `/api/request`: checked, limited to 3 a minute per visitor, saved in the KV store and announced on Telegram or Discord. Read and sort them at `/admin/requests` (served by the same `/api/request`, to stay within the 12 functions Vercel Hobby allows) (planned, done, ignored, delete, reply by email). If neither KV nor an alert is set up, the form shows an error instead of losing the request.
- Site: the Components page loads about 830 KB less code at first. The live editor's compiler and the whole library load when the Live tab opens, and each component's source when "Component source" opens.
- Site: the Components page lists every component from a small generated file and loads demos one group at a time (kit, dashboard, pages, effects, apps and so on) when a component from that group opens. No build file is over 500 KB any more. While a group loads, the preview shows a placeholder, with "Try again" if it fails. After adding a component to a `src/playground/*Registry.tsx` file, restart `npm run dev` (or run `npm run site:build`) so the list picks it up.

## 0.7.0 (2026-12-18)

- **Next.js starter (Pro): real login and payments.** Set `AUTH_SECRET` and the demo login becomes Auth.js: GitHub, Google, or email and password on Postgres (emailed codes, reset links, limits on guessing). Set `STRIPE_SECRET_KEY` and the pricing buttons open Stripe Checkout with a 14-day trial; Settings shows the plan and opens Stripe's billing portal; the webhook checks signatures. With no settings it still runs as a demo.
- `CodeEditor`, `FlowEditor` and the code block's copy button have built-in text in all 10 languages (they follow `LocaleProvider`).
- **Urdu removed.** `LocaleProvider` no longer takes `lang="ur"` or `font="nastaliq"`; text falls back to English. Built-in text now comes in 10 languages. PKR, lakh, CNIC, phone and IBAN helpers stay.
- Site: the language menu lists English and Arabic, the languages whose pages are fully translated.
- **Live demo of the Next.js SaaS starter** at `/templates/next-saas`: landing, pricing, auth screens and the protected dashboard, running the starter's own files.
- Site: the Request page and its links are hidden until its form is connected (set `FORM_ENDPOINT` in `brand.config.ts`); before, every request ended in an error.
- **License:** Pro now covers a SaaS that end users pay for; Extended is Pro for up to 10 developers. Full refund within 14 days.
- Pricing: the list shows what ships today (10 dashboard templates and the apps were still under "roadmap"), and each Buy button opens Gumroad with that plan chosen.
- Fixed: the "Pricing & license" menu link opened the components list.

## 0.6.0 (2026-12-16)

- **`CodeEditor` (free):** edit code in a form or settings page: highlighting for 8 languages, line numbers, auto-indent, bracket pairs, comment and move-line shortcuts, and problem markers that jump to their line. No dependencies; a real text field underneath, so undo, paste and phones work. The docs' live editor uses it now. Also `npx composa-kit add code-editor`.
- **`FlowEditor` (Pro):** workflow builder: add steps, drag them, connect outputs to inputs (by dragging, tapping or keyboard), branches, zoom and pan, tidy up, undo and redo. Loops are refused unless you allow them.
- Fixed: on phones, the Components page didn't show the component preview at all.
- **Next.js SaaS starter (Pro):** `npx composa-kit create my-app --template next-saas --license <key>` makes a full App Router app: landing, pricing, four auth screens, a protected dashboard, dark mode and SEO tags, with your project name filled in.
- Fixed in the Next.js starter: after sign-in, a crafted `?next=//other-site` link could send people to another site; dashboard page titles now include the product name; the brand colour is lighter in dark mode. The dashboard template's Customers page no longer shows two search boxes.
- **`Layout.Sider breakpoint`:** the sider collapses by itself below the width you give. A `Menu` inside a collapsed sider shows icons only, and its sub-menus open beside the rail without being cut off.
- **`ui-light` class:** keeps part of a dark page light (colours and `dark:` styles). The light `LandingTheme` uses it, so its text no longer disappears on a dark page.
- Fixed: the closing call-to-action on landing pages: its coloured circle was off-centre, which left white text on a light page.
- Fixed (right-to-left): English headings with animated words keep their word order; the arrow of the slide-fill button no longer covers its label.
- Fixed: a long brand name no longer pushes the button off the landing page header on phones.
- Docs: dark previews use the lighter blue that dark mode ships with, so small blue text is easier to read.
- Fixed on phones (360px): `Row`/`Col` gaps, `Dock`, `MegaMenu` (links scroll, panel is one column), horizontal `Menu` (wraps), `PinInput` with 8 digits, and the kanban, settings and invoice screens no longer make the page scroll sideways. Long words in page, board and settings titles wrap. The hidden data table behind each chart no longer widens the page.
- Fixed: an invalid path in the loading state of charts; links inside closed `PortalSidebar` sections could still be reached with Tab.
- Fixed: the top menu on the Components page overlapped the search box on laptop screens. Links that don't fit now move into a More menu, at any width and in every language. The homepage and generator headers no longer run off the screen on phones, tablets and small laptops.
- Fixed: the live code editor cut off everything after about 19 lines. It now scrolls, the line numbers follow, and the cursor stays in view after a long paste.
- Fixed: `PortalSidebar` logo was off-centre when collapsed.
- **Store and Marketplace templates (Pro):** `/templates/store` is a storefront (announcement bar, search, sale countdown, category tiles, filter and sort, colour swatches, saved items, a cart drawer with quantity, free-shipping progress and subtotal). `/templates/marketplace` is a buy-and-sell marketplace (search hero with popular searches, category grid, live listings with tabs and saved items, verified sellers, how it works for buyers and sellers, an earnings calculator, safety and FAQ). All words, products and prices live in each template's `content.ts`.
- **`DealPipeline` (Pro):** sales pipeline board with stage totals, win chance and weighted forecast; drag deals between stages or use the arrows on a card; long-waiting deals are marked as stuck. The CRM dashboard now has it.
- **Marketplace dashboard (Pro):** `<DashboardTemplate template="marketplace">`: gross sales and commission, sales by category, seller payouts you can pay one by one or all at once, seller applications to approve or decline, and open disputes.
- **Sidebar redesign:** categories have icons and normal-case names, no dividing lines; the open category is tinted and the current page is highlighted in the brand colour.
- **MCP `make_table` and `make_dashboard`:** give your rows and get one typed React file. Columns are detected (money, percent, number, date, yes/no, email, status words as coloured tags), numbers right-aligned and formatted, dates shown in UTC so they don't slip a day. The dashboard totals rows per month or per category, adds KPI cards with change against the previous period and a sparkline, a line or bar chart, a status donut and the table.
- **`npx composa-kit migrate mui [paths] [--write]`:** moves `@mui/material` imports (Button, TextField, Dialog, Alert, Chip, Stack, Tooltip, Drawer, Avatar, Divider, Skeleton, CircularProgress, LinearProgress) to Composa and converts their props; JSX keeps the MUI names. The rest stays on MUI and is listed. Dry run by default.
- **Sidebar:** closed categories take less room, and the category of the open component can be folded too.
- **`PinMap`:** a real map with pins (OpenStreetMap tiles, or your own `tileUrl`). Drag to pan, zoom with the buttons, + / − or Ctrl + scroll (a plain scroll still scrolls the page), arrow keys to pan. Nearby pins join into a bubble with a count; click it to zoom in. Choosing a pin opens a card. Fits all pins by default. Helpers `project`, `unproject`, `fitPins` and `clusterPins` are exported. Text in all 11 languages.
- **`CommandPalette` sub-pages (Pro):** items with `children` open a page of their own with a breadcrumb; Backspace on an empty search or Esc goes back. Search from any page also finds items inside its sub-pages and shows where they live. Results are ranked (starts with, word start, anywhere, then `keywords`).
- Fixed: `@vercel/speed-insights` was listed as a dependency of the package; it is only used by the docs site.
- Registry: install files for the components added since 0.5.0 (media player, spreadsheet, onboarding, cohort chart, tile map and others) are now published under `/r`.
- **Languages everywhere:** the homepage (with a language picker), pricing, docs, theme, compose, request pages and the builders follow the chosen language: Urdu and Arabic by hand, the other languages through the browser's on-device translator. New components (media player, spreadsheet, onboarding, cohort, stories, kanban, calendar) have built-in text in all 11 languages, and previews follow the site language.
- **Sidebar:** category headings fold and unfold; the choice is remembered.
- **New components:** `MediaPlayer` (video/audio, speed, captions, keyboard), `Spreadsheet` (formulas, fill down, paste from Excel; `evalSheet` for your own use), `CohortChart` (retention), `OnboardingChecklist`, and interactive `BeforeAfter`, `Dock` and `StoryViewer`.
- **Builders:** new Theme builder and Landing page builder. Every builder has Undo (Ctrl+Z), Reset and a Download button that saves one ready-to-use file; the dashboard file now carries its own sample data.
- **Homepage:** the New section lists the latest 12 product features. Each vibe now restyles the whole homepage (accent colours, background, corners, card shadows, heading style), and particle backgrounds play in three sections.
- **`Particles` (Pro FX):** canvas background in three styles (drift, constellation, rising sparks). Colour comes from a text-* class; it pauses off screen and stays still under reduced motion.
- **Kanban swimlanes:** `<KanbanBoard swimlanes>` (or the Swimlanes button in the toolbar) shows one row per assignee. Dropping a card in another row reassigns it.
- **Calendar resource view:** `CalendarApp` has a Resources view, one row per room or person for the week. Pass `resources`; events take a `resource`. Drag an event to another row or day to rebook it.
- **Builders tab:** the Form builder and Dashboard builder have their own tab in the playground.
- **Site in every language:** menus, panels, toolbar, code tabs and categories are translated for Arabic, Hindi, Spanish, Portuguese, French, German, Indonesian, Turkish and Chinese. Component descriptions are translated on the device by Chrome's built-in Translator (kept in localStorage); other browsers show English.
- **Site in Urdu:** choosing اردو translates the categories, every component description, the panels, preview toolbar, code tabs and top navigation. Component names, props and code stay in English.
- **Right-to-left (Urdu, Arabic):** every component uses start/end spacing, sides and corners, so inside `dir="rtl"` (or `LocaleProvider lang="ur"`) layouts mirror correctly; arrow and chevron icons flip. Visual tests now include RTL screenshots. On the site, choosing Urdu or Arabic turns the whole page right-to-left with the script font; code stays left-to-right.
- **More charts:** `Gauge` (half-circle meter with coloured bands, a target marker and a needle; read as a meter), `SankeyChart` (flows between stages, link width is the amount; arrow keys read each flow and its share) and `GanttChart` (bars with progress, milestones, dependency arrows, a today line and overdue edges; time-zone safe dates).
- **`VirtualList`:** draws only the rows on screen, so 100,000 items scroll smoothly. Rows may have different heights (measured as they appear, without the view jumping), and `onEndReached` loads the next page.
- **`SignaturePad`:** draw with mouse, finger or pen (pressure changes the line), or type your name instead. Undo, clear, sharp on high-DPI screens, PNG out.
- **`ImageCropper`** and `cropImage()`: drag and zoom a picture under a fixed frame (wheel, slider, or arrow keys and + / -), round frame for avatars; `cropImage` turns the area into a new picture.
- **Figma export:** the theme editor has a Figma option: a Tokens Studio file with Light and Dark themes. Load it in the Tokens Studio plugin and create variables.
- **Bundle size budget:** `npm run size` checks every library file against `size-budget.json` and CI fails when one grows past its budget (table in the job summary). Accept a growth with `npm run size -- --update`.
- Fixed: `Textarea` with `autoResize` measures again when its width changes or it becomes visible.
- **Visual regression tests:** Playwright screenshots every component preview (light, plus dark for charts and dashboards) with a fixed clock and reduced motion, and fails CI when anything looks different. Differences are uploaded as an artifact; run the CI workflow by hand with "update screenshots" to accept a new look. Locally: `npm run visual` and `npm run visual:update`.
- **New charts:** `ScatterChart` (bubbles, colour groups, trend line; the summary reports the correlation), `RadarChart`, `Treemap` (squarified, text colour picked for contrast) and `CandlestickChart` (volume; rising candles hollow, falling solid, so direction reads without colour). All walkable with arrow keys, with a spoken summary and hidden data table. The Crypto dashboard now shows BTC candles.
- Fixed: `Select` can now be named by a label: it takes `id`, `invalid`, `describedBy`, `disabled` and `aria-label`, and announces a listbox. Forms from `make_form` wire it up.

## 0.5.0 (2026-12-11)

- **Pro dashboards:** HR (headcount by team, hiring funnel, time off, employee table with department filter), SaaS billing (MRR with goal line, MRR movement, plans, failed-payment recovery, invoices) and Support desk (created vs solved, channels, busy hours, top agents, ticket queue with SLA).
- **Component pages** show the registry version, what changed last and the full history. Registry items can be marked `"status": "beta"` or `"deprecated"`; the registry build checks the value and that the current version has a changelog entry.
- **`npx composa-kit migrate antd [paths] [--write]`:** moves antd imports to Composa (same names, plus Table → DataTable, Breadcrumb → Breadcrumbs, Rate → Rating), converts Button and Modal props, keeps antd for the rest and lists what to check by hand. Dry run by default.
- **MCP:** `make_form` writes a validated form from a field list (Zod schema or built-in rules; typechecked output), and `make_page` returns a Page Composer link with your sections, brand, headline and colour, ready to edit and export.
- **Design tokens:** the theme editor exports W3C Design Tokens JSON (light, dark and shared, typed) for Tokens Studio, Style Dictionary and Penpot, and imports token files back: our own exactly, others by finding the primary, accent, radius, font and neutral (aliases, rem and DTCG colour objects understood).
- **Starters:** `npx composa-kit create --template react-router` (React Router 7, server rendering) and `--template astro` (Astro 5, Composa as React islands).
- **Forms:** `<Form schema={…}>` validates with Zod, Valibot, ArkType or any Standard Schema (no adapter to install) and passes the parsed values to `onFinish`. `useForm(initial, { schema })` too. `FormItem` takes `error` and `required`, so it works with react-hook-form or server errors.

## 0.4.0 (2026-12-10)

- **Smaller bundles:** the package now ships one file per module, so importing `Button` alone costs about 6 KB instead of the whole kit. Deep imports work too: `composa-kit/components/Button`, `composa-kit/dashboard/Charts`, `composa-kit/utils/cn`. The main entry and `cn` no longer carry `"use client"`, so Server Components can call `cn`.
- **Tabs:** full WAI-ARIA keyboard support: arrow keys (mirrored in RTL), Home / End, roving focus, and tab ↔ panel linking.
- **CI:** GitHub Actions runs typecheck, tests, the site build and the library build on every push and pull request. The proof build now fails in CI on any axe issue, so "0 axe issues" stays true.
- **Render tests:** Button, Switch, Tabs, Accordion, Modal (focus, Escape, scroll lock) and DataTable (sort, search) are mounted in jsdom and driven by clicks and keys.
- **API rate limits** are shared across serverless instances when KV / Upstash is configured (falls back to memory otherwise).
- Fixed: `npm run build` on Windows when the shell reports a lowercase drive letter (two copies of React in the proof build).
- **`npx composa-kit create <folder> [--template vite|next]`:** a ready Vite or Next.js app with Tailwind v4 and Composa wired, and a starter dashboard. Pro: `--template saas --license <key>` (sign-in, dashboard, customers, settings), served by `/api/starter` after the license check. Docs with screenshots at /docs/starters.
- **Charts:** keyboard navigation, generated screen-reader summary and hidden data table, `ComboChart` (bars + lines, second axis), `refLines`, `annotations`, `status` (loading / empty / error), CSV / PNG export, LTTB downsampling (`maxPoints`, smooth at 10,000 points), `formatNumber` with lakh / crore and Urdu digits, RTL-mirrored axes. Six ready chart examples.
- **/proof** now has a Charts section: 16 checks run on every build (focus, spoken summary, live readout, data table, keys, RTL keys, 10k points, lakh) and a live demo of what a screen reader gets.
- **Chart playground** at /charts: paste CSV or JSON, get a chart, its code and an image link. Honest comparison with shadcn/ui charts.
- **/api/chart** returns an SVG chart image for READMEs and docs. **MCP `make_chart`** tool writes chart code from rows.
- **Pages:** pricing, profile, invoice, FAQ, team and timeline now come in 5 variants each; new Contact, Blog and Changelog pages (5 variants each).
- Docs site: 11-language switcher, header fits every width, homepage has no horizontal scroll on phones.

## 0.2.0 (2026-12-04)

- **antd parity:** AutoComplete, Cascader, ColorPicker, Mentions, Transfer, Tree, TreeSelect, Calendar, Carousel, QRCode (built-in encoder), Statistic, Countdown, Timeline, Watermark, Masonry, Splitter, Anchor, Menu, FloatButton (Group, BackTop), Affix, `notification` and Layout (Header, Sider, Content, Footer).
- Playground header: global search (Ctrl K), section links, Resources menu, version and changelog, English/Urdu, RTL and theme switches, GitHub link (`brand.repo`).

Renamed to **Composa** (`composa`).

### Added
- **DataGrid**: 10,000+ rows with virtualised rendering, sort, search, grouping, column resize / reorder / pin, inline editing, selection, bulk delete and CSV export.
- **AI chat kit**: `AiChat` screen plus `PromptInput`, `ChatBubble`, `Markdown`, `StreamingText`, `ThinkingIndicator` and `ToolCallCard`.
- **Next.js starter** in `templates/nextjs`: login, dashboard, deals grid, Claude-powered assistant and settings. The library bundle now starts with `"use client"` for the App Router.
- **Dashboards** tab: six templates (sales, analytics, CRM, ecommerce, projects, crypto) and a standalone **Theme customizer** (5 layouts, 11 presets, scheme, width, topbar, sidebar size, user card).
- **Apps**: Calendar (drag and drop), Chat, Kanban, Email, File manager, Settings, Notifications, Invoice builder.
- **Advanced components**: CommandPalette (⌘K), Lightbox, Tour, CookieBanner, RichTextEditor, MegaMenu.
- **Landing**: separate pages for SaaS, Portfolio, Agency, Ecommerce, Marketplace and Dashboard product.
- **Unique FX**: 20 button effects, 12 toggles, 12 text effects, 8 cards, 8 backgrounds, scroll reveal / parallax / pin / horizontal scroll, and animated auth cards.
- **Pages**: auth (5 modes × 4 layouts), error and status pages, pricing, profile, invoice, FAQ, team, timeline.
- **CLI**: `npx composa add <name>` copies source and its local imports into your project.
- Playground **RTL** preview toggle. The Source tab now covers the FX and landing files.

## 0.1.0
- First release: core components, charts, data table, filters, loaders, overlays, forms and the portal sidebar.
