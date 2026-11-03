# Egora — Complete Design & Functional Specification

> **What this document is.** A complete handover of the Egora front-end as it is built today. It covers the design guidelines (the rules behind every visual decision), the layout and structure of every page type, every shared component, every screen with its fields, buttons, messages and rules, and the mock data behind it. Someone who has never seen the app should be able to bring their own work in line with it, or rebuild a visually and functionally identical copy, from this file alone.
>
> **How to use it.** Read §2 (Design guidelines) first: it explains *why* things look and behave the way they do. §3–§11 describe the system (tokens, versions, shell, components, behaviours, routes, page patterns). §12–§20 describe each screen. §21–§24 cover data, code conventions, things that were deliberately removed and a checklist. Wherever this document gives a pixel value, colour, label, route or message, it is copied from the working code — match it exactly rather than "improving" it.
>
> **Scope.** Everything in the app is covered **except Deal Capture** (Operation → Deal Capture), which is intentionally left out of this document.
>
> **Last verified against the source on 2026-10-26.** This revision adds the **Administration** module (§19), the **Version 1 master/detail view** on every Static Data module, **Recycle** wording (replacing Delete), **Pull Countries** and **Pull Legal Entity**, the redesigned **Currency Pairs**, **Legal Entity** and **Trading Book** screens, the in-app **Not found** page and all related component changes. A full change list is in §23.

---

## Table of contents

