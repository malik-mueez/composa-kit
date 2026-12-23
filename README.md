# Composa

<a href="https://www.composa.site"><img src="https://www.composa.site/readme/banner.svg" alt="Composa: React UI that looks finished" width="100%"></a>

![npm](https://img.shields.io/npm/v/composa-kit?color=FF6B1A) [![GitHub stars](https://img.shields.io/github/stars/malik-mueez/composa-kit?style=flat&color=FF6B1A&label=GitHub%20stars)](https://github.com/malik-mueez/composa-kit) ![0 runtime deps](https://img.shields.io/badge/runtime%20deps-0-10b981) ![0 axe issues](https://img.shields.io/badge/axe%20issues-0-10b981) ![Tailwind v4](https://img.shields.io/badge/Tailwind-v4-38bdf8) ![MCP](https://img.shields.io/badge/MCP-ready-8b5cf6)

**Free React + Tailwind components for dashboards and web apps.** Forms, tables, charts, overlays, navigation and loaders, themed with CSS variables, in light and dark. No runtime dependencies besides React.

Live playground with every component: https://www.composa.site

## Install

```bash
npm i composa-kit
```

Requires React 18 or newer.

## Use

**Without Tailwind:** import the compiled stylesheet once.

```tsx
import "composa-kit/styles.css";
import { Button, StatCard, DataTable } from "composa-kit";

export default function App() {
  return <Button variant="primary">Save</Button>;
}
```

**With Tailwind v4:** copy the source instead and let your own Tailwind build the styles.

```bash
npx composa-kit init            # adds theme.css and utils/cn.ts
npx composa-kit add Button DataTable Charts
npx composa-kit list            # everything you can add
```

Files land in `src/composa` (change it with `--dir`). Then import `theme.css` once after Tailwind:

```css
@import "tailwindcss";
@import "./composa/theme.css";
```

**Next.js App Router:** the bundle is marked `"use client"`, so you can import components from server pages.

## Start a new app

```bash
npx composa-kit create my-app                  # Vite
npx composa-kit create my-app --template next  # Next.js
npx composa-kit create my-app --template react-router  # React Router 7
npx composa-kit create my-app --template astro  # Astro 5
```

Pro: `--template saas --license <key>` (sign-in, dashboard, customers, settings). Screenshots: https://www.composa.site/docs/starters

## Use with AI assistants

Run the MCP server so Claude, Cursor or Copilot can read Composa docs and source:

```bash
claude mcp add composa -- npx -y composa-kit mcp
```

Cursor and VS Code: add a server with command `npx` and args `["-y", "composa-kit", "mcp"]`. Without MCP, use https://www.composa.site/llms.txt. Ask it to *"make a chart of this CSV"* and the `make_chart` tool writes the code. `make_form` writes a validated form from a field list, `make_table` and `make_dashboard` turn your rows into a formatted table or a whole dashboard, and `make_page` opens a landing page in the Page Composer.

## Charts

Line, area, bar, combo (second axis), donut, sparkline, heatmap and funnel in plain SVG. Every chart is keyboard navigable, reads a summary to screen readers, carries a hidden data table, mirrors in RTL, and takes `refLines`, `annotations`, `status` (loading / empty / error), `exportable` (CSV / PNG) and `maxPoints` (LTTB downsampling for 10k+ points). `formatNumber(n, { lakh: true, digits: "arabext" })` formats lakh / crore and Persian digits. Paste your data at https://www.composa.site/charts.

## Components

| Area | Components |
|---|---|
| Basics | Button, Badge, Card, Input, Alert, Avatar, Switch, Tabs, Tag, Image, List |
| Typography & layout | Typography (Title, Text, Paragraph, Link), Flex, Space, Row, Col, Divider, Layout |
| Forms | Form, FormItem, useForm, Checkbox, RadioGroup, Textarea, NumberInput, Slider, Rating, FileDropzone, TagInput, PinInput, DatePicker, TimePicker, AutoComplete, Cascader, ColorPicker, Mentions, Transfer, Tree, TreeSelect |
| Filters | SearchInput, Select, MultiSelect, SegmentedControl, StatusTabs, DateRangePicker, FilterChips, FilterBar |
| Data | DataTable, Pagination, Descriptions, Statistic, Countdown, Timeline, Calendar, QRCode |
| Charts | LineChart, AreaChart, BarChart, DonutChart, Sparkline, ProgressRing, Heatmap, FunnelChart |
| Dashboard widgets | StatCard, TrendBadge, AnimatedNumber, Widget, PageHeader, SectionHeader, StatusTag, QuickActions, ActivityFeed, ProgressList, EmptyState, Result, Accordion |
| Navigation | Sidebar, PortalSidebar, Topbar, Breadcrumbs, Stepper, Menu, Anchor, Affix, FloatButton |
| Overlays | Modal, Drawer, Popover, Tooltip, DropdownMenu, Popconfirm |
| Feedback | ToastProvider / useToast, message, notification, Spinner, ProgressBar, TopLoader, LoadingOverlay, Skeleton loaders |
| Other | Carousel, Watermark, Masonry, Splitter, Icon, ThemeToggle, ConfigProvider |

antd-style aliases are exported too (`Steps`, `Empty`, `Collapse`, `Spin`, `Progress`, `Dropdown`, `Segmented`, `InputNumber`, `Upload`), so code moving over from antd keeps familiar names.

## Theming

Every component reads CSS variables from `theme.css`. Override them anywhere:

```css
:root {
  --ui-primary: #2563eb;
  --ui-radius: 0.5rem;
}
```

Dark mode turns on when an ancestor has the `dark` class (`<html class="dark">`), or use `ThemeToggle` / `useTheme()`.

## Composa Pro

Pro adds ready-made screens on top of this core: a 10,000-row DataGrid, advanced components (command palette, rich text editor, product tour, lightbox, mega menu, cookie banner), six dashboard templates and a theme customizer, apps (calendar, chat, kanban, email, file manager, invoice builder), an AI chat kit, auth, pricing, status, profile, invoice, FAQ, team, timeline, contact, blog and changelog pages (5 variants each), landing page templates, creative motion effects, and a Next.js starter. Preview them in the playground: https://www.composa.site

**[See Pro pricing](https://www.composa.site/#pricing)**

## License

The code in this repository is free under the [MIT License](LICENSE). See [CHANGELOG.md](CHANGELOG.md) for releases.