**Part A — Design**
1. [Product overview](#1-product-overview)
2. [Design guidelines](#2-design-guidelines)
3. [App versions (Version 1, 1.1, 2)](#3-app-versions-version-1-11-2)
4. [Design tokens & global styling](#4-design-tokens--global-styling)

**Part B — Structure & system**
5. [Layout shell: sidebar, sub-panel, top bar](#5-layout-shell-sidebar-sub-panel-top-bar)
6. [Shared component library](#6-shared-component-library)
7. [Cross-cutting behaviours](#7-cross-cutting-behaviours)
8. [Routes & navigation map](#8-routes--navigation-map)
9. [Authentication screens](#9-authentication-screens)
10. [Home](#10-home)
11. [Standard page anatomy: List → Form → Details](#11-standard-page-anatomy-list--form--details)

**Part C — Screens & functionality**
12. [Static Data → Account](#12-static-data--account)
13. [Static Data → Country](#13-static-data--country)
14. [Static Data → Currency (Currency Definition & Currency Pairs)](#14-static-data--currency-currency-definition--currency-pairs)
15. [Static Data → Holiday Calendar](#15-static-data--holiday-calendar)
16. [Static Data → Legal Entity (Legal Entity, Additional Information, Contact)](#16-static-data--legal-entity)
17. [Static Data → Trading Book](#17-static-data--trading-book)
18. [Static Data → Domain Data](#18-static-data--domain-data)
19. [Administration (Roles, Users, Authorities, Policies, Audits)](#19-administration)
20. [Placeholder & Not found pages](#20-placeholder--not-found-pages)

**Part D — Data, code & reference**
21. [Mock data layer & seed data](#21-mock-data-layer--seed-data)
22. [Tech stack, project layout, conventions](#22-tech-stack-project-layout-conventions)
23. [Things deliberately removed, known quirks & change log](#23-things-deliberately-removed-known-quirks--change-log)
24. [Replication checklist](#24-replication-checklist)

---

## 1. Product overview

Egora is a **Treasury Management System** for banks and financial institutions. Staff record deals done externally (CBN, counterparty banks) — T-bills, bonds, commercial paper, FX, fixed deposits / SDF, collateral — and the system tracks lifecycle, interest, day-count and maturities. The tenant shown in the UI is **Meristem** (type "Securities"). The signed-in user is **Pamela Ogochukwu**, role **Administrator**.

What exists today:

* A **sign-in flow** (email + 6-digit code, or SSO → username/password).
* A **Home** dashboard (KPI cards, "My Deals" table, "Workflow" queue tabs, two empty-state panels).
* A fully built **Static Data** area (reference data) with seven categories: **Account, Country, Currency, Domain Data, Holiday Calendar, Legal Entity, Trading Book**. Each follows a *List → Form → Details* pattern; most use **maker-checker approval** (a second user must approve creates, edits and deactivations). Account, Country and Legal Entity can also **pull** records from an external source (core banking / the ISO 3166 reference).
* A fully built **Administration** area: **Roles** (with authority configuration), **Users**, **Authorities**, **Policies** and **Audits**. Every administration change is *staged* first and then submitted for approval in one batch.
* Placeholder screens for every other sidebar item (Dashboard, Configuration, Batch Operations, the Operation items, Insights, Administration › Applications) and an in-app **Not found** page.

There is **no backend**. All data is an in-memory mock layer that resets on page reload.

---

## 2. Design guidelines

This section is the rulebook. Everything later in the document is an application of these rules. When a new screen or component is needed, it should be designed from these rules — and when a rule and a screen disagree, the screen is wrong.

### 2.1 Design principles

1. **One style per component type — no variants.** There is exactly one tab style, one table toolbar, one filter dropdown, one status pill, one empty state, one icon stroke. If a screen seems to need a different look, change the shared component *everywhere* instead of adding a per-screen variant. (Example: the user rejected a pill-style tab row next to the underline tabs; status filtering is always a dropdown, never All/Active/Inactive tabs.)
2. **Reuse before inventing.** Every new screen starts from the existing page patterns (§11) and components (§6). A new module with approval reuses `createApprovalStore` + `ApprovalBanner`; a new reference field reuses `LookupField`; arbitrary name/value facts reuse `KeyValueEditor`.
3. **Calm, flat, data-first.** White cards on a light grey canvas, no gradients on banners, no illustrations, no watermark icons, no dotted textures (the sign-in brand panel is the only exception). Contrast comes from white-on-grey, not borders and shadows. Colour is reserved for meaning (brand, status, warnings).
4. **Dense but readable.** Treasury users scan many rows. Tables size columns to their content, never scroll horizontally on standard list pages at 1440px, and keep 13px text with 48px rows. Wide tables use the `compact` density.
5. **Every state is designed.** Each list has a "no records yet" and a "no matches" empty state; each form shows errors only after a field is touched; each action that is blocked is disabled *with a tooltip that says why*; each pending change is visible on the record.
6. **Make governance visible.** Maker-checker approval is part of the UI, not hidden: pending changes show a banner with old → new values, the maker can't approve their own change, rejections carry a reason, and every change appears in an Activity timeline.
7. **Destructive actions are explained and reversible where possible.** Removing a record is called **Recycle** (never "Delete"). Records that are in use can't be recycled — the dialog explains where they are used and offers **Deactivate instead**. Every destructive confirmation states "This can’t be undone."
8. **No stray scrollbars.** The page scrollbar and every inner scroller (sidebar, lists, drawers, tab bars) hide their scrollbars while still scrolling. Never introduce a visible scrollbar.
9. **Version 1 is the baseline.** The app ships three visual versions (§3). All new design work targets **Version 1** unless a task says otherwise.
10. **Speed of use.** Keyboard shortcuts exist where they save time: Tab-to-fill sample data on create forms, Enter to search, double-click to pick in lookups, Esc to close any overlay.

### 2.2 Colour usage

Tokens are listed in §4.1. How to use them:

| Role | Token(s) | Use for | Don't use for |
|---|---|---|---|
| Brand / primary action | `--purple-600` | Primary buttons, active tab underline, active toggles, checkbox accent, active pagination page | Large backgrounds |
| Brand text / links | `--purple-700` | Links, active nav text, code chips, record tags, icons in tinted tiles | Body copy |
| Brand tints | `--purple-100`, `--purple-50` | Selected/active backgrounds (nav, current list row), hover backgrounds, count chips, icon tiles, active filter chips | Text |
| Text | `--ink` (primary), `--ink-2` (labels, secondary), `--ink-3` (captions, meta, placeholders-ish) | All text | — |
| Lines | `--line` | Borders, dividers, input borders | — |
| Canvas | `--bg-canvas` `#f7f8fa` | The authenticated app background only | Sign-in screens (they are white) |
| Status tones | `green`, `blue`, `amber`, `red`, `slate` (+ purple) `*-bg` / `*-ink` pairs | Pills, callouts, tags, icon tiles, fact-card icons | Decoration |

**The tone system** (used identically by pills, callouts, tags and icon tiles):
* **Green** = success / active / live (Active, Enabled, Settled, Completed).
* **Blue** = informational / neutral progress (Submitted, Matured).
* **Amber** = warning / waiting (Pending, Pending approval, In review, Pending KYC).
* **Red** = danger / rejected / blocked / staged for removal.
* **Slate** = neutral / inactive / retired / deprecated (and any unknown value).
* **Purple** = brand highlight (Approved, Unsaved, Staged).

Colour is never the only signal: a status pill always has a dot **and** a text label; errors always have a message.

### 2.3 Typography

* **Euclid Circular A** (400/500/600) for everything in the app — body, headings, numbers. **Fraunces** (serif) appears only on the sign-in brand headline, the tenant initial in the sidebar, and the `StatCard` numerals on the sign-in panel. Never use Fraunces in the authenticated app (that's why details pages use `FactCards`, not `StatCard`).
* Type scale used in the app:

| Element | Size / weight |
|---|---|
| Auth card title | 32px / 600 |
| Page title | **21px / 700**, letter-spacing −0.01em (v1.1: 22px; v2: 18px) |
| Record hero title | 19px / 700 |
| Drawer title | 18px / 600 |
| Panel title, empty-state title | 16px / 700 (panel), 16px / 600 (empty state, modal) |
| Body copy | 13.5–14.5px |
| Field label | 13.5px / 500, `--ink-2` |
| Input text | 14.5px |
| Table text | 13px (compact 12.5px); header 12px / 700 |
| Section & detail-field labels | **11px / 600, UPPERCASE, letter-spacing 0.08em, `--ink-3`** |
| Captions, meta, helper lines | 12–12.5px, `--ink-3` |

* All numbers in tables, amounts, IDs and dates use **tabular numerals** (`.num`).
* Uppercase is reserved for small section labels, detail-field labels, sub-panel group names and a few chips — never for headings or buttons.
* Sentence case for every title, label and button ("New currency pair", not "New Currency Pair") — with the exception of a few screen titles copied exactly from the spec (e.g. "Create System Role", "Manage Users").

### 2.4 Spacing, sizing & layout grid

* Spacing steps used throughout: **2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 40** px. Gaps between page blocks are **14px** on module pages (24px on Home and placeholders); gaps inside details pages are **20px** (14px in the Version 1 master/detail right column).
* Page content is centred with a **max width of 1800px**; content padding `24px 24px 48px` (16px gutters under 900px).
* Control heights: **36px** text inputs, **38px** inline buttons / icon buttons / search / filter chips, **32px** small buttons (`.btn--sm`), **48px** full-width (block) buttons on sign-in, **48px** table rows (38px in v2).
* Shell sizes: sidebar **224px** (76px collapsed rail), sub-panel **200px** (44px folded), top bar **64px**.
* Forms: centred card max **920px** (full width in the balanced layout and in v2). Details pages: main column + **320px** sticky side column (v1.1/v2), or **280px** mini list + main column (Version 1).

### 2.5 Shape & elevation

* **Radii:** 14px cards / panels / banners / form card; 12px fact cards, tiles, callouts; 8–10px inputs, buttons, menus, chips; 999px pills, count chips, tags.
* **Flat cards on the canvas have no border and no shadow** (`Panel`, `KpiCard`, `RecordHero`, the mini list, the Domain Data header). Don't add a border to compensate. *Exceptions with a 1px `--line` border:* plain `FactCards`, `LinkTile`, `ToggleField`, the form card, `.dm-left`, `.dm-add`, lookup/reference-list groups, the dashed `KeyValueEditor` add button, toast/success cards.
* **Overlays do have shadows**: menus, dropdowns, toasts, column picker, lookup sheet (≈ `0 12px 32px rgba(27,27,31,0.12)`); modals heavier (`0 24px 60px rgba(27,27,31,0.2)`).
* **Focus:** inputs get a `--purple-500` border + `0 0 0 3px --purple-100` ring; icon buttons a `0 0 0 3px --purple-200` ring.

### 2.6 Iconography

* **Lucide only** (`lucide-react`) — never mix icon sets.
* Chrome icons (sidebar, top bar, drawers) use `ICON` (20px) / `ICON_SM` (16px) with **stroke 1.6 and `absoluteStrokeWidth`**, so stroke weight is identical at every size.
* In-content icons are 14–18px; tab icons 15px / stroke 1.8; fact-card icons 15px / stroke 1.5 in a 32px tinted tile; record-hero icons in a 44px purple-50 tile; empty-state icons 22px purple-600 in a 48px purple-50 tile.
* Icons always pair with a label, or carry an `aria-label` + tooltip when they stand alone (icon buttons).

### 2.7 Which component to use

| You need… | Use | Never |
|---|---|---|
| To show a record's status | `StatusPill` (dot + text, tone map §6.1) | Coloured text alone |
| To filter a table | `TableToolbar` → `SearchField` + `FilterSelect` "Label: Value ▾" chips (+ `DateRangeFilter` for dates) | Status tab rows |
| To switch views of the same thing | `Tabs` (underline style) | Pill/segmented tabs (only exceptions: the Domain Data tree filter and the Audit activity filter) |
| To jump around a long page | `SectionNav` (scroll guide; tabs never swap content) | Tabs that hide content |
| To pick a reference record | `LookupField` (read-only input + "+" opening a pop-up from the top) | A plain dropdown of records |
| To capture arbitrary name/value facts | `KeyValueEditor` | A grid of predefined attribute dropdowns |
| To confirm an action | `ConfirmDialog` (danger or primary tone) | Browser `confirm()` |
| To ask for a reason | `Modal` with a required Reason textarea | — |
| Short feedback after an action | Plain `Toast` (bottom-right, 3.2 s) | A modal |
| Feedback after a pull / import | Rich toast (top-centre, titled, 6.5 s) | — |
| Feedback after creating a record | `SuccessDialog` (animated check, "View record →") | A toast alone |
| A warning, info note or error block | `Callout` (info / warning / success / danger) | Custom coloured boxes |
| An empty table or page | `EmptyState` (icon tile + title + one sentence + optional button) | Illustrations |
| A pending approval | `ApprovalBanner` | — |
| A record's history | `ActivityTimeline` (or `AuditActivity` for audit rows) | — |
| Key facts at the top of a record | `RecordHero` + `FactCards` | `StatCard` (serif) |

### 2.8 Interaction states

* **Hover:** purple-50 backgrounds on nav items, menu items, list rows and ghost buttons; `#faf8fd` on table rows; primary buttons darken to purple-700.
* **Active / current:** purple-100 background + purple-700 600 text (sidebar), white pill with a 3px purple left tab (sub-panel), purple-50 + 3px purple left bar (mini list / record picker current row), purple-600 2px underline (tabs), purple-600 filled square (current page in pagination).
* **Disabled:** primary buttons turn purple-200; other buttons and menu items drop to 40–50% opacity. **A disabled control always carries a tooltip with the reason** (e.g. "A change is waiting for approval").
* **Errors:** red-tinted border (`#f0b4b4`) + 12px red message under the field, shown only after the field was touched or the form submitted. A folded form section that contains an error re-opens itself.
* **Loading:** the pull pop-ups show a spinner + "Fetching from core banking…" + five shimmering skeleton bars, then a progress ring with named steps while saving. Buttons read "Searching…" while busy.
* **Pending approval:** status pill "Pending approval", amber `ApprovalBanner`, Edit and Deactivate disabled with a reason.
* **Staged (Administration):** purple "Staged" pill, a purple staged-changes bar at the top of every admin page, and an info callout on the record.

### 2.9 Content & voice

* **Plain, short, specific.** Titles name the thing ("New country", "Edit NG"). Descriptions are one sentence.
* **Buttons are verbs:** "Submit for approval", "Save", "Recycle account", "Deactivate instead", "Pull for <customer>". Use **"Submit for approval"** whenever a second user must approve; use **"Save"** where changes apply directly.
* **"Recycle", never "Delete".** Recycle = remove a record (kept for audit in Administration). Deactivate = hide it from pick-lists but keep it on existing records.
* **Toasts are short, past tense, name the record in curly quotes:** "“Nigeria” recycled", "Deactivation of Nigeria submitted for approval", "Exported 12 accounts", "No changes to submit".
* **Destructive confirmations always end with "This can’t be undone."**
* **Disabled reasons explain the fix:** "Save this role first, then copy it.", "Staged for recycle — undo it in the staged changes bar first."
* **Placeholders are examples:** "e.g. Nigeria", "e.g. 0000012526". **No helper text under fields** (components ignore `hint`); the only exception is Administration, whose pages render their own short hints.
* **Empty values show "—".** Booleans show **Yes / No**.
* **Dates:** tables use `dd Mon yyyy` or `dd/mm/yyyy` depending on the module; timelines and banners use "Oct 7, 2026 · 9:12 am"; the business date uses "26 Oct 2026"; audit times are UTC "2026-10-16 15:04:22".
* Typographic quotes and apostrophes (“ ” ’) and the ellipsis "…" are used in every message.

### 2.10 Motion

* Short and functional: menus `.12s`, sub-panel `.22s`, drawers `.28s cubic-bezier(.32,.72,0,1)`, lookup sheet `.3s`, rich toast drop-in `.5s` with slight overshoot.
* Celebration motion only on success: the `SuccessDialog` check draws itself with rings and a one-shot confetti burst; the rich toast tick draws and pulses.
* **Everything respects `prefers-reduced-motion`** (animations off, ticks shown drawn, smooth scroll becomes instant).

### 2.11 Accessibility

* Every icon-only button has an `aria-label` and a `title` tooltip.
* Focus is always visible (purple rings); modals move focus to their first field/button; drawers focus their close button.
* Menus, filter dropdowns and lookups are keyboard-operable (↑/↓, Enter, Esc). Esc closes the topmost overlay only.
* Status is never conveyed by colour alone.
* Sidebar parents carry `aria-expanded` / `aria-haspopup`; the active link carries `aria-current="page"`.

### 2.12 Responsive behaviour

| Breakpoint | What changes |
|---|---|
| ≤ 1500px | "Business date" word hides in the top bar |
| ≤ 1100px | Business-date chip hides; details pages drop to one column (side column / mini list stack); fact cards go to 2 per row; Home split row stacks |
| ≤ 900px | Sidebar becomes an off-canvas drawer opened by a hamburger; content padding 16px |
| ≤ 760px | Form sections become single-column; callout actions wrap below |
| ≤ 640px | Top bar shows avatar only; only the last two breadcrumbs show; inline-edit grids go single-column |

### 2.13 Do / don't summary

**Do:** reuse shared components · keep cards flat on the canvas · put status in a `StatusPill` · filter with dropdown chips · use `LookupField` for references · explain every disabled control · say "Recycle" · show errors after touch · design both empty states · respect reduced motion.

**Don't:** create per-screen variants · add borders/shadows to flat cards · use gradients, watermarks or illustrations · add All/Active/Inactive tabs · add helper text under fields · use Fraunces in the app · show a visible scrollbar · use a slide-out drawer to view a record (always a normal page) · persist sidebar collapse, sidebar theme or app version across reloads.

---

## 3. App versions (Version 1, 1.1, 2)

Three visual variants, switched at runtime from the **account menu → Versions** (a checkmark marks the current one). The choice **lasts for the current page load only**: a reload always returns to Version 1. `state/appVersion.js` clears the old `localStorage` key `egora.appVersion`, and `Sidebar.jsx` clears the old `egora.sidebarTheme`. Switching version closes any open sidebar sub-panel.

| Version | Class on `.app` | Character |
|---|---|---|
| **Version 1 ("v1")** — default | none | The baseline described throughout this document unless a section says otherwise. **Version 1 only:** (a) the **Account** module (§12A: S/N table, Pull Account, master/detail view, inline edit); (b) the **master/detail details pages with inline editing** for Country, Currency, Currency Pair, Holiday Calendar, Legal Entity and Trading Book (§11.4) — each `*DetailsPage` renders `…DetailsV1` in v1 and `…DetailsLegacy` otherwise; (c) the **compact pagination** with an ellipsis (§6.4). |
| **Version 1.1 ("v11")** | `.app--v11` | v1 with less text and a tighter rhythm (details below). Still uses the older **Account Definition** screens (§12B), the original details pages (`RecordNav`/`RecordPicker`, `SectionNav`, sticky side column, §11.3) and the full page-number list in pagination. |
| **Version 2 ("v2")** | `.app--v2` | Dense alternate layout. The whole app is zoomed 1.05 on top of the global zoom. Forms become compact side-by-side cards, with the Cancel/Submit buttons moved into a sticky page header. Each category's tab row moves into a shared sticky strip under the top bar. Tables and inputs are smaller. Uses the original details pages like v1.1. The balanced-layout toggle (§7.8) is absent. |

**v1.1 overrides (`styles/v11.css`)** — effective rules: `.app__content` padding `18px 24px 36px`; page wrapper `gap: 16px`; the description line under page titles is hidden (`.page-header__subtitle--text`, i.e. only string subtitles); page title 22px (instead of 21px) and `align-items: center`; `.panel__head` padding `14px 20px`; `.table-toolbar` padding `12px 16px`; `.form-section` padding `22px 24px`. (The file also contains rules for a retired "Static Data landing page" — `.static-data*`, `.vtabs*`, `.feature-card--dense`; they match nothing today and can be omitted.)

**v2 overrides (`styles/v2.css`)** — the important ones:

* `.app__content` padding `12px 20px 28px`; blocks `gap: 12px`.
* **`CategoryTabs`** (rendered by `AppLayout` above the routed page): sticky at `top: 64px`, white, bottom border; tabs padding `11px 12px`, 13.5px. Only shown when the current route is a list page of a category with ≥ 2 tables. In v1/v1.1 the same tabs are rendered inside the page by `GroupSection`.
* Page header: title 18px, back button 28px, description hidden, `.btn--inline` 34px high / 13px font.
* Toolbar/table density: search 32px high; filter chips 30px high 12.5px; table `th` padding `7px 10px` 11.5px, `td` height 38px padding `5px 10px` 12.5px; pagination padding `8px 16px`, page buttons 28px, rows-per-page chip 28px high.
* **Forms**: `.form-layout` has no 920px cap; the outer card loses border/radius/background; field labels 12px; inputs 32px high / 12.5px; textarea min 52px; helper notes and the "Fields marked * are required" note are hidden; the sticky footer is replaced by buttons portalled into the page header's `.page-header__slot` (a header containing buttons becomes sticky at `top: 64px`, white, 28px-high 12px buttons). Sections render as compact cards (see `FormSection`, §6.5) arranged by `row`/`col` props.
* Whole app zoom: `.app.app--v2 { zoom: 1.05 }` (min-height compensated); the sidebar and sub-panel counter-zoom (`zoom: calc(1/1.05)`) and `.app__main` margin-left is divided by 1.05, so the sidebar keeps its v1 size.
* Calendar form panes (`.cal-pane`) become bordered cards with a tinted `#f6f4fb` header; `day-grid` becomes 2 columns; lookup `+`/`×` buttons shrink to 24px.
* Details pages: tighter gaps (12px). Account Definition details use a 3-column layout (§12B.4).

---

## 4. Design tokens & global styling

All tokens are CSS custom properties on `:root` in `src/styles/global.css`.

### 4.1 Colour

```css
--purple-900: #3d2260;  /* dark sidebar theme */
--purple-700: #643a93;  /* primary brand purple — links, active nav, headings accents */
--purple-600: #7547ad;  /* primary button, active tab underline, active toggles */
--purple-500: #7f52b5;  /* focus border */
--purple-200: #d9c8ee;  /* subtle borders on hover, disabled primary button */
--purple-100: #efe6fa;  /* selected background, focus ring fill, count chips */
--purple-50:  #faf7fe;  /* hover background, soft tiles */

--ink:   #1b1b1f;  /* primary text */
--ink-2: #38383f;  /* secondary text (labels, nav links) */
--ink-3: #57575f;  /* muted text (captions, meta, placeholders) */
--line:  #dcdae2;  /* borders, dividers */
--green: #1f9d55;

--bg-canvas: #f7f8fa;   /* authenticated app shell background */

--green-bg: #e7f6ee;  --green-ink: #157a43;
--blue-bg:  #e8f0fe;  --blue-ink:  #2457c5;
--amber-bg: #fff4e0;  --amber-ink: #a35f00;
--red-bg:   #fdecec;  --red-ink:   #c62828;
--slate-bg: #f1f1f4;
```

The `*-bg` / `*-ink` pairs are the **status/tone system** (§2.2).

Other recurring literals: placeholder text `#7b7b87`; read-only/disabled field background `#f8f8fa`; table header background `#f3f2f6`; table row hover `#faf8fd`; row divider `#e9e7ee` (table) / `#f2f1f5` (lists, detail fields); red dot `#e5484d`; error border `#f0b4b4`; hover border `#d4d2dc`; tint panel `#fcfbfe`; soft purple wash `#f7f3fd` (sub-panel); v2 card header / checklist header `#f6f4fb`; tenant green `#1f5c3a`.

### 4.2 Typography

```css
--font-body:    'Euclid Circular A', system-ui, -apple-system, 'Segoe UI', sans-serif;
--font-display: 'Fraunces', Georgia, serif;
```

* Scale: see §2.3.
* `html`/`body`/`#root` height 100%, margin 0. `-webkit-font-smoothing: antialiased`, `text-rendering: optimizeLegibility`. `button, input, select, textarea { font: inherit; color: inherit }`.
* Helper classes: `.num` (tabular numerals), `.muted` (`--ink-3`), `.sr-only`, `.cell-link` (500, ink, underline-on-hover purple), `.code-link` (small bordered purple code chip: 12.5px/600, `padding 2px 7px`, border `#e6e1ef`, radius 6, white bg, purple-700 text; hover purple-200 border, purple-50 bg), `.attr-table` (simple two-column key/value table, 13.5px, row dividers `#f2f1f5`, uppercase 11px header).

### 4.3 Global behaviours

* **`html { zoom: 1.05 }`** — the whole UI renders 5% larger. In v2 an additional 1.05 is applied to `.app` only.
* **The native page scrollbar is hidden** (`scrollbar-width: none` + `::-webkit-scrollbar { display: none }`); scrolling still works. Sidebar nav, sub-panel list, side detail column, mini lists, drawer bodies, lookup bodies, tab bars etc. also hide their scrollbars. Tab bars use an inset box-shadow instead of a border so the active underline doesn't create a scrollbar.
* `body` background is white (sign-in screens are white); only `.app` sets `--bg-canvas`.
* Shared layout classes in `global.css`: `.detail-cols` (main + 320px side), `.detail-cols__side` (sticky, `top: 88px`, max-height `calc(100vh − 112px)`; `top: 124px` / `− 148px` when a `SectionNav` is present), `.detail-body` (flex column, gap 20), `.menu__trigger.page-more` (the 38px "⋯" header button).

### 4.4 Shape & elevation rules

1. Canvas `#f7f8fa`, not white, on the authenticated shell.
2. **Cards sitting flat on the canvas have no border and no shadow** — `Panel`, `KpiCard`, `StatCard`, `RecordHero`, icon `FactCards`, mini lists, the Domain Data header (`.dm-head`). *Exceptions that carry a 1px `--line` border:* plain `FactCards` (12px radius), `LinkTile`, `ToggleField`, the form card (`.form-layout__card`), `.dm-left`, `.dm-add`, the lookup/ref-list groups, `KeyValueEditor` add button (dashed), the success/toast cards.
3. No decorative chrome: no gradients on banners, no watermark illustrations, no dotted textures (the sign-in brand panel is the only place with a dotted texture and animated network graphic).
4. **Radii:** 14px cards/panels/banners/form card; 8–10px inputs/buttons/menus/chips; 12px fact cards, tiles, callouts; 999px for pills, count chips, tags.
5. Overlays (`Modal`, `Drawer`, `Menu`, `FilterSelect` list, `Toast`, `ColumnPicker`, lookup sheet, success card) **do** have drop shadows (≈ `0 12px 32px rgba(27,27,31,0.12)`; heavier for modals `0 24px 60px rgba(27,27,31,0.2)`).
6. Interactive focus: inputs `border-color: --purple-500` + `0 0 0 3px --purple-100` ring; icon buttons `0 0 0 3px --purple-200`.

### 4.5 Spacing & sizing

* Page content wrapper max-width **1800px**, centred (`margin: 0 auto`); `.app__content` padding `24px var(--content-pad) 48px` (`--content-pad: 24px`; under 900px the padding is `20px 16px 40px` with `--content-pad: 16px`).
* Module page wrappers (`.acct-page`, `.country-page`, `.ccy-page`, `.holiday-page`, `.le-page`, `.tb-page`, `.dm-page`, `.section-page`, `.admin-page`) are `display:flex; flex-direction:column; gap:14px`. Home and placeholder use `gap:24px`.
* Standard field input height **36px** (`.field__input`); radius 8; padding 0 12px. Lookup-field input reserves 74px right padding for its `×` and `+` buttons.
* Small buttons (`.btn--sm`, scoped to `.country-page`, `.acct-page` and `.admin-page`): 32px high, padding `0 12px`, gap 6, 12.5px, 14px icons.
* Create/edit form card: centred, `max-width: 920px`.
* Sidebar: 224px expanded, 76px collapsed rail; sub-panel 200px (44px when folded); top bar 64px.


---

## 5. Layout shell: sidebar, sub-panel, top bar

```
┌────────────┬──────────────────────────────────────────────────────┐
│            │ Topbar 64px, sticky, white: breadcrumbs ←→ utilities │
│  Sidebar   ├──────────────────────────────────────────────────────┤
│ 224 / 76px │ (v2 only) CategoryTabs                               │
│  fixed     │ Page content on the grey canvas (max 1800px)         │
└────────────┴──────────────────────────────────────────────────────┘
```

`AppLayout` holds all shell state and passes it down: `collapsed` (manual toggle, **session-only, always starts expanded**), `mobileOpen`, `panelId` (which sidebar group is open as a sub-panel), `panelMin` (sub-panel folded to a strip). Root class list: `app [app--v2|app--v11] [app--collapsed] [app--mobile-open] [app--panel] [app--panel-min]`. CSS variables on `.app`: `--sidebar-w: 224px` (76px when collapsed), `--panel-w: 200px` (when `app--panel`) / `44px` (`app--panel-min`). `.app__main { margin-left: calc(var(--sidebar-w) + var(--panel-w, 0px)); transition: margin-left .22s ease }`.

Effective collapsed state passed to the Sidebar: `(collapsed || Boolean(panelId)) && !mobileOpen`. The brand-row toggle: on mobile toggles the drawer; if a panel is open it **closes the panel** (and un-collapses); otherwise toggles collapse. Route changes close the mobile drawer; navigating to a page outside the open group (Home, Dashboard…) closes the panel; switching app version closes the panel.

### 5.1 Sidebar (`Sidebar.jsx` / `Sidebar.css`)

* `position: fixed; top/bottom/left: 0; z-index: 40`, white, 1px right border, `width: var(--sidebar-w)`, transition `width .22s, transform .22s`.
* **Brand row** (64px, the same as the top-bar height): the Egora logo (`Logo` width 116, links to `/home`) on the left (padding `0 14px 0 24px`), plus a collapse button (`PanelLeftClose`, `IconButton` "Collapse sidebar").
  * **Collapsed:** only the logomark (32px), centred in a 44px button (radius 10, purple-700) labelled "Expand sidebar".
  * On hover/focus the mark cross-fades (opacity + scale 0.8) to a `PanelLeftOpen` icon, with a purple-50 background. Clicking expands.
* **Nav list** (`.sidebar__nav`, padding `10px 14px`): scrolls with a hidden scrollbar; overflow is visible when collapsed so tooltips can escape. `ul.nav__list` is a flex column with **gap 2px**. There is no heading above the list.
  * Item: height **36px**, padding `0 12px`, radius 8, `gap 10px`, 13.5px / 500, `--ink-2`. Icon from `ICON` (20px). The label is ellipsised.
  * Hover: bg `--purple-50`, text `--ink`.
  * **Active route** (`.is-active`): bg `--purple-100`, text `--purple-700`, weight 600.
  * **Parent whose child route is active, panel closed** (`.is-active-parent`): text `--purple-700`, no bg.
  * **Parent with its panel open** (`.is-open-parent`): same as active (bg purple-100, 600), with a purple chevron. Parent buttons carry `aria-expanded` / `aria-haspopup`.
  * Parent items show a right-edge `ChevronRight` (`ICON_SM`, `--ink-3`).
  * Collapsed rail: label and chevron are hidden, and the link becomes a 48px-wide square with a centred icon. Hover/focus shows a dark tooltip to the right (`left: calc(100% + 12px)`): `--ink` bg, white 12.5px text, padding `6px 10px`, radius 6. A parent with its panel open shows no tooltip.
* **Footer** (padding `12px 14px 18px`, top border):
  * Row 1: the **Sign out** nav link (`LogOut`; red text/bg `#fdecec`/`#c62828` on hover; navigates to `/login`), plus the **theme switch** (palette icon, 38px, radius 8, `--ink-3`; hidden when collapsed).
  * Row 2: the **tenant card**, a bordered box (1px, radius 10, padding 10, `margin-top 12`). It holds a 32px green (`#1f5c3a`) mark with radius 8, showing the tenant's initial in Fraunces 16px/600 (or an uploaded logo `img`, `object-fit: contain` on white). Beside it: name (13px/600, uppercase, letter-spacing .06em, `#1f5c3a`) over type (11.5px muted). Its `title` is "<name> <type>".
  * Collapsed: only the mark (card padding `8px 0`). Data comes from `useBankProfile()` (name "Meristem", type "Securities").
* **Theme switch** — three cosmetic sidebar looks, **not persisted** (always White on load; the old `egora.sidebarTheme` key is removed on load).
  * Hovering or focusing the palette icon ("Switch sidebar version") opens a menu above it titled "SIDEBAR VERSION": 188px wide, white, 1px line border, radius 12, padding 8, shadow `0 12px 32px rgba(27,27,31,.16)`.
  * Options: **White** (`#ffffff`), **Dark purple** (`#3d2260`), **Grey** (`#e9e8ee`). Each has an 18px swatch circle, and the current one shows a ✓ in purple-700/600. Clicking the icon itself steps to the next theme.
  * *Dark purple:* sidebar bg `--purple-900`; nav text `rgba(255,255,255,.78)`; hover `rgba(255,255,255,.08)`; active bg `.15` white; Sign out hover `rgba(255,120,120,.16)` / `#ffc2c2`; logo drawn white; tenant card translucent (`rgba(255,255,255,.06)` bg, `.14` border).
  * *Grey:* bg `#eeedf1`, border `#e0dee6`; hover `rgba(27,27,31,.06)`; active item white with a hairline shadow `0 1px 2px rgba(16,24,40,.08)`.

### 5.2 Nav data (`config/navigation.js`)

`NAVIGATION` is a flat list. Each item is either a direct link `{id,label,icon,to}` or a group `{id,label,icon,children:[{label,to,icon}]}`. Child icons are *not* shown in the sub-panel (labels only); they're used for placeholder empty states.

| Item | Icon (lucide) | Target |
|---|---|---|
| Home | `Home` | `/home` |
| Dashboard | `LayoutDashboard` | `/dashboard` (placeholder) |
| **Administration** | `UserCog` | group: **Roles** (`ShieldCheck`) → `/administration/system-roles`; **Users** (`Users`) → `/administration/users`; **Applications** (`AppWindow`) → `/administration/applications` (placeholder); **Authorities** (`KeyRound`) → `/administration/authorities`; **Policies** (`ScrollText`) → `/administration/policies`; **Audits** (`History`) → `/administration/manage-audit-trail` |
| **Static Data** | `Database` | declared as a link `to: '/static-data'`, but `navigationFor()` turns it into a group whose children are the seven categories (below) |
| Configuration | `Settings` | group: Products (`Package`), General Service (`Wrench`), Workflows (`Workflow`) → `/configuration/products\|general-service\|workflows` (placeholders) |
| Batch Operations | `Layers` | `/batch-operations` (placeholder) |
| Operation | `Briefcase` | group: My Deals (`Briefcase`), Batch Deals (`Layers`), Market Risks (`ShieldAlert`), Auxiliary Services (`LifeBuoy`), Utilities (`Calculator`) → `/operation/<slug>` (placeholders). *The group also lists Deal Capture first; it is out of scope for this document.* |
| Insights | `ChartPie` | group: Reports (`FileText`), Analysis (`ChartLine`) → `/insights/reports\|analysis` (placeholders) |

`navigationFor()` replaces Static Data with a group of the seven categories, **alphabetically**: **Account, Country, Currency, Domain Data, Holiday Calendar, Legal Entity, Trading Book**. Each child's `to` is the category's first table route, and its `match` prefix is `/static-data/<group-slug>/`, so the child stays highlighted anywhere inside that category. This is the same in every app version.

`NAV_ROUTES` is the flat list of routable links used by placeholders and breadcrumbs: every group child (tagged with its group label), "Static Data" → `/static-data`, and every Static Data table (tagged `Static Data · <category>`). Any nav route without a real page renders `PlaceholderPage` (§20), not a 404. "Built" means `/home`, `/static-data`, anything under `/administration/` or under the seven Static Data category prefixes.

### 5.3 Group click → second sliding panel (not an accordion)

Clicking a parent item **never expands inline**. Instead:

1. The main sidebar folds to the 76px icon rail.
2. A **sub-panel** (`SubPanel`, `<aside class="subpanel">`, aria-label "<group> menu") slides in to its right: `left: var(--sidebar-w)`, 200px wide, `z-index 39`, bg `#f7f3fd`, right border `#e9e1f6`, animation `subpanel-in .22s` (fade + translateX(−10px)), width transition `.2s`. Header: 64px, padding `0 10px 0 18px`. It holds the group name (11.5px / 600 / uppercase / letter-spacing .09em / purple-700, ellipsised) and a collapse icon button (`PanelLeftClose`, "Collapse menu").
3. Links: padding `6px 12px`, radius 8, 13px/500, gap 2px, list padding `4px 10px 16px`. Hover bg `rgba(117,71,173,.08)`. **Active child:** white pill with `0 1px 3px rgba(80,40,130,.12)` shadow, text purple-700 / 600, plus a **3px purple-600 left tab** (`::before`, top/bottom 8px, radius `0 3px 3px 0`). Active links get `aria-current="page"`; focus-visible ring `0 0 0 3px --purple-100`.
4. Collapsing the panel (its own button, or clicking the already-open group's rail icon again) **folds it to a 44px slim strip** that stays on screen. The header becomes a column (padding `18px 0`, gap 14) with a `PanelLeftOpen` icon button ("Open <group> menu") above a vertical (`writing-mode: vertical-rl`) uppercase 11.5px/600 label. Click either to unfold; the label underlines on hover.
5. Clicking a *different* group swaps the panel's contents.
6. The panel follows the chosen sidebar theme (`subpanel--purple`: bg `#2f1a4a`, white-ish text, active `rgba(255,255,255,.14)` with purple-200 tab; `subpanel--gray`: bg `#f6f5f8`).

### 5.4 Mobile (≤ 900px)

The sidebar becomes an off-canvas drawer (`translateX(-100%)`; open state `none` with a soft shadow), always at the full 224px width, opened by the top-bar hamburger, with a dark scrim (`rgba(27,27,31,.35)`, z-index 35) that closes it. `.app__main` margin-left 0. The sub-panel is hidden unless the mobile drawer is open (then it gets the same shadow). Content padding becomes `20px 16px 40px` (`--content-pad: 16px`).

### 5.5 Top bar (`Topbar.jsx`)

64px, sticky `top: 0`, `z-index: 30`, white, 1px bottom border, padding `0 24px` (12px under 640px), gap 16px. Layout: `[hamburger (≤900px only)] [Breadcrumbs (flex 1)] [right cluster]`.

Right cluster (gap 6px, `margin-left: auto`), left → right:

1. **Business-date chip** — a pill (`--purple-50` bg, 32px high, padding `0 12px`, radius 999, 12.5px `--ink-2`, `margin-right: 8px`, `title="Business date"`). It holds a `CalendarDays` (`ICON_SM`) icon, the word "Business date" (hidden ≤1500px), and the **bold purple date** (600, purple-700) in `en-GB` `dd Mon yyyy` (e.g. "26 Oct 2026", today's date). The whole chip is hidden ≤1100px.
2. **Markets & rates** icon button (`ChartCandlestick`) → opens `MarketsDrawer` (right slide-over). While open it has an active style (purple-100 bg, purple-700 icon).
3. **Notifications** icon button (`Bell`) with a small red dot — visual only, no panel.
4. 1px × 28px vertical divider (margin 0 8px).
5. **Account menu** trigger: 36px circular avatar (gradient `145deg #8a5cc4 → #643a93`, white initials "PO", 13px/600) + name (14px/600, ellipsised) over role (12px muted) + `ChevronDown`; hover bg `--purple-50`. Items: **My profile** (`User`), **Settings** (`Settings`), **Versions** (`Layers`; a flyout *to the left* listing Version 1 / 1.1 / 2 as radio items with ✓ and purple 600 text on the current one), **Sign out** (`LogOut`, danger red → `/login`). My profile/Settings have no action yet.

Responsive: ≤1500px "Business date" word hides; ≤1100px chip hides; ≤900px hamburger appears; ≤640px profile name/role/chevron/divider hide (avatar only).

### 5.6 Breadcrumbs (`useBreadcrumbs`)

Computed per route by matching the pathname against known route shapes (not authored per page). Returns `[{label,to?}]`, ending in the unlinked current page.

* `/home` → just "Home".
* **Static Data pattern:** `Home › Static Data › <list> › <record> › Edit`. A `/new` page ends in **"New"**. The Static Data crumb links to `/static-data` (which redirects to the first category's first table).
* **List crumbs:** "Account" (Version 1) or "Account Definition" (1.1/2), "Country Configuration", "Holiday Calendar", "Legal Entity", "Additional Information", "Contact", "Trading Book".
  * Currency pages insert **Currency** (→ `…/currency-definition`) and then the table label: `Home › Static Data › Currency › Currency Definition|Currency Pairs › …`.
  * Domain Data pages insert **Domain Data** (→ `…/domain-manager/domains-values`) and then the table label (Domains & Values, Domain Registry, Constraints, Import / Export, Audit).
* **Record crumbs** use the record's human key: account → number (v1) or Account ID `ACC00012301` (v1.1/v2); country → name; currency → ISO code; pair → `USD/EUR`; calendar → code; legal entity → short name; trading book → Book ID (`TBK…`); Additional Information / Contact → record ID; Domain Data → decoded id (+ "Edit"); `new-import` → "New import", `new-export` → "New export"; Audit (`change-history/:id`) → "Change details".
* Additional Information / Contact opened *from* a legal entity (`?from=<entityId>`) insert `Legal Entity › <entity short name>` before the list crumb, on new, view and edit pages.
* **Administration:**
  * List pages: `Home › Administration › Roles|Users|Applications|Authorities|Policies|Audits` ("Administration" is never linked).
  * Records: `Home › Administration › Roles › <role name>`; `… › <role name> › Edit` or `… › Configure Authorities` (the record crumb is then linked); `…/new` → "New".
  * Record keys: role → name, user → username, authority → code, audit → audit-row id (`AUD-000012`).
* Unknown record → "Not found". Other nav routes → `Home › <group> › <label>` (or `Home › <label>` when ungrouped). Any address with no match (e.g. the Not found page) → just `Home`.

Styling: 13.5px, `--ink-3`; links turn purple on hover. Separators are `ChevronRight` 14px `#c4c3cc`. The current crumb is `--ink`/500. Earlier crumbs never shrink (max-width 150px, ellipsis); only the current page truncates (max-width 220px), and each crumb has its full text as `title`. ≤640px only the last two crumbs show.

### 5.7 Markets & rates drawer (`MarketsDrawer`)

Right `Drawer` (560px max), title "Markets & rates", subtitle = pulsing green dot + "Indicative · updated <h:mm am/pm>", footer "Indicative rates for reference only. Deals are booked at the rate agreed with the counterparty." Contains `Tabs` — **Markets** (`LineChart` icon, count) and **Rates** (`Percent` icon, count) — then a full-width search ("Search markets…" / "Search rates…", resets on tab switch), then one section per group (uppercase 11.5px heading + count chip) each a `DataTable` (pageSize 50). Markets columns: Instrument (bold symbol over name), Last (right, tabular), Change (`ChangeIndicator` %). Rates columns: Instrument, Maturity (date or "Overnight"), Yield, Chg (bps). Empty search → `EmptyState` `SearchX` "Nothing matches / Try a different instrument name or symbol."

Seed: Foreign exchange (USD/NGN 1,627.50 +0.8, EUR/NGN, GBP/NGN, USD/EUR, EUR/GBP, GBP/EUR), Global yields (10Y/30Y UST), Digital assets (BTC); Rates: Treasury Bills (NTB 91/182/364-day), FGN Bonds (3), Promissory Notes (FGNPN-17), CBN Standing Facilities (SDF 26.75%, SLF 32.75%).

---

## 6. Shared component library

All components live in `src/components`. Props in *italics*.

### 6.1 Buttons & small controls

**`Button`** (`variant`: `primary | outline | soft | neutral | danger`). `block` defaults to **true**: full width, 48px high. Pass `block={false}` for the inline form: auto width, **38px** high, padding `0 16px`, 13.5px. Shared: radius 8, 14.5px/500, gap 8, inline-flex centred, nowrap. Forwards its ref.
* primary: purple-600 bg, white; hover purple-700; disabled purple-200 bg + not-allowed.
* outline: 1px purple-600 border, purple-700 text, white bg; hover purple-50.
* soft: 1px transparent border, purple-50 bg, purple-700 text; hover purple-100.
* neutral: 1px `--line`, ink text, white; hover border `#d4d2dc`, bg `#fafafb`.
* danger: `--red-ink` bg, white; hover `#a91f1f`.
* **Disabled, every variant except primary:** opacity .5, `not-allowed`. Disabled outline/neutral keep their resting border and white bg on hover.
* **Small buttons** (`.btn--sm`, page-scoped): 32px high, padding `0 12px`, gap 6, 12.5px, 14px icons. **`.btn--sm-danger`**: a neutral small button with red-ink text and a `#f0b4b4` border; hover red-bg background and red-ink border (used for "Recycle <thing>").

**`IconButton`** (`label` → aria-label + title, `dot`, `variant`: `ghost` default | `outline`; always `type="button"`; forwards ref):
* 38×38 (`icon-btn--sm` 32), 1px transparent border, radius 8, `--ink-2`; hover purple-50 bg / purple-700.
* `outline` = `--line` border + white bg.
* `dot` = 7px `#e5484d` dot at top 8px / right 9px with a 2px white ring.
* Focus-visible ring `0 0 0 3px --purple-200`.

**`Badge`** (pill, purple-100 bg, purple-700, 12px, optional leading 5px ring-dot) — used for "Treasury access · v2.0" and "Two-factor verification".

**`StatusPill`** (pill with a 6px `currentColor` dot, 12.5px/500, padding `3px 10px`). Tone map:
* **green:** Activated, Settled, Active, Reconciled, Applied, Ready, Completed, Enabled
* **blue:** Matured, Submitted
* **amber:** Pending, In review, Pending approval, Completed with errors, Pending KYC
* **red:** Liquidated, Rejected, Error, Break, Staged for removal, Staged for retirement, Blocked
* **purple:** Approved, Unsaved, Staged
* **slate:** Inactive, Deprecated, Disabled, Dormant, Retired (and any unknown value)

**`Checkbox`** (16px, `accent-color: purple-600`, 13.5px label), **`ToggleField`** (switch 36×20, knob 16px; on = purple-600; the whole row is a 1px-bordered 10px-radius box with its label; takes `disabled`; has no hint), **radio** options (`.radio-group` / `.radio-option`).

**`Logo`** — inline SVG: `Logo width={n} color` full wordmark ("egora" + swoosh mark, viewBox 118×34), or `markOnly` (just the mark). Default colour `#643A93` (white on the dark sidebar).

**`Flag`** (`code`, `size` = width, default 20; height = `round(size × 2/3)`) — simplified inline SVG flags (3:2, viewBox 30×20) so they render on Windows: **NG, KE, GH, EG, HK, FR, DE, IN, CN, AE, SG, US, GB, ZA, EU, JP, CH, CA, AU**. Unknown codes fall back to a slate tile showing the first two letters (ink-3, 600, font size `max(8, size × 0.32)`), or "—" when there is no code. Rounded 3px with a 1px `rgba(27,27,31,.1)` ring. Currencies show their issuing country's flag (EUR → EU).

**`ChangeIndicator`** — pill with trend icon (`TrendingUp/Down`, `Minus`) + value; good = green, bad = red, flat = slate (12.5px/600).

**`KpiCard`** — white 14px card, padding `18px 20px`; head = 36px tinted icon tile (tones purple/green/amber/blue/slate) + label; value 28px/600 tabular; optional trend row (`ChangeIndicator` + muted hint); optional `action` slot (used for the currency `<select>` on volume). Hover lifts 1px.

**`StatCard`** — tiny white tile (label 8.5px uppercase, value 15px **Fraunces**), only on the sign-in brand panel.

### 6.2 Tabs & section navigation

**`Tabs`** (`tabs:[{value,label,icon?,count?,error?}]`, `value`, `onChange`, `label`) — the **one tab style** everywhere: horizontal, bottom hairline (inset box-shadow), padding `0 24px`, gap 4px; each tab padding `12px 10px`, 14px/500, `--ink-3`, hover ink, **active = purple-700 text with a 2px purple-600 underline** (`left/right: 6px`, radius 2). Optional icon (15px, stroke 1.8, muted → ink on hover → purple on active). Optional count chip (`slate-bg`/ink-2; active = purple-100/purple-700; `error` = red-bg/red-ink and shows "!" when no count). No All/Active/Inactive status tabs anywhere — status is always a dropdown filter.

**`SectionNav`** — sticky "jump to section" bar built on `Tabs`; **only guides, never swaps content**.
* `variant="page"` (details pages, no props): auto-discovers every titled `.panel` / `DetailSection` in `.detail-body` (direct children and the main column), adds `is-section` and an id to each, reads its title (`.detail-section__head h2` or `.panel__title`). The bar bleeds to the content edges (negative margin = `--content-pad`), bottom hairline.
* `variant="form"` with `items=[{id,label,count?,error?}]` — used **only on the Legal Entity create page** (§16.3); forms its card's top row (radius `14px 14px 0 0`).
* Sticky at `top: 64px`, `z-index 20`, white. The active tab follows scroll (the last section whose top passed the 136px scroll line; the last tab wins at page bottom). Click → `scrollIntoView` (smooth, or `auto` under `prefers-reduced-motion`) and highlights immediately. Anchors have `scroll-margin-top: 136px`. Renders nothing when there are fewer than 2 sections.
* Icons are chosen by an ordered keyword table against the section's label (check balance → `CircleCheck`; settle → `HandCoins`; ownership/accounting → `Calculator`; valuation/cut-off/trading hours → `Clock`; book details → `BookOpen`; attribute/additional information → `Tags`; contact → `Contact`; address → `MapPin`; communication → `Phone`; effective period → `CalendarRange`; linked → `Link2`; holiday/dates → `CalendarDays`; before and after → `GitCompare`; change details/audit → `History`; legal agreement → `Scroll`; rating → `Star`; ssi → `Landmark`; netting → `Merge`; relation → `Network`; registration → `BadgeCheck`; quotation → `ArrowRightLeft`; risk → `ShieldAlert`; classification → `Tag`; precision → `Ruler`; account → `Wallet`; "name" → `Type`; "details" → `FileText`; fallback `Info`).

**`GroupSection`** (+ thin wrappers `CurrencySection`, `LegalEntitySection`) — frame for a Static Data category with several tables: `.section-page` (flex column, gap 14, max-width 1800) → `PageHeader` (title/subtitle default to the current table's label/description) → in v1/v1.1 a `Tabs` row of all the category's tables (each with its table icon; first tab has no left padding; `margin: -6px 0 -2px`) → children. In **v2** the tabs row is omitted here and rendered by `CategoryTabs` in the shell instead.

**`CategoryTabs`** — v2 only; finds the category whose table's `to` equals the pathname; renders nothing unless it has ≥ 2 tables.

### 6.3 Page structure primitives

**`PageHeader`** (`title` — a string or a node, `subtitle`, `actions`, `backTo`, `onBack`): flex row wrap, `align-items: flex-end`, `justify-content: space-between`, gap 16. Title 21px/700, letter-spacing −0.01em, in a title row with gap 12.
* Optional 32px circular **back arrow** (`ArrowLeft` 16, 1px line border; hover purple-200 border, purple-50 bg, purple-700). It is a `Link` when `backTo` is passed. With **`onBack`** it becomes a button (and wins over `backTo`); forms shown in place (opened from a details page's "+") use this so back/Cancel return to the record.
* `subtitle` may be text (14px/500 muted, `margin-top 4`, *hidden in v1.1 and v2*) or a node such as `RecordNav`.
* Actions: flex, gap 10. In v2, with no actions, it still renders an empty `.page-header__slot` for portalled form buttons.
* **Title "+" combo:** `.page-header__title-combo` (inline-flex, gap 8) wraps the title plus a `.page-header__title-add` trigger — 28×28, circular, 1px **dashed** `--line` border, purple-600 `Plus` 16; on hover the border turns solid purple-200 with a purple-50 bg. Version 1 details pages use it to create a record without leaving the page (§11.4). The same combo holds the "Manage Users" title + count chip.

**`Panel`** (`title`, `count`, `description`, `actions`, `id`): white, radius 14, `overflow: hidden`, no border/shadow. Header (padding `20px 24px`): title 16px/700 + purple count chip; description 13px/500 muted; actions on the right.

**`EmptyState`** (`icon`, `title`, `description`, `action`): centred, padding `32px 24px 36px`; **48×48 purple-50 rounded-12 tile** with a 22px purple-600 icon; title 16px/600; description 13.5px muted max 340px; optional action button. No dashed rings/dots/illustrations.

**`Callout`** (`tone`: info | warning | success | danger, `icon`, `title`, `actions`): 1px border, radius 12, padding `14px 16px`, 13.5px; tones — info: border `#e4dcf3` bg purple-50; warning: `#f6dfb4` / `#fffaf0`; success: `#c8ebd6` / `#f3fbf6`; danger: `#f5c9c9` / `#fef6f6`. 18px tone-coloured leading icon; bold ink title; body `--ink-2`; actions on the right (wrap below under 760px).

### 6.4 Data table system

**`DataTable`** — `columns:[{key,header,align?,width?,sortable?,sortValue?(row),render?(row,index),wrap?,headerWrap?,sticky?,total?}]`, `rows`, `rowKey='id'`, `pageSize` (default 8), `initialSort`, `empty`, `onRowClick`, `totals`, `compact`, `rowClass(row)`.

* Wrapper `.table-wrap` scrolls horizontally (thin scrollbar) when columns exceed the width; the table is `width:auto; min-width:100%`, `border-collapse: separate`. **Columns size to their content** (nowrap).
* **Pinned columns:** the first column is sticky-left and a column with key `actions` is sticky-right (white bg, 1px inset divider) unless a column sets `sticky` itself.
* Header cells: bg `#f3f2f6`, 12px/700 (11.5px compact), padding `10px`, top border 1px, **bottom border 2px** `--line`. Body cells: 13px, height **48px** (v2: 38px), padding `9px 10px`, bottom border `#e9e7ee`, last row no border; first cell `padding-left: 16px`, last `padding-right: 16px`. Row hover bg `#faf8fd`. Clickable rows (`onRowClick`) get a pointer cursor.
* `align: 'right' | 'center'`; `wrap` lets a cell wrap (max-width 420px, ellipsis); `headerWrap` lets a header wrap to two lines.
* **Sorting:** client-side over the whole dataset. A sortable header is a button with an `ArrowUpDown` icon (45% opacity); click cycles **ascending → descending → none** (icon becomes `ArrowUp/ArrowDown`, text turns purple). Numbers sort numerically, everything else with `localeCompare`; `sortValue` overrides the sort key.
* `compact`: font 12.5px, horizontal cell padding 7px (first 14px, last 12px) — used for wide tables.
* `totals`: summary rows in `<tfoot>` (bg `#f3f2f6`, 600) rendered per column via `column.total(row)`.
* Row classes: `row-staged` (soft `#fbf9ff` bg + 3px purple left bar), `row-muted` (muted text — Deprecated, Inactive), `row-error`.
* **S/N column** (Version 1 list pages and several others): 56px, muted tabular running position (1, 2, 3 … across pages, follows the current sort), not a stored number.
* Empty state: a single full-width cell with `empty`. The page resets to 1 whenever the `rows` array changes.
* Row action menus use `Menu` with `triggerClassName="row-action"` and a `MoreVertical` icon in a 30px square; wrapped in a `<span onClick={e => e.stopPropagation()}>` so the row click doesn't fire.

**Pagination** (`Pagination.jsx`, rendered by DataTable): a bar under the table, padding `14px 24px` (v2: `8px 16px`), top border, 13px muted text.
* Left: "Showing **start–end** of **total**" (numbers bold ink).
* Right (`.pagination__controls`, gap 16): **Rows-per-page dropdown** then the page buttons.
  * **Rows-per-page dropdown** — the *minimal* `FilterSelect` (no "Rows per page:" text, no "All" entry; `hideLabel`, `allLabel={null}`) showing just the current number and a chevron, e.g. `10 ▾`; `aria-label="Rows per page"`. Options **10, 20, 30, 50, 100** plus the table's own default if different (e.g. 5, 8, 12 or 25), sorted ascending. Opens upward when there isn't room below. Chip height 32px (v2: 28px). Changing it resets to page 1. The choice is per table instance and resets when leaving the page.
  * **Page buttons:** `‹` previous, page numbers, `›` next. 32×32 (v2: 28), radius 7, 1px line border; hover purple border/text; **active page = purple-600 bg, white text**; disabled 40% opacity.
  * **Version 1 — compact page list:** with more than 5 pages only the first page, the last page and the pages either side of the current one are shown, with a muted `…` (`.pagination__gap`, 20px min-width, letter-spacing .1em, not clickable) standing in for each skipped run — e.g. `‹ 1 2 … 10 ›` on page 1, `‹ 1 … 4 5 6 … 10 ›` on page 5. A gap of exactly one page shows that page instead of `…`. With 5 pages or fewer every number is listed. **Versions 1.1 and 2** list every page number.
* The bar appears whenever the filtered row count exceeds `min(current size, 10)` — so with a larger size selected on a short table it stays visible and the size can be changed back.
* Default sizes in use: **10** on main list pages; **12** on Authorities and Audits; **25** on Configure Authorities; **5** on the Legal Entity page sub-panels; **8** on the import preview and Home tables; **50** in the Markets drawer.

**`TableToolbar`** (`search`, `onSearch`, `searchPlaceholder`, `filters:[{key,label,value,options,allLabel,onChange}]`, `extra`, `extraActive`, `onClearExtra`, `onExport`, `exportAsIcon=true`, `actions`) — the standard bar above every table: flex wrap, gap 10, padding `16px 20px` (v1.1 `12px 16px`, v2 `10px 14px`). Order, left to right:
1. **SearchField** (flex `1 1 260px`, max 420px);
2. one `FilterSelect` per filter;
3. `extra`, any other control (e.g. a `DateRangeFilter`);
4. **"× Clear"** text button (`X` 14, 38px high, padding `0 8px`, 13px muted; hover slate-bg/ink). It appears only when search, any filter or `extraActive` is set, and resets everything (calling `onClearExtra`);
5. right-aligned group (`margin-left:auto`, gap 10): **Export** (a 38px outline `IconButton` "Export" with `Download` 17px; `exportAsIcon={false}` gives a labelled neutral button with `Download` 15) then any `actions` (e.g. "New import").

**`SearchField`** (`value`, `onChange`, `placeholder='Search…'`, `label` → aria-label, `inputRef`, `shortcut`, `className`): a label box, 240px wide (100% ≤640px), 38px high, padding `0 10px 0 12px`, 1px line border, radius 8, white, `Search` 16 icon in `--ink-3`. Input 13.5px ink, placeholder `--ink-3`. Focus-within: purple-500 border + `0 0 0 3px --purple-100`. When filled, a `×` (`X` 14, "Clear search") clears it. When empty, an optional `shortcut` shows as a small `<kbd>` (no page uses it today).

**`FilterSelect`** (`label`, `value`, `options` strings or `{value,label}`, `allLabel='All'`, `hideLabel`, `onChange`) — compact dropdown filter shown as **"Label: Value ▾"** (label muted, value 500 ink, chevron rotates when open; 38px high, padding `0 10px 0 12px`, radius 8, 13px). The first list entry is always "All" (`ALL = '__all__'`) unless `allLabel={null}`. When a filter is narrowing results the chip gets a soft tint (purple-50 bg, purple-200 border, purple-700 value). The list is a `position: fixed` popover (min-width = button, max-height `min(280px, 60vh)`, scrolls with a thin scrollbar, padding 6, radius 10, entrance animation `menu-in`); options 13.5px with ✓ on the selected one (purple-700/600); it opens **upward** if it wouldn't fit; ↑/↓ move focus, Esc closes and refocuses the button; page scroll/resize closes it (scrolling the list itself doesn't). Value text truncates at 140px (v2 120px).

**`DateRangeFilter`** (`label='Date'`, `from`, `to` as ISO `yyyy-mm-dd`, either may be empty, `onChange({from,to})`) — a compact "📅 Date: [from] – [to]" chip for toolbars. `role="group"`, aria-label "<label> range". Inline-flex, gap 6, 38px high, padding `0 10px 0 12px`, 1px line border, radius 8, white, 13px. `CalendarDays` 15, the "<label>:" text and the "–" separator are `--ink-3`. Two native `type="date"` inputs, 128px each, borderless, 13px ink, turning purple-700 on focus; `max`/`min` stop the range crossing. Active (either date set): purple-200 border, purple-50 bg. Plugged into `TableToolbar` via `extra`/`extraActive`/`onClearExtra`. Used by Administration › Audits.

**`ColumnPicker`** (`columns:[{key,label}]`, `hidden` Set, `onToggle(key)`) — a 26px bordered `+` button (purple-600 icon, radius 8) placed in a table header; it opens a portal checklist titled "COLUMNS" (fixed, min-width 190, radius 12, shadow) with a checkbox per column — ticked = shown. Used by the **Version 1 Account table** (§12A.1), in the header of the actions column.

**`Menu`** (`trigger`, `items`, `label`, `align='end'`, `triggerClassName`) — kebab/row/account dropdown: a trigger button (`aria-haspopup="menu"`) plus a `position: fixed` list.
* List: z-index 100, min-width 180, padding 6, 1px line border, radius 10, shadow `0 12px 32px rgba(27,27,31,.12)`, `menu-in` .12s.
* Items `{label, icon, onClick, danger, disabled, disabledReason, muted, hint, divider, children}`: padding `8px 10px`, radius 6, 13.5px ink, icon 15px muted, hover purple-50.
  * `danger` = `#c62828` text/icon with a `#fdecec` hover.
  * `disabled` = opacity .4, not-allowed, no hover, with the reason as a `title` tooltip (e.g. "A change is waiting for approval").
  * `muted` = `--ink-3` text/icon.
  * `hint` = a second, smaller muted line under the label (e.g. "Enter every detail manually").
  * `divider` = 6px top margin, 10px top padding and a 1px line above.
* Opens upward when the trigger's bottom + 200px would pass the viewport; aligned `end` (right) by default, `start` = left.
* An item with `children` shows a `ChevronLeft` (14) and a hover/focus flyout to the **left** (min-width 170, padding 6, radius 10, shadow) with radio-style children (`menuitemradio`; `checked` = purple-700/600 text + a purple-600 ✓).
* Closes on outside click, Esc, any scroll or resize.
* Page-level "⋯" menus use trigger class `page-more`: 38px square, 1px line border, radius 10, `MoreHorizontal` 18px; hover/open purple-200 border, purple-50 bg, purple-700.

### 6.5 Forms

**`FormLayout`** (`onSubmit`, `note`, `actions`, `wide`, `children`) — the create/edit shell.
* Structure: `<div.form-layout>` (max-width **920px**, centred) → `<form.form-layout__card>` (1px line border, radius 14, white, `noValidate`) → sections → **sticky footer**.
* Footer: `position: sticky; bottom: 0; z-index 15`, padding `12px 22px`, top border, bg `#fcfcfd`, upward shadow `0 -8px 20px rgba(60,36,100,.06)`, radius `0 0 14px 14px`. Left: `note` (12.5px muted, e.g. "Fields marked **\*** are required" with the `*` in red). Right: the action buttons (gap 10).
* **Quick-fill** (§7.7) is attached on every route ending in `/new`.
* **`wide`** (Versions 1 / 1.1 only, from the layout toggle, §7.8) adds `.form-layout--wide` and arranges children into balanced two-column rows. Exports `WideSlot` (context) and `WideColumns({left, right})` for forms whose sections sit inside a shared fields component.
* **Version 2** switches the body to `.form-layout__sections--cards` (flex column, gap 10) and arranges children by their `row`/`col` props into equal-height `.form-row` grids: 2 columns; `form-row--3` = `2.2fr / .62fr (min 200px) / 1fr` when a `col={3}` exists; a section with a row but no col spans the row; rows collapse to 1 column under 1050px (1150px for `--3`); fragments count as direct children. The footer is dropped and its buttons are **portalled into `.page-header__slot`**; a click on a submit button there calls `form.requestSubmit()`.

**`FormSection`** (`title`, `optional`, `fold=true`, `stacked`, `header=true`, `wide`, `cols`, `id`, `row`, `col`; `description` is accepted but never shown):
* **v1 / v1.1:** a grid with a `180px` title rail + fields.
  * Padding `14px 18px` (v1.1: `22px 24px`), gap 18, `border-top` between consecutive sections.
  * Title 14px/600, with an optional grey **"Optional"** pill (slate-bg, ink-3, 11px/500, padding `1px 8px`).
  * Fields grid: 2 columns, gap `10px 12px`. A child with class `form-section__full` spans both.
  * A **`+` / `−` button** (`Plus`/`Minus` 16px, strokeWidth 2.2, 26px, radius 7, purple-700, hover purple-50; "Collapse section"/"Expand section") sits top-right and folds the section to just its title. A folded section that contains a `.field__error` re-opens itself.
  * `fold={false}` drops the button. `header={false}` / `stacked` put the fields full-width, with the title absent / above.
  * Under 760px: single column, padding 20.
  * Inside `<FormLayout wide>`: a section placed in a column renders with **no title row and no fold**; a full-width section keeps its title but has no fold.
* **v2:** a bordered 8px-radius **card**. Header strip `#f6f4fb` (padding `7px 12px`, 12.5px/600 title, Optional pill `#ebe8f3`). Field grid `repeat(auto-fit, minmax(150px, 1fr))`, gap `8px 10px`, padding `10px 12px 12px`; `cols={2}` forces two columns. No fold button. Callouts inside cards are hidden.
* `useCollapse()` + `<CollapseButton>` let a page build its own foldable section (used by the calendar's date panes).

**`TextField`** (`label`, `type`, `required`, `error`, `inputRef`, …input props) → `.field` (flex column, gap 4).
* Label 13.5px/500 `--ink-2`, with a red `*` when required (`.field__req`, margin-left 3).
* Input 36px, padding `0 12px`, radius 8, 14.5px, placeholder `#7b7b87`; focus purple-500 border + `0 0 0 3px --purple-100`. Error text 12px red below.
* `type="password"` adds an eye toggle (30px button, "Show password"/"Hide password").
* **No `hint`/helper text is rendered by the component.** Pages still pass `hint` props, but they are ignored. (Administration pages render their own `<p class="field__hint">` lines — §19.)
* Disabled: bg `#f8f8fa`, `--ink-3`, not-allowed. Read-only: bg `#f8f8fa`, `--ink-2`.
* Error state: border `#f0b4b4`; on focus, red-ink border + red-bg ring.

**`SelectField`** — a native `<select>` styled like TextField: custom `ChevronDown` 16 at right 12, padding-right 38, `options` as strings or `{value,label,disabled}`, placeholder (default "Select…") as a disabled empty option.

**`TextAreaField`** — min-height 72px, padding `8px 12px`, vertical resize, `rows` default 4, optional label; forwards its ref.

Errors show only after the field is touched/blurred or the form was submitted.

**`LookupField`** — the **one pattern for a reference field**: a read-only input (cursor pointer) + `+` button (purple, opens a pick-list pop-up) and, when filled (single mode), a `×` clear button. Props: `lookup` (key into `data/lookups.jsx`), `multiple`, `filter(record)`, `canRemove(id)` (returns a reason string to block removal), `editable` (also allow typing; value is text), `info` (a small ⓘ with tooltip beside the label), `tag` (small amber "Advised" pill), `addLabel`, `disabled`, `placeholder`.
* Multiple mode shows "N selected" in the input and the picks as **purple chips** (13px, with ×) underneath; removing a chip that `canRemove` blocks shows "Can’t remove X — reason." as the field error.
* **The pop-up (`LookupDialog`)** slides **down from the top of the screen**: `.lookup` fixed, z-index 130, dark scrim (`rgba(27,27,31,.36)`); sheet `width: min(940px, 96vw)`, `max-height: min(78vh, 720px)`, radius `0 0 18px 18px`, `translateY(-100% → 0)` over .3s. Header (title from the lookup config, close ×) → tools row (search input auto-focused + one `FilterSelect` per configured filter whose options come from the offered records) → optional grey note → body → footer.
  * Single: a table with a radio column; click selects, **double-click picks immediately**; footer shows "N records", **Cancel / Select** (Select disabled until a row is chosen).
  * Multiple: two-column checklist with bold label + muted description; footer "Selected (N)", **Cancel / <addLabel>**; confirming refuses to drop a previously held value that `canRemove` blocks.
  * Empty result → `EmptyState` `Search` "Nothing matches".
  * Esc closes only this pop-up (even inside another dialog).
* `data/lookups.jsx` defines each lookup: title, search placeholder, `items()`, `get(id)`, `id`, `label`, `searchText`, `columns`, `filters`, optional `note`, optional `describe(record)` (the muted line in multi-select checklists). Registered lookups include: `entityType`, `parent`, `entity`, `processingOrg`, `calcAgent`, `agent`, `country`, `holiday`, `accountType` (from the `accountType` domain), `bookOwner`, `accountingBook`, `ledgerBook` ("Select Accounting Book", note "Only Accounting Books already set up in Accounting can be linked."), `currency`, `holidays`, `parentBook`, `role`, `account`, `roleAll`, `processingOrgAll`, `productAll`, `attributeType`, `staticFilter`, `bic`, `systemRole` ("Select System Roles": live roles, excluding Rejected ones and pending creates), `branch` ("Select Branch", the four account branches). The "…All" variants prepend an `ALL` option meaning "applies everywhere".

**`KeyValueEditor`** (`rows:[{key,value}]`, `onChange`, `addLabel='Add attribute'`, placeholders) — the **one approved pattern for arbitrary name/value facts**: free-text rows (two 42px inputs + a 36px `×` remove that turns red on hover) and a dashed-border "+ Add attribute" button (shows only the `+` icon in v2). Used by Account, Country, Currency, Currency Pair and Trading Book ("Additional information"). Never build a predefined-attribute dropdown grid.

**`AttributeTypeModal`** — "Define new additional information type" dialog (size md), description "The new type is added to the list and selected on the form." Fields: **Type Code** (required, forced upper-case `A–Z0–9_`, placeholder "e.g. DUNS_NUMBER"; errors "Enter a type code." / "Use capital letters, digits and underscores only." / "<CODE> already exists."), **Description** (required, "e.g. D-U-N-S business identifier"; "Enter a description."), **Value Format** (select), **Example Value** ("Shown as the placeholder on the form"), plus an info callout "Format and example are a proposed addition — they aren’t part of the original type definition." Buttons Cancel / "Save type"; Enter in an input saves. On save the type is added to the registry and handed back so the form selects it.

### 6.6 Overlays

**`Modal`** (`open`, `onClose`, `title`, `description`, `icon`, `tone`: neutral | danger | warning | success, `size`: sm 420 | md 520 | lg 680 | xl 1040, `children`, `actions`) — portal, centred, scrim `rgba(27,27,31,.32)`, card padding 24 radius 16 with a 40px tinted icon tile, title 16px/600, description 13.5px muted, actions right-aligned (gap 10, `margin-top 22`). Focus moves to the first textarea/input/button/link; Esc closes. z-index 110.

**`ConfirmDialog`** (`open`, `title`, `message`, `confirmLabel`, `onConfirm`, `onCancel`, `tone`): `danger` (default) → `AlertTriangle` icon, red tile, danger confirm button; `primary` → `Send` icon, neutral purple-50 tile, primary confirm button. Cancel is neutral. **The default confirm label is "Recycle".**

**`Drawer`** (`side`: `right` | `left`, `title`, `subtitle`, `footer`) — always mounted so it animates (`transform .28s cubic-bezier(.32,.72,0,1)`), width `min(560px, 100vw)`, z-index 60, locks body scroll, focuses the close button, Esc closes. Header padding `20px 20px 16px 24px`; body scrolls (hidden scrollbar). The left variant is used by `RecordPicker`.

**`Toast`** (`useToast()(message, opts?)`) — two kinds, rendered by `ToastProvider` into two separate fixed stacks:
* **Plain toast** (`toast('Exported 12 accounts')`) — bottom-right stack (`.toasts`, 24px inset, z-index 120): white card (1px line border, radius 12, shadow `0 12px 32px rgba(27,27,31,.12)`, 280–380px wide) with a green `CheckCircle2`, 13.5px message and a dismiss ×; slides up (`toast-in`); **auto-dismisses after 3.2 s**. Used everywhere for ordinary confirmations.
* **Rich toast** (`toast(message, { title })` — any toast given a `title`) — **centred at the very top of the page** (`.toasts--top`: `top: 18px; left: 50%; transform: translateX(-50%)`, z-index **160**, above the top bar, modals and the success dialog). Card: `width: min(92vw, 500px)`, white, no border, radius 18, padding `16px 18px 20px 22px`, shadow `0 22px 56px rgba(40,24,72,.24)` plus a faint green 1px ring; a **5px green gradient stripe** (`#3fb381 → #23885a`) down the left edge; on the left a **46px green gradient badge** whose white tick **draws itself** (SVG stroke-dash, 0.4 s after a 0.3 s delay) while a ring **pulses outward twice**; then the **title (16px / 600, −0.01em)** over the message (13.5px, `--ink-2`, line-height 1.45); a dismiss × top-right; and a **4px green gradient countdown bar** along the bottom that shrinks to zero over the toast's life. It **drops in** from above with a slight overshoot (`toast-drop`, 0.5 s, `cubic-bezier(.22,1.2,.36,1)`) and **auto-dismisses after 6.5 s**. All motion is disabled under `prefers-reduced-motion`. Used for Pull Account, Pull Countries and Pull Legal Entity results.

**`SuccessDialog`** (`useSuccess()(message, to, { record = true, title })`) — shown after a record is created. Centred card (width 420, radius 22, z-index 140, blurred scrim): a soft green/purple radial wash, an **animated green check disc** (76px, pop + drawn tick + two expanding rings + a one-shot 16-piece confetti burst), title ("**Submitted for approval**" if the message contains "approval", otherwise "**Saved successfully**", or the supplied `title`), the first sentence of the message as lead text and the rest as muted detail, and — for approval messages — a 3-step progress hint **Submitted ✓ → Approval (pulsing) → Live**. Buttons: **Back to list** (neutral; goes one URL level up) and **View record →** (primary, autofocused; or **Done** when `record:false`). Esc / scrim / either button navigates (`replace`) to `to` or the list. All animation is disabled under `prefers-reduced-motion`.

### 6.7 Details-page components

**`RecordHero`** (`visual`, `title`, `tag`, `subtitle`, `status`, `highlights:[{icon,text}]`) — compact white banner (radius 14, padding `16px 20px`, gap 12).
* Main row (gap 14): a 44px purple-50 / purple-700 **radius-12** icon tile (or a flag); the title 19px/700, line-height 1.2, letter-spacing −0.01em, **one line with an ellipsis** (wraps ≤640px). An optional `tag` chip comes before the title (e.g. ISO code, record ID): **filled, not bordered** — purple-50 bg, purple-700, 14px/700, letter-spacing .03em, padding `1px 7px`, radius 7, margin-right 8. Subtitle 13px muted, flex, gap 6. `StatusPill` on the right.
* Below: an optional row of **highlight chips** (slate-bg, 12px/500 `--ink-2`, padding `4px 10px`, radius 999, purple-600 14px icon), indented 58px (0 ≤640px).
* `watermark` is accepted but not rendered.

**`RecordNav`** (`label`, `index`, `total`, `onOpenList`, `onPrev`, `onNext`) — shown as the page subtitle on Version 1.1/2 details pages (and Additional Information, Contact and Domain change details in all versions): a bordered "☰ All countries ▾" switcher (opens the `RecordPicker`) + a "‹ 3 of 14 ›" stepper. Padding-left 44px to align under the title.

**`RecordPicker`** — left `Drawer` listing sibling records: sticky filter area (search + optional status `FilterSelect` "Status: All statuses"), then rows (title 14px/600, subtitle tabular muted, meta line + `StatusPill`; the current one has purple-50 bg, a 3px purple left bar and a "Current" chip). Click navigates to that record. Its row style (`.picker__item`) is reused by the Version 1 mini lists.

**`DetailSection`** (`title`, `description`, `fields:[[label,value,{wide}]]`, `actions`, `children`) — a `Panel` containing a header (16px/600 title + muted description, hairline under) and a **two-column `<dl>`** (gap `0 40px`; each row padding 16px 0 with a `#f2f1f5` divider; `dt` = 11px uppercase muted label, `dd` = 14.5px/500; `wide` spans both columns) and/or free `children`. Some Version 1 pages lay the `<dl>` out three per row (Account "Basic Info", Legal Entity "Basic Info").

**`FactCards`** (`facts:[{label,value,icon?,tone?}]`) — a row of four white tiles in a 4-column grid (gap 14; 2 columns under 1100px). Plain app font (never Fraunces).
* **Plain** (no `icon`): 1px-bordered, radius 12, padding `14px 18px`, an uppercase 11px label (600, letter-spacing .08em, muted) over a 17px/600 value. Used on the Version 1.1/2 details pages and wherever a page passes no icons.
* **With icon** (`icon` = a lucide component; `tone` = `purple` | `blue` | `green` | `amber`, default purple): `.fact-card--icon`. Borderless, radius 14, padding `14px 16px`, a row with gap 12: a **32×32 tinted icon tile** (radius 10; purple-100/purple-700, blue-bg/blue-ink, green-bg/green-ink or amber-bg/amber-ink) holding a **15px icon with a fine 1.5 stroke**, then the label (10.5px uppercase) over the value (**13.5px / 600**, single line, ellipsis). Lifts 1px on hover. Used on every Version 1 master/detail view and on Administration views (the per-module cards are listed in each module section).

**`ActivityTimeline`** (`items:[{key,icon,title,time,by,note,changes:[{field,from,to}],tone}]`) — a vertical list (padding `0 24px 22px`, 18px between steps). 27px round tone-tinted icons (neutral purple-50/purple-700, success, danger, warning) joined by a 1px `--line` connector. Title 13.5px/500; meta "time · by" 12.5px muted. Optional quoted note in a `#f8f8fa` box (radius 8, 12.5px). Changes show in a `#f8f8fa` box as `field` / ~~from~~ → **to** (12px). `toTimelineItems(activity, formatTime)` maps an approval-store activity list by the action text, first match wins: Approved → `CheckCircle2` success; Rejected → `XCircle` danger; Deactivation… → `Power` warning; Recycle… → `Recycle` danger; Edited… → `Pencil` neutral; Created… → `PlusCircle` neutral; anything else → `PlusCircle` neutral.

**`ApprovalBanner`** — the maker-checker banner under the page header (§7.1).

**`UsedByList`** (`items:[{label,count,icon,to?,onClick?}]`, `description` default "Records that reference this one.") — the "Used by" `Panel`: rows (32px icon tile, label, bold count). Each row is a link to `to`, or a button when `onClick` is given. The label turns purple on hover.

**`LinkTile` / `LinkTiles`** — grid (`repeat(auto-fit, minmax(220px,1fr))`, gap 12) of clickable 1px-bordered tiles: 40px icon tile, tiny uppercase label, 14.5px/600 title, 12.5px meta, and an arrow that nudges right on hover (tile lifts 1px, border → purple-200).

**`ReferenceList`** — used in "can’t be recycled" modals: bordered groups (label uppercase 12px + red count chip, then pill chips of up to ~5 sample records and "+ N more" link).

**`SpotTimeline`** — T+0 … T+max → "Fwd" segmented track (spot dot filled purple with ring, forward days dashed amber).

**`CurrencySubject`**, **`CurrencyCells`** (BookCell/GlCell/money) — small shared cell renderers (flag + code / pair label).

### 6.8 Module-specific shared components

* **Pull** — `PullMenu` (the "Pull Account ▾" button + Individual/Multiple tiles, §12A.2), `PullAccountModal` (§12A.3–12A.4), `PullCountriesModal` (§13.5), `PullEntityModal` (§16.7). All four share the same loading panel, pulling screen (progress ring + four named steps) and rich-toast finish.
* **Tables embedded in pages** — `CountriesTable`, `CurrenciesTable`, `PairsTable` (also used scoped on a currency's page).
* **Legal Entity panels** — `AttributesPanel`, `ContactsPanel`, `EntitySection` (§16.4).
* **Administration** — `AdminLayout`, `AdminStagedBar`, `AuditActivity` (§19).
* **`LayoutToggle.jsx` → `useWideLayout()`** — the balanced-layout toggle (§7.8).

### 6.9 Sign-in components

**`AuthLayout`** — two columns `42% / 1fr` (single column ≤900px, brand panel hidden): `BrandPanel` left; right column (padding `28px 40px`, left border) has a top `Badge` "Treasury access · v2.0", the centred content, and a footer "Powered by **Union Systems Limited**" (right-aligned, 12.5px). **`FormCard`** — centred 380px column: title 32px/600 (body font) + optional subtitle 14.5px. **`BackLink`**, **`OtpInput`** (six 56×60px boxes, 20px numerals, gap 12, auto-advance, backspace-back, arrow keys, paste support, `one-time-code`; filled boxes get a purple-200 border, focus purple-600 + ring).

**`BrandPanel`** — `purple-50` panel with a dotted-grid texture (radial dots, masked ellipse), the Egora logo (128px), a 34px purple hub icon, the **Fraunces** headline "Egora Treasury, / moving in real time." (clamp 30–46px, 700, purple-700), tagline "Smarter Treasury. Sharper Investments. Total Control." (13px/600), sub "The Complete Platform Built for Financial Institutions Ready to Lead." (11px), three `StatCard`s (Managed **$4.2B**, Yield **5.38%** green, Uptime **99.99**), and an animated **market `Ticker`** at the bottom (BTC ▲1.4% 67,172 · EUR/GBP 0.8571 · T-BILL 91D 4.55% · USD/EUR 0.9242 · GBP/USD 1.2745, 40 s linear loop, 8px text, paused under reduced motion). **`NetworkGraphic`** draws 8 counterparty nodes (CBN, Bank A, Clients, DMO, Bank B, Custodian, FX Desk, Corporates) connected by dashed animated rails to the hub, animated packets, and a rotating "live transaction" chip every 3.2 s (e.g. "SDF placement ₦5.0B Booked"). Decorative only.


---

## 7. Cross-cutting behaviours

### 7.1 Maker-checker approval (`data/approvalStore.js`, `ApprovalBanner`)

Used by Account, Country, Currency, Currency Pairs, Holiday Calendar and Legal Entity, and by the Administration stores (Roles, Users, Role authorities, Policies — §19). `createApprovalStore({ seed, fields, display, resolveStatus, approvalChanges, audit, newId })` returns `getAll/get/find/use/diff/submitCreate/submitEdit/submitDeactivate/approve/reject/remove/amend/insert`.

**Options**
* **`audit: { object, id?(record), name?(record) }`** — when set, every **approve** also writes to the audit log (`auditTrail.recordChange`, shown in Administration › Audits). The user is the maker (`pending.by`). A create adds one "Record created" row; an edit adds one row per changed field; a deactivation adds the diff of its `values`. The name defaults to `name ?? shortName ?? code ?? id`. Static Data settings: Account (id = number), Country (`iso2`), Currency (`code`), Currency Pair (id and name `BASE/QUOTE`), Holiday Calendar (`code`), Legal Entity (id = short name, name = full name).
* **`newId(all)`** — overrides the id generator. Default is `n1001`, `n1002`, …; Roles use `SR-0001…`, Users `USR-0001…`.

**Methods**
* `submitDeactivate(id, values = {}, note)` — the optional `note` (the user's typed reason) is stored on the activity entry and shows as a quoted note in the Activity timeline. The entry also carries `changes: diff(record, values)`. When `values.retired === true` the entry reads **"Recycle submitted for approval"** instead of "Deactivation submitted for approval" (Administration's recycle).
* `insert(data, extra = {}, action = 'Imported')` — adds a record that arrives **already live, with no approval step**: status = `data.status` or `'Active'`, `pending: null`, a new id, activity `[action]`. Used by Pull Account ("Pulled from core banking"), Pull Countries ("Pulled from ISO 3166") and Pull Legal Entity.
* `amend(id, patch, { action, changes, note })` — a direct change, still logged when `action` is given. Used by the pulls to refresh a record that already exists ("Refreshed from core banking" / "Refreshed from ISO 3166").

**Record shape**
* Record `status` ∈ **Active | Inactive | Pending approval | Rejected**.
* While awaiting, a `pending` object `{type:'create'|'edit'|'deactivate', by, at, values?, changes?, previousStatus?}`.
* `activity` is an array of `{id: 'a####', action, by, at, changes?, note?}`, **newest first**.

**Lifecycle**
* **Create** → a new record with status *Pending approval* (type create) and activity "Created and submitted for approval". It isn't usable in pick-lists until approved (`isLive` = Active, or Pending approval for a *non-create* change to a previously Active record).
* **Edit** of a live record → status *Pending approval*, with the new `values` held in `pending`; the old values stay in force until approved. Activity "Edited and submitted for approval" with `{field, from, to}` diffs (fields listed per module, with display formatters, "—" for empty).
* **Edit** of a *Rejected* record resubmits it in place as a create, with activity **"Edited and resubmitted for approval"** (with diffs).
* **Deactivate** → pending type deactivate. Approving applies the module-specific `values` (country sets `effectiveTo`, currency `active:false`, Administration `retired:true`) and sets status Inactive.
* **Approve** → applies values, clears `pending`, activity "Approved" (calendars add a Version change via `approvalChanges`), plus the audit write above.
* **Reject** requires a reason → status *Rejected* for a create, otherwise reverts to `previousStatus`; activity "Rejected" with the note.

**The maker can't approve their own change.** `ApprovalBanner` compares `pending.by` with `CURRENT_USER.name`. When they match it shows "You can’t approve your own change" (12.5px/500 amber-ink) instead of the buttons, and the body adds " Waiting for another user to approve."

**`ApprovalBanner`** (`record`, `name`, `subject`, `store`, `editTo`, `onEdit`, `deactivateNote`, `label`) renders nothing when there's no pending change and the record isn't rejected.
* **Pending** → `Callout tone="warning"` (`Send` icon) titled "**<what> pending approval**". `what` is "New <subject>" for a create, `label` or "Changes" for an edit (e.g. "Authority changes"), and "Deactivation" — or **"Recycle"** when the pending deactivation carries `retired: true` — for a deactivation.
  * Body: "Submitted by <name> on <date · time>." plus tailored text: " It can’t be used until a second user approves it." for creates; the `deactivateNote` for deactivations; an old ~~→~~ new list (13px) for edits.
  * **Reject** (neutral, `XCircle` 15) opens a danger `Modal` (`XCircle` icon) titled "Reject <what, lower-cased> for <name>?", description "Tell the maker why, so they can fix it and resubmit." It has a required **Reason** textarea (3 rows, placeholder "What needs to change?") and Cancel / **Reject** (danger, disabled until a reason is typed). Rejecting toasts "<what> for “<name>” rejected".
  * **Approve** (primary, `Check` 15) toasts "“Nigeria” approved" / "Changes to “X” approved" / "“X” deactivated" / "“X” recycled".
* **Rejected** → `Callout tone="danger"` "Rejected" with "<by> rejected this on <date · time>: “<reason>”". When `editTo` is truthy it also shows an **Edit and resubmit** button (neutral, `Pencil` 15) that calls `onEdit` (in Version 1 this opens the inline edit).

While a change is pending, the **Edit** menu item, the details page's Edit/Deactivate buttons and the form's Submit are disabled. The form shows a warning callout: "A change is already waiting for approval — You can edit X again once it has been approved or rejected."

Forms toast "No changes to submit" when nothing differs. On create the `SuccessDialog` appears: "<X> was submitted for approval. A second user must approve it before it takes effect."

Modules **without** approval: Trading Book (direct), Additional Information, Contact (direct, logged on the entity), Domain Data (only *controlled* domains need approval, via the Domain Data Audit page). Pulled records also arrive live.

### 7.2 Row/page actions hooks

`useRecordActions({store, base, nameOf, subject, includeView, onDeleted, deactivateMessage, deactivateValues, blockersOf, extraItems})` returns `{ itemsFor(record), dialogs }`.

Menu items, in order:
1. **View** (`Eye`; omitted on details pages);
2. **Edit** (`Pencil`; disabled with reason "A change is waiting for approval" while pending);
3. module extras;
4. **Deactivate** (`Power`; only for Active/pending records; disabled while pending);
5. **Recycle** (`Trash2`, danger).

Dialogs:
* *Deactivate* → `ConfirmDialog tone="primary"`, title "Deactivate <name>?". Default message: "<name> will be deactivated and hidden from pick-lists. A second user must approve this first." Confirm "Submit for approval" → `submitDeactivate(id, deactivateValues(r))` → toast "Deactivation of <name> submitted for approval".
* *Recycle*, when the record is referenced (`blockersOf`) → a **"<name> can’t be recycled"** `Modal` (size md, `Ban` icon, danger) with a description of where it's used, a `ReferenceList`, and **Close** plus, if Active, **"Deactivate instead"** (primary, `Power` 15).
* *Recycle*, otherwise → a danger `ConfirmDialog` "Recycle <subject>?" — "<name> will be recycled. This can’t be undone." (confirm "Recycle") → `store.remove` → toast "<name> recycled" → `onDeleted`.

Module-specific hooks follow this pattern with their own wording: `useCountryActions`, `useCurrencyActions`, `useCalendarActions`, `useEntityActions`, `useBookActions`, `useAccountActions`, `useAdditionalInfoActions`, `useContactActions`, `usePairActions`, plus Administration's `useSystemRoleActions` and `useUserActions` (§19). Country, Currency, Calendar, Entity, Book, Pair and Account hooks take **`allowDelete`** (false keeps Recycle out of the menu — used in Version 1, where Recycle lives only at the bottom of the view page) and return **`askDeactivate(record)` / `askDelete(record)`**, so the Version 1 header buttons and bottom recycle strip open the same dialogs. Books also return `askActivate`.

**`useAccountActions({ includeView = true, onDeleted, withReason = false, allowDelete = true })`** returns `{ itemsFor, dialogs, askDeactivate(record), askDelete(record) }`.
* `itemsFor(a)`: **View** (unless `includeView` is false); **Edit** (→ `/:id/edit`; disabled while pending); **Deactivate** (hidden for Inactive; disabled while pending); **Recycle** (danger; left out when `allowDelete` is false).
* **`withReason: false`** (Versions 1.1/2): plain `ConfirmDialog`s — "Deactivate ACC…?" — "It will no longer be offered for new postings. Existing records keep it. A second user must approve this first." (confirm "Submit for approval"); "Recycle account?" — "“name” (ACC…) will be recycled. This can’t be undone." (confirm "Recycle").
* **`withReason: true`** (Version 1): both open a **reason modal** — a `Modal` with a required **Reason** textarea (3 rows); the confirm button stays disabled until something is typed.
  * Deactivate: warning tone, `Power` icon, title "Deactivate <number>?", the same description, placeholder "Why are you deactivating this account?", confirm **Submit for approval** → `submitDeactivate(id, {}, reason)` → toast "Deactivation of ACC… submitted for approval". The reason is kept on the activity entry.
  * Recycle: danger tone, `AlertTriangle` icon, title "Recycle account?", description "“name” (number) will be recycled. This can’t be undone.", placeholder "Why are you recycling this account?", confirm **Recycle account** (danger) → removed → toast "ACC… recycled" → `onDeleted`. The reason is required but **not stored**.

### 7.3 Mock permissions

Boolean constants gate buttons: `CAN_EDIT_CALENDARS`, `CAN_MANAGE_ENTITIES`, `CAN_MAINTAIN_BOOKS`, `CAN_CREATE_CONSTRAINTS` — all `true` today. When false: buttons and menu items are disabled with a tooltip ("Only the Static Data team can change calendars", "You need the “Manage Legal Entities” permission", "You need the “Treasury Static Data Maintainer” permission", "You need the “Create Domain Constraints” permission"); forms show a "Read-only" empty state; Trading Book shows "Read-only" text instead of the New button.

Administration has its own switches in `data/adminAccess.js` (client-side conveniences, not security) — see §19.

### 7.4 Unsaved-changes guard

`useUnsavedChanges(dirty, {onSave, saveLabel = 'Submit for approval', title = 'Save or discard changes?', description = 'You have unsaved changes on this page. Submit them for approval, or discard them and leave.'})` → `{ leave, dialog }`.

While `dirty` it intercepts same-origin in-app link clicks (sidebar, breadcrumbs, back links — capture phase, ignoring modified, non-left and `_blank` clicks) and the browser `beforeunload`. `leave(path)` is used by Cancel; forms that pass `onBack` route the header back arrow through it too. The `Modal` offers **Keep editing** (neutral), **Discard** (outline) and, if `onSave` is supplied, the save button.

Where it's used:
* Legal Entity — defaults.
* Additional Information — save "Save"; description "You have unsaved changes on this page. Save them, or discard them and leave."
* Contact — "Save Contact", same description.
* Trading Book — title "Discard unsaved changes?", description "Your changes to this trading book haven’t been saved.", no save option.
* Administration: Policies ("Discard your policy edits?"), System Role form ("Discard changes?", save "Save"), System Role details ("Discard changes?" — "Your changes to this role haven’t been staged. Discard them and leave?"), User form (save "Submit"), User details (save "Save"). Administration also has its own leave guard for staged changes (§19.1).

Not used by the Account, Country, Currency, Pair or Calendar forms.

### 7.5 Recycle / deactivate wording

"Delete" is **"Recycle"** everywhere: menus, dialogs, toasts, the Version 1 bottom strip ("Recycle this <thing>" — "Recycles the <thing>. This can’t be undone."), and not-found states ("It may have been recycled. Go back to the list to pick another.").
* Success toasts are short: "Deactivation of Nigeria submitted for approval", "“Nigeria” recycled".
* Destructive confirmations always include "This can’t be undone."
* Contact / Additional Information recycling adds "…removed from <entity>. This can’t be undone, and the removal stays in the entity’s activity."

### 7.6 Exports

Every list's toolbar Export button downloads a **CSV** of the *currently filtered* rows (`utils/csv.js::downloadCsv(filename, [{header, value(row)}], rows)`: quotes fields containing `"`/`,`/newline) and toasts "Exported N <things>". The Domain Data export screen and the Trading Book list can also produce an Excel-readable `.xls` (an HTML table, `downloadExcel`). `parseCsv` handles quoted fields, `""` escapes and CRLF.

### 7.7 Quick-fill on "create" forms (`utils/quickFill.js`)

On any route ending `/new`:
* **Tab on an empty field** fills it with a sample value, then lets Tab move on.
* **Tab twice quickly (within 700 ms) after leaving the first field** fills every remaining empty field (up to 3 passes, so fields that appear or unlock get filled), then focuses the Submit button.
* A quick second Tab (within 2.5 s) while a lookup is still filling queues "fill the rest".

It works on the rendered DOM, so every form gets it. Values:
* **Text:** the placeholder's example ("e.g. X", or a bare placeholder of ≤12 characters). Short codes (≤4 characters or all digits) are regenerated in the same shape ("NG" → random capitals, "566" → random digits). Otherwise `Sample <label>`; description/comment/note fields get "Sample note added with quick-fill". Labels containing code/name/id/ref/reference get a random 3-letter suffix, within `maxLength`.
* email → `name@company.com`; phone → `+234 801 234 5678`; date → today, or today + 30 days when the label contains to/end/termination/expiry/renewal/value; time → `17:00`; number → the placeholder's number or `max(min + 9, 10)`.
* **Selects:** a random option from the later 60%, skipping disabled, empty, `__none` and "· in use" options.
* **Lookup fields:** opens the pop-up, then double-clicks the first row (single) or ticks the first two options and confirms (multi). Optional lookup fields are skipped by fill-all.

Never applied to hidden/checkbox/radio/file/button/submit/reset/password inputs, disabled fields, read-only fields (except lookup inputs), or anything inside `.cal-add`, `.cal-popover`, `.tb-grid`, `.lookup`, `[data-no-autofill]`.

### 7.8 "Balanced two-column layout" toggle (Versions 1 / 1.1 only)

Create/edit forms show a small `Columns2` (16px) `IconButton` in the page-header actions. By default it is ghost, with tooltip/aria "Try the balanced two-column layout". When on, it is outline with `.layout-toggle.is-active` (purple-50 bg, purple-200 border, purple-700) and tooltip "Back to the original layout". It defaults to the original stacked layout, is never persisted, and is absent in Version 2.

Two implementations:
* **Shared `useWideLayout()`** (`components/LayoutToggle.jsx`) → `{ wide, toggle }`. The page puts `toggle` in `PageHeader` actions and passes `wide` to `<FormLayout wide>` (§6.5). Used by **Currency Pair, Legal Entity, Trading Book, Additional Information, Contact, Domain Registry form, Constraint form**, and Administration's System Role form, User form (using `WideColumns`) and Policies.
* **Page-local `showWide`** state with identical button markup: **Account** (Version 1 `AccountFormV1` and the 1.1 form), **Country**, **Currency**, **Holiday Calendar**. These pass `header={!wide} fold={!wide}` to their sections and use page-scoped classes such as `.country-page--wide`. The last field of the left column (Comment / Address Format / Description) stretches to match the right column's height.

What the wide layout does:
* The form uses the full page width (no 920px cap).
* The card is a flex column with `min-height: calc(100vh − 200px)`, and the footer sits at its bottom.
* Sections with a `col` sit in a 2-column `.form-row` (gap 28px), with **no section headers, no fold buttons** and no dividers between sections stacked in a column.
* Sections with a `row` but no `col` sit full-width with their title. A 1px line separates a row from what follows; a full-width section after a row gets 28px top padding.
* Rich list editors stay full-width below: Calendar's Generic/Specific Dates, Legal Entity's inline Additional Information/Contact, and "Additional information" key/value rows.

Each module section states its own wide arrangement.

### 7.9 URL conventions

* `?from=<entityId>` — a record opened from a legal entity. It locks the Legal Entity field, adds a breadcrumb, returns to `…/legal-entity/<id>#attributes|#contact` and shows a "Back to Legal Entity" button.
* `?copy=<contactId>` — Contact "Save As New".
* `back=view` — edit opened from the contact's page.
* `?ccy=USD` — pre-fills the Currency Pairs search.
* `?base=USD` — pre-fills a new pair's base (and its back arrow returns to that currency).
* `?country=NG` — starts a new calendar on one of that country's centres.
* `?domain=<name>` — selects a domain in Domains & Values.
* `?tab=imports|exports` — Import / Export tab.
* `?reset=1` on an Administration user's page — opens Reset User Account once (Blocked users).

### 7.10 Formatting helpers (`utils/format.js`)

`formatMoney` (Intl currency; NGN→`en-NG`, USD→`en-US`), `formatCompactMoney` ("₦9.48B"), `formatDate` ("Oct 7, 2026"), `formatDateTime` ("Oct 7, 2026 · 9:12 am"), `formatBusinessDate`/`formatDay` ("07 Oct 2026"), `initials`, `todayIso`, `effectiveNote` ("In effect for 6 years" / "Starts in 5 days" / "In effect from today"), `timeAgo`. The holiday and admin modules also use `ddmmyyyy` ("29/03/2024").

---

## 8. Routes & navigation map

Unauthenticated: `/login`, `/login/verify`, `/login/credentials`. `/` redirects to `/login`. Authenticated routes render inside `AppLayout`; **any other address inside the shell renders the in-app `NotFoundPage`** (§20.2), so the user stays signed in.

| Route | Page |
|---|---|
| `/home` | Home |
| `/static-data` | redirects to the first category's first table (Account) |
| `/static-data/account/accounts` · `/new` · `/:id` · `/:id/edit` | Account list / form / details / form |
| `/static-data/account/account-type/*` | → `/static-data/domain-manager/domains-values?domain=accountType` |
| `/static-data/account/*` (anything else) | → `/static-data/account/accounts` |
| `/static-data/countries/country-configuration` · `/new` · `/:id` · `/:id/edit` | Country |
| `/static-data/currency/currency-definition` · `/new` · `/:id` · `/:id/edit` | Currency Definition |
| `/static-data/currency/pairs` · `/new` · `/:id` · `/:id/edit` | Currency Pairs |
| `/static-data/currency/{basis,position,position-account,position-account-balance}/*` | → `/static-data/currency/currency-definition` |
| `/static-data/legal-entity/legal-entity` · `/new` · `/:id` · `/:id/edit` | Legal Entity |
| `/static-data/legal-entity/additional-information` · `/new` · `/:id` · `/:id/edit` | Additional Information |
| `/static-data/legal-entity/contact` · `/new` · `/:id` · `/:id/edit` | Contact |
| `/static-data/legal-entity/legal-entity-types/*` | → `…/domain-manager/domains-values?domain=legalEntityType` |
| `/static-data/holiday-calendar/holiday-calendars` · `/new` · `/:id` · `/:id/edit` | Holiday Calendar |
| `/static-data/trading-books/trading-books` · `/new` · `/:id` · `/:id/edit` | Trading Book |
| `/static-data/domain-manager/domains-values` | Domains & Values workspace |
| `/static-data/domain-manager/domain-registry` · `/new` · `/:id/edit` | Domain Registry |
| `/static-data/domain-manager/constraints` · `/new` · `/:id/edit` | Constraints |
| `/static-data/domain-manager/import-export` · `/new-import` · `/new-export` | Import / Export |
| `/static-data/domain-manager/change-history` · `/:id` | Domain Data Audit (list + change details) |
| `/administration` | → `/administration/system-roles` |
| `/administration/system-roles` · `/new` · `/:id` · `/:id/edit` · `/:id/configure` | Roles list / create / view / in-place edit / configure authorities |
| `/administration/system-role-authorities` · `/:id/*` | → `/administration/system-roles` · → `/administration/system-roles/:id` (old addresses) |
| `/administration/users` · `/new` · `/:id` · `/:id/edit` | Users list / New User / view / in-place edit |
| `/administration/applications` | `PlaceholderPage` |
| `/administration/authorities` · `/:code` | Authorities list / details |
| `/administration/policies` | Policies |
| `/administration/manage-audit-trail` · `/:id` | Audits list / details |
| `/administration/*` (anything else) | `NotFoundPage` inside `AdminLayout` |
| every other nav route (`/dashboard`, `/configuration/*`, `/batch-operations`, `/operation/*`, `/insights/*`) | `PlaceholderPage` |
| anything else inside the shell | `NotFoundPage` |

Static Data categories (`config/staticData.js`, sorted alphabetically by label; each table gets an icon from `TABLE_ICONS`):

| Category (slug · label · icon) | Tables (slug · label · icon) |
|---|---|
| `account` · **Account** · `Users` | `accounts` · **Account Definition** · `Wallet` (the Version 1 page title reads "Account", §12A) |
| `countries` · **Country** · `Globe` | `country-configuration` · **Country Configuration** · `Globe` |
| `currency` · **Currency** · `CircleDollarSign` | `currency-definition` · **Currency Definition** · `Coins`; `pairs` · **Currency Pairs** · `ArrowRightLeft` |
| `domain-manager` · **Domain Data** · `Boxes` | `domains-values` · **Domains & Values** · `ListTree`; `domain-registry` · **Domain Registry** · `Boxes`; `constraints` · **Constraints** · `Ruler`; `import-export` · **Import / Export** · `FileUp`; `change-history` · **Audit** · `History` |
| `holiday-calendar` · **Holiday Calendar** · `CalendarDays` | `holiday-calendars` · **Holiday Calendar** · `CalendarDays` |
| `legal-entity` · **Legal Entity** · `Building2` | `legal-entity` · **Legal Entity** · `Building2`; `additional-information` · **Additional Information** · `Info`; `contact` · **Contact** · `Contact` |
| `trading-books` · **Trading Book** · `Library` | `trading-books` · **Trading Book** · `Library` |

Multi-table list pages take their page title from the table label (so the Pairs list is titled **"Currency Pairs"**). The four Domain Data tables other than Audit carry `section: 'domains'` (`sectionLabel: 'Domains'`); `staticData.js` builds an `entries` list from it, but no component reads it — the tab rows still show all five tables.

There is **no Static Data landing page** and no "back to landing" arrow anywhere.

---

## 9. Authentication screens

All use `AuthLayout` (§6.9).

1. **Sign in** `/login` — `FormCard` title **"Sign in to your vault"**, subtitle "Continue to the Egora Treasury workspace". A full-width outline **SSO** button → `/login/credentials`. Divider with "Or with email" (hairline either side). Form: **Email** (placeholder `name@company.com`, required), **Remember me** checkbox, primary **"Sign in to Egora"** (disabled until the email matches `^[^\s@]+@[^\s@]+\.[^\s@]+$`; navigates to `/login/verify` with `state.email`). Policy note with an info glyph: "Access is gated by your organization’s security policy. By signing in you agree to the **Security Terms** and **Data Handling Policy**." (links).
2. **Verify** `/login/verify` — needs `state.email`, else redirects to `/login`. `BackLink` "Back to sign in", `Badge` "Two-factor verification", title **"Check your email"** (32px/600), "We sent a 6-digit verification code to **na\*\*\*@domain.com**" (first two letters then `***`), six-box OTP, **"Verify code"** (disabled until 6 digits; → `/home`), and a resend line "Resend code in **53s**" counting down each second, then a purple "Resend code" link that resets the code and timer.
3. **Credentials (SSO)** `/login/credentials` — title **"Welcome"**, same subtitle, `BackLink` "Back to email sign in", **Username** (placeholder "Enter your username"), **Password** (eye toggle, "Enter your password"), primary **"Sign in"** (disabled until both filled; → `/home`).

---

## 10. Home

`/home`, wrapper `.home` (flex column gap 24, max-width 1800).

* **PageHeader**: title **"Good morning|afternoon|evening, Pamela"** (by clock: <12, <17, else), subtitle "Here’s what’s happening across your treasury today." Actions: outline **"Manage widgets"** (`LayoutGrid`) and an outline icon button (`SlidersHorizontal`, "Page settings"). Neither does anything yet.
* **KPI row** (`grid repeat(auto-fit, minmax(190px,1fr))`, gap 16), five `KpiCard`s: **Unsettled Deals** (12; amber `Hourglass`; ▼8% green "vs last week"), **Pending Deals** (count of deals with status Pending; blue `Clock`; ▲14% red), **Activated Deals** (green `CheckCircle2`; ▲6% green), **Vol. of Transaction** (compact money, e.g. ₦9.48B; purple `Wallet`; ▲12% green; an inline `<select>` "₦ NGN / $ USD" switching 9,478,350,000 NGN ↔ 5,826,000 USD), **Matured Deals** (slate `BadgeCheck`; ▲3% green).
* **My Deals** panel: title "My Deals", count chip "24 deals", description "All deals you have booked, across every instrument.", action primary **"+ New deal"** (no behaviour yet). Toolbar: search "Search by ref, counterparty or product…", filters **Status** (All statuses; Activated/Pending/Matured/Liquidated) and **Product** (All products; derived), CSV export "my-deals.csv". Table columns: Deal Ref. (purple, tabular), Counterparty, Product, Start Amount (right), Balance Amount (right), Settlement Date, Trade Date, Status (`StatusPill`), row menu (View deal / Edit deal / Liquidate-danger — no behaviour yet). All sortable except actions. Empty: `SearchX` "No matching deals".
* **Workflow** panel: title, count chip "18 items", description "Items moving through approval queues."; `Tabs` **Deal** (`Briefcase`), **Batch Deal** (`Layers`), **Settlement** (`HandCoins`), **Limit** (`Gauge`) each with a count (9/4/5/0); toolbar search "Search by reference, type or user…", **Status** filter, export `workflow-<tab>.csv`; columns Reference, Type, Queue (`from → to`, `to` bold), Originating User (24px initials avatar; "System" gets a `Workflow` icon on a slate avatar), Submitted (muted date-time), Status. Empty states: filtered → `SearchX` "No matching items"; empty tab → the tab icon, "No <tab> items in the queue", "Items will appear here as soon as they are submitted for approval."
* **Split row** (two equal panels, stacked under 1100px): **Reconciliation** (`ArrowLeftRight`, "No reconciliation found", "Reconcile transactions to close gaps between your ledger and bank statements.", soft button "+ Start reconciliation") and **Fixed Income** (`Landmark`, "No fixed income found", "You don’t have any fixed-income instruments recorded yet.", soft button "+ Book fixed income").

---

## 11. Standard page anatomy: List → Form → Details

Every Static Data record type follows the same three pages. Build these once as patterns; each module section then lists only what is specific to it.

### 11.1 List page

* `PageHeader` (title, muted subtitle text, primary **"+ New …"** button with a `Plus`) → `Panel` containing `TableToolbar` + `DataTable` (pageSize 10, row click → details, the name/ID cell is a `cell-link`, the last column is the kebab `Menu`).
* Modules that can pull records swap the "New" button for a **38px outline `+` icon button** (tooltip "New <thing>") beside a primary pull action: Account "Pull Account ▾", Country "Pull", Legal Entity "Pull Legal Entity".
* Multi-table categories wrap the page in `GroupSection` (tabs row).
* Empty states: *no records* (`EmptyState` with the category icon, "No <things> yet", a hint, and a "New …" button) vs *no matches* (`SearchX`, "No matching <things>", "Try a different search term or clear the filters.").

### 11.2 Form page (`/new`, `/:id/edit`)

* `PageHeader` with `backTo` (the list for new; the record for edit) and title "New <thing>" / "Edit <key>". The balanced-layout toggle sits in the header actions (§7.8). When the form is shown in place from a Version 1 details page's "+", `onBack` / Cancel return to that record instead.
* Optional awaiting-approval callout, then `FormLayout` with `FormSection`s and the footer note "Fields marked * are required".
* Buttons: **Cancel** (outline) + **Submit for approval** (primary, `Send` icon) — or **Save** where there is no approval.
* Pages **remount per record** (`key={id ?? 'new'}`), so state never leaks.
* A missing record shows a `Panel` with `EmptyState` (`SearchX`): "<Thing> not found — It may have been recycled. Go back to the list to pick another."
* Validation: errors are computed live but shown only after a field is touched or the form is submitted. Submitting an invalid form saves nothing.

### 11.3 Details page — Versions 1.1 and 2

(Also used in every version by Additional Information, Contact and the Domain Data change details.)

```
┌ PageHeader: ← Country    [☰ All countries ▾] ‹ 3 of 14 ›                 [⋯] ┐
├ ApprovalBanner (when pending / rejected)                                    ┤
├ RecordHero  [flag] Nigeria                                       ● Active   ┤
├ FactCards   [ … ] [ … ] [ … ] [ … ]                                         ┤
├ SectionNav  Basic details · Linked reference data · Address format · …      ┤
├────────────────────────────────────────────────┬───────────────────────────┤
│ DetailSection cards (stacked, full width)      │ Used by   (sticky, 320px) │
│                                                │ Activity                  │
└────────────────────────────────────────────────┴───────────────────────────┘
```

* `PageHeader` (`backTo` the list, title = the type name e.g. "Country", subtitle = `RecordNav`, actions = page `⋯` `Menu`) → `ApprovalBanner` → `.detail-body` (flex column gap 20; `key={record.id}`).
* `.detail-body` contains `RecordHero` → optional plain `FactCards` → `SectionNav` (auto) → `.detail-cols`.
* `.detail-cols` is a 2-column grid `minmax(0,1fr) 320px` (gap 20; one column ≤1100px): the **main column** is a stack of `DetailSection` cards (no masonry, always stacked full-width); the **sticky side column** (`top: 88px`, 124px with a SectionNav; hidden scrollbar) holds **Used by** and **Activity**.
* A `RecordPicker` drawer (left) lets users jump between siblings. There's no slide-out for viewing a record — it's always a normal page.

### 11.4 Details page — Version 1 master/detail

Used by **Account (§12A), Country, Currency, Currency Pair, Holiday Calendar, Legal Entity and Trading Book**, and the same layout is used by the Administration views (§19). Each `*DetailsPage` renders `…DetailsV1` when the version is v1. The shared classes live in `CountryPages.css` (`.country-split`, `.country-mini`, `.country-main`, `.country-edit`, `.country-edit-extra`, `.country-danger`); Account has its own `.acct-*` copies with the same 280px split.

```
┌ PageHeader: ← Country (+)                                  [Edit] [Deactivate] ┐
├──────────────────────┬──────────────────────────────────────────────────────────┤
│ Mini list (280px,    │ ApprovalBanner                                           │
│ sticky)              │ RecordHero                                               │
│ [Search countries…]  │ FactCards with icons ×4                                  │
│ ▌Nigeria   NG        │ DetailSection cards                                      │
│  United States  US   │ Used by                                                  │
│  …                   │ Activity                                                 │
│                      │ ┌ ─ ─ Recycle this country ─ ─ ─ ─ ─ [Recycle country] ┐ │
└──────────────────────┴──────────────────────────────────────────────────────────┘
```

*Header*
* Title = the type name inside `.page-header__title-combo`, followed (view mode only) by the dashed **"+"** (§6.3). For Country, Currency, Pair, Calendar and Trading Book it is a ghost `IconButton` ("New country" / "New currency" / "New currency pair" / "New calendar" / "New trading book") that renders that module's **create form in place** (no URL change; the form's back arrow and Cancel return to the record). Account and Legal Entity use a `Menu` for the "+" (pull options plus **Create from scratch** — muted, hint "Enter every detail manually").
* Actions = small buttons (`.btn--sm`, group gap 8): view mode **Edit** (primary, `Pencil` 14) + module extras such as **Deactivate** (neutral, `Power` 14; shown for Active or pending records). Both are disabled while pending, with title "A change is waiting for approval". Edit mode: **Cancel** (neutral) / **Save** (primary) only. No ⋯ menu.

*Body:* `.country-split` = grid `280px minmax(0,1fr)`, gap 20, `align-items: start` (one column under 1100px).
* **Left mini list** `.country-mini`: white, radius 14, no border, sticky `top: 80px`, max-height `calc(100vh − 100px)`. Search strip: padding 12, bottom hairline, `SearchField` 32px / 13px. List: hidden scrollbar; rows `.picker__item` with padding `7px 14px`, gap 1, title 12.5px (one line, ellipsis, optional 16px flag), subtitle 11.5px tabular muted; the current row is purple-50 with a 3px purple left bar and purple text; hover `#faf9fc`. Clicking a row opens that record (and leaves edit/create mode). No-match line "No <things> match “q”." (padding 16, 12.5px muted). Under 1100px it becomes static with max-height 320px.
* **Right column** `.country-main` (flex column, gap 14, keyed by record id), top to bottom:
  1. `ApprovalBanner` ("Edit and resubmit" switches to inline edit);
  2. `RecordHero`;
  3. **icon `FactCards`** (§6.7);
  4. the module's `DetailSection` cards;
  5. `UsedByList` (where the module has it);
  6. an **Activity** `Panel` — below the cards; there is no side column;
  7. the bottom **recycle strip** `.country-danger`: `margin-top 40px`, padding `14px 18px`, 1px **dashed `#f0b4b4`** border, radius 12 — a bold 13.5px "Recycle this <thing>" over 12.5px muted "Recycles the <thing>. This can’t be undone.", and a small `.btn--sm-danger` **"Recycle <thing>"** (`Trash2` 14). **This strip is the only place Recycle appears in Version 1** (the action hooks are called with `allowDelete: false`).
* **Inline edit:** Edit keeps the URL. The hero, fact cards, detail cards, Used by, Activity and recycle strip hide, and one compact `DetailSection` "**Edit <thing>**" — "Change what you need, then save." (padding `14px 22px 6px`, title 14.5px) — shows `.country-edit`: a 2-column grid (gap `10px 20px`; one column ≤640px) with compact fields (labels 12px, inputs 32px / 12.5px, lookup `+`/`×` 24px). Optional `.country-edit-extra` blocks follow (a hairline, a 12px uppercase muted heading such as "ADDITIONAL INFORMATION", and a compact `KeyValueEditor` with 32px inputs). Save with no differences → toast "No changes to submit"; otherwise `submitEdit` → the same toast as the full form (e.g. "Changes to “<name>” submitted for approval"), back to view mode where the banner shows "Changes pending approval".
* There is no `RecordNav`, `RecordPicker`, `SectionNav` or side column.
* The list row-menu **Edit** still opens the `/edit` form page; the view's **Edit** edits in place.


---

## 12. Static Data → Account

Base route `/static-data/account/accounts` (routes `/new`, `/:id`, `/:id/edit`). Single table. Wrapper `.acct-page` (flex column, gap 14, max-width 1800). Approval (maker-checker): yes for create, edit and deactivate; **pulled accounts arrive live**.

**The Account module differs by app version.** `AccountsListPage`, `AccountDetailsPage` and `AccountFormPage` each check `useAppVersion()`: in **Version 1** they render the screens in `src/pages/AccountPagesV1.jsx` (`AccountListV1`, `AccountDetailsV1`, `AccountFormV1` — §12A); in **Versions 1.1 and 2** they render the older **Account Definition** screens (§12B). Both read and write the same `accountsStore`.

**Account record fields** (`data/accounts.js`): `id`, `accountId` (`ACC` + 8 digits, generated), `number` (6–20 digits, unique), `name`, `accountType` (a value of the `accountType` domain), `currency`, `legalEntityId`, `branch`, `coreBankingNo`, `externalRef`, `effectiveDate`, `multicurrency`, `defaultCharge`, `portfolioManaged` (booleans), `attributes` (`[{id,name,value}]`), `customerId` (set when pulled), plus the Account Definition fields (`processingOrg`, `role`, `glAccount`, `interfaceOrder`, `parentId`, `endOfYearAccount`, `lastClosingDate`, `comment`, `checkBalance`/`frequency`/`day`/`rule`/`dateRoll`, `activeFrom`, `activeTo`, `accountSubtype`, `lifecycle` Enabled/Disabled, `interestBearing`, `billing`, `statement`), `createdBy`, and the approval-store fields (`status`, `pending`, `activity`, `createdAt`, `updatedAt`). Change-history labels exist for all of them (e.g. Branch, Core banking acct. no., Multicurrency account, Default charge account, Portfolio managed account, Effective date; booleans display Yes/No). Branches: **Head Office - MWML, Lagos Island Branch, Abuja Branch, Port Harcourt Branch**.

**Status shown to users.** `accountStatus(a)`: Pending approval / Rejected win; a deactivated record reads Disabled; otherwise the Enabled/Disabled `lifecycle`. **Version 1 relabels** Enabled → **Active** and Disabled → **Inactive**, so v1 shows **Active / Inactive / Pending approval / Rejected**.

### 12A. Version 1 — "Account"

#### 12A.1 List (`AccountListV1`)
* **PageHeader**: title **"Account"**, subtitle "Accounts with their number, branch, type, currency and legal entity." Actions, left to right: a **38px outline icon button `+`** (`Plus` 18px, tooltip/aria "New account") → `/new`; then the primary **"Pull Account ▾"** button (§12A.2). There is no labelled "New account" button.
* **Toolbar** (`TableToolbar`): search "Search number, name, branch or legal entity…" (matches number, name, branch, legal-entity short name); filters **Type: All**, **Ccy: All**, **Status: All** (Active / Inactive / Pending approval / Rejected); icon **Export** → `accounts.csv` (Number, Name, Branch, Type, Ccy, Legal entity, Status) with toast "Exported N accounts".
* **Table** (`DataTable`, `compact`, pageSize 10, row click → view page). Columns: **S/N**, **Number** (purple bold tabular), **Name** (may wrap), **Branch** (may wrap), **Type**, **Ccy** (code chip), **Legal Entity** (short name), **Status** (`StatusPill`), and the actions column. Number → Status are sortable. The **actions column header is a `ColumnPicker` `+`** that shows/hides Name, Branch, Type, Ccy, Legal Entity and Status (S/N and Number are always shown).
* **Row ⋯ menu**: **View**, **Edit** (→ the `/edit` form page), **Deactivate** (reason modal, §7.2). **No Recycle** in the row menu — Recycle is only at the bottom of the view page.
* Pagination: compact Version 1 style (`‹ 1 2 … 10 ›`) with the rows-per-page dropdown.
* Empty states: no accounts → `Wallet` "No accounts yet / Add the first account to start posting."; no matches → `SearchX` "No matching accounts".

#### 12A.2 "Pull Account ▾" dropdown (`components/PullMenu.jsx`)
Primary button: `Download` 16px + "Pull Account" + `ChevronDown` 15px (rotates 180° while open). Clicking opens a fixed popover under the button, right-aligned: 340px wide, white, 1px line border, radius 14, padding 10, shadow `0 12px 32px rgba(27,27,31,.14)`, `menu-in` entrance. Heading **"PULL ACCOUNTS"** (11px uppercase muted). Below, a **2-column grid of tiles** (gap 8): each tile is a 1px-bordered card (radius 12, padding 12) with a 34px purple-100 icon square (purple-700 icon, 18px, stroke 1.6), a bold 13.5px title and a 12px muted description; hover/focus → purple-50 background, purple-200 border, lifts 1px.
* **Individual** (`User`) — "One account, or one customer’s accounts"
* **Multiple** (`Users`) — "Several account numbers at once, typed or from a CSV"

Choosing a tile closes the popover and opens the Pull Account pop-up **in that mode**. Outside click, Esc, scroll or resize closes the popover.

#### 12A.3 Pull Account pop-up (`components/PullAccountModal.jsx`)
`Modal` size **xl** (1040px). Title **"Pull Account — Individual"** or **"Pull Account — Multiple"**; description "Bring accounts in from core banking." The mode is fixed by the dropdown — **there is no Individual/Multiple switch inside the pop-up**. Data comes from the mock core-banking source (§21).

**Searching (all modes).** Nothing is fetched while typing. The user clicks **Search** (neutral button, `Search` icon) or presses **Enter**; a **loading panel** then shows for about **1 second** before results appear: a 1px-bordered panel (radius 12, bg `#fcfbfe`, padding 18) with a 22px spinner (purple-100 ring, purple-600 top segment, 0.7 s spin), a bold message ("Searching for “4510”", "Loading accounts for CUS0001001" or "Looking up accounts") over "Fetching from core banking…" (12px muted), and **five shimmering skeleton bars** (14px tall, widths 96% → 68%). While loading, the Search button reads **"Searching…"** and every search button is disabled.

**Tab to fill.** In the Account number field, **Tab** fills in the best match's full account number (or the sample `0000451001` when empty) and runs the search. In the Customer ID field, **Tab** completes to the first matching customer ID (or `CUS0001001` when empty) and runs the search. Neither re-runs a search that's already showing.

**Individual → tabs** (`Tabs`, under the title): **By account** (`Wallet`) and **By customer detail** (`Users`).

* **By account** — one row: **Account number** field (placeholder "Type an account number, name or customer ID — Tab fills the best match") + **Search**. Matches any account whose number, name, customer ID or customer name contains the text; the **first match** is used. Result:
  * a slim **match banner** (`.pull-match`: purple-50 background, 1px purple-200 border, radius 12, padding `12px 16px`): a 40px white rounded tile with a purple `Wallet` icon; the account name (14.5px/600, one line, ellipsis) over "number · CUSTOMER NAME (CUS…)" (12.5px muted); three chips — Type (purple-100/purple-700), Currency and Branch (white pills, 12px/500); and the account's `StatusPill` on the right;
  * below it, the **checklist of all that customer's accounts** (see below), with the matched account **highlighted** (purple-50 background + 3px purple inset bar on the left) and **pre-ticked** (the others start unticked).
  * No match → "No account in core banking matches “…”."
* **By customer detail** — two fields side by side, then **Search**: **Account type** (select: "All account types" + every active value of the `accountType` domain) and **Customer ID** (placeholder "e.g. CUS0001001 — Tab fills in a customer"). Only the first token is used; the first customer whose ID contains it is shown. Changing the account type after a search re-runs it (with the loading panel). Result: the checklist with **every account ticked**. Not found → "No customer in core banking matches “…”."
* **Checklist** (`AccountChecklist`): a 1px-bordered box (radius 12). Header strip (`#f6f4fb`, 12.5px muted): **"Select all (N)"** checkbox on the left; on the right "**CUSTOMER NAME** · CUS… · N accounts · M selected". Rows scroll inside the box (max 340px, hidden scrollbar) under a sticky column header (`#f3f2f6`, 11.5px/700): ☐ · **Number** · **Name** · **Type** · **Ccy** · **Branch** · **Core Banking No.** · **Status** (grid `18px 110px 1.8fr 1.2fr 48px 1.4fr 120px 104px`, gap 12, row padding `8px 14px`, 12.5px, each cell one line with ellipsis, hover purple-50). Status is a `StatusPill` (Active or Inactive). **Every account can always be ticked and pulled** — nothing is greyed out or labelled as already in Egora.
* **Footer**: Cancel (neutral) + primary **"Pull for <CUSTOMER NAME> (N)"** — disabled until at least one account is ticked (reads "Pull" before any search).

**Multiple** — where the tabs would be, a purple label **"Several accounts at once"**. Two-column layout (`1.3fr | 1fr`):
* left: **Account numbers** textarea (4 rows) — placeholder "Paste account numbers — separated by commas, or one per line" followed by the sample line `0000451001, 0000452001, 0000453001`. Numbers may be separated by new lines, commas, spaces or semicolons; duplicates are ignored; each token must **exactly** match an account number in core banking. There is **no account-type select** in this mode.
* right: three buttons — **Upload CSV** (neutral, `FileUp`; `.csv` only, otherwise toast "Please upload a .csv file"; every cell that is 6+ digits counts as an account number, so header rows and extra columns don't matter; none found → toast "No account numbers found in that file"; duplicates removed; fills the textarea comma-separated and searches), **Try sample** (soft; fills the first two account numbers of the first five customers — 10 numbers — and searches) and **Search** (primary). Loading message: "Looking up accounts".
* Results: a warning `Callout` "Not found in core banking: X, Y." for numbers with no match; "No accounts found." when nothing matched; otherwise a bordered box with header **"Select all (N)"** and "N accounts found · **M selected**", and one row per account — ☐ · **Number** · **Name** · **Customer** (muted; tooltip = customer ID) · **Ccy** · **Branch** · **Type** · **Status** (same 8-column grid as the checklist). All rows start ticked.
* Footer: Cancel + primary **"Pull N accounts"** (reads "Pull accounts" and is disabled at 0).

#### 12A.4 Pulling screen, toast and write rules
Clicking the Pull button replaces the pop-up content with a **pulling screen** for **3.4 s**; meanwhile the footer is hidden and the pop-up can't be closed (Esc/scrim ignored).
* Centre: a **132px SVG progress ring** (radius 38, 5px stroke; track purple-50 fill / purple-100 stroke; arc purple-600 with round caps and a soft purple glow), starting at 12 o'clock and filling with an ease-out curve; in the middle the **live percentage** (30px/600 purple-700, tabular, small "%").
* Title **"Pulling from core banking"** (18px/600); below, "N accounts for **CUSTOMER NAME**" (Multiple: "N accounts for **K customers**", K = distinct customers among the ticked accounts); a purple-50 pill with a live counter "**X** of N accounts".
* A **four-step list**, ticking off as progress passes 0%, 28%, 58% and 82%: **Connecting to core banking**, **Fetching account details**, **Validating records**, **Saving to Egora**. Done = green filled 20px circle with a white check; active = purple ring with a pulsing dot and bold ink text; pending = hollow grey circle.
* Footer line "Please keep this window open". Animations respect reduced motion.

Then the accounts are written, the pop-up closes, and the **rich toast** (§6.6) drops in at the top centre: title **"Accounts pulled"** (or "Account pulled" for one) and "N accounts from <CUSTOMER NAME | K customers> added to Account."

`accountsStore.pull({ customer, account })`:
* **New account number** → `insert` as a live record, no approval: status from core banking (Active or Inactive; Inactive also sets `lifecycle: 'Disabled'`), legal entity = the customer's entity (EGORA or MERISTEM), `effectiveDate` and `activeFrom` = today, `customerId`, next `accountId`, `createdBy` = current user, plus the Account Definition defaults (processingOrg/role ALL, interfaceOrder Single, accountSubtype Settlement, empty attributes…). Activity "Pulled from core banking". New records appear at the top of the table.
* **Number already in Egora** → refreshed in place via `amend`: name, type, currency, branch, core-banking number, the three flags and `customerId` are updated; status, legal entity and effective date are left alone. Activity "Refreshed from core banking". No duplicate is created and nothing in the UI says it already existed.

#### 12A.5 View page — master/detail (`AccountDetailsV1`)
Follows §11.4, with these specifics:
* **PageHeader**: back arrow → list; title **"Account"** followed (view mode only) by the dashed **"+"**, a `Menu` (aligned start, label "New account") with: **Pull individual account** (`Wallet`) → Pull Account pop-up in Individual mode; **Pull multiple accounts** (`Wallet`) → Multiple mode; **Create from scratch** (`Pencil`, muted, hint "Enter every detail manually") → `AccountFormV1` rendered **in place**. Actions (small buttons): view mode — **Edit** (primary, `Pencil`; disabled while pending) and **Deactivate** (neutral, `Power`; hidden when Inactive; disabled while pending; opens the reason modal); edit mode — **Cancel** and **Save** only. No ⋯ menu.
* **Layout** `.acct-split`: grid `280px | 1fr`, gap 20 (one column under 1100px).
* **Left — mini list** (`.acct-mini`): white, radius 14, sticky at `top: 80px`, max-height `calc(100vh − 100px)`. Top strip (padding `8px 10px`, bottom hairline): a 32px-high search "Search accounts…" filtering by name or number. Rows: name 12.5px/600 on one line with ellipsis, number 11.5px tabular muted underneath. No matches → "No accounts match “…”."
* **Right** (`.acct-main`, flex column, gap 14), in view mode:
  1. `ApprovalBanner` (its "Edit and resubmit" opens inline edit; deactivate note "It will no longer be offered for new postings.").
  2. `RecordHero`: `Wallet` tile, tag = account number, title = name, subtitle "Type · Ccy · Branch", status pill, highlight chip "Effective dd/mm/yyyy".
  3. Icon `FactCards`: **Currency** (`Coins`, purple) · **Branch** (`Building2`, blue) · **Created** (dd/mm/yyyy, `CalendarPlus`, green) · **Last updated** (date · time, `History`, amber).
  4. `DetailSection` **"Basic Info"** — description "How the account is classified, who owns it and where it sits." — fields **three per row** (two under 1100px, one under 640px; row padding `12px 0`, values 13.5px, no divider under the last row): **Number, Name, Type, Core Banking Acct. No., Multicurrency Account** (Yes/No), **Legal Entity, Currency, Branch, Created Date** (date · time), **Effective Date** (dd/mm/yyyy), **Default Charge Account, Portfolio Managed Account** (Yes/No), **External Reference, Status**. (Created By is not shown.)
  5. `DetailSection` **"Additional information"** — "Extra facts kept against the account." — each attribute as name → value in the same 3-per-row grid; "None defined" when empty.
  6. `Panel` **"Activity"** (`ActivityTimeline`).
  7. At the very bottom (`margin-top: 40px`) the **recycle strip** (`.acct-danger`): "**Recycle this account**" over "Recycles the account. This can’t be undone." and a small outlined red **"Recycle account"** button (`Trash2`) that opens the recycle reason modal. This is the **only** place Recycle appears in Version 1.

#### 12A.6 Inline edit on the view page
Clicking **Edit** keeps the same URL. The hero, fact cards, view cards, Activity and recycle strip are **hidden**; the right side shows a single compact `DetailSection` **"Edit account"** (padding `14px 22px 6px`, title 14.5px) containing `.acct-edit` — a **two-column** grid (gap `10px 20px`; one column under 640px) with compact inputs (labels 12px, inputs 32px high / 12.5px, lookup `+`/`×` buttons 24px). Order, row by row:
* **Number** (read-only) | **Name\***
* **Type\*** (lookup `accountType`) | **Core Banking Acct. No.**
* **Legal Entity\*** (lookup `entity`) | **Currency\*** (lookup `currency`)
* **Branch\*** (select) | **Effective Date\*** (date)
* **External Reference**
* a full-width row of checkboxes (12.5px): **Multicurrency Account**, **Default Charge Account**, **Portfolio Managed Account**
* a hairline, then **"ADDITIONAL INFORMATION"** (12px uppercase muted) and a compact `KeyValueEditor` (32px inputs, 32px remove column, small "+ Add attribute").

Created By, Created Date and Status are not editable and aren't shown. Validation is the same as the form (errors appear after a field is touched or Save is pressed). **Save**: nothing changed → toast "No changes to submit" and back to view; otherwise `submitEdit` → toast "Changes to <number> submitted for approval" → back to view, where the banner shows "Changes pending approval" (the old values stay until a second user approves). **Cancel** discards. Opening another account from the mini list leaves edit mode.

#### 12A.7 Create / edit form page (`AccountFormV1`)
Routes `/new` and `/:id/edit` (the row-menu **Edit** opens this page; "Create from scratch" renders it in place). `PageHeader` back arrow (list for new, the record for edit), title **"New account"** / **"Edit <number>"**, and the **balanced-layout toggle** (`Columns2`, §7.8) at the right. Awaiting-approval callout when relevant. `FormLayout` with note "Fields marked * are required" and buttons **Cancel** (outline) + **Submit for approval** (primary, `Send`). **Sections have no +/− fold button** in either layout:
1. **Account Details** — Number\* (placeholder "e.g. 0000012526", numeric, read-only when editing), Name\* ("e.g. OGUNSANWO ANJOLA"), Type\* (lookup `accountType`, "Select Type"), Core Banking Acct. No. ("e.g. 0000012526"), External Reference ("e.g. NYUSDSETTLEMENT001").
2. **Entity & Branch** — Legal Entity\* (lookup `entity`), Currency\* (lookup `currency`), Branch\* (select of the four branches), Effective Date\* (date, defaults to today), **Status** (greyed-out, disabled — "Pending approval" on a new account, the current status when editing).
3. **Account Options** — checkboxes Multicurrency Account, Default Charge Account, Portfolio Managed Account.
4. **Additional information** (Optional) — `KeyValueEditor` ("Attribute name" / "Attribute value").

Balanced layout: Account Details | Entity & Branch side by side (headers hidden), then Account Options and Additional information full width below. Validation messages: "Enter the account number." / "Use 6–20 digits." / "<n> already exists" / "Enter the account name." / "Choose an account type." / "Choose the legal entity." / "Choose a currency." / "Choose a branch." / "Enter the effective date." / "Give every attribute a name and a value, or remove it." Submit: new → `submitCreate` (with the Account Definition defaults and `activeFrom` = effective date) → success dialog "<number> was submitted for approval. A second user must approve it before it takes effect."; edit → no changes → toast "No changes to submit", otherwise `submitEdit` → toast "Changes to <number> submitted for approval" → record.

### 12B. Versions 1.1 and 2 — "Account Definition"

#### 12B.1 List
Title **"Account Definition"**, subtitle "Internal accounts with their account type, currency, owning entity, settle settings and GL account.", button **"+ New account"**. Search placeholder "Search account ID, number, name or GL account…". Filters: **Account type**, **Currency**, **Status** (Enabled / Disabled / Pending approval / Rejected). Table (compact, pageSize 10): **Account ID** (bold tabular link), **Account Name**, **Processing Organization** (short name or "All"), **Currency** (code chip), **Account Type**, **External Ref**, **Interface Order**, **Status** (pill), **Legal Entity**, **Creation Date** (dd/mm/yyyy), **Created By**, actions. Export `accounts.csv` (13 columns).

#### 12B.2 Form (Version 1.1 sections in order; Version 2 layout below)
1. **Account Details**: Account ID (read-only, generated `ACC` + 8 digits, next = max+1, starting `ACC00012301`), Account Number (required, **6–20 digits**, unique; read-only when editing), Account Name (required), Legal Entity (LookupField `entity`, required; changing it clears Role), Processing Organization (LookupField `processingOrgAll`, required), Currency (LookupField `currency`, required), Account Type (LookupField `accountType` from the `accountType` domain, required), GL Account (required in v1.1 — **not asked for in v2**, where the Account ID identifies the account), Comment (textarea).
2. **References & routing**: Role (`roleAll`, filtered to ALL + the entity's roles), External Ref, Interface Order (select Aggregated/Single, required), Parent (`account`, can't be itself), Parent ID (read-only, from parent), End of Year Closing Account (`account`), Last Closing Date (date), Creation Date (read-only), Created By (read-only).
3. **Settle Account Details** — **only rendered (and only validated) when Account Type = "Settlement Account"**: Active From (required date, defaults today), Active To (must be after From), Account Subtype (select Cash/Securities/Settlement/Suspense/Nostro/Margin, required), Status (Enabled/Disabled, required), and three checkboxes Interest Bearing / Billing / Statement.
4. **Check Balance**: a "Check Balance" checkbox; when ticked, required selects **Frequency** (Daily/Weekly/Monthly), **Day** (Business Day/Calendar Day/Month End), **Rule** (Follow Calendar/Ignore Calendar), **Date Roll** (Following/Preceding/Modified Following/None). Unticking clears them.
5. **Additional information** (optional): `KeyValueEditor` ("Attribute name" / "Attribute value"); every row needs a name and a value ("Give every attribute a name and a value, or remove it."). Stored as `{id,name,value}`, mapped to `{key,value}` at the editor boundary.

Validation messages: "Enter the account number." / "Use 6–20 digits." / "`<n>` already exists" / "Enter the account name." / "Choose the owning legal entity." / "Choose a processing organization (or ALL)." / "Choose a currency." / "Choose an account type." / "Enter the GL account." / "Choose an interface order." / "An account can’t be its own parent." / "Choose a different account." / "Active To must be after Active From." If no number is supplied (v2) it is derived from the Account ID digits.

**Version 2 layout:** one card "Account Details" (row 1, col 1, two columns — fields interleaved: Account Name, Legal Entity, Account ID, Role, Processing Organization, Creation Date, Currency, Created By, Account Type, End of Year Closing Account, External Ref, Last Closing Date, Interface Order, Parent, Comment, Parent ID, plus a bordered "Check Balance" fieldset whose four selects are disabled until ticked), "Settle Account Details" (col 2, only for Settlement Account, with the three flags as labelled rows with checkboxes) and "Additional information" (col 3).

Submit: new → `submitCreate` → success dialog; edit → `submitEdit` → toast "Changes to ACC… submitted for approval" → details.

#### 12B.3 Row actions
View, Edit, Deactivate (not for Inactive), Recycle (simple confirm: "Recycle account? “name” (ACC…) will be recycled. This can’t be undone."). Deactivate confirm: "Deactivate ACC…? It will no longer be offered for new postings. Existing records keep it. A second user must approve this first."

#### 12B.4 Details
Header title "Account", `RecordNav` "All accounts", page ⋯ menu (Edit, Deactivate, Recycle). `RecordHero`: `Wallet` tile, tag = Account ID, title = name, subtitle "`type · currency · subtype`", status, highlights: "GL <code>", "Active dd/mm/yyyy → dd/mm/yyyy|open", and "Balance check <frequency>" when enabled. **v1.1:** `FactCards` (Account number · Interface order · Created "dd/mm/yyyy by X" · Last updated) → `SectionNav` → main: "Account details" (Account ID, number, name, legal entity link, processing org, role, currency, type, GL, external ref, interface order, parent/end-of-year links, last closing date, creation date, created by, comment; plus a "Child accounts" list), "Settle account details", "Check balance", "Attributes" (table with count chip) | side: Activity. **v2:** three side-by-side cards `Account Details | Settle Account Details | Attributes` (grid `2.2fr / .62fr / 1fr`) with an Activity panel beneath. `RecordPicker` "Accounts" (search ID/number/name; status filter Enabled/Disabled/Pending approval/Rejected).


---

## 13. Static Data → Country

Base `/static-data/countries/country-configuration`. Wrapper `.country-page`. Approval: yes for hand-made creates, edits and deactivations; **pulled countries arrive live** (no approval). The list is the `CountriesTable` component embedded in `CountryListPage` (no `GroupSection` tab row). Country fields: `iso2`, `name`, `timeZone`, `currency`, `effectiveFrom`, `effectiveTo`, `addressFormat`, `attributes [{key,value}]`, `usage {legalEntities, accounts}` + approval fields. (Countries have **no ISO numeric code and no default holiday calendar**.)

### 13.1 List (all versions)
Title **"Countries"**, subtitle "Define and manage countries used in the treasury application." Header actions, left to right: a **38px outline icon button `+`** (`Plus` 18px, tooltip "New country") → `/new`, then the primary **"Pull"** button (`Download` 16px) → Pull countries (§13.5). Search "Search by ISO code or name…". Filters **Currency**, **Time zone** (full label), **Status** ("All statuses"; Active / Inactive / Pending approval / Rejected). Columns (pageSize 10, not compact): **ISO Code** (purple bold), **Name** (20px flag + name link, may wrap), **Time Zone** (two-line: bold "(UTC+01:00)" over zone name), **Currency** (code-link chip → Currency list), **Effective From**, **Effective To** (dd Mon yyyy, muted), **Status**, actions. Export `countries.csv` (ISO code, Name, Time zone, Currency, Effective from, Effective to, Status) → "Exported N countries". Empty: `Globe` "No countries yet" / "Pull countries from the ISO 3166 reference to start linking currencies." with a **Pull** button; no matches → `SearchX` "No matching countries".

### 13.2 Form (sections)
1. **Identification**: ISO Code (required, exactly 2 letters, auto-uppercased, unique, read-only on edit; placeholder "NG"), Name (required, "e.g. Nigeria"). Messages: "Enter the ISO code." / "Use exactly 2 letters (ISO 3166-1 alpha-2), e.g. NG." / "NG already exists." / "Enter the official ISO short name."
2. **Regional settings**: Time Zone (required select of **18** zones, e.g. "(UTC+01:00) West Africa Time — Lagos"; "Choose a time zone."), Default Currency (required, active currencies as "NGN — Nigerian Naira"; "Choose a default currency."). Editing the time zone of a country with legal entities shows the warning callout "This changes cut-offs and trade-date roll for **N legal entities** domiciled in <country>."
3. **Validity**: Effective From (required, defaults today; "Choose a start date."), Effective To (required, defaults 2099-12-31; "Choose an end date." / "Must be after Effective From.").
4. **Messaging** (optional): **Address Format** textarea (monospace; default `{Street}\n{City} {Postcode}\n{Country}`) with an "Insert" token row (**Street / City / Postcode / Country** pills that inject `{Token}` at the cursor) and a live **"Prints on SWIFT messages as"** dashed monospace preview (upper-cased; lines > 35 chars highlighted red with "Line N is longer than 35 characters and will be cut off on SWIFT messages.").
5. **Additional information** (optional): `KeyValueEditor` ("e.g. Region" / "e.g. West Africa"); "Give every attribute a name."

Balanced layout: Messaging on the left; Identification, Validity, Regional settings stacked on the right; Additional information full width below. Submit → success "<name> was submitted for approval. A second user must approve it before it takes effect." (create) or toast "Changes to “<name>” submitted for approval" + details (edit).

### 13.3 Row actions
View, Edit, Deactivate (Active or pending; disabled while pending), **Recycle**. Deactivate → `ConfirmDialog tone="primary"` "Deactivate <name>?" — "Effective To will be set to <date> and <name> will be hidden from pick-lists. Existing records keep it. A second user must approve this first." (confirm "Submit for approval") → toast "Deactivation of “<name>” submitted for approval". Recycle is blocked while legal entities/accounts reference it: "<name> can’t be recycled" — "It’s still used by N legal entities and M accounts. Deactivate it instead — it’s hidden from pick-lists but stays on historical records." with reference groups Legal entities / Accounts, **Close** and **Deactivate instead**; otherwise "Recycle country?" — "“<name>” (NG) will be recycled. This can’t be undone." → toast "“<name>” recycled".

### 13.4 Details
**Version 1 — master/detail (§11.4).** Mini rows = flag + name, subtitle ISO code; search "Search countries…". "+" = `IconButton` "New country" (form in place). Header extra: **Deactivate** (neutral, `Power`; shown when Active or pending; plain `ConfirmDialog`, no reason). Hero: flag tile (30px), title = name, subtitle = Region attribute, status, highlights: effective note ("In effect for 6 years") and "Local time hh:mm". Icon FactCards: **Currency** (`Coins`, purple) · **Time zone** (offset, `Clock`, blue) · **Effective from** (`CalendarClock`, green) · **Last updated** (`History`, amber). Cards: **Basic details** ("Identification, regional settings and validity." — ISO code, Name, Time zone "label — city", Default currency "NGN — Nigerian Naira", Effective from, Effective to), **Linked reference data** (one `LinkTile`: Default currency "NGN · Nigerian Naira", meta "T+2 · ACT/365"), **Address format** (SWIFT preview, sample "12 Marina Road"/"101241"), **Attributes** table ("No attributes recorded."), then **Used by** (Legal entities, Currencies, Accounts), Activity, strip "Recycle this country". Inline edit fields: ISO Code (read-only) | Name\*, Time Zone\* | Default Currency\*, Effective From\* | Effective To\*, then ADDITIONAL INFORMATION ("e.g. Region" / "e.g. West Africa"). Address format is not editable inline (use the full form).

**Versions 1.1 / 2 (§11.3).** Title "Country", `RecordNav` "All countries", page ⋯ menu (Edit, Deactivate, Recycle). Same hero and cards as above (plain FactCards); side column: Used by + Activity. Banner deactivate note: "Effective To becomes <date> and the country will be hidden from pick-lists." `RecordPicker` "Countries" (search "Search ISO code or name…").

### 13.5 Pull countries (`components/PullCountriesModal.jsx`, all versions)
Clicking **Pull** (header or empty state) opens a `Modal` size **lg** titled **"Pull countries"**, description "Bring countries in from the ISO 3166 reference." There is nothing to choose; it can't be closed and has no footer. It goes straight to the pulling screen (same ring / percentage / steps as §12A.4) for **2.6 s**: heading "Pulling from ISO 3166 reference", "**N countries** in the reference", pill "**X** of N checked", steps **Connecting to ISO 3166 reference** (0%), **Fetching country codes** (28%), **Matching existing countries** (58%), **Saving to Country** (82%), footer "Please keep this window open". Then each reference row goes through `countriesStore.pull(ref)`:
* new ISO code → `insert`, live, no approval: name/time zone/currency/region from the reference, Effective From today, Effective To 2099-12-31, default address format, attribute Region; activity "Pulled from ISO 3166"; usage 0/0;
* existing code → only the ISO short name is refreshed, and only when it differs and nothing is pending (`amend`, activity "Refreshed from ISO 3166" with the diff); otherwise skipped.

The modal closes and the **rich toast** shows **"Countries pulled"** — "N countries added · M refreshed from the ISO 3166 reference." — or **"Countries are up to date"** — "Countries are up to date — nothing new in the ISO 3166 reference."

---

## 14. Static Data → Currency (Currency Definition & Currency Pairs)

Category tabs **Currency Definition | Currency Pairs** (via `CurrencySection`/`GroupSection`). Wrapper `.ccy-page`. Approval: yes (both). Currency records carry `isoNumeric` and `attributes`; they do not carry a holiday calendar.

### 14.1 Currency Definition — list
Title "Currency Definition", subtitle "Define and manage currencies used in the treasury application.", **"+ New currency"**. Search "Search by ISO code, numeric code or name…". Filters **Type** (Major/Minor/Exotic), **Country**, **Day count** (ACT/360, ACT/365, 30/360), **Status** ("All statuses"). Columns (not compact): **ISO Code** (flag + purple code link), **ISO Numeric** (muted tabular), **Name**, **Spot Days** ("T+2"), **Decimals** (centred), **Day Count**, **Ref. Index · Tenor** ("SOFR · 3M"), **Type** (tag: Major purple-50, Minor blue, Exotic amber, plus a red `ShieldAlert` square for risk currencies), **Status**, actions. Row menu: View, Edit, **View currency pairs** (→ `/static-data/currency/pairs?ccy=USD`), Deactivate, Recycle. Export `currencies.csv` (ISO code, ISO numeric code, Name, Country, Spot days, Decimals, Day count, Reference index, Type, Risk currency, Status).

### 14.2 Currency Definition — form (sections)
1. **Identity**: Currency (required select of ISO 4217 currencies not yet set up; disabled when editing; **choosing one auto-fills** ISO code, name, ISO numeric code, decimals = ISO minor unit, plus Ref. Index, Country, Time Zone, Financial Center when empty), ISO Code (read-only), **ISO Numeric Code** (required, digits only, max 3; placeholder "566"; "Enter the 3-digit ISO numeric code." / "Use exactly 3 digits, e.g. 566." / "<num> is already used by <CODE>."), Country (required select of active countries "NG — Nigeria").
2. **Settlement conventions**: Spot Days (T+0…T+3), Rounding (Nearest/Up/Down), Day Count (required), External System Code ("e.g. T24-USD"). Editing spot days or day count shows a warning "This affects value dates and interest on all new <code> deals. Existing deals are not changed."
3. **Precision**: Decimals (0–4; must equal the ISO minor unit, else "ISO 4217 minor unit for XXX is N."), Rate Decimals (0–8).
4. **Benchmark**: Ref. Index (required; ceased indices are labelled "(ceased)" and trigger "<code> stopped being published in <date>. Use its replacement, **<code>**."), Tenor (1M/3M/6M).
5. **Trading hours**: Time Zone (required), Settlement Cut-off, Trading Cut-off (time inputs, optional).
6. **Classification**: Currency Type (required), Financial Center (info callout "“X” doesn’t match the time zone’s city (Y). Check this is intended."), toggles **Risk currency**, **Reporting currency**, **Active** (the Active toggle decides whether an approved currency becomes Active or Inactive).
7. **Comment** (optional).
8. **Additional information** (optional): `KeyValueEditor` ("e.g. Peg" / "e.g. USD 1:1"); "Give every attribute a name."

Balanced layout: left column Identity, Settlement conventions, Comment; right column Precision, Benchmark, Trading hours, Classification, Additional information.

### 14.3 Currency Definition — details
**Version 1 — master/detail (§11.4).** Mini rows flag + code, subtitle name; search "Search ISO code or name…". "+" = "New currency". Header extra **Deactivate** (Active or pending). Hero (flag, tag = ISO code, title = name, subtitle "Country › Financial centre") without highlights. Icon FactCards: **Type** (`BarChart3`, purple) · **Spot days** (`CalendarDays`, blue) · **Decimals** (`Coins`, green) · **Last updated** (`History`, amber). Cards: **Identity** (ISO code, ISO numeric code, Name, Country "NG — Nigeria"), **Settlement conventions** (Spot days, Day count, Rounding, Reference index, Tenor), **Precision** (Decimals, Rate decimals, sample amount "1,234,567.89 USD", sample rate), **Trading hours** (Time zone offset, Financial center, cut-offs with offset), **Classification** (Currency type, Active / Reporting / Risk Yes-No chips, External system code, Comment), **Additional information** (table; "No attributes recorded."), **Linked reference data** (Country tile only, meta = region); then Used by (Currency pairs, Legal entities), Activity, the scoped **Currency pairs** table (§14.4), strip "Recycle this currency". Inline edit: ISO Code (read-only), ISO Numeric Code\*, Country\*, Spot Days\*, Rounding\*, Day Count\*, External System Code, Decimals\*, Rate Decimals\*, Ref. Index\*, Tenor\*, Time Zone\*, Settlement / Trading Cut-off, Currency Type\*, Financial Center, toggles Risk / Reporting / Active, then a Comment textarea, then ADDITIONAL INFORMATION.

**Versions 1.1 / 2 (§11.3).** Header "Currency", `RecordNav` "All currencies", ⋯ menu. Hero highlights: type, "Reporting currency", "Risk currency", "Updated N ago". Banner deactivate note "Active becomes No and it will be hidden from pick-lists for new deals." Same cards; then full width the scoped Currency pairs table. Side: Used by (Currency pairs, Legal entities) + Activity. `RecordPicker` "Currencies" (search includes numeric code).

Deactivate (all versions): "Deactivate USD?" — "USD will be set to Active = No and hidden from pick-lists for new deals. Existing deals and positions keep it. A second user must approve this first." Recycle is blocked while pairs, open positions or legal entities use it ("USD can’t be recycled" — "It’s still used by N currency pairs, M open positions and K legal entities. Deactivate it instead — it stays on existing records but can’t be picked for new ones."); otherwise "Recycle currency?" → "USD recycled".

### 14.4 Currency Pairs — list (all versions)
Title **"Currency Pairs"**, subtitle "How each currency pair is quoted, settled and risk-flagged. Each pair exists in both directions; one is the position reference.", **"+ New currency pair"**. Search "Search currency pair, e.g. EUR/USD…" (`?ccy=` pre-fills it). Filters **Base**, **Quote**. Table (compact, pageSize 10): **S/N**, **Base** and **Quote** (16px flag + "USD-US Dollar"), **Spot Days** ("T+2", centred), **Point Value** (right), **Status**, actions. Row menu: View, Edit, Deactivate (Active or pending), Recycle. Export `currency-pairs.csv` (Base, Quote, Spot days, Point value, Rate type, Basis point, Rate reduction tolerance (%), Rate increase tolerance (%), Amount tolerance round-up/-down, Effective date, Status) → "Exported N currency pairs". Empty: `ArrowRightLeft` "No currency pairs yet" / "Set up a currency pair to start quoting and settling it." + New currency pair; no matches "No matching currency pairs".

**Scoped table** (on a currency's details page, `currency` prop): Panel "Currency pairs for USD" with count, description "Every currency pair that includes USD, in both directions.", action "+ New currency pair" → `/new?base=USD`; export `usd-currency-pairs.csv`.

Pair fields: `base`, `quote`, `spotDays`, `pointValue`, `rateType` (Direct/Indirect), `basisPoint`, `rateReductionTolerance`, `rateIncreaseTolerance`, `amountToleranceRoundUp`, `amountToleranceRoundDown`, `effectiveDate`, `attributes`.

### 14.5 Currency Pairs — form
Title "New currency pair" / "Edit USD/EUR", balanced-layout toggle (`useWideLayout`). Errors show only after Submit.
1. **Currency pair** ("1 unit of the base currency is priced in the quote currency."): Base currency\* and Quote currency\* (active currencies "USD — US Dollar"; disabled when editing) with a ⇄ swap button (create only). "Choose the base currency." / "Choose the quote currency." / "Base and quote must be different currencies." / "USD/EUR already exists."
2. **Quoting**: Spot days\* (number, default 2; "Enter the spot days, e.g. 2."), Point value\* (default 0.0001; "Enter the point value."), Rate type\* (Direct/Indirect), Basis point\* (default 1).
3. **Tolerances** ("Limits applied when a deal is booked against this currency pair."): Rate reduction tolerance (%)\* and Rate increase tolerance (%)\* (default 0.5), Amount tolerance round-up\* and round-down\* (default 0.01).
4. **Validity**: Effective date (optional).
5. **Additional information** (optional, "e.g. Source" / "e.g. Reuters").

Balanced layout: Currency pair + Quoting | Tolerances + Validity, Additional information full width. Create → success "USD/EUR was submitted for approval. A second user must approve it before it takes effect."; edit → "Changes to USD/EUR submitted for approval". Opened with `?base=` the back arrow returns to that currency.

### 14.6 Currency Pairs — details
**Version 1 — master/detail (§11.4).** Mini rows "USD/EUR" + "T+2", search "Search currency pair, e.g. EUR/USD…"; "+" = "New currency pair"; header extra **Deactivate**. Icon FactCards: **Spot days** (`CalendarClock`, blue) · **Rate type** (`Hash`, purple) · **Point value** (`ArrowLeftRight`, green) · **Last updated** (`History`, amber). Cards: **Quoting** (Spot days, Point value, Rate type, Basis point, Sample rate "1 USD = 0.9234 EUR"), **Tolerances**, **Validity** (Effective date), **Additional information**, **Linked records** (base and quote currency tiles, meta = day count); Activity; strip "Recycle this currency pair". Inline edit shows Base/Quote read-only ("USD — US Dollar") plus every quoting, tolerance and validity field and ADDITIONAL INFORMATION.

**Versions 1.1 / 2 (§11.3).** Title "Currency Pair", `RecordNav` "All currency pairs", ⋯ menu. Hero: ⇄ tile, title = overlapping flags + "USD / EUR", subtitle "1 US Dollar priced in Euro", highlights "Spot T+2" and "Direct · Basis point 1". Same cards; side: Activity. `RecordPicker` "Currency Pairs" (subtitle "T+2 · Direct", meta "Point value 0.0001").

Deactivate: "<pair> will be hidden from pick-lists for new deals. Existing deals keep it. A second user must approve this first." Recycle: "Recycle currency pair?" — "USD/EUR will be recycled. This can’t be undone."

---

## 15. Static Data → Holiday Calendar

Base `/static-data/holiday-calendar/holiday-calendars`. Wrapper `.holiday-page`. Approval: yes; **every approved change bumps the version** (v1, v2…).

### 15.1 List
Title **"Holiday Calendar"**, subtitle "Define and manage holiday calendars used in the Treasury application.", **"+ New calendar"** (gated by `CAN_EDIT_CALENDARS`). Search "Search by calendar code, name or country…"; filters **Country** and **Currency**. Columns (compact): **Calendar ISO Code** (flag + purple code), Name, **Country** (the financial centre's country), Currency (code chip, or "—"), **Non-Business Days** ("Sat, Sun"), **Generic Dates** (count, right), **Specific Dates** (count, right), **Version** ("v4"), Status, actions (**View, Edit, Recycle** — no deactivate). Export `holiday-calendars.csv` (includes a Country column) → "Exported N calendars".

### 15.2 Form (single page)
* **Calendar details**: ISO Code (required select of 20 financial centres "NGLAG — Nigeria (Lagos)", `· in use` on taken ones; fixed on edit; choosing one pre-fills Name "<Country> Holiday Calendar" and Currency), Name (required), Currency (optional, "— None —"), Version (read-only; edits show it becoming N+1), Description.
* **Non-Business Days \***: seven day checkboxes Monday…Sunday as bordered chips (checked = purple tint); default Sat+Sun; an info callout "Unchecked days are standard business days. Only ticked days are treated as recurring non-business days for this calendar." Submitting with none ticked shows a confirm "No non-business days selected. This is only valid for markets that run every day (e.g. 24/7). Continue?".
* **Generic Dates** (a foldable pane): recurring holidays. An add-row — Day, Month, Generic Holiday Name, From Year, To Year (blank = every year; 1990–2100; from ≤ to) + **Add** — validates ("Enter a day between 1 and N.", "Enter the holiday name.", "…is already in the list.") and Enter adds. A list (Date | Name editable inline | Applies "Every year"/"From 2026"/"2026–2030" | row `⋯` View/Recycle). A **Set Range** popover (top-right): pick one holiday from a catalogue (common + per-country: Democracy Day, Independence Day…), From/To year (≤ 30 years), **Generate**, tick the per-year rows, **Add Selected** or **Add All** (adds one rule covering the range).
* **Specific Dates** (foldable): one-off dates — Date, Holiday Name / Comment, **Working day** checkbox, **Add Date**; helper text switches between "This date will be an individual holiday (closed)…" and "…a working day, even if it would normally be closed."; list with inline name, working-day checkbox (labelled Holiday/Working day), `⋯` menu (View/Recycle); footer info callout explaining Working day.

Business logic (`isBusinessDay`): a specific date overrides everything; otherwise weekly non-business days and generic dates (within their year range) close the day. `spotDates()` computes trade date and spot date N business days later; `nextHoliday()` finds the next closure.

Buttons: Cancel / **Submit for approval** (no icon). Toast: "Changes to “NGLAG” submitted for approval — version 2". Balanced layout: Calendar details split into two columns (Description stretches), Non-Business Days and the date panes full width.

### 15.3 Details
**Version 1 — master/detail (§11.4).** Mini rows flag + name, subtitle code; search "Search code or name…". "+" ("New calendar") and **Edit** only when `CAN_EDIT_CALENDARS`; there is no Deactivate. Hero (flag, tag = code, title = name, subtitle "Nigeria (Lagos) · NGN") without highlights. Icon FactCards: **Non-business days** (`CalendarDays`, blue) · **Generic dates** (`Tag`, purple) · **Specific dates** (`PartyPopper`, green) · **Last updated** (`History`, amber). Cards: **Basic details** (ISO code, name, currency "NGN — Nigerian Naira", version, description, non-business-day chips), **Generic dates** (table Date | Generic holiday name | Applies), **Specific dates** (table Date | Name/comment | Type "Working day — opened" / "Holiday — closed"); Used by; Activity; strip "Recycle this calendar" (with permission). Inline edit "Edit calendar": ISO Code (read-only), Name\*, Currency ("— None —"/ISO list), Version (read-only "vN"), Description, Non-Business Days checkboxes, **followed by the full Generic Dates and Specific Dates editors** inline. Save → "Changes to “NGLAG” submitted for approval — version N+1".

**Versions 1.1 / 2 (§11.3).** Hero highlights "Version 1", "Next holiday 1 Oct", "Updated <date>"; plain FactCards (Non-business days · Generic dates · Specific dates · Version); same cards; side Used by + Activity.

**Used by** lists **Legal entities** and **Trading books** (active records pointing at the calendar). Recycle is blocked while an active legal entity or trading book uses it: "NGLAG can’t be recycled" — "Can’t recycle NGLAG — it’s used by N legal entities and M trading books. Edit the calendar instead (a new version will be created)." with **Close** and **Edit calendar** (disabled while pending); otherwise "Recycle calendar?" — "“name” (NGLAG) will be recycled. This can’t be undone." → "“name” recycled".


---

## 16. Static Data → Legal Entity

Category tabs **Legal Entity | Additional Information | Contact** (`LegalEntitySection`). Wrapper `.le-page`. The **Legal Entity list page has no tab row** (plain `PageHeader`); the Additional Information and Contact list pages show the tab row (v1/v1.1) so all three stay reachable. *Legal Entity Types live in Domain Data* (`legalEntityType`); the old standalone table and its routes redirect there. The type is picked on the form (§16.3) and shown everywhere by its **category** (e.g. "Bank", "Customer", "Optimal", read from the domain value's comment).

**Entity record fields** (`data/legalEntities.js`): `leId`, `shortName`, `fullName`, `typeCode`, `roles`, `parentId`, `lifecycle` (Enabled/Pending/Disabled), `activeFrom`, `effectiveTo`, `externalRef`, `comment`, `calendar`, plus core-banking facts `swiftBic`, `title` (Mr/Mrs/Ms/Miss/Dr/Chief/Engr/Messrs), `routingNumber`, `portfolioType` (Discretionary/Non-Discretionary/Advisory), `email`, `branch`, `mailDeliveryBranch` (the four account branches), `customerPhoneNo`, `bvn`, `customerNumber`, `city`, `taxIdNumber`, `rcNumber`, `nationality`, `countryOfResidence`, `countryOfRisk`, `industry`, `correspondenceLanguage`, `address`, `cscsAccountNumber`, `salutation`, and `enteredAt`/`enteredBy`, `ids`, `sections`, `usage`, `personal`, `anonymized`.

### 16.1 Legal Entity — list (all versions)
Title **"Legal Entity"**, subtitle "Every organisation Egora trades with: booking entities, counterparties, brokers, custodians and issuers." Header actions: a **38px outline icon `+`** ("New legal entity", gated by `CAN_MANAGE_ENTITIES`) → `/new`, then the primary **"Pull Legal Entity"** (`Download`) → §16.7. Search "Search short or full name…" — **prefix match** on short or full name (no-match text "Names are matched from the start — try the first letters, or clear the filters."). Filters **Role** (25 roles), **Status** (Enabled / Pending / Disabled), **Country** ("NG – Nigeria", from Country of Residence). Columns (compact, pageSize 10): **S/N**, **Name** (full name, bold purple, may wrap), **Type** (type category), **Number** (Swift BIC, else Customer Number, tabular), **Country** (18px flag + ISO code), **Status**, actions. Row menu: View, Edit, **Enable/Disable** (submits a lifecycle edit for approval), **Recycle**, **Anonymize** (danger). Export `legal-entities.csv` (Name, Type, Number, Role, Country, Status). Empty: `Building2` "No legal entities yet" / "Add the first entity to start booking trades." + New legal entity.

Row-action rules:
* The last active Processing Org can't be disabled or recycled ("At least one Processing Org must stay active." in a warning modal).
* Recycle is blocked while the entity is referenced: "<SHORT> can’t be recycled" / "Can’t recycle <SHORT> — referenced by trades, books, SSIs, agreements or accounts." with counts (Trades, Trading books, Child entities, SSIs, Accounts, Agreements, Attributes, Related-entity links) and **"Disable instead"**. Otherwise "Recycle legal entity?" — "“SHORT” (Full name) will be recycled. This can’t be undone." → "“SHORT” recycled".
* **Anonymize** needs a 6-digit "Two-factor code" and is irreversible ("Personal data is redacted; trade history is kept through an anonymised token."); anonymised entities are read-only.

### 16.2 Entity status
`entityStatus`: Rejected, else *Pending* for a not-yet-approved create, else the entity's own `lifecycle` (Enabled / Pending / Disabled). Details callouts: Pending → warning "Pending — Onboarding / compliance review — trade entry allowed with a warning"; Disabled → danger "Disabled — Blocked from new trade entry — historical trades kept"; Anonymised → info.

### 16.3 Legal Entity — form
Title "New legal entity" / "Edit <SHORT>", balanced-layout toggle (`useWideLayout`), **Cancel** (unsaved-changes guard, save label "Submit for approval") + **Submit for approval**. Awaiting-approval callout when pending. Anonymised entities show "Anonymised entities are read-only".

**Basic Info** (one foldable section; description "Please fill in the appropriate information for this legal entity."), fields in order:
**Legal Entity Type\*** (lookup `entityType`, "Select a type"; "Choose a legal entity type."), **Swift BIC** ("e.g. SCBLGB2LXXX"; "A BIC is 8 or 11 characters, e.g. SCBLGB2LXXX."), **Title** (select), **Name** ("e.g. Globex Corporation"), **Short Name\*** (≤ 32, unique case-insensitively; "Enter a short name." / "Keep it to 32 characters or fewer." / "<x> already exists"), **Routing No.**, [rename warning callout "Renaming a short name — This renames X everywhere in Egora. External interfaces (ETL, middleware) must be updated manually — integration teams will be flagged."], **Email** ("Enter a valid e-mail address."), **Branch**, **Mail Delivery Branch** (selects of the four branches), **Customer Phone No.** ("+234 801 234 5678"), **BVN**, **Customer No**, **Portfolio Type**, **Role\*** (full width, multi-lookup `role`, "Add roles"; "Select at least one role"; removing a role in use is blocked with the reason, e.g. "it owns 12 trading books"), **City**, **Tax ID No.**, **RC No.**, **Nationality**, **Country of Residence**, **Country of Risk** (selects of active countries "NG — Nigeria"), **Industry**, **Correspondence Language**, **Address** (textarea 3), **CSCS Account No.**, **Salutation**.

**Audit** (Optional): Legal Entity ID ("Generated on first save" / `LE-100001…`), Entered Date and Time, User — all read-only.

Not on the form: Parent, Holiday, Status, Classification, Active From, Effective To, External Ref, Comment. (Holiday Calendar, Effective To, External Reference and Comment can be edited in the Version 1 inline edit; Parent is not editable.) A new entity is created with `lifecycle: 'Pending'` and `activeFrom` = today.

Balanced layout: Basic Info split into two side-by-side halves (Type…Role | City…Salutation) with Audit under the right half; the create-only sections below stay full width.

Submit → create → success "<SHORT> was submitted for approval. New entities start as Pending until a second user approves them."; edit → "No changes to submit" or "Changes to “SHORT” submitted for approval" (rename: "“X” renamed — changes submitted for approval. Integration teams will be flagged.").

**Create page only — one long page with a jump bar.** At the top of the form card a sticky `SectionNav variant="form"` ("Legal entity sections") offers **Basic Information · Additional Information · Contact** (anchors `le-basic`, `le-ai`, `le-contact`); a red `!` appears on an item when a submit/save attempt left an error in that section. After the basic sections come two **inline multi-record sections** (not foldable):
* **Additional Information** — a compact read-only table of already-added records (columns Legal Entity ["This entity" or short name], Role, Type chip, Value) with a `×` remove each, and an **"+ Add Additional Information"** dashed button. Clicking it reveals a draft: Legal Entity (lookup; placeholder "<short name> (this entity)" or "This entity (type a short name above)"), ID ("Auto-generated on save"), Role (`roleAll`; options = ALL + the picked entity's roles, or the roles ticked in Role), Processing Organization, Type (`attributeType` with an ⓘ showing "description · format"), Value (placeholder from the type's example), a text link **"+ Click here to define / add additional information type"** (opens `AttributeTypeModal`; the new type is auto-selected), and **Cancel / Save** (Save validates the one record fully — role held, type chosen, value matches the type's format — then appends it to the table).
* **Contact** — same pattern ("Add Contact"; table columns Name, Role, Contact Type, E-Mail). Draft fields in order: Legal Entity, Contact ID ("Auto-generated on save"), Role, Product, Contact Type (select from the `contactType` domain), Processing Organization, Effective From, Effective To, Static Data Filter (full width, ⓘ), Last Name, First Name, Title (full), Address (textarea), City, State, Zip Code, Country, Phone, E-Mail, Fax, Telex, Swift (full width; editable lookup `bic`, upper-cased), Comment. Validation: role/product/contact type/processing org required; "Enter a first or last name — a team can be entered as a last name only."; phone 6–15 digits international; valid e-mail; BIC 8 or 11 chars (`SCBLGB2LXXX`); Effective To not in the past and not before From.

On Submit, the entity is created first; then every added Contact (`saveContact`) and Additional Information (`saveAttribute`) record is saved on the new entity. **Known limit:** these child records are saved immediately even though the entity itself is still Pending approval. The edit page has none of this (no jump bar, no inline sections).

### 16.4 Legal Entity — details
**Version 1 — master/detail (§11.4).** Mini rows short name / full name, search "Search short or full name…". The "+" is a **menu** ("New legal entity"): **Pull legal entity** (`Download`) → §16.7, **Create from scratch** (`Pencil`, muted, hint "Enter every detail manually") → the entity form in place. Actions (with permission, not anonymised): **Edit**, **Disable / Enable** (submits for approval; disabled while pending or Rejected), **Anonymize**. Right column: banner, status callouts, icon FactCards (**Effective date** `History` blue · **Type** `ShieldCheck` purple · **Entered** `History` green · **Last updated** `History` amber), **Basic Info** (or **Edit legal entity**), then the **Additional Information** panel, the **Contact** panel and the **Account** sub-table (**these three stay visible while editing**), Activity, strip "Recycle this legal entity". Inline edit: every Basic Info field above plus Holiday Calendar (active calendars), CSCS Account Number, Salutation, External Reference, Effective To ("Effective To can’t be before the effective date."), Address and Comment textareas.

**Versions 1.1 / 2 (§11.3).** Header "Legal Entity", `RecordNav` "All legal entities", ⋯ menu; **no hero**. Status callouts. Plain `FactCards`: Effective date · Type (category) · Entered ("dd/mm/yyyy hh:mm:ss by user") · Last updated. `SectionNav`; main column as below. Side: Activity. `RecordPicker` "Legal entities" (meta "Type · NG"). `#attributes` / `#contact` scroll to the panel.

**Basic Info card** ("Identification and contact details for this entity.", **three per row**): Legal Entity Type, Swift BIC, Title, Name, Short Name, Routing Number, Portfolio Type, Email, Branch, Mail Delivery Branch, Customer Phone No., BVN, Customer Number, City, Tax ID Number, RC Number, Nationality, Country of Residence "NG – Nigeria", Country of Risk, Industry, Correspondence Language, Holiday Calendar "NGLAG — …", Address (wide), CSCS Account Number, Salutation, External Reference, Created Date, Effective Date, Effective To, Comment (wide); an embedded **Hierarchy** tree (ancestors → this entity highlighted → children, links, "Children inherit SSIs and configuration from the parent unless overridden.") and a **Roles** block with all role chips.

**`AttributesPanel` (Additional Information) / `ContactsPanel` (Contact)** — both versions. Header button **"+ Add New"** (outline; primary in AttributesPanel when empty) swaps the table for a compact **inline form** (`.le-inline-form`, 4-column grid gap `12px 14px`, padding `4px 24px 22px`; 2 columns < 1100px, 1 column < 640px):
* Additional Information: Role\*, Processing Organization\*, Attribute Group, ID (read-only), Type\* + "Define New Additional Information Type" link, Value\*. Cancel / **Save** → toast "<A…> saved for <SHORT>".
* Contact: Role\*, Product\*, Contact Type\*, Processing Organization\*, First/Last Name, Title, Static Data Filter, Phone, E-Mail, Fax, Telex, Address, City, State, Zip Code, Country, Swift, Effective From/To, Comment. Cancel / **Save Contact** → "<C…> saved for <SHORT>".

The toolbar appears only when records exist (AI: "Search ID, type or value…" + Type filter; Contact: "Search contact ID, name or email…" + Contact Type filter). pageSize 5, compact. AI columns: ID / Role / Processing Org / Type / Value / ⋯; Contact columns: Contact ID / Contact Name / Contact Type / Role / Product / Phone / E-Mail. Empty: `Tags` "No additional information yet" / `Contact` "No contacts yet" — "Add the first record/contact for <SHORT>." with Add New.

**Account sub-table** (`EntitySection`, **read-only**): Currency / Market / Account number / Custodian / Type / Status. (`legalEntitySections.jsx` also defines Legal Agreement, Rating, SSIs, Netting, Relation and Registration sub-tables with LEI checksum validation; only **Account** is mounted today.)

### 16.5 Additional Information
Base `/static-data/legal-entity/additional-information`. **No approval** — saves apply immediately and are logged on the entity's activity.

**List**: tab row; title "Additional Information", subtitle "Manage additional attributes and reference information associated with legal entities.", **"+ New Additional Information"**. Search "Search legal entity, type or value…". Filters **Role** (Any), **Processing Org** (Any), **Type**, **Legal Entity**. Columns (compact): **ID** (`A00012301` style link), **Legal Entity** (link), Role, Processing Organization, **Type** (code chip), **Value** (bold tabular), ⋯ (View Details, Edit, **Recycle** — "Recycle additional information?" … → "A… recycled").

**Form** ("New Additional Information" / "Edit A…"; balanced-layout toggle — Entity Association | Attribute Details side by side; Cancel + **Save**; unsaved-changes guard): section **Entity Association** (Legal Entity required — locked on edit or when opened `?from=`; Role `roleAll` required, limited to ALL + the entity's roles; Processing Organization `processingOrgAll` required, must hold the Processing Org role unless ALL) and **Attribute Details** (ID read-only/generated `A` + 8 digits, Attribute Group select [Identification/Tax/Regulatory/Operational, optional], Type lookup + "Define New Additional Information Type" link, Value). Value is checked against the type's **format**: Any text · Letters and digits only · Reference · ISO country code · BIC · SWIFT code · LEI (ISO 17442 checksum); some upper-case automatically. Duplicates (same entity+role+org+type+value) are rejected: "This exact attribute is already recorded as A…". Types registry: BIC_CODE, COUNTRY_CODE, SWIFT_CODE, TAX_ID, REGISTRATION_NO, LEI, LOCAL_CODE, ISIN_ISSUER_CODE (+ user-defined, flagged "proposed").

**Details** (all versions, §11.3 style): header "Additional Information" with the record ID as subtitle and actions [Back to Legal Entity] [Edit] [⋯]; hero (`Tags`, tag = ID, title "BIC_CODE · GLOBUS33XXX", highlights Role/Processing org/type), `FactCards` (Legal entity · Attribute type · Processing organization · Record ID), one "Additional Information Details" card, side Activity.

### 16.6 Contact
Base `/static-data/legal-entity/contact`. No approval.

**List**: title **"Contact Information"**, subtitle "Manage contact persons, departments, and communication details associated with legal entities.", **"+ New Contact"**. Search "Search contact ID, name or email…". Filters Legal Entity, Role (Any), Product (Any), Contact Type, Processing Org (Any), Status (Active/Inactive). Columns (compact): Contact ID (`C001234`), Legal Entity, Role, Product, Contact Type (chip), Processing Org, Last Name, First Name, Title, City, Country (flag), Phone, E-Mail, **Status** (computed — never stored: Active while today falls within Effective From/To), ⋯ (**View Contact, Edit Contact, Save As New, Recycle Contact** — "Recycle contact?" — "C… (name) will be recycled and removed from <SHORT>. This can’t be undone, and the removal stays in the entity’s activity." → "C… recycled").

**Form** ("New Contact" / "Edit Contact"; balanced-layout toggle — Contact Association + Effective Period | Contact Identity + Address Information, Communication Details full width; Cancel + **Save Contact**/**Save Changes**; unsaved-changes guard; `?copy=` shows an info callout "Copied from C… — This is a new contact with the same details. Saving creates a separate record and leaves C… untouched."): sections **Contact Association** (Legal Entity, Role, Product, Contact Type, Processing Organization, Static Data Filter), **Contact Identity** (Contact ID, First Name, Last Name, Title), **Address Information** (Address, City, State, Zip Code, Country), **Communication Details** (Phone, E-Mail, Fax, Telex, Swift [type or pick from the BIC directory], Comment), **Effective Period** (Effective From, Effective To — "Leave empty for an open-ended contact."). Same validation as §16.3.

**Details** (all versions, §11.3 style): hero (`User`, tag = ID, title = full name, subtitle "title · SHORT – Full name", city/flag line and chips Contact type / Role / Product, status, highlights Effective range / Swift / Processing org), `FactCards`, `SectionNav`, detail cards Contact Association · Contact Identity · Address Information · Communication Details · Effective Period, side Activity; `RecordNav` scoped to the entity when opened `?from=`.

### 16.7 Pull Legal Entity (`components/PullEntityModal.jsx`, all versions)
`Modal` size **lg**, title **"Pull Legal Entity"**, description "Bring a legal entity in from core banking." It reads the **core legal-entity / counterparty registry** (`data/coreLegalEntities.js`). One row: **Legal entity code, name, SWIFT BIC, RC or BVN number** (placeholder "e.g. LEX00001 — Tab fills the best match") + **Search** (Enter works; Tab fills the best match's ID, or `LEX00001` when empty, and searches). 1 s loading panel "Searching for “…”" / "Fetching from core banking…". No match → "No legal entity in core banking matches “…”." Match → a `.pull-match` banner with a `UserCircle2` tile: full name over "LEX… · kind · email", chips kind (purple) / city / phone, `StatusPill` (Active / Dormant / Pending KYC). Footer Cancel + **"Pull for <Full name>"** ("Pull" before a match).

Pulling screen 2.6 s: "Legal entity for **<name>**", steps **Connecting to core banking** (0%), **Fetching customer profile** (30%), **Validating KYC details** (62%), **Saving to Legal Entity** (85%). Then the rich toast **"Legal entity pulled"** — "<Full name> added from core banking." (or "…refreshed from core banking.").

`entitiesStore.pull(customer)`: matched by `customerNumber === LEX id`. An existing entity is refreshed in place (`amend`, "Refreshed from core banking"; roles, type and status are kept). A new one is inserted live (no approval) with `typeCode` from core, roles `['Counterparty']`, lifecycle Dormant → Disabled / Pending KYC → Pending / else Enabled, `activeFrom` today, calendar = the country's first calendar, `ids.coreBanking` = LEX id, activity "Pulled from core banking".

---

## 17. Static Data → Trading Book

Base `/static-data/trading-books/trading-books`. Wrapper `.tb-page`. **No approval** — create/update/activate/deactivate apply immediately; every change is logged. IDs `TBK000125` descending (new = highest + 1); each book also has a short user-facing **Code** (e.g. "GR1").

### 17.1 List (all versions)
Title **"Trading Books"**, subtitle "Configured Trading Books — create, view, update and deactivate the books that own every deal.", **"+ New trading book"** (or "Read-only" text without permission). Search "Search by book ID, code or name…". Filters **Business Activity** (10), **Legal Entity**, **Base Ccy**, **Book Type** (5), **Status** (Active/Inactive). Columns (compact; Inactive rows muted): **S/N**, **Code** (bold link), Name, Business Activity, **Book Type**, Legal Entity (short name), **Base Ccy** (chip), Created Date, Status, actions. Export is **Excel** `trading-books.xls` (Book ID, Code, Name, Business Activity, Book Type, Accounting Book, Legal Entity, Base Currency, Time Zone, EOD, Status, Created By, Created Date, Last Updated) → "Exported N trading books to Excel".

Row menu: View, Edit, **Deactivate / Activate**, **Recycle**. Deactivate confirm "Deactivate TBK…?" — "TBK… will be hidden from deal capture. All historical data and reporting are kept." (confirm **Deactivate**) → "TBK… deactivated"; Activate is immediate → "TBK… activated". Recycle is blocked while Deals / Valuation runs / Limits / Child books exist: "Can’t recycle <name>" — "TBK… is still used by the records below. Deactivate it instead — it’s hidden from deal capture but keeps its history." (+ Deactivate instead); otherwise "Recycle trading book?" → "TBK… recycled". Empty: "No trading books yet" / "Every deal needs a book — create the first one."; no match "Try a different code or name, or clear the filters."

### 17.2 Form
Title "New trading book" / "Edit <code>", balanced-layout toggle. Footer note "Fields marked * are required"; buttons **Cancel / Save**. Errors show after a field is visited or Save is pressed.
* **Basic Info** ("Please fill in the appropriate information for this trading book."): Book ID (read-only "Generated on first save"), **Code\*** ("e.g. TRD3"; "Code is required" / "A book with code 'X' already exists"), **Name\*** ("e.g. MWML Trader 3"; "Name is required" / "A book named 'X' already exists"), **Business Activity\***, **Book Type\*** (lookup `accountingBook`: Mark to Market, FVTPL, OCI, Amortised Cost, GAAP), **Accounting Book\*** (lookup `ledgerBook`, 12 ledger books, note "Only Accounting Books already set up in Accounting can be linked."), **Legal Entity\*** (lookup `bookOwner` — enabled entities holding Processing Org, "Select Processing Org"; "Choose the Processing Org that owns this book"), Parent Book ("No parent"; "This would create a circular hierarchy"), **Status\*** (Active/Inactive), Description (placeholder "Internal note — not shown on deal tickets or external reports").
* **Product & Portfolio**: Product Category (9), Product Sub Category (5), Bank Portfolio (Held for Trade / Held to Maturity / Available for Sale / Fair Value Option), Profit Sharing Type (Amount/Percentage), Profit Sharing (number), Effective Date (default today).
* **Valuation & Cut-off**: **Base Currency\***, **Time Zone\*** (select "Africa/Lagos (UTC+01:00)"), **End of Day\*** (time), **Holiday Calendars\*** (multi-lookup, "Add calendars"; "Choose at least one holiday calendar").
* **Additional information** (optional `KeyValueEditor`).

Changing Base Currency, Time Zone or End of Day on a book that already has deals opens a danger confirm **"Change valuation settings?"** — "<name> has N deals. Changing X, Y can move existing deals to a different trading day and change how they're revalued, so reported P&L and risk may change." (**Save anyway**). Create → success "<name> (TBK…) is ready to use on new deals." titled "Trading book <code> created"; edit → toast "Trading book <code> updated". Unsaved guard "Discard unsaved changes?" — "Your changes to this trading book haven’t been saved." (no save option). Balanced layout: Basic Info | Product & Portfolio + Valuation & Cut-off, Additional information below.

### 17.3 Details
**Version 1 — master/detail (§11.4).** Mini rows name / code. "+" = "New trading book". Actions **Edit** and **Deactivate / Activate** (no approval banner). Icon FactCards: **Book Type** (`Library`, blue) · **Base currency** (`Clock`, purple) · **Deals** (count, `PlusCircle`, green) · **Last updated** (dd/mm/yyyy, `History`, amber). Cards: **Basic Info**, **Valuation & cut-off**, **Additional information**, then **Audit**, Activity, strip "Recycle this trading book". Inline edit "Edit trading book": all Basic Info + Product fields, a "VALUATION & CUT-OFF" block and ADDITIONAL INFORMATION; Save → "No changes to submit", the revaluation confirm, or "Trading book <code> updated".

**Versions 1.1 / 2 (§11.3).** Title "Trading Book", `RecordNav` "All trading books", ⋯ menu (with permission). Hero: `Library` tile, tag = **Code** with a copy button ("Code copied"), title = name, subtitle = Book Type name, status (no FactCards). Side: Activity. `RecordPicker` "Trading books" ("Search by code or name…").

Card contents (both): **Basic Info** (Book ID, Code, Name, Business Activity, Book Type, Accounting Book, Legal Entity full name, Parent Book name, Product Category, Product Sub Category, Bank Portfolio, Profit Sharing, Effective Date, Description), **Valuation & cut-off** (Base Currency "USD – US Dollar", Time Zone, End of Day, Holiday Calendars names), **Audit** (Created By, Created Date, Last Updated By, Last Updated), **Additional information** table.

---

## 18. Static Data → Domain Data

"Domains" are named controlled lists of allowed values driving dropdowns across the app. Category tabs (`GroupSection`): **Domains & Values | Domain Registry | Constraints | Import / Export | Audit**. Wrapper `.dm-page`. **Controlled** domains send changes to a second approver (resolved from the Domain Data Audit page); **Standard** domains apply immediately; the reserved **System** domain `domainName` lists every registered domain name and can't be edited.

### 18.1 Domains & Values (`/domains-values`)
A two-pane workspace (`.dm-workspace`: `340px | 1fr`, gap 20; stacks under 1100px). Default selected domain `bondStatus`; `?domain=` selects another.
* **Left** (`.dm-left`, sticky top 80px, bordered white card, max-height `100vh − 100px`): one search box **"Search domain name or value…"** (searches name *and* value text at once; matches highlighted yellow `#fde68a`), a counter "**3** of 52" with ▲▼ buttons stepping through matches, a segmented filter **All | Controlled | Deprecated**, then a **tree** of domains: chevron to expand (shows up to 12 values, "+ N more", deprecated values struck through), name, tags (`System — reserved` slate, `Controlled` purple, `Deprecated`/`Pending` amber) and a value-count chip. Active row has purple-50 bg and a 3px purple bar.
* **Right**: header card `.dm-head` (compact white, no gradient): name 17px/700, tags + status pill, description, meta "Length 1–8 characters" / "No length rule", "**N** values · M pending", and a link "Edit rule" / "Add a length rule" → Constraints. For `domainName`: an info note "domainName is reserved. Register new domains from the Domain Registry — they appear here automatically." Otherwise an **add form** (`.dm-add`, 3 columns): Name (read-only), **Value** (required; live validation; shows an `n/max` character counter when a length rule exists — red when over; Enter stages it), Comment (optional); buttons **Add** (neutral, stages a value as an unsaved row) and **Add & save** / **Add & submit** (controlled). Validation messages: "`X` exceeds maximum length of N characters", "`X` is shorter than the minimum length of N characters", "`X` already exists in <domain>".
  * A **Values** panel (count chip, compact, pageSize 10) with columns Value (bold + purple "Unsaved" tag), Comment, Status, Created by / date (two-line), Last modified, ⋯ (**Edit, Deprecate** [Active only], **Recycle**; staged rows get Remove).
  * A dashed **"Used in"** strip lists screens that use the domain (e.g. "Legal Entity › Legal Entity Type").
  * A sticky **staged bar** at the bottom ("N unsaved changes across M domains" — Discard · Save domain/Submit for approval · Save all).
  * Dialogs: edit modal (Value, Comment); deprecate confirm ("<v> will be hidden from new entries but still show on existing <usage label>."); recycle: "Recycle value?" — "<v> will be recycled and removed from <domain>. This can’t be undone." → "<v> recycled"; blocked → "<v> can’t be recycled" — "<v> is used by N <usage label>. Deprecate it instead." (**Deprecate instead**).
* **Structured domains** — `currencyBasis` (record "Basis": Count Basis select ACTACT/ACT360/ACT365/30360, Ccy, Product, Sub-Product, Effective Date; 12 records), `currencyPosition` ("Position": Ccy, Description, Revaluation Frequency; 6), `positionAccount` ("Position Account": Ccy, Foreign Ccy Account, Local Equivalent Account; 6), `portfolioClass` ("Portfolio Class": Code, Name, Assigned User, Created Date; 6). They replace the retired Currency Basis/Position/Position Account screens, are Standard, have no length rule and read "Not used on any screen yet". For them there is no add form and no length-rule meta/link; the header meta reads "**N** records"; the Values panel gets a **"+ New <Record>"** button opening a `Modal` (size md, `Plus`/`Pencil` icon, title "New Basis"/"Edit Basis", 2-column `.dm-record-form` gap 16, every column required "Enter <label>.", Cancel/Save → "Basis added"/"Basis updated"); table columns = **S/N** + the declared columns + Status + ⋯ (**Edit, Deactivate, Recycle**); deactivate confirm "Deactivate Basis?" — "This basis will be hidden from new entries but still show on existing <usage label>." → "Basis deactivated" (status Inactive, muted row). Records write immediately (no staging).

### 18.2 Domain Registry (`/domain-registry`)
Subtitle "Register new domains and manage their status. A domain is registered by adding its name to the reserved domainName domain.", **"+ Register domain"**. Search "Search domain name or description…"; filters **Type** (Controlled/Standard/System), **Status** (Active/Deprecated/Pending approval). Columns (compact): Domain Name, Description, Values (right), Controlled (Yes/No/`System` tag), Constraint ("1–8"), Created By, Created, Last Modified, Status, ⋯ (View values, Edit, **Mark controlled**, Deprecate). Row click → its values.

**Form** (`/new`, `/:id/edit`; title "Register domain" / "Edit <name>"; balanced-layout toggle — Domain | Governance, Initial values below): **Domain** (Domain name required — camelCase or `ProductType.subtype`: letters/digits/one dot, starts with a letter, unique case-insensitively, read-only on edit; Description required) · **Governance** (toggle **Controlled** — "Changes to this domain will need a second approver."; can't be un-set once controlled) · **Initial values** (optional, create only: one per line, duplicates rejected). Controlled registrations show **Submit for approval**, otherwise **Register domain**; on edit the button reads **Save changes**.

### 18.3 Constraints (`/constraints`)
One length rule (min/max characters) per domain. Subtitle "Minimum and maximum length rules per domain. Existing values that break a rule stay but can’t be edited until fixed.", **"+ New constraint"**. Search "Search domain…", filter **Domain type**. Columns: Domain, Minimum Length, Maximum Length, **Values Breaching** (red when > 0), Last Modified By, Last Modified, ⋯ (Edit, Remove). **Form** (title "New constraint" / "Edit rule for X"; balanced-layout toggle — **Rule** (domain) | **Length** (min/max + breach note)): Domain select (domains that already have a rule are disabled "— already has a rule"), Minimum length (whole number ≥ 0), Maximum length (whole number ≥ 1, ≥ minimum); a live warning callout lists existing values that break the rule ("N existing values break this rule. They’ll stay but can’t be edited until fixed." + chips of up to 12 with their length). Submit reads **Submit for approval** for a controlled domain, otherwise **Save constraint**.

### 18.4 Import / Export (`/import-export`)
A `Panel` with `Tabs` **Imports** (`FileUp`) / **Exports** (`Download`) with counts (`?tab=`), toolbar (search, Status filter for imports [Completed / Completed with errors] or Format filter [CSV / Excel (.xls)] for exports, icon export, and a primary **"+ New import" / "+ New export"** in the toolbar). Import columns: File, Domain, Rows, Succeeded, Failed (red if > 0), Imported By, Date, Status. Export columns: File, Domains, Format, Values, Deprecated (Included / Not included), Exported By, Date, Status.
* **New import** (`/new-import`, title "New import", subtitle "Upload a CSV, check every row, then confirm. Controlled-domain rows go to approval."): a 4-step flow with a step indicator **Upload → Validate → Confirm → Result**. *Upload*: optional default Domain select ("Use the Domain column in the file"), a dashed **dropzone** ("Drag a CSV here or click to browse", "Columns: Domain, Value, Comment"; only `.csv` accepted), **Download template** and **Try with sample data**. *Validate*: summary "file · N ready · M errors", "Show errors only" toggle, preview table (Row, Domain, Value, Comment, Result [Ready pill or red error]); each row is validated exactly like manual entry (unknown/deprecated/system domain, length rules, duplicates). *Confirm*: info callout "Import N rows — … rows belong to controlled domains and will be sent for approval." *Result*: green check "Import finished — N succeeded · M failed · K waiting for approval" with **Download failed rows**, **Import another file**, **View imports**.
* **New export** (`/new-export`): two panels — **Domains** (search + checklist with "All domains (N)" default) and **Options** (Format select CSV/Excel, toggle "Include deprecated", info callout "N values from M domains will be exported.", **Cancel / Export …**). Downloads the file and logs the export.

### 18.5 Domain Data Audit (`/change-history`)
View-only list of every change. Subtitle "Every change to domains, values and constraints. View only — records can’t be edited or recycled." Header slot has a compact **From / To date** range pair. Search "Search domain, value or change…"; filters **Domain**, **Action** (Created/Edited/Deprecated/Recycled/Constraint changed/Imported), **User**, **Approval** (Applied/Pending approval/Rejected). Columns (compact): Date & Time (two-line), Domain, Value, Action, Before, After, User, Approved By, Status. Row → **Change details** (`/change-history/:id`): `RecordNav` "All changes"; **`ApprovalBanner` here is where pending domain changes are approved or rejected** (the maker can't approve their own — e.g. the seeded `AUTHORIZED` value on `bondStatus`); hero (`History`, tag = action, title = domain, subtitle = value, highlights user / date-time / approved-by), `SectionNav`, cards **Change details**, **Before and after** (Before → After box), **Linked reference data** (tile to the domain), side Activity (Approved/Rejected + Submitted).

### 18.6 Legal Entity Types & Account Types
Both are ordinary domains: `legalEntityType` (10 values incl. `OPT`, comments "Description · Category › Sub-category", `REG` deprecated — the Legal Entity screens display each value's category) and `accountType` (14 values incl. "Settlement Account", comments "Code 112 · General Ledger › Liability"). Their lookups read active values from the store.


---

## 19. Administration

Administration is a group in the sidebar (`UserCog`). Its children, in order: **Roles** (`ShieldCheck`, `/administration/system-roles`), **Users** (`Users`, `/administration/users`), **Applications** (`AppWindow`, `/administration/applications` — placeholder), **Authorities** (`KeyRound`, `/administration/authorities`), **Policies** (`ScrollText`, `/administration/policies`) and **Audits** (`History`, `/administration/manage-audit-trail`).

**Key ideas**
* **Two-step save.** No Save button in Administration applies anything. Each one only *stages* a change (`data/adminStaging.js`). **Save all for approval** in the `AdminStagedBar` then validates every staged change together, conflict-checks each one, and either submits all of them for maker-checker approval or submits none.
* **Approval** uses the shared `createApprovalStore` (§7.1) and `ApprovalBanner`.
* **Ids, never names.** Roles are referenced by id (`SR-0001`…) and users by id (`USR-0001`…). Authorities are referenced by code.
* **Nothing is deleted.** Roles and users are **recycled**: retired, kept for audit, and hidden from lists. A recycled user's username can never be reused.
* **Approved changes are audited.** Every approved change to a role, user, policy or role-authority set (and to the six Static Data approval modules) writes rows to the audit log (`data/auditTrail.js`), which **Audits** shows.

**Switches** (`data/adminAccess.js`) — client-side conveniences, not security:

| Constant | Value | Effect |
|---|---|---|
| `CAN_VIEW_AUTHORITIES` | `true` | When false, every Administration page is replaced by `AdminLock` |
| `CAN_MODIFY_AUTHORITIES` | `true` | When false, create/edit/recycle/stage are disabled with the tooltip "You don’t have permission to change Administration records." (`NO_MODIFY`) |
| `CAN_VIEW_AUDIT_TRAIL` | `true` | When false, the Audits pages show `AdminLock` titled "Manage Audit" |
| `FOUR_EYES_ENABLED` | `true` | When false, Save all applies changes immediately and the labels read "Save all" |
| `ENFORCE_SIDEBAR_AUTHORITIES` | `false` | Would filter the sidebar by the user's authorities (`useVisibleNavigation` exists but nothing calls it) |

Shared constants: `WAITING_APPROVAL` = "A change is waiting for approval". The signed-in administrator is `ME_NAME` = "Pamela Ogochukwu", `ME_USERNAME` "pamela.ogochukwu" (`USR-0001`). `ADMIN_ROLE_ID` = `SR-0001`, the built-in Admin role — it can't be renamed or recycled.

### 19.1 `AdminLayout` (the frame around every admin route)

`<Route path="/administration" element={<AdminLayout/>}>` renders an `<Outlet/>` plus a leave guard. It adds no visual chrome: each page renders its own `PageHeader` and `AdminStagedBar`.

* **Access lock.** When `CAN_VIEW_AUTHORITIES` is false it renders `AdminLock`: `PageHeader` "Administration" and a `Panel` with `EmptyState` (`Lock`) "You don’t have access" / "Ask an administrator to give one of your roles access to this page."
* **Leave guard** (active only while at least one change is staged). It intercepts left-clicks on in-app links whose path does **not** start with `/administration` (links inside Administration are free, and staged changes survive them), and `beforeunload`. It shows a `Modal` (no icon): title "**Save your staged changes?**", description "You have N staged change(s) in Administration that hasn’t / haven’t been saved.", buttons **Cancel** (neutral) · **Discard** (outline: discards everything, then navigates) · **Save all for approval** (primary; "Save all" without four-eyes). On failure the errors appear inside the modal as a red bulleted list and the user stays; on success it toasts "N change(s) submitted for approval" (without four-eyes, "Changes saved") and navigates.
* Staged changes live in memory only, so a reload loses them.

### 19.2 `AdminStagedBar` (staging UI)

Every built admin page places it directly under its `PageHeader`. It renders nothing when nothing is staged. `<section class="staged-bar" aria-label="Staged changes">`.

**Look**
* Container: purple-50 background, 1px purple-200 border, radius 14, padding `14px 18px`, flex column, gap 10.
* Head row (gap 12): a 34px white icon tile (radius 10) with `Layers` 17px in purple-700; title block **"N staged change(s) — not saved yet"** (14px bold ink) over a 12.5px muted line "Nothing takes effect until you save all and a second administrator approves." (without four-eyes: "Nothing takes effect until you save all."); right-aligned small buttons **Discard all** (neutral, `Trash2` 14) and **Save all for approval** (primary, `Send` 14; "Save all" without four-eyes).
* Change list (indented 46px, gap 4): one white row per change (radius 8, padding `6px 10px`, 13px `--ink-2`) holding the change's label and an **Undo** link (`Undo2` 13, purple-700 12.5px/600, underline on hover).
* Error box after a failed save: indented 46px, 1px `#f3c4c4` border, `#fdf2f2` background, radius 8, 13px red-ink: "**Nothing was saved.**" followed by a bulleted list of problems.
* Under 760px the head wraps and the indents drop.

**Actions**
* **Undo** removes that one change (undoing a staged new role also removes the authorities staged with it).
* **Discard all** → danger `ConfirmDialog` "Discard all staged changes?" — "The N staged change(s) will be thrown away. Nothing has been saved yet." (confirm "Discard all") → toast "Staged changes discarded".
* **Save all** → toast "N change(s) submitted for approval" (without four-eyes, "N change(s) saved"); on failure it fills the error box.

**Change labels**

| Kind | Labels |
|---|---|
| Role | "Create role “X”" · "Create role “X” (copy of “Y”)" · "Edit role “X”" · "Recycle role “X”" |
| User | "Add user u" · "Edit user u" · "Activate user u" · "Deactivate user u" · "Reset user account u" (+ " (new password)") · "Recycle user u" |
| Role authorities | "Configure authorities for “X”" |
| Policies | "Change the policies" |

### 19.3 Staging model (`data/adminStaging.js`)

A change is `{ id: 'STG-n', kind: role|user|roleAuthorities|policies, action, targetId, data, baseVersion, at }`. Actions: role create/edit/recycle; user create/edit/activate/deactivate/reset/recycle; roleAuthorities configure; policies edit.

* There is at most **one staged change per record**. Staging again merges the data into it, and the latest action wins (an edit after a reset stays "reset"). Changing a staged create (id `STG-n`) updates that create; recycling a staged create removes it.
* `rolesView()` / `usersView()` = staged creates (status **Staged**) followed by the saved live records with their staged data laid over them, so lists show staged values straight away. A staged record opens at e.g. `/administration/users/STG-3`; after Save all, the page follows it to the saved id.

**Displayed status** (order of precedence)
* Role: Staged (staged create, edit or staged authorities) → **Staged for removal** (staged recycle) → **Pending approval** (the role *or its authority set*) → Rejected → Retired → Active.
* User: Staged → **Staged for retirement** (staged recycle) → Staged (any other staged change) → Pending approval → Rejected → Retired → otherwise the account `state` (**Active / Inactive / Blocked**).

**Save all**
1. Every staged change is validated first; if any fails, nothing is applied. Messages: "The built-in Admin role can’t be recycled." · "“X” can’t be recycled while users hold it (u1, u2). Move them first in Users." · "<label>: <role-name or comment error>" (a copy's name may be up to 60 characters; others 50) · "<label>: the username is taken." (includes retired users) · "<label>: another user already has this email address." · "<label>: one of the roles no longer exists." · "<label>: an IP address is required (Enforce IP address by user is on)." · "<label>: the role no longer exists." · "Policies: <first policy error>" · "<label>: the record no longer exists." · **Conflict:** "“X” was changed by another administrator after you started editing it. Your changes were not saved. Reload and try again." (fires when the saved record now has a pending change or a different version; policies read "The policies were changed by another administrator after you started editing them. …").
2. Otherwise all changes are applied in the order **roles → users → role authorities → policies**: role create → `submitCreate` (new id `SR-00NN`); role edit → `submitEdit({name, comment})`; role recycle → `submitDeactivate(id, {retired:true})`; user create → `submitCreate` (`USR-00NN`); user recycle → `submitDeactivate(id, {retired:true})`; user edit/activate/deactivate/reset → `submitEdit` (activate/deactivate edit `state`; reset also carries `resetPassword`); role authorities → `submitEdit({grants})` with one change row per authority code (privileges "from → to"); policies → `submitEdit`.
3. Without four-eyes, every submitted change is approved immediately.

**Approval** (from `ApprovalBanner` on the record's page): anyone except the maker can approve (no APPROVE privilege is checked in the UI). An approve bumps the record's `version`; recycles end with `retired: true` (record hidden); audit rows are written (object **Role**, **User**, **Policy** "Application policies", or **Role Authorities** — one row per authority code); for users, approving a reset with "Also reset the password", or approving a new user with no password (a Save-as-New copy), generates a one-time temporary password shown once (§19.8). In this prototype the signed-in user is always Pamela, so changes she submits show "You can’t approve your own change … Waiting for another user to approve." — only the seeded pending items by Sarah Ojomo can be approved.

### 19.4 Breadcrumbs & page conventions

* Breadcrumbs: §5.6. Page titles differ from crumbs: "Manage Users" vs "Users", "Manage Audit" vs "Audits".
* **Wrappers:** Roles and Users use `.country-page` (+ `.role-page` / `.user-page`); Authorities, Policies and Audits use `.admin-page` — all flex column, gap 14, max-width 1800, header aligned to the top; `.btn--sm` = 32px.
* **Count line** under every admin toolbar (`.role-count` / `.user-count` / `.admin-count`): 13px muted, padding `0 20px 12px`, `margin-top: -4px`, numbers 600 `--ink-2` — e.g. "**22** roles" or "**3** of 22 roles".
* **View pages** (Roles, Users, Authorities, Audits) use the Version 1 master/detail layout (§11.4) **in every version**: mini list (`.country-mini`, search strip with 32px search), right column `.country-main`, small header buttons, recycle strip `.country-danger`, in-place edit `.country-edit`. No `RecordNav`, `RecordPicker` or `SectionNav`.
* **Dates:** `dd/mm/yyyy` in tables and fact cards; "Oct 7, 2026 · 9:12 am" in banners and timelines; audit times in **UTC** "2026-10-16 15:04:22".
* **Hints:** unlike the rest of the app, admin forms render their own short hints as `<p class="field__hint">` (12px muted; 11.5px in in-place edit), shown only while the field has no error.

### 19.5 Roles — list (`/administration/system-roles`)

* **PageHeader:** title **"System Roles"** (no subtitle). Action: primary **"+ Create System Role"** (`Plus` 16) → `/new` (disabled with `NO_MODIFY` when not allowed). Then `AdminStagedBar`.
* **Toolbar** (in a `Panel`): search "**Search by role name…**". Filter **Status: All** (Active / Staged / Staged for removal / Pending approval / Rejected). No export.
* **Count line:** "**22** roles" / "**N** of 22 roles".
* **Table** (`compact`, pageSize 10; row click → view page): **Role Name** (`cell-link`, sorted case-insensitively, plus a **"Built-in"** tag on Admin — `.role-tag`: purple-100 bg, purple-700, 10.5px/600, pill, padding `1px 7px`), **Users** (holders), **Authorities** (approved authorities with at least one privilege), **Last Updated**, **Created Date** (dd/mm/yyyy), **Status**, actions. All but actions sortable.
* **Row menu** (`useSystemRoleActions`; disabled items show the reason):
  * **View Details** (`Eye`)
  * **Edit** (`Pencil`) → `/:id/edit` — disabled for `NO_MODIFY`, "A change is waiting for approval", or "Staged for recycle — undo it in the staged changes bar first."
  * **Configure Authorities** (`KeyRound`) → `/:id/configure` — same reasons, plus "Save this role first — authorities can be configured once it’s saved." for a staged role, and waiting-for-approval while the authority set is pending.
  * **Save as New** (`CopyPlus`) — "Save this role first, then copy it." for a staged role.
  * **Recycle** (`Recycle`, danger) — "The built-in Admin role can’t be recycled.", "Not saved yet — use Undo in the staged changes bar instead.", "Already staged for recycle." or waiting-for-approval.
* **Recycle dialogs:** if users hold the role → `Modal` (md, `Ban`, danger) "Can’t recycle “X”" — "A user holds this role. Move them to another role first in Users, then recycle it." (or "N users hold this role. …"), a list of holders (full name as a purple link + muted username), buttons **Open Users** (neutral) and **Close** (primary). Otherwise a danger `ConfirmDialog` "Recycle “X”?" — "The role will be retired and kept for audit. This is staged — it takes effect once you save all and a second administrator approves." (**Recycle**) → stages a recycle, toast "Recycling “X” staged".
* **Save as New dialog:** `Modal` (`CopyPlus`) "Save “X” as new" — "The copy gets this role’s comment, Assign setting and authorities. Users are never copied." Field **New role name\*** (maxLength 60, "e.g. Senior Trader"). Cancel / **Save** → stages a role create (`copyOf` = source) plus, if the source has grants, a staged authority configuration copy. Toast "“New” staged as a copy of “X”".
* **Empty states:** `ShieldCheck` "No system roles yet" / "Create the first role, then configure its authorities."; `SearchX` "No matching roles" / "Try a different name, or clear the filters."

### 19.6 Roles — create (`/administration/system-roles/new`)

* **PageHeader:** back arrow → list, title **"Create System Role"**, actions = the layout toggle (§7.8). Then `AdminStagedBar`. Without permission: `EmptyState` `Lock` "Read-only" / `NO_MODIFY`.
* **`FormLayout`:** note "Fields marked * are required". Buttons **Cancel** (outline, guarded leave to the list), **Save as New** (neutral, always disabled, tooltip "Available when editing an existing role"), **Save** (primary).
* **Section "Role Information"** (no fold): **Name\*** (maxLength 50, "e.g. Senior Dealer"); **Comment** (full width, textarea 3 rows, maxLength 255, "What this role is for", with a counter "n/255" under it — 11.5px muted, right-aligned). Wide layout: "Role Information" (Name) | "Comment".
* **Validation:** "Enter a role name." · "Use 3 to 50 characters." · "Use letters, numbers, spaces, hyphens and underscores only." · "A role named “X” already exists." (case-insensitive against live and staged names) · "Keep the comment to 255 characters or fewer."
* **Save** stages a role create (Assign = No), toasts "“X” staged — save all to submit it for approval" and returns to the list.
* **Unsaved guard:** "Discard changes?" — "This new role hasn’t been staged yet. Save it, or discard it and leave." (Keep editing / Discard / **Save**). Quick-fill applies.

### 19.7 Roles — view / edit / configure (`/:id`, `/:id/edit`, `/:id/configure`)

The page remounts per role and mode. **Missing record:** back arrow, title "System Role", and an `EmptyState` — a recycled role shows `Recycle` "Role recycled" / "“X” was recycled. It’s kept for audit but no longer listed."; otherwise `SearchX` "Role not found" / "It may have been recycled or never saved. Go back to the list to pick another."

**Header** (title **"System Role"**, back arrow → list): view mode **Edit** (primary small, `Pencil`) and **Configure Authorities** (neutral small, `KeyRound`), disabled with the same reasons as the menu; edit/configure modes **Cancel** / **Save**. No ⋯ menu (Save as New is only in the list's row menu). **Mini list:** search "Search roles…", rows = role name + "N user(s)" (+ " · Staged").

**View mode**, top to bottom:
1. **Banners:** `ApprovalBanner` for the role (subject "role"; deactivate note "The role will be recycled: retired and kept for audit, and hidden from the roles list."; titles "New role pending approval" / "Changes pending approval" / "Recycle pending approval"); `ApprovalBanner` for the authority set (name "Authorities of X", label "Authority changes"; Edit and resubmit opens Configure); staged create → info `Callout` (`Layers`) "Staged — not saved yet" ("[A copy of “Y”. ]This new role exists only in your staged changes. Save all to submit it for approval; authorities can be configured once it’s saved."); staged edit → same title, "Your edits to this role are staged. Save all to submit them for approval." + Name/Comment from → to list; staged authorities → info `Callout` (`KeyRound`) "Authorities staged" ("N authorities copied from “Y” are staged with this role." or "A added · C changed · R removed — not saved yet. Save all to submit them for approval."); staged recycle → danger `Callout` (`Recycle`) "Staged for removal" ("This role will be recycled once you save all and a second administrator approves. Undo it in the staged changes bar to keep it.").
2. **`RecordHero`:** `ShieldCheck` tile, tag = role id, title = name, subtitle "Built-in system role" or "System role", status.
3. **Icon `FactCards`:** Users (`Users`, purple) · Authorities (`KeyRound`, blue) · Created (`CalendarPlus`, green) · Last updated (`History`, amber).
4. **"Role Information":** Name, Assign (Yes/No), Comment ("—"), Authority Information ("N authorities assigned").
5. **"Authorities":** compact `DataTable` (pageSize 10) of the **approved** grants — **Authority Code** (bold, links to the authority page), **Authority Name**, **Category**, **Operational Privileges** (comma list, wraps). Empty: `KeyRound` "No authorities configured" (+ "Use Configure Authorities to give this role access.").
6. **"All Users":** each holder's full name as a `code-link` chip (tooltip = username), or "No users hold this role."
7. **"Activity"** (`ActivityTimeline`): the role's activity merged with the authority set's ("Authorities — edited and submitted for approval"…). A staged role shows "Nothing yet — this role hasn’t been saved."
8. **Recycle strip:** "**Recycle this role**" / "Retires the role and keeps it for audit. Like any change, it’s staged and needs approval." — **Recycle role** (`Trash2`).

**Edit mode** (in place): one "Role Information" card — **Name\*** (read-only for Admin, with the note "The built-in Admin role can’t be renamed.") and **Comment** (full width, counter). Save: nothing differs → "No changes to stage"; edited back to the saved values while an edit is staged → staged edit removed, "Back to the saved values — the staged edit was removed"; otherwise "Changes to “X” staged". Returns to view mode.

**Configure mode** (`RoleAuthorityConfig`):
* Starts from the staged grants, or the approved ones. When it differs, a warning `Callout` "Not staged yet — A added · C changed · R removed" / "Save to stage this configuration, or Cancel to drop it."
* `Panel` "Configure Authorities": search "Search by code or name…"; filters **Category** (Sidebar / generalservice / Static Data), **Access** (Enabled / Disabled), **Configuration** (Configured / Unconfigured). Count line "**49** authorities · **N** enabled". Table (compact, pageSize **25**, all 49 authorities): **Authority Code** (bold), **Authority Name**, **Category**, **Access** (a `role="switch"` toggle in the ToggleField switch style), **Configuration** ("Not configured" muted, or an "N privileges" `code-link` button that reopens the privileges modal). Empty: `SearchX` "No matching authorities".
* Switching Access **on** opens the privileges modal (nothing is added unless it is saved); switching it **off** removes the grant immediately.
* **Privileges modal** (`Modal` md, `KeyRound`): "Operational Privileges" — "<authority name> · <code>"; an **ALL** checkbox (bold, hairline under), then a 3-column grid (2 ≤560px) of 13 checkboxes: VIEW, CREATE, MODIFY, APPROVE, OPEN, DELETE, UPLOAD, UPDATE, PROCESS, DOWNLOAD, ACTIVATE, DEACTIVATE, START. Cancel / **Save** (disabled while nothing is ticked: "Tick at least one privilege").
* Save: "No changes to stage" / "Back to the saved authorities — the staged change was removed" / "Authorities for “X” staged".

**Cancel and leaving:** Cancel with unsaved work → danger `ConfirmDialog` "Discard changes?" ("Your authority changes haven’t been staged. They’ll be thrown away." / "Your edits to this role haven’t been staged. They’ll be thrown away.", **Discard**). Following a link while dirty → "Discard changes?" / "Your changes to this role haven’t been staged. Discard them and leave?" (Keep editing / Discard).

### 19.8 Users — list (`/administration/users`)

* **PageHeader:** title **"Manage Users"** followed by a purple count chip with the total (48). Action: primary **"+ New User"**. Then `AdminStagedBar`.
* **Toolbar:** search "**Search by username, name or email…**". Filters (all with "All"): **System role** (live roles), **Status** (Active / Inactive / Blocked / Staged / Staged for retirement / Pending approval / Rejected), **Branch** (the four branches + any others in use). No export.
* **Count line:** "**48** users" / "**N** of 48 users".
* **Table** (`compact`, pageSize 10; row click → view; Inactive rows `row-muted`): **S/N**, **Username** (bold `cell-link`), **Full Name**, **Email Address**, **Role** (first role + " +N"; tooltip = all), **Created Date** (dd/mm/yyyy), **Status**, actions.
* **Row menu** (`useUserActions`): **View Details** (`Eye`), **Edit User** (`Pencil`) → `/:id/edit`, **Activate / Deactivate** (`Power`), **Save as New** (`Copy`), **Reset User Account** (`RotateCcw`; Blocked only), **Recycle User** (`Trash2`, danger). Disabled reasons: `NO_MODIFY`; "This user has been recycled."; "A change is waiting for approval"; "This user is staged for retirement. Undo it in the staged changes first."; Deactivate and Recycle also refuse "You can’t do this to your own account." and "At least one active user must keep the Admin role."; Recycle also "Already staged for retirement."
* **Dialogs**
  * **Activate / Deactivate:** `ConfirmDialog tone="primary"` "Activate u?" / "Deactivate u?" — "u will be able to sign in again. The change is staged — Save all submits it for approval." / "u won’t be able to sign in until the account is activated again. The change is staged — Save all submits it for approval." → "Activation of u staged" / "Deactivation of u staged".
  * **Reset:** `Modal` (`RotateCcw`) "Reset u’s account?" — "The account is unblocked, the failed sign-in count goes back to 0 and the dormancy timer restarts. The reset is staged — Save all submits it for approval." Optional "Blocked on <date · time>: <reason>." Checkbox **"Also reset the password"** (checked by default; note "A one-time temporary password is generated on approval and shown once. The user must change it at their next sign-in." or "The user keeps their current password."). Cancel / **Reset account** → "Account reset staged for u".
  * **Recycle:** danger `ConfirmDialog` "Recycle u?" — "The user is recycled, not permanently removed: they can no longer sign in and won’t appear in user lists, but their history is kept for audit and the username can’t be reused." (**Recycle user**) → "Recycling of u staged" (a staged-only user: "u removed from the staged changes").
  * **Save as New:** `Modal` (md, `Copy`) "Save u as a new user" — "The new user gets the same system roles, organisations, proxies, branch and settings. The password is not copied: a one-time temporary password is generated when the new user is approved." Fields (2-column): **Username\*** (full width), **First Name\***, **Last Name\***, **Email\*** (full width), and **IP Address\*** only when the policy enforces IP. Cancel / **Save as New** → "new staged as a copy of u", then opens `/administration/users/STG-n`.
  * **Temporary password** (after an approve): `Modal` (`KeyRound`, warning; Esc and scrim don't close it) "Temporary password for u" — "Shown once — it can’t be displayed again. Give it to the user securely; they must change it at their next sign-in." A dashed box (1px `#dcd6e8`, `#fbfafd`, radius 10) holds the password in 16px/600 monospace beside a small **Copy** button ("Temporary password copied" / "Copy it by hand — the clipboard isn’t available"). Only button: **I’ve noted it**.
* **Empty states:** `Users` "No users yet" / "Add the first user with New User."; `SearchX` "No matching users" / "Try a different username, name or email, or clear the filters."

### 19.9 Users — New User (`/administration/users/new`)

* **PageHeader:** back arrow → list, title **"New User"**, the layout toggle. Then `AdminStagedBar`.
* **`FormLayout`:** note "Fields marked * are required". Buttons **Cancel** (outline, guarded) and **Submit** (primary, `Send` 15).
* **Sections** (foldable):
  1. **Personal Info** — **First Name\*** and **Last Name\*** (max 50 each); **Email\***; **Mobile** (country-code select `+234` default, `+1`, `+44`, `+27`, `+233`, `+254`, `+971`, `+65`, `+49`, `+33` beside a digits-only input, max 14, "8031234567"; 96px | 1fr grid); **Branch** (`LookupField` `branch`, "Select a branch"); **Workspace ID\*** (max 30; hint "2–30 letters, digits, hyphens or underscores."); **Address** (full width, textarea 2 rows, max 255).
  2. **Login Info** — **Username\*** (max 30); **Create Password\*** (password with eye toggle; hint built from the approved policy, e.g. "Must have 12+ characters · 1 number · 1 capital · 1 lower-case · 1 special."); **System Role\*** (full width, multi `LookupField` `systemRole`, "Select system roles"; pop-up "Select System Roles", columns Role / Comment). When Trader (`SR-0003`) or Sales-Person (`SR-0005`) is chosen, an info `Callout` "Register this user in Domain Data" — "Trader and Sales-Person users must also have their username (**u**) registered in Domain Data before they can capture deals. That isn’t done automatically yet."
  3. **System Info** — **IP Address** ("e.g. 10.20.0.15"; hint "Optional. IPv4 or IPv6." or "Required — the policy “Enforce IP address by user” is on."), **Host Name** ("e.g. ws-lagos-014").
* **Wide layout:** Personal Info on the left; Login Info + System Info on the right, without section titles.
* **Validation:** First/Last Name "Enter the first name." / "Enter the last name." · "Keep it to 50 characters or fewer."; Email "Enter the email address." · "Enter a valid email address." · "Another user already has this email address."; Mobile "Use 6 to 14 digits."; Workspace ID "Enter the workspace ID." · "Use 2–30 letters, digits, hyphens or underscores, starting with a letter or digit."; Address "Keep the address to 255 characters or fewer."; Username "Enter a username." · "Use 3–30 letters, digits, dots, hyphens or underscores." · "This username is taken (usernames are never reused)."; Password "Create a password." · "The password needs at least 12 characters, 1 number, 1 capital letter, 1 lower-case letter, 1 special character[…]" (only the unmet rules); System Role "Choose at least one system role." · "One of the roles no longer exists."; IP "Enter the IP address this user signs in from." · "Enter a valid IPv4 or IPv6 address."; Host "Enter a valid host name (letters, digits and hyphens, separated by dots)."
* **Submit** stages a user create (username lower-cased; the password stored only as an opaque hash), toasts "u staged — use Save all to submit it for approval" and goes to the list.
* **Unsaved guard:** "Save or discard changes?" — "You have unsaved changes on this page. Submit them (the new user is staged), or discard them and leave." (Keep editing / Discard / **Submit**). Quick-fill applies but skips the password.

### 19.10 Users — view / edit (`/administration/users/:id`, `/:id/edit`)

* Staged users (`STG-n`) and recycled users both open. **Missing:** the mini list stays and the right side shows `SearchX` "User not found" / "It may have been recycled, or a staged user was undone. Pick another user from the list."
* **Header** (title **"User"**, back arrow → list): view mode **Edit** (primary small), **Activate / Deactivate** (neutral small, `Power`), then a page **⋯** menu (`page-more`) with **Reset User Account** (Blocked only) and **Save as New** — all hidden for a retired user. Edit mode **Cancel** / **Save**.
* **Mini list:** search "Search users…" (full name or username); rows = full name over username.
* **Banners**, in order: staged create (info "Staged — not saved yet" — "This new user exists only in your staged changes. Use **Save all for approval** to submit it, or Undo it in the staged changes."); other staged change (info "Staged changes — not saved yet" — "<label>. Nothing takes effect until you save all and a second administrator approves."); staged recycle (warning "Staged for retirement" — "Once saved and approved, u can no longer sign in and won’t appear in user lists. Undo it in the staged changes to keep the user."); retired (info "Retired" — "This user has been recycled: they can’t sign in and aren’t listed any more. Their history is kept for audit, and the username can’t be reused."); inactive (warning "Inactive" — "u has been deactivated and can’t sign in until the account is activated again." + **Activate**); blocked (danger "Blocked" — "<reason>[ — blocked on <date>]. u can’t sign in until an administrator resets the account." + **Reset User Account**); `ApprovalBanner` (subject "user", name = username, deactivate note "Once approved, the user is recycled: they can no longer sign in and won’t appear in user lists.").
* **View body:** `RecordHero` (`UserRound` tile, tag = username, title = full name, subtitle = role names or "No system roles", status); icon `FactCards` — System roles (e.g. "Admin +1", `ShieldCheck`, purple) · Authorities (unique codes across the roles, `KeyRound`, blue) · Created (`CalendarPlus`, green) · Last updated (`History`, amber); **"Personal Info"** (First Name, Last Name, Email, Mobile "+234 8035550100", Branch, Workspace ID, Address wide); **"Login Info"** (Username; **Password** "••••••••••" with a note "Hashed — never displayed" / "Temporary — must be changed at next sign-in" / "—" "Set when the user is approved"; **System Roles** as purple-50 pill chips; Account Status; Failed Sign-ins; Last Sign-in or "Never"); **"Authorities"** (flush table, compact, pageSize 10: Role, Authority Code (monospace), Authority Name, Category, Operational Privileges; empty `KeyRound` "No authorities" / "This user’s roles don’t hold any approved authorities yet."); **"System Info"** (IP Address, Host Name); **"Activity"** (or "No activity yet — this user hasn’t been saved."); recycle strip "**Recycle this user**" / "They can no longer sign in and won’t appear in user lists. Their history is kept for audit." — **Recycle user** (not shown when retired).
* **Edit mode** (in place): the same fields as three cards (Personal Info / Login Info / System Info) with compact grids. Workspace ID and Username are read-only ("Workspace ID can’t be changed." / "Usernames can’t be changed."); no password field. **Editing yourself:** System Role is disabled, with an info callout "You can’t change your own authority settings. Another administrator has to change your system roles." Save: errors stop it; no difference → "No changes to stage"; otherwise "Changes to u staged". Unsaved guard: "Save or discard changes?" — "You have unsaved changes to this user. Save them (they’re staged), or discard them and leave."

### 19.11 Applications (`/administration/applications`)

The standard `PlaceholderPage` (§20.1): title "Applications", `AppWindow` icon, "Applications is on the way". No staged bar.

### 19.12 Authorities — list & details

**List** (`/administration/authorities`) — read-only (no create, edit, recycle or export).
* **PageHeader:** title **"Authorities"**, subtitle "View and manage system authorities across Egora modules." Then `AdminStagedBar`.
* **Toolbar:** search "**Search code, name, description or module…**"; filters **Module** (Sidebar / generalservice / Static Data) and **Authority Name**. Count line "**49** authorities".
* **Table** (compact, pageSize **12**; row click → details): **S/N**, **Code** (bold `cell-link`), **Name** (wraps), **Description** (wraps), **Module**, actions (menu with only **View**).
* Empty: `ShieldCheck` "No authorities found" / "The authority list is empty."; `SearchX` "No matching authorities" / "Try a different code, name or module, or clear the filters."

**Details** (`/administration/authorities/:code`): back arrow, title **"Authority"**, no actions. Mini list "Search authorities…" (name over code). `RecordHero` (`ShieldCheck`, tag = code, title = name, subtitle = description). Two icon FactCards: **Module** (`LayoutGrid`, blue) and **Operational privileges** (13, `KeyRound`, purple). **"Authority Information"** (Code, Name, Description, Module) and **"Operational Privileges (13)"** as chips (purple-50, 1px `#e4dcf3` border, pill, padding `4px 10px`, 12px/600, letter-spacing .03em). Not found: `SearchX` "Authority not found" / "There’s no authority with this code. Go back to the list to pick another."

**Registry** (`data/authorityRegistry.js`): **49** authorities, each `{code, name, description, module, page, privileges: all 13}` — Sidebar 31, generalservice 4, Static Data 14 (e.g. `sidebar.home`, `sidebar.roles`, `staticdata.accounts` "Account Definition" … `staticdata.holidaycalendars` "Holiday Calendar").

### 19.13 Policies (`/administration/policies`)

One record (`id POLICY`); only the **approved** values are read by the rest of the app.
* **PageHeader:** title **"Policies"**, subtitle "Sign-in, cookie and password rules for the whole application.", the layout toggle.
* **Banners:** `AdminStagedBar`, then `ApprovalBanner` (name "Application policies", subject "policies"). When values are staged and nothing is pending, an info `Callout` (`Layers`) "Staged — not saved yet" — "These are your staged values. They take effect only after Save all for approval, once a second administrator approves them."
* The form restarts from its source (the staged values if any, otherwise the approved ones) whenever that source changes.
* **`FormLayout`:** two sections — **Basic Details** and **Password Rules** (stacked in v1/v1.1, side by side in v2 or the wide layout).
  * **Basic Details:** required whole numbers **Max. Inactivity (Days)** (0–3650), **Max. Failed Logins (Attempts)** (0–100), **Max. Proxy Duration (Days)** (1–365); a 2-column grid of `ToggleField`s **Save Login**, **Alert login from new device**, **Allow SID in request**, **Enforce IP address by user**, **Use secure cookies**, **Force SSL**; **Content Security Policy** (full width, textarea 3 rows, monospace 13px).
  * **Password Rules:** required whole numbers **Size** (8–128), **Numeric Chars**, **Upper Case Chars**, **Special Chars**, **Lower Case Chars** (0–128), **Max. Sequence Size**, **Max. Occurrences** (0–128), **Expiration (Days)** (0–3650), **Enforce Password History (Password)** (0–24); toggle **Enforce Password Reset**.
* **Seed:** inactivity 90, failed logins 5, proxy 30; Save Login off, new-device alert on, SID off, Enforce IP off, secure cookies on, Force SSL on; CSP `default-src 'self' 'unsafe-inline' 'unsafe-eval' 'unsafe-hashes' blob: data: http`; size 12, numeric 1, upper 1, special 1, lower 1, sequence 0, occurrences 0, expiration 90, history 5, enforce reset on; version 1.
* **Validation** (after the first Save, then live; Save focuses the first invalid field): "Enter a whole number." · "Use a number from {min} to {max}." · Max. Sequence Size = 1 → "Use 0 (no limit) or 2 or more." · "The character minimums add up to N, more than the size." · CSP over 2000 characters → "Keep it to 2000 characters or fewer."
* **Footer note:** "Version N · Fields marked * are required"; while pending `Lock` "Locked while a change is waiting for approval · Version N" (all fields disabled); without permission `Lock` + `NO_MODIFY`.
* **Buttons:** **Cancel** (outline; disabled unless there are edits) → danger `ConfirmDialog` "Discard your edits?" ("The form goes back to your staged values. Your other edits are lost." / "…to the saved policies. Your edits are lost.", **Discard edits**); **Save** (primary, `Save` icon) → "No changes to save" / "No new changes — the staged values are unchanged" / "Staged policy change removed — the values match the saved policies" / "Policy changes staged — Save all to submit them for approval".
* **Unsaved guard:** "Discard your policy edits?" — "You have edits on this page that haven’t been staged. Discard them and leave, or keep editing and Save."

### 19.14 Audits — list & details

**List** (`/administration/manage-audit-trail`)
* **PageHeader:** title **"Manage Audit"**, subtitle "Review the changes made in Egora. Records here are read-only." Then `AdminStagedBar`.
* **Toolbar:** search "**Search object, id, name, field, user or value…**"; filters **Object** and **User Name**; a **`DateRangeFilter`** "Date" (UTC days, end date inclusive; Clear resets it). No toolbar export. Count line "**70** records · Times shown in UTC".
* **Table** (compact, pageSize **12**, initial sort Date/Time descending; row click → details; all sortable): **Id** (bold link `AUD-000001`), **Name** (name over 12px muted "Object type · object id"), **Field Name**, **User**, **Old Value** / **New Value** (muted "—" when empty; newlines kept), **Date/Time** (tabular "2026-08-03 19:14:05").
* **Row menu:** **View** (`Eye`) and **Export** (`Download`, hint "This object’s whole history (CSV)") → `audit-<object-type>-<object-id>.csv` (Id, Object, Object Id, Name, Field Name, User, Old Value, New Value, Date/Time (UTC)) → "Exported the history of <Type> <id> — N change(s)".
* Empty: `FileClock` "No audit records found."; `SearchX` "No records match your search or selected date range." / "Try a different search, or clear the filters."

**Details** (`/administration/manage-audit-trail/:id`)
* **PageHeader:** back arrow, title **"Audit Record"**, action **Export history** (neutral small, `Download`).
* **Mini list:** "Search audit records…", newest first; rows "Type · Name" over "Field · User · stamp".
* **`RecordHero`:** `FileClock` tile, tag = object id, title = name, subtitle = object type.
* **Icon `FactCards`** (six, three per row): Object name (`Tag`, purple) · Field name (`TextCursorInput`, blue) · User (`UserRound`, green) · Date/Time (UTC) (`CalendarClock`, amber) · Old value (`History`, blue) · New value (`ArrowRightCircle`, green).
* **"Change Information":** Id, Object, Object Id, Name, Field Name, **Change** ("Record created" / "Updated by a user" / "Automatic (system)"), Old Value, New Value (muted "Empty" when blank), User, Created, Last updated ("<stamp> UTC").
* **"Activity"** panel (count chip = the object's number of changes) holds **`AuditActivity`** — the object's whole history.
* Not found: `SearchX` "Audit record not found" / "There’s no audit record with this id. Go back to Manage Audit to pick another."

**`AuditActivity`** (`items`, `currentId`, `linkTo`; padding `0 24px 22px`, gap 16):
* A segmented filter **All / Created / Updated / System** with counts (group: 1px border, radius 10, padding 3; buttons 30px, 13px/500; active purple-100 / purple-700 with a white count chip).
* One continuous 1px rail grouped by UTC day; each day starts with a chip "2026-08-03 UTC" (purple-50, `#e4dcf3` border, 11.5px/600).
* Events newest first, with a 27px round dot (white ring): Created `PlusCircle` green; Updated `Pencil` purple; System `Cpu` amber. Card: 1px `#ecebf0` border, radius 10, padding `10px 14px` (the current change: purple-200 border on purple-50). Header: **user**, "(field)" for non-creations, and on the right "HH:MM:SS UTC" plus a "This change" pill or a **View** link. Summary: "Record created" / "<Field> changed[ by the system]" / "<Field> set…" / "<Field> cleared…". Grey change box: ~~old~~ → **new** ("empty" in italics for a blank side).
* Empty filter: "No <kind> changes recorded for this object."

### 19.15 Seed data

**Roles** (`data/systemRoles.js`): **22** roles `SR-0001`…`SR-0022`, created by Sarah Ojomo and approved by Omotoyosi Iodeyeyiwa (3 Nov 2025 – 9 Jan 2026). `SR-0001` **Admin** is built-in. Assign = No for Auditor, Report Viewer, IT Support and Read Only. **Pending:** `SR-0015` **Report Viewer** has an edit by Sarah Ojomo (Comment "Can open and download reports only." → "Can open, schedule and download reports.").

| Id | Name | Users | Authorities |
|---|---|---|---|
| SR-0001 | Admin | 3 | 49 |
| SR-0002 | Treasury Head | 2 | 6 |
| SR-0003 | Trader | 5 | 4 |
| SR-0004 | Treasury Dealer | 3 | 4 |
| SR-0005 | Sales-Person | 3 | 3 |
| SR-0006 | Back Office | 3 | 4 |
| SR-0007 | Middle Office | 2 | 4 |
| SR-0008 | Risk Manager | 2 | 4 |
| SR-0009 | Auditor | 2 | 3 |
| SR-0010 | Compliance Officer | 2 | 3 |
| SR-0011 | Operations | 3 | 3 |
| SR-0012 | Settlements | 3 | 2 |
| SR-0013 | Finance | 2 | 3 |
| SR-0014 | Static Data Maintainer | 3 | 14 |
| SR-0015 | Report Viewer | 2 | 1 |
| SR-0016 | Credit Officer | 2 | 2 |
| SR-0017 | IT Support | 2 | 3 |
| SR-0018 | Product Controller | **0** (the only role that can be recycled without moving users) | 4 |
| SR-0019 | Relationship Manager | 3 | 3 |
| SR-0020 | Approver | 2 | 9 |
| SR-0021 | Market Risk Analyst | 2 | 2 |
| SR-0022 | Read Only | 2 | 3 |

**Role authorities** (`data/roleAuthorities.js`): one record per role (`RA-SR-00NN`, `{roleId, grants:[{key, privileges}]}`). Admin holds every authority with all privileges (plus hidden wildcards); hidden `wildcards`/`functions` are stored but never displayed.

**Users** (`data/users.js`): **48** users `USR-0001`…`USR-0048`; username `first.last`; email `<username>@meristem.com`; mobile +234 `803…`; branch cycles through the four branches; workspace `WS-100`…; every 5th user has an IP and host name; organisation MERISTEM. Notable: `USR-0001` **pamela.ogochukwu** (Admin, the signed-in user); `USR-0002` omotoyosi.iodeyeyiwa (Admin + Approver); `USR-0003` sarah.ojomo (Admin + Static Data Maintainer); `USR-0007` chinedu.adebayo (Trader + Sales-Person); **Inactive** `USR-0041` taiwo.ojo and `USR-0047` anthony.johnson; **Pending** `USR-0048` **grace.williams** (new user by Sarah Ojomo). No seeded user is Blocked.

**Audit log** (`data/auditTrail.js`): **70** rows `AUD-000001`…`AUD-000070` (2026-08-03 → 2026-09-18 UTC): 19 Created, 46 Updated, 5 System; 15 object types (Account, Country, Currency, Currency Count Basis, Currency Pair, Holiday Calendar, Legal Entity, Legal Entity Type, Policy, Position, Position Account, Position Balance Adjustment, Role, Role Authorities, User); users John Doe, Omotoyosi Iodeyeyiwa, Pamela Ogochukwu, Sarah Ojomo, System. Fields matching password / token / secret / pin / api key / private key / credential / otp are stored masked as `********`. Approved changes append rows at runtime.

### 19.16 Worth knowing
* Blocking isn't wired: blocked users, failed sign-in counting, dormancy and IP enforcement are implemented in `data/` but no screen calls them, so Reset User Account and the Blocked banner can't be reached with the seed.
* The prototype can't approve its own submissions (the maker check uses `CURRENT_USER`, which never changes).
* Admin page subtitles are plain text, so they are hidden in v1.1 and v2 like every other subtitle.


---

## 20. Placeholder & Not found pages

### 20.1 Placeholder screens
`PlaceholderPage`: wrapper `.placeholder` (flex column, gap 24, max-width 1800, centred) → `PageHeader` with the nav label → a `Panel` with `EmptyState` using the nav item's icon, title "**<Label> is on the way**", description "This module hasn’t been built yet. It will appear here once it’s ready." Applies to Dashboard, Administration › Applications, Configuration › Products / General Service / Workflows, Batch Operations, Operation › My Deals / Batch Deals / Market Risks / Auxiliary Services / Utilities, Insights › Reports / Analysis.

### 20.2 Not found
`NotFoundPage` handles any address inside the shell that has no route (and `/administration/*`), so the user stays signed in: `PageHeader` "Page not found", then a `Panel` with `EmptyState` (`Compass`) "We couldn’t find that page" / "The address may be mistyped, or the page may have moved. Use the menu, or go back home." and an inline primary **Go to Home** (`Home` 16) → `/home`. Its breadcrumb is just "Home". Inside Administration the staged-changes leave guard still applies.

---

## 21. Mock data layer & seed data

All in `src/data`. Names used in activity: makers **Sarah Ojomo**, **Omotoyosi Iodeyeyiwa**; current user **Pamela Ogochukwu** (so the seeded pending items below were made by someone else and *can* be approved by the user). Dates shown assume "today" ≈ Oct 2026.

| Store | Seed | Notable |
|---|---|---|
| `accounts.js` | **92 accounts** (`ACC00012301…`): 12 named treasury accounts (Operating Cash USD/GBP/EUR, three Nostros, FX Positions USD/NGN, Customer Deposits NGN, Retained Earnings, Interest Income – Treasury Bills, Operating Expenses) plus **80 generated customer-style accounts** (names like "OGUNSANWO ANJOLA"; numbers `0000003200`, `0000003237`, … step 37; types Liability, Expense, Cash & Balances, Due from Banks, Asset, Equity, Income, Settlement Account; currencies NGN/USD/GBP/EUR; owners EGORA and MERISTEM). Every account has `branch` (mostly Head Office - MWML, some Lagos Island Branch), `coreBankingNo` (= number), `multicurrency` false, `defaultCharge` (every other account), `portfolioManaged` (every fifth) and `effectiveDate` 2024-01-01 | **Mixed statuses on page 1**: Operating Cash – EUR and Customer Deposits – NGN are **Pending approval** (create, by Sarah Ojomo), Nostro – Standard Chartered London is **Inactive**, FX Position – NGN is **Rejected** ("Details did not match the core banking record."), Operating Expenses is Inactive; among the generated ones every 6th is Inactive, and some are Pending approval / Rejected. Cash accounts have balance checks; the first three have attributes (GL Code, Cost Centre, Region). |
| `coreBanking.js` | **Mock core-banking source** for Pull Account: **10 customers** `CUS0001001`–`CUS0001010` (ADEBAYO OLUWASEUN, CHIOMA NWANKWO, IBRAHIM SULEIMAN, FOLASADE AKINTOLA, EMEKA OKONKWO, ZENITH NOMINEES LTD, AMINA YUSUF, OLUWATOBI BALOGUN, GRACE EZEKWESILI, KUNLE ADEWALE), each with a legal entity (EGORA or MERISTEM), profile facts (kind, status, title, BIC, email, branch, phone, BVN, city, tax/RC numbers, nationality, industry, address, CSCS no.) and **10–12 accounts** (a few hand-written such as `0000451001`, plus generated `00007CCKKK` "<CUSTOMER> SAVINGS/CASH/LOAN/EQUITY/INCOME/NOSTRO/SETTLEMENT/OBS n"). Each account has number, name, type, currency, branch, core banking no., status (Active or Inactive) and the three flags. Filtering by an account type always returns at least 10 accounts. Helpers: `searchCoreAccounts(text)`, `findCoreCustomers(text, accountType)`, `findCoreAccounts(text)` (exact numbers → `{hits, missing}`, used by Multiple), `customerAccounts(customer, type)`. | `AMINA YUSUF PRIME` reuses `0000003200`, which already exists in Egora — pulling it refreshes that account. |
| `coreLegalEntities.js` | **10 core counterparties** `LEX00001`–`LEX00010`: FBNH, DANGSUGAR, SEPLAT, TRANSHOTEL, FCMB, UBN, NESTLE-NG (Bank/Corporate), OKONKWO-C, ADEYEMI-B, ALIYU-I (Individual), with type code, status cycling Active/Active/Active/Dormant/Pending KYC, BIC (non-individuals), BVN (individuals), RC no., contact and address facts. `searchCoreLegalEntity(q)` matches code, short/full name, BIC, RC or BVN. | Read by Pull Legal Entity. |
| `countries.js` | 14 countries NG, US, GB, DE, FR, AE, SG, ZA, IN, CN, JP, CH, AU, CA (time zone, currency, Region + Sovereign rating attributes, address formats). **18 time zones.** `ISO_3166` mock reference of **18** countries (the 14 plus KE, GH, EG, HK) for Pull. | **China is Pending approval (create)**; Nigeria has an approved past edit (Time zone GMT → West Africa Time). A first Pull adds 4 countries. |
| `currencies.js` | 13 currencies (USD, EUR, GBP, JPY, CHF, AUD, CAD, CNY, INR, NGN, AED, SGD, ZAR), each with `isoNumeric` and `attributes`; ISO 4217 list (28 codes with numeric codes); ref indices (SOFR, €STR, SONIA… + ceased LIBORs/EONIA) | **ZAR has a pending edit** (settlement cut-off 15:00 → 14:00) |
| `currencyPairs.js` | 8 pairs (USD/EUR, EUR/USD, GBP/USD, USD/JPY [point 0.01, Indirect], USD/CHF, USD/NGN [T+0, point 0.01, basis point 5, tolerances 1%, effective 2024-03-18], EUR/GBP [no effective date], GBP/EUR) | **GBP/EUR has a pending edit** (basis point 1 → 3) |
| `holidayCalendars.js` | 14 calendars (NGLAG… with generic & specific dates), 20 financial centres available | **INMUM has a pending edit** (adds Children’s Day, v3 → v4) |
| `legalEntities.js` | **27** entities (GLOBEX family, MERISTEM, MERISTEM-WM, CBN, CITI-NY, JPM, SCB-LON, DB-FRA, BNP-PAR, UBS-ZRH, SBSA-JNB, ZENITH, ACCESS, DANGOTE, MTN-NG, NBL, ARM-MF01, STANBIC-AM, PAYSTACK, EGORA, INDV-001, OPTIMAL-01 "Egora Optimal Portfolio Fund") with roles, hierarchy, sub-table rows and core-banking facts; 25 roles | **PAYSTACK is Pending (create)**; GLOBEX has an approved role edit and hand-picked showcase values; MERISTEM-WM has Effective To 2026-09-30 but is seeded Enabled |
| `additionalInfo.js` / `contacts.js` | records live on each entity; BICs for financial entities; contact types from the `contactType` domain | |
| `tradingBooks.js` | 25 books `TBK000125…TBK000101` across EGORA/MERISTEM, each with a code (e.g. GR1), product category/sub-category, bank portfolio, profit sharing, effective date, Book Type (MTM, FVTPL, OCI, AMORTISED_COST, GAAP) and Accounting Book (ledger books ACB-001…ACB-012), hierarchy and attributes | 4 Inactive (High Yield Credit, Legacy Rates, Frontier Markets, Test Book (Sandbox)) |
| `domains.js` | **56** domains (11 explicit incl. `legalEntityType`, `accountType`, `contactType`, `bondStatus`, `Bond.subtype`; 40 generated; 4 structured — `currencyBasis`, `currencyPosition`, `positionAccount`, `portfolioClass`; `domainName` system), history (9 entries), imports (3), exports (3) | `bondStatus` has a pending `AUTHORIZED` value by the current user; `Bond.subtype` has a pending constraint change |
| Administration stores | `systemRoles.js`, `roleAuthorities.js`, `users.js`, `policies.js`, `authorityRegistry.js`, `auditTrail.js`, `adminStaging.js`, `adminAccess.js`, `passwords.js` | See §19.15 |
| `mockData.js` | `CURRENT_USER`, `INSTITUTION`, market rates, 24 Home deals, 18 workflow tasks | |
| `bankProfile.js` | tenant name/type/logo/address (edited nowhere in the UI; the sidebar reads it) | |

Reference helpers: `fxReference.js` (indicative FX rates per USD, base currency NGN, entities/books/GL chart used by currency helpers, a deterministic `seeded()` pseudo-random).

**Mock-store pattern.** Each `src/data/*.js` module owns an in-memory array and exposes (a) a store object with mutators and (b) a `useX()` hook built on `useSyncExternalStore` so components re-render on change. Most reference modules are built with `createApprovalStore` (§7.1). No data persists across reloads.

---

## 22. Tech stack, project layout, conventions

### 22.1 Dependencies (`package.json`)

| Package | Version | Use |
|---|---|---|
| `react`, `react-dom` | ^19.3.0 | UI |
| `react-router-dom` | ^7.18.4 | Routing (`BrowserRouter`) |
| `lucide-react` | ^1.52.0 | **Every** icon in the app — one icon set, never mixed |
| `vite` | ^8.3.3 | Dev server / build (`npm run dev`, `build`, `preview`) |
| `@vitejs/plugin-react` | ^6.1.2 | JSX |

`vite.config.js` is just `defineConfig({ plugins: [react()] })`. `vercel.json` rewrites every path to `/index.html` (SPA). `.gitignore`: `node_modules`, `dist`. No CSS framework, no CSS-in-JS, no state library, no TypeScript, no test runner. Plain CSS, one co-located `.css` per component/page, plus three global sheets (`global.css`, `v11.css`, `v2.css`).

### 22.2 Entry points

* `index.html` — title **"Egora Treasury"**, favicon `/favicon.svg` (the purple Egora swoosh mark), preconnects to Google Fonts and loads **Fraunces** (opsz 9..144, weights 500/600/700).
* `src/main.jsx` — `React.StrictMode` → `BrowserRouter` → `<App/>`; imports `styles/global.css`.
* `src/App.jsx` — wraps everything in `<ToastProvider><SuccessProvider>` then `<Routes>` (§8). `SuccessProvider` must be inside the router because it navigates.
* `AppLayout.jsx` additionally imports `styles/v11.css` and `styles/v2.css`.

### 22.3 Folder structure

```
src/
  App.jsx  main.jsx
  components/   shared, reusable UI — most Foo.jsx have a Foo.css beside it (SelectField/TextAreaField share
                TextField.css; LayoutToggle.jsx also exports the useWideLayout hook)
  pages/        routed screens (+ shared per-module CSS: AccountPages.css, CountryPages.css [also holds the shared
                Version 1 master/detail classes, §11.4], CurrencyPages.css, HolidayPages.css, LegalEntityPages.css,
                ContactPages.css, TradingBookPages.css, DomainPages.css, RolePages.css, UserPages.css, AdminViewPages.css, …)
  config/       navigation.js, staticData.js, icons.js
  data/         in-memory mock stores + reference data (accounts, countries, currencies, currencyPairs, domains,
                holidayCalendars, legalEntities, legalEntityTypes, additionalInfo, contacts, tradingBooks, fxReference,
                coreBanking.js, coreLegalEntities.js, lookups.jsx, approvalStore.js, auditTrail.js, bankProfile.js,
                mockData.js; Administration: adminAccess.js, adminStaging.js, authorityRegistry.js, passwords.js,
                policies.js, roleAuthorities.js, systemRoles.js, users.js)
  hooks/        useBreadcrumbs, useRecordActions, use<Module>Actions (incl. useSystemRoleActions, useUserActions),
                useUnsavedChanges
  state/        appVersion.js
  styles/       global.css, v11.css, v2.css
  utils/        format.js, csv.js, quickFill.js
public/         favicon.svg, fonts/ (empty — see 22.4)
```

Hard rules:
* **Components and pages live in separate folders** (`src/components`, `src/pages`).
* **JSX must be in `.jsx` files.** Vite breaks on JSX inside `.js` (`data/lookups.jsx`, `hooks/use*Actions.jsx` contain JSX for this reason).
* One style per component type (§2.1).

### 22.4 Fonts

* **Euclid Circular A** (commercial) — body text and all app headings, weights 400 / 500 / 600. `@font-face` rules in `global.css` try `local('Euclid Circular A…')` then `/fonts/EuclidCircularA-Regular.woff2`, `-Medium.woff2`, `-SemiBold.woff2` (`font-display: swap`). **The `public/fonts` folder is currently empty** — the licensed files must be dropped in using exactly those names; until then the stack falls back to `system-ui, -apple-system, 'Segoe UI', sans-serif`.
* **Fraunces** (serif, Google Fonts) — *only* the login/brand headline (`.brand__title`), the tenant initial mark in the sidebar, and `StatCard` numerals on the sign-in brand panel.

### 22.5 Icon system

`src/config/icons.js`:

```js
export const ICON    = { size: 20, strokeWidth: 1.6, absoluteStrokeWidth: true };
export const ICON_SM = { size: 16, strokeWidth: 1.6, absoluteStrokeWidth: true };
```

Used for chrome icons (sidebar, top bar, drawers). `absoluteStrokeWidth` keeps stroke weight identical at every size. In-content icons use `size={14–18}` directly; tab icons are 15px with `strokeWidth 1.8`.

---

## 23. Things deliberately removed, known quirks & change log

### 23.1 Do not reintroduce
* A Static Data landing page (search + category rail + card grid) or any "back to landing" arrow. `/static-data` only redirects.
* Per-field helper/hint text under inputs (pages still pass `hint`, components ignore it). Administration's own short hints are the only exception.
* A live-preview column beside create/edit forms.
* Pastel-gradient banners, dotted textures (outside the sign-in panel), watermark icons, animated illustrations in banners/empty states.
* Borders/shadows on flat cards sitting on the canvas.
* A search-by-name vs search-by-value toggle in Domain Data.
* Predefined-attribute dropdown grids — only `KeyValueEditor`.
* A "Menu" label above the sidebar nav list; an inline accordion for sidebar groups.
* All/Active/Inactive status tab rows above tables (status is a dropdown filter).
* Standalone Account Type, Legal Entity Types, Broker, Business Unit, Chart of Accounts, Settlement, Admin (bank profile), Basis, Position, Position Account(+Balance) screens — all retired (Basis / Position / Position Account now live as structured domains in Domain Data).
* Persisting the sidebar collapsed state, sidebar theme or app version across reloads (the old `egora.appVersion` and `egora.sidebarTheme` keys are actively removed on load).
* The word "Delete" for removing a record — it is "Recycle" everywhere.
* Country ISO numeric code and default holiday calendar; currency holiday calendar; pair position reference / mirror / factors / rounding / override / risky currency; trading book progress counter and Clear button — all removed from the current screens.

### 23.2 Quirks worth knowing (don't "fix" while replicating unless asked)
* `Ticker`/`NetworkGraphic` are only on the sign-in panel. Several unused sub-table definitions sit in `legalEntitySections.jsx`. Dead CSS exists but isn't mounted: `.le-drawer`, `.static-data*` (also in `v11.css`: `.vtabs*`, `.feature-card--dense`), `.limit-bar`, `.snapshot`, `.reval-*`, `.pnl*`, `.pull-card`, `.pull-working*`, `.bool-tile`, `Sidebar.css`'s `.nav__sub*` / `.nav__flyout*` and `GroupSection.css`'s `.sub-tabs`.
* The Static Data nav item declares `to: '/static-data'`, but `navigationFor()` replaces it with the category group, so it still opens a sub-panel.
* `useVisibleNavigation` (authority-filtered sidebar) exists but is off and not called.
* `bankProfile.js`'s comment still mentions a retired edit screen; nothing in the UI edits it.
* `SearchField` accepts a `shortcut` (kbd hint) that no page passes.
* Pull Account / Pull Legal Entity have **no real core-banking connection**, and Pull Countries has no real ISO feed — they read the mock modules; the 1 s search delay and the pulling screens are timers.
* Pulled records skip maker-checker approval (they're treated as already live in the source); a repeat pull refreshes the existing record silently.
* A **recycle reason** is required on the Version 1 Account view but not stored anywhere (the account and its activity are removed); its toast uses the Account ID ("ACC… recycled") even though Version 1 shows account numbers. Deactivation reasons are stored on the activity entry.
* S/N columns show the row's position in the current sort, not a stored number.
* In Version 1 both the `/edit` form page and the inline edit on the view page exist for every master/detail module. The row-menu **Edit** opens the form page; the view page's **Edit** edits in place.
* `StatusPill`'s tone map has `Pending` twice (both amber).
* Notifications bell, "My profile", "Settings", "Manage widgets", "Page settings", "New deal" and the Home table row actions have no behaviour yet.
* Inline Contact / Additional Information entered while *creating* a legal entity are saved immediately (before the entity is approved).
* MERISTEM-WM's Effective To has passed but there is no auto-disable logic.
* Administration: blocking/dormancy/IP enforcement isn't wired to any screen; the signed-in user can't approve their own submissions (§19.16).
* Euclid Circular A font files are not in the repo (§22.4).
* Mock permissions are all `true` (Administration: four-eyes on, sidebar enforcement off).

### 23.3 Corrections to older copies of this document
Standard input height is **36px** (not 41px); sidebar nav item gap is **2px** (not 1px); form section title rail is **180px** (not 220px); the Holiday Calendar form has **no** jump bar (only the Legal Entity *create* page does); Legal Entity create supports **multiple** inline Additional Information and Contact records; Legal Entity Types and Account Types are Domain Data domains; plain `FactCards`, the form card and several tiles do carry a 1px border; the `RecordHero` tag chip is filled purple-50, not bordered; Static Data categories are named **Country** and **Trading Book** and the pairs table is **Currency Pairs**; the Version 1 master/detail view is no longer Account-only; the Legal Entity form **does** have a required Legal Entity Type field again (the earlier "don't reintroduce" rule is withdrawn).

### 23.4 What changed in this revision (2026-10-26)
* **Design guidelines** (§2) written out as a rulebook: principles, colour, type, spacing, shape, icons, component choice, states, content & voice, motion, accessibility, responsive, do/don't.
* **Administration** module (§19): Roles (with authority configuration), Users, Authorities, Policies, Audits, the two-step staging model, `AdminLayout`, `AdminStagedBar`, `AuditActivity`, `DateRangeFilter`.
* **Delete → Recycle** in every menu, dialog, toast and empty state; `ConfirmDialog` defaults to "Recycle".
* **Version 1 master/detail** (mini list, inline edit, "+" in the title, small Edit/Deactivate buttons, icon fact cards, recycle strip) now covers Account, Country, Currency, Currency Pair, Holiday Calendar, Legal Entity and Trading Book (§11.4).
* **Pull Countries** (§13.5) and **Pull Legal Entity** (§16.7); Pull Account Multiple now works on account numbers (§12A.3); the Version 1 Account "+" menu.
* **Country:** no ISO numeric or default calendar; 18 time zones; Pull button.
* **Currency:** ISO numeric code, Additional information, no holiday calendar. **Currency Pairs:** fully redesigned (spot days, point value, rate type, basis point, tolerances, effective date).
* **Holiday Calendar:** Country column/filter; Used by = legal entities and trading books; dates edited inline in Version 1.
* **Legal Entity:** redesigned list (S/N, Name, Type, Number, Country, Status), one Basic Info form section with ~20 core-banking fields and a required Legal Entity Type, rebuilt details, inline "Add New" forms in the AI/Contact panels, read-only Account sub-table.
* **Trading Book:** Code, Book Type, Accounting Book, Product & Portfolio, Effective Date; Excel export; rebuilt details.
* **Domain Data:** four structured domains (Basis, Position, Position Account, Portfolio Class); Recycle wording.
* `approvalStore` gained `audit` (approved changes go to the audit log) and `newId`; `ApprovalBanner`, `ActivityTimeline`, `Menu` (`muted`/`hint`/`divider`), `PageHeader` (`onBack`, title "+" combo), `TableToolbar` (`extra`), `FormLayout` (`wide`), `StatusPill` (new tones), `Flag` (KE, GH, EG, HK) and the lookups (`ledgerBook`, `systemRole`, `branch`) were extended.
* An in-app **Not found** page (§20.2). Deal Capture is no longer documented here.

---

## 24. Replication checklist

1. `npm create vite` (React) → add `react-router-dom`, `lucide-react`; keep Vite 8 / React 19.
2. Create `global.css` (tokens §4, zoom 1.05, hidden scrollbars, helpers) and import it in `main.jsx`; add the Euclid font files to `public/fonts` and Fraunces in `index.html`.
3. Build primitives first: `Button`, `IconButton`, `StatusPill`, `Tabs`, `Panel`, `PageHeader` (with `onBack` and the title "+" combo), `EmptyState`, `Callout`, `Modal`, `ConfirmDialog`, `Drawer`, `Menu`, `FilterSelect`, `SearchField`, `DateRangeFilter`, `TableToolbar`, `DataTable` + `Pagination` (with the rows-per-page dropdown), `Toast` (plain + rich), `SuccessDialog`, field components, `LookupField`, `KeyValueEditor`, `FormLayout`/`FormSection` (+ `useWideLayout`), details components (`RecordHero`, `RecordNav`, `RecordPicker`, `DetailSection`, `FactCards`, `ActivityTimeline`, `ApprovalBanner`, `UsedByList`, `LinkTile`, `SectionNav`).
4. Build the shell: `AppLayout` (state), `Sidebar` (+ `SubPanel`, theme switch, tenant card), `Topbar` (+ breadcrumbs hook, markets drawer, account menu with Versions), `appVersion` store, `v11.css`, `v2.css`.
5. Add `config/navigation.js` + `config/staticData.js`, then `approvalStore.js`, `auditTrail.js` and the mock data modules (§21), then pages in this order: auth → Home → the shared master/detail CSS (§11.4) → Account (Version 1 screens with `PullMenu`/`PullAccountModal`, and the Account Definition screens for 1.1/2) → Country (+ `PullCountriesModal`) → Holiday Calendar → Currency/Currency Pairs → Legal Entity (+ AI, Contact, `PullEntityModal`) → Trading Book → Domain Data → Administration (`AdminLayout`, `AdminStagedBar`, Roles, Users, Authorities, Policies, Audits) → placeholders and Not found.
6. Wire `useBreadcrumbs`, the `use<Module>Actions` hooks, `useUnsavedChanges`, quick-fill, CSV/Excel export, and the success/toast flows.
7. Walk through Version 1: pull accounts (individual and multiple), countries and a legal entity; open each module's details page, use the mini list, "+", Edit in place → Save (banner shows "Changes pending approval"), Deactivate, and find Recycle only at the bottom. In Administration: create a role, configure its authorities, add a user, change a policy, then **Save all for approval** and check the staged bar, banners and Audits.
8. Verify against §2 (guidelines), §11 (page anatomy), §4.4 (shape rules) and §23.1 (removed items). Check at 1440px that no `.table-wrap` scrolls horizontally on the standard list pages and that no stray scrollbar is visible anywhere.
