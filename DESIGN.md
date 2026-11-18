# Egora — Complete Design & Functional Specification

> **What this document is.** A complete handover of the Egora front-end as it is built today. It covers the design guidelines (the rules behind every visual decision), the layout and structure of every page type, every shared component, every screen with its fields, buttons, messages and rules, and the mock data behind it. Someone who has never seen the app should be able to bring their own work in line with it, or rebuild a visually and functionally identical copy, from this file alone.
>
> **How to use it.** Read §2 (Design guidelines) first: it explains *why* things look and behave the way they do. §3–§11 describe the system (themes, tokens, shell, components, behaviours, routes, page patterns). §12–§20 describe each screen, including Configuration (Accounting, Processing Cycle Setup) and Operation (All Deals, Batch Deals, Processing Cycle) in §18A–§18E. §21–§24 cover data, code conventions, things that were deliberately removed and a checklist. Wherever this document gives a pixel value, colour, label, route or message, it is copied from the working code — match it exactly rather than "improving" it.
>
> **One design.** The app has a single layout and there is **no version switch** anywhere (the old avatar-menu "Versions" entry has been removed). Everything below describes that one design. The only appearance choice a user has is **light or dark theme** (§3).
>
> **Scope.** Everything in the app is covered. Deal Capture no longer exists — new deals are captured from **Operation › All Deals** (§18C).
>
> **Last verified against the source on 2026-11-03.** What changed since the previous revision is listed in §0 and §23.4.

---

## Table of contents

0. [Recent updates](#0-recent-updates-2026-11-05)

**Part A — Design**
1. [Product overview](#1-product-overview)
2. [Design guidelines](#2-design-guidelines)
3. [Light & dark theme](#3-light--dark-theme)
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
18R. [Configuration → Business Rules](#18r-configuration--business-rules)
18A. [Configuration → Accounting](#18a-configuration--accounting)
18A2. [Configuration → Settlement](#18a2-configuration--settlement)
18B. [Configuration → Processing Cycle Setup](#18b-configuration--processing-cycle-setup)
18F. [Configuration → Dashboards (and Home › Dashboard)](#18f-configuration--dashboards)
18C. [Operation → Deals (single deals and batch deals)](#18c-operation--deals)
18E. [Operation → Processing Cycle](#18e-operation--processing-cycle)
18G. [Business Process](#18g-business-process)
18H. [Market Risk](#18h-market-risk)
19. [Administration (Authority, Roles, Users, Security Policy, Audits)](#19-administration)
20. [Placeholder & Not found pages](#20-placeholder--not-found-pages)

**Part D — Data, code & reference**
21. [Mock data layer & seed data](#21-mock-data-layer--seed-data)
22. [Tech stack, project layout, conventions](#22-tech-stack-project-layout-conventions)
23. [Things deliberately removed, known quirks & change log](#23-things-deliberately-removed-known-quirks--change-log)
24. [Replication checklist](#24-replication-checklist)

---

## 0. Recent updates (2026-11-05)

Everything below is described in full in the section given in brackets.

**18 Nov 2026 — Person profile, user pictures.** `PersonLink` (a span with role=button, so it can sit inside rows and buttons) opens `PersonPanel` (mounted once in AppLayout, state in `data/people.js`): a 400 px panel from the right that pushes `.app__main` like the Activity panel (opening one closes the other; Esc closes). Head: 52 px picture or initials, name, roles, email, team alias chips (open the team), *Open user record*. Tabs **Activity** (180 sample actions per person, newest first, 50 then *Load 50 more*; each opens its record) · **Tasks** (count of open ones; a **Next up** card, then rows with Overdue red / Due today amber / Due in N days / Done struck through) · **Comments** (bubbles with the record they are on) · **Calendar** (Connect Google Calendar / Microsoft Outlook; once connected, the next working days' meetings with time, title and place; Disconnect). Names are links in: Users list Full Name, the user view hero, team member names and Created By, Activity panel authors, Inbox senders. The user view's Activity is what the person did (their record's own history plus their actions), `RecordActivity step={50}` with *Load 50 more*. **Picture** on New / Edit user (`PhotoField` at the top of Personal Info: upload PNG/JPG/WebP up to 2 MB as a data URL, change, remove; staged with the other changes; field `photo`, shown as "New picture" in change lists). The team view's Overview became a compact strip (Alias, Members, Created, Created By); Edit still swaps in the Overview form.

**18 Nov 2026 — Administration › Teams.** A new Administration entry **Teams** (`UsersRound`, `/administration/teams`, `TeamsPage`, store `data/teams.js`, members are system users). Table: S/N · **Team** (name, description in grey) · **Members** (`TeamMembers`: three 26 px initials circles overlapping slightly, a grey **+N** with the rest in its tooltip, then a dashed **user-plus** button; it drops a searchable list of active users not on the team, and clicking one adds them at once with a toast; hovering a circle shows a red × that removes that person) · **Alias** (`@` + the name in lower case with hyphens, mono, purple; follows the name) · **Created** · row menu View, Edit, Recycle. **New Team** (md pop-up, filled in): Team Name (required, unique, 60), the alias it will get, Description (200), Members (multi-select with search). Clicking a row opens the team's **view page** `/administration/teams/:id` (`TeamViewPage`; was a pop-up until later on 18 Nov): the teams on the left (name, alias · N members, search), the team on the right: hero (alias tag, name, description), **Overview** (Alias, Members, Created, Created By, Description; header **Edit** swaps it for the form in place, `?edit=1` from the row menu), **Members (N)** table (Name with initials, Email Address, Role, × to remove; *Add member* with the user-plus picker in the section head), Activity (created, edited with the changes, members added and removed) and **Recycle** at the bottom. The **+** beside the page title opens New Team (`/administration/teams?new=1`). Teams are kept for the page load only.

**18 Nov 2026 — Inbox and compact breadcrumbs.** The top bar has an **Inbox** icon (`Mail`, an envelope) between Markets and Notifications, with a purple unread count; it opens `/inbox` (`InboxPage`, store `state/inbox.js`). The page (made more compact the same day: 100 sample items, 25 a page with the standard pager, 25 / 50 / 100; rows 32 px at 12 px with a 20 px avatar and no kind badge; module and time as plain grey text; day labels without a band; the row tools show on hover over the time): header actions Mark all read · Clear page; tabs **Primary** (not cleared) · **Unread** · **Cleared**; one compact row per item (about 42 px): unread dot, avatar with a small kind badge (mention @, assigned, approved ✓, sent back ✕, message), "<b>Who</b> mentioned you in <b>Record</b>" then the message in grey on the same line, a module tag, the date and time; hover tools Mark read/unread and Clear (Cleared: Move back). Rows are grouped Today · Yesterday · weekday date. Clicking marks it read and opens the record; a mention also sits in that record's Activity (the panel opens with it). A comment that @mentions the signed-in user adds an Inbox item. Breadcrumbs: 12.5 px, 3 px gaps, 12 px chevrons.

**13 Nov 2026 — Business Rules.** Configuration › Rules Engine is rebuilt as **Business Rules** from its own spec: a fold-out with Rules catalog, Use cases, Approvals, Explain a result, Vocabulary and AI governance; rules hold decisions written on a grey When / If / Then configuration canvas, versioned and approved maker–checker (§18R).

**12 Nov 2026 — four module specs merged in.** The colleague's Administration, Business Process, Market Risk and Operation (Deals) specs are now built into this project and documented here: **Business Process** is a new sidebar module between Configuration and Operation (§18G); **Market Risk** is a new sidebar module after Operation (placeholders), and its Limit module now lives in **Configuration › Limits** (§18H); **Operation** holds **Deals** and **Processing Cycle** only (§18C); **Administration** runs Authority · Roles · Users · Security Policy · Audits (§19). The specs' **Manual Entry | Prefilled Fields** tab on create pages was removed on request (12 Nov 2026). Instead **every create page opens already filled** with sample values (FormLayout runs the quick fill once the page opens, empty fields only), so it can be reviewed and submitted straight away; pages whose editors or off-screen areas the fill can't reach complete themselves on the `egora:quickfill` event (the deal form's other areas, the Business Process decision table, mappings and template steps). Dashboards gained *Market Risk Limits by Status* and *Workflow Runs by Status*.

**App-wide**
* **Configuration › Rules Engine** (2026-11-09) — first entry under Configuration: reusable business rules (conditions joined by IF / AND / OR) with versions and maker-checker, created with a form (**Basic**) or by chatting with the rule assistant (**Advanced**, with skills). Accounting Books attach Account Rules, also from the New book page, which can now link trading books too. "GAAP" on Accounting Books is now **Financial Standard** (§18R, §18A.1).
* **Configuration › Settlement** — a new fold-out under Accounting with seven sections: **SSI**, **Agents**, **Settlement Methods**, **Transfer Workbench**, **Message Config**, **Netting Rules**, **Settlement Controls** (tabs Cut-off Times | Limits | Four-Eye Thresholds). Each has its table, a New page and a view with in-place Edit; every create screen ends with **Additional information** (attribute / value rows). Two new dashboard cards: **Settlement Exceptions** and **Transfers by State** (§18A2, §18F).
* **Management Overview template removed** from New Dashboard › Choose a dashboard template; dashboards already built from it are unchanged (§18F).
* **Operation › My Deals is now "All Deals"** — the sidebar item, page title, breadcrumb, authority label and CSV name (`all-deals.csv`); the address stays `/operation/my-deals` (§18C).
* **No version selection.** The avatar menu's version entry is gone; the app is one design (§3, §5.5), and every rule in this document simply applies.
* **Dark theme** — a navy/slate palette with a bright-lavender primary, switched with a single click in the avatar menu (**Dark theme** / **Light theme**) and remembered on the browser (§3).
* **Activity side panel** on every view page: an icon in the page header after the action buttons opens a grey panel that slides in from the right and pushes the page over, folding the sidebar (or sub-menu) while it's open. It has search, a bell with a follower count, the feed, and **Comment** (with @mentions) / **Email** tabs (From, To chips, Subject, body; "Sending email…" then "Email sent") (§6.7A).
* **Success pop-up** — one roomier card for every screen: the primary action full width on top, the other buttons side by side underneath (§6.6).
* **Roles** in the avatar menu — a sub-menu of every role from Administration › Roles, **opened by clicking** (not hover); the active one is ticked and shown under the user's name. Home › Dashboard follows it: **acting as a role shows only that role's dashboards; Admin sees every dashboard** (§5.5, §18F).
* **Home › My Work, minimal** — **What’s coming up** first (one compact counts tile — Waiting for approval, SLA at risk, Due today — that filters the list, an "EOD in N hours" countdown, the cut-off with a soft red Critical wash and beeping dot, maturities); then **Pick up where you left off**, **Needs your attention** (first 6, View all) and **How the business is doing** (Today / This week / This month). No notifications bell on the page — **new activity shows as a small red count on the Activity icon**, and those entries are highlighted the first time the panel is opened (§10, §6.7A).
* **Home has two tabs: My Work | Dashboard.** My Work is the old Home; Dashboard shows the dashboards assigned to the active role, read-only (they are edited only in Configuration › Dashboards). The sidebar's separate **Dashboard** item is gone (§10, §18F).
* **Additional information** on every view page is shown as **boxes, four per row** — the name on top, the value underneath (`AttributeGrid`, §6.7).

**Sign-in**
* Step 1 is **Username** (placeholder "Enter your username or email") + **Password**, checked against the bank's directory (AD/SSO underneath — there's no separate SSO button).
* Step 2 is two-factor: **OTP** (a 6-digit code sent to email) or **Authenticator** (number matching), switched with an **OTP | Authenticator** control at the top right. A text-only countdown (30 s by default); on expiry the user signs in again. Method and validity are policy settings (§9, §19.13).

**Static Data**
* **Legal Entity** — **Unique ID** (numbers only, e.g. `100001`) comes before Name; Additional information is plain attribute/value pairs edited through **Edit**; Contacts lose Role, Processing Organization, Fax, Telex and Swift; a read-only **Account** section lists the entity's accounts from the Account module (Account Number, Account Name, Currency, Type, Status) (§16).
* **Country** — no "Used by". **Currency** — no "Used by" and no "Currency pairs for X" table (§13, §14).
* **Account** — no Processing Organization anywhere (table, view, forms, search, export) (§12).
* **Holiday Calendar** — the list has no Non-Business Days column (and the CSV has none) (§15).

**Configuration**
* **Accounting** menu: General Business Rule, Posting Journal, Period Control and GL Export are removed. It has Accounting Books, Accounting Events, Accounting Rules and Audit Trail. Books and events show **one status** (§18A).
* **Processing Cycle Setup** (§18B).
* **Only Admin creates and edits dashboards.** Each team (role) has **one** dashboard — Assign greys out teams that already have one. On Home, a team sees its one dashboard; Admin picks any dashboard from a **searchable dropdown** (§18F).
* **Expanded card view** redesigned: a pastel header band, the chart beside its headline-figure tiles, and a searchable, exportable breakdown with inline percentage bars (§18F.6). **Daily P&L** redrawn simply: the 14-day total, one smooth area of how it built up, and Today / Best / Worst underneath (§18F.4). Admin's Home dashboard picker is a compact title with a chevron.
* **Dashboards: 32 cards** (was 15) in four categories, each with a small **expand** button that opens the card large with its full details; a card already on a dashboard can’t be added again ("Added"); removing a card asks "Remove card?" first (§18F).
* **Dashboards** (new) — a list of dashboards (Name, Assigned Teams, Assigned Users, Owner, Date Created, Last Viewed); **New Dashboard** is a page of six treasury templates plus **Start from scratch**; the builder adds cards from an **Add Card** dialog, drags them into order, **Assign**s the dashboard to teams and/or users, then **Create**s it. A dashboard's page previews it; **Edit** turns the same page into the builder (§18F).

**Operation**
* **Deal Capture is removed.**
* **All Deals** — list, a minimal **New Deal** product picker (Category › Product › Sub-product, no coloured icons), the deal form, a **Review before you submit** page (not a pop-up) with a sticky **Back to editing / Submit** footer, the deal view, Amend, and the approver's review (§18C).
* **Batch Deals** — list, **Upload** page, view, approval queues and the approver's review. **New:** after a file is uploaded, its deals appear in a full-width, inline-editable table under the upload; rows can be added, edited, removed, or the whole file cleared and re-uploaded before Submit (§18D).
* **Home › Workflow** — the Deal tab reads the live stores (single deals and uploaded batches, told apart by the **Mode** filter); clicking a row opens the approver's review (§10).
* **Processing Cycle** — unchanged (§18E).

**Administration**
* **Book Authority** and **Workflow Authority** (§19.17, §19.18); **Policies** gained **Two-Factor Method** and **OTP Validity (Seconds)** (§19.13).

---

## 1. Product overview

Egora is a **Treasury Management System** for banks and financial institutions. Staff record deals done externally (CBN, counterparty banks) — T-bills, bonds, commercial paper, FX, fixed deposits / SDF, collateral — and the system tracks lifecycle, interest, day-count and maturities. The tenant shown in the UI is **Meristem** (type "Securities"). The signed-in user is **Pamela Ogochukwu**, role **Administrator**.

What exists today:

* A **sign-in flow**: username (or email) + password, then two-factor verification by emailed OTP or authenticator number matching.
* A **Home** dashboard (KPI cards, "All Deals" table, "Workflow" queue tabs fed by the live deal and batch stores, two empty-state panels).
* **Operation › All Deals** (capture, review, view, amend and approve deals across 16 products) and **Operation › Batch Deals** (upload a file of deals, check and edit them inline, submit the batch for approval), both approved through queues from **Home › Workflow**. **Operation › Processing Cycle** is the control room for the night run.
* **Configuration › Accounting** (Accounting Books, Events, Rules, Audit Trail) and **Configuration › Processing Cycle Setup** (Pipeline, Processors, Schedules, Pre-run checks, Configuration history).
* A fully built **Static Data** area (reference data) with seven categories: **Account, Country, Currency, Domain Data, Holiday Calendar, Legal Entity, Trading Book**. Each follows a *List → Form → Details* pattern; most use **maker-checker approval** (a second user must approve creates, edits and deactivations). Account, Country and Legal Entity can also **pull** records from an external source (core banking / the ISO 3166 reference).
* A fully built **Administration** area: **Roles** (with authority configuration), **Users**, **Authorities**, **Book Authority**, **Workflow Authority**, **Policies** and **Audits**. Every administration change is *staged* first and then submitted for approval in one batch.
* Every view page has the **Activity side panel** (history, comments, emails), and the whole app has a **light and a dark theme**.
* Placeholder screens for every other sidebar item (Dashboard, Configuration › Products / Processes / Limits, Operation › Market Risks / Auxiliary Services / Utilities, Insights, Administration › Applications) and an in-app **Not found** page.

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
9. **One design, two themes.** There is a single layout — no alternative versions and no switch between them. Every screen must work in both the light and the dark theme, so new CSS uses colour tokens (with the light value as fallback, §3).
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
| Page title | **21px / 700**, letter-spacing −0.01em |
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

* Spacing steps used throughout: **2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28, 40** px. Gaps between page blocks are **14px** on module pages (24px on Home and placeholders); gaps inside details pages are **20px** (14px in the master/detail right column).
* Page content is centred with a **max width of 1800px**; content padding `24px 24px 48px` (16px gutters under 900px).
* Control heights: **36px** text inputs, **38px** inline buttons / icon buttons / search / filter chips, **32px** small buttons (`.btn--sm`), **48px** full-width (block) buttons on sign-in, **48px** table rows.
* Shell sizes: sidebar **224px** (76px collapsed rail), sub-panel **200px** (44px folded), top bar **64px**, Activity panel **360px** (right).
* Forms: centred card max **920px** (full width in the balanced layout). Details pages: **280px** mini list + main column (master/detail, §11.4).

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
| Feedback after creating a record | `SuccessDialog` (animated check, "View record →" full width, other buttons below) | A toast alone |
| To check a record before it's submitted | A **review page** (e.g. `DealReview`: read-only cards + sticky "Back to editing / Submit" footer) | A review pop-up |
| An approver's decision on a workflow item | `WorkflowDecision` bar (Cancel · Pend | Reject · Approve) | Ad-hoc buttons |
| Arbitrary facts on a view page | `AttributeGrid` (boxes, four per row) | A two-column table |
| A warning, info note or error block | `Callout` (info / warning / success / danger) | Custom coloured boxes |
| An empty table or page | `EmptyState` (icon tile + title + one sentence + optional button) | Illustrations |
| A pending approval | `ApprovalBanner` | — |
| A record's history on a view page | The **Activity side panel** (`RecordActivity`, opened from the header icon; §6.7A) | An Activity card in the page body |
| A history list inside a page (e.g. audit) | `ActivityTimeline` (or `AuditActivity` for audit rows) | — |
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

**Do:** reuse shared components · keep cards flat on the canvas · put status in a `StatusPill` · filter with dropdown chips · use `LookupField` for references · explain every disabled control · say "Recycle" · show errors after touch · design both empty states · respect reduced motion · use colour tokens so both themes work · edit a record in place on its view page · show one status per record.

**Don't:** create per-screen variants or alternative layouts · add borders/shadows to flat cards · use gradients, watermarks or illustrations · add All/Active/Inactive tabs · add helper text under fields or panels · use Fraunces in the app · show a visible scrollbar · use a slide-out drawer to view a record (always a normal page) · put a record's Activity in the page body (it lives in the side panel) · review a submission in a pop-up (use a page) · persist sidebar collapse or sidebar look across reloads.

---

## 3. Light & dark theme

The app has **one design** and two themes. **Light** is the default; **dark** is a deep navy/slate look (not black) where the purple accent becomes a bright lavender with dark text, so primary actions still stand out.

**Switching.** The avatar menu in the top bar (§5.5) has a single item that flips the theme in one click — **Dark theme** (`Moon` icon) while light is on, **Light theme** (`Sun`) while dark is on. There is no flyout or second menu.

**State** (`src/state/theme.js`): `useTheme()` / `setTheme(id)`. The choice is written to `<html data-theme="light|dark">` and remembered on the browser in `localStorage` key **`egora.theme`**, so a reload opens in the same theme (storage errors are ignored — the theme then lasts for the page load). The theme applies to the sign-in screens as well as the app.

**Dark palette** (`src/styles/dark.css`, `:root[data-theme='dark']`, `color-scheme: dark`):

```css
--purple-900: #1c1b42;  --purple-700: #c3b1f7;  --purple-600: #a689ee;  --purple-500: #a689ee;
--purple-200: #3d4378;  --purple-100: #262c54;  --purple-50:  #1d2443;
--on-accent:  #161033;  /* text on purple fills (primary buttons, active page, chips) */

--ink: #e8ecf3;  --ink-2: #bcc5d4;  --ink-3: #8794aa;  --line: #27344b;  --green: #34c77b;

--bg-canvas: #0d1526;   /* darkest: the canvas */
--surface:   #131d30;   /* cards, sidebar, inputs — one step up */
--surface-2: #172337;   --surface-3: #1c2a40;   --line-soft: #1f2b40;   --line-2: #2c3a53;

--green-bg: #123a29; --green-ink: #4ade80;   --blue-bg: #14284a; --blue-ink: #7fb2ff;
--amber-bg: #3d2b0e; --amber-ink: #fbbf24;   --red-bg:  #3b1722; --red-ink:  #f87171;   --slate-bg: #1f2b3f;

--purple-soft: #171e38; --purple-line: #353c6c;   --amber-soft: #231c10; --amber-line: #4d3a17;
--red-soft:    #23141f; --red-line:    #55232f;   --green-soft: #0f2320; --green-line: #1d4a3a;
--blue-soft:   #0f1c33; --blue-line:   #24406f;

--tenant-ink: #6fcf97;  /* tenant name in the sidebar */
--act-bg:     #0f182a;  /* the Activity side panel */
```

**Token rules (follow them in every new CSS rule)**
1. Use tokens, never hard-coded colours, for anything that should change with the theme.
2. The **generic tokens** — `--surface`, `--surface-2`, `--surface-3`, `--line-soft`, `--line-2`, `--<hue>-soft`, `--<hue>-line`, `--on-accent`, `--act-bg`, `--tenant-ink` — are **defined only in the dark theme**. In light-theme CSS each use carries the exact light colour as its fallback, e.g. `background: var(--surface-2, #faf8fd)`, `border: 1px solid var(--line-2, #e9e7ee)`, `color: var(--on-accent, #fff)`. The light theme therefore looks exactly as before.
3. Text on a purple fill uses `--on-accent` (dark text in dark mode).

**Component touches** that a token alone can't carry (all in `dark.css`):
* Top bar: frosted canvas colour `rgba(13,21,38,.82)` with `backdrop-filter: saturate(140%) blur(14px)`.
* Primary button: lavender with dark text; hover `#b7a0f3`; disabled text `rgba(255,255,255,.45)`.
* Outline button text uses `--ink` (a lavender ring with light text). Danger button `#e05252` (hover `#e86464`).
* Text selection `rgba(166,137,238,.35)`.

---

## 4. Design tokens & global styling

All light-theme tokens are CSS custom properties on `:root` in `src/styles/global.css`; the dark theme redefines them (and adds the generic tokens) in `src/styles/dark.css` (§3).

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

Other recurring literals: placeholder text `#7b7b87`; read-only/disabled field background `#f8f8fa`; table header background `#f3f2f6`; table row hover `#faf8fd`; row divider `#e9e7ee` (table) / `#f2f1f5` (lists, detail fields); red dot `#e5484d`; error border `#f0b4b4`; hover border `#d4d2dc`; tint panel `#fcfbfe`; soft purple wash `#f7f3fd` (sub-panel); checklist header `#f6f4fb`; tenant green `#1f5c3a`; Activity panel `#f6f6f8`. In new CSS these literals are written as token fallbacks (§3).

### 4.2 Typography

```css
--font-body:    'Euclid Circular A', system-ui, -apple-system, 'Segoe UI', sans-serif;
--font-display: 'Fraunces', Georgia, serif;
```

* Scale: see §2.3.
* `html`/`body`/`#root` height 100%, margin 0. `-webkit-font-smoothing: antialiased`, `text-rendering: optimizeLegibility`. `button, input, select, textarea { font: inherit; color: inherit }`.
* Helper classes: `.num` (tabular numerals), `.muted` (`--ink-3`), `.sr-only`, `.cell-link` (500, ink, underline-on-hover purple), `.code-link` (small bordered purple code chip: 12.5px/600, `padding 2px 7px`, border `#e6e1ef`, radius 6, white bg, purple-700 text; hover purple-200 border, purple-50 bg), `.attr-table` (simple two-column key/value table, 13.5px, row dividers `#f2f1f5`, uppercase 11px header).

### 4.3 Global behaviours

* **`html { zoom: 1.05 }`** — the whole UI renders 5% larger.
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
│ 224 / 76px │ Page content on the grey canvas (max 1800px)         │
│  fixed     │                              (Activity panel 360px →)│
└────────────┴──────────────────────────────────────────────────────┘
```

`AppLayout` holds all shell state and passes it down: `collapsed` (manual toggle, **session-only, always starts expanded**), `mobileOpen`, `panelId` (which sidebar group is open as a sub-panel), `panelMin` (sub-panel folded to a strip). Root class list: `app [app--collapsed] [app--mobile-open] [app--panel] [app--panel-min]`. CSS variables on `.app`: `--sidebar-w: 224px` (76px when collapsed), `--panel-w: 200px` (when `app--panel`) / `44px` (`app--panel-min`). `.app__main { margin-left: calc(var(--sidebar-w) + var(--panel-w, 0px)); transition: margin-left .22s ease }`.

Effective collapsed state passed to the Sidebar: `(collapsed || Boolean(panelId)) && !mobileOpen`. The brand-row toggle: on mobile toggles the drawer; if a panel is open it **closes the panel** (and un-collapses); otherwise toggles collapse. Route changes close the mobile drawer; navigating to a page outside the open group (Home, Dashboard…) closes the panel.

**Activity panel and the shell.** When the Activity side panel (§6.7A) opens, `AppLayout` remembers the sidebar state, then folds the open sub-panel to its slim strip — or, with no sub-panel open, collapses the main sidebar to the icon rail. Closing the panel restores exactly what was there before. The page is pushed, not covered: `body:has(.act-panel) .app__main { margin-right: 360px }` with `transition: margin-right .26s cubic-bezier(.32,.72,0,1)`, so nothing is hidden behind the panel and there's no empty strip on the right while it's closed. Navigating to a page with no activity (a list or a form) closes the panel.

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
  * Row 1: the **Sign out** nav link (`LogOut`; red text/bg `#fdecec`/`#c62828` on hover; navigates to `/login`), plus the **sidebar look switch** (palette icon, 38px, radius 8, `--ink-3`; hidden when collapsed).
  * Row 2: the **tenant card**, a bordered box (1px, radius 10, padding 10, `margin-top 12`). It holds a 32px green (`#1f5c3a`) mark with radius 8, showing the tenant's initial in Fraunces 16px/600 (or an uploaded logo `img`, `object-fit: contain` on white). Beside it: name (13px/600, uppercase, letter-spacing .06em, `#1f5c3a`) over type (11.5px muted). Its `title` is "<name> <type>".
  * Collapsed: only the mark (card padding `8px 0`). Data comes from `useBankProfile()` (name "Meristem", type "Securities").
* **Sidebar look switch** — three cosmetic colourings of the sidebar only (separate from the app's light/dark theme, §3), **not persisted** (always White on load; the old `egora.sidebarTheme` key is removed on load).
  * Hovering or focusing the palette icon (tooltip: "Switch sidebar colour") opens a small menu above it (heading: "Sidebar colour"): 188px wide, white, 1px line border, radius 12, padding 8, shadow `0 12px 32px rgba(27,27,31,.16)`.
  * Options: **White** (`#ffffff`), **Dark purple** (`#3d2260`), **Grey** (`#e9e8ee`). Each has an 18px swatch circle, and the current one shows a ✓ in purple-700/600. Clicking the icon itself steps to the next theme.
  * *Dark purple:* sidebar bg `--purple-900`; nav text `rgba(255,255,255,.78)`; hover `rgba(255,255,255,.08)`; active bg `.15` white; Sign out hover `rgba(255,120,120,.16)` / `#ffc2c2`; logo drawn white; tenant card translucent (`rgba(255,255,255,.06)` bg, `.14` border).
  * *Grey:* bg `#eeedf1`, border `#e0dee6`; hover `rgba(27,27,31,.06)`; active item white with a hairline shadow `0 1px 2px rgba(16,24,40,.08)`.

### 5.2 Nav data (`config/navigation.js`)

`NAVIGATION` is a flat list. Each item is either a direct link `{id,label,icon,to}` or a group `{id,label,icon,children:[{label,to,icon}]}`. Child icons are *not* shown in the sub-panel (labels only); they're used for placeholder empty states.

| Item | Icon (lucide) | Target |
|---|---|---|
| Home | `Home` | `/home` |
| **Administration** | `UserCog` | group: **Roles** (`ShieldCheck`) → `/administration/system-roles`; **Users** (`Users`) → `/administration/users`; **Applications** (`AppWindow`) → `/administration/applications` (placeholder); **Authorities** (`KeyRound`) → `/administration/authorities`; **Book Authority** (`BookLock`) → `/administration/book-authority`; **Workflow Authority** (`GitPullRequestArrow`) → `/administration/workflow-authority`; **Policies** (`ScrollText`) → `/administration/policies`; **Audits** (`History`) → `/administration/manage-audit-trail` |
| **Static Data** | `Database` | declared as a link `to: '/static-data'`, but `navigationFor()` turns it into a group whose children are the seven categories (below) |
| **Configuration** | `Settings` | group: **Business Rules** (`ListChecks`) — a fold-out with six pages under `/configuration/business-rules` (first, §18R); Products (`Package`) → `/configuration/products` (placeholder); Processes is off the menu since 18 Nov 2026 (its placeholder page still opens at `/configuration/processes`); **Limits** (`Gauge`) — a fold-out with five pages under `/configuration/limits`, Approval Queue with a waiting count (§18H); **Accounting** (`BookOpen`) — a fold-out entry in the sub-panel with its own four pages (below); **Settlement** (`ArrowLeftRight`) — a second fold-out with seven pages (§18A2); **Processing Cycle Setup** (`CalendarClock`) → `/configuration/eod-setup`; **Dashboards** (`LayoutDashboard`) → `/configuration/dashboards` |
| **Operation** | `Briefcase` | group: **All Deals** (`Briefcase`) → `/operation/my-deals`; **Batch Deals** (`Layers`) → `/operation/batch-deals`; Market Risks (`ShieldAlert`), Auxiliary Services (`LifeBuoy`), Utilities (`Calculator`) → `/operation/<slug>` (placeholders); **Processing Cycle** (`Activity`) → `/operation/eod-operations`. There is no Deal Capture entry. |
| Insights | `ChartPie` | group: Reports (`FileText`), Analysis (`ChartLine`) → `/insights/reports\|analysis` (placeholders) |

`navigationFor()` replaces Static Data with a group of the seven categories, **alphabetically**: **Account, Country, Currency, Domain Data, Holiday Calendar, Legal Entity, Trading Book**. Each child's `to` is the category's first table route, and its `match` prefix is `/static-data/<group-slug>/`, so the child stays highlighted anywhere inside that category.

**Accounting fold-out** (`SubGroup` in `Sidebar.jsx`). In the Configuration sub-panel, **Accounting** is a button with a `ChevronDown` (14px) that folds out an indented sub-list (`.subpanel__sublist`, links `.subpanel__link--sub`): **Accounting Books**, **Accounting Events**, **Accounting Rules**, **Audit Trail** — each `/configuration/accounting?tab=books|events|rules|audit` (`ACCOUNTING_SECTIONS` in `config/navigation.js`). **Settlement** folds out the same way (`SETTLEMENT_SECTIONS`, `settlementSectionAt`): SSI, Transfer Workbench, Netting Rules, Settlement Controls → `/configuration/settlement?tab=ssi|transfers|netting|controls` (Agents, Settlement Methods and Message Config were taken off on 16 Nov 2026, see §18A2). Each fold-out names its own `sectionAt`. It starts open whenever an Accounting page is showing; the current section is highlighted, including on a record's page (`/configuration/accounting/<books|events|rules>/…`, matched by `accountingSectionAt`). Folded while an Accounting page is showing, the Accounting button itself reads as active. **Only one fold-out is open at a time** (17 Nov 2026): `SubPanel` keeps which one (`openTo`); opening another closes it, clicking the open one closes it, and moving to a page of another fold-out opens that one.

`NAV_ROUTES` is the flat list of routable links used by placeholders and breadcrumbs: every group child (tagged with its group label), "Static Data" → `/static-data`, and every Static Data table (tagged `Static Data · <category>`). Any nav route without a real page renders `PlaceholderPage` (§20), not a 404. "Built" means `/home`, `/static-data`, anything under `/administration/` or under the seven Static Data category prefixes, Configuration › Accounting, Processing Cycle Setup and Dashboards, and Operation › All Deals, Batch Deals and Processing Cycle.

### 5.3 Group click → second sliding panel (not an accordion)

Clicking a parent item **never expands inline**. Instead:

1. The main sidebar folds to the 76px icon rail.
2. A **sub-panel** (`SubPanel`, `<aside class="subpanel">`, aria-label "<group> menu") slides in to its right: `left: var(--sidebar-w)`, 200px wide, `z-index 39`, bg `#f7f3fd`, right border `#e9e1f6`, animation `subpanel-in .22s` (fade + translateX(−10px)), width transition `.2s`. Header: 64px, padding `0 10px 0 18px`. It holds the group name (11.5px / 600 / uppercase / letter-spacing .09em / purple-700, ellipsised) and a collapse icon button (`PanelLeftClose`, "Collapse menu").
3. Links: padding `6px 12px`, radius 8, 13px/500, gap 2px, list padding `4px 10px 16px`. Hover bg `rgba(117,71,173,.08)`. **Active child:** white pill with `0 1px 3px rgba(80,40,130,.12)` shadow, text purple-700 / 600, plus a **3px purple-600 left tab** (`::before`, top/bottom 8px, radius `0 3px 3px 0`). Active links get `aria-current="page"`; focus-visible ring `0 0 0 3px --purple-100`. **Where you are** (17 Nov 2026): each entry (`li.subpanel__item`) has a faint 1px line under it (`rgba(117,71,173,.09)`; none under the last, nor right above the current one). The entry holding the page on screen (`.is-current`: a plain link, or a fold-out such as Limits with its pages) is tinted lilac as one block (`rgba(117,71,173,.09)`, radius 10, padding 4); a fold-out's name turns purple-700 / 600. The current page keeps its white pill inside the tint. Purple and gray looks have their own line and tint.
4. Collapsing the panel (its own button, or clicking the already-open group's rail icon again) **folds it to a 44px slim strip** that stays on screen. The header becomes a column (padding `18px 0`, gap 14) with a `PanelLeftOpen` icon button ("Open <group> menu") above a vertical (`writing-mode: vertical-rl`) uppercase 11.5px/600 label. Click either to unfold; the label underlines on hover.
5. Clicking a *different* group swaps the panel's contents.
6. The panel follows the chosen sidebar look (`subpanel--purple`: bg `#2f1a4a`, white-ish text, active `rgba(255,255,255,.14)` with purple-200 tab; `subpanel--gray`: bg `#f6f5f8`).

### 5.4 Mobile (≤ 900px)

The sidebar becomes an off-canvas drawer (`translateX(-100%)`; open state `none` with a soft shadow), always at the full 224px width, opened by the top-bar hamburger, with a dark scrim (`rgba(27,27,31,.35)`, z-index 35) that closes it. `.app__main` margin-left 0. The sub-panel is hidden unless the mobile drawer is open (then it gets the same shadow). Content padding becomes `20px 16px 40px` (`--content-pad: 16px`).

### 5.5 Top bar (`Topbar.jsx`)

64px, sticky `top: 0`, `z-index: 30`, white, 1px bottom border, padding `0 24px` (12px under 640px), gap 16px. Layout: `[hamburger (≤900px only)] [Breadcrumbs (flex 1)] [right cluster]`.

Right cluster (gap 6px, `margin-left: auto`), left → right:

1. **Business-date chip** — a pill (`--purple-50` bg, 32px high, padding `0 12px`, radius 999, 12.5px `--ink-2`, `margin-right: 8px`, `title="Business date"`). It holds a `CalendarDays` (`ICON_SM`) icon, the word "Business date" (hidden ≤1500px), and the **bold purple date** (600, purple-700) in `en-GB` `dd Mon yyyy` (e.g. "26 Oct 2026", today's date). The whole chip is hidden ≤1100px.
2. **Markets & rates** icon button (`ChartCandlestick`) → opens `MarketsDrawer` (right slide-over). While open it has an active style (purple-100 bg, purple-700 icon).
3. **Notifications** icon button (`Bell`) with a small red dot — visual only, no panel.
4. 1px × 28px vertical divider (margin 0 8px).
5. **Account menu** trigger: 36px circular avatar (gradient `145deg #8a5cc4 → #643a93`, white initials "PO", 13px/600) + name (14px/600, ellipsised) over role (12px muted) + `ChevronDown`; hover bg `--purple-50`. Items, in order: **My profile** (`User`), **Settings** (`Settings`), the theme toggle — **Dark theme** (`Moon`) in the light theme or **Light theme** (`Sun`) in the dark theme; one click switches and closes the menu (§3) — **Roles** (`ShieldCheck`) — a sub-menu that opens **on click** (clicking Roles again, choosing a role, or closing the menu shuts it; hover only highlights) flying out to the left with every live role from Administration › Roles (Admin, Treasury Head, Trader, Treasury Dealer, …; the card scrolls past 420px); the active role is ticked, and picking one makes it active (`state/currentRole.js`, remembered in localStorage `egora.role`, starts on Admin) — and **Sign out** (`LogOut`, danger red → `/login`). The line under the user's name shows the **active role's name**. My profile/Settings have no action yet. There is no version item.

Responsive: ≤1500px "Business date" word hides; ≤1100px chip hides; ≤900px hamburger appears; ≤640px profile name/role/chevron/divider hide (avatar only).

### 5.6 Breadcrumbs (`useBreadcrumbs`)

Computed per route by matching the pathname against known route shapes (not authored per page). Returns `[{label,to?}]`, ending in the unlinked current page.

* `/home` → just "Home"; `/home?tab=dashboard` → `Home › Dashboard`.
* **Static Data pattern:** `Home › Static Data › <list> › <record> › Edit`. A `/new` page ends in **"New"**. The Static Data crumb links to `/static-data` (which redirects to the first category's first table).
* **List crumbs:** "Account", "Country Configuration", "Holiday Calendar", "Legal Entity", "Additional Information", "Contact", "Trading Book".
  * Currency pages insert **Currency** (→ `…/currency-definition`) and then the table label: `Home › Static Data › Currency › Currency Definition|Currency Pairs › …`.
  * Domain Data pages insert **Domain Data** (→ `…/domain-manager/domains-values`) and then the table label (Domains & Values, Domain Registry, Constraints, Import / Export, Audit).
* **Record crumbs** use the record's human key: account → number; country → name; currency → ISO code; pair → `USD/EUR`; calendar → code; legal entity → short name; trading book → Book ID (`TBK…`); Additional Information / Contact → record ID; Domain Data → decoded id (+ "Edit"); `new-import` → "New import", `new-export` → "New export"; Audit (`change-history/:id`) → "Change details".
* Additional Information / Contact opened *from* a legal entity (`?from=<entityId>`) insert `Legal Entity › <entity short name>` before the list crumb, on new, view and edit pages.
* **Operation** ("Operation" is never linked): `Home › Operation › All Deals` (→ list) `› New` on `/operation/my-deals/new`, `› <deal reference>` on a deal, `› <reference> › Edit` on its edit page (`› Amend` when `?amend=1`); `Home › Operation › Batch Deals › Upload` on `/operation/batch-deals/new`, `› <batch reference>` on a batch. The approver's reviews read `Home › Workflow › <reference>` ("Workflow" links to `/home`).
* **Configuration** ("Configuration" is never linked): `Home › Configuration › Accounting › Accounting Books|Accounting Events|Accounting Rules › <record name> (› Edit)`, `… › New` on create pages; rule parts insert `Accounting Rules › Rule Definition|Rule Mapping|Book Mapping`. `Home › Configuration › Processing Cycle Setup › New Python processor` / `› <processor name>`; `Home › Configuration › Processing Cycle Setup › Schedules › New` / `› <schedule> › Edit`. `Home › Configuration › Dashboards` (→ list) `› New` on the template page, `› New › <template name | Start from scratch>` in the builder, `› <dashboard name>` on a dashboard, `› <dashboard name> › Edit` while editing (`?edit=1`).
* **Administration:**
  * List pages: `Home › Administration › Roles|Users|Applications|Authorities|Book Authority|Workflow Authority|Policies|Audits` ("Administration" is never linked).
  * Records: `Home › Administration › Roles › <role name>`; `… › <role name> › Edit` or `… › Configure Authorities` (the record crumb is then linked); Book Authority / Workflow Authority `› <role name>` and `› Configure Books|Configure Workflows`; `…/new` → "New".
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

**`Badge`** (pill, purple-100 bg, purple-700, 12px, optional leading 5px ring-dot) — used for the sign-in badge "Treasury access · v2.0" (the product's release label, not a layout choice), "Two-factor verification", and a deal's or batch's "<queue> Queue" chip.

**`SegmentedControl`** (`options:[{value,label}]`, `value`, `onChange`, `label`, `size="sm"`, `disabled`) — a compact two-or-more-option pill switch; used for the sign-in **OTP | Authenticator** switch (§9).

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

**`GroupSection`** (+ thin wrappers `CurrencySection`, `LegalEntitySection`) — frame for a Static Data category with several tables: `.section-page` (flex column, gap 14, max-width 1800) → `PageHeader` (title/subtitle default to the current table's label/description) → a `Tabs` row of all the category's tables (each with its table icon; first tab has no left padding; `margin: -6px 0 -2px`) → children.

### 6.3 Page structure primitives

**`PageHeader`** (`title` — a string or a node, `subtitle`, `actions`, `backTo`, `onBack`): flex row wrap, `align-items: flex-end`, `justify-content: space-between`, gap 16. Title 21px/700, letter-spacing −0.01em, in a title row with gap 12.
* Optional 32px circular **back arrow** (`ArrowLeft` 16, 1px line border; hover purple-200 border, purple-50 bg, purple-700). It is a `Link` when `backTo` is passed. With **`onBack`** it becomes a button (and wins over `backTo`); forms shown in place (opened from a details page's "+") use this so back/Cancel return to the record.
* `subtitle` may be text (14px/500 muted, `margin-top 4`) or a node such as `RecordNav`.
* Actions: flex, gap 10. **On a view page with a record's activity**, `PageHeader` adds the **Activity button** (`ActivityButton`, §6.7A) automatically **after the page's own action buttons** — the page doesn't place it.
* **Title "+" combo:** `.page-header__title-combo` (inline-flex, gap 8) wraps the title plus a `.page-header__title-add` trigger — 28×28, circular, 1px **dashed** `--line` border, purple-600 `Plus` 16; on hover the border turns solid purple-200 with a purple-50 bg. Master/detail view pages use it to create a record without leaving the page (§11.4). The same combo holds the "Manage Users" title + count chip.

**`Panel`** (`title`, `count`, `description`, `actions`, `id`): white, radius 14, `overflow: hidden`, no border/shadow. Header (padding `20px 24px`): title 16px/700 + purple count chip; description 13px/500 muted; actions on the right.

**`EmptyState`** (`icon`, `title`, `description`, `action`): centred, padding `32px 24px 36px`; **48×48 purple-50 rounded-12 tile** with a 22px purple-600 icon; title 16px/600; description 13.5px muted max 340px; optional action button. No dashed rings/dots/illustrations.

**`Callout`** (`tone`: info | warning | success | danger, `icon`, `title`, `actions`): 1px border, radius 12, padding `14px 16px`, 13.5px; tones — info: border `#e4dcf3` bg purple-50; warning: `#f6dfb4` / `#fffaf0`; success: `#c8ebd6` / `#f3fbf6`; danger: `#f5c9c9` / `#fef6f6`. 18px tone-coloured leading icon; bold ink title; body `--ink-2`; actions on the right (wrap below under 760px).

### 6.4 Data table system

**`DataTable`** — `columns:[{key,header,align?,width?,sortable?,sortValue?(row),render?(row,index),wrap?,headerWrap?,sticky?,total?}]`, `rows`, `rowKey='id'`, `pageSize` (default 8), `initialSort`, `empty`, `onRowClick`, `totals`, `compact`, `rowClass(row)`.

* Wrapper `.table-wrap` scrolls horizontally (thin scrollbar) when columns exceed the width; the table is `width:auto; min-width:100%`, `border-collapse: separate`. **Columns size to their content** (nowrap).
* **Pinned columns:** the first column is sticky-left and a column with key `actions` is sticky-right (white bg, 1px inset divider) unless a column sets `sticky` itself.
* Header cells: bg `#f3f2f6`, 12px/700 (11.5px compact), padding `10px`, top border 1px, **bottom border 2px** `--line`. Body cells: 13px, height **48px**, padding `9px 10px`, bottom border `#e9e7ee`, last row no border; first cell `padding-left: 16px`, last `padding-right: 16px`. Row hover bg `#faf8fd`. Clickable rows (`onRowClick`) get a pointer cursor.
* `align: 'right' | 'center'`; `wrap` lets a cell wrap (max-width 420px, ellipsis); `headerWrap` lets a header wrap to two lines.
* **Sorting:** client-side over the whole dataset. A sortable header is a button with an `ArrowUpDown` icon (45% opacity); click cycles **ascending → descending → none** (icon becomes `ArrowUp/ArrowDown`, text turns purple). Numbers sort numerically, everything else with `localeCompare`; `sortValue` overrides the sort key.
* `compact`: font 12.5px, horizontal cell padding 7px (first 14px, last 12px) — used for wide tables.
* `totals`: summary rows in `<tfoot>` (bg `#f3f2f6`, 600) rendered per column via `column.total(row)`.
* Row classes: `row-staged` (soft `#fbf9ff` bg + 3px purple left bar), `row-muted` (muted text — Deprecated, Inactive), `row-error`.
* **S/N column** (most list pages): 56px, muted tabular running position (1, 2, 3 … across pages, follows the current sort), not a stored number.
* Empty state: a single full-width cell with `empty`. The page resets to 1 whenever the `rows` array changes.
* Row action menus use `Menu` with `triggerClassName="row-action"` and a `MoreVertical` icon in a 30px square; wrapped in a `<span onClick={e => e.stopPropagation()}>` so the row click doesn't fire.

**Pagination** (`Pagination.jsx`, rendered by DataTable): a bar under the table, padding `14px 24px`, top border, 13px muted text.
* Left: "Showing **start–end** of **total**" (numbers bold ink).
* Right (`.pagination__controls`, gap 16): **Rows-per-page dropdown** then the page buttons.
  * **Rows-per-page dropdown** — the *minimal* `FilterSelect` (no "Rows per page:" text, no "All" entry; `hideLabel`, `allLabel={null}`) showing just the current number and a chevron, e.g. `10 ▾`; `aria-label="Rows per page"`. Options **10, 20, 30, 50, 100** plus the table's own default if different (e.g. 5, 8, 12 or 25), sorted ascending. Opens upward when there isn't room below. Chip height 32px. Changing it resets to page 1. The choice is per table instance and resets when leaving the page.
  * **Page buttons:** `‹` previous, page numbers, `›` next. 32×32, radius 7, 1px line border; hover purple border/text; **active page = purple-600 bg, white text**; disabled 40% opacity.
  * **Compact page list:** with more than 5 pages only the first page, the last page and the pages either side of the current one are shown, with a muted `…` (`.pagination__gap`, 20px min-width, letter-spacing .1em, not clickable) standing in for each skipped run — e.g. `‹ 1 2 … 10 ›` on page 1, `‹ 1 … 4 5 6 … 10 ›` on page 5. A gap of exactly one page shows that page instead of `…`. With 5 pages or fewer every number is listed.
* The bar appears whenever the filtered row count exceeds `min(current size, 10)` — so with a larger size selected on a short table it stays visible and the size can be changed back.
* Default sizes in use: **10** on main list pages; **12** on Authorities and Audits; **25** on Configure Authorities; **5** on the Legal Entity page sub-panels; **8** on the import preview and Home tables; **50** in the Markets drawer.

**`TableToolbar`** (`search`, `onSearch`, `searchPlaceholder`, `filters:[{key,label,value,options,allLabel,onChange}]`, `extra`, `extraActive`, `onClearExtra`, `onExport`, `exportAsIcon=true`, `actions`) — the standard bar above every table: flex wrap, gap 10, padding `16px 20px`. Order, left to right:
1. **SearchField** (flex `1 1 260px`, max 420px);
2. one `FilterSelect` per filter;
3. `extra`, any other control (e.g. a `DateRangeFilter`);
4. **"× Clear"** text button (`X` 14, 38px high, padding `0 8px`, 13px muted; hover slate-bg/ink). It appears only when search, any filter or `extraActive` is set, and resets everything (calling `onClearExtra`);
5. right-aligned group (`margin-left:auto`, gap 10): **Export** (a 38px outline `IconButton` "Export" with `Download` 17px; `exportAsIcon={false}` gives a labelled neutral button with `Download` 15) then any `actions` (e.g. "New import").

**`SearchField`** (`value`, `onChange`, `placeholder='Search…'`, `label` → aria-label, `inputRef`, `shortcut`, `className`): a label box, 240px wide (100% ≤640px), 38px high, padding `0 10px 0 12px`, 1px line border, radius 8, white, `Search` 16 icon in `--ink-3`. Input 13.5px ink, placeholder `--ink-3`. Focus-within: purple-500 border + `0 0 0 3px --purple-100`. When filled, a `×` (`X` 14, "Clear search") clears it. When empty, an optional `shortcut` shows as a small `<kbd>` (no page uses it today).

**`FilterSelect`** (`label`, `value`, `options` strings or `{value,label}`, `allLabel='All'`, `hideLabel`, `onChange`) — compact dropdown filter shown as **"Label: Value ▾"** (label muted, value 500 ink, chevron rotates when open; 38px high, padding `0 10px 0 12px`, radius 8, 13px). The first list entry is always "All" (`ALL = '__all__'`) unless `allLabel={null}`. When a filter is narrowing results the chip gets a soft tint (purple-50 bg, purple-200 border, purple-700 value). The list is a `position: fixed` popover (min-width = button, max-height `min(280px, 60vh)`, scrolls with a thin scrollbar, padding 6, radius 10, entrance animation `menu-in`); options 13.5px with ✓ on the selected one (purple-700/600); it opens **upward** if it wouldn't fit; ↑/↓ move focus, Esc closes and refocuses the button; page scroll/resize closes it (scrolling the list itself doesn't). Value text truncates at 140px.

**`DateRangeFilter`** (`label='Date'`, `from`, `to` as ISO `yyyy-mm-dd`, either may be empty, `onChange({from,to})`) — a compact "📅 Date: [from] – [to]" chip for toolbars. `role="group"`, aria-label "<label> range". Inline-flex, gap 6, 38px high, padding `0 10px 0 12px`, 1px line border, radius 8, white, 13px. `CalendarDays` 15, the "<label>:" text and the "–" separator are `--ink-3`. Two native `type="date"` inputs, 128px each, borderless, 13px ink, turning purple-700 on focus; `max`/`min` stop the range crossing. Active (either date set): purple-200 border, purple-50 bg. Plugged into `TableToolbar` via `extra`/`extraActive`/`onClearExtra`. Used by Administration › Audits ("Date"), All Deals ("Settlement Date") and Batch Deals ("Submitted Date").

**`ColumnPicker`** (`columns:[{key,label}]`, `hidden` Set, `onToggle(key)`) — a 26px bordered `+` button (purple-600 icon, radius 8) placed in a table header; it opens a portal checklist titled "COLUMNS" (fixed, min-width 190, radius 12, shadow) with a checkbox per column — ticked = shown. Used in the header of the actions column on the **Account** table (§12A.1), **All Deals** (§18C) and **Batch Deals** (§18D, Uploaded By hidden by default).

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
* **Quick-fill** (§7.7) is attached on every route ending in `/new` (and `/new-import`, `/new-export`).
* **`wide`** (from the layout toggle, §7.8) adds `.form-layout--wide` and arranges children by their `row`/`col` props into balanced two-column rows; a section with a `row` but no `col` spans the full width below that row's columns (this is how the Batch Deals "Deals in the File" table sits under Deal Details and Upload, §18D). Exports `WideSlot` (context) and `WideColumns({left, right})` for forms whose sections sit inside a shared fields component.

**`FormSection`** (`title`, `optional`, `fold=true`, `stacked`, `header=true`, `id`, `row`, `col`; `description` is accepted but never shown):
* A grid with a `180px` title rail + fields.
  * Padding `14px 18px`, gap 18, `border-top` between consecutive sections.
  * Title 14px/600, with an optional grey **"Optional"** pill (slate-bg, ink-3, 11px/500, padding `1px 8px`).
  * Fields grid: 2 columns, gap `10px 12px`. A child with class `form-section__full` spans both.
  * A **`+` / `−` button** (`Plus`/`Minus` 16px, strokeWidth 2.2, 26px, radius 7, purple-700, hover purple-50; "Collapse section"/"Expand section") sits top-right and folds the section to just its title. A folded section that contains a `.field__error` re-opens itself.
  * `fold={false}` drops the button. `header={false}` / `stacked` put the fields full-width, with the title absent / above.
  * Under 760px: single column, padding 20.
  * Inside `<FormLayout wide>`: a section placed in a column renders with **no title row and no fold**; a full-width section keeps its title but has no fold.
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

**`KeyValueEditor`** (`rows:[{key,value}]`, `onChange`, `addLabel='Add attribute'`, placeholders) — the **one approved pattern for arbitrary name/value facts**: free-text rows (two 42px inputs + a 36px `×` remove that turns red on hover) and a dashed-border "+ Add attribute" button. Used by Account, Country, Currency, Currency Pair, Trading Book and **Legal Entity** ("Additional information", edited through **Edit** — on the view page in place, or on the form). On view pages the saved pairs are shown with `AttributeGrid` (§6.7). Never build a predefined-attribute dropdown grid.

**`AttributeTypeModal`** — "Define new additional information type" dialog (size md), description "The new type is added to the list and selected on the form." Fields: **Type Code** (required, forced upper-case `A–Z0–9_`, placeholder "e.g. DUNS_NUMBER"; errors "Enter a type code." / "Use capital letters, digits and underscores only." / "<CODE> already exists."), **Description** (required, "e.g. D-U-N-S business identifier"; "Enter a description."), **Value Format** (select), **Example Value** ("Shown as the placeholder on the form"), plus an info callout "Format and example are a proposed addition — they aren’t part of the original type definition." Buttons Cancel / "Save type"; Enter in an input saves. On save the type is added to the registry and handed back so the form selects it.

### 6.6 Overlays

**`Modal`** (`open`, `onClose`, `title`, `description`, `icon`, `tone`: neutral | danger | warning | success, `size`: sm 420 | md 520 | lg 680 | xl 1040, `children`, `actions`) — portal, centred, scrim `rgba(27,27,31,.32)`, card padding 24 radius 16 with a 40px tinted icon tile, title 16px/600, description 13.5px muted, actions right-aligned (gap 10, `margin-top 22`). Focus moves to the first textarea/input/button/link; Esc closes. z-index 110.

**`ConfirmDialog`** (`open`, `title`, `message`, `confirmLabel`, `onConfirm`, `onCancel`, `tone`): `danger` (default) → `AlertTriangle` icon, red tile, danger confirm button; `primary` → `Send` icon, neutral purple-50 tile, primary confirm button. Cancel is neutral. **The default confirm label is "Recycle".**

**`Drawer`** (`side`: `right` | `left`, `title`, `subtitle`, `footer`) — always mounted so it animates (`transform .28s cubic-bezier(.32,.72,0,1)`), width `min(560px, 100vw)`, z-index 60, locks body scroll, focuses the close button, Esc closes. Header padding `20px 20px 16px 24px`; body scrolls (hidden scrollbar). The left variant is used by `RecordPicker`.

**`Toast`** (`useToast()(message, opts?)`) — two kinds, rendered by `ToastProvider` into two separate fixed stacks:
* **Plain toast** (`toast('Exported 12 accounts')`) — bottom-right stack (`.toasts`, 24px inset, z-index 120): white card (1px line border, radius 12, shadow `0 12px 32px rgba(27,27,31,.12)`, 280–380px wide) with a green `CheckCircle2`, 13.5px message and a dismiss ×; slides up (`toast-in`); **auto-dismisses after 3.2 s**. Used everywhere for ordinary confirmations.
* **Rich toast** (`toast(message, { title })` — any toast given a `title`) — **centred at the very top of the page** (`.toasts--top`: `top: 18px; left: 50%; transform: translateX(-50%)`, z-index **160**, above the top bar, modals and the success dialog). Card: `width: min(92vw, 500px)`, white, no border, radius 18, padding `16px 18px 20px 22px`, shadow `0 22px 56px rgba(40,24,72,.24)` plus a faint green 1px ring; a **5px green gradient stripe** (`#3fb381 → #23885a`) down the left edge; on the left a **46px green gradient badge** whose white tick **draws itself** (SVG stroke-dash, 0.4 s after a 0.3 s delay) while a ring **pulses outward twice**; then the **title (16px / 600, −0.01em)** over the message (13.5px, `--ink-2`, line-height 1.45); a dismiss × top-right; and a **4px green gradient countdown bar** along the bottom that shrinks to zero over the toast's life. It **drops in** from above with a slight overshoot (`toast-drop`, 0.5 s, `cubic-bezier(.22,1.2,.36,1)`) and **auto-dismisses after 6.5 s**. All motion is disabled under `prefers-reduced-motion`. Used for Pull Account, Pull Countries and Pull Legal Entity results.

**`SuccessDialog`** (`useSuccess()(message, to, { record = true, title, copy, secondary: { label, to }, primaryLabel })`) — **the one success pop-up for every screen** (every create flow uses it, so it looks the same everywhere). Centred card **`width: min(480px, 100%)`**, padding **`48px 40px 32px`**, radius 22, z-index 140, blurred scrim: a soft green/purple radial wash, an **animated green check disc** (76px, pop + drawn tick + two expanding rings + a one-shot 16-piece confetti burst), title ("**Submitted for approval**" if the message contains "approval", otherwise "**Saved successfully**", or the supplied `title`), the first sentence of the message as lead text and the rest as muted detail (both `max-width: 380px`, so lines don't run tight), and — for approval messages — a 3-step progress hint **Submitted ✓ → Approval (pulsing) → Live**.
* **Buttons** (`.success__actions`: flex, wrap, gap 10, full width, `margin-top: 28px`; every button 42px high): the **primary** (`.success__primary`) sits **on top at full width** — **View record →** (autofocused), or `primaryLabel` (e.g. "View Batch"), or **Done** when `record:false`. Underneath, side by side at **equal width** (`flex: 1 1 0`): **Copy Reference** (neutral, `Copy`; reads "Copied" with a ✓ after a click; only when `copy` is passed) and **Back to list** (neutral; goes one URL level up) — or the `secondary` button in its place (e.g. "Back to Batch Deals").
* Esc / scrim / any navigating button goes (`replace`) to `to` or the list. All animation is disabled under `prefers-reduced-motion`.

### 6.7 Details-page components

**`RecordHero`** (`visual`, `title`, `tag`, `subtitle`, `status`, `highlights:[{icon,text}]`) — compact white banner (radius 14, padding `16px 20px`, gap 12).
* Main row (gap 14): a 44px purple-50 / purple-700 **radius-12** icon tile (or a flag); the title 19px/700, line-height 1.2, letter-spacing −0.01em, **one line with an ellipsis** (wraps ≤640px). An optional `tag` chip comes before the title (e.g. ISO code, record ID): **filled, not bordered** — purple-50 bg, purple-700, 14px/700, letter-spacing .03em, padding `1px 7px`, radius 7, margin-right 8. Subtitle 13px muted, flex, gap 6. `StatusPill` on the right.
* Below: an optional row of **highlight chips** (slate-bg, 12px/500 `--ink-2`, padding `4px 10px`, radius 999, purple-600 14px icon), indented 58px (0 ≤640px).
* `watermark` is accepted but not rendered.

**`RecordNav`** (`label`, `index`, `total`, `onOpenList`, `onPrev`, `onNext`) — shown as the page subtitle on the record pages without a mini list (Additional Information, Contact and Domain change details, §11.3): a bordered "☰ All countries ▾" switcher (opens the `RecordPicker`) + a "‹ 3 of 14 ›" stepper. Padding-left 44px to align under the title.

**`RecordPicker`** — left `Drawer` listing sibling records: sticky filter area (search + optional status `FilterSelect` "Status: All statuses"), then rows (title 14px/600, subtitle tabular muted, meta line + `StatusPill`; the current one has purple-50 bg, a 3px purple left bar and a "Current" chip). Click navigates to that record. Its row style (`.picker__item`) is reused by the master/detail mini lists.

**`DetailSection`** (`title`, `description`, `fields:[[label,value,{wide}]]`, `actions`, `children`) — a `Panel` containing a header (16px/600 title + muted description, hairline under) and a **two-column `<dl>`** (gap `0 40px`; each row padding 16px 0 with a `#f2f1f5` divider; `dt` = 11px uppercase muted label, `dd` = 14.5px/500; `wide` spans both columns) and/or free `children`. Some view pages lay the `<dl>` out three per row (Account "Basic Info", Legal Entity "Basic Info").

**`AttributeGrid`** (`items:[{label, value}]`, `empty='No attributes recorded.'`) — **how additional information shows on every view page** (Account, Country "Attributes", Currency, Currency Pair, Trading Book, Legal Entity). A `<dl class="attr-grid">`: **four boxes per row** (`repeat(4, minmax(0,1fr))`, gap 10; 3 per row ≤1280px, 2 ≤900px, 1 ≤520px). Each box: padding `10px 12px 11px`, 1px `var(--line-2, #e9e7ee)` border, radius 10, `var(--surface-2, #fbfafd)` background; the **name on top** (11px/600, uppercase, letter-spacing .04em, `--ink-3`, one line with ellipsis, full name as tooltip) and the **value underneath** (13px/600 ink, `margin-top 4`, wraps between words; "—" when blank). No pairs → the muted `empty` line. Pairs are added and changed only through **Edit** (`KeyValueEditor`).

**`EntityAccountsPanel`** (`entity`) — the **Account** section on a legal entity's page: a `Panel` titled "Account" with a count, holding a compact `DataTable` (pageSize 5) of the entity's accounts from Static Data › Account (`legalEntityId` = the entity): **Account Number** (tabular), **Account Name** (wraps), **Currency** (code chip), **Type**, **Status** (Enabled/Disabled read as Active/Inactive). All sortable. **Rows are not clickable** (no view page opens from here). Empty: `Wallet` "No accounts yet" — "No accounts in Static Data › Account belong to <SHORT>."

**`FactCards`** (`facts:[{label,value,icon?,tone?}]`) — a row of four white tiles in a 4-column grid (gap 14; 2 columns under 1100px). Plain app font (never Fraunces).
* **Plain** (no `icon`): 1px-bordered, radius 12, padding `14px 18px`, an uppercase 11px label (600, letter-spacing .08em, muted) over a 17px/600 value. Used wherever a page passes no icons (e.g. Additional Information, Contact).
* **With icon** (`icon` = a lucide component; `tone` = `purple` | `blue` | `green` | `amber`, default purple): `.fact-card--icon`. Borderless, radius 14, padding `14px 16px`, a row with gap 12: a **32×32 tinted icon tile** (radius 10; purple-100/purple-700, blue-bg/blue-ink, green-bg/green-ink or amber-bg/amber-ink) holding a **15px icon with a fine 1.5 stroke**, then the label (10.5px uppercase) over the value (**13.5px / 600**, single line, ellipsis). Lifts 1px on hover. Used on every master/detail view (Static Data, deals, batches) and on Administration views (the per-module cards are listed in each module section).

**`ActivityTimeline`** (`items:[{key,icon,title,time,by,note,changes:[{field,from,to}],tone}]`) — a vertical list (padding `0 24px 22px`, 18px between steps). 27px round tone-tinted icons (neutral purple-50/purple-700, success, danger, warning) joined by a 1px `--line` connector. Title 13.5px/500; meta "time · by" 12.5px muted. Optional quoted note in a `#f8f8fa` box (radius 8, 12.5px). Changes show in a `#f8f8fa` box as `field` / ~~from~~ → **to** (12px). `toTimelineItems(activity, formatTime)` maps an approval-store activity list by the action text, first match wins: Approved → `CheckCircle2` success; Rejected → `XCircle` danger; Deactivation… → `Power` warning; Recycle… → `Recycle` danger; Edited… → `Pencil` neutral; Created… → `PlusCircle` neutral; anything else → `PlusCircle` neutral.

**`ApprovalBanner`** — the maker-checker banner under the page header (§7.1).

**`UsedByList`** (`items:[{label,count,icon,to?,onClick?}]`, `description` default "Records that reference this one.") — the "Used by" `Panel` (today only on Holiday Calendar; Country and Currency no longer have one): rows (32px icon tile, label, bold count). Each row is a link to `to`, or a button when `onClick` is given. The label turns purple on hover.

**`LinkTile` / `LinkTiles`** — grid (`repeat(auto-fit, minmax(220px,1fr))`, gap 12) of clickable 1px-bordered tiles: 40px icon tile, tiny uppercase label, 14.5px/600 title, 12.5px meta, and an arrow that nudges right on hover (tile lifts 1px, border → purple-200).

**`ReferenceList`** — used in "can’t be recycled" modals: bordered groups (label uppercase 12px + red count chip, then pill chips of up to ~5 sample records and "+ N more" link).

**`SpotTimeline`** — T+0 … T+max → "Fwd" segmented track (spot dot filled purple with ring, forward days dashed amber).

**`CurrencySubject`**, **`CurrencyCells`** (BookCell/GlCell/money) — small shared cell renderers (flag + code / pair label).

### 6.7A Activity side panel (`ActivityPanel.jsx` / `.css`, `state/activityPanel.js`)

**Every view page** shows a record's history in a side panel instead of an Activity card in the page body: Static Data (Account, Country, Currency, Currency Pair, Holiday Calendar, Legal Entity, Additional Information, Contact, Trading Book, Domain change details), Configuration › Accounting (book, event, rule pages), Operation (deal and batch views), and Administration (Role, User, Authority, Book Authority, Workflow Authority views).

**How a page uses it.** Drop `<RecordActivity items={toTimelineItems(record.activity, formatDateTime)} />` where the Activity card used to be. In place it renders nothing; it registers that the screen has an activity (`registerActivity`), which makes `PageHeader` show the **Activity button**, and it portals the panel into `document.body` while the panel is open.

**Activity button** (`ActivityButton`, `.act-btn`) — sits in the page header **right after the page's action buttons** (no strip on the right edge of the screen). 34×34, 1px `--line` border, radius 8, `--surface` bg, `--ink-2` `History` icon (17px); hover purple-200 border / purple-50 bg / purple-700; **open** = purple-100 bg (`aria-pressed`). Tooltip "Activity" / "Hide activity"; aria-label "Show activity" / "Hide activity". It toggles the panel.

**Open state** is one app-wide setting (`useActivityOpen` / `setActivityOpen`), so the panel stays open while moving between records with the mini list; it closes itself when the screen has no activity any more (a list, a form, or a form shown in place).

**The panel** (`aside.act-panel`, aria-label "Activity"): `position: fixed; top: 0; right: 0; bottom: 0; z-index: 31`, **360px** wide, 1px left border, **grey background** `var(--act-bg, #f6f6f8)`, flex column. It **slides in from the right** (`translateX(100%) → 0`, `.26s cubic-bezier(.32,.72,0,1)`) and **pushes the page** (§5: the main area gets `margin-right: 360px`; the sidebar folds to its rail, or an open sub-panel folds to its strip, and both are restored on close).
* **Header** (64px, padding `0 14px 0 20px`, bottom border): **"Activity"** (15px/600) and three tools — **Search** (`Search` 16, toggles the search row, "Search activity"), the **bell** (`Bell` 16 with a small follower count, title "Following"), and **Close** (`X` 17, "Close activity").
* **Search row** (when on): a 34px field with a purple-500 border and purple-100 ring, placeholder "Search comments, people or changes…", a `×` to clear. It filters the feed by person, text, note, email subject/body/recipients and changed fields; no match → "Nothing matches “q”."
* **Feed** (`.act-panel__list`, scrolls with a thin scrollbar, padding `8px 14px 12px 20px`): **oldest at the top, newest at the bottom**, opening scrolled to the latest. Only the latest **8** entries show, with a "⌄ Show N earlier" link above (and "⌃ Hide" once expanded). Each entry (12.5px, `--ink-3`): **who** (500, `--ink-2`; "System" when blank) + what happened in sentence case ("created and submitted for approval", "commented", "sent an email to X, Y"), the time on the right ("Sep 23 at 3:37 pm", with the year when not this year; 11.5px). Under it: an italic quoted **note**; a list of **changes** ("Field: old → **new**", 12px); a **comment bubble** or an **email card** (1px `var(--line-2)` border, radius 9, `--surface` bg; the email card shows the bold subject over the body). **@mentions** of known people read bold purple-700. Besides the record's own history, each record's feed carries a few seeded follow-ups (followers added, a comment, sometimes an email or "exported this record to CSV") so it reads like real use. Empty → "No activity yet."
* **Composer** (bottom, top border, padding `10px 14px 14px`): two small tabs **Comment** | **Email** (active tab purple-50 / purple-700 / 600), then one bordered box (radius 10, `--surface`).
  * **Comment** — a 2-row textarea "Write a comment — type @ to mention someone". Typing `@` opens a suggestion list above the box (avatar initials, name, email; picks from all users) and inserts "@Full Name ". An **@** button adds an `@`. **Enter** posts (Shift+Enter = new line); the round purple **send** button (30px, `Send` 14, `--on-accent` icon) is disabled while empty. Posted comments join the feed immediately (kept per record for the page load).
  * **Email** — rows with a 52px muted label column, 40px high, hairline between them: **From** (the signed-in user: avatar initials, bold name, email), **To** (purple-100 **chips** with a small `×` each, plus an input "Tag people"; typing shows matching people below the row; Enter adds the first match; Backspace on an empty input removes the last chip), **Subject** ("What it’s about"), then the **body** textarea ("Write your email…", min 92px), and a footer with **Send** (purple, 30px, `Send` 13). Send is enabled once there's a recipient and a subject or body.
  * **Sending states**: clicking Send covers the email box with a status layer — a spinner and **"Sending email…"** "to X, Y" (about 1.3 s), then a green check that pops in with a soft ring and **"Email sent"** "to X, Y" (about 1.8 s) — then the form is fresh and empty again. The sent email appears in the feed.

* **New-activity count** (optional, `fresh` items): a small red count on the activity icon until the panel is first opened; those entries are then highlighted in lavender. Used by Home › My Work (§10.2).

### 6.7B Workflow & deal components

**`WorkflowDecision`** (`subject`, `nextQueue`, `blocked: {approve?, reject?, pend?}`, `onCancel`, `onApprove`, `onReject(reason)`, `onPend(reason)`) — the approver's bar at the bottom of a workflow review page (deals and batches, `.wf-bar`): **Cancel** (neutral) and **Pend** (outline) on the left, **Reject** (danger) and **Approve** (primary) on the right. A button can be switched off with its reason as the tooltip. Each opens a `Modal`:
* **Approve** — "Approve <subject>?" — "It will move to the <next> queue. This can’t be undone." or, at the last queue, "This is the last approval: it will be activated and leave the workflow. This can’t be undone." (`CheckCircle2`, neutral tone; no reason needed).
* **Reject** — "Reject <subject>?" — "It goes back to the person who submitted it. This can’t be undone." (`XCircle`, danger) with a required **Reason** ("Enter a reason.").
* **Pend** — "Pend <subject>?" — "It stays in this queue as Pending until it is approved or rejected." (`PauseCircle`, warning) with a required **Reason**.
* Buttons in the modal: **Back** (neutral) and the action (danger for Reject).

**`DealProductPicker`** — the **New Deal** picker (§18C.2). **`DealReview`** — the "Review before you submit" page (§18C.4). **`MyDealsTable`** — the All Deals table (§18C.1). **`DealSections`** — the deal form's areas, Deal Records and the read-only `DealSummary` (§18C.3).

### 6.8 Module-specific shared components

* **Pull** — `PullMenu` (the "Pull Account ▾" button + Individual/Multiple tiles, §12A.2), `PullAccountModal` (§12A.3–12A.4), `PullCountriesModal` (§13.5), `PullEntityModal` (§16.7). All four share the same loading panel, pulling screen (progress ring + four named steps) and rich-toast finish.
* **Tables embedded in pages** — `CountriesTable`, `CurrenciesTable`, `PairsTable` (also used scoped on a currency's page).
* **Legal Entity panels** — `AttributesPanel` (+ `AttributesEditor`), `ContactsPanel`, `EntityAccountsPanel` (§16.4).
* **Accounting** — `AccBooksTab`, `AccEventsTab`, `AccRulesTab`, `AccAuditTab`, `AccShared` (incl. `AccStatus`, the one-status pill) (§18A).
* **EOD** — `EodPipelineTab`, `EodProcessorsTab`, `EodSchedulesTab`, `EodChecksTab`, `EodHistoryTab`, `EodStageDialogs`, `EodProcessorDialogs` (§18B); `EodOpsLive`, `EodOpsExceptions`, `EodOpsPeriodClose`, `EodOpsHistory`, `EodOpsDiagnostics`, `EodOpsShared` (§18E).
* **Deals** — `DealProductPicker`, `DealSections`, `DealReview`, `MyDealsTable`, `WorkflowDecision` (§6.7B, §18C, §18D).
* **Administration** — `AdminLayout`, `AdminStagedBar`, `AuditActivity`, `RoleMiniList` (§19).
* **`LayoutToggle.jsx` → `useWideLayout()`** — the balanced-layout toggle (§7.8).

### 6.9 Sign-in components

**`AuthLayout`** — two columns `42% / 1fr` (single column ≤900px, brand panel hidden): `BrandPanel` left; right column (padding `28px 40px`, left border) has a top `Badge` "Treasury access · v2.0", the centred content, and a footer "Powered by **Union Systems Limited**" (right-aligned, 12.5px). **`FormCard`** — centred 380px column: title 32px/600 (body font) + optional subtitle 14.5px. **`BackLink`**, **`SegmentedControl`** (the OTP | Authenticator switch), **`OtpInput`** (six 56×60px boxes, 20px numerals, gap 12, auto-advance, backspace-back, arrow keys, paste support, `one-time-code`; filled boxes get a purple-200 border, focus purple-600 + ring).

**`BrandPanel`** — `purple-50` panel with a dotted-grid texture (radial dots, masked ellipse), the Egora logo (128px), a 34px purple hub icon, the **Fraunces** headline "Egora Treasury, / moving in real time." (clamp 30–46px, 700, purple-700), tagline "Smarter Treasury. Sharper Investments. Total Control." (13px/600), sub "The Complete Platform Built for Financial Institutions Ready to Lead." (11px), three `StatCard`s (Managed **$4.2B**, Yield **5.38%** green, Uptime **99.99**), and an animated **market `Ticker`** at the bottom (BTC ▲1.4% 67,172 · EUR/GBP 0.8571 · T-BILL 91D 4.55% · USD/EUR 0.9242 · GBP/USD 1.2745, 40 s linear loop, 8px text, paused under reduced motion). **`NetworkGraphic`** draws 8 counterparty nodes (CBN, Bank A, Clients, DMO, Bank B, Custodian, FX Desk, Corporates) connected by dashed animated rails to the hub, animated packets, and a rotating "live transaction" chip every 3.2 s (e.g. "SDF placement ₦5.0B Booked"). Decorative only.


---

## 7. Cross-cutting behaviours

**Form buttons (11 Nov 2026).** Every create/edit form footer is **Cancel · Save as draft · Submit** (`components/FormButtons.jsx`); Submit is the primary button and there is no plain Save. Save as draft and Submit stay greyed out until every required field is valid. Forms without a draft state of their own use `useFormDraft`: the values are kept in memory for that address (path + query) and put back, with a "Draft restored" toast, the next time the form opens (a full browser refresh clears them). Rules and Trading Books keep real Draft records. Skipped: the hidden Accounting forms, and Policies (its Submit only stages a change). In-place edits on view pages keep their own header buttons (Trading Book uses Cancel · Save as draft · Submit there too).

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
* **Rejected** → `Callout tone="danger"` "Rejected" with "<by> rejected this on <date · time>: “<reason>”". When `editTo` is truthy it also shows an **Edit and resubmit** button (neutral, `Pencil` 15) that calls `onEdit` (on view pages this opens the inline edit).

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

Module-specific hooks follow this pattern with their own wording: `useCountryActions`, `useCurrencyActions`, `useCalendarActions`, `useEntityActions`, `useBookActions`, `useAccountActions`, `useAdditionalInfoActions`, `useContactActions`, `usePairActions`, plus Administration's `useSystemRoleActions` and `useUserActions` (§19). Country, Currency, Calendar, Entity, Book, Pair and Account hooks take **`allowDelete`** (false keeps Recycle out of the menu — used on view pages, where Recycle lives only at the bottom) and return **`askDeactivate(record)` / `askDelete(record)`**, so the view page's header buttons and bottom recycle strip open the same dialogs. Deals have their own `useDealActions` (§18C.6). Books also return `askActivate`.

**`useAccountActions({ includeView = true, onDeleted, withReason = false, allowDelete = true })`** returns `{ itemsFor, dialogs, askDeactivate(record), askDelete(record) }`.
* `itemsFor(a)`: **View** (unless `includeView` is false); **Edit** (→ `/:id/edit`; disabled while pending); **Deactivate** (hidden for Inactive; disabled while pending); **Recycle** (danger; left out when `allowDelete` is false).
* **`withReason: false`**: plain `ConfirmDialog`s — "Deactivate ACC…?" — "It will no longer be offered for new postings. Existing records keep it. A second user must approve this first." (confirm "Submit for approval"); "Recycle account?" — "“name” (ACC…) will be recycled. This can’t be undone." (confirm "Recycle").
* **`withReason: true`** (the Account list and view): both open a **reason modal** — a `Modal` with a required **Reason** textarea (3 rows); the confirm button stays disabled until something is typed.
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

"Delete" is **"Recycle"** everywhere in Static Data and Administration: menus, dialogs, toasts, the view page's bottom strip ("Recycle this <thing>" — "Recycles the <thing>. This can’t be undone."), and not-found states ("It may have been recycled. Go back to the list to pick another.").
* Success toasts are short: "Deactivation of Nigeria submitted for approval", "“Nigeria” recycled".
* Destructive confirmations always include "This can’t be undone."
* Contact / Additional Information recycling adds "…removed from <entity>. This can’t be undone, and the removal stays in the entity’s activity."
* Exceptions copied from the operations spec: deals use **Delete Deal** / "Delete this deal" (§18C), and Accounting events and rules use **Delete** (§18A).

### 7.6 Exports

Every list's toolbar Export button downloads a **CSV** of the *currently filtered* rows (`utils/csv.js::downloadCsv(filename, [{header, value(row)}], rows)`: quotes fields containing `"`/`,`/newline) and toasts "Exported N <things>". The Domain Data export screen and the Trading Book list can also produce an Excel-readable `.xls` (an HTML table, `downloadExcel`). `parseCsv` handles quoted fields, `""` escapes and CRLF.

### 7.7 Quick-fill on "create" forms (`utils/quickFill.js`)

On any create form (a route ending `/new`, `/new-import` or `/new-export`):
* **One Tab — pressed anywhere in the form — fills every empty field** (up to 3 passes, so fields that appear or unlock get filled; required lookups are picked from their pop-up, optional ones are left), then focuses the Submit button.
* Once nothing is left to fill, Tab moves between fields as usual (fields a fill couldn't complete, e.g. a select with no options, don't block Tab).

It works on the rendered DOM, so every form gets it. **Values are realistic and agree with each other** — each fill uses one sample profile:
* **People:** first/last name from a Nigerian list (e.g. Folake Eze); email `first.last@meristem.com`; username `first.last<NNN>`; Workspace ID `WS-LAG-<NNN>`; host name `ws-lagos-<NNN>`; mobile `803xxxxxxx`; phone `+234 801 234 5678`; an UPPER-CASE person-name example (account names) → the sample person in capitals.
* **Places:** address "14 Marina Road, Lagos Island", city and state "Lagos", post code "101001".
* **New country:** one real country not in the seed whose time zone the app has (Kenya/Nairobi, Ghana/Accra, Egypt/Cairo, Hong Kong, Italy, Netherlands) — ISO code, name, matching time zone, and its currency (EUR, else USD).
* **New legal entity:** a sample company ("Lekki Capital Partners"), its initials + a number as the short name, and a corporate classification.
* **Money and references:** face value / amount / nominal / notional / principal → `250000000`; references → `MER-<year>-<NNNNN>`; external system code → `T24-<the record's ISO code>`; Domain Registry values → ACTIVE / SUSPENDED / CLOSED; constraint maximum length → 60.
* **Passwords:** a policy-compliant password from `generateTempPassword(approvedPolicies())`.
* **Descriptions / comments / notes:** "Created with quick-fill for testing"; a holiday calendar's description follows its centre ("Ghana public and bank holidays").
* **Unique names and codes** get the profile's 3-digit number in the field's own style — "Senior Dealer 482", "Bond_OCI_482", "bondStatus482"; a trailing number in the example is replaced, not doubled.
* **Other text:** the placeholder's example ("e.g. X", or a bare placeholder of ≤12 characters); short codes (≤4 characters or all digits) are regenerated in the same shape. Date → today, or today + 30 days when the label contains to/end/termination/expiry/renewal/value; time → `17:00`; number → the placeholder's number or `max(min + 9, 10)`.
* **Selects** prefer options that fit the form: time zone → Lagos (or the new country's), a pair's quote ≠ its base, a currency's country by ISO prefix; an optional select with no fitting option is left empty. Otherwise a random option from the later 60%, skipping disabled, empty, `__none` and "· in use" options.
* **Lookup fields:** opens the pop-up, then double-clicks the first row (single) or ticks the first two options and confirms (multi). Optional lookup fields are left.
* **Required chip groups** (e.g. Trigger Events) get their first chip; **required uploads** get a sample file — a 3-deal CSV in the template's columns where a spreadsheet is expected (Batch Deals), else a PDF named for the document.
* After a fill, an `egora:quickfill` window event lets a page fill required parts that aren't on screen — the deal form attaches its required documents (Management Approval.pdf).

Never applied to hidden/checkbox/radio/button/submit/reset inputs, disabled fields, read-only fields (except lookup inputs), or anything inside `.cal-add`, `.cal-popover`, `.tb-grid`, `.lookup`, `[data-no-autofill]`.

### 7.8 "Balanced two-column layout" toggle (the split-screen form layout)

Create/edit forms show a small `Columns2` (16px) `IconButton` in the page-header actions. By default it is ghost, with tooltip/aria "Try the balanced two-column layout". When on, it is outline with `.layout-toggle.is-active` (purple-50 bg, purple-200 border, purple-700) and tooltip "Back to the original layout". It defaults to the original stacked layout and is never persisted. (This is a per-form layout toggle, not an app version.) The deal form and the Batch Deals upload page have it too.

Two implementations:
* **Shared `useWideLayout()`** (`components/LayoutToggle.jsx`) → `{ wide, toggle }`. The page puts `toggle` in `PageHeader` actions and passes `wide` to `<FormLayout wide>` (§6.5). Used by **Currency Pair, Legal Entity, Trading Book, Additional Information, Contact, Domain Registry form, Constraint form**, and Administration's System Role form, User form (using `WideColumns`) and Policies.
* **Page-local `showWide`** state with identical button markup: **Account** (`AccountFormV1`), **Country**, **Currency**, **Holiday Calendar**. These pass `header={!wide} fold={!wide}` to their sections and use page-scoped classes such as `.country-page--wide`. The last field of the left column (Comment / Address Format / Description) stretches to match the right column's height.

What the wide layout does:
* The form uses the full page width (no 920px cap).
* The card is a flex column with `min-height: calc(100vh − 200px)`, and the footer sits at its bottom.
* Sections with a `col` sit in a 2-column `.form-row` (gap 28px), with **no section headers, no fold buttons** and no dividers between sections stacked in a column.
* Sections with a `row` but no `col` sit full-width with their title. A 1px line separates a row from what follows; a full-width section after a row gets 28px top padding.
* Rich list editors stay full-width below: Calendar's Generic/Specific Dates, Legal Entity's inline Additional Information/Contact, "Additional information" key/value rows, and the Batch Deals "Deals in the File" table.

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

Unauthenticated: `/login`, `/login/verify`. `/` redirects to `/login`. Authenticated routes render inside `AppLayout`; **any other address inside the shell renders the in-app `NotFoundPage`** (§20.2), so the user stays signed in.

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
| `/configuration/accounting` (`?tab=books\|events\|rules\|audit`) | Accounting (one section per tab) |
| `/configuration/accounting/books/new` · `/books/:id` | Accounting Book create / view |
| `/configuration/accounting/events/new` · `/events/:id` | Accounting Event create / view |
| `/configuration/accounting/rules/new` · `/rules/mapping/new` · `/rules/book-mapping/new` | Rule Definition / Rule Mapping / Book Mapping create |
| `/configuration/accounting/rules/definition/:id` · `/rules/mapping/:id` · `/rules/book-mapping/:id` | Rule Definition / Rule Mapping / Book Mapping view |
| `/configuration/settlement` (`?tab=ssi\|agents\|methods\|transfers\|messages\|netting\|controls`; controls add `&view=cutoffs\|limits\|four-eye`) | Settlement (one section per tab) |
| `/configuration/settlement/<ssi\|agents\|methods\|messages\|netting\|controls/cutoffs\|controls/limits\|controls/four-eye>/new` · `/:id` (`?edit=1`) | Settlement record create / view (edit in place) |
| `/configuration/settlement/transfers/:id` | Transfer view (no create: transfers come from approved trades) |
| `/configuration/business-rules` · `/rules/:key` (`/summary`, `/decisions/:id`) · `/templates` · `/approvals` (`/:id`) · `/explain` · `/vocabulary` · `/ai-governance` | Business Rules (§18R); the old `/configuration/rules/*` addresses open the catalog |
| `/configuration/eod-setup` (`?tab=pipeline\|processors\|schedules\|checks\|history`) | Processing Cycle Setup |
| `/configuration/eod-setup/processors/python/new` · `/:id` | Python processor editor |
| `/configuration/eod-setup/schedules/new` · `/:id/edit` | Schedule form |
| `/configuration/dashboards` · `/new` · `/new/:template` · `/:id` (`?edit=1`) | Dashboards list / choose a template / builder / preview (edit in place) |
| `/dashboard` | → `/home?tab=dashboard` |
| `/operation/my-deals` · `/new` (`?product=&template=` or `?duplicate=<slug>`) · `/:ref` · `/:ref/edit` (`?amend=1`) | All Deals list / New Deal / deal view / Edit or Amend |
| `/workflow/deals/:ref` | The approver's deal review (from Home › Workflow) |
| `/operation/batch-deals` · `/new` · `/:ref` | Batch Deals list / Upload / batch view |
| `/workflow/batch-deals/:ref` | The approver's batch review |
| `/operation/eod-operations` | Processing Cycle |
| `/administration` | → `/administration/system-roles` |
| `/administration/system-roles` · `/new` · `/:id` · `/:id/edit` · `/:id/configure` | Roles list / create / view / in-place edit / configure authorities |
| `/administration/system-role-authorities` · `/:id/*` | → `/administration/system-roles` · → `/administration/system-roles/:id` (old addresses) |
| `/administration/users` · `/new` · `/:id` · `/:id/edit` | Users list / New User / view / in-place edit |
| `/administration/applications` | `PlaceholderPage` |
| `/administration/authorities` · `/:code` | Authorities list / details |
| `/administration/book-authority` · `/:id` · `/:id/configure` | Book Authority list / role view / Configure Books |
| `/administration/workflow-authority` · `/:id` · `/:id/configure` | Workflow Authority list / role view / Configure Workflows |
| `/administration/policies` | Policies |
| `/administration/manage-audit-trail` · `/:id` | Audits list / details |
| `/administration/*` (anything else) | `NotFoundPage` inside `AdminLayout` |
| every other nav route (`/configuration/products\|processes\|limits`, `/operation/market-risks\|auxiliary-services\|utilities`, `/insights/*`) | `PlaceholderPage` |
| anything else inside the shell | `NotFoundPage` |

Static Data categories (`config/staticData.js`, sorted alphabetically by label; each table gets an icon from `TABLE_ICONS`):

| Category (slug · label · icon) | Tables (slug · label · icon) |
|---|---|
| `account` · **Account** · `Users` | `accounts` · **Account Definition** · `Wallet` (the page title reads "Account", §12A) |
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

All use `AuthLayout` (§6.9). Sign-in is **two steps**: username/email + password, then two-factor verification. There is no separate SSO button — the password is checked against the bank's directory (AD / single sign-on) underneath.

1. **Sign in** `/login` — `FormCard` title **"Sign in to your vault"**, subtitle "Continue to the Egora Treasury workspace". Form:
   * **Username** (label "Username", placeholder **"Enter your username or email"**, `autocomplete="username"`, required);
   * **Password** (eye toggle, placeholder "Enter your password", required);
   * **Remember me** checkbox;
   * primary **"Sign in to Egora"** — disabled until both fields are filled; navigates to `/login/verify` with `state.login`.
   * Policy note with an info glyph: "Access is gated by your organization’s security policy. By signing in you agree to the **Security Terms** and **Data Handling Policy**." (links).
2. **Two-factor** `/login/verify` — needs `state.login`, else redirects to `/login`.
   * **Top row** (`.tfa__top`, space-between): `BackLink` "Back to sign in" on the left, and on the **top right** a small `SegmentedControl` **OTP | Authenticator** (aria-label "Verification method"; disabled once the step has expired). It opens on the bank's default method from **Administration › Policies › Two-Factor Method** (§19.13); the switch offers the other one. Switching starts that method's own countdown.
   * `Badge` "Two-factor verification".
   * **OTP** — title **"Enter verification code"** (32px/600); "We sent a 6-digit code to **pa\*\*\*@meristem.com**" (the email of the user found by username or email — first two letters then `***` — or "your registered email"); the six-box `OtpInput`; the countdown; **"Verify code"** (disabled until 6 digits; → `/home`).
   * **Authenticator (number matching)** — title **"Approve sign-in"**; a **small number tile** (48×48, radius 12, purple-50 bg, 1px purple-200 border, 20px/600 purple-700 tabular, a random 10–99) beside "Select this number in your authenticator app"; a status line with a spinner **"Waiting for approval"**, then the countdown. In the prototype the app "approves" after 6 seconds: "✓ Approved — signing you in" and it goes to `/home`.
   * **Countdown** — **text only, no bar**: "Code expires in **0:30**" / "Request expires in **0:30**" (13px muted; the time 600 ink, tabular; it turns red at 10 seconds or less). The length is **OTP Validity (Seconds)** from Policies (default **30**).
   * **Expired** — the form is replaced by a bordered box (radius 12, padding `28px 24px 24px`): a 44px red-tinted round `TimerOff` icon, **"Code expired"** / **"Request expired"** (17px/600) and a primary **"Sign in again"** → `/login`.

---

## 10. Home

`/home`, wrapper `.home` (flex column gap 24, max-width 1800). Built from `components/MyWork.jsx` (+ `MyWork.css`) on `data/myWork.js`.

* **PageHeader**: title **"Good morning|afternoon|evening, Pamela"** (by clock: <12, <17, else), subtitle "Here’s what’s happening across your treasury today." Actions, top right: the **My Work | Dashboard** segmented switch (`SegmentedControl` small; `Briefcase` / `LayoutDashboard`; `/home` and `/home?tab=dashboard`), then on My Work the **Activity** icon. No tab row, no "Manage widgets" / "Page settings", **no notifications bell on the page** (the top bar keeps its own bell). **Dashboard** is described in §18F.5.

### 10.1 My Work — minimal

**Kept deliberately quiet**: few borders (white cards, 1px soft border, radius 12), no icon tiles, no avatars in lists, small coloured **text** for statuses (no pills), **text actions** (purple, a faint lavender wash on hover) instead of buttons, one-line titles with ellipsis. Section titles 14.5px semibold with a plain grey count; sections 28px apart, all **full width** (nothing side by side except the cards inside a section).

1. **What’s coming up** — the first section, straight under the greeting; tiles in a row (`repeat(auto-fit, minmax(165px,1fr))`, gap 12), all the same height:
   * **The counts** — the first tile, compact: three rows, each a 13px icon in the hue’s ink, a grey 12px label and a 14px number on the right. No Assigned to me / Returned to me counts here (those items still show in Needs your attention). Notes ("N breached", "next 12:00") are the row tooltip; the SLA number turns red when any is breached.
     | Count | Icon · hue | Number |
     |---|---|---|
     | Waiting for approval | `Stamp` · lavender | every Submitted / Pending item in the queues (incl. at-risk) |
     | SLA at risk | `Hourglass` · rose | waiting items with ≤ 90 min left or breached |
     | Due today | `CalendarClock` · peach | settlements still to clear today |
     **Clicking a count filters Needs your attention** and scrolls to it (the row takes a soft wash of its hue; click again or the "× <kind>" chip to clear).
   * **End of day** — one countdown tile, no pipeline wording: grey "Today, 19:00", then **"EOD in 2 hours"** (17px/600 purple; "in 40 min", "in 3.5 hours", "tomorrow"; refreshes every 30 s), grey "End of day". Clicking opens Processing Cycle.
   * Then the dated items, soonest first, each a button: grey "Today, 15:30" / "Tomorrow, 09:00" / "07 Nov, 12:00" (year only when not this year); the bold title; one grey line (compact amount · counterparty); "in 9 hours" / "tomorrow" / "in 5 days" in purple. Items: **Interbank settlement cut-off** (15:30, Critical, total of today’s settlements · NIBSS · RTGS) and the next two **maturities**. A time already past today moves to tomorrow. Clicking opens All Deals.
   * **Critical** tiles get a soft red wash (`--red-soft`, border `--red-line`; red ink border on hover) and a red **Critical** word led by a 7px red dot that **beeps** (a ring scaling out every 1.4 s; it stops under reduced motion).
2. **Pick up where you left off** — tiles in a row (`repeat(auto-fit, minmax(205px,1fr))`, gap 12). Each tile: a grey kicker, a bold one-line title, a grey detail line, and a footer with the action on the right:
   * "You started creating" **FX Spot deal** — "Access Bank Plc · USD 1,250,000"; a slim lavender progress bar (tooltip "4 of 7 sections · 60% done") · **Continue** → New Deal.
   * "You started a draft" **Batch upload** — "Treasury Bills · 24 rows checked"; progress · **Continue** → New Batch.
   * "Sarah Ojomo assigned you" **Reconcile USD nostro breaks** — "3 unmatched items · Citibank New York"; "25 min ago" · **Pick up** → green "✓ Picked up".
   * "Chinedu Okafor assigned you" **Review Zenith Bank limit increase** — same.
3. **Needs your attention** — title + count, and on the right "View all N ⌄" / "Show less" (and the filter chip when filtering). One card with the **first 6** items, 46px rows split by hairlines: a 7px dot in the kind’s hue, the title (500) + grey ref, a grey meta line ("Ngozi Okafor · Middle Office Auth. → BO Input", or the compact amount), the status in coloured text on the right, and a text action. Urgency order: SLA breached → at risk → due today → returned → assigned → other approvals.
   * approvals — "Breached 25 min ago" (red) / "38 min left" (amber at risk, grey otherwise) · **Review** → the approver’s review (`/workflow/deals/<ref>`, `/workflow/batch-deals/<ref>`); settlement items toast.
   * due today — "By 12:00" (amber; "Missed 12:00" red once past) · **Settle** marks it settled (toast; it leaves the list and the count).
   * returned — "Returned" (grey) · **Fix** opens the item (or All Deals).
   * assigned — "New" (lavender) · **Pick up** → "In progress" (green) and a ✓.
   * nothing left → "Nothing here — you’re all caught up."
   Under 760px the meta line is hidden. Approvals come from the live deal and batch stores plus the sample settlement queue; SLA minutes, settlements and assignments are sample data.
4. **How the business is doing** — title with a **Today | This week | This month** switch; three cards (`repeat(auto-fit, minmax(280px,1fr))`, gap 12), each a small grey title (with a coloured text note on the right), a 24px figure, one visual and a short legend:
   * **Outstanding exposure** — the naira total of open deals; a 96px **donut** (lavender / blue / peach, small gaps, "18 deals" inside) beside **Money market**, **Fixed income**, **FX & derivatives** with share % and compact amount. Computed from the deals; it doesn’t change with the period.
   * **Throughput & SLA** — note "+3.5% vs target" (green; amber when under); "98.5% on time"; a row of **40 mint ticks** filled to the rate with a dark marker at the 95% target; Processed (+N vs yesterday), Avg turnaround, SLA breaches.
   * **Income & yield** — note "+₦6.2M vs yesterday" (green; red "−" when down); the total; a slim **stacked pastel bar** (Interest income, Trading gains, Fees & commissions) with the three rows (share, amount); "Monthly target" with a slim bar and "62%".

### 10.2 Activity

The standard Activity icon and side panel (§6.7A), here with **the user’s own feed** only (signed in, approved a deal, started a draft, a deal returned to them, tasks assigned to them, messages — a message’s text shows as the quoted note), no sample follow-ups (`RecordActivity seeded={false}`).
* **New activity**: entries marked `fresh` put a **small red count on the Activity icon** (17px red circle, white number, ringed in the page colour, top-right of the icon) — e.g. **3** for two new assignments and a new message.
* Opening the panel clears the count, and **the first time** those entries are shown they’re highlighted: a lavender rounded background, a larger purple dot and the person’s name in purple. Once seen, the count doesn’t come back for that page (until reload).

---

## 11. Standard page anatomy: List → Form → Details

Every Static Data record type follows the same three pages. Build these once as patterns; each module section then lists only what is specific to it.

### 11.1 List page

* `PageHeader` (title, muted subtitle text, primary **"+ New …"** button with a `Plus`) → `Panel` containing `TableToolbar` + `DataTable` (pageSize 10, row click → details, the name/ID cell is a `cell-link`, the last column is the kebab `Menu`).
* Modules that can pull records swap the "New" button for a **38px outline `+` icon button** (tooltip "New <thing>") beside a primary pull action: Account "Pull Account ▾", Country "Pull", Legal Entity "Pull Legal Entity".
* Multi-table categories wrap the page in `GroupSection` (tabs row).
* Empty states: *no records* (`EmptyState` with the category icon, "No <things> yet", a hint, and a "New …" button) vs *no matches* (`SearchX`, "No matching <things>", "Try a different search term or clear the filters.").

### 11.2 Form page (`/new`, `/:id/edit`)

* `PageHeader` with `backTo` (the list for new; the record for edit) and title "New <thing>" / "Edit <key>". The balanced-layout toggle sits in the header actions (§7.8). When the form is shown in place from a view page's "+", `onBack` / Cancel return to that record instead.
* Optional awaiting-approval callout, then `FormLayout` with `FormSection`s and the footer note "Fields marked * are required".
* Buttons: **Cancel** (outline) + **Submit for approval** (primary, `Send` icon) — or **Save** where there is no approval.
* Pages **remount per record** (`key={id ?? 'new'}`), so state never leaks.
* A missing record shows a `Panel` with `EmptyState` (`SearchX`): "<Thing> not found — It may have been recycled. Go back to the list to pick another."
* Validation: errors are computed live but shown only after a field is touched or the form is submitted. Submitting an invalid form saves nothing.

### 11.3 Record pages without a mini list

Used by **Additional Information**, **Contact** and the **Domain Data change details**: records that are mostly reached from another record or a log, so they step through siblings with `RecordNav` instead of a mini list.

```
┌ PageHeader: ← Contact    [☰ All contacts ▾] ‹ 3 of 14 ›         [actions] [⟲] ┐
├ ApprovalBanner (when pending / rejected)                                     ┤
├ RecordHero  [icon] Name                                          ● Active    ┤
├ FactCards   [ … ] [ … ] [ … ] [ … ]                                          ┤
├ SectionNav  Contact Association · Contact Identity · …                       ┤
├ DetailSection cards (stacked, full width)                                    ┤
└──────────────────────────────────────────────────────────────────────────────┘
```

* `PageHeader` (`backTo` the list, title = the type name, subtitle = `RecordNav`, actions = the page's buttons; the Activity button `⟲` follows them, §6.7A) → `ApprovalBanner` → `.detail-body` (flex column gap 20; `key={record.id}`) with `RecordHero` → plain `FactCards` → `SectionNav` (auto) → the `DetailSection` cards.
* A `RecordPicker` drawer (left) lets users jump between siblings. There's no slide-out for viewing a record — it's always a normal page. The record's history is in the Activity side panel.

### 11.4 Details page — master/detail

The standard view page. Used by **Account (§12A), Country, Currency, Currency Pair, Holiday Calendar, Legal Entity and Trading Book**, by **All Deals** and **Batch Deals** (§18C, §18D) and by the Administration views (§19). The shared classes live in `CountryPages.css` (`.country-split`, `.country-mini`, `.country-main`, `.country-edit`, `.country-edit-extra`, `.country-danger`); Account has its own `.acct-*` copies with the same 280px split.

```
┌ PageHeader: ← Country (+)                       [Edit] [Deactivate] [⟲] ┐
├──────────────────────┬──────────────────────────────────────────────────┤
│ Mini list (280px,    │ ApprovalBanner                                   │
│ sticky)              │ RecordHero                                       │
│ [Search countries…]  │ FactCards with icons ×4                          │
│ ▌Nigeria   NG        │ DetailSection cards                              │
│  United States  US   │ Additional information (AttributeGrid)           │
│  …                   │ ┌ ─ ─ Recycle this country ─ ─ [Recycle country] ┐│
└──────────────────────┴──────────────────────────────────────────────────┘
   ⟲ = Activity button → the Activity side panel (§6.7A) slides in from the right
```

*Header*
* Title = the type name inside `.page-header__title-combo`, followed (view mode only) by the dashed **"+"** (§6.3). For Country, Currency, Pair, Calendar and Trading Book it is a ghost `IconButton` ("New country" / "New currency" / "New currency pair" / "New calendar" / "New trading book") that renders that module's **create form in place** (no URL change; the form's back arrow and Cancel return to the record). Account and Legal Entity use a `Menu` for the "+" (pull options plus **Create from scratch** — muted, hint "Enter every detail manually").
* Actions = small buttons (`.btn--sm`, group gap 8): view mode **Edit** (primary, `Pencil` 14) + module extras such as **Deactivate** (neutral, `Power` 14; shown for Active or pending records). Both are disabled while pending, with title "A change is waiting for approval". Edit mode: **Cancel** (neutral) / **Save** (primary) only. No ⋯ menu (deals add one, §18C.5). The **Activity button** comes last, after the action buttons (added by `PageHeader`).

*Body:* `.country-split` = grid `280px minmax(0,1fr)`, gap 20, `align-items: start` (one column under 1100px).
* **Left mini list** `.country-mini`: white, radius 14, no border, sticky `top: 80px`, max-height `calc(100vh − 100px)`. Search strip: padding 12, bottom hairline, `SearchField` 32px / 13px. List: hidden scrollbar; rows `.picker__item` with padding `7px 14px`, gap 1, title 12.5px (one line, ellipsis, optional 16px flag), subtitle 11.5px tabular muted; the current row is purple-50 with a 3px purple left bar and purple text; hover `#faf9fc`. Clicking a row opens that record (and leaves edit/create mode; the Activity panel stays open and shows the new record). No-match line "No <things> match “q”." (padding 16, 12.5px muted). Under 1100px it becomes static with max-height 320px.
* **Right column** `.country-main` (flex column, gap 14, keyed by record id), top to bottom:
  1. `ApprovalBanner` ("Edit and resubmit" switches to inline edit);
  2. `RecordHero`;
  3. **icon `FactCards`** (§6.7);
  4. the module's `DetailSection` cards — **Additional information always as an `AttributeGrid`** (four boxes per row);
  5. `UsedByList` (Holiday Calendar only);
  6. the bottom **recycle strip** `.country-danger`: `margin-top 40px`, padding `14px 18px`, 1px **dashed `#f0b4b4`** border, radius 12 — a bold 13.5px "Recycle this <thing>" over 12.5px muted "Recycles the <thing>. This can’t be undone.", and a small `.btn--sm-danger` **"Recycle <thing>"** (`Trash2` 14). **This strip is the only place Recycle appears on view pages** (the action hooks are called with `allowDelete: false`).
  * The record's history is **not** a card here: `RecordActivity` puts it in the Activity side panel (§6.7A).
* **Inline edit** (the only way to edit from a view page — there is never a separate edit page from here): Edit keeps the URL. The hero, fact cards, detail cards and recycle strip hide, and one compact `DetailSection` "**Edit <thing>**" — "Change what you need, then save." (padding `14px 22px 6px`, title 14.5px) — shows `.country-edit` in place of the details box: a 2-column grid (gap `10px 20px`; one column ≤640px) with compact fields (labels 12px, inputs 32px / 12.5px, lookup `+`/`×` 24px). Optional `.country-edit-extra` blocks follow (a hairline, a 12px uppercase muted heading such as "ADDITIONAL INFORMATION", and a compact `KeyValueEditor` with 32px inputs). The Recycle strip stays at the bottom. Save with no differences → toast "No changes to submit"; otherwise `submitEdit` → the same toast as the full form (e.g. "Changes to “<name>” submitted for approval"), back to view mode where the banner shows "Changes pending approval".
* There is no `RecordNav`, `RecordPicker`, `SectionNav` or side column.
* The list row-menu **Edit** still opens the `/edit` form page; the view's **Edit** edits in place.


---

## 12. Static Data → Account

Base route `/static-data/account/accounts` (routes `/new`, `/:id`, `/:id/edit`). Single table. Wrapper `.acct-page` (flex column, gap 14, max-width 1800). Approval (maker-checker): yes for create, edit and deactivate; **pulled accounts arrive live**.

**Screens.** `AccountsListPage`, `AccountDetailsPage` and `AccountFormPage` render the screens in `src/pages/AccountPagesV1.jsx` (`AccountListV1`, `AccountDetailsV1`, `AccountFormV1` — §12A), all on `accountsStore`. **Processing Organization is not shown anywhere** in the module — not in the table, the view, the forms, the search or the export; the stored value stays `ALL`.

**Account record fields** (`data/accounts.js`): `id`, `accountId` (`ACC` + 8 digits, generated), `number` (6–20 digits, unique), `name`, `accountType` (a value of the `accountType` domain), `currency`, `legalEntityId`, `branch`, `coreBankingNo`, `externalRef`, `effectiveDate`, `multicurrency`, `defaultCharge`, `portfolioManaged` (booleans), `attributes` (`[{id,name,value}]`), `customerId` (set when pulled), plus older Account Definition fields that are stored but not shown (`processingOrg` — always `ALL`, `role`, `glAccount`, `interfaceOrder`, `parentId`, `endOfYearAccount`, `lastClosingDate`, `comment`, `checkBalance`/`frequency`/`day`/`rule`/`dateRoll`, `activeFrom`, `activeTo`, `accountSubtype`, `lifecycle` Enabled/Disabled, `interestBearing`, `billing`, `statement`), `createdBy`, and the approval-store fields (`status`, `pending`, `activity`, `createdAt`, `updatedAt`). Change-history labels exist for all of them (e.g. Branch, Core banking acct. no., Multicurrency account, Default charge account, Portfolio managed account, Effective date; booleans display Yes/No). Branches: **Head Office - MWML, Lagos Island Branch, Abuja Branch, Port Harcourt Branch**.

**Status shown to users.** `accountStatus(a)`: Pending approval / Rejected win; a deactivated record reads Disabled; otherwise the Enabled/Disabled `lifecycle`. The screens relabel Enabled → **Active** and Disabled → **Inactive**, so users see **Active / Inactive / Pending approval / Rejected**.

### 12A. Account screens

#### 12A.1 List (`AccountListV1`)
* **PageHeader**: title **"Account"**, subtitle "Accounts with their number, branch, type, currency and legal entity." Actions, left to right: a **38px outline icon button `+`** (`Plus` 18px, tooltip/aria "New account") → `/new`; then the primary **"Pull Account ▾"** button (§12A.2). There is no labelled "New account" button.
* **Toolbar** (`TableToolbar`): search "Search number, name, branch or legal entity…" (matches number, name, branch, legal-entity short name); filters **Type: All**, **Ccy: All**, **Status: All** (Active / Inactive / Pending approval / Rejected); icon **Export** → `accounts.csv` (Number, Name, Branch, Type, Ccy, Legal entity, Status) with toast "Exported N accounts".
* **Table** (`DataTable`, `compact`, pageSize 10, row click → view page). Columns: **S/N**, **Number** (purple bold tabular), **Name** (may wrap), **Branch** (may wrap), **Type**, **Ccy** (code chip), **Legal Entity** (short name), **Status** (`StatusPill`), and the actions column. Number → Status are sortable. The **actions column header is a `ColumnPicker` `+`** that shows/hides Name, Branch, Type, Ccy, Legal Entity and Status (S/N and Number are always shown).
* **Row ⋯ menu**: **View**, **Edit** (→ the `/edit` form page), **Deactivate** (reason modal, §7.2). **No Recycle** in the row menu — Recycle is only at the bottom of the view page.
* Pagination: compact style (`‹ 1 2 … 10 ›`) with the rows-per-page dropdown.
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
  5. `DetailSection` **"Additional information"** — "Extra facts kept against the account." — an `AttributeGrid` (four boxes per row, name over value).
  6. At the very bottom (`margin-top: 40px`) the **recycle strip** (`.acct-danger`): "**Recycle this account**" over "Recycles the account. This can’t be undone." and a small outlined red **"Recycle account"** button (`Trash2`) that opens the recycle reason modal. This is the **only** place Recycle appears for accounts.
  * The account's history is in the **Activity side panel** (header icon, §6.7A).

#### 12A.6 Inline edit on the view page
Clicking **Edit** keeps the same URL. The hero, fact cards, view cards and recycle strip are **hidden**; the right side shows a single compact `DetailSection` **"Edit account"** (padding `14px 22px 6px`, title 14.5px) containing `.acct-edit` — a **two-column** grid (gap `10px 20px`; one column under 640px) with compact inputs (labels 12px, inputs 32px high / 12.5px, lookup `+`/`×` buttons 24px). Order, row by row:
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

Balanced layout: Account Details | Entity & Branch side by side (headers hidden), then Account Options and Additional information full width below. Validation messages: "Enter the account number." / "Use 6–20 digits." / "<n> already exists" / "Enter the account name." / "Choose an account type." / "Choose the legal entity." / "Choose a currency." / "Choose a branch." / "Enter the effective date." / "Give every attribute a name and a value, or remove it." Submit: new → `submitCreate` (with the stored defaults — processingOrg/role `ALL` etc. — and `activeFrom` = effective date) → success dialog "<number> was submitted for approval. A second user must approve it before it takes effect."; edit → no changes → toast "No changes to submit", otherwise `submitEdit` → toast "Changes to <number> submitted for approval" → record.

---

## 13. Static Data → Country

Base `/static-data/countries/country-configuration`. Wrapper `.country-page`. Approval: yes for hand-made creates, edits and deactivations; **pulled countries arrive live** (no approval). The list is the `CountriesTable` component embedded in `CountryListPage` (no `GroupSection` tab row). Country fields: `iso2`, `name`, `timeZone`, `currency`, `effectiveFrom`, `effectiveTo`, `addressFormat`, `attributes [{key,value}]`, `usage {legalEntities, accounts}` + approval fields. (Countries have **no ISO numeric code and no default holiday calendar**.)

### 13.1 List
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
**Master/detail (§11.4).** Mini rows = flag + name, subtitle ISO code; search "Search countries…". "+" = `IconButton` "New country" (form in place). Header extra: **Deactivate** (neutral, `Power`; shown when Active or pending; plain `ConfirmDialog`, no reason). Hero: flag tile (30px), title = name, subtitle = Region attribute, status, highlights: effective note ("In effect for 6 years") and "Local time hh:mm". Icon FactCards: **Currency** (`Coins`, purple) · **Time zone** (offset, `Clock`, blue) · **Effective from** (`CalendarClock`, green) · **Last updated** (`History`, amber). Cards: **Basic details** ("Identification, regional settings and validity." — ISO code, Name, Time zone "label — city", Default currency "NGN — Nigerian Naira", Effective from, Effective to), **Linked reference data** (one `LinkTile`: Default currency "NGN · Nigerian Naira", meta "T+2 · ACT/365"), **Address format** (SWIFT preview, sample "12 Marina Road"/"101241"), **Attributes** — an `AttributeGrid` ("No attributes recorded."), then the strip "Recycle this country". **There is no "Used by" section.** History is in the Activity side panel. Banner deactivate note: "Effective To becomes <date> and the country will be hidden from pick-lists." Inline edit fields: ISO Code (read-only) | Name\*, Time Zone\* | Default Currency\*, Effective From\* | Effective To\*, then ADDITIONAL INFORMATION ("e.g. Region" / "e.g. West Africa"). Address format is not editable inline (use the full form).

### 13.5 Pull countries (`components/PullCountriesModal.jsx`)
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
**Master/detail (§11.4).** Mini rows flag + code, subtitle name; search "Search ISO code or name…". "+" = "New currency". Header extra **Deactivate** (Active or pending). Hero (flag, tag = ISO code, title = name, subtitle "Country › Financial centre") without highlights. Icon FactCards: **Type** (`BarChart3`, purple) · **Spot days** (`CalendarDays`, blue) · **Decimals** (`Coins`, green) · **Last updated** (`History`, amber). Cards: **Identity** (ISO code, ISO numeric code, Name, Country "NG — Nigeria"), **Settlement conventions** (Spot days, Day count, Rounding, Reference index, Tenor), **Precision** (Decimals, Rate decimals, sample amount "1,234,567.89 USD", sample rate), **Trading hours** (Time zone offset, Financial center, cut-offs with offset), **Classification** (Currency type, Active / Reporting / Risk Yes-No chips, External system code, Comment), **Additional information** (an `AttributeGrid`; "No attributes recorded."), **Linked reference data** (Country tile only, meta = region); then the strip "Recycle this currency". **There is no "Used by" section and no "Currency pairs for <code>" table** on a currency's page (the pairs live in Currency Pairs). History is in the Activity side panel. Banner deactivate note "Active becomes No and it will be hidden from pick-lists for new deals." Inline edit: ISO Code (read-only), ISO Numeric Code\*, Country\*, Spot Days\*, Rounding\*, Day Count\*, External System Code, Decimals\*, Rate Decimals\*, Ref. Index\*, Tenor\*, Time Zone\*, Settlement / Trading Cut-off, Currency Type\*, Financial Center, toggles Risk / Reporting / Active, then a Comment textarea, then ADDITIONAL INFORMATION.

Deactivate: "Deactivate USD?" — "USD will be set to Active = No and hidden from pick-lists for new deals. Existing deals and positions keep it. A second user must approve this first." Recycle is blocked while pairs, open positions or legal entities use it ("USD can’t be recycled" — "It’s still used by N currency pairs, M open positions and K legal entities. Deactivate it instead — it stays on existing records but can’t be picked for new ones."); otherwise "Recycle currency?" → "USD recycled".

### 14.4 Currency Pairs — list
Title **"Currency Pairs"**, subtitle "How each currency pair is quoted, settled and risk-flagged. Each pair exists in both directions; one is the position reference.", **"+ New currency pair"**. Search "Search currency pair, e.g. EUR/USD…" (`?ccy=` pre-fills it). Filters **Base**, **Quote**. Table (compact, pageSize 10): **S/N**, **Base** and **Quote** (16px flag + "USD-US Dollar"), **Spot Days** ("T+2", centred), **Point Value** (right), **Status**, actions. Row menu: View, Edit, Deactivate (Active or pending), Recycle. Export `currency-pairs.csv` (Base, Quote, Spot days, Point value, Rate type, Basis point, Rate reduction tolerance (%), Rate increase tolerance (%), Amount tolerance round-up/-down, Effective date, Status) → "Exported N currency pairs". Empty: `ArrowRightLeft` "No currency pairs yet" / "Set up a currency pair to start quoting and settling it." + New currency pair; no matches "No matching currency pairs".

(`PairsTable` still accepts a `currency` prop for a scoped "Currency pairs for USD" panel, but no page mounts it any more.)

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
**Master/detail (§11.4).** Mini rows "USD/EUR" + "T+2", search "Search currency pair, e.g. EUR/USD…"; "+" = "New currency pair"; header extra **Deactivate**. Icon FactCards: **Spot days** (`CalendarClock`, blue) · **Rate type** (`Hash`, purple) · **Point value** (`ArrowLeftRight`, green) · **Last updated** (`History`, amber). Cards: **Quoting** (Spot days, Point value, Rate type, Basis point, Sample rate "1 USD = 0.9234 EUR"), **Tolerances**, **Validity** (Effective date), **Additional information** (`AttributeGrid`), **Linked records** (base and quote currency tiles, meta = day count); strip "Recycle this currency pair"; history in the Activity side panel. Inline edit shows Base/Quote read-only ("USD — US Dollar") plus every quoting, tolerance and validity field and ADDITIONAL INFORMATION.

Deactivate: "<pair> will be hidden from pick-lists for new deals. Existing deals keep it. A second user must approve this first." Recycle: "Recycle currency pair?" — "USD/EUR will be recycled. This can’t be undone."

---

## 15. Static Data → Holiday Calendar

Base `/static-data/holiday-calendar/holiday-calendars`. Wrapper `.holiday-page`. Approval: yes; **every approved change bumps the version** (v1, v2…).

### 15.1 List
Title **"Holiday Calendar"**, subtitle "Define and manage holiday calendars used in the Treasury application.", **"+ New calendar"** (gated by `CAN_EDIT_CALENDARS`). Search "Search by calendar code, name or country…"; filters **Country** and **Currency**. Columns (compact): **Calendar ISO Code** (flag + purple code), Name, **Country** (the financial centre's country), Currency (code chip, or "—"), **Generic Dates** (count, right), **Specific Dates** (count, right), **Version** ("v4" — the calendar's own revision number), Status, actions (**View, Edit, Recycle** — no deactivate). **There is no Non-Business Days column** (a calendar's non-business days show on its own page). Export `holiday-calendars.csv` (Calendar ISO code, Name, Country, Currency, Generic dates, Specific dates, Version, Status — no non-business days) → "Exported N calendars".

### 15.2 Form (single page)
* **Calendar details**: ISO Code (required select of 20 financial centres "NGLAG — Nigeria (Lagos)", `· in use` on taken ones; fixed on edit; choosing one pre-fills Name "<Country> Holiday Calendar" and Currency), Name (required), Currency (optional, "— None —"), Version (read-only; edits show it becoming N+1), Description.
* **Non-Business Days \***: seven day checkboxes Monday…Sunday as bordered chips (checked = purple tint); default Sat+Sun; an info callout "Unchecked days are standard business days. Only ticked days are treated as recurring non-business days for this calendar." Submitting with none ticked shows a confirm "No non-business days selected. This is only valid for markets that run every day (e.g. 24/7). Continue?".
* **Generic Dates** (a foldable pane): recurring holidays. An add-row — Day, Month, Generic Holiday Name, From Year, To Year (blank = every year; 1990–2100; from ≤ to) + **Add** — validates ("Enter a day between 1 and N.", "Enter the holiday name.", "…is already in the list.") and Enter adds. A list (Date | Name editable inline | Applies "Every year"/"From 2026"/"2026–2030" | row `⋯` View/Recycle). A **Set Range** popover (top-right): pick one holiday from a catalogue (common + per-country: Democracy Day, Independence Day…), From/To year (≤ 30 years), **Generate**, tick the per-year rows, **Add Selected** or **Add All** (adds one rule covering the range).
* **Specific Dates** (foldable): one-off dates — Date, Holiday Name / Comment, **Working day** checkbox, **Add Date**; helper text switches between "This date will be an individual holiday (closed)…" and "…a working day, even if it would normally be closed."; list with inline name, working-day checkbox (labelled Holiday/Working day), `⋯` menu (View/Recycle); footer info callout explaining Working day.

Business logic (`isBusinessDay`): a specific date overrides everything; otherwise weekly non-business days and generic dates (within their year range) close the day. `spotDates()` computes trade date and spot date N business days later; `nextHoliday()` finds the next closure.

Buttons: Cancel / **Submit for approval** (no icon). Toast: "Changes to “NGLAG” submitted for approval — version 2". Balanced layout: Calendar details split into two columns (Description stretches), Non-Business Days and the date panes full width.

### 15.3 Details
**Master/detail (§11.4).** Mini rows flag + name, subtitle code; search "Search code or name…". "+" ("New calendar") and **Edit** only when `CAN_EDIT_CALENDARS`; there is no Deactivate. Hero (flag, tag = code, title = name, subtitle "Nigeria (Lagos) · NGN") without highlights. Icon FactCards: **Non-business days** (`CalendarDays`, blue) · **Generic dates** (`Tag`, purple) · **Specific dates** (`PartyPopper`, green) · **Last updated** (`History`, amber). Cards: **Basic details** (ISO code, name, currency "NGN — Nigerian Naira", version, description, non-business-day chips), **Generic dates** (table Date | Generic holiday name | Applies), **Specific dates** (table Date | Name/comment | Type "Working day — opened" / "Holiday — closed"); Used by; strip "Recycle this calendar" (with permission); history in the Activity side panel. Inline edit "Edit calendar": ISO Code (read-only), Name\*, Currency ("— None —"/ISO list), Version (read-only "vN"), Description, Non-Business Days checkboxes, **followed by the full Generic Dates and Specific Dates editors** inline. Save → "Changes to “NGLAG” submitted for approval — version N+1".
**Used by** lists **Legal entities** and **Trading books** (active records pointing at the calendar). Recycle is blocked while an active legal entity or trading book uses it: "NGLAG can’t be recycled" — "Can’t recycle NGLAG — it’s used by N legal entities and M trading books. Edit the calendar instead (a new version will be created)." with **Close** and **Edit calendar** (disabled while pending); otherwise "Recycle calendar?" — "“name” (NGLAG) will be recycled. This can’t be undone." → "“name” recycled".


---

## 16. Static Data → Legal Entity

**New / Edit, two-column layout (11 Nov 2026):** left — Short Name | Full Name; Parent | Country / Nationality; Holiday | Classification; Role(s) (full width). Right — Unique ID | Entered Date/Time; User | Status; Comment (text area, full width). Both columns end level. In the single-column layout Status and Comment stay in Basic Info.

Category tabs **Legal Entity | Additional Information | Contact** (`LegalEntitySection`). Wrapper `.le-page`. The **Legal Entity list page has no tab row** (plain `PageHeader`); the Additional Information and Contact list pages show the tab row so all three stay reachable. *Legal Entity Types live in Domain Data* (`legalEntityType`); the old standalone table and its routes redirect there. The type is picked as **Classification** and shown everywhere by its **category** (e.g. "Bank", "Customer", "Optimal", read from the domain value's comment).

**The entity's main screen is deliberately short:** identity, place in the hierarchy, classification, status and roles. Contact details are kept as **Contacts**, and identifiers (Swift BIC, Tax ID, RC No., BVN…) as **Additional information**.

**Entity record fields** (`data/legalEntities.js`): `leId` — the **Unique ID**, **numbers only** (seeded `100001`, `100018`, … in steps of 17; new and pulled entities get `200001 + n × 13`), `shortName`, `fullName`, `typeCode` (Classification), `roles`, `parentId`, `countryOfResidence` (Country / Nationality), `calendar` (Holiday), `lifecycle` (Enabled/Pending/Disabled), `activeFrom`, `effectiveTo`, `externalRef`, `comment`, `enteredAt`/`enteredBy`, plus core-banking facts kept on the record (`swiftBic`, `title`, `routingNumber`, `portfolioType`, `email`, `branch`, `mailDeliveryBranch`, `customerPhoneNo`, `bvn`, `customerNumber`, `city`, `taxIdNumber`, `rcNumber`, `nationality`, `countryOfRisk`, `industry`, `correspondenceLanguage`, `address`, `cscsAccountNumber`, `salutation`), and `ids`, `sections`, `usage`, `personal`, `anonymized`.

### 16.1 Legal Entity — list
Title **"Legal Entity"**, subtitle "Every organisation Egora trades with: booking entities, counterparties, brokers, custodians and issuers." Header actions: a **38px outline icon `+`** ("New legal entity", gated by `CAN_MANAGE_ENTITIES`) → `/new`, then the primary **"Pull Legal Entity"** (`Download`) → §16.7. Search "Search short or full name…" — **prefix match** on short or full name (no-match text "Names are matched from the start — try the first letters, or clear the filters."). Filters **Role** (25 roles), **Status** (Enabled / Pending / Disabled), **Country** ("NG – Nigeria", from Country / Nationality). Columns (compact, pageSize 10): **S/N**, **Unique ID** (tabular, sortable — **comes before Name**), **Name** (full name, bold purple, may wrap), **Classification** (type category), **Country** (18px flag + ISO code), **Status**, actions. Row menu: View, Edit, **Enable/Disable** (submits a lifecycle edit for approval), **Recycle**, **Anonymize** (danger). Export `legal-entities.csv` (Unique ID, Name, Short Name, Classification, Role, Country, Status) → "Exported N legal entities". Empty: `Building2` "No legal entities yet" / "Add the first entity to start booking trades." + New legal entity.

Row-action rules:
* The last active Processing Org can't be disabled or recycled ("At least one Processing Org must stay active." in a warning modal).
* Recycle is blocked while the entity is referenced: "<SHORT> can’t be recycled" / "Can’t recycle <SHORT> — referenced by trades, books, SSIs, agreements or accounts." with counts (Trades, Trading books, Child entities, SSIs, Accounts, Agreements, Attributes, Related-entity links) and **"Disable instead"**. Otherwise "Recycle legal entity?" — "“SHORT” (Full name) will be recycled. This can’t be undone." → "“SHORT” recycled".
* **Anonymize** needs a 6-digit "Two-factor code" and is irreversible ("Personal data is redacted; trade history is kept through an anonymised token."); anonymised entities are read-only.

### 16.2 Entity status
`entityStatus`: Rejected, else *Pending* for a not-yet-approved create, else the entity's own `lifecycle` (Enabled / Pending / Disabled). Details callouts: Pending → warning "Pending — Onboarding / compliance review — trade entry allowed with a warning"; Disabled → danger "Disabled — Blocked from new trade entry — historical trades kept"; Anonymised → info "Personal data was redacted under GDPR. Trade history is kept under an anonymised token, and the action is permanently logged."

### 16.3 Legal Entity — form
Title "New legal entity" / "Edit legal entity", balanced-layout toggle (`useWideLayout`), **Cancel** (unsaved-changes guard, save label "Submit for approval") + **Submit for approval** (`Send`). Awaiting-approval callout "A change is already waiting for approval" when pending. Anonymised entities show "Anonymised entities are read-only".

**Basic Info** (one section), fields in order:
* **Short Name\*** ("e.g. GLOBEX"; ≤ 32, unique case-insensitively; "Enter a short name." / "Keep it to 32 characters or fewer." / "<x> already exists"), **Full Name** ("e.g. Globex Corporation");
* [rename warning callout "Renaming a short name — This renames X everywhere in Egora. External interfaces (ETL, middleware) must be updated manually — integration teams will be flagged."];
* **Parent** (lookup `entity`, "No parent"; can't create a loop — "That entity sits below this one — choose another parent."), **Country / Nationality** (lookup `country`), **Holiday** (lookup `holidays`), **Classification\*** (lookup `entityType`, "Select a classification"; "Choose a classification."), **Status** (read-only: "Pending" for a new entity, else the lifecycle — changed with Enable / Disable);
* **Role(s)\*** (full width, multi-lookup `role`, "Add roles"; "Select at least one role"; removing a role in use is blocked with the reason, e.g. "it is the last active Processing Org");
* **Comment** (full width, textarea 3, ≤ 255, "Anything other users should know").

**Audit** (Optional, "Filled in automatically."): **Unique ID** ("Generated on first save", or the number), **Entered Date/Time**, **User** — all read-only.

**Additional information** (Optional, not foldable; "Any extra facts you want to keep, e.g. BIC_CODE or TAX_ID."): a `KeyValueEditor` ("e.g. BIC_CODE" / "e.g. GLOBUS33XXX"); "Give every attribute a name."

Balanced layout: Basic Info | Audit side by side; Additional information and Contact full width below. A new entity is created with `lifecycle: 'Pending'` and `activeFrom` = today. Submit → create → success "<SHORT> was submitted for approval. New entities start as Pending until a second user approves them."; edit → "No changes to submit" or "Changes to “SHORT” submitted for approval" (rename: "“X” renamed — changes submitted for approval. Integration teams will be flagged.").

**Create page only — a jump bar and inline contacts.** At the top of the form card a sticky `SectionNav variant="form"` ("Legal entity sections") offers **Basic Information · Additional Information · Contact** (anchors `le-basic`, `le-ai`, `le-contact`); a red `!` appears on an item when a submit/save attempt left an error in that section. After Additional information comes **Contact** ("People or teams to reach at this entity, or another one.") — an inline multi-record section: a compact read-only table of contacts already added (with a `×` remove each) and an **"+ Add Contact"** dashed button that reveals a draft: Legal Entity (lookup; "<short name> (this entity)"), Contact ID ("Auto-generated on save"), **Product\***, **Contact Type\*** (from the `contactType` domain), Effective From, Effective To, Static Data Filter (full width, optional), Last Name ("e.g. Smith — or a team name"), First Name, Title (full), Address (textarea), City, State, Zip Code, Country, Phone ("+44 20 7946 0100"), E-Mail, Comment — and **Cancel / Save**. Validation: product and contact type required; "Enter a first or last name — a team can be entered as a last name only."; phone 6–15 digits international; valid e-mail; Effective To not in the past and not before From. **No Role, Processing Organization, Fax, Telex or Swift.**

On Submit, the entity is created first; then every added Contact and the attribute pairs are saved on the new entity. **Known limit:** these child records are saved immediately even though the entity itself is still Pending approval. The edit page has no jump bar and no inline Contact section.

### 16.4 Legal Entity — details
**Master/detail (§11.4).** Mini rows short name / full name, search "Search short or full name…". The "+" is a **menu** ("New legal entity"): **Pull legal entity** (`Download`) → §16.7, **Create from scratch** (`Pencil`, muted, hint "Enter every detail manually") → the entity form in place. Actions (with permission, not anonymised): **Edit**, **Disable / Enable** (submits for approval; disabled while pending or Rejected), **Anonymize** (`EyeOff`), then the Activity button.

Right column, top to bottom:
1. `ApprovalBanner`, then the status callouts (§16.2).
2. Icon FactCards: **Effective date** (`History`, blue) · **Classification** (`ShieldCheck`, purple) · **Entered** (`History`, green) · **Last updated** (`History`, amber).
3. **Basic Info** — "Who the entity is, where it sits and what it does. Contact details and identifiers are kept in Contact and Additional Information." — three per row: **Unique ID**, Short Name, Full Name, Parent (code chip link), Country / Nationality ("NG – Nigeria"), Holiday ("NGLAG — …"), Classification, Status, User, Entered Date/Time, **Role(s)** (wide, chips), Comment (wide); then an embedded **Hierarchy** tree (ancestors → this entity highlighted → children, links) with "Children inherit SSIs and configuration from the parent unless overridden."
4. **Additional information** (`AttributesPanel`, id `attributes`) — "Extra facts recorded for this entity." — a plain **`AttributeGrid`** of attribute / value boxes (four per row). There is no "Add New" here: pairs are **added and changed with Edit**.
5. **Contact** (`ContactsPanel`, id `contact`; §below).
6. **Account** (`EntityAccountsPanel`, id `accounts`) — the entity's accounts from the Account module (Account Number, Account Name, Currency, Type, Status), **read-only and not clickable** (§6.7).
7. The strip "Recycle this legal entity" (with permission). History is in the Activity side panel.

**Inline edit** ("Edit legal entity" — "Change what you need, then save."): **Unique ID** (read-only), Short Name\*, Full Name, Parent, Country / Nationality, Holiday, Classification\*, Status (read-only), User (read-only), Entered Date/Time (read-only), Role(s)\* (full width), Comment (full width), then **ADDITIONAL INFORMATION** (`AttributesEditor`: a compact `KeyValueEditor` with "+ Add attribute" and per-row remove). Fully empty rows are dropped on save; a value without a name → "Give every attribute a name." While editing, the Contact and Account panels stay visible below. Save → "No changes to submit", a toast "Additional information for “SHORT” saved" when only the pairs changed, or "Changes to “SHORT” submitted for approval".

**`ContactsPanel` (Contact)** — `Panel` "Contact" with a count, description "People and teams to reach at this entity.", header button **"+ Add New"** (outline; with permission) that swaps the table for a compact **inline form** (`.le-inline-form`, 4-column grid gap `12px 14px`, padding `4px 24px 22px`; 2 columns < 1100px, 1 column < 640px): **Product\***, **Contact Type\***, First Name, Last Name ("Or a team name"), Title, Static Data Filter ("Optional"), Phone, E-Mail, Address (2 columns), City, State, Zip Code, Country, Effective From, Effective To, Comment (2 columns), and **Cancel / Save Contact** → "<C…> saved for <SHORT>". The toolbar appears only when records exist ("Search contact ID, name or email…" + Contact Type filter). pageSize 5, compact. Columns: **Contact ID**, **Contact Name**, **Contact Type** (chip), **Product**, **Phone**, **E-Mail**, ⋯. Empty: `Contact` "No contacts yet" — "Add the first contact for <SHORT>." with Add New.

### 16.5 Additional Information
Base `/static-data/legal-entity/additional-information`. **No approval** — saves apply immediately and are logged on the entity's activity.

**List**: tab row; title "Additional Information", subtitle "Manage additional attributes and reference information associated with legal entities.", **"+ New Additional Information"**. Search "Search legal entity, type or value…". Filters **Role** (Any), **Processing Org** (Any), **Type**, **Legal Entity**. Columns (compact): **ID** (`A00012301` style link), **Legal Entity** (link), Role, Processing Organization, **Type** (code chip), **Value** (bold tabular), ⋯ (View Details, Edit, **Recycle** — "Recycle additional information?" … → "A… recycled").

**Form** ("New Additional Information" / "Edit A…"; balanced-layout toggle — Entity Association | Attribute Details side by side; Cancel + **Save**; unsaved-changes guard): section **Entity Association** (Legal Entity required — locked on edit or when opened `?from=`; Role `roleAll` required, limited to ALL + the entity's roles; Processing Organization `processingOrgAll` required, must hold the Processing Org role unless ALL) and **Attribute Details** (ID read-only/generated `A` + 8 digits, Attribute Group select [Identification/Tax/Regulatory/Operational, optional], Type lookup + "Define New Additional Information Type" link, Value). Value is checked against the type's **format**: Any text · Letters and digits only · Reference · ISO country code · BIC · SWIFT code · LEI (ISO 17442 checksum); some upper-case automatically. Duplicates (same entity+role+org+type+value) are rejected: "This exact attribute is already recorded as A…". Types registry: BIC_CODE, COUNTRY_CODE, SWIFT_CODE, TAX_ID, REGISTRATION_NO, LEI, LOCAL_CODE, ISIN_ISSUER_CODE (+ user-defined, flagged "proposed").

**Details** (§11.3 style): header "Additional Information" with the record ID as subtitle and actions [Back to Legal Entity] [Edit] [⋯] then the Activity button; hero (`Tags`, tag = ID, title "BIC_CODE · GLOBUS33XXX", highlights Role/Processing org/type), `FactCards` (Legal entity · Attribute type · Processing organization · Record ID), one "Additional Information Details" card; history in the Activity side panel. (This standalone module keeps Role and Processing Organization; on a legal entity's own page additional information is shown only as plain attribute/value boxes, §16.4.)

### 16.6 Contact
Base `/static-data/legal-entity/contact`. No approval.

**List**: title **"Contact Information"**, subtitle "Manage contact persons, departments, and communication details associated with legal entities.", **"+ New Contact"**. Search "Search contact ID, name or email…". Filters Legal Entity, Product (Any), Contact Type, Status (Active/Inactive). Columns (compact): Contact ID (`C001234`), Legal Entity, Product, Contact Type (chip), Last Name, First Name, Title, City, Country (flag), Phone, E-Mail, **Status** (computed — never stored: Active while today falls within Effective From/To), ⋯ (**View Contact, Edit Contact, Save As New, Recycle Contact** — "Recycle contact?" — "C… (name) will be recycled and removed from <SHORT>. This can’t be undone, and the removal stays in the entity’s activity." → "C… recycled").

**Form** ("New Contact" / "Edit Contact"; balanced-layout toggle — Contact Association + Effective Period | Contact Identity + Address Information, Communication Details full width; Cancel + **Save Contact**/**Save Changes**; unsaved-changes guard; `?copy=` shows an info callout "Copied from C… — This is a new contact with the same details. Saving creates a separate record and leaves C… untouched."): sections **Contact Association** (Legal Entity, **Product\***, **Contact Type\***, Static Data Filter), **Contact Identity** (Contact ID, First Name, Last Name, Title), **Address Information** (Address, City, State, Zip Code, Country), **Communication Details** (Phone, E-Mail, Comment), **Effective Period** (Effective From, Effective To). **Contacts have no Role, Processing Organization, Fax, Telex or Swift.** Same validation as §16.3.

**Details** (§11.3 style): hero (`User`, tag = ID, title = full name, subtitle "title · SHORT – Full name", city/flag line and chips Contact type / "Product: …", status, highlight "Effective dd/mm/yyyy → dd/mm/yyyy|open"), plain `FactCards` (Legal entity · Contact type · Product · Last updated), `SectionNav`, detail cards **Contact Association** (Legal Entity, Product, Contact Type, Static Data Filter) · **Contact Identity** (Contact ID, First/Last Name, Title) · **Address Information** · **Communication Details** (Phone, E-Mail, Comment) · **Effective Period** (Effective From, Effective To "Open-ended", Created by, Created); history in the Activity side panel; `RecordNav` scoped to the entity when opened `?from=`.

### 16.7 Pull Legal Entity (`components/PullEntityModal.jsx`)
`Modal` size **lg**, title **"Pull Legal Entity"**, description "Bring a legal entity in from core banking." It reads the **core legal-entity / counterparty registry** (`data/coreLegalEntities.js`). One row: **Legal entity code, name, SWIFT BIC, RC or BVN number** (placeholder "e.g. LEX00001 — Tab fills the best match") + **Search** (Enter works; Tab fills the best match's ID, or `LEX00001` when empty, and searches). 1 s loading panel "Searching for “…”" / "Fetching from core banking…". No match → "No legal entity in core banking matches “…”." Match → a `.pull-match` banner with a `UserCircle2` tile: full name over "LEX… · kind · email", chips kind (purple) / city / phone, `StatusPill` (Active / Dormant / Pending KYC). Footer Cancel + **"Pull for <Full name>"** ("Pull" before a match).

Pulling screen 2.6 s: "Legal entity for **<name>**", steps **Connecting to core banking** (0%), **Fetching customer profile** (30%), **Validating KYC details** (62%), **Saving to Legal Entity** (85%). Then the rich toast **"Legal entity pulled"** — "<Full name> added from core banking." (or "…refreshed from core banking.").

`entitiesStore.pull(customer)`: matched by `customerNumber === LEX id`. An existing entity is refreshed in place (`amend`, "Refreshed from core banking"; roles, type and status are kept). A new one is inserted live (no approval) with `typeCode` from core, roles `['Counterparty']`, lifecycle Dormant → Disabled / Pending KYC → Pending / else Enabled, `activeFrom` today, calendar = the country's first calendar, `ids.coreBanking` = LEX id, activity "Pulled from core banking".

---

## 17. Static Data → Trading Book

Base `/static-data/trading-books/trading-books`. Wrapper `.tb-page`. Built from `TRADING_BOOK_SPEC.md` (11 Nov 2026): **accounting books are folded into the trading book**. Deal → exactly one Trading Book → accounting book = **Financial Standard + Category** (a standard picked on the book, not something built). A book lists its **Products** and **Traders**, and attaches **posting rules** from Configuration › Rules (the rule holds the entries; no debit/credit accounts on the book). **Saving sends the book for approval** (maker-checker: `approval` = Approved | Pending approval; the maker can't approve their own save). IDs `TBK000125` descending, generated on save (new = highest + 1). Data `data/tradingBooks.js`; posting-rule attachments live in `data/rulesEngine.js` (`targetType: 'TRADING_BOOK'`, `tradingBookRules`, `setTradingBookRules`, `postingRulesFor`, `firesOn`).

**Fixed lists** (also in Domain Data as `financialStandard` / `accountingCategory`): Standard **IFRS (IFRS 9)** · **GAAP**. IFRS categories **Amortised Cost** (portfolio Held to Maturity, HTM), **Fair Value through OCI** (Available for Sale, AFS), **Fair Value through Profit or Loss** (Held for Trading, HFT); GAAP has one, **Fair Value** (HFT), auto-selected. Wording is always "fair value", never "mark-to-market". Products (`BOOK_PRODUCTS`) each carry a rule product class (FX Spot → Forex Spot, FGN Bonds / Treasury Bills / Eurobonds → Bonds, Repo → Borrowing & Lending…). Traders are system users (ids). Open question: the GAAP category name.

**Posting rule fit:** Account Rules whose product class is one of the book's products' classes and whose `bank_portfolio` condition (if any) matches the category's portfolio code. Only **Active** rules are offered; Pending ones are listed "Not offered until approved: …". Fires on = the rule's service as a deal event + data object ("Deal created · BONDCREATE").

### 17.1 List
Title **"Trading Books"**, subtitle "Every deal is booked into one trading book, and every trading book reports to one accounting book.", **"+ New trading book"**. Search "Search by book ID or name…". Filters **Financial Standard** (All / IFRS / GAAP), Business Activity, Legal Entity, Base Ccy, Status (Active / Inactive / Pending approval). Columns: S/N · Book ID (link) · Name · Business Activity · **Standard · Category** ("**IFRS** · Fair Value through OCI") · Legal Entity · Base Ccy · **Rules** (count) · Status (shows "Pending approval" while waiting). Excel export adds Financial Standard, Category, Products, Posting Rules, Trading Cut-off.

### 17.2 Form (New; the view's inline Edit uses the same fields)
No Book ID field. Footer "Fields marked * are required. Submit sends the book for approval." Buttons **Cancel · Save as draft · Submit** (`FormButtons`), the last two greyed out until every required field is valid. Save as draft stores the book with status **Draft** (not sent); a Draft's view has a **Submit** button.

Layout (balanced, two columns, no lines between them):
* **Left — Basic Info:** Name\* | Business Activity\*; Legal Entity\* | Parent Book; **Products\*** | **Traders\*** (`MultiSelectField`); Profit Sharing Type | Profit Sharing.
* **Right — Accounting & cut-off:** Financial Standard\* | Category\* (disabled "Choose a standard first"; GAAP auto-picks Fair Value); Status\* | Effective Date; Base Currency\* | Time Zone\*; **Trading Cut-off (end of day)\*** | **Holiday Calendars\*** (`MultiSelectField`). Both columns have four rows, so they end level.
* **Description** — the last field: a text area (max 255) across both columns, with no divider line above it.
* **Posting rules** (required — "Attach at least one posting rule."): the table (Posting rule · Reads · Fires on · Status · Edit / Remove) once a rule is attached, then a dashed **+ Attach rule** button (same style as + Add attribute). Blocked until standard, category and a product are chosen ("Choose the Financial Standard, Category and at least one Product first: they decide which rules fit."). Pop-up **Attach posting rule** / **Change posting rule**: one field Posting rule\*, then Reads and Fires on; none fit → "No active posting rules match this book's products and category yet. Create one in Configuration › Rules."; duplicate → "{code} is already attached to this book." On the view page the last rule can't be removed.
* **Additional information** (optional): just the dashed **+ Add attribute** (`KeyValueEditor`), as on Account and the other Static Data forms.
* No explanation box under Financial Standard / Category.

Changing standard / category / products drops attached rules that no longer fit. **Tab quick-fill** fills everything: IFRS + Amortised Cost or FVOCI, Investment – Securities, Products FGN Bonds + Treasury Bills, two traders, NGLAG, and attaches the first posting rule that fits. Seeded books each carry at least one active posting rule (plain "…POST" rules exist per product group).

Messages: "{Field} is required." · "A trading book with this name already exists." · "Pick at least one product." · "Pick at least one trader. Every trading book needs a trader." · "Pick at least one holiday calendar." · "Attach at least one posting rule." · "Pick a posting rule to attach." Submit → success **"Sent for approval"**; draft → toast "<name> (TBK…) saved as draft". The revaluation confirm still guards Base Currency / Time Zone / Cut-off on books with deals.

**`MultiSelectField`** (`components/MultiSelectField.jsx`): closed "Select products" (grey) or "N selected"; open = search, tick-box list (stays open), footer **Clear** / **Done**; under the field 12px chips for the first 5 picks with ×, then a "+N" chip that opens the list — all on **one line that scrolls sideways** (mouse wheel too; the right edge fades while more is hidden).

### 17.3 Details
Master/detail (§11.4): sticky searchable book list on the left. Header actions **Approve** (only on someone else's pending save), **Edit** (inline), **Deactivate / Activate**, Activity. Hero: Book ID chip (copy), name, "Reports under IFRS · Fair Value through OCI", status; amber line "Changes sent for approval by … · date." while pending. FactCards **Accounting book** · **Base currency** · **Deals** · **Posting rules attached**. Cards: **Basic Info** (Book ID, Name, Business Activity, Legal Entity, Parent Book, Status, Profit Sharing, Effective Date, Created By, Created, Description), **Accounting** (Standard, Category, Bank Portfolio, Valuation), **Who books here** (product and trader chips), **Posting rules** (table with + Attach rule / Edit / Remove — saved at once and sent for approval), **Valuation & cut-off**, **Additional information** (attribute boxes), then Recycle at the bottom. Inline Edit: "Edit trading book" (the same fields), Posting rules, Additional information; header Cancel · Save as draft · Submit.

Not yet done: deal capture still uses its own book list (spec §5: filter books by legal entity, product and trader).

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

## 18R. Configuration → Business Rules

*Replaces the earlier Rules Engine (13 Nov 2026). Built from the spec* EGORA_BUSINESS_RULES_SPEC.md *in our design.*

Screens ask a named **rule** a question (e.g. "Is this FX deal valid?") and get an answer plus a record of why. A **rule** holds **decisions** (When / If / Then, written with **vocabulary** terms), optionally one **decision table** (hit policy First / Unique / Priority / Collect, with a default row), **templates**, **tests** and **versions**. Every version change goes through maker–checker; approval makes it live.

* **Sidebar:** Configuration › **Business Rules** folds out into **Rules catalog · Use cases · Approvals** (waiting-count badge) **· Explain a result · Vocabulary · AI governance**. Base `/configuration/business-rules`; old `/configuration/rules/*` addresses open the catalog.
* **Demo users:** a small pill (initials, first name, role) at the top right of every Business Rules page switches between Pamela Ogochukwu (Rule author), Femi Adeyemi (Approver), Ngozi Bello (Compliance), a Viewer and Engineering. Maker ≠ checker and role checks use the spec's messages.
* **Feedback:** only *Sent for approval* uses the success pop-up (Not now / Review as approver). Every other success is a dismissible green bar at the top of the page; errors inside a pop-up show in a red box at the top of that pop-up.
* **Rules catalog** (`/`): count chip, **+ New rule** (pop-up, every field prefilled; **Rule key** is greyed out and follows the Rule name and Calling module: `<module's first word>.<name-in-dashes>`, made unique with -2…), four KPI tiles, search + Domain + Tier filters, a rules-only table grouped by domain (Rule + key, Module, Tier, Decisions, Live version, Evaluations 30d, Health chips, Owner, ⋯ View rule / Add decision / Rule summary).
* **Rule workspace** (`/rules/:key`, `?v=` version, `?tab=`, `?add=1`, `?d=` decision): a clean header (back, name, tier and version pills, meta line, the **Activity** icon and the demo-user pill; no action buttons), then a banner when one applies, the **version strip** (In progress / Pending approval → Live or Approved → Earlier versions), the tabs with a small "Viewing v4 · Draft" cue, and a **sticky action bar** at the bottom that stays in view while scrolling:
  * **Draft:** Remove · Discard changes · Save as template · Save decision · Run tests · **Submit for approval** (on other tabs: Run tests · Submit).
  * **Live, nothing open:** "Live v9 · a change goes into this version or a new one" + **Add decision** (asks where the change goes). **Live with a draft / a version with the approver:** Open draft / Open vN.
  * **Pending, author:** "Locked while with the approver" + Withdraw. **Pending, approver:** no bar; **Retired:** no bar.
  * **Banners:** the approver sees "v{n} is waiting for your approval" with **Review changes · Reject · Approve** (no Add decision); Review changes opens a **drawer** with the diff against live (Added / Changed / Removed in plain language with Was / Now, the decision table, tests and evidence) and its own Reject / Approve. The author of a pending version sees a quiet "Submitted for approval · locked" banner; a rejected draft shows a red "Rejected by … on … — reason" banner until it is resubmitted.
  * **Tests and tables for every rule** (13 Nov 2026): every rule can run tests, add tests, simulate and create a decision table, except while a version is with the approver (locked) or retired. On a live version, Run tests runs on live; Add test, Create decision table and Add row start the next version first (with the new-version alert) and open their pop-up there. Rules other than FX deal validation start with one passing test per decision or table row; tests compare Valid + reasons, or the rule's own outputs (e.g. Eligible / Haircut % / Debit and Credit account) + reasons; simulation replays 30 recent deals built from the terms the rule reads (FX deal validation keeps its recorded history).
  * **Layout** (13 Nov 2026): the tabs row stays fixed under the top bar while scrolling, and the decision list (left) and the right column stay fixed beside the editor (their own hidden scroll when long). The list has a **Decisions · n** group with a compact **+ Add ▾** in its header and a separate **Decision table** group; each row has a small kind icon (decision, template, AI referral, table) with quiet tags (coloured dots for new, edited, unsaved, no test). The right column is compact: a smaller assistant box, "Where it's used" showing three books then **Show all**, and the vocabulary showing five terms then **Show all n**.
  * **Run tests** opens Tests & simulation and runs each test in turn: Queued → Running (spinner and thin bar) → Passed ✓ or Failed ✕ (red outline on the row), with an overall progress bar; the KPIs update at the end.
  * **View a test** (18 Nov 2026): every test row's menu has **View** (then Edit and Remove in a draft); a Failed pill opens it too. A panel slides in from the right: Inputs; **Expected and actual** (a tick or a red cross per check: Valid, each output, Reasons); **What to change**, one numbered line per difference naming the decision and the condition that didn't hold with the deal's actual value (e.g. *"Tenor maximum · FX Forward" didn't add TENOR_ABOVE_MAX: tenor (days) is more than 540, but it is 400*), each with **Open decision**; **Why the rule answered this** (the decisions and rows that fired, with why). Footer Close · **Run again** · **Fix this** (draft only, 18 Nov 2026: opens the same test pop-up titled *Fix test*, with a red *Where the issue is* note on top, the expectations that differ marked *The rule answers …* and the inputs the failing conditions look at marked; its button reads **Save and run tests**). Tests can no longer be removed: the menu is View, and Edit in a draft. Superseded: *Fix test and run again* set the expectation automatically. `testReview()` in data/businessRules.js.
  * **Activity:** every rule keeps a log (created, versions, decisions added / edited / removed, table and test changes, submitted, opened for review, approved, rejected with the reason, withdrawn, rolled back, new live version) shown in the shared Activity side panel with who and when.
  Tabs:
  * **Decisions:** list with tags and **+ Add decision ▾** (New decision / From template / Decision-table row) · the **decision editor** · right column Rule assistant (Draft it → Understood / Not understood → Put it in the editor; never saves), Where it's used, Vocabulary for this rule. Footer: Remove · Discard · Save as template · Save decision · Submit for approval.
  * **The editor's If / Then** (17 Nov 2026) sits on a soft grey **configuration canvas** (faint dot grid, inset border). The decision's fields are Decision name, Effective from, Priority and Description; there is no Owner (the activity shows who made and changed it). There is no WHEN All / Any tab and no Any-of group (older decisions keep and show their groups). IF condition cards: the first starts with IF; every later one starts with an **AND / OR dropdown** (`cond.join`; AND is checked before OR, so A AND B OR C is (A and B) or C; a condition without a join follows the decision's old mode). THEN action cards each start with a **DO / ELSE dropdown** (`action.branch`): DO actions run when the conditions hold, ELSE actions when they don't; at least one DO is required. The actions are Set an output · Add a reason · Refer to an AI agent · Raise an exception. A live IN PLAIN LANGUAGE sentence reads the joins as written and the ELSE actions as "otherwise …"; the expression shows `ELSE →`. Every change fills in a valid value, so Save works without typing. A decision with an OR or an ELSE is not converted into decision-table rows.
  * **Decision table** (hit policy, Check table: gaps, contradictions, overlaps, never-fires; row pop-up; Create decision table), **Tests & simulation** (every rule; optional, never blocks submit), **Versions** (View, Roll back for the approver), **Monitoring** (KPIs, firing bars, version per service).
* **Locked while with the approver** (Nov 2026 update, replaces the spec's stacked drafts): once a version is submitted, nobody can add or edit decisions until it is approved, rejected or withdrawn; rejected or withdrawn versions return to Draft (a rejection keeps who rejected it and why). Otherwise + Add decision opens the draft or creates v{n+1} from live. Approval makes the version live from its effective date (shown as **Approved** until then).
* **This version or a new one** (13 Nov 2026): adding or changing anything on a **live** rule (+ Add decision, Edit, the catalog's ⋯ Add decision, a template, a use case, an AI suggestion, a table row or a test) first asks **"Where should this change go?"**. It offers two option cards: **This version: live v9** (selected; "v9 keeps running. Your change waits for approval and goes live in v9 once it's approved.") or **A new version** ("Start v10 from live v9…"; it reads **Draft v10** when a draft is already open). Viewing a draft asks nothing. Cancel changes nothing.
  * **This version** stages the change on the live version (`version.pending`: a working copy of its decisions, table and tests, plus who and when). Live v9 keeps answering with its **approved** decisions; evaluate, Explain and monitoring never read the waiting change. The workspace shows v9 as **"Live v9 · changes pending"**; the staged decisions carry an amber **awaiting approval** tag. The bar reads "Live v9 · {n} changes waiting for approval" with the editor's buttons, **Discard all changes**, Run tests and **Submit for approval**.
  * **Submit** creates an approval of kind **Live version change** ("{Rule} · v9 change (n decision changes)") and locks the rule. The approver's banner reads "The change to live v9 is waiting for your approval"; Review changes shows the diff against live v9 ("Live v9 → Changed v9 · Applies to live v9 once approved").
  * **Approve** merges the change into v9 **in place**: v9 stays Live, its `revision` goes up (the Versions tab shows "v9 · rev 2" and the note "Changed on … : n decisions, approved by …"), and no new version is made. **Reject** keeps the change waiting on v9, editable, with the red rejection banner and its reason. **Withdraw** returns it to staged.
  * The version strip's **Live** box shows an amber pill (**Changes pending**, **Awaiting approval** or **Change rejected**). The catalog shows **Live · awaiting approval** (a green-to-amber pill, also in the Status filter) while it is submitted, and **In progress** while it is staged.
  * **A new version** works as before: draft v{n+1} from live, with the new-version alert.
* **Catalog Status column** (+ Status filter): **Draft** (never live) · **In progress** (live + a draft) · **Submitted for approval** (no approver has opened it yet) · **Pending approval** (an approver has opened it) · **Approved** (not live yet) · **Rejected** (reason on hover and via a "Reason" link) · **Live**.
* **Rule summary** (`/rules/:key/summary`) and **Decision view** (`/rules/:key/decisions/:id`): full read-only pages; the decision view reuses the grey canvas read-only, with IN PLAIN LANGUAGE and DECISION EXPRESSION.
* **Use cases** (`/use-cases`, was Templates): two tabs.
  * **Use case library** (default): **70 ready-made business scenarios in 15 categories** (Deal Management, Accounting & Posting Rules, Transaction Processing, General Ledger, Approvals & Workflows, Settlement, Limits & Exposure, Compliance & Regulatory, Sanctions & AML, Confirmations & Matching, Pricing & Charges, Money Market & Fixed Income, EOD & Exceptions, Collateral & Repo, Alerts). Data: `src/data/brUseCases.js`. A category list on the left (pastel icon + count), search ("What do you want to do?") and filters **Complexity** (Simple / Standard / Advanced) and **Works on** (adds to an existing rule / creates a new rule); cards grouped by category show the title, one-line summary, product tags, complexity, how many decisions / table rows, and "Adds to · {rule}" or "New rule · {name}".
  * **Preview** (side drawer): what it does, *When to use it*, where it goes (the rule with its status and which draft it lands in, or the new rule's settings), each decision in plain language on the grey canvas look, the table preset, the terms it reads. Footer **Use this use case**.
  * **Using it:** an existing rule → its decisions (and table rows, or the table) are copied into the open draft, or a new draft from live (new-version alert), with unique names and a **use case** tag; the workspace opens on the first one with "{n} decisions from "…" were added to draft v{n}. Check and change them, then Submit for approval." A use case that creates a rule → the **New rule** pop-up opens prefilled (name and key made unique) → Create → v1 Draft with the decisions. A locked rule (with the approver) → **Create as a new rule** instead. Nothing is submitted automatically; activity records "Decisions added from use case". Store: `applyUseCase(id, { asNewRule, form })`, `useCaseTarget`, `useCaseRulePrefill`.
  * **Saved templates**: the templates table as before, **+ New template** in the header. The old `/templates` address opens this tab.
  * **Ways in:** the catalog's **Start from a use case** button (beside + New rule) and the workspace's **+ Add decision ▾ › From a use case…** (the library narrowed to that rule, with a removable "Use cases for {rule}" chip). 22 vocabulary terms were added for the library (transaction type, settlement method and currency, minutes to cut-off, approval amount, counterparty country, sanctions match score, days to maturity, collateral type, instrument rating, account class, payment channel, netting eligible, confirmation status, limit utilisation, hours since trade, entries balanced, accounting period, checker is the maker, price deviation, collateral coverage, PEP).
* **Approvals** (list + **Review** page with What changed, Evidence, Approve / Reject), **Explain a result** (18 Nov 2026: list left, explanation right like the other view screens. The left list shows each result's deal reference, rule and an outcome dot, with a search box (deal reference or result ID; Enter opens an exact match); the right side shows the picked result: inputs, a numbered "what happened" trace, the agent run with guardrail and autonomy. Prefilled FXS-2026-0412. The results table under the explanation is gone), **Vocabulary** (read-only, Impact pop-up, Request a new term), **AI governance** (Drop all agents to Advise, kill-switch banner with Lift; tabs Autonomy table · Guardrails · Agents & kill switch · Suggested decisions).
* **Seeds:** 13 rules. FX deal validation (v1–v2 retired, v3 live, v4 draft with the Deal checks table, Tenor maximum template instances, 12 tests where "Forward 400 days" fails) and Posting rules (v9 live, nine posting decisions with Attached on) are complete; the other eleven are lighter.
* **Not yet joined up:** the Trading Book's "Attach posting rule" still reads the older rules data (`rulesEngine.js`); moving it onto `acct.posting-rules` is the next step.
* **Code:** `src/config/businessRules.js`, `src/data/businessRules.js` + `businessRulesSeeds.js`, `src/utils/brLogic.js` (operators, plain language, validation, prefills), `src/utils/brAssistant.js`, `src/components/BrDecisionEditor.jsx`, `BrWs*.jsx`, `BrUserSwitch.jsx`, `BrAlert.jsx`, pages `BrCatalogPages.jsx`, `BrWorkspacePage.jsx`, `BrInsightPages.jsx`, `src/hooks/useBrCrumbs.js`.

## 18A. Configuration → Accounting

**Hidden for now (11 Nov 2026).** `ACCOUNTING_ENABLED = false` in `config/features.js` removes the menu entry and the `/configuration/accounting/*` routes; every file below is kept as it was. Set the flag to true to bring it back. Accounting books now live on the trading book (§17).

Accounting tells Egora how to turn every deal into balanced double-entry postings. **Book** = which ledger (one accounting standard); **Event** = *when* something is posted; **Rule** = *what* is posted (which accounts are debited and credited). Setup order: Accounting Book → Accounting Event → Rule Definition → Rule Mapping → Book Mapping. Every save needs a different person to approve it. Data: `data/accounting.js` (`useAccounting`); pages `AccountingPage`, `AccBook*`, `AccEvent*`, `AccRule*`; styles `AccountingPages.css`, `AccSetup.css`, `AccRules.css`, `AccOps.css`.

**Menu.** Accounting is a fold-out entry in the Configuration sub-panel (§5.2) with exactly four sections — **Accounting Books**, **Accounting Events**, **Accounting Rules**, **Audit Trail** — each a `?tab=` of `/configuration/accounting` that opens straight on its table (`AccountingPage` renders `AccBooksTab` / `AccEventsTab` / `AccRulesTab` / `AccAuditTab`). **General Business Rule, Posting Journal, Period Control and GL Export do not exist** — they were removed from the menu and the app.

**One status.** Books and events show **a single `StatusPill`** (`AccStatus`): while a change is waiting or was turned down that's what shows (e.g. "Pending approval", "Rejected"), otherwise the lifecycle status (Active / Suspended / Closed for books). Never two pills side by side. Every accounting record page has Approve / Reject available through its approval banner (maker-checker; the maker can't approve their own change).

### 18A.1 Accounting Books
* **List** (`Panel` "Accounting Books"): search "Search book ID, name, description…"; filters **Classification**, **Financial Standard**, **Status**; export (Book ID, Name, Description, Classification, Financial Standard, Functional Currency, Linked trading books, Status, Approval). Columns: **Book ID** (`ACB-…` code), **Name** (bold), **Description**, **Classification** (tooltip = the IFRS 9 alias), **GAAP**, **Ccy**, **Status** (one pill), ⋯ (**View**, **Edit** — disabled "A change is waiting for approval.", **Recycle** — danger, after a divider). Recycle is blocked when the book has postings ("<name> can’t be recycled" — close it instead).
* **Create** (`/books/new`): **Name\*** (letters, digits, underscores; ≤ 100; unique), Book ID (read-only, assigned on save), Description (≤ 255), **Functional Currency\*** (USD/EUR/GBP/NGN), **Classification\*** (AmortizedCost · AmortizedValue · Trading · FairValue), **Financial Standard\*** (IFRS 9 · US GAAP · Local GAAP), **Status\*** (Active · Suspended · Closed — Closed only through *Close book*). The New page also has **Linked trading books** (multi-pick lookup; only books eligible for the classification are offered) and **Attached rules** (Accounting event + Rule rows added with **Attach rule**); both are applied when the book is saved.
* **View** (`/books/:id`, master/detail): hero (`BookCopy`, tag = Book ID, title = name, subtitle = description, the one status), **Accounting Book Details** (incl. a plain explanation of how it's measured and where gains go), **Linked trading books** (link / unlink; amortised-cost and OCI books accept only Fixed Income or Money Market books), **Book mappings** (which rules post into the book). Edit is inline ("Edit accounting book"). A book with postings is **closed**, not recycled: the close flow checks open trades ("Open trades remain" / "No open trades remain") and asks for a reason (business discontinued, book merged, regulatory change, migrated, created in error). History in the Activity side panel.

### 18A.2 Accounting Events
* **List**: a tree of products on the left ("All" plus each product) and a `Panel` "Events in ‘<node>’" with search "Search event, trigger or description…" and filter **Category**. Columns: **Event**, **Product** ("All" for ALL), **Category · Booking Method**, **Retroactivity**, **Fee**, **Description**, **Status** (one pill), ⋯ (**View**, **Edit**, **Delete** — only the Accounting Admin; disabled reasons "Only the Accounting Admin configures events." / "A change is waiting for approval."). Deleting an event with postings → "Cannot delete: postings exist". Empty: `Zap` "No events in ‘<node>’" — "Events valid for every product sit under “All”."
* **Create** (`/events/new`): **Event Type\*** (Nominal, Accrual, MTM, Interest, Payment, Fee, Amortisation, FX_Revaluation, Impairment, Maturity, Realised_PnL, Hedge_Adj — from Domain Data), **Product\*** (ALL or one product; a product-specific event beats ALL), Description (≤ 255), **Event Category\*** (INVENTORY · BALANCE · OFF · PHYSICAL · REALIZED), **Event Property\*** (NONE, NET, PAYMENT, BOOK_ZERO, BOOK_CANCEL, STOCK), **Fee Event** (checkbox; type must then be a fee name), **Retroactivity\*** (Full · Current · Closing Period · None · Account Closing Date · Entered Date · DATE + cut-over date), **Booking Method** (Incremental · Reversal · N/A; INVENTORY must be Incremental or Reversal), **Trigger Events\*** (≥ 1: trade creation, trade valuation, position valuation, payment, trade termination, settlement, FX revaluation, impairment, maturity; INVENTORY needs a valuation trigger).
* **View** (`/events/:id`): hero (`Zap`, tag = event ID, title = event label, the one status), **Event Details**, **Used by rules**; inline edit "Edit accounting event"; Activity side panel.

### 18A.3 Accounting Rules
A rule has three parts, shown as **tabs** inside the Accounting Rules section: **Rule Definition** (`FileText`), **Rule Mapping** (`ArrowLeftRight`), **Book Mapping** (`BookCopy`), with a "Mapped Events" tree panel and a **Rule** filter (on the mapping tabs) and **Status** filter.
* **Rule Definition** — columns **Rule** (name over `BR…` ID), **Processing Org · Currency**, **Holiday · Reversal**, **Mapped Events**, **Status**, ⋯ (**View**, **Edit** — not when Archived, **Archive**, **Delete** — "This rule is used by postings" when it has postings). Create (`/rules/new`): **Rule Name\*** (≤ 100, unique), Rule ID (generated, e.g. `BR000126`), **Processing Org\*** (`processingOrgAll`, "Select organisation or ALL"), **Currency\*** (Trade Currency or a fixed one), **Holiday\*** (calendar), **Reversal Rule\*** (None · Next Day · Next Business Day · Next Inventory Date · End of Adjustment Period), **Adjust Days** (1–31, default 7, only for End of Adjustment Period). New rules start as **Draft**; Submit for approval needs + and − lines for every INVENTORY event and at least one book mapping.
* **Rule Mapping** (posting lines) — columns Rule, **Event**, **Polarity** ("+ Positive" / "− Negative"), **Debit Account**, **Credit Account**. Create (`/rules/mapping/new`): Rule\*, Event\* (active, approved events), Polarity\*, Debit leg Account Type\* + Account\*, Credit leg Account Type\* + Account\*. Debit and credit must differ ("Rule is unbalanced"); one line per event + polarity per rule.
* **Book Mapping** — columns **Name**, **Accounting Book**, **Product Type**, **SDF**, **Priority** (right), **Status**. Create (`/rules/book-mapping/new`): Book Mapping Name\* (unique), Rule\*, Accounting Book\* (approved, open books), Product Type\* (ALL or one), Static Data Filter (optional, e.g. `SDF_LOAN_USD`), Priority\* (1–99, default 50). Two rules can't claim the same book + product + filter for the same event.
* Views (`/rules/definition|mapping|book-mapping/:id`): "<kind> Details" (inline edit "Edit <kind>"), Archived callout "This rule no longer fires. Its postings stay."; Activity side panel. Status flow **Draft → Pending approval → Active (or Rejected) → Archived**; editing a live rule sends it back to Draft while the approved version keeps working.

### 18A.4 Audit Trail
`Panel` "Audit Trail" with a count: search "Search ID, name, user or field…", filters **Entity**, **User**, **Action**, a date range, and an export menu (**CSV**, **PDF**). Columns: **Time (UTC)**, **Entity**, **ID** (code), **Name**, **Action**, **Changed fields** (field: before → after; full list as tooltip), **User**, **IP**. Clicking a row opens a right `Drawer` "<action> · <name>" (subtitle "<id> · <entity> · <entity id>") with the full change. Records can't be edited or deleted (kept 7 years). Empty: `ScrollText` "No audit records match".

## 18A2. Configuration → Settlement

From EGR-BRD-SET-001 (Settlement Module BRD v1.0). Only what operations needs to see is built; messages, netting and positions follow their own BRDs. Data: `data/settlement.js` (one maker-checker store per section from `createApprovalStore`, plus a transfer store with the state machine). Each section is described once in `config/settlementEntities.jsx` (table columns, filters, form, view) and drawn by the shared pages in `components/SetShared.jsx`: `SetListTab`, `SetNewPage`, `SetViewPage`. Transfer Workbench: `components/TransferWorkbench.jsx`. Page: `pages/SettlementPage.jsx`; styles `SettlementPages.css` (on top of `AccountingPages.css` and `CountryPages.css`).

**Every section, the same three screens**
* **Table** — `Panel` with the section title and count, `TableToolbar` (search, filters, Excel export); **+ New <thing>** sits top right in the panel header, level with the title, compact `DataTable` (10 a page; Inactive / Expired rows muted), Status pill, row menu **View · Edit · Deactivate/Activate · Recycle**. Row click opens the view.
* **New** — `FormLayout` (two-column layout by default, like the other create pages: each section has a left block (col 1) and a right block (col 2) without titles; the SSI Route block and Additional information run full width underneath with their titles; the layout toggle switches to the stacked layout), then **Additional information** (optional; `KeyValueEditor` "Add information", Attribute / Value) on every create screen. Footer "Fields marked * are required · Save sends it for approval"; Cancel asks "Unsaved changes will be lost. Continue?". Save → toast **"Sent for approval. ID: <id>"** (M02) and the record's view.
* **View** — list on the left (search), record on the right: `RecordHero`, the `ApprovalBanner` (a different user approves; "You can’t approve your own change"), `FactCards`, details, Additional information (`AttributeGrid`), the Activity panel, and **Recycle** at the bottom. **Edit** turns the page into the same form blocks in place (Save / Cancel in the header). A record used elsewhere is never deleted: Recycle shows **"Cannot delete"** "… is used by N record(s). Set it Inactive instead." (SSIs: "End it with an Effective To date instead." → **End it today**).

**SSI** (`?tab=ssi`, `Split`) — columns SSI Id, Beneficiary, Ccy, Pay/Rec, Method (**Direct** for a direct SSI: no agent is involved, so there is no Agent column), Product, Pref, Pri, From, To; filters Role, Currency, Pay/Rec, Method, Status (Active / Expired / Inactive / Pending approval / Rejected; **Expired** once Effective To has passed). New SSI, balanced in two columns: left SSI Id · Role, Beneficiary · Name of Beneficiary, Currency · Pay/Rec, Cash/Security · Contact, Processing Org · Trade Counterparty; right Products, Static Data Filter · Method, the Preferred / Direct / By Trade Date ticks, Effective From · To, Comment. Fields: **SSI Details** (SSI Id "Assigned on first save", Role, Beneficiary lookup filtered by role, Name of Beneficiary, Currency incl. ANY, Pay/Rec, Cash/Security, Contact, Processing Org incl. ALL — locked when the beneficiary is a processing org, Static Data Filter, **Products** chips incl. ALL, Trade Counterparty incl. ALL, **Method** (the Active records of the Domain Data domain `settlementMethod`; no Add button), **Preferred** → a small Priority box (0–99, tooltip "0 = highest") right beside the tick, **Direct**, By Trade Date, Effective From / To, Comment — left empty it is written for you, e.g. "Barclays Bank PLC - USD PAY via SWIFT, agent JPMorgan"). Block **Route** (16 Nov 2026: no tabs), read top to bottom on a vertical line: **Settles** *Through agents / Direct to an account* (Direct is locked when the beneficiary is a processing org or Processing Org is ALL; the Direct tick left Products & Method), then **Processing Org** → **1 Agent** (a card: Legal Entity lookup, Account, Name = the beneficiary’s name, Contact, GL Account greyed out unless the role is Processing Org, **Msg** off for RECEIVE; once an agent is picked its profile shows underneath: BIC, Type, Country, Clearing code, IBAN, Msg Generation) → **+ Add an intermediary** (adds an **Intermediary** card with the same fields; then *Add a second intermediary*; the last one has Remove) → **Beneficiary**. Direct swaps the agent cards for one **Direct account** card (DDA, Account Type, Account Currency). The view keeps **Settlement route** as a one-line chain. Save prompts: **Possible SSI Overlap** (another preferred SSI could match; the table SSI Id · Overlap · Ccy · Product · Pri · Effective; **Back to Edit** / **Confirm and Save**; same priority is an error, M09) and, when transfers use it, **SSI In Use** (Apply from an effective date — the old SSI ends that day, a new SSI starts the next; backdated asks to regenerate transfers now or list the trades — or Update the existing SSI, SSI-OVERRIDE).

**Agents** — no longer a Settlement section (16 Nov 2026): agents are legal entities with the role Agent, kept in the Legal Entity framework. The SSI’s Legal Entity picker still lists the agent records in `data/settlement.js` (`agentsStore`); old `/configuration/settlement/agents/…` addresses open Static Data › Legal Entity.

**Tenor Codes** (18 Nov 2026, EGORA-BRD-SD-TNR-001) — the structured Domain Data domain **`tenorCode`**, *controlled*: every save and deactivation goes to a second user (TNR-005). Table Tenor Code, Description, Tenor Unit, Number of Units, Day Type, Counted From, Status; the record pop-up adds End-of-month Rule (switch), Used By (multi-select of Money Market, FX, Repo, Debt Instruments; blank = all modules) and Display Order, and opens filled with a sample (4M). Checks: code unique capitals and digits up to 10 (TNR-001); units a whole number above 0 (TNR-002); Business day type for Day units only (TNR-003); end-of-month only for Month and Year. A code in use keeps its code and can't be recycled; Recycle says *Code is in use. Deactivate it instead of deleting. (TNR-004)* and offers Deactivate instead. Ships the 21 BRD codes ON, TN, SN, TOD, TOM, SPOT, 1W–3W, 1M–12M, 1Y–10Y. Holiday adjustment stays with each product. Domain Data now also supports a `multi` column type, a `sample()` for New, `deactivateWhenUsed` and per-domain in-use messages.

**Settlement Methods** — moved to **Static Data › Domain Data** as the structured domain **`settlementMethod`** (Method Code, Description, Applies To CASH / SECURITY / BOTH, Message Standard in the table; Requires BIC and Requires Account in the record pop-up). Code and Applies To lock once an SSI uses the method. `findMethod` / `useMethods` / `methodCodes` in `data/settlement.js` read the domain. Old `/configuration/settlement/methods/…` addresses open the domain.

**Transfer Workbench** (`?tab=transfers`) — no New. Columns Transfer Id, Type ("Cash PAY"), Counterparty, Ccy, Amount, Value Date, **State** pill, SSI Id, Message, **Exception** (red; the row gets a red left edge). Filters State, Currency, Counterparty, Type and a **Value date** range; "N with an open exception" top right. Row menu and the transfer view's header buttons: **Verify** (runs the 12 checks → Verified, or raises the exception), **Release** (above the currency's four-eye threshold: **Four-eye approval needed** with a Second approver), **Retry**, **Cancel** (reason code; entries reversed), **Message** (message, state, Resend / Generate), **Validate SSI** — each only in the states the BRD allows. Transfer view: hero (state as the status), **Open exception** with Assign to / **Assign** / **Resolve**, facts (SSI, Message, Value date, Checks), Transfer Details, Settlement route, **Verification checks** (12 rows, Passed or the reason and the action), **State history** (Time, From, To, By, Reason).

**Message Config** — taken off the menu (16 Nov 2026); it belongs to the coming SWIFT message module. The code is kept unchanged for that module: `MESSAGES` in `config/settlementEntities.jsx` (table, form, view) and `messageConfigsStore` in `data/settlement.js` (six seeds; the Transfer Workbench still reads it to pick a transfer’s message). Fields: Config Name, Processing Org, Role, Transfer Type, Pay/Rec, Settlement Method, Currency, Message Standard → Message Type (list follows the standard), Gateway, Trigger, Release Mode, Template, Cover message. To bring it back, add `MESSAGES` to `SETTLEMENT_ENTITIES` and `LISTS` in `pages/SettlementPage.jsx`, and a section to the new module’s menu.

**Netting Rules** (`Layers`) — Rule Name, Netting Type, Counterparty, Product, Ccy, Transfer Type, Run Time, Agreement. Form: the 10.2 fields; **Group transfers by** checkboxes with Currency and Value Date fixed on; Run Time must be before that currency's cut-off. View adds **Netting preview (example)**: four gross transfers → one net transfer, with the saving.

**Settlement Controls** (`?tab=controls`) — one panel "Settlement Controls" with tabs **Cut-off Times** (Currency, Method, Cut-off, Time Zone, Holiday Calendar) · **Limits** (Limit Type, Applies To, Ccy, Limit Amount, Soft %, Hard %, Period) · **Four-Eye Thresholds** (Currency, Threshold Amount, Approver Role); each tab has its own New and record view (`/controls/cutoffs|limits|four-eye/…`). Breadcrumb `… › Settlement Controls › Cut-off Times › USD / SWIFT`.

---

## 18B. Configuration → Processing Cycle Setup

`/configuration/eod-setup` — the night-shift jobs that run after the trading day closes: which jobs, in what order, at what time, with what safety checks. Data `data/eodSetup.js`; page `EodSetupPage` (`EodSetupPages.css`). `PageHeader` "Processing Cycle Setup", then `Tabs` (`?tab=`) with counts: **Pipeline** (`Layers`), **Processors** (`Cpu`), **Schedules** (`CalendarClock`), **Pre-run checks** (`ShieldCheck`), **Configuration history** (`History`).

Vocabulary: **Pipeline** = the full night run (**EOD** every business day, **EOM** month-end, **EOY** year-end); **Stage** = a step in it; **Processor** = a job inside a stage; **Dependency** = "this stage waits for that one"; **Publish** = make a new setup live (until then tonight's run uses the last published version).

* **Pipeline** (`EodPipelineTab`, `EodStageDialogs`) — pick EOD / EOM / EOY; publication status ("Published 19 Oct 2026 by Femi Adewale", or "Unpublished changes — tonight's run uses the last version" with **Publish** / **Discard**); fact cards (stages, processors, dependencies, readiness); a **List** / **Flow diagram** switch. EOD v12.4 has 9 stages (Trade & Position Cutoff · Static & Reference Data Validation · Accrual Processing · Valuation & Revaluation · General Ledger Posting · Position Roll-Forward · Milestone Processing · Subledger vs GL Reconciliation · Reporting & Completeness Confirmation). **Add Stage / Edit stage details**: Stage Name\*, Stage Description, Operational status (Active / Deactivated); execution mode **Linear** or **Parallel**; per processor: Processor\* (Active only), Execution order, Retries (0–5, default 2), If it fails (**Stop the stage** / **Flag it and continue**); **Dependencies**: "Must finish first" (earlier stages) and "When can it start" (**Only if all succeed** / **Also if some finish with warnings**). Moves that break the order are blocked. Publish checks every stage has processors and there are no conflicts, then bumps the version (12.4 → 12.5).
* **Processors** (`EodProcessorsTab`, `EodProcessorDialogs`, `EodPythonEditorPage`) — the catalogue of reusable jobs: **Upload JAR** (.jar ≤ 50 MB + release notes; security scan; the jobs found are listed New / Changed / Unchanged with editable Display name and Description) or **Write Python** in the editor (`/processors/python/new|:id`): 1 Details (Name\*, Description), 2 What it can do (Read data only / Read and update records; ledger posting and outside calls always off; Timeout 1–60 min, default 10), 3 Code (live checker), 4 Test execution (sample data or a masked copy of yesterday; save only after a passing test). Submitting needs a **Reason for submission\***; the approver sees details, scan/test result and code; the submitter can't approve. Status Draft → Pending approval → Active (or Inactive); only Active processors go into stages; one in use can't be deactivated or deleted.
* **Schedules** (`EodSchedulesTab`, `EodScheduleFormPage` at `/schedules/new|:id/edit`) — at most one per pipeline (none = "Manual only"). Fields: Pipeline\* (published only; locked on edit), Run frequency (read-only), **Start time\*** (EOD 18:00–21:00 WAT in 30-minute steps; EOM/EOY may start "after today's EOD completes"), **Estimated cycle time\*** (15 min – 3 h; a timing analysis warns about the deadline), **Notify before start** (15/30/60 min; Who\*; How\* In-app / Email). **Suspend automatic start** up to 7 days with a date and a reason.
* **Pre-run checks** (`EodChecksTab`) — gates before stage 1, **Blocking** or **Warning**, some **Always on**: Pipeline published, Business date correct, Connected systems reachable (tick which), Previous EOD completed, Pending transactions (limit; warning for EOD/EOM, blocking for EOY), Daily FX fixing rates loaded, plus EOM/EOY-specific checks. Relaxing a check needs a **Reason for Change**. **Before EOD starts** (session policy): warn signed-in users N minutes before (default 10) with an editable message, sign users out when EOD starts, block sign-ins and transactions until EOD completes except chosen groups.
* **Configuration history** (`EodHistoryTab`) — a permanent log: Date, Changed by (role), Pipeline, Area, Change (before → after), Reason, Approved by, Version.

---

## 18F. Configuration → Dashboards

Where dashboards are made and assigned. Files: `pages/DashboardPages.jsx` (+ `.css`), `components/DashboardCards.jsx` (+ `.css`: the grid, every card, the picker illustrations), `components/DashboardDialogs.jsx` (Add Card, Assign), `components/HomeDashboards.jsx`, `config/dashboardCards.js` (cards, categories, templates), `data/dashboards.js`, `state/currentRole.js`. "Teams" are the **system roles** of Administration › Roles; "users" are Administration › Users.

### 18F.1 List (`/configuration/dashboards`) — recently viewed tiles + floating row-cards

This page alone uses its own list style (no table, no layout mockups). `PageHeader` "Dashboards" with primary **+ New Dashboard** — **shown to Admin only**; for any other role the page is read-only (no New Dashboard, row ⋯ has View only) — then:

* **Toolbar** in its own white strip (radius 14): search "Search name, team or user…", **Owner** filter, a **Sort** pill styled like the filter ("↕ Sort: **Last viewed**" — Last viewed / Newest / Name A–Z), Clear, and the export icon (`dashboards.csv`: Name, Assigned Teams, Assigned Users, Owner, Date Created, Last Viewed).
* **Recently viewed** (13px/600 heading; hidden while searching or filtering): the three most recently viewed dashboards as tiles, 3 across (white, hairline border, radius 16; hover lifts 2px with a lavender border). A tile: the template's **38px pastel icon disc** (the same disc as on the template page; a dashboard built from scratch gets a grey disc with `LayoutGrid`) with the viewed time top-right ("Yesterday, 5:40 pm"), the name (14.5px/600), "<template | Custom> · N cards", and under a dashed hairline "👥 Admin, Treasury Head +1".
* **All dashboards** heading with a grey count pill ("Results" while filtering), then **one floating card per dashboard** (white, hairline border, radius 14, 8px apart; hover: lavender border, soft shadow, the name turns purple and a purple `ChevronRight` slides in). A row: the pastel icon disc · the name (14px/600) over "<template> · N cards" · **ASSIGNED TO** · **OWNER** · **LAST VIEWED** — each value under a tiny 10.5px uppercase grey caption. Assigned to = up to two soft grey team tags, "+n", then lavender initials circles for assigned users (one line, never wraps). Last viewed reads "Today, 8:05 pm" / "Yesterday, 12:22 pm" / "30 Oct 2026" / "Not viewed yet" (exact time on hover). A ⋯ menu gives **View** / **Edit** (`?edit=1`); clicking the row opens the dashboard.
* Empty: `LayoutDashboard` "No dashboards yet"; filtered: `SearchX` "No matching dashboards".
* Narrower screens: recently viewed goes 2 across (≤1100px, Owner hides) and 1 across (≤700px, where rows keep only the disc, name and actions).

### 18F.2 New Dashboard: choose a template (`/configuration/dashboards/new`) — a page, not a pop-up

Back arrow → list. Centred heading **"Choose a dashboard template"** (19px/600) over "Start from a template, or build your own card by card." Then a 3-column grid (860px max; 2 columns ≤900px, 1 ≤560px) of fine, white tiles (radius 14, hairline border, padding 16, min-height 148):

* a **40px pastel disc** — a soft radial gradient in the template's hue with the icon in that hue (the screenshots' look: subtle, never loud);
* the name (14px/600) and a one-line description (12.5px grey);
* at the bottom, **a row of small grey squares, one per card in the template**, then "N cards".

Hover lifts the tile 2px with a soft shadow and a lavender border. **Start from scratch is the first tile** and stands apart on a **grey background** (`--surface-3`), with a white disc holding `Plus` and no card row.

| Template (after Start from scratch) | Icon · hue | Cards |
|---|---|---|
| **Treasury Analytics** — balance sheet, liquidity, interest rate and market risk (first in the list) | `Scale` · rose | Balance Sheet Snapshot, Liquidity Coverage Ratio, Value at Risk (VaR), Liquidity Gap Ladder, Repricing Gap, Trading P&L by Desk, FX Net Open Position (NOP), Securities Portfolio, Maturity Profile, DV01 Ladder |
| **Treasury Desk** — dealing activity, volumes and live rates | `Coins` · violet | Transaction Volume, Activated Deals, Settlements Due Today, Pending Approvals, Volume Trend, Deals by Product, Booking Activity, Daily P&L, Recent Deals, FX Rates |
| **Liquidity & Funding** — maturities, currency balances and funding rates | `Landmark` · sky | Transaction Volume, Settlements Due Today, Net FX Position, Unsettled Deals, Liquidity Gap, Maturity Profile, Exposure by Currency, Upcoming Maturities, Money Market Rates, Yield Curve |
| **Risk & Limits** — exposures, concentrations and maturity risk | `ShieldAlert` · rose | Limit Utilisation, Net FX Position, Unsettled Deals, Matured Deals, Limit Watch, Exposure by Counterparty Type, Exposure by Currency, Maturity Profile, Top Counterparties, Deals by Status |
| **Approvals & Workflow** — what is waiting, where, and for whom | `Workflow` · amber | Pending Approvals, Batches in Workflow, Unsettled Deals, Settlements Due Today, Workflow by Queue, Batch Deals by Status, Approval Queue, Recent Batches |
| **Market Watch** — FX and money market rates at a glance | `ChartLine` · teal | USD/NGN Trend, FX Rates, Money Market Rates, Yield Curve |
| ~~Management Overview~~ — **retired: not shown on the template page** (and `/new/management` opens Start from scratch). Kept only so the dashboards already built from it (Executive Overview, Financial Reports) keep their icon and cards | `BarChart3` · slate | Transaction Volume, Portfolio Yield, Limit Utilisation, Pending Approvals, Daily P&L, Volume Trend, Deals by Product, Exposure by Counterparty Type, Top Counterparties, Workflow by Queue |

Picking one opens the builder at `/configuration/dashboards/new/<template id | scratch>`. **Only Admin can create:** for any other role both create pages show an empty state (`Lock`) "Only Admin can create dashboards" / "Switch to the Admin role from your avatar menu to create or edit one."

### 18F.3 The builder (new and edit)

* **Header:** back arrow (to the templates; asks "Save or discard changes?" when something changed), title **"New Dashboard"**, subtitle "From the <template> template" / "From scratch". No header buttons.
* **Toolbar** — one slim (52px), **sticky** strip under the header (white at 92% with a light blur, hairline border, radius 14). Left → right:
  * the **name**: a `Pencil` and a borderless 14.5px/600 input ("Untitled dashboard"; 60 characters max; prefilled with the template's name; tinted on hover, purple ring on focus);
  * **who it's assigned to**: `Users` icon + up to two lavender chips and a grey "+n" chip, or "Not assigned" in grey italics — click to open Assign;
  * the **card count** (`LayoutGrid` "8 cards");
  * on the right, **small 32px toolbar buttons** (12.5px): **+ Add card**, **Assign** (with a small lavender count once assigned), a hairline divider, then the save button(s) — **✓ Create** (filled purple) when new; **Cancel** + **✓ Save changes** when editing.
* **Canvas:** the grid (§18F.6) in editing mode — each card shows a grip and an × (red on hover) — **removing asks first**: a danger dialog "Remove card?" / "<card> will be removed from this dashboard. You can add it again from Add card." with **Cancel** and **Remove card**; **drag any card onto another to move it there** (HTML5 drag and drop; the dragged card is dashed purple at 45% opacity and the others shift live). **Resize:** hovering a card shows a small white handle on its right edge (12×40, two grip lines, `ew-resize`); pull it and the card snaps to 1–4 columns — the card turns dashed purple and a purple "2/4" tag shows the width while pulling. Focus the handle and use ←/→ to do the same by keyboard (`role="slider"`). Key figures can be 1–4 columns wide, every other card 2–4. The width is saved with the card. With no cards: a dashed box with a pastel `LayoutGrid` disc, "Add your first card" and a primary **+ Add card**.
* **From scratch, the Add Card dialog opens by itself** as soon as the builder loads.
* **Create** checks, in order: a name (else the name turns red, "Give the dashboard a name." shows under the toolbar, and the input takes focus) → at least one card (else Add Card opens) → at least one team or user (else Assign opens). Then it saves (owner = current user, created now) and the success pop-up says "<name> was created and assigned to <A, B +n>." with **View Dashboard** and **Back to Dashboards**.

**Assign — one dashboard per team.** The Teams tab lists every role; a role that already has another dashboard is greyed out (55%), can't be ticked, and reads "Has <dashboard name>" in lavender (tooltip "This team already has a dashboard"). Admin isn't limited. (The seed keeps to this: each team is on one dashboard.)

### 18F.4 Add Card (`AddCardDialog`, `Modal` xl)

Title "Add Card". Body: a soft box (min(540px, 64vh) high, hairline border, radius 16) split into:

* **Left (188px, soft tint):** categories, each with a small tinted icon square and a count — **All cards** (45), **Treasury Analytics** (rose `Scale`, 10; first, and first in All cards: Balance Sheet Snapshot, Liquidity Coverage Ratio, Liquidity Gap Ladder, Repricing Gap, Value at Risk (VaR), Trading P&L by Desk, FX Net Open Position (NOP), Securities Portfolio, Maturity Profile, DV01 Ladder), **Key Figures** (violet `Gauge`, 10), **Charts** (sky `ChartPie`, 13), **Lists** (teal `Table2`, 8), **Markets** (amber `ArrowLeftRight`, 4). The current one is a white raised pill.
* **Right:** a sticky row with the category name and "Search cards…" (while searching the heading reads "Search results" and every category is searched), **three tiles per row** (two ≤1000px), gap 12; the area scrolls **without a visible scrollbar**. A tile is a soft grey rounded square (radius 14, padding 6) holding a **white 84px preview** (radius 10) — **soft shapes in the card's own hue** (figure + sparkline, area line, donut, stacked bar, columns, pipeline dots, list rows, ranked bars, rate tiles) — then the name (13px/600) and a one-line description. Hover turns the tile white with a soft shadow; a picked tile turns lavender. **A card already on the dashboard can’t be added again**: its tile is faded (50%), shows a grey "Added" tag and the tooltip "Already on this dashboard", and can’t be picked.
* **Picking:** clicking toggles a tile (purple border + ring, purple ✓ disc). Footer: "N selected", **Cancel**, **Add card** / **Add N cards** (disabled until something is picked). Added cards go to the end.

| Card | Category · hue | Width | Shows |
|---|---|---|---|
| Balance Sheet Snapshot | Treasury Analytics · violet ("NGN · EOD") | 2 | two stacked bars, Assets and Liabilities & equity (₦3T each), split into their lines in pastels, with a key of each line and amount; expanded: every line, its amount and share of its side, loans to deposits |
| Liquidity Coverage Ratio | Treasury Analytics · teal | 1 | "144%", ▲2 pts, "minimum 100%", a mint curve of the last twelve days; expanded: HQLA (with haircuts), outflows and inflows (capped at 75% of outflows) |
| Repricing Gap | Treasury Analytics · amber ("NGN") | 2 | per repricing bucket (0–1m … 5y+) a column above zero (mint, assets reprice first) or below (rose); expanded: assets, liabilities, gap and cumulative gap |
| Value at Risk (VaR) | Treasury Analytics · rose | 1 | "₦1.78B", "1 day, 99%", a rose ring "74% of limit"; expanded: VaR by desk, diversification, total against the ₦2.4B limit |
| Trading P&L by Desk | Treasury Analytics · teal ("Today") | 2 | today’s total, then a row per desk: a bar either side of zero, Today, MTD and YTD in green / red |
| Securities Portfolio | Treasury Analytics · violet ("NGN") | 2 | half-donut of market value by instrument (₦1.29T, 5 instruments); expanded: book, face and market value, yield, duration, weighted yield and duration |
| DV01 Ladder | Treasury Analytics · amber ("NGN per bp") | 2 | the value change for +1 bp per tenor (3m … 20y+) as columns below (loses value) or above zero; expanded: DV01, the +100 bp effect and share per bucket |
| Transaction Volume | Key Figures · violet | 1 | ₦9.48B, a ▲12% trend pill, "vs last week", a full-width smooth area curve in pastel lavender |
| Pending Approvals | Key Figures · amber | 1 | live count of Submitted/Pending deals, batches and sample tasks; ▲14% (red pill); mini daily columns in pastel peach (today's deeper) |
| Unsettled Deals | Key Figures · rose | 1 | 12, ▼8% (green pill); a smooth area curve in pastel rose |
| Activated Deals | Key Figures · teal | 1 | activated Home deals, ▲6%; a pastel mint progress ring (52px) with "63%" / "of 24 deals" |
| Volume Trend | Charts · violet ("Last 14 days") | 2 | today's figure + change pill "since <date>"; 14 pastel-lavender daily columns (scaled from a floor; the peak with a "Peak ₦759M" tag, today deeper) under a flowing 3-day trend line in the lavender ink; dates under the first, middle and "Today" |
| Deals by Product | Charts · sky | 2 | **a pastel half-donut**: an arc split by product (lavender, sky, mint, peach, rose, butter, small gaps) with "16 / deals · 6 products" in the middle, and a 3-column key underneath (swatch, product, count); hovering a key fades the other segments |
| Deals by Status | Charts · teal | 2 | **concentric rings** (up to four, outermost = largest), each a soft track filled to its share in a pastel per status (Activated mint, Pending peach, Matured sky, Submitted lavender, Rejected rose, Liquidated butter); a key with dot, status, % and count |
| Maturity Profile | Treasury Analytics · sky ("NGN") | 2 | **a bubble timeline**: one circle per bucket on a dashed line, sized by balance, each in its own pastel; the largest filled with a soft radial gradient and its value in that pastel's ink |
| Workflow by Queue | Charts · violet ("Live") | 2 | **pastel steps**: FO Input › BO Authorizer › Internal Control › Management Sign-off as four soft tiles (lavender, sky, mint, peach) joined by small grey chevrons — each with its count (22px, in the tile's ink), the queue name, a fine share bar and "45% of waiting"; the busiest tile has a pastel border, a slightly deeper gradient and a white "Busiest" tag. Footer: "11 waiting across the queues" + chips for other queues |
| Exposure by Currency | Lists · amber | 2 | **a split**: one slim bar divided by currency (pastel lavender / sky), then a column per currency: swatch + "NGN · Nigerian Naira", the share large (30px, e.g. 63%), and "₦9.56B · 19 deals" |
| Recent Deals | Lists · slate | 2 | **a list**: counterparty initials in a pastel circle (the pastel follows the name), name, "ref · product", amount and status pill on the right |
| Approval Queue | Lists · amber ("Live") | 2 | **a list**: a pastel icon square (lavender deal / sky batch), reference, product, the queue as a lavender chip and "n days ago" |
| Top Counterparties | Lists · teal | 2 | **a share bar + list**: one slim bar of the top five's share of all balances in pastels (plus a grey "others" segment), then five rows with dashed dividers: pastel swatch, name, share %, amount |
| FX Rates | Markets · sky ("Indicative") | 2 | **tiles** (3 × 2), each on its own very soft pastel tint: pair, rate, change in green/red and a small sparkline in pastel mint (up) or rose (down) |
| Yield Curve | Markets · violet ("Indicative") | 2 | a smooth curve with a soft pastel-sky gradient fill through treasury bill and FGN bond yields by tenor (2M … 9Y), each point a ringed dot with its rate in a pastel tag |
| Matured Deals | Key Figures · slate | 1 | matured Home deals, ▲3%, a butter-pastel area curve |
| Settlements Due Today | Key Figures · sky | 1 | 7 deals, "₦… to settle today", sky mini columns |
| Limit Utilisation | Key Figures · rose | 1 | share of approved counterparty limits in use (e.g. 61%), ▲5% (red), a rose ring "of approved limits" |
| FX Net Open Position (NOP) | Treasury Analytics · teal | 1 | "$3.1M", ▲$0.4M, "net long · USD equivalent", a mint curve |
| Batches in Workflow | Key Figures · amber | 1 | live: batches in a queue, "N deals awaiting approval", peach mini columns |
| Portfolio Yield | Key Figures · violet | 1 | weighted yield across the book (17.8%), ▲0.3 pts "weighted, vs last month", a lavender curve |
| Deals by Tenor | Charts · sky | 2 | horizontal pastel bars per tenor (Overnight … > 1 year) with count and share |
| Exposure by Counterparty Type | Charts · teal | 2 | a pastel half-donut of Banks / Government / Corporates / Funds / Individuals with the total exposure in the middle |
| Daily P&L | Charts · teal ("Last 14 days") | 2 | kept simple: the **14-day P&L** large ("+₦249.3M over 14 days"), one smooth **mint area** of how it built up day by day (rose when the total is negative; a dashed zero line only when it dips below zero) ending in a haloed dot, the first date and "Today" under it, and a hairline row of three quiet figures — **Today**, **Best · <date>**, **Worst · <date>** — in green / red |
| Booking Activity | Charts · violet ("This week") | 2 | a heatmap: weekdays × hours 9–16, each cell a lavender shade by deals booked; "Busiest <day> <hour> · N deals" and a Fewer → More scale |
| Batch Deals by Status | Charts · amber ("Live") | 2 | the concentric rings for live batch statuses |
| Liquidity Gap Ladder | Treasury Analytics · sky ("NGN") | 2 | per time bucket a mint inflow and a rose outflow column, the net gap under each (+/−, green/red); an Inflows / Outflows key |
| Upcoming Maturities | Lists · amber ("Next 30 days") | 2 | a list with a pastel date chip (day over month), counterparty, "ref · product", amount and "in N days" |
| Limit Watch | Lists · rose | 2 | the five most-used credit limits (counterparty, group, country) from Configuration › Limits: object, a % pill and bar (mint under 75%, peach 75–90%, rose 90% and over), "₦36.5B of ₦40B" in NGN |
| Recent Batches | Lists · sky ("Live") | 2 | live batches: icon, reference, "product · sub-type · N deals", status pill, "n days ago" |
| Money Market Rates | Markets · teal ("Indicative") | 2 | rate tiles: MPR, NIBOR O/N, 1M, 3M, SDF, SLF with the change in bps ("Unchanged" when 0) |
| Business Rules by Status | Charts · violet ("Live") | 2 | status rings of the Business Rules (Live, Pending approval, Draft); expanded: every rule with its key, domain, status and decisions |
| Limits by Status | Charts · rose ("Live") | 2 | status rings of every limit in Configuration › Limits (Active, Suspended, Pending approval, Rejected); expanded: each limit with its type, amount, usage and status |
| Limit Alerts | Lists · rose ("Live") | 2 | the open alerts from Breach & Alerts, highest usage first: alert type, % and bar, "ALT-000071 · LIM-000330 · Open"; expanded: every alert with time, limit, object, usage, escalation and status |
| Workflow Runs by Status | Charts · violet ("Live") | 2 | status rings of the Business Process runs (Running, Waiting, Completed, Stopped); expanded: each run with its workflow, event, customer or item, amount and where it is now |
| USD/NGN Trend | Markets · sky ("Last 30 days") | 2 | a 30-day sky area with the high and low marked by ringed dots and tags; today's rate and the 30-day change in the head |

### 18F.5 A dashboard (`/configuration/dashboards/:id`) and Home › Dashboard

* **Preview:** back arrow → list, title = the name, subtitle "Owner <name> · created <date · time>". Under it the same slim **toolbar**, read-only: assigned chips, card count, and one small **Edit dashboard** button (`Pencil`) — **Admin only**; for other roles there is no Edit and `?edit=1` is ignored. Body: the grid. Opening it updates **Last Viewed**.
* **Edit (in place, `?edit=1`):** the same page becomes the builder — subtitle "Editing", the editable toolbar with **+ Add card**, **Assign**, **Cancel**, **✓ Save changes**. Save runs the same checks as Create, saves, shows "<name> was saved" and returns to the preview. Leaving with changes asks "Save or discard changes?".
* **Home › Dashboard** (`/home?tab=dashboard`, `HomeDashboards`) follows the **active role** (avatar menu › Roles). **A team (any role but Admin) has one dashboard** — the one assigned to it — shown with its name as a 16px heading and, on the right, "N cards" and a lavender "for <role>" pill. **Admin sees every dashboard** and switches with a **dropdown picker** (built for 20+): compact and minimal — the dashboard's name as a 16px/600 title with a small chevron (32px high, a soft grey fill on hover / while open); it opens a 400px panel with "Search dashboards or teams…" and a scrolling list (340px max) — disc, name, "teams · N cards", a ✓ on the current one; Escape or a click outside closes it. Read-only (no Edit). No dashboard → "No dashboard for <role> yet" (Admin also gets **+ New Dashboard**). Showing a dashboard updates its Last Viewed.

### 18F.6 The grid and cards

* `.dash-grid`: 4 equal columns (2 ≤1100px — 3- and 4-wide cards then take both; 1 ≤640px), gap 14. Default widths: key figures 1 column, everything else 2 (min-height 268); a card's own width (set by resizing) wins.
* **Rows always balance** (`balance()` in `DashboardCards.jsx`): cards are packed in order into rows of 4 columns; a card that doesn't fit starts the next row; any row with room left over **grows its cards to fill the width**, widest first (e.g. a chart + a key figure become 3 + 1; a lone card at the end spans the full width). The same layout shows in the builder, the preview and on Home.
* **Expand:** every card (viewing and editing) has a small `Maximize2` button in its header (24px, faint until the card is hovered, lavender on hover). It opens the **expanded view** (`CardExpanded`, its own panel — 1120px, radius 20, blurred scrim, Escape / × / scrim closes):
  * **Header band** — a soft gradient in the card's hue with two faint circles: a 46px white icon tile, the name (18px) and description, the meta chip, "Updated <time>" and a × button.
  * **Overview** — the chart drawn large in a white panel, and beside it (280px) the **headline figures** as pastel tiles with a coloured left edge (e.g. Today / 14-day total / Best day / Worst day). Key-figure cards put the chart left and the tiles in two columns.
  * **Breakdown** — "BREAKDOWN" with a row count, a search box ("Search the breakdown…", "N of M" while filtering) and **Export** (CSV of the rows shown); the table has a sticky grey header, a bold first column, soft zebra rows, a lavender hover, right-aligned numbers, and **a small pastel bar beside every percentage** (shares, utilisation). Built from `useCardDetails` / `DetailTable` (`components/DashboardDetails.jsx`) on the same data as the card.
* **A card:** white, hairline border, **radius 16**, a barely-there shadow, padding `14px 16px 16px`. Header: a **24px tinted icon square** in the card's hue, the title (13px/600), and an optional grey meta pill on the right ("Last 14 days", "Live", "Indicative", "NGN"). Editing adds the grip and ×, drops the meta pill, and lifts cards on hover.
* **Key figure:** value 26px/600, a trend pill (green when good, red when bad), "vs last week", then a gradient sparkline across the card's width that grows to fill a taller row.
* **Pastel palette** (`.pastel-0…5` — lavender, sky, mint, peach, rose, butter): each sets `--h` (fill), `--h-mid`, `--h-soft` (tints) and `--h-ink` (a deeper shade for text and lines on them), with translucent versions in the dark theme. Charts use these very soft pastels for fills and the inks for lines, numbers and labels, so they stay light but readable.
* **Colour is subtle.** Muted hues (`.hue-*`) mark each card's 24px header icon square; the charts use the very soft pastels above — one pastel per series, never saturated, on white cards, with greys for tracks and "others". Green/red appear only for change and trend values.
* Charts are inline SVG + CSS (no chart library); every line is a smooth Catmull-Rom curve (`smooth()`), never straight segments. Lists use dashed hairline dividers, 32px tinted avatars/icons, 13px/600 primary text over 11.5px grey secondary text, and tabular numbers on the right.

## 18C. Operation → Deals

> **Fields restored (12 Nov 2026).** The deal form also carries:
> * **Deal Terms:** **Type** (Primary / Secondary Market), **Tentative Face Value** (amount), **Current Yield*** (calculated: rate ÷ (1 − rate × t), 4 decimals) and **Settlement Account** (the account lookup, moved here from Cashflow).
> * **Implied Terms:** **Unearned Buy Income** (a Buy carries the whole discount at booking), **Account Profit**, **Trade Profit** (0.00 at booking) and the **Account / Trade / Unearned Buy Profit/Loss Type** (Profit or Loss from the matching amount; blank when nil).
> * **Security Information:** **Issue Date** (from the sub-product, locked) and **Discount Rate** (calculated: the deal's rate).
> * **Auxiliary Service:** **Custodian** (CSCS, CBN S4, FMDQ Depository, Stanbic IBTC Custody, Citi Custody Nigeria) and **Custodian Commission** (amount with its own currency).
> * Calculated amounts (Discounted Nominal and every Implied Terms amount) show the deal currency in a read-only box beside the value (no tag). Profit/Loss Types read Profit, Loss or **Nil**.
> * **External Document** and **Documents** each have a small add button at the **top right of the table** (the same small dashed button style). **+ Link document** opens the **Link external document** pop-up: Document Reference*, Title*, Source System, Link (optional) — Cancel / Link document. **+ Add document**, or a row's **Upload** (which picks that type), opens **Upload document**: Document Type*, File* (PDF, image, Word or Excel, up to 10.0 MB), Document Title*, Issue Date* (today) — Cancel / Upload. The row then shows its reference, title and issue date. Typing in any pop-up keeps focus in the field (Modal focuses its first field only when it opens).
> * **Deal Records** now run Deal Liquidation · Cashflow · External Document · Documents · Charges. Cashflow shows the projected schedule (Payment Date, Description, Direction, Amount, Currency, Status: the settlement leg and the redemption at maturity) above Charge Account; Liquidation adds Status; External Document shows Reference, Title, Source, Link; Documents shows Document Type, Document Reference, Document Title, Requirement, Issue Date; Charges adds Basis.

> **As built in this project (12 Nov 2026).** Submit stays greyed until the required fields are filled (house rule), so on the batch page cell problems show when Submit is pressed. Deals keep the separate `/:ref/edit` page (the spec routes it), with the Recycle card at the bottom of the deal view. Manage service › **Cancel** marks the deal Inactive after a confirmation. The "Booked before Deal Capture forms existed" callout shows on deals that came from a batch. Seeded Activated batches did not add their deals; batches approved from now on do. Seed products were renamed to the 27-product catalogue (FGN Bond → Bonds, Commercial Paper → Promissory Notes; SDF, Interbank Call, Mutual Fund and Equity Purchase/Sale mapped to the new products). Batch Info has no subtitle (no helper subtext). Shared tables gained an optional `pageSizes` prop.

### 18C.1 Navigation and routes

**Sidebar › Operation** now holds two entries: **Deals** and **Processing Cycle** (the latter was "EOD Operations"; only its label, titles and breadcrumbs changed, its address is `/operation/eod-operations`). *Market Risks*, *Auxiliary Services*, *Utilities* and the old top-level *Batch Operations* are no longer in the Operation menu. *Market Risk* is now its own module (see the Market Risk document).

The Deals menu entry also owns the addresses under `/operation/batch-deals`.

| Route | Screen |
|---|---|
| `/operation/my-deals` | **Deals** list (single deals) |
| `/operation/my-deals/new?product=…&template=…` | New Deal (create page) |
| `/operation/my-deals/new?duplicate=REF` | New Deal prefilled from another deal |
| `/operation/my-deals/:ref` | Deal view page (the "Service" page) |
| `/operation/my-deals/:ref/edit` | Edit Deal (`?amend=1` = Amend Deal) |
| `/operation/my-deals/:ref/service` | Redirects to the deal view page |
| `/operation/deal-capture` | Redirects to Deals |
| `/workflow/deals/:ref` | Approver's review page for a deal in the workflow |
| `/operation/batch-deals/new` | Upload Batch Deal (create page) |
| `/operation/batch-deals` | Redirects to **Business Process › Workflow History** with **Mode = Batch** (`/business-process/workflow-history?mode=batch`) |
| `/operation/batch-deals/:ref` | Redirects to the batch's view page |
| `/business-process/workflow-history/batched/:ref` | **Batch view page** |
| `/workflow/batch-deals/:ref` | Approver's review page for a batch in the workflow |

References contain a `/`, so they are URL-encoded in addresses.

Breadcrumbs: Home › Operation › Deals › New / reference (› Edit). New batch: Home › Operation › Deals › New batch. Review pages: Home › Workflow › reference.


### 18C.2 Deals (single deals)

#### 2.1 List page (`/operation/my-deals`)

- Title **"Deals"**, subtitle *"View, manage, and create treasury deals, one at a time or in batches."* The **New Deal ▾** button is top right (see 2.2).
- The list is the **single deals only**. Batches are followed in Business Process (section 3); once a batch is fully approved its deals arrive here one by one, as single, Activated deals.
- **Toolbar:** search (reference or counterparty) · filters **Product, Status, Currency** · a **Settlement Date** range filter · Clear · CSV export (exports the filtered rows).
- **Columns:** **S/N, Deal Reference** (purple link), **Counterparty, Product, Start Amount, Balance Amount, Settlement Date, Trade Date, Status**, ⋮ actions. Sortable columns; **8 rows per page** (page-size choices 8 / 16 / 32). There is no column picker.
- Row click opens the deal view page.
- **Row ⋮ menu:** **View Details · Duplicate Deal · Deactivate.** Each item is disabled, with the reason as a tooltip, when the deal's status does not allow it (Duplicate needs a form for the product; Deactivate needs a deal in the workflow or Activated). Amending is done from the deal's own page (2.13).
- **Statuses:** Activated, Submitted, Pending, Rejected, Matured, Liquidated, Inactive.
- Empty states: *No deals yet — Create the first deal to see it here* (with the New Deal button) / *No matching deals*.
- The same table is also the **My Deals card on Home**, so the two always match.

#### 2.2 Starting a deal — "New Deal ▾"

The **New Deal** button (on Deals and on Home) is a primary button with a small menu laid out like Pull Account on Accounts: a heading *New deal* and two tiles.

| Tile | Text | Goes to |
|---|---|---|
| **Single Deal** | One deal, captured on the deal form | The product picker |
| **Batch Deal** | Many deals of one product, uploaded from a file | `/operation/batch-deals/new` (section 3) |

**The product picker** is a **three-column** modal, *New Deal — Select a product to get started.* Category › Product › Sub-product, no coloured icons, a footer showing the chosen path and **Cancel**:

1. **Category** (with a count of its products): Foreign Exchange, Fixed Income, Money Market, Derivatives, Funds & Fees, Equity.
2. **Product** — **27 products** across the categories:
   - *Foreign Exchange* (5): Spot, Outright Forwards, Swap, Non Deliverables Forwards, Non Deliverables Swap.
   - *Fixed Income* (4): Zero Coupon Bonds, Bonds, Promissory Notes, Collateral Management.
   - *Money Market* (5): Deposit / Placement / Taking, Lending, Call Account Trade, Call Deposit, Repurchasing Agreement.
   - *Derivatives* (7): Forward Rate Agreement, Interest Rate Swap, Cross Currency Swap, Total Return Swap, Currency Options, Future, Contract for Difference.
   - *Funds & Fees* (5): Funds, Fee, Portfolio, Optimal, Exchange Traded Funds.
   - *Equity* (1): Equity.
3. **Sub-product**, from a list built from existing data: currency pairs (FX; non-deliverable pairs for NDF/NDS), instruments (Treasury Bills, FGN Bonds, Promissory Notes), standard terms and CBN facilities (money market), currencies (call products), reference rates (FRA/IRS), underlying assets, and fixed lists for Funds, Fees, Portfolios, Optimal, ETFs and Equity types.
4. The create page opens with the sub-product's facts already filled in.

**Zero Coupon Bonds** sub-products: **Treasury Bill** (replaced "NTB 91-day"; keeps the same id so saved deals still resolve), NTB 182-day, NTB 364-day.

Important: for now **every product uses the Zero Coupon / Treasury Bill form** (same fields, dropdowns, documents). A product keeps only its own name, category, reference prefix (e.g. `ZCB`, `FXS`, `BND`) and sub-product list. Give a product its own form in `config/dealProducts.js` when its screens are supplied.

#### 2.3 Create page layout

- **Header:** back arrow, the **preview reference** (e.g. `ZCB2026/0000001`; a saved deal shows its own), a **queue badge** (**FO Input Queue**), subtitle `Category › Product › Sub-product`, the **layout icon** and **Change product** (opens the picker right here, over the form). When editing, the deal's status pill replaces *Change product*.
- Left **Deal Setup** menu: Deal Terms, Implied Terms, Security Information, Auxiliary Service, Deal Records, each with a captured counter (e.g. Deal Terms 2/12) and an overall "N of 13 captured" gauge.
- **Footer:** "Fields marked * are required", **Cancel** (asks to discard unsaved changes) and **Submit** (**Save Changes** when editing).
- **Callouts** appear when relevant: *Duplicated from {ref}* (terms copied; reference, documents and history are not, dates start fresh) · *Amending a deal* · a locked activated deal (*Its financial terms are locked…*) · *Booked before Deal Capture forms existed*.
- **Layout icon** (same icon as the Account create page): the page opens in the **balanced side-by-side view** by default. The icon switches to the original stacked view (titled sections, section tabs) and back. Not remembered between visits.
  - Balanced view: no section titles, lines or section tabs. The fields of the tab fill **two columns of about equal height**, in order.
  - Original view: titled cards (Basic Info, Amounts and Pricing, Booking and Settlement) with a section tab bar.
  - Deal Records always stays stacked with its own titles and tabs because it holds tables.

#### 2.4 Deal Terms (Treasury Bill form)

Fields, in order (* = mandatory):

| Field | Type | Notes |
|---|---|---|
| Deal Type | read-only | The product (for this form, the chosen sub-product, e.g. "Treasury Bill") |
| Common Reference | text | Optional |
| Counterparty * | lookup | See 2.5 |
| Direction * | select | Buy / Sell |
| Trade Date * | date | Defaults to today |
| Settlement Date * | date | |
| Face Value * | amount | Currency + amount (NGN default) |
| Discount Rate (%) * | percent | Starts from the sub-product's rate |
| Price * | calculated | `100 × (1 − rate × t)`, t = settlement → maturity, ACT/365, 4 decimals |
| Discounted Nominal * | calculated | `Face Value × Price / 100` |
| Deal Notes * | text area | Mandatory |
| Trading Book (Dealer) * | select | Mandatory (HFT 1…6, IGN, Treasury Financial Position) |
| Investment Type * | select | Held to Maturity / Held for Trade / Available For Sale |
| Process Action * | select | "Treasury Input"; also what the approver must choose before approving |

Removed from the old form (not captured any more): Type, Maturity Date (still set silently by the sub-product), Tentative Face Value, Current Yield, Investment Owner, Mutual Funds, Settlement Account (moved to Cashflow).

#### 2.5 Counterparty lookup

A counterparty is an **individual, a bank or a corporate organization**: legal entities of type **IND, BANK or CORP** with lifecycle **Enabled**. (Role-based filtering was removed; the Central Bank and mutual funds are therefore not offered.) The pop-up has search plus Type and Country filters.

#### 2.6 Implied Terms

Four read-only, calculated amounts (currency NGN by default):

| Field | Rule |
|---|---|
| Discount Amount | Face Value − Discounted Nominal |
| Discount Amortized | 0.00 when the deal is booked |
| Discount Amortized Adjustment | Discount Amount − Discount Amortized |
| Daily Discount | Discount Amount ÷ days from settlement to maturity |

#### 2.7 Security Information

| Field | Behaviour |
|---|---|
| Bond Issuer | Filled from the sub-product ("Federal Government of Nigeria"); locked once filled |
| Issue | Filled from the sub-product ("Treasury Bill"); locked once filled |
| Maturity Date | Filled from the sub-product; locked once filled |
| Days To Maturity | Calculated: trade date → maturity date |
| Day Count Basis | Select, default **Actual/Actual** (plus ACT/360, ACT/365, 30/360) |

Locked fields only lock when they have a value, so products without those facts still allow typing.

#### 2.8 Auxiliary Service (shown in the legacy image as "Ancillary Service")

| Field | Behaviour |
|---|---|
| Deal Status | Read-only, starts "New" |
| Dealer | Read-only: **the person who initiated the deal** (current user on create/duplicate; the creator when an approver or editor opens it). Never "System". |
| Counterparty Reference | Text |
| Confirmation Required | Yes / No, default Yes |
| Delivery Type | **Deliver Against Payment Confirmation** / **Receive Against Payment Confirmation** |
| Dealing Method | **Phone** / **Broker** |
| Portfolio | Held for Trade, Held to Maturity, Available for Sale, Fair Value Option |

**Currency Reporting** (read-only, each an amount beside the rate used):

- **Base FCY Equivalent – USD** = value in naira ÷ USD/NGN rate; second box = the rate (dashboard rate 1,627.50).
- **Local CCY Equivalent – NGN** = value in naira; rate 1.00.
- Works for NGN and USD deals only; other currencies show blank.

#### 2.9 Deal Records

- Sections: **Deal Liquidation**, **Cashflow**, **External Document** (link external documents), **Documents**, **Charges** (none configured yet), and, on an approver's review, **Queue History**.
- **Documents:** rules by product; for the Treasury Bill style form **Client Instruction is Required**; Customer Request Form, Allocation Notice and Evidence of Payment are optional (document types also include "Other"). Uploads are mock.
- **Cashflow:** **Charge Account** and **Settlement Account** (account pick-lists: active accounts in the settlement currency owned by the trading book's legal entity). The cashflow schedule table was removed from this section of the form.

#### 2.10 Validation, review and submit

1. **Submit** validates all fields (red errors, "N fields need attention", scrolls to and focuses the first problem, switching tab if needed). Required messages follow the field type ("Choose trading book.", "Enter deal notes.").
2. Settling on or after maturity is reported on the Settlement Date field.
3. If valid, the **review page** replaces the form in place: *Review before you submit* (or *…save* when editing). It shows everything captured, laid out like the form, read-only: every field group and Deal Setup area, then **External Document**, **Documents** and **Charges** ("None added." when empty). A sticky bottom bar says *Review before you submit — Nothing is submitted until you confirm.* with **Back to editing** (returns to the form with every entry intact) and **Submit** (**Confirm and save changes** when editing). The page header keeps the reference and queue badge.
4. On confirm the deal is saved with status **Submitted** in the first queue (**FO Input** for every category), creation is recorded in its queue history and activity. A success pop-up says *"{ref} was submitted to the {queue} for approval."* with **View record** on top and **Copy Reference** and back-to-list under it.

#### 2.11 Workflow and statuses

Queues depend on the category (every one starts at FO Input):

| Category | Queues |
|---|---|
| Fixed Income (incl. the Treasury Bill) | FO Input › CIO Approve › BO Authorizer › Internal Control › Management Sign-off |
| FX | FO Input › Middle Office Auth. › BO Input › BO Authorizer › Settlement Desk |
| Money Market | FO Input › BO Authorizer › Internal Control › Settlement Desk |
| Derivatives | FO Input › Middle Office Auth. › Risk Review › BO Authorizer › Internal Control › Management Sign-off |
| Funds & Fees, Equity (no queue list of their own) | FO Input › BO Authorizer › Internal Control › Management Sign-off |

Status rules:

| Status | Edit | Delete |
|---|---|---|
| Submitted / Pending / Rejected | Fully | Yes |
| Activated | Limited: Common Reference, Deal Notes, Charge/Settlement Account, Process Action (Amend Deal opens every term) | No |
| Matured / Liquidated / Inactive | No | No |

A **Rejected** deal can be edited and saved: it is resubmitted from the first queue (the queue history records *Resubmitted*).

Other state rules: **Deactivate** is allowed for deals in the workflow and Activated deals only; **Liquidate** only for Activated deals (the balance is liquidated and the deal marked Liquidated).

#### 2.12 Approving a deal (`/workflow/deals/:ref`)

The same create page, read-only, opened from Home › Workflow › Deal tab (row click or View details). A banner shows status and queue (*Submitted · BO Authorizer Queue*), with a hint of what approving does.

- **Process Action** is the only editable field; **it must be chosen before Approve is enabled**.
- Footer: the shared **decision bar** — **Cancel** and **Pend** (left), **Reject** and **Approve** (right). Each is disabled with a reason when not allowed (Pend only while Submitted; Approve/Reject while Submitted or Pending).
- **Approve**: confirmation prompt only, **no note field** ("It will move to the {next} Queue. This can't be undone."; at the last queue "This is the last approval: it will be activated and leave the workflow." and the deal lands on Deals).
- **Reject** and **Pend**: a **mandatory Reason** is entered in the confirmation dialog. Reject: "It goes back to the person who submitted it. This can't be undone." Pend: "It stays in this queue as Pending until it is approved or rejected."
- The reason shows in the queue history and in the status banner.
- The approver sees the dealer as the deal's creator.

#### 2.13 Deal view page

- Left master list of deals, hero (reference, counterparty, product, status, trade/settlement/currency), fact cards (Start Amount, Balance Amount, Trade Date, Settlement Date), and a workflow callout for deals still in the queues.
- **Header menu "Manage service ▾":** **Amend Deal** (opens the deal for editing with every term changeable; available for any status as long as the product has a form) · **Cancel** · **Dematerialize** (shows *"isn't available yet"*) · **Confirmation** (opens the Swift Message tab) · **Manual Posting** (opens the Posting tab).
- **Tabs:** **Summary, Service History, Posting, Charges, Swift Message, Cashflow, Settlement, Balance, Queue History, Liquidation, External Doc., OS Error.**
- **Summary:** a card per area (Deal Terms groups, Implied Terms, Security Information, Auxiliary Service) plus Activity (creation, edits with old → new, workflow events) in the Activity side panel.
- **Service History** rows have ⋮ **View details** and **Reverse Deal** (reverses a liquidation, or deactivates a deal as Reversed).
- **Cashflow tab:** Charge and Settlement Account above the schedule table (the table is still shown here).
- **Liquidation tab:** a **Liquidate** button and the liquidation records.
- Posting, Swift Message, Settlement, Balance and OS Error are mock/empty states for now.


### 18C.3 Batch deals

A **batch** = one uploaded file of deals for one **product and sub-type**. A batch goes through the same approval workflow as a deal, and its deals become single deals once it is fully approved.

> **Where batches live now.** Batches are **not rows of the Deals table** and there is no "Batch Deals" menu entry. You *create* a batch from Deals › New Deal › **Batch Deal**; you *follow* it in **Business Process › Workflow History** (Mode **Batch**); an approver reviews it from Home › Workflow › **Deal** (Mode **Batch**).

#### 3.1 Upload page (`/operation/batch-deals/new`)

A page (not a modal), same create-page style as the other forms.

- **Header:** the preview batch reference (e.g. `BTCH8393`; the saved batch's after submitting) and subtitle **"Upload Batch Deal"**; layout icon top right. No queue badge.
- **Layout:** opens **side by side**: **Basic Info** (Deal type + Deal sub-type) on the left, **Deal File** on the right, no titles in the balanced view; the icon switches to the stacked original.
- **Fields:** **Deal type*** (the product catalogue) and **Deal sub-type*** (disabled until a type is chosen), plus the **Deal File**.
- **File:** click or drag-and-drop **.xls, .xlsx, .csv, up to 10 MB**. Wrong type, empty or too big files are refused with a message. A chosen file "uploads" with a progress bar to 100% (about 1 s) and a green tick. Remove with ✕. **Submit is disabled while uploading.**
- **Reading the file:** a **.csv** is parsed; a **.xls** (the template's HTML table) is read in the browser; both are matched to the template's columns **by header name** (a file with no header row is read in template order). A file that does not match is refused: *"This file doesn't match the deal template. Download the template and try again."* A **.xlsx** cannot be read in the browser, so it is filled with **sample rows** (5–40, from the file size) so the flow can still be shown.
- **Deals in the File** (appears full width once the file has uploaded and been read, in either layout): the deals **editable in place before submitting**:
  - a bar: *N deals · Start amount X* and *· n cells to fix*;
  - table **# · Deal Reference · Counterparty · Product · Currency · Start Amount · Balance Amount · Settlement Date · Trade Date · (remove)** with an input per cell; currency is upper-cased to 3 letters, amounts reformat with thousands separators and two decimals, dates use a date picker;
  - **Add row**, **Clear and re-upload**, and a remove (trash) button on each row;
  - cell checks (red border, tooltip): every cell is required; *Use a 3-letter code*; *Enter an amount* (greater than zero); *Enter a date*. Problems in rows read from the file show at once; in added rows after a Submit attempt.
- **Template:** "Don't have the template?" **Download template** (outlined button with a menu): **Excel (.xls)** or **CSV (.csv)**, named `{Product}-batch-deals-template`. Columns: Deal Reference, Counterparty, Product, Currency, Start Amount, Balance Amount, Settlement Date, Trade Date, plus one sample row.
- **Submit:** validates (*Choose the deal type / sub-type / the file*, *Add at least one deal*, *Fix the highlighted cells*, *Wait for the file to finish uploading*), saves the batch with status **Submitted** in the **FO Input** queue (the deals are the ones in the editable table). Success pop-up: *"{n} deals in {ref} were submitted for approval. The batch is now in the FO Input queue."* with **View Batch**, **Copy Reference** and **Back to Batched Deals**.
- Cancel / leaving with unsaved input asks *Discard this batch?*.

#### 3.2 Batches in Workflow History (Mode = Batch)

`/business-process/workflow-history?mode=batch` (also described in the Business Process document). There is **no Batched Deal tab**: batches are rows of the same table, picked out with the **Mode** filter (Single / Batch).

- **A batch row:** Reference (the batch reference, link) · Product · Event ("Batch Deal Approval") · Customer/Item (*{n} deals*) · Originator · Amount (the start amount) · **Where It Is Now** (the queue, or *Activated in Deals*) · Last Activity · Status · ⋮ **View Details**.
- **Status tabs:** a batch sits under **Waiting** while Submitted or Pending, **Completed** once Activated, **Stopped** when Rejected.
- **Batch statuses** (shown on the batch's own page): **Submitted, Pending, Rejected, Activated.** Seed data has **18 batches** (a few Submitted/Pending/Rejected so the workflow has items).

#### 3.3 Batch view page (`/business-process/workflow-history/batched/:ref`)

Header **"Batched Deal"**. Left master list of batches, then:

1. An *In the workflow* banner (Submitted / Pending / Rejected only) saying which queue it waits in.
2. **Hero**: product, sub-type, status, "Submitted <date time>", "N deals".
3. **Fact cards**: Deals in batch, Start amount, Balance amount.
4. **Batch Info**: Batch Reference, Product, Sub-Type, Submitted Date & Time, Uploaded By.
5. **Deals** table (count badge): columns **S/N, Deal Reference, Counterparty, Product, Start Amount, Balance Amount, Settlement Date, Trade Date**. The "+" only **shows/hides** these columns; users cannot add columns. Toolbar uses the same filters as My Deals (Product, Currency, Settlement Date range, search), no export, 10 rows per page (10 / 20 / 50).
6. **Activity** (Activity side panel): oldest-first timeline of every queue decision (Submitted, Approved, Pended, Rejected, with user, time, reason) ending with a **Current queue** entry for batches still in the workflow.
7. "Batch not found" if the reference does not exist.

#### 3.4 Approving a batch (`/workflow/batch-deals/:ref`)

Opened from Home › Workflow › **Batch Deal** tab. The deals table is placed right after the header so the approver sees it without scrolling.

- Header: back arrow, batch reference, subtitle `Product › Sub-Type`, **queue badge on the right** (e.g. "BO Authorizer Queue"); no summary cards, no queue history.
- Order: banner (*status · queue Queue*, with what approving does) → hero → **Deals** table (no count badge) → Batch Info.
- Sticky bottom bar: the shared **decision bar** — **Cancel** and **Pend** (left), **Reject** and **Approve** (right).
- **Approve**: prompt only, no note. Moves to the next queue. In the last queue it **Activates** the batch (queue cleared), **adds its deals to Deals as single, Activated deals** (deals already on file are left alone), and lands on Workflow History with Mode = Batch; otherwise back to Home.
- **Reject** and **Pend**: mandatory **Reason**. Reject is final ("This can't be undone."); Pend keeps the batch Pending in its queue.
- Queues: **FO Input › BO Authorizer › Internal Control › Management Sign-off**.
- A batch that is not in the workflow shows *"{ref} isn't in the workflow — It is {status}, so there is nothing to review."*


### 18C.4 Workflow (Home) integration

Home › **Workflow** card has tabs **Deal · Settlement · Limit** (no Batch Deal tab). Each tab's toolbar has a **Mode** filter (**Single / Batch**) beside Status: uploaded batches show under **Deal** with Mode **Batch**. The Deal tab reads the live stores; Settlement and Limit show placeholder mock tasks.

- Columns show **Product** (not type), the previous → current **Queue**, **Originating User**, submitted time, status.
- Row click or **View details** opens `/workflow/deals/:ref` or `/workflow/batch-deals/:ref`.
- Only items in the workflow (Submitted, Pending, Rejected) appear; activated items leave the card.
- Search, a Status filter and CSV export are on the card; paging is 8 / 16 / 32.
- The **New Deal ▾** menu and the My Deals card on Home behave exactly as on the Deals page.


### 18C.5 Shared behaviour

#### 5.1 Data table style (all lists)

Applied from `TABLE_STYLE.md`: white 14px-radius card, no border or shadow; 34px-tall toolbar controls (12px 16px padding, 6px gap) with a 34×34 export button; header band `#f3f2f6` with 12px bold near-black text, 1px top and 2px bottom line, 45%-opacity sort arrows; 48px rows with `--line-2` dividers and violet hover; first and ⋮ columns pinned with a 1px hairline; values on one line (wrapping columns truncate with "…" at 420px); status pills and pagination as specified. Tokens: `--surface`, `--surface-2`, `--surface-3`, `--line-2`. The compact sizes are preserved. A dark theme now also exists (account menu › Dark theme).

#### 5.2 Create-page layout toggle

`useWideLayout(initial, { showInV2 })` in `components/LayoutToggle.jsx`. Most create pages start stacked; **Deals and the batch upload start side by side**, and show the icon in every app version.

#### 5.3 Approval dialogs (shared `WorkflowDecision` bar)

Approve = confirmation prompt only. **Reject and Pend require a Reason.** This applies to both deals and batches, from one shared component. Destructive confirmations end "This can't be undone."

#### 5.4 Activity

A deal's, a batch's and every approval-store record's activity is shown in the **Activity side panel** (header activity icon), not as an inline card.

#### 5.5 Entry-mode tab

No Manual Entry | Prefilled Fields tab (removed on request). Tab-key quick fill fills a create form.

#### 5.6 Other

- Counterparty lookup rules (2.5), Treasury Bill sub-product (2.2), Dealer rule (2.8).
- Permissions: `CAN_MANAGE_DEALS` and `CAN_MANAGE_BATCHES` are always true in the prototype; their messages read *"You need the "Manage Deals" permission"*.


### 18C.6 Mocked data and open points

Mocked / in memory: all stores (deals, batches), uploads (a .csv and the template's .xls are read in the browser; **.xlsx is not parsed**; nothing is stored), permissions, FX rate (dashboard 1,627.50), account and counterparty lists, document uploads, Swift / Posting / Settlement / Balance / OS Error tabs.

Open points / decisions to confirm:

- All 27 products share the Treasury Bill form until their own forms are supplied.
- The legacy screens marked some fields mandatory that are optional here (Common Reference; Face Value is mandatory here but not in the legacy image). Only Trading Book and Deal Notes were changed to mandatory on request.
- The legacy image heading says "Ancillary Service"; the app tab and details page still say "Auxiliary Service".
- The deal view page's Cashflow tab still shows the cashflow schedule table.
- Currency Reporting uses the dashboard rate (1,455.00 appears in the legacy image).
- Funds & Fees and Equity products use the default four queues (no list of their own).
- The batch-approval success path lands on Workflow History (the constant is still named for the old Deals list); the batch view page's *Batch Info* panel subtitle reads "List of uploaded documents on this batch".
- The deal view page's classic (Version 1.1 / 2) variant and its Edit/Delete row actions are kept in the code but are not reachable: the app uses one design.
- No credit or market-risk limit (Configuration › Limits) is checked when a deal is captured or approved.


### 18C.7 File map

| Area | Files |
|---|---|
| Product catalogue (27), Treasury Bill form, sub-products, counterparty rule, Cashflow accounts, documents | `src/config/dealProducts.js` |
| Implied Terms, Security, Auxiliary, Currency Reporting fields | `src/config/dealAreas.js` |
| Deals store, rules, calculations, validation, workflow, `addFromBatch` | `src/data/deals.js` |
| Deal create / edit / review page | `src/pages/DealFormPage.jsx` |
| Deal review page (before submit) | `src/components/DealReview.jsx`, `DealReview.css` |
| Deal view page | `src/pages/DealDetailsPage.jsx` |
| Deals list and Home card | `src/pages/DealsListPage.jsx`, `src/components/MyDealsTable.jsx`, `src/hooks/useDealActions.jsx` |
| New Deal menu and product picker | `src/components/NewDealMenu.jsx`, `NewDealDialog.jsx` |
| Deal sections (documents, charges, cashflow, liquidation) | `src/components/DealSections.jsx` |
| Shared approver bar (Approve / Reject / Pend) | `src/components/WorkflowDecision.jsx` |
| Batch store and workflow, seed batches | `src/data/batchDeals.js` |
| Batch pages | `src/pages/BatchDealFormPage.jsx`, `BatchDealDetailsPage.jsx`, `BatchDealPages.css` |
| Editable deals table, file reading | `src/components/BatchDealsEditor.jsx`, `src/utils/batchFile.js` |
| Batch activity timeline | `src/components/BatchAuditTrail.jsx` |
| Workflow History (batches: Mode = Batch) | `src/pages/BpRunPages.jsx` |
| Layout toggle, form layout, entry tab | `src/components/LayoutToggle.jsx`, `FormLayout.jsx`, `FormSection.jsx` |
| Table style | `DataTable.css`, `TableToolbar.css`, `Pagination.css`, `FilterSelect.css`, `Panel.css`, `src/styles/global.css` |
| Routes, breadcrumbs, menu, Home workflow | `src/App.jsx`, `src/hooks/useBreadcrumbs.js`, `src/config/navigation.js`, `src/pages/HomePage.jsx` |


### 18C.8 What changed since the previous version

For readers of the earlier "My Deals and Batch Deals" document:

| Area | Before | Now |
|---|---|---|
| Menu | Operation › My Deals, Batch Deals, Market Risks, Auxiliary Services, Utilities | Operation › **Deals**, **Processing Cycle** (Market Risk is its own module) |
| Page name | "My Deals" | **"Deals"** (the Home card keeps "My Deals") |
| New Deal | One button into the product picker | **New Deal ▾** menu: *Single Deal* / *Batch Deal* |
| Product picker | Category → product → sub-product | The same, as a **three-column modal**; 27 products |
| Row menu | View Details, Edit Deal, Duplicate, Deactivate, Delete | **View Details, Duplicate Deal, Deactivate**; amend/cancel from the deal page's **Manage service ▾** |
| Columns | Included a column picker "+" | No column picker; 8 rows per page |
| Review before submit | A pop-up | A **page** with a sticky Back to editing / Submit bar |
| Batch list | A Batch Deals list (then rows in Deals) | **Workflow History**, Mode = Batch |
| Batch upload | File only; deals worked out from the file size | File is **read** (.csv / .xls) and its deals are **editable in place** before submitting |
| Batch view address | `/operation/batch-deals/:ref` | `/business-process/workflow-history/batched/:ref` (old address redirects) |
| Batch approval | Last queue activates the batch | Also **adds its deals to Deals** as single, Activated deals |
| Approval dialogs | Built separately for deals and batches | One shared `WorkflowDecision` bar |
| Activity | Inline card | **Activity side panel** |


## 18E. Operation → Processing Cycle

`/operation/eod-operations` — the control room for tonight's end-of-day run (unchanged in this revision). Data `data/eodOps.js`; page `EodOperationsPage` (`EodOperationsPages.css`). `PageHeader` "Processing Cycle", a demo bar (**Scenario** Normal / Warning / Blocker / Old checks, **Rerun needs approval** switch, **Reset run**), then `Tabs`: **Live Operation** (`Activity`, "Live" while running), **Exception & Recovery** (`AlertOctagon`, open count, red when > 0), **Period Close** (`CalendarCheck2`, "EOM / EOY"), **History & Audit** (`History`, "Audit log"), **System Diagnostics** (`MonitorCog`, "IT & Support"; IT users only).
* **Live Operation** (`EodOpsLive`) — four cards (**Schedule** start → deadline, business date, previous day; **Forecast** finish and headroom or "SLA at risk"; **Progress** stages done/running/waiting/attention; **Deal scope** deals, books, exceptions), **Run checks now** (the pre-run checklist turns green / amber / red), **Start EOD run** (warnings need a **Reason**, logged as an override), a per-stage timeline with the deadline and "Now" lines, stage details (impact, metrics, dependencies, logs), the scripted incident (stage 03 finds 5 FX deals in Book X failing on a missing EUR/USD fixing; stages 04–09 wait), and the **Completion Report** (1,000 eligible, 995 straight-through, 0 variance, completeness certificate export).
* **Exception & Recovery** (`EodOpsExceptions`) — the failed-deal queue (Exception ID, age, "Blocking EOD", stage / processor, scope, issue, severity, status, owner): **Investigate** → **Investigation notes\*** → **Record correction** → Ready for Rerun → **Rerun N deals** (shows exactly what reruns and what is untouched; **What’s been done\*** required). Logs with an "Explain these logs" helper ("AI-generated · check before acting"), affected deals, lineage. A requester can't approve their own rerun.
* **Period Close** (`EodOpsPeriodClose`) — EOM / EOY: EOD completion → prerequisites grid (30 business days or 12 months) → adjustments → GL posting → reconciliation (variance 0) → sign-off (locks the books). Open exceptions can be resolved, viewed, or waived (**Waiver Reason\***).
* **History & Audit** (`EodOpsHistory`) — execution history (replayable) and a write-once audit history.
* **System Diagnostics** (`EodOpsDiagnostics`) — workers, latency, backlog, gateways, jobs, logs, the last 30 runs per stage.

---

## 18G. Business Process

> **As built in this project (12 Nov 2026).** Library forms use **Cancel · Save as draft · Submit for approval** (house rule); the designer keeps *Save draft / Publish*; New workflow has Cancel · **Create workflow** only (creating it makes the draft). A live item with a change waiting stays *Active* with a small "Change pending" tag. Seeded changes from other users (ICQ04 edit, API-004 new, EVT-003 deactivation, TR-003 rejected, SKL-003 / DR-003 drafts) give the demo something to approve. Workflow ids are the product–action pair (e.g. `spot-create`); the workflow products use the spec's eight names. "Add a step" opens an inline palette of the eleven step types. Approval-level decisions in the demo split at NGN 100m / 1bn (Standard / Senior / Executive); Yes/No rules at NGN 500m. Files: `config/businessProcess.js`, `data/bpLibrary.js`, `bpLibrarySeeds.js`, `bpLibraryData.jsx`, `bpWorkflows.js`, `bpBlocks.js`, `bpRuns.js`, `components/BpDesigner.jsx`, `BpViewers.jsx`, `BpEditors.jsx`, `BpRows.jsx`, `BpApprovalBanner.jsx`, `pages/BusinessProcessRoutes.jsx`, `BpLibraryPages.jsx`, `BpWorkflowPages.jsx`, `BpRunPages.jsx`, `BpLibrary.css`, `BpFlowSteps.css`, `hooks/useBpCrumbs.js`. The older Home *My Work* card is untouched.

### 18G.1 Purpose and menu

Business Process is where operations and IT teams decide **how work moves through Egora, without code**: which steps a deal goes through, who does each one, what rules decide the path, which outside systems are called, and what happened to every transaction afterwards.

It is **its own sidebar entry**, placed between Configuration and Operation, independent of Administration, Static Data and Deals. It uses Egora's own tables, forms, view pages and Activity side panel. Nothing of the source specification's look (the "Kachasi" design) is copied.

#### Sidebar → Business Process

| Order | Menu label | Page | What it holds |
|---|---|---|---|
| 1 | **Workflows** | `/business-process/workflows` | One workflow per product and action, plus "Setup changes" for non-deal records |
| 2 | **Queues** | `/business-process/queues` | Where tasks for people wait, who works them, how long each may take |
| 3 | **Decision Rules** | `/business-process/decision-rules` | Decision tables that answer a question ("which approval level?") |
| 4 | **Transformation Rules** | `/business-process/transformation-rules` | Field mappings that reshape deal data (e.g. into a SWIFT message) |
| 5 | **Integrations** | `/business-process/integrations` | Three tabs: APIs · Events · Connections |
| 6 | **Checklist Items** | `/business-process/checklist-items` | Checks a person, a rule or an API must pass at a step |
| 7 | **AI Skills** | `/business-process/ai-skills` | Two tabs: AI skills · AI agents |
| 8 | **Templates** | `/business-process/templates` | Two tabs: Starting points · Reusable steps |
| 9 | **Workflow History** | `/business-process/workflow-history` | Every run and every batch (Mode filter: Single / Batch) |

Visiting `/business-process` redirects to Workflows. Breadcrumbs follow the menu (`Home › Business Process › Queues › Treasury input queue`).

The pages are added to the **Authorities** list automatically (`sidebar.<page>` codes), so a system role can be given access to them (see the Administration document).


### 18G.2 Routes

| Route | Screen |
|---|---|
| `/business-process/workflows` | Workflows list (`?tab=setup` for Setup changes) |
| `/business-process/workflows/new` | New workflow form (`?kind=setup`, `?product=…&action=…`, `?record=…` prefill it) |
| `/business-process/workflows/:id` | Workflow view page |
| `/business-process/workflows/:id/design` | Workflow designer |
| `/business-process/queues` · `/new` · `/:id` | Queues list · create · view |
| `/business-process/decision-rules` · `/new` · `/:id` | Decision rules |
| `/business-process/transformation-rules` · `/new` · `/:id` | Transformation rules |
| `/business-process/checklist-items` · `/new` · `/:id` | Checklist items |
| `/business-process/integrations` | Integrations (`?tab=apis`, `events`, `connections`) |
| `/business-process/integrations/apis/new` · `/:id` | API create · view |
| `/business-process/integrations/events/new` · `/:id` | Event create · view |
| `/business-process/integrations/connections/new` · `/:id` | Connection create · view |
| `/business-process/ai-skills` | AI Skills (`?tab=skills` or `agents`) |
| `/business-process/ai-skills/skills/new` · `/:id` | AI skill create · view |
| `/business-process/ai-skills/agents/:id` | AI agent view (read only) |
| `/business-process/templates` | Templates (`?tab=starting` or `reusable`) |
| `/business-process/templates/items/new` · `/:id` | Template create · view |
| `/business-process/workflow-history` | Workflow History (`?mode=batch` opens it with Mode = Batch; the old `?tab=batch` does the same) |
| `/business-process/workflow-history/:id` | Workflow run page |
| `/business-process/workflow-history/batched/:ref` | A batch's view page (see the Deals document) |

`…/:id/edit` on any library item redirects to the item's own page already in edit mode (editing happens in place).


### 18G.3 Rules shared by every library item

Queues, decision rules, transformation rules, APIs, events, connections, checklist items, AI skills and templates all follow **one set of rules**, implemented once (`data/bpLibrary.js`).

#### 3.1 Status life cycle

```
Draft ──Submit──► Pending approval ──Approve──► Active ──Deactivate (approved)──► Deactivated
   ▲                    │                          │                                  │
   └────── Reject ──────┘                          └──── Reactivate (approved) ◄──────┘
```

| Status | Meaning |
|---|---|
| **Draft** | Being written. Not usable anywhere. |
| **Pending approval** | Waiting for a second person. |
| **Active** | In use. |
| **Deactivated** | Switched off, kept for history. |

#### 3.2 Maker–checker

- Nothing changes live without a **second person**. The person who submitted a change **cannot approve it** ("You can't approve your own change").
- **Reject needs a reason.** A rejected new item returns to Draft; a rejected change keeps its text as a draft of the next version. The page shows a red *Rejected* banner with the reason and **Edit and resubmit**.
- **Deactivating** or **reactivating** an item also goes to a second person.

#### 3.3 Versions, never overwrites

- Editing an **Active** item makes a **draft of the next version**. The active version keeps running (status stays *Active*, with a pending change) until the change is approved.
- **Save draft** keeps the text without sending it for approval. **Submit for approval** sends it. A saved draft shows a blue banner (*A draft of version N is saved* — **Discard draft** / **Continue editing**).
- On approval the version number goes up (v1 → v2); the **previous version is kept** so a change can be compared with it (Transformation rules show the comparison).

#### 3.4 Go-live date

When the approver approves a **change to an existing item**, the approval dialog offers *As soon as it is approved* or *On a date*, plus an optional comment. If a future date is chosen the item shows "approved, waiting for its date" and the **previous version keeps running until that date**.

#### 3.5 History and the Activity panel

Every item keeps a history of `{ version, changed at, changed by, action, summary }` (created draft, saved draft, submitted, approved, new version, rejected, deactivated, tested). It is shown **only in Egora's Activity side panel** (the page header's activity icon). There is no inline Activity card and no Version history table on view pages.

#### 3.6 "Used in" is always visible

Each view page lists where the item is used (workflows and other items), so people know what a change affects.

- An item **in use cannot be deleted** ("… is in use (N places) and can't be deleted").
- An item used by a **published** workflow cannot be **deactivated**.
- A draft cannot be deactivated (delete it instead). An item with a change awaiting approval cannot be edited, deactivated or deleted.

#### 3.7 Approval banner (`BpApprovalBanner`)

| Banner | Shown when | Actions |
|---|---|---|
| **Pending approval** (amber) — title says *New {thing}*, *New version of the {thing}*, *Deactivation* or *Reactivation* | A change is waiting | **Approve** (edits open the go-live dialog) · **Reject** (reason required). The maker sees "You can't approve your own change". Lists each changed field *old → new*. |
| **Rejected** (red) | A change was turned down | **Edit and resubmit** |
| **Approved and waiting for its date** (blue) | A future go-live date was set | — |
| **A draft of version N is saved** (blue) | A draft exists | **Discard draft** · **Continue editing** |

#### 3.8 Audit

An approved change is also written to **Administration › Audits** (objects such as *Business Process Queue*), one row per changed field.

#### 3.9 Status pills

Draft · Pending approval · Active · Deactivated, and for workflows: Published · Unpublished changes · Not set up · Not used (see §4.2).


### 18G.4 Workflows

A **workflow** is the ordered set of steps a transaction goes through for **one product and one action**. Workflows are built in the designer (§5) and published with a reason.

#### 4.1 Products, actions and record types

- **Product workflows** are for deals. The eight products that carry workflows (from the Deals catalogue): **Spot, Outright Forwards, Bonds, Zero Coupon Bonds, Deposit / Placement / Taking, Repurchasing Agreement, Interest Rate Swap, Forward Rate Agreement**.
- **Actions** (eight, for every product): **Create · Amend · Authorise · Cancel · Inquiry · Manual posting · Settle · Close**.
- **Setup changes** use the same engine for records that are not deals. Four **record types** register what starts a workflow:

| Record type | Area | Actions that start a workflow |
|---|---|---|
| EOD processor | End of day | Upload new version · Retire version · Change settings |
| Decision rule | Business Process | Change a live rule |
| Queue | Business Process | Change a queue |
| User role | Administration | Change a role · Create a role |

  The *Setup changes* tab also lists each record type's actions, what describes a record on tasks and in history, its system steps (e.g. *Activate EOD processor version*, *Apply role change*) and its events.

#### 4.2 Workflow statuses

| Status | Meaning |
|---|---|
| **Not set up** | The product/action pair has no workflow yet. |
| **Draft** | Built, never published. Cannot be used. |
| **Published** | Live; new runs use it. |
| **Unpublished changes** | Live, and a saved draft of changes has not been published. The published version keeps running. |
| **Not used** | The bank does not use this action; hidden from users. |

#### 4.3 Workflows list (`/business-process/workflows`)

- **Header:** "Workflows" — *One workflow per product and action, built in the designer. Setup changes use the same engine for anything that isn't a deal.* **Button:** *New workflow*.
- **Tabs:** *Product workflows* · *Setup changes* (each with a count of set-up workflows).
- **Toolbar:** search (product, action, code, id) · filters **Product** (or Record type), **Action**, **Status** · CSV export.
- **Columns:** Product (or Record Type; link) · Action · Code · Starts When · Steps · Version · Last Published (or "Live dd/mm/yyyy" while waiting for a go-live date) · Status · ⋮ Actions.
- **Row actions:** View · Create workflow *(when not set up)* / Design · Mark as used *(when not used)* · Edit code · Start a run *(published only)* · Copy steps from another product · Save as template · Mark as not used · Discard changes *(when a draft exists)*.

#### 4.4 New workflow (`/business-process/workflows/new`)

A create page in the Egora pattern (layout toggle in the header, Cancel left, **Create workflow** right). It creates a **draft** and opens the designer; **nothing is live until published.**

| Section | Fields |
|---|---|
| **Workflow** | Type* (*Product workflow (a deal)* / *Setup change (any other record)*) · Code (optional, up to 8 characters, upper-cased) · Product* or Record type* · Action* |
| **How it starts** | Start trigger — *Someone starts it* / *A message arrives* / *A change is submitted* (deal workflows get the first two; set-up workflows get the last) · if a message: **Messages that start it*** (MT300, MT320, MT103, MT202, pacs.008, pacs.009, FIX trade capture) · **Workflow-wide event** toggle with Event name and *Then the run goes to* |
| **Starting point** | *Blank* (one Input step, you add the rest) · *Copy an existing workflow of this product* · *A template* (a Starting point template) |

Validation: product/record type, action, messages (if message-started), event name/target (if on) and the copy/template source are required. If the product + action already has a workflow, the Action field says so and points to the existing one.

#### 4.5 Workflow view page (`/business-process/workflows/:id`)

Master/detail: a searchable list of workflows on the left (name and "code · status"), the workflow on the right. Header: **Design** and a ⋮ menu with the row actions.

**Banners (when relevant):** *This action has no workflow yet* (with Create workflow) · *The bank doesn't use this action* (Mark as used) · *You have unpublished changes* / *This workflow is a draft* (Continue designing · Publish) · *Published, waiting for its go-live date*.

**Body, in order:**

1. **Hero** — workflow icon, code tag, "Product › Action", status; highlights: version, start trigger, workflow-wide event.
2. **Fact cards** — Version · Steps · Starts when · Last published.
3. **Workflow information** — Product/Record type · Action · Code · Workflow · Kind · Status · Published version · Last published by.
4. **Steps** — the flow, read only. When both a published version and a draft exist, a switch **Published vN | Draft** chooses which to view.
5. **Start and events** — how it starts; the workflow-wide event.
6. **Library items it uses (N)** — Kind · Name (link) · Used by step.
7. **Publish history (N)** — Version · Date · Published By · Reason · Changes · Summary ("n → m steps"); a row opens a dialog showing the steps before and after.
8. **Recent runs (N)** — Reference (link to the run) · Customer · Ran On (version) · Status · Last Activity.
9. Activity panel (publish history entries).

#### 4.6 Drafts, publishing and go-live

- **Save draft** keeps the changes; the published version keeps running ("Draft saved. The published version keeps running").
- **Publish** needs: no designer issues (see §5.3) and a **reason**. The dialog asks *When it goes live*: **As soon as it is published** or **On a date** (the previous version runs until then).
- Every publish adds a history entry: version, date, who, reason, number of changes, a summary and the steps before and after.
- **Runs already started finish on the version they started on** (each run keeps its own copy of the steps).
- Marking an action **Not used** hides it; marking it **used** restores it.

#### 4.7 Start a run (demo)

Row action **Start a run** (published workflows only) opens *Start {Product › Action}*: Deal reference (generated if empty), Counterparty (default "Dangote Industries"), Amount (default 45,000,000), Currency (NGN/USD/EUR/GBP). For workflows with an API or system step a checkbox **Make the first API or system step fail, to see how a failure is handled**. Set-up workflows ask only for the item. Starting opens the new run in Workflow History.


### 18G.5 The workflow designer and its eleven step types

`/business-process/workflows/:id/design`. Header: back arrow, **Design {Product › Action}**, subtitle (*Version N is live. Your changes are saved as a draft until you publish.* or *This workflow is a draft…*), buttons **Cancel · Save draft · Publish**.

- **Tabs:** *Steps* (with a count; a red mark when there are issues) · *Start and events*.
- **Steps tab:** an ordered **flow** with **Add a step** at the end of the flow and inside each path. Selecting a step opens its **settings panel** beside the flow. Each step has **Move up · Move down · Remove**.
- **Start and events tab:** the start trigger (and the messages that start it) and the **workflow-wide event** ("if a named event happens at any point, the run goes to: Stop and exit / Exceptions queue / Cancel deal workflow").
- Leaving with unsaved changes asks **Save draft / Discard**.
- The same designer is read-only on the view page and is also used inside the **Template** form.

#### 5.1 The eleven step types

| Type | Purpose | Main settings |
|---|---|---|
| **Participant** | A task for a person, created in a **queue** | Queue · Task kind (**Input** captures · **Review** checks and passes on · **Authorise** approves) · Roles · Approvals needed (1 or 2) and Order (any order / one after another) · Outcomes (approve, reject, return to maker, request info) and custom outcomes · "A reason is required to reject or return" · Checklist items · SLA value and unit · Escalate to · Notify (in-app, email) · **Who can see or edit which fields** (default for the form: editable / read-only, plus per-field overrides) |
| **System step** | Something the system does (post entries, update a position) | Action* · Wait for the response · On failure (*Exceptions queue* / *a queue* / *flag for resend and carry on*) · Retry automatically + Retries · Notify roles |
| **Call an API** | Calls an integration from the library | API · Inputs/outputs · Reply (*Now* / *Later — wait for an event*, with Event, Time limit and Unit) · Request and Response transformation · Retries · Failures that count (4XX, 5XX, Timeout) · On failure |
| **Transform data** | Runs a transformation rule on the deal data | Transformation rule · Save the result as · From · To |
| **Decision** | Chooses a path | Decide using (*A decision rule* / *Simple conditions*) · Rule (shows the answers it gives) or conditions · **If nothing matches, go to** (a path) · **Paths** (named; each holds further steps) |
| **Parallel** | Runs several paths at once | Continue when (*All paths finish* / *Any one path finishes*) · Paths |
| **Wait** | Pauses the run | Wait for *An event* (Event*, Time limit*, Unit, *If nothing comes, go to* Exceptions queue / Carry on / Stop the run) · *A date* (date field on the deal, days after/before) · *A length of time* |
| **Repeat for each** | Runs the inner steps once per item | List* · Run (one after another / all at once) · Continue when (all finish / a set number finish) |
| **Reusable step** | Runs a reusable step from Templates, like a sub-workflow | Reusable step* · Version (*Linked: follows new approved versions* / *Fixed to one version*) · Inputs/outputs |
| **Send message** | Sends a message or raises an event | Send (*A message* / *Raise an event*) · Message template* · Channels (Email, In-app) · To · Cc (deal parties, staff or teams only — outside addresses cannot be typed) · or Event name and Payload fields |
| **AI agent** | A provided AI agent does part of the work | Agent* · Autonomy (**Advise**: findings only · **Suggest**: fills in or drafts, a person confirms · **Autonomous**: within what the agent may do) · Instructions in plain words · AI skills to use · Reads from · Checks against · Gives back |

Every step also has: **Step name*** and an optional **Label on the flow**, and three optional rule groups:

- **If it's late** — send a reminder · escalate to another queue.
- **If it fails** — go to the Exceptions queue or a named queue.
- **If an event happens meanwhile** — react to a named event while the step waits, then *Stop the run / Go to a named step / Go to a queue*.

#### 5.2 Fields a rule or condition can read from the deal

Deal amount · Currency · Trade date · Value date · Maturity date · Counterparty · Product · Rate or price · Trading book · Confirmed · Deal reference. Field types: Number, Amount, Currency, Date, List, Customer, String, Boolean (each with its own list of operators — *is, is not, is one of, is above, is at least, is below, is between, is after, is before*).

#### 5.3 Checks before publishing

Publishing is blocked until every issue is fixed; the issues are listed in an amber banner, and clicking one selects the step.

| Step | Issue |
|---|---|
| Any | Missing step name |
| Participant | Missing queue · No role assigned |
| Call an API | No API chosen |
| System step | Missing action |
| Parallel | No paths |
| Repeat | No list chosen |
| Wait (for an event) | Missing event · No time limit |
| Reusable step | No reusable step chosen |
| AI agent | Missing agent |
| Send message (message mode) | Missing message template |

#### 5.4 Seeded workflows

For demonstration the app seeds published workflows — e.g. **Spot › Create** (v3, code SPTC): *Capture deal → Review deal → Counterparty limit check (reusable) → Approval level (decision: Standard / Senior / Executive) → Post to core banking (API) → Send confirmation → Update trading position*. Others include Spot Amend / Authorise / Cancel / Settle, Outright Forwards Create (with an AI agent and a SWIFT MT300 transform), Bonds Create (message-started), Deposit, Repo, IRS, FRA, and the *EOD processor › Upload new version* and *Decision rule › Change a live rule* set-up workflows. Some are seeded as drafts or "Not used" so every status can be seen.


### 18G.6 Queues

**Queues** are where tasks for people wait. Header: "Queues" — *Where tasks for people wait, who works them, and how long each may take.* **Button:** *New queue*.

- **Table columns:** Code · Queue Name · Type · Roles · Hand-out · Default SLA · **Waiting now** · **Late** (live counts from the run engine; late shown in red) · Status · ⋮ Actions.
- **Filters:** Type (Input, Review, Authorise) · Hand-out · Status. Search by name, code, ID or role.
- **Row actions:** View · Edit · Deactivate/Reactivate · Delete (see §3.6).

#### 6.1 Queue form (five sections)

| Section | Fields |
|---|---|
| **Queue** | Queue name* (≤80, unique) · Code (≤8, optional, unique, upper-case) · Queue type* (Input / Review / Authorise) · Purpose (≤255) |
| **Who works it** | Roles* (multi) · Branches (All branches, Head Office, Lagos Island, Abuja, Port Harcourt) · How work is handed out* (**Pick up**: people claim · **In turn**: round robin · **Least busy**: fewest open tasks) · Limit tasks per person (toggle) and Tasks per person |
| **Time** | Default SLA* and unit (hours / business days) · Working hours · Holiday calendar (Nigeria public holidays, UK bank holidays, US federal holidays, No calendar) · Remind after (hours) · Escalate to (another queue) · Supervisors (roles that see and reassign everything) |
| **Which deals** | Currencies (All / Only / All except) and Currency list · Amount in USD equivalent (Any / Up to / Above) and Amount limit |
| **Claim policy** | Who sees a claimed task (Everyone / Claimer and supervisors) · Who can take it over (Supervisors / Same role / Supervisors, then the same role after N hours) · Auto-release (Never / After N hours) |

#### 6.2 View page

Hero, fact cards (**Type · Waiting now · Late · Default SLA**), details in titled cards, *Used in*, *Record information*.

#### 6.3 Seeded queues

Treasury input (TIQ01) · Back office review (BOR02) · Back office authorise (BOA03) · Internal control (ICQ04, with a pending change) · Management sign-off (MSQ05) · Settlements (STQ06) · **Exceptions queue (EXC07)** (where failed runs go) · Risk review (RSK08) · Setup approvals (SUP09) · Treasury sales review (draft) · Legacy trade input (deactivated).


### 18G.7 Decision Rules

Decision tables that answer a question, e.g. *"Which approval level does this deal need?"*. Used by Decision steps and by Rule-type checklist items.

- **Columns:** Rule ID · Rule Name · Applies to · Service · Answer ("name (n answers)" or "Yes / no") · Rows · Version · Status.
- **Filters:** Service · Answer · Status.
- **Form sections:** *What it decides* — Name*, Service* (Any service or one of the actions), What it decides*, Applies to* (products), Answer kind* (**Yes / no** or **Several named answers**), Match policy* (**First match**, **Only one match** — more than one matching row is an error, **All matches**) · *Decision table* — an editor: the inputs the rule reads (deal fields), the rows and the answer of each row, and an optional default row.
- **Validation:** add at least one input; name the answer; at least one row; every row needs an answer; only one default row.
- **Starting a change workflow:** a *Decision rule › Change a live rule* set-up workflow exists (§4.1).


### 18G.8 Transformation Rules

Field mappings that turn deal data into another shape (a SWIFT message, an API request).

- **Columns:** Rule ID · Rule Name · From · To · Mode · Mappings · Version · Status. **Filters:** Mode · Target · Status.
- **Form:** *From and to* — Name*, Mode* (**Visual mapping** / **FreeMarker template**), Description, From* (*Workflow data* / *Sample JSON*) and Source*, To* (*API request* / *Message* / *Sample JSON*) and Target* · *Mappings* — one mapping per target field (fill type: Source field, Whole object, List, Fixed value, Lookup, Condition, Join fields; field transforms: None, Upper case, Date format, Number format, Default value, Join fields), or the template text in FreeMarker mode.
- **Validation:** Visual mapping needs at least one mapping and every mapping needs a target field; template mode needs the template text.
- The **previous version is kept** so a change can be compared with it.


### 18G.9 Integrations (APIs, Events, Connections)

One page, three tabs (`?tab=apis | events | connections`), each with its own count, list, create form and view page. Header: "Integrations" — *The APIs a workflow calls, the events it can wait for, and the saved connections they use.*

#### 9.1 APIs

- **Columns:** API ID · API Name · Method and Path · Connection · Owner team · Reply · **Last test** (Passed / Failed / Not tested) · Status.
- **Form:** *API* — Name*, Owner team*, Description, Connection* (active connections only), Route (Direct / Via the integration layer), Method* (GET, POST, PUT, DELETE), Endpoint path* (must start with `/`) · *Inputs and outputs* — editors · *Reply and failure* — Reply (**Immediately** / **Later**: the workflow waits for an event, with Event to wait for*, Time limit*, unit), Failures that count (4XX, 5XX, Timeout), Timeout (seconds), Retries.
- **View page:** *Inputs (n)* table (Name · Type · Required · What it comes from), *Outputs (n)* table (Response field · Where it is saved) and a **Test** card with a **Run test** button (disabled while a change awaits approval).
- **Test:** **Run test** runs a **simulated** call. It fails when the connection is not active (and, for the demo, the rate service `API-003` is "down"). The result (Passed/Failed, HTTP code, milliseconds, response) is shown on the card, written to the item's history, and appears in the list's *Last test* column.

#### 9.2 Events

Things a workflow can wait for or react to. **Columns:** Event ID · Event Name · Comes from (Kafka, HTTP, SWIFT gateway, Customer portal, Core banking webhook) · Matched by · Fields · Status. **Form:** Name*, Comes from*, Matched by* (how an event is tied to the right run, e.g. deal reference or UETR), Description, Fields (name and type; every field needs a name).

#### 9.3 Connections

Saved connections many APIs reuse. **Columns:** Connection ID · Name · Base URL · Authentication · APIs (how many use it) · Status. **Form:** Name*, Authentication* (None, API key, OAuth 2.0, Basic, Mutual TLS), Base URL* (must start with `http://` or `https://`), Description.


### 18G.10 Checklist Items

Checks a person, a rule or an API must pass at a step. A Participant step lists the checklist items it uses.

- **Columns:** Item ID · Item Text · How It's Checked · Applies to · If It Fails · Version · Status. **Filters:** How checked · If it fails · Status.
- **Form (one section):** Item text* (≤160, unique) · How it's checked* — **Person** (ticks it; optional "can attach evidence"), **Rule** (a decision rule must give a pass value: Decision rule* + *Passes when the answer is**), **API** (a call must meet a pass condition: API* + *Passes when**) · Applies to* (products) · If it fails* — **Block** (the task cannot go on) or **Override** (named roles may continue with a reason; Roles who may override*).
- At run time a failing **blocking** item stops the task; an **override** needs a reason and one of the named roles (§13.4).


### 18G.11 AI Skills and AI agents

Page: "AI Skills" — *The bank's briefing notes for the trained AI agents. The agents are provided; the skills are yours.* Two tabs.

#### 11.1 AI agents (provided, read only)

Three agents ship with the product. Each has a read-only page (record switcher, *AI agent information*, *What it can and can't do*, *What it reads and gives back*, and the skills that brief it).

| Agent | What it does | Cannot |
|---|---|---|
| **Document checker** (AGT-001) | Reads the documents attached to a deal and checks them against the bank's rules; gives back *Findings* | Decide or approve, send messages, post entries, change deal data |
| **Data reader** (AGT-002) | Reads a document/message and fills matching fields for a person to confirm; says how sure it is per field; gives back *Filled fields* | Decide or approve, send messages, post entries, overwrite a field a person already confirmed |
| **Drafting assistant** (AGT-003) | Drafts wording (a counterparty message, a note to the approver) from the deal and the bank's notes; gives back *A draft* | Decide or approve, send the message, post entries, change deal data |

#### 11.2 AI skills (the bank's own)

- **Columns:** Skill ID · Skill Name · Agent · Owner · Applies to · Agreement Rate · Version · Status. **Button:** *New AI skill* (on the skills tab only).
- **Form:** Name*, Agent* (which agent it briefs), Owner*, Applies to*, **Instructions*** (plain language, up to 2000 characters), Checks against (Counterparty master agreement terms, Internal dealing mandate, Approved counterparty list, The deal form's field definitions, The SSI directory, The bank's approved message wording), and **Tests** (a sample deal and what a correct result must contain).
- **Tests must pass before submitting.** A test passes when the instructions are at least 40 characters and the test has both a sample and an expected result. The form runs them; submitting before they have all passed on the *current* text shows *"Run the tests first: all of them must pass on the current text"*. Test runs are **simulated**.
- **View page:** a *Tests (n)* table (Test · Sample deal · A correct result contains · result) with **Run all tests**; the outcome ("All N tests passed" / "n of N tests failed") is written to the item's history.


### 18G.12 Templates

Page: "Templates" — *Starting points for new workflows, and reusable steps for many workflows.* Two tabs with counts: **Starting points** and **Reusable steps** (`?tab=starting | reusable`).

- **Starting point:** copied when used to begin a new workflow (New workflow › Starting point › *A template*). The "Used" column counts times it was used to create a workflow.
- **Reusable step:** run from many workflows as a **Reusable step** block — like a sub-workflow. The "Used" column counts the workflows using it. A workflow can **follow new approved versions** (linked) or be **fixed to one version**.
- **Columns:** Code (or ID) · Template Name · Type · Applies to · Steps · Used · Version · Status.
- **Form:** Name*, Code (≤8), Type* (Starting point / Reusable step), Applies to*, Description, and **Steps** — the same designer used for workflows. At least one step is required.
- A workflow can be saved as a template from the Workflows list (**Save as template**), as a draft *Starting point* or *Reusable step*.


### 18G.13 Workflow History and the run engine

#### 13.1 Workflow History list (`/business-process/workflow-history`)

*"Every transaction that has passed through a workflow, and everything that happened to it."*

- **Status tabs:** **All · Running · Waiting · Completed · Stopped** (with counts). There is no Batched Deal tab: batches are rows in these tabs. A run that is late or has failed is shown as **Waiting** (it is waiting for a person or for someone to retry the step).
- **Toolbar:** search (reference, customer/item, originator, product, event) · filters **Mode** (Single / Batch: Batch is anything pulled in as a batch, e.g. uploaded deals), **Product**, **Event**, **Queue** · date range (when the run started) · CSV export.
- **Columns:** S/N · Reference (link) · Product · **Event** (the workflow's name and its version, e.g. *Create v3*) · Customer/Item · **Originator** (name and role) · Amount · **Where It Is Now** · Last Activity · Status · ⋮ (View run). *Status sits second to last, before the actions column.*

#### 13.2 Batches (Mode = Batch)

**Every batch** uploaded in Deals (see the Deals document) is a row of the same table, with Mode **Batch** and the event **"Batch Deal Approval"** (Customer/Item shows *{n} deals*; Amount is the start amount). Submitted/Pending batches sit under Waiting, Activated under Completed, Rejected under Stopped. A batch is followed **inside Business Process**, not in the Deals table; when its final approval is given, its deals arrive in Deals as single deals.

#### 13.3 Workflow run page (`/business-process/workflow-history/:id`)

Master/detail (a searchable list of runs on the left).

- **Header actions:** for a failed run **Send to Exceptions queue** and **Retry step**; when waiting: **The event arrives (demo)** or **Skip the wait (demo)**; a ⋮ menu with **Stop the workflow** (not for finished runs).
- **Failure banner (red):** *"{step} failed"* with the reason and time, and the two options. **Retry** and **Send to Exceptions** each need a reason, recorded in the activity.
- **Hero** (reference tag, workflow name, status; started and last-activity chips) and **three fact cards** — Customer (or Item) · Amount · Originator (name · role).
- **Two tabs only:** **Overview** (cards: *Deal overview* with Reference, Product, Event, Customer/Item, Amount, Where It Is Now; *Deal terms* with trade/value/maturity dates, rate or price, trading book, confirmed, currency, settlement instructions, route — for a set-up change: *Overview* and *The change*) and **Progress** (a numbered **step flow** like Egora's Activity: each step shows its state, what it does, and who did it and when; the paths of a Parallel step sit inside its card).
- **Activity** lives only in the Activity side panel (one sentence per event: who · did what · to what · result or reason · time).
- **Stop the workflow:** needs a reason; the run ends and open tasks close. "This can't be undone."

#### 13.4 How the engine behaves (simulation)

Starting a run walks the workflow's steps from the first:

| Step | What happens |
|---|---|
| Participant | Creates a **task** in its queue, the run goes to **Waiting**, and the activity says it was sent to the queue with its SLA |
| System, API (immediate), Transform, Message, AI agent | Done at once; each writes one activity line (API steps record endpoint, method, code, tries, request/response) |
| API (reply later) / Wait | The run waits; a **demo button** stands in for the event arriving |
| Decision | Evaluates the rule (or conditions) on the deal and takes the matching path; the activity records the question, the answer and why |
| Parallel / Repeat / Reusable step | Their inner steps are added to the run |
| End | Run becomes **Completed** |

Rules the engine enforces: a task must be **claimed** before it is worked; **maker–checker** (an approver cannot be the person who did the Input step; two approvals must be two different people); a reason is needed to **reject, return or pend**; a blocking checklist item that fails stops the task (an override needs a reason and one of the named roles); every action is written to the activity log; a run finishes on the version it started on.

> **No task screen exists.** "My Work" was built and then removed on request. The engine still creates tasks, but nothing in the screens lets anyone claim or approve one, so runs that reach a person's step **simply wait**. See §17.


### 18G.14 Page layouts used in this module

Business Process reuses Egora's own components; nothing new was invented for visuals.

| Page kind | Layout |
|---|---|
| **List** | Page header (title, subtitle, *New …* button) → panel → (tabs) → toolbar (search, filters, export) → data table → pagination. Row ⋮ menu; row click opens the view page. **Status sits second to last** before the actions column. |
| **Create page** | Egora create-page pattern: layout toggle in the header (balanced two-column ↔ stacked), titled sections that fold, **Cancel · Save draft · Submit for approval** in the footer. A section containing an editor (a table or the designer) takes the full width. The subtitle says the item *starts as a draft and needs a second person's approval before it can be used*. |
| **View page** | Master/detail (searchable list on the left). **Hero** with icon chips → **icon fact cards** → details **shared over titled cards** (grouped by kind) → **Used in** → **Record information** (Created by · Created · Last updated · Version). Edit happens **in place** (`?edit=1`): header shows **Cancel · Save draft · Submit for approval**; the Activity panel replaces any inline history. A Workflow view has a *Workflow information* card instead. |
| **Designer** | Header with Cancel / Save draft / Publish → issues banner → panel with *Steps* / *Start and events* tabs → flow beside the step settings panel. |
| **Run page** | Master/detail → failure banner → hero → three fact cards → Overview / Progress tabs. |

Success pop-up after submitting: *"{name} was submitted for approval. A second person must approve it before it can be used."* with **View** and **Back to list**.


### 18G.15 End-to-end flows

#### Flow A — Create and approve a library item (queue, rule, API, checklist item, skill, template …)
1. Open the module → **New {thing}**. 
2. Fill the sections → **Save draft** (kept, not in use) **or Submit for approval**.
3. The item shows **Pending approval**. A **second person** opens it → amber banner → **Approve** (or **Reject** with a reason).
4. Approved: status **Active**, version 1, written to Audits. Rejected: back to **Draft** with the reason; **Edit and resubmit**.

#### Flow B — Change a live item
1. Open the item → **Edit** (in place) → change fields → **Save draft** or **Submit for approval**.
2. The active version keeps running; the banner lists each changed field *old → new*.
3. A second person approves — optionally with a **go-live date**. Until that date the previous version runs. On approval the item is **v2**, the previous version is kept.

#### Flow C — Switch an item off or on
Row menu or view page → **Deactivate** → confirm → a second person approves. Refused while a published workflow uses it. **Reactivate** works the same way. A draft is deleted, not deactivated.

#### Flow D — Delete an item
Row menu → **Delete** → confirm ("… will be removed. This can't be undone."). Refused while the item is used anywhere, or while a change awaits approval.

#### Flow E — Build a workflow
1. Workflows → **New workflow** (or the row action *Create workflow* on a "Not set up" action).
2. Choose product/record type, action, start trigger (and optional workflow-wide event) and the starting point (blank / copy / template) → **Create workflow** (a draft).
3. In the designer add steps, open each one's settings, pick queues, rules, APIs and checklist items.
4. **Save draft** as often as needed. Fix any issue listed in the banner.
5. **Publish** → enter a **reason** → choose *now* or a *date* → published as the next version.

#### Flow F — Change a published workflow
Open it → **Design** → change steps → **Save draft** (status *Unpublished changes*; the published version still runs) → **Publish** with a reason. New runs use the new version; runs already started finish on their own.

#### Flow G — Reuse steps
Workflows list → **Save as template** → choose *Starting point* or *Reusable step*. Reuse a starting point from *New workflow › Starting point*. Reuse a reusable step by adding a **Reusable step** block. Or **Copy steps from another product** into a draft.

#### Flow H — Run a workflow (demo)
Workflows → row action **Start a run** → fill the dialog → the run opens in Workflow History. Participant steps wait as tasks; system steps finish at once; **The event arrives (demo)** moves a waiting run on.

#### Flow I — Handle a failed run
A run with a failing API/system step is shown as **Waiting** with a red banner. On the run page choose **Retry step** (the step runs again) or **Send to Exceptions queue** (someone fixes it; the run resumes from the failed step). Either needs a reason.

#### Flow J — Follow a batch
A batch uploaded in Deals appears in **Workflow History** (filter Mode = Batch). Open it to see its deals, its status, and its Activity. Its approval is done from the approver's page (see the Deals document).

#### Flow K — Test an AI skill
New AI skill → fill the form → add tests (sample deal + what a correct result contains) → run the tests → all must pass → **Submit for approval**.


### 18G.16 What is simulated and what the backend must provide

| Area | Today (prototype) | Backend must provide |
|---|---|---|
| **Persistence** | All stores in browser memory; a refresh resets everything | Storage for every library item, workflow, version, history, run |
| **Approvals** | Maker ≠ checker is checked in the browser against a fixed demo user | Server-side maker–checker and role checks |
| **Run engine** | Browser simulation. System steps finish at once. "The event arrives / Skip the wait" buttons stand in for real events. | A real workflow engine, timers, SLAs, escalations, retries, events |
| **API / skill tests** | Simulated results (see §9.1, §11.2) | Real test calls and real agent evaluation |
| **AI agents** | Three fixed descriptions; agent steps log a canned "nothing unusual" finding | The actual agents |
| **Products** | The eight deal-catalogue products in `WORKFLOW_PRODUCTS` | The real product list |
| **Originator roles** | A fixed list written for the demo, not read from Administration user records | Real user and role data |
| **Roles/queues** | The demo user works every queue (Admin) | Real queue membership |
| **Go-live dates** | Version swaps are checked when the store loads/changes | Scheduled activation |
| **Audit** | Approved library changes written to the in-memory audit log | Real audit service |


### 18G.17 Decisions, removed items and open points

- **Independent module.** Built as its own menu entry using Egora's own components, not the source specification's look.
- **My Work removed** (on request). There is no task screen; tasks are still created by the engine. **Open question:** where should tasks live (for example, in the Home page's Workflow card)? No answer has been given yet.
- **Activity only in the side panel.** The inline activity feed on run pages and the Version history tables on library view pages were removed.
- **Workflow History status set** is Running / Waiting / Completed / Stopped. A late or failed run shows as Waiting; the failure banner and Retry / Send to Exceptions still work.
- **Batched Deal tab** added to Workflow History (since replaced by the **Mode** filter, 12 Nov 2026). Batches are **no longer rows in the Deals table**.
- **Stale wording to fix:** the *Start a run* dialog still says "Its first step appears as a task in My Work", and a code comment in `App.jsx` still lists My Work.
- **Transformation rules** keep the previous version for comparison; other items keep their previous version internally.
- **Everything is sample data.** Seeded queues, rules, APIs, workflows and runs are stand-ins.
- **Repaired files.** A bad text replacement once corrupted `eodSetup.js` and `eodOps.js`; both were rewritten by hand. The Processing Cycle pages should be looked over for any odd wording, especially process and stage names.


### 18G.18 Where things live in the code

| Concern | File |
|---|---|
| Menu sections, step types, actions, record types, start triggers, deal fields | `src/config/businessProcess.js` |
| Shared library rules (status, versions, approval, usage, history) | `src/data/bpLibrary.js` |
| All library seeds and the per-module config the generic pages read (`BP_MODULES`) | `src/data/bpLibraryData.jsx` |
| Block tree helpers and publish validation | `src/data/bpBlocks.js` |
| Workflow store (draft, publish, history, usage registry) | `src/data/bpWorkflows.js` |
| Run and task engine (simulation) | `src/data/bpRuns.js` |
| Designer and step settings | `src/components/BpDesigner.jsx`, `BpDesigner.css` |
| Field editors, rows, viewers | `src/components/BpEditors.jsx`, `BpRows.jsx`, `BpViewers.jsx` |
| Approval banner | `src/components/BpApprovalBanner.jsx` |
| View-page kit (icon facts, detail groups) | `src/components/bpViewKit.js` |
| Library pages (list, form, view, Integrations, AI Skills, Templates) | `src/pages/BpLibraryPages.jsx` |
| Workflow pages (list, form, view, designer) | `src/pages/BpWorkflowPages.jsx` |
| Workflow History and run pages | `src/pages/BpRunPages.jsx`, `BpFlowSteps.css` |
| Styles | `src/pages/BusinessProcess.css` |
| Routes | `src/App.jsx` |
| Breadcrumbs | `businessProcessCrumbs` in `src/hooks/useBreadcrumbs.js` |
| Status pill labels | `src/components/StatusPill.jsx` |

## 18H. Market Risk and Configuration › Limits

> **Rebuilt 16 Nov 2026 from EGORA-BRD-LIM-002 v1.1 (Limit Configuration).** The earlier ten sub-modules (Country, Global Position, Desk Limit…) were removed. The Market Risk menu keeps Valuation, Market Quotes, Market Data Governance, Yield Curves and Pricing and Revaluation as placeholders; old `/market-risk/limit…` addresses open Configuration › Limits.

### 18H.1 What is in, and where

| BRD screen | Where it lives |
|---|---|
| SCR-01 Limit Type Configuration | **Static Data › Domain Data**, the structured domain **`limitType`** (fourteen shipped types: CPTY, CPTY_GROUP *Counterparty group limit*, TRADER_GROUP *Trader group limit*, DEALER_GROUP *Dealer group limit*, BOOK_GROUP *Trading book group limit*, SETTLE, COUNTRY, ISSUER, DEALER, PRODUCT, TRADING_BOOK, TENOR, NOP, STOPLOSS; the four group types have Group = Yes). The table shows Code, Name, **Group** (Yes / No), Limit Object and Measure; the edit pop-up has a **Group** switch (a group type's limits get the Group panel and Group Members; the Limit Type pop-up shows it as Type *Group / Single*) and adds Category, Default Control, Default Warning %, Default Limit Level %, Temporary Excess and Review Cycle (optional). Code, group, category, object and measure lock once a limit uses the type (LMT-010); a type in use can't be deactivated or recycled (LMT-011); a Regulatory type must be Hard and can't allow excess; warning % must be below level % (LMT-006). |
| SCR-02 Limit Definition + panels SCR-02A to 02K | **Configuration › Limits › Limit Definitions**: table, New, and a view with Edit in place. One form: General · Controls · Dates · **Limit Details: {type}** (the panel follows the Limit Type). |
| SCR-12 Limit Configuration Summary | The **Summary** view of Limit Definitions (header switch *Limits / Summary*): bank policy, capital base, active limits and reviews due; Limits by Type and Status; a Readiness checklist. |
| SCR-03 Limit Hierarchy | **Limit Hierarchy**: off the menu since 17 Nov 2026 (`hidden: true` in config/limits.js); the page still opens at its address. Group membership is now kept on the group limit (Group Members). |
| SCR-04 Limit Monitoring | **Limit Monitoring** |
| SCR-07 Breach and Alert Management | Inside **Limit Monitoring** (17 Nov 2026): the picked limit shows its alerts and their resolution. |
| SCR-08 Limit Approval Queue | No page (removed 16 Nov 2026). Limit and hierarchy requests show on **Home › My Work › Needs your attention**; Review opens the limit (approve or reject in its approval banner) or the hierarchy (the pending-change callout). The old `/configuration/limits/approvals` address opens Home. |
| Not built here | SCR-05 Deal Workflow Limit Rules (goes to Business Rules), SCR-06 Pre-Deal Limit Check and SCR-09 Deal Override (deal capture), SCR-10 Limit Change Request (changes go through Edit), SCR-11 Limit Reports (Insights › Reports). |

### 18H.2 Routes

| Route | Page |
|---|---|
| `/configuration/limits` (`?view=summary`) | Limit Definitions (table or summary) |
| `/configuration/limits/new` | New limit (opens filled with a sample counterparty limit, Submit ready) |
| `/configuration/limits/:id` (`?edit=1`) | A limit's view; Edit in place |
| `/configuration/limits/hierarchy` (`?h=`, `?node=`) | Limit Hierarchy |
| `/configuration/limits/monitoring` (`?limit=`) | Limit Monitoring, with the deals of the picked limit |
| `/configuration/limits/alerts` (`?alert=`) | Opens Limit Monitoring with that alert's limit and the alert picked |

Breadcrumbs: *Home › Configuration › Limits › Limit Definitions › LIM-000311*, *… › Limits › Limit Monitoring*.

### 18H.3 Limit Definitions

* **Table:** Limit ID · Limit Name · Type · Entity · Limit · Usage (hairline bar, amber from the warning level, red over the limit level) · Expiry · Status · row menu (View, Edit, Recycle). Filters Type / Entity / Status, search, CSV export.
* **Form (New and Edit):** the standard **two-column layout** (layout toggle in the header), four fields a side, two rows each (18 Nov 2026): left Limit Name | Limit Type, Warning % | **Allow temporary excess, max %** (the tick is the label of the Max Excess % box); right Effective Date | Next Review Date, Expiry Date | On Expiry. **Legal Entity and Limit Owner are not asked for**: a new limit keeps the defaults (LE_001, RISK_01) and the view still shows them. Superseded (17 Nov): five a side with Legal Entity under Limit Type and Limit Owner last. With the toggle off it is one General block in the same order. Control Type, Limit Level % and Approval Reference are not asked for: control and level come from the limit type. Then **Limit Details: {type}**, and for a group type **Group Members**, each full width. Lookups show names, not codes. Superseded (16 Nov): left Limit Name, Legal Entity, Limit Type, Limit Owner, Approval Reference, Effective Date, Expiry Date; right **Control Type** (two radio buttons), On Expiry, Limit Level %, Warning %, **Allow temporary excess** (under Limit Level %) with **Max Excess %** beside it (greyed until ticked), Next Review Date. Then **Limit Details: {type}** full width. The in-place Edit groups the same fields as *General and Dates* and *Controls and Review*. BRD fields 1–17. Limit Name (follows the object until typed over), Legal Entity, Limit Type (lookup to Domain Data; read-only after first save, LMT-038), Limit Owner, Approval Reference; Control Type (Soft / Hard; always Hard for Regulatory), Warning %, Limit Level %, Allow temporary excess (only when the type allows it), Max Excess %; Effective, Expiry, Next Review, On Expiry. Picking a type copies its defaults and shows its panel, with sample values filled so Submit stays ready.
* **Panels:** Counterparty (counterparty, parent group limit: fills itself with the counterparty's own live group limit for the same entity, offers only that one, and is greyed out when there is none, LMT-003; currency, amount, max tenor, product scope) · Group (group, parent, currency, amount, scope; then **Group Members**: a tree of counterparties, each with an optional allocation, *+ Child* to add one under it, a bin to remove it with its children, *+ Add member* for a top-level one; picking the group fills it with the group's counterparties; a counterparty can be a member once) · **Trader group** and **Dealer group** (team, currency, amount, scope; a dealer group also max per deal and per day; the members are **people of the picked team**, each with an optional Allocation in a trader group (18 Nov 2026: the Location column is gone, and dealer, book and counterparty groups list members without an allocation); the pickers offer only that team's people, with Team, Location and Desk columns) · **Trading book group** (book group, measured on, currency, amount; the members are the book group's trading books). What a group type's members are follows its Limit Object: Trader group, Dealer group (or Dealer), Trading book group (or Trading book), anything else counterparties (17 Nov 2026) · Settlement (counterparty, currency, daily payment amount, payment currencies, counted on, released when) · Country (country, kinds covered, currency, amount, counterparties covered) · Issuer · Dealer (max per deal, per day, tenor) · Product (desk, product type, sub-products, measured on, book scope) · Trading book · Tenor (applies to a counterparty or a product type) · NOP (method, capital base, long/short %, computed long/short amounts) · Stop-loss (desk, dealer or trading book; period). Read-only fields are filled by Egora.
* **Save checks** list every failure with its code: LMT-001 required, LMT-003 the parent must be the counterparty's group limit, LMT-004 one active limit per entity + type + object, LMT-005 amount above zero, LMT-006, LMT-007 dates, LMT-040 NOP percentages.
* **View:** list on the left; hero; approval banner (maker ≠ checker); fact cards Limit · Usage · Available · Next review (a tenor limit shows Max tenor · Expiry · Effective · Next review); General, Controls, Dates and Status, Limit Details (with *Monitor usage*), Group Members (a group limit: the tree with each allocation; people show their location as a small tag); Activity; **Recycle** at the bottom, refused while deals use the limit (LMT-023). An approved edit makes a new version.

### 18H.4 Hierarchy, Monitoring, Alerts, Approvals

* **Limit Hierarchy:** a hierarchy picker (HIER-LE_001-CREDIT / -MARKET) and the tree on the left. On the right: a pending-change callout (Approve / Reject), Node Details (node limit, parent, Sharing Mode, Max Over-allocation %, parent amount, sum of children with LMT-008), Child Limits with a parent row, and **Room for a New Deal** (the smallest availability up the path is binding). Add Child, Move Node (never under itself or its child, LMT-009) and Save all go for approval.
* **Limit Monitoring, with Breach & Alerts inside** (17 Nov 2026, tidied the same day): no fact cards above the list. Each list row is just the name, the limit type and the usage bar (*All / Warning+ / Breached / Alerts* filter on top). On the right: hero (a breached limit shows a larger red **Breached** badge whose alert icon blinks; still for reduced motion), the **Usage** strip (one compact line: % used and the amounts, a small Warning / Limit legend, the bar under it; no Open limit link), eight compact fact cards (the limit: Limit · Used · Available · Usage; all limits: Active · In warning · Breached · Reviews due), then for a limit with alerts **Breach & Alerts** (alert pills when there are several; details; Acknowledge, Escalate and **Resolution** in its header — Resolution slides in from the right with Root Cause, Action Taken, Resolve By and Comment, and Cancel · Save · Resolve), then Limit and Deals. No alert history on the page: who raised, acknowledged, escalated, saved and resolved each alert is in the **Activity** panel (the icon in the header), with the limit's own history. Earlier layout, for reference: as-of time with Refresh (amber after 10 minutes, LMT-027) and Export in the header; fact cards Active · In warning · Breached · Reviews due in 30 days. Under them, **the limits on the left** (search, *All / Warning+ / Breached*, each row the object, "LIM-… · type" and its usage bar; highest usage first) and **the picked limit on the right** (`?limit=`, else the top one): hero with the usage status, fact cards Limit · Used · Available · Usage, a **Usage** meter (filled to the usage, the warning and limit levels marked; *Open limit*), the **Limit** details (name, type, entity, owner, control, warning, level, temporary excess, next review, open alerts), then **Deals Using This Limit** with a total that equals Used.
* **Breach & Alerts** (its own page until 17 Nov 2026, now inside Limit Monitoring): Export in the header; **the alerts on the left** (search, *Not resolved / All*, each row the object, "ALT-… · type", the usage and status), **the picked alert on the right** (`?alert=`): hero, fact cards Usage at alert · Usage now · Limit · Escalated to, **Alert** details (raised, limit, type, owner, object; *Monitor usage*), **Resolution** with Acknowledge, Escalate (to Head of Risk), Save and Resolve in its header (Resolve needs root cause, action, resolve-by date and comment; a breach still over its limit can only be closed as *Accepted by Risk Officer*, LMT-017), and the **History**.
* **Approvals:** no Approval Queue page. Requests (new limits, limit changes, hierarchy changes) reach the Risk Officer as items in **Home › My Work**; the decision is made on the record (maker ≠ checker, LMT-020).

### 18H.5 Where things live in the code

| What | File |
|---|---|
| Routes, sections, paths | `src/config/limits.js`, `src/pages/LimitRoutes.jsx` |
| Data: reference lists, panels, validation, seeds, usage, deals, hierarchy, alerts, requests, summary | `src/data/limits.js` |
| Limit types | `src/data/domains.js` (`limitType`), `src/pages/DomainsValuesPage.jsx` |
| Form fields | `src/components/LimitFields.jsx`; usage bar `src/components/LimitBits.jsx` |
| Pages | `src/pages/LimitPages.jsx` (definitions, summary, new, view), `src/pages/LimitOpsPages.jsx` (hierarchy, monitoring, alerts, approvals), `src/pages/LimitPages.css` |
| Lookups | `limitType`, `limitCounterparty`, `limitGroup`, `limitCountry`, `limitIssuer`, `limitDealer`, `limitBook`, `limitParent` in `src/data/lookups.jsx` |
| Breadcrumbs | `src/hooks/useLimitCrumbs.js` |
| Home and dashboards | `useWorkflowTasks` in `src/data/dashboardData.js`; cards Limit Utilisation, Limit Watch, Limit Alerts, Limits by Status |

## 19. Administration

> **As built in this project (12 Nov 2026).** The authority registry is built from the menu (`NAVIGATION`) and the Static Data tables: the §6.1 reference list first, then every menu page, then every table, so new Business Process and Market Risk pages appear automatically (Products, Settlement and Configuration › Limits count once each; Business Process › Integrations is the reference `sidebar.integrations`). Pages not in the menu (Applications, Book/Workflow Authority, Batch Deals, the hidden Accounting) are no longer authorities. Configure › Books lives in `SystemRoleBooksConfigPage.jsx` and saves through `submitBookAuthority`. The user view's ⋯ menu keeps Block User and Save as New. Any module records audit rows with `createApprovalStore({ …, audit: { object, id?, name? } })` or `recordChange({ objectType, objectId, name, user, changes })` (`data/auditTrail.js`).

### 19.1 Overview and menu

Administration controls **who can use Egora and what they can do**: roles, users, the authorities a role holds, the application-wide sign-in and password policies, and the audit log of changes.

#### Sidebar → Administration

The menu runs, in this order:

| Menu label | Route | Status | Page title |
|---|---|---|---|
| **Authority** | `/administration/authorities` | Built (read-only) | Authority |
| **Roles** | `/administration/system-roles` | Built | System Roles |
| **Users** | `/administration/users` | Built | System Users (single user page: System User) |
| **Security Policy** | `/administration/policies` | Built | Security Policy |
| **Audits** | `/administration/manage-audit-trail` | Built (read-only) | Manage Audit |

**Removed from the menu:** *Applications* (it was only a placeholder), *Book Authority* and *Workflow Authority*. Book access is now set from a role (Roles › Configure › Books, §3.5); the two Authority pages still exist at their addresses (§5) but nothing links to them.

Breadcrumbs: `Home › Administration › System Roles`, `… › System Users`, `… › Authority`, `… › Audits`; a role's configure pages end in `Configure Authority` or `Configure Books`.
Visiting `/administration` redirects to Roles. Any address the app does not have shows an in-app **Page not found** screen (you stay signed in).

#### Route map

| Route | What it shows |
|---|---|
| `/administration/system-roles` | Roles table |
| `/administration/system-roles/new` | Create System Role form |
| `/administration/system-roles/:id` | Role view page |
| `/administration/system-roles/:id/edit` | Same view page, already in edit mode |
| `/administration/system-roles/:id/configure` | Same view page, already in Configure › Authority mode |
| `/administration/system-roles/:id/books` | Same view page, already in Configure › Books mode |
| `/administration/users` | Users table |
| `/administration/users/new` | Add User form |
| `/administration/users/:id` | User view page |
| `/administration/users/:id/edit` | Same view page, already in edit mode (`?reset=1` opens the reset dialog) |
| `/administration/authorities` | Authorities table |
| `/administration/authorities/:code` | Authority view page |
| `/administration/policies` | Security Policy form |
| `/administration/manage-audit-trail` | Audit table |
| `/administration/manage-audit-trail/:id` | Audit record view page |
| `/administration/book-authority` · `/:id` · `/:id/configure` | Book Authority list · view · configure (not in the menu, §5) |
| `/administration/workflow-authority` · `/:id` · `/:id/configure` | Workflow Authority list · view · configure (not in the menu, §5) |
| `/login` · `/login/verify` | Two-step sign-in (§7.6) |

Old addresses (`/administration/system-role-authorities…`) redirect to the matching role.


### 19.2 Rules that apply to the whole module

#### 2.1 Two-step save ("stage, then Save all")

Every Administration form has its own **Save**, but that Save only **stages** the change. Nothing takes effect yet.

- A bar at the top of the page, **"N staged changes — not saved yet"**, lists everything staged (roles, users, role authorities, policies) with an **Undo** beside each and two buttons: **Discard all** and **Save all for approval**.
- **Save all** does, in order: (1) validates every staged change together, (2) conflict-checks each one against the saved record, (3) applies all of them or none.
- Leaving Administration with staged changes (a link, or closing the tab) asks **Save / Discard / Cancel**.
- Order of application: roles → users → role authorities → policies (so a copied role exists before its authorities are written).
- **Exception — book access.** A role's trading-book access (Configure › Books, §3.5) does **not** use the staged bar: its **Save** sends the change straight for approval ("Book access for "{role}" submitted for approval"). Book Authority and Workflow Authority changes (§5) behave the same way.

#### 2.2 Four-eyes approval (maker–checker)

- With four-eyes on (`FOUR_EYES_ENABLED = true`), Save all **submits** each change for approval; it is not effective yet. Records show **Pending approval**.
- A **different administrator** approves or rejects from the **approval banner** on the record. **Reject requires a reason.** The maker **cannot approve their own change**.
- On approval the change is applied and the record gets a new **version**. A rejected change shows the reason; a rejected *edit* returns the record to its previous status.
- **Conflicts:** each staged edit remembers the version it was based on. If another administrator changed the record meanwhile (or it is awaiting approval), Save all refuses with *"…was changed by another administrator after you started editing it. Your changes were not saved. Reload and try again."* Nothing is applied.

#### 2.3 Permissions

Client-side switches in `data/adminAccess.js` (**not security**; the server must repeat every check):

| Switch | Meaning |
|---|---|
| `CAN_VIEW_AUTHORITIES` | See the Administration modules |
| `CAN_MODIFY_AUTHORITIES` | Create / edit / recycle / stage |
| `CAN_VIEW_AUDIT_TRAIL` | Open Audits |
| `FOUR_EYES_ENABLED` | Approval needed |
| `ENFORCE_SIDEBAR_AUTHORITIES` | When on, the sidebar shows only pages the signed-in user's roles have enabled (currently **off**) |

Without access a page shows a lock screen ("You don't have access") instead of its content. View-only users see disabled buttons with the reason on hover.

#### 2.4 Statuses used across the module

`Active` · `Staged` (change waiting for Save all) · `Staged for removal` / `Staged for retirement` (recycle waiting) · `Pending approval` · `Rejected` · `Inactive` · `Blocked` (users only).

#### 2.5 Recycle, not delete

Records are never permanently deleted from Administration. The action is **Recycle**: the role or user is retired and kept for audit. It is staged and needs approval like any other change.


### 19.3 Roles (System Roles)

A **system role** groups users who share the same authorities. Users and authorities refer to a role by its internal id (`SR-0001` …), never by name, so renaming keeps all relationships.

#### 3.1 Roles table (`/administration/system-roles`)

- **Header:** "System Roles". **Button:** *Create System Role*.
- **Search:** by role name. **Filter:** Status (Active, Staged, Staged for removal, Pending approval, Rejected). **Clear** resets.
- **Columns:** Role Name (link; a *Built-in* tag for Admin) · Users · Authorities (count) · Last Updated · Created Date · Status · ⋮ Actions. *(Status is last before the actions column.)*
- Row click opens the view page. 10 rows per page.
- **Row actions:** View Details · Edit · **Configure Authority** · **Configure Books** · Save as New · Recycle.
  Disabled with a reason when: no modify access, change awaiting approval, built-in Admin role (cannot be recycled), role not yet saved (cannot be configured), already staged for recycle.
- The staged-changes bar sits above the table.

#### 3.2 Create System Role (`/new`)

Fields (no section descriptions, no extra fields):

| Field | Rule |
|---|---|
| **Name** (required) | 3–50 characters; letters, numbers, spaces, hyphens, underscores; unique (case-insensitive) |
| **Comment** | up to 255 characters |

Footer: **Cancel** (asks first if there are edits), **Save as New** (disabled when creating), **Save** (stages). A role is created first and its authorities are assigned afterwards.
The **Assign** setting no longer appears on the form; a new role is created with Assign = No, and an existing role keeps its value.

#### 3.3 Role view page (`/administration/system-roles/:id`)

Laid out as the standard master/detail view (see §10):

- **Left:** searchable list of all roles (name + user count); current one highlighted.
- **Header bar:** back arrow, title "System Role"; buttons **Edit** and a **Configure ▾** dropdown with two entries, **Authority** and **Books** (see 3.5). Configure is disabled for a role not yet saved ("Save the role first, then configure it") and for users without modify access.
- **Banners (when relevant):** approval banner for a pending role change; approval banner for pending *authority* changes ("Authority changes"); approval banner for pending *book* changes ("Book changes"); "Staged — not saved yet"; "Authorities staged"; "Staged for removal".
- **Hero card:** shield icon, role id tag, role name, "System role / Built-in system role", status pill. No badge beside the name.
- **Summary cards (with icons):** Users · Authorities · Created · Last updated.
- **Role Information:** Name · Assign (Yes/No) · Comment · **Authority Information** ("N authorities assigned").
- **Assigned Authorities:** table of what the role holds — Authority Code · Authority Name · Category · Operational Privileges. Empty state "No authorities configured". Only authorities from the Authority module are listed (see §6). Changed with *Configure › Authority*.
- **Activated Trading Books:** table of the books switched on for the role — Book ID · Book Name · Currency. Empty state "No trading books — Users with only this role can't see any trading book." Changed with *Configure › Books*.
- **Users:** chips linking to each user holding the role (membership is managed in Users).
- **Activity:** shown in the Activity side panel (created / approved / rejected / edited events), not as a card in the page body.
- **Recycle this role** card at the bottom (dashed red card): *Recycle role* button → confirmation → stages the recycle.

#### 3.4 Edit role (in place)

**Edit** swaps the record for the form on the same page; the header shows **Cancel | Save**. Editable: Name, Comment. The built-in **Admin** role cannot be renamed. Cancel with edits asks "Discard changes?". Save stages the edit and returns to the record.

#### 3.5 Configure (in place): Authority and Books

**Configure ▾** offers **Authority** and **Books**. Both open on the same page, in place of the record (header **Cancel | Save**; the role list stays on the left, and the role's header card stays visible above so it is clear which role is being configured). Each entry is disabled with a reason while a change of its own kind awaits approval.

#### Configure › Books

A trading-book table with **On/Off toggles** and a **"Configure Trading Books"** heading ("Switch a trading book on to let this role use it").

- **Columns:** Book ID · Book Name · Currency · **Activate** (toggle with *On / Off*).
- **Toolbar:** search (book ID or name) · filter **Access** (On / Off). A count line: *"N books · N on"*; 25 per page.
- A book already granted keeps the access it has (**View**, or **View + Trade**, as set in Book Authority, §5); a book newly switched on is **View + Trade**. Switching off removes it.
- A **"Not saved yet — N books changed"** notice shows while there are unsaved edits.
- **Save** sends the change **for approval** (not staged); **Cancel** asks first when there are edits. Blocked for users without modify access or while a book change is awaiting approval.
- Users with only a role that has no books activated cannot see any trading book. A role created after the first seeding starts with no books.

#### Configure › Authority

**Configure Authority** (formerly *Configure Authorities*) is the original authority configuration:

- **List:** every registered authority with: Authority Code · Authority Name · Category · **Access** (toggle) · **Configuration** (privilege count button). (The registry counts every page in the menu, so the number grows as pages are added — it was 49 in the first build; Business Process and Market Risk pages are included.)
- **Toolbar:** search by code/name; filters **Category**, **Access** (Enabled/Disabled), **Configuration** (Configured/Unconfigured); 25 per page.
- **Assigning:** switching an authority **on** opens the **Operational Privileges** modal before anything is assigned:
  - Checkboxes: **ALL** + the 13 privileges — `VIEW, CREATE, MODIFY, APPROVE, OPEN, DELETE, UPLOAD, UPDATE, PROCESS, DOWNLOAD, ACTIVATE, DEACTIVATE, START`.
  - **Save** is disabled until at least one privilege is ticked. **Cancel** leaves the switch off and assigns nothing.
  - The *N privileges* button in the Configuration column reopens the same modal with the saved ticks to change them.
  - Switching an authority **off** removes it and its privileges (re-enabling starts from nothing, so access never comes back silently).
- A **"Not staged yet — N added · N changed · N removed"** notice shows while there are unsaved edits.
- **Save** (header) stages the whole configuration for the role and returns to the record; the general Save all submits it for approval. **Cancel** asks first when there are edits.
- Blocked (button disabled with reason) when the role is awaiting approval, is a brand-new unsaved role, or the user lacks modify access.
- Wildcard (`_ALL_` / `_ANY_`) page grants already on a role are kept as they are; they cannot be edited here.

#### 3.6 Recycle (role)

Blocked when: it is the built-in Admin role, or **users are assigned** (the dialog names them and says to move them first in Users). Otherwise: confirm → "Recycling … staged" → approved via Save all → role retired (kept for audit).

#### 3.7 Save as New (role)

Opens a dialog asking for the **New role name** (required, up to 60 characters, validated like Name). Copies **comment, Assign setting and authorities** — **never users**. The copy is staged as a new role.

#### 3.8 Authority evaluation helpers (for the rest of the app)

`accessLevel`, `canUseFunction`, `privilegesFor`, `hasPrivilege`, `isAuthorityEnabled`, `mayApprove` (needs APPROVE and not the maker), `bookAccess`, `canModifyBookDefinition`, `useVisibleNavigation` (sidebar filtering, behind the off switch). Buttons and pages in other modules are **not yet gated** by these.

#### 3.9 Sample roles

22 sample roles. The ones that matter for the newer modules: *Treasury Head, Treasury Dealer, Middle Office* and *Risk Manager* hold the Market Risk pages with edit access; *Market Risk Analyst* holds them view-only; *Auditor* holds Audits view-only.


### 19.4 Users

#### 4.1 Users table (`/administration/users`)

- **Header:** "System Users" + count (e.g. "48 users"). **Button:** *New User*.
- **Search:** username, name, email. **Filters:** System role · Status · Branch. **Clear** resets.
- **Columns:** S/N · Username (text link) · Full Name · Email Address · Role (primary role, then **+N** for others; every role in the tooltip) · **Created Date** · Status · ⋮ Actions. *(Created Date sits directly before Status.)*
- 48 sample users. Retired users are not listed.
- **Row actions:** View Details · Edit User · Activate / Deactivate · Save as New · Reset User Account *(blocked users only)* · **Recycle User**.

#### 4.2 Add User (`/new`) and Edit User

Three sections, no descriptions:

**Personal Info:** First Name\*, Last Name\* (≤50) · Email\* (valid format, unique) · Mobile (country code selector + number; 6–14 digits) · Branch (lookup) · Workspace ID\* (2–30 letters/digits/hyphens/underscores, starts with letter/digit; read-only when editing) · Address (≤255).

**Login Info:** Username\* (read-only when editing) · Create Password\* (new users only; checked against the Security Policy password rules) · System Role\* (multi-select lookup). A callout appears when a Trader or Sales-Person role is chosen (their username should be registered in Domain Data; that is not automatic yet).

**System Info:** IP Address · Host Name. **IP Address is optional unless the policy "Enforce IP address by user" is on** (§7.4); when on it is required and marked. Valid IPv4/IPv6 only. Host Name must be a valid RFC-1123 host name.

Footer: **Cancel** and **Submit** (new) / **Save** (edit) — Submit/Save **stages**.
Other user settings (organisations, proxies, dormancy override, blocked flag, password-reset settings) are not shown on the form but are **kept unchanged** when a user is saved. New users get the policy defaults.
An administrator **cannot change their own authority settings** (roles) — shown as a callout.

#### 4.3 User view page (`/administration/users/:id`)

Standard master/detail view:

- **Left:** searchable list of users (name + username).
- **Header bar:** title "System User"; **Edit**, **Activate / Deactivate**, and ⋯ **Reset User Account** (blocked users only).
- **Banners:** Staged, Staged for retirement, Retired, Inactive, **Blocked** (with the reason and date; "can't sign in until an administrator resets the account").
- **Hero card:** person icon, username tag, full name, role names, status pill (no badge beside the name).
- **Summary cards:** **System roles** (primary role, then "+N") · **Authorities** (number of different authorities the roles give) · Created · Last updated.
- **Personal Info** · **Login Info** (Username beside Password; the password is shown only as a row of dots — it is hashed and can never be displayed) · **Authorities** (Role · Authority Code · Authority Name · Category · Operational Privileges, built from the user's roles' *approved* authorities) · **System Info** (IP Address, Host Name) · **Activity**.
- **Recycle this user** card at the bottom.

#### 4.4 Account states and sign-in rules

A user is **Active**, **Inactive** (deactivated), **Blocked**, or **Retired**.

`checkSignIn(username, clientIp)` is the rule the real authentication service must enforce. It refuses, in order:

1. **Retired** — "This account has been retired."
2. **Awaiting approval** — "This account is waiting for approval."
3. **Inactive** — "This account is inactive. Contact an administrator."
4. **Dormant** — idle longer than the user's own limit or the policy **Max. Inactivity**: the account is **blocked on the spot** (0 = no limit).
5. **Blocked** — "Your account is blocked. Contact an administrator to reset it." (each attempt is counted).
6. **IP mismatch** — only when the *Enforce IP address* policy is on, the user has an IP set and the request's IP differs (§7.4).

A good sign-in resets the failure counter and records last login. `recordFailedLogin` counts failed passwords and **blocks the account** when the policy **Max. Failed Logins** is reached (0 = never).

#### 4.5 Activate / Deactivate

Dialog asks for confirmation → **staged** (it is a normal edit). Approved via Save all. **Blocked** (with the reason shown) when it is **your own account**, or the **last active Admin** (at least one active user must keep the Admin role).

#### 4.6 Reset User Account (blocked users)

From the row menu, the view page menu, or the Edit page banner: opens a dialog — choose to **reset the password** too or not → staged as "Account reset ready to stage" → on approval the account is **unblocked**, failure count returns to 0, the dormancy timer restarts; if the password is reset, a **one-time temporary password** is generated (satisfying the policy), **shown once**, and the user **must change it at next login**.

#### 4.7 Save as New (user)

Dialog asks for the new username and first/last name and email. Copies roles, organisations, proxies and settings — **not the password**.

#### 4.8 Recycle User

Confirmation: *"The user is recycled, not permanently deleted: they can no longer sign in and won't appear in user lists, but their history is kept for audit and the username can't be reused."* Staged, then approved via Save all. **Blocked** (reason shown) for **your own account** and for the **last active Admin**.


### 19.5 Book Authority and Workflow Authority

> **Not in the menu.** Both pages are still routed (`/administration/book-authority`, `/administration/workflow-authority`) and are the data the role pages read, but nothing links to them. *Applications* (the old placeholder) was removed completely.

Both are **one record per role**, changed with **Configure** and sent for a second user's approval (the record's own approval banner; not the staged bar). The built-in **Admin** role always trades in every book and can do everything.

#### 5.1 Book Authority — which trading books each role may use

- **List:** Role Name · **Books** (count) · **Trading Books** (names) · Last Updated · Status; filter Status (Active, Pending approval, Rejected).
- **View:** fact cards (Books · View + Trade · View only · Last updated), a table of the role's books (Book ID · Book Name · Legal Entity · Currency · Book Status · **Access** = *View* or *View + Trade*) and Record details.
- **Configure:** tick **View** and/or **Trade** per book (Trade implies View). The role-page **Configure › Books** switch (§3.5) edits the same record: on = View + Trade, keeping an existing View.
- **Access meanings:** *View* — see the book and its deals; *View + Trade* — also book deals into it.

#### 5.2 Workflow Authority — which approval actions each role may take

- **List:** Role Name · **Workflows** · **Actions** · **Can Approve** · Last Updated · Status; filter **Workflow** and Status.
- **Workflows and their actions:** Deal Capture (Initiate, Amend, Approve, Reject, Cancel) · Static Data Changes (Initiate, Amend, Approve, Reject) · Administration Changes (Initiate, Approve, Reject) · Accounting Configuration (Initiate, Amend, Approve, Reject) · Manual Postings & Reversals (Initiate, Approve, Reject, Cancel) · EOD Rerun (Initiate, Approve, Reject) · EOD Waiver (Initiate, Approve, Reject).
- **View:** fact cards (Workflows "n of 7" · Actions · Can approve · Last updated) and a **Workflow Actions** grid; an action not part of a workflow shows "—".
- **Configure:** a grid of checkboxes, one per workflow action.

Neither record is yet used to gate buttons or pages elsewhere.


### 19.6 Authorities

The menu entry is **Authority** (it was *Authorities*, then *Role Authority*, then plain *Authority*). It is the **central, read-only list** of the authorities a role can be given. The same list feeds *Configure › Authority* on Roles, so the two cannot disagree. There is **no Create, Edit or Delete**.

#### 6.1 Authority table (`/administration/authorities`)

- **Header:** "Authority" — *View and manage system authorities across Egora modules.*
- **Search:** code, name, description, module. **Filters:** **Module** (Sidebar, generalservice, Static Data, …) and **Authority Name**. **Clear** resets.
- **Columns:** S/N · Code (link) · Name · Description · Module · ⋮ (View). **12 per page**, sortable.
- The first build had 49 authorities; every page added to the menu since (the nine Business Process pages and the six Market Risk sections are `sidebar.*` entries; the Limit tabs are not separate authorities) is added automatically. In this order:
  1. The reference list first, with exact codes: `sidebar.generalservice`, `sidebar.workflow`, `sidebar.deal`, `sidebar.marketrisk`, `sidebar.dashboard`, `sidebar.auxilliaryservice`, `sidebar.message`, `sidebar.utility`, `sidebar.report`, `sidebar.analytic`, `generalservice.reference.reference` (Reference Number Scheme), `generalservice.rate.marginrate`, `generalservice.rate.indexrate`, `generalservice.rate.exchangerate`, `sidebar.updates`, `sidebar.resources`, `sidebar.feedback`, `sidebar.community`, `sidebar.events`, `sidebar.partners`, `sidebar.jobs`, `sidebar.subscriptions`, `sidebar.notifications`, `sidebar.integrations`.
  2. Then every other page in the navigation (`sidebar.<page>`) and every Static Data table (`staticdata.<table>`).
- Module is `Sidebar`, `generalservice` or `Static Data`. Descriptions are the lower-case name (the reference spelling is kept, e.g. "auxilliary service").
- Functions (create deal, approve, …) are **not** authorities in this list.
- Every authority offers all **13 operational privileges**.

#### 6.2 Authority view page (`/administration/authorities/:code`)

Standard master/detail view: left list of authorities (name + code); hero (code tag, name, description); summary cards **Module** and **Operational privileges (13)**; **Authority Information** (Code, Name, Description, Module). Unknown code → "Authority not found".
*No Created/Last updated cards: the list has no dates yet (the server will provide them).*


### 19.7 Security Policy and two-step sign-in

One form (`/administration/policies`) holding the **sign-in, two-factor, cookie and password settings of the whole application**, stored as a single record. The menu entry and page are **Security Policy** (formerly *Policies*). Header "Security Policy" — *Sign-in, two-factor, cookie and password rules for the whole application.* The page has the layout toggle in its header and **three sections**: **Basic Details** and **Password Rules** (side by side in the balanced layout) and **Two-Factor Verification** below. Footer: a note (*Version N · Fields marked * are required*), **Cancel** (disabled until there are edits; asks before discarding) and **Save** (stages).

#### 7.1 Basic Details

| Setting | Default | Meaning / enforcement |
|---|---|---|
| **Max. Inactivity (Days)** | 90 | Days without signing in before an account is blocked as dormant. 0 = no limit. A user's own limit overrides it. **Enforced.** |
| **Max. Failed Logins (Attempts)** | 5 | Failed sign-ins before the account is blocked. 0 = never block. **Enforced.** |
| **Max. Proxy Duration (Days)** | 30 | Longest a proxy user's "valid from – to" period may be (1–365). **Enforced** on the user form. |
| *Allow Proxy Users* (stored, **not shown on the form**) | On | When off, proxy users can't be added or changed on a user (existing ones stay). The toggle was taken off the page; the stored value stays On and is still enforced. |
| **Save Login** | Off | Allow users to save credentials as a cookie. Stored; the sign-in service must enforce. |
| **Alert login from new device** | On | Stored; the sign-in service must enforce. |
| **Allow SID in request** | Off | Stored; the web server must enforce. |
| **Enforce IP address by user** | Off | See §7.4. **Enforced** (validation); the sign-in check needs the server's client IP. |
| **Use secure cookies** | On | Stored; the web server must enforce. |
| **Force SSL** | On | Stored; the web server must enforce. |
| **Content Security Policy** | `default-src 'self' 'unsafe-inline' 'unsafe-eval' 'unsafe-hashes' blob: data: http` | The header value. Stored; ≤2000 characters. |

#### 7.2 Password Rules

| Setting | Default | Rule |
|---|---|---|
| **Size** | 12 | Minimum length (8–128) |
| **Numeric Chars** | 1 | Minimum digits |
| **Upper Case Chars** | 1 | Minimum capitals |
| **Special Chars** | 1 | Minimum symbols |
| **Lower Case Chars** | 1 | Minimum lower-case letters |
| **Max. Sequence Size** | 0 | Longest run like `abc`, `321` or `aaa`; 0 = no limit; 1 is not allowed |
| **Max. Occurrences** | 0 | Times any one character may appear; 0 = no limit |
| **Expiration (Days)** | 90 | Default password-reset frequency for new users (0 = never) |
| **Enforce Password History (Password)** | 5 | A new password may not match any of the last N (0 = off) |
| **Enforce Password Reset** | On | Default for new users: reset required on the expiration schedule |

The password rules are checked whenever a password is set, and a **generated temporary password** is built to satisfy them. The character minimums plus the sequence/occurrence limits are all part of that check.

#### 7.2a Two-Factor Verification

| Setting | Default | Rule |
|---|---|---|
| **Two-Factor Method*** | OTP | Which second sign-in step users get by default: **OTP (code sent to email)** or **Authenticator (number matching)** |
| **OTP Validity (Seconds)*** | 30 | How long a code or an approval request stays valid (15–300) |

Both are **enforced** by the prototype's sign-in (§7.6).

#### 7.3 Validation

Whole numbers within range (shown under the field after Save): Max. Inactivity 0–3650, Max. Failed Logins 0–100, Max. Proxy Duration 1–365, Size 8–128, each character minimum 0–128, Max. Sequence Size 0–128 (1 not allowed), Max. Occurrences 0–128, Expiration 0–3650, Password History 0–24, OTP Validity 15–300. The four character minimums must not add up to more than **Size**. The content security policy may be at most 2000 characters.

#### 7.4 "Enforce IP address by user"

- **Off (default):** IP Address stays **optional** on Add/Edit User. It is **not** universally mandatory. A value, if typed, must still be a valid IPv4/IPv6.
- **On:** IP Address becomes **required** on the user form ("Enter the IP address this user signs in from."), and **sign-in is limited** to that address for users who have one: another address is refused with *"You can only sign in from the IP address set on your account. Contact an administrator."* Users with no IP set are unrestricted until they are edited.
- **Needs the server:** a browser cannot know its own IP. The check exists (`checkSignIn(username, clientIp)`) but the sign-in page cannot supply the IP, so the prototype lets the sign-in through when no IP is given.

#### 7.5 Flow and states

Save **stages**; the staged bar lists "Change the policies"; **Save all for approval** submits; a **second administrator approves** from the banner (*Changes pending approval — submitted by … — Approve / Reject*). While a change is pending, the form is **locked**. Only **approved** values are read by the rest of the app (staged or pending values are never used). Approved changes also appear in Audits ("Policy" rows).

#### 7.6 Two-step sign-in

Sign-in is two pages. There is no separate SSO button: access is meant to sit on the bank's directory (AD / single sign-on) underneath.

**Step 1 — `/login`** ("Sign in to your vault — Continue to the Egora Treasury workspace"): **Username** (or email) and **Password**, a *Remember me* checkbox and **Sign in to Egora** (enabled once both are filled). The account rules of §4.4 are applied first; a refusal shows its message under the username and a *LOGIN FAILED* process record is kept. Otherwise it continues to step 2. A policy note links to the Security Terms and Data Handling Policy.

**Step 2 — `/login/verify`** (two-factor verification; going straight to this address without step 1 returns to the sign-in page). It opens on the method set in the policy; a segmented switch **OTP | Authenticator** at the top right offers the other. Each method has its **own countdown** (OTP Validity).

| Method | What the user sees |
|---|---|
| **OTP** | *Enter verification code* — "We sent a 6-digit code to xx***@domain" (masked email of the user), six boxes, **Verify code** (enabled when all six are typed), and *Code expires in m:ss* (turns red under 10 seconds). |
| **Authenticator** | *Approve sign-in* — a two-digit number to select in the authenticator app, a *Waiting for approval* spinner and *Request expires in m:ss*. In the prototype the "app" approves after about 6 seconds, then shows *✓ Approved — signing you in*. |

When the countdown runs out the screen says **Code expired** / **Request expired** with **Sign in again**. A good verification records a *LOGIN* process record and opens Home. **Back to sign in** returns to step 1. The prototype accepts any 6-digit code; real code checking needs the server.


### 19.8 Audits

A **read-only log of changes made in Egora**, one row per field changed. Header **"Manage Audit"** — *Review the changes made in Egora. Records here are read-only.* No Create/Edit/Delete. **All times are UTC.**

#### 8.1 Audit table (`/administration/manage-audit-trail`)

- **Columns (in order):** **Id** (link) · **Object Name** · **Name** · **Field Name** · **User** · **Old Value** · **New Value** · **Date/Time** (`2026-10-16 15:04:22`) · ⋮ Actions.
- A **creation** is one row: Field Name "Record created", empty old/new. An **update** is one row per field that changed. Secrets (password, token, secret, PIN, API/private key, credential, OTP) are stored as `********` — a password change still shows as a change, never the value.
- **Search:** object, id, name, field, user or value. **Filters:** **Object** (ALL + every object type) · **User Name** (a typed field; matches part of a name, case-insensitive) · **Date** range (UTC days; end date included for the whole day). **Clear** resets.
- Count line: *"70 records · Times shown in UTC"*. **12 per page**; default sort **Date/Time, newest first**; every column sortable.
- **Row actions:** **View** (opens the audit page) · **Export** (downloads a CSV of that object's whole change history, times in UTC).
- Empty states: *No audit records found.* / *No records match your search or selected date range.*

#### 8.2 Audit record page (`/administration/manage-audit-trail/:id`)

Standard master/detail view:

- **Left:** searchable list of audit rows (object · name, field · user · date).
- **Hero card:** the object's **Id** (tag), **Name** (title), object type (subtitle).
- **Summary cards (icons):** Object name · Field name · User · Date/Time (UTC) · Old value · New value. *(A change is written once and never edited, so Date/Time is both its created and last-updated time.)*
- **Activity** timeline — everything that happened to the same object:
  - Filter control **All · Created · Updated · System**.
  - Events grouped by **day** (UTC date chips) on one continuous rail; each card shows **who**, **(field)**, the time (`07:06:52 UTC`), a one-line summary, and **old → new** (old struck through). The change you opened is marked **"This change"**; every other one has a **View** link.
  - If values were not captured, the card says so; nothing is invented.
- Unknown id → "Audit record not found".

#### 8.3 What is recorded and where it comes from

- **Data changes:** every **approved** create / edit / deactivation in a module that uses the shared approval store records its field changes. Object types today: Account, Country, Currency, Currency Count Basis, Currency Pair, Holiday Calendar, Legal Entity, Legal Entity Type, Position, Position Account, Position Balance Adjustment, **Role** (System Role), **Role Authorities**, **User**, **Policy**, **Book Authority**, **Workflow Authority**; the Configuration › Accounting objects; every **Business Process** library item (e.g. *Business Process Queue*); and every **Configuration › Limits** sub-module (*Limit Country*, *Limit Counterparty*, …).
- **Process records** (sign-in, failed sign-in, sign-out, with username, time and IP when known) are **also kept**, but have **no screen** at the moment (the Process Audit tab was removed).
- The history already in the log when the app starts is **generated sample data** in the same shape the server should return.


### 19.9 How the sub-modules connect

```
Authorities (registry, read-only)
      │ the same list
      ▼
Roles ── Configure › Authority ──► privileges per authority
      │ role ids
      ▼
Users ── hold roles ──► see the roles' approved authorities on their view page
      │
Security Policy ── password rules, inactivity, failed logins, proxy length, IP enforcement, two-factor method ──► used by Users and sign-in
      │
Roles ── Configure › Books ──► trading books each role may use (same record as Book Authority)
      │
All of the above ──► Save all / approval ──► approved changes recorded in Audits
```

- **Roles ↔ Authority:** Configure › Authority lists the registry; the Authority page shows the same list. A role's authority rows are matched to the registry by page (key), so renaming an authority's display name never loses a grant.
- **Roles ↔ Users:** a user holds role ids; a role's user count and the "Users" chips are derived from users. A role with users cannot be recycled.
- **Roles ↔ Books:** Configure › Books and the Book Authority record are the same data; a role's *Activated Trading Books* table reads it.
- **Users ↔ Security Policy:** password rules, Max. Inactivity, Max. Failed Logins, Allow Proxy Users, Max. Proxy Duration, expiration/reset defaults, IP enforcement, and the Two-Factor Method / OTP Validity used at sign-in all read the **approved** policy.
- **Everything ↔ Audits:** approved changes (here and in every approval-store module: Accounting, Business Process, Market Risk) are written to the audit log.


### 19.10 Design conventions used on every page

**Visual language:** the existing Egora design — purple brand, the same typography, tables, search, filters, date range, pagination, buttons and icons. Pages from this module reuse existing components; nothing new was invented for visuals.

**Standard view page (Roles, Users, Authority, Audits, and Account):**
left searchable list → header bar (back, title, action buttons) → banners → **hero card** (icon, tag, title, subtitle, status) → **summary cards with icons** → section cards → **Activity** → danger card.
- **Activity is shown in the Activity side panel** (an icon in the page header opens a panel that slides in from the right and pushes the page over; comments and emails can be posted from it), not as a card in the page body.
- Section cards show a **heading only — no description line** (Roles' section cards still carry a short description, e.g. "The authorities this role holds…").
- The hero shows **no badge** beside the name (the "Updated" badge was removed everywhere); a **Last updated** summary card carries the date instead.
- Every view page carries **Created** and **Last updated** (summary card or a *Record details* section). Where the data has no dates (Authorities) it is not shown.

**Standard table:**
search + filters + date range where relevant → count line → table → pagination. **Status sits immediately before the actions column.** Row actions are in a ⋮ menu; clicking a row opens it.

**Standard create / edit form:**
sections with headings (no descriptions), required fields marked, **Cancel** (left) and **Save / Submit** (right) in the footer; Save only stages. Edit happens **in place on the view page** with Cancel | Save in the header.

**Themes:** the account menu (top right) has **Dark theme / Light theme**; the sidebar's palette button cycles the sidebar look (White, Dark purple, Grey) for the current page load only.

**Wording:** *Recycle* (not Delete/Remove) for retiring roles and users; *Authority* / *Roles* / *Users* / *Security Policy* / *Audits* in the menu; *System Roles*, *System Users* and *Manage Audit* as page titles.

**Never faked:** passwords are never displayed; secrets are masked in the audit; nothing pretends to be real security — see §12.


### 19.11 End-to-end flows

#### Flow A — Create a role and give it authorities
1. Roles → **Create System Role** → enter Name (and Comment) → **Save** (staged).
2. In the staged bar → **Save all for approval**. The role shows **Pending approval**.
3. A second administrator opens the role → banner → **Approve** (or **Reject** with a reason).
4. Open the role → **Configure ▾ › Authority** (same page).
5. Switch an authority **on** → the **Operational Privileges** modal opens → tick privileges → **Save**. Repeat for each authority.
6. Header **Save** (staged) → **Save all for approval** → second administrator approves.
7. The role view page now lists the authorities with their privileges; Audits shows the changes.

#### Flow B — Edit a role
Role view → **Edit** → change Name/Comment → **Save** (staged) → Save all for approval → approve. Conflict check: if another administrator changed it first, nothing is saved and you are told to reload.

#### Flow C — Change a role's authorities
Role view → **Configure ▾ › Authority** → toggle / edit privileges (the "N privileges" button) → **Save** → Save all → approval. Disabling an authority removes it and its privileges.

#### Flow C2 — Give a role its trading books
Role view → **Configure ▾ › Books** → switch the trading books **On** (search or filter by Access if needed) → **Save** → the change goes **straight for approval** (no staged bar) → a second administrator approves from the *Book changes* banner → the books appear in the role's *Activated Trading Books* table.

#### Flow D — Save a role as new
Row menu → **Save as New** → enter a name → staged copy (comment, Assign, authorities; no users) → Save all → approval.

#### Flow E — Recycle a role
Row menu or the card at the bottom of the view page → confirm → staged → Save all → approval. Refused (with the user names) while users hold the role; refused for Admin.

#### Flow F — Add a user
Users → **New User** → Personal Info, Login Info (username, password per the Security Policy rules, role(s)), System Info (IP required only if the IP policy is on) → **Submit** (staged) → Save all → approval. The user cannot sign in until approved ("waiting for approval").

#### Flow G — Edit a user
User view → **Edit** (in place) → change profile or roles → **Save** → Save all → approval. (You cannot change your own roles.)

#### Flow H — Activate / Deactivate a user
Header button or row menu → confirm → staged → Save all → approval. Deactivated users cannot sign in.

#### Flow I — Unblock a user
A user becomes **Blocked** after too many failed sign-ins (Security Policy), a dormancy period, or by an administrator. Row menu / view menu → **Reset User Account** → choose whether to reset the password → staged → Save all → approval → the account is unblocked; with a password reset, a **one-time temporary password** is shown once and must be changed at next sign-in.

#### Flow J — Recycle a user
Row menu or the card at the bottom of the view page → confirm → staged → Save all → approval → the user is retired (cannot sign in, hidden from lists, history kept, username not reusable).

#### Flow K — A user signs in
Step 1: username → password → rules in §4.4 (retired, pending, inactive, dormant, blocked, IP). Failed passwords count toward the block. Step 2: two-factor verification on the method set in Security Policy (OTP code or Authenticator number matching), within the OTP Validity countdown (§7.6). Sign-in and sign-out are recorded as process records.

#### Flow L — Change the security policy
Security Policy → edit values → **Save** (validated, staged) → Save all for approval → the page locks and shows *Changes pending approval* → a second administrator **Approves** → the new rules take effect everywhere, and the version number moves on. **Rejected** shows the reason; the old policies stay in force.

#### Flow M — Browse authorities
Authority → search / filter by Module or Authority Name → click a code (or ⋮ → View) → read-only page; the left list switches authority without going back.

#### Flow N — Investigate a change in Audits
Audits → filter **Object** / **User Name** / **Date** or search → click a row's Id (or ⋮ → **View**) → see who changed what, old → new, in UTC → read the **Activity** timeline of the same object → **Export** (row menu) to download that object's history as CSV.

#### Flow O — Saving and approving (applies to every flow above)
Stage (module Save) → bar lists it → **Save all** (validate → conflict-check → apply all or none) → record shows **Pending approval** → second administrator **Approve / Reject** → applied, versioned, audited.


### 19.12 What the backend must provide

Everything below is currently a browser stand-in:

| Area | Needed |
|---|---|
| **Authentication** | Real sign-in with server-side password hashing/comparison; sign-in must enforce every rule in §4.4; the **client IP** must be passed for the IP rule; lockout, dormancy and failed-login counting server-side |
| **Authorization** | Every create/edit/recycle/approve call must re-check ViewAuthorities/ModifyAuthorities/ViewAuditTrail and **the maker ≠ approver** rule; refuse audit data to unauthorised users |
| **Sessions** | Real sessions, expiry, forced invalidation, concurrent sessions *(the Active Users screen was removed; no session data is kept now)* |
| **Persistence** | All stores (roles, users, role authorities, policies, audit log) — a refresh currently resets everything |
| **Authority registry** | An endpoint for authorities, their codes, modules and supported privileges (today hard-coded), including created/updated dates |
| **Policies** | Store and **enforce** the settings that are only recorded today: Save Login, new-device alert, SID in request, secure cookies, Force SSL, Content Security Policy; read them at sign-in |
| **Two-factor** | Real OTP delivery and checking, a real authenticator approval flow, enforcement of OTP Validity (today any 6-digit code is accepted and the authenticator "approves" after a few seconds) |
| **Book and workflow access** | Persist Book Authority / Workflow Authority and enforce them when deals are viewed, booked, approved or cancelled |
| **Audit service** | Real audit endpoints in the one-row-per-field-change shape, server-side search/date filtering and pagination, capturing the user, UTC time, old/new values, and **hiding secrets before storing** |
| **Process audit** | An endpoint for sign-in / sign-out / process records (with real IPs) if a screen for them is wanted again |
| **Approvals** | Server-side approval workflow, versions, conflict detection |
| **Enforcement in other modules** | Gating of buttons/pages and of data by role privileges (helpers exist, nothing uses them yet); sidebar filtering switch |


### 19.13 Scope decisions and things deliberately left out

- **Removed / never built:** Active Users, Logger Levels, the separate "System Role Authorities" menu item (now Configure › Authority on a role), the Data Authorities panel (quote sets, filters, processors), the Process Audit screen, function-type authorities, the *Applications* menu item.
- **Taken out of the menu but kept:** Book Authority and Workflow Authority (still routed; Book access is edited from Roles › Configure › Books).
- **Hidden but still stored:** legacy data-level grants and wildcard rows on sample roles are not listed anywhere; function permission rows still exist on sample roles so deal permission checks behave as before.
- **Sample data:** 22 roles, 48 users, 70 audit rows and the policy defaults are stand-ins. Sample users that used to be Blocked were set to Active.
- **Unreachable code kept:** the old Basis, Position, Position Account and Balance view pages are in the project but not routed.
- **Not built:** an authority view with created/updated dates; gating other modules by privileges or by book/workflow access.
- **Stored but not shown:** *Allow Proxy Users* (policy) keeps its default (On) but has no toggle on the Security Policy page.
- **Status labels:** "Staged for removal" / "Staged for retirement" kept as internal status names while the action is called Recycle.


### 19.14 Where things live in the code

| Concern | File |
|---|---|
| Menu | `src/config/navigation.js` |
| Routes | `src/App.jsx` |
| Breadcrumbs | `src/hooks/useBreadcrumbs.js` |
| Permissions and system constants | `src/data/adminAccess.js` |
| General Save / staged bar | `src/data/adminStaging.js`, `src/components/AdminStagedBar.jsx` |
| Approval store (maker–checker, activity, audit hook) | `src/data/approvalStore.js`, `src/components/ApprovalBanner.jsx` |
| Roles data and rules | `src/data/systemRoles.js` |
| Role authorities, privileges, evaluation helpers | `src/data/roleAuthorities.js` |
| Book / Workflow access records | `src/data/roleAccess.js`, `src/pages/RoleAccessPages.jsx` |
| Sign-in (step 1 and 2) | `src/pages/SignInPage.jsx`, `src/pages/VerifyEmailPage.jsx`, `src/components/OtpInput.jsx`, `SegmentedControl.jsx` |
| Activity side panel | `src/components/ActivityPanel.jsx`, `src/state/activityPanel.js` |
| Theme | `src/state/theme.js`, `src/styles/dark.css` |
| Tab-key quick fill | `src/utils/quickFill.js` |
| Authority registry (codes, modules, privileges) | `src/data/authorityRegistry.js` |
| Users data, validation, sign-in rules | `src/data/users.js`, `src/data/passwords.js` |
| Policies | `src/data/policies.js` |
| Audit log | `src/data/auditTrail.js` |
| Roles pages | `src/pages/SystemRolesListPage.jsx`, `SystemRoleFormPage.jsx`, `SystemRoleDetailsPage.jsx`, `SystemRoleAuthorityConfigPage.jsx`, `SystemRoleBooksConfigPage.jsx` |
| Role and user actions | `src/hooks/useSystemRoleActions.jsx`, `src/hooks/useUserActions.jsx` |
| Users pages | `src/pages/UsersListPage.jsx`, `UserFormPage.jsx`, `UserDetailsPage.jsx` |
| Authorities pages | `src/pages/AuthoritiesListPage.jsx`, `AuthorityDetailsPage.jsx` |
| Policies page | `src/pages/PoliciesPage.jsx` |
| Audit pages | `src/pages/ManageAuditTrailPage.jsx`, `AuditDetailsPage.jsx`, `src/components/AuditActivity.jsx` |
| Shared view/table pieces | `src/components/RecordHero.jsx`, `FactCard.jsx`, `DetailSection.jsx`, `DataTable.jsx`, `TableToolbar.jsx`, `FilterSelect.jsx`, `DateRangeFilter.jsx` |


### 19.15 What changed since the previous version

| Area | Before | Now |
|---|---|---|
| Menu | Roles · Users · Applications · Authorities · Policies · Audits | **Authority · Roles · Users · Security Policy · Audits** |
| Applications | Placeholder page | Removed |
| Book / Workflow Authority | Menu items | Not in the menu; Book access via **Roles › Configure › Books** |
| Role header | Edit · Configure Authorities | Edit · **Configure ▾** (Authority, Books) |
| Role view | Authorities table, All Users chips | **Assigned Authorities**, **Activated Trading Books**, **Users** |
| Role table | Created Date before Last Updated | Last Updated, then Created Date, then Status |
| Page titles | Manage Users · Authorities · Policies | **System Users / System User** · **Authority** · **Security Policy** |
| Security Policy | Basic Details, Password Rules | Plus **Two-Factor Verification** (method, OTP validity); *Proxy User Validity Period* renamed **Max. Proxy Duration**; *Allow Proxy Users* toggle removed from the page |
| Sign-in | Single step | **Two steps**: credentials, then OTP or Authenticator |
| Activity | Card in the page body | **Activity side panel** |
| Themes | One look | **Dark theme / Light theme** in the account menu |
| Audit objects | Static-data objects, roles, users, policy | Plus Book/Workflow Authority, Accounting, Business Process and Configuration › Limits objects |


## 20. Placeholder & Not found pages

### 20.1 Placeholder screens
`PlaceholderPage`: wrapper `.placeholder` (flex column, gap 24, max-width 1800, centred) → `PageHeader` with the nav label → a `Panel` with `EmptyState` using the nav item's icon, title "**<Label> is on the way**", description "This module hasn’t been built yet. It will appear here once it’s ready." Applies to Dashboard, Administration › Applications, Configuration › Products / Processes / Limits, Operation › Market Risks / Auxiliary Services / Utilities, Insights › Reports / Analysis.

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
| `deals.js` | The All Deals store: seeded deals across the products and statuses (Activated, Submitted in different queues, Pending, Rejected, Matured, Liquidated, Inactive) built from `mockData.js`'s deals, each with `values`, `queueHistory`, `activity`, liquidations; the Treasury Bill calculations (`dealFigures`), validation (`validateDeal`), progress (`dealProgress`), the approval actions (`create`, `save`, `approve`, `pend`, `reject`, `deactivate`, `liquidate`, `remove`) and `dealWorkflowTasks` for Home | FX seed deals without a sub-product rate get a 15.00 discount rate |
| `batchDeals.js` | **18 batches** `BTCH8375`–`BTCH8392` (10 Activated, 2 Rejected, 2 Pending, 4 Submitted in different queues) with uploaders and approvers; seeded batches generate their deals deterministically from a seed (`dealsOf`), uploaded batches keep the deals from their file (`deals`); `sampleDealsForFile` (rows for an `.xlsx`), `batchTotals`, `batchWorkflowTasks` | The next upload is `BTCH8393` |
| `dashboardData.js` | The numbers behind every dashboard card, shared by the cards and their expanded views: volume series, product / status / currency / counterparty breakdowns, maturity buckets, tenors, counterparty types, daily P&L, the booking heatmap, liquidity gap, upcoming maturities, counterparty limits, settlements due today, FX positions, portfolio yield, money-market rates, USD/NGN for 30 days, yield-curve points, and `useWorkflowTasks()` (live deals + batches + sample tasks) | Live where the app has the data (deals, batches, workflow); repeatable sample data otherwise |
| `dashboards.js` | **6 dashboards** `DB-0001`–`DB-0006`: Executive Overview (Admin, Treasury Head + Pamela), Treasury Team (Trader, Treasury Dealer), Finance Team (Finance), Financial Reports (Report Viewer), Risk & Compliance (Risk Manager, Compliance Officer, Market Risk Analyst), Back Office Operations (Back Office, Operations, Settlements); each built from a template's cards, with owner, created and last-viewed times. `dashboardsFor(all, roleId)`, `dashboardsStore.create / update / viewed` | The next one is `DB-0007` |
| `accounting.js` | Accounting books (`ACB-…`), events, rules (`BR…`) with mappings and book mappings, the accounting audit trail | |
| `eodSetup.js` / `eodOps.js` | EOD pipelines (EOD v12.4, EOM, EOY), stages, processors (incl. a pending P07), schedules, checks, history; the live-run simulation, exceptions, period close, history and diagnostics | |
| `bookAuthorities.js` / `workflowAuthorities.js` | Per-role book access (View / Trade) and workflow actions, with approval | |
| `mockData.js` | `CURRENT_USER`, `INSTITUTION`, market rates, 24 Home deals, sample Settlement / Limit workflow tasks | |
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

`vite.config.js` is just `defineConfig({ plugins: [react()] })`. `vercel.json` rewrites every path to `/index.html` (SPA). `.gitignore`: `node_modules`, `dist`. No CSS framework, no CSS-in-JS, no state library, no TypeScript, no test runner. Plain CSS, one co-located `.css` per component/page, plus the global sheets `global.css` (tokens, light theme) and `dark.css` (dark theme, §3).

### 22.2 Entry points

* `index.html` — title **"Egora Treasury"**, favicon `/favicon.svg` (the purple Egora swoosh mark), preconnects to Google Fonts and loads **Fraunces** (opsz 9..144, weights 500/600/700).
* `src/main.jsx` — `React.StrictMode` → `BrowserRouter` → `<App/>`; imports `styles/global.css`.
* `src/App.jsx` — wraps everything in `<ToastProvider><SuccessProvider>` then `<Routes>` (§8). `SuccessProvider` must be inside the router because it navigates.
* `state/theme.js` sets `<html data-theme>` on load, before the first render, so the remembered theme never flashes.

### 22.3 Folder structure

```
src/
  App.jsx  main.jsx
  components/   shared, reusable UI — most Foo.jsx have a Foo.css beside it (SelectField/TextAreaField share
                TextField.css; LayoutToggle.jsx also exports the useWideLayout hook)
  pages/        routed screens (+ shared per-module CSS: AccountPages.css, CountryPages.css [also holds the shared
                master/detail classes, §11.4], CurrencyPages.css, HolidayPages.css, LegalEntityPages.css,
                ContactPages.css, TradingBookPages.css, DomainPages.css, RolePages.css, UserPages.css, AdminViewPages.css,
                AccountingPages.css, AccSetup.css, AccRules.css, AccOps.css, EodSetupPages.css, EodOperationsPages.css,
                DealPages.css, BatchDealPages.css, …)
  config/       navigation.js, staticData.js, icons.js, dealProducts.js (deal catalogue, queues, addresses, the deal
                form), dealAreas.js (the deal form's other areas)
  data/         in-memory mock stores + reference data (accounts, countries, currencies, currencyPairs, domains,
                holidayCalendars, legalEntities, legalEntityTypes, additionalInfo, contacts, tradingBooks, fxReference,
                coreBanking.js, coreLegalEntities.js, lookups.jsx, approvalStore.js, auditTrail.js, bankProfile.js,
                mockData.js; deals.js, batchDeals.js; accounting.js, eodSetup.js, eodOps.js; Administration:
                adminAccess.js, adminStaging.js, authorityRegistry.js, bookAuthorities.js, workflowAuthorities.js,
                passwords.js, policies.js, roleAuthorities.js, systemRoles.js, users.js)
  hooks/        useBreadcrumbs, useRecordActions, use<Module>Actions (incl. useDealActions, useSystemRoleActions,
                useUserActions), useUnsavedChanges
  state/        theme.js (light / dark), activityPanel.js (the Activity side panel)
  styles/       global.css, dark.css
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
* Persisting the sidebar collapsed state or sidebar look across reloads (the old `egora.sidebarTheme` key is actively removed on load). Only the light/dark theme is remembered.
* **Any layout/version switch** — the avatar menu's "Versions" entry is gone and the app is one design.
* **Deal Capture**; the Accounting entries **General Business Rule, Posting Journal, Period Control, GL Export**; the SSO button and `/login/credentials`; the countdown bar on two-factor.
* Country / Currency **"Used by"**; the currency page's **"Currency pairs for X"** table; Account **Processing Organization**; the Holiday Calendar list's **Non-Business Days** column; Legal Entity contacts' **Role, Processing Organization, Fax, Telex, Swift**; Legal Entity **LE-** prefixed IDs.
* An Activity card in a view page's body, or a fixed strip on the right edge for it; a review pop-up before submitting; two status pills on one record; coloured icons in the New Deal picker.
* The word "Delete" for removing a record — it is "Recycle" everywhere.
* Country ISO numeric code and default holiday calendar; currency holiday calendar; pair position reference / mirror / factors / rounding / override / risky currency; trading book progress counter and Clear button — all removed from the current screens.

### 23.2 Quirks worth knowing (don't "fix" while replicating unless asked)
* `Ticker`/`NetworkGraphic` are only on the sign-in panel. Several unused sub-table definitions sit in `legalEntitySections.jsx`. Dead CSS exists but isn't mounted: `.le-drawer`, `.static-data*` (and the retired `.vtabs*`, `.feature-card--dense` rules), `.limit-bar`, `.snapshot`, `.reval-*`, `.pnl*`, `.pull-card`, `.pull-working*`, `.bool-tile`, `Sidebar.css`'s `.nav__sub*` / `.nav__flyout*` and `GroupSection.css`'s `.sub-tabs`.
* The Static Data nav item declares `to: '/static-data'`, but `navigationFor()` replaces it with the category group, so it still opens a sub-panel.
* `useVisibleNavigation` (authority-filtered sidebar) exists but is off and not called.
* `bankProfile.js`'s comment still mentions a retired edit screen; nothing in the UI edits it.
* `SearchField` accepts a `shortcut` (kbd hint) that no page passes.
* Pull Account / Pull Legal Entity have **no real core-banking connection**, and Pull Countries has no real ISO feed — they read the mock modules; the 1 s search delay and the pulling screens are timers.
* Pulled records skip maker-checker approval (they're treated as already live in the source); a repeat pull refreshes the existing record silently.
* A **recycle reason** is required on the Account view but not stored anywhere (the account and its activity are removed); its toast uses the Account ID ("ACC… recycled") even though the screens show account numbers. Deactivation reasons are stored on the activity entry.
* S/N columns show the row's position in the current sort, not a stored number.
* **Dead code from retired layouts:** `state/appVersion.js` is fixed on one value with no way to change it, so the alternative branches (`…DetailsLegacy` components, `styles/v11.css`, `styles/v2.css`, `CategoryTabs`, the cards-mode code in `FormLayout`/`FormSection`) never render. Don't replicate them.
* Home's **All Deals** panel still shows the 24 sample deals from `mockData.js` and its "New deal" button does nothing; the live deals are in Operation › All Deals.
* For now every deal product captures on the Treasury Bill form.
* Both the `/edit` form page and the inline edit on the view page exist for every master/detail module. The row-menu **Edit** opens the form page; the view page's **Edit** edits in place.
* `StatusPill`'s tone map has `Pending` twice (both amber).
* Notifications bell, "My profile", "Settings", "Manage widgets", "Page settings", "New deal" and the Home table row actions have no behaviour yet.
* Inline Contact / Additional Information entered while *creating* a legal entity are saved immediately (before the entity is approved).
* MERISTEM-WM's Effective To has passed but there is no auto-disable logic.
* Administration: blocking/dormancy/IP enforcement isn't wired to any screen; the signed-in user can't approve their own submissions (§19.16).
* Euclid Circular A font files are not in the repo (§22.4).
* Mock permissions are all `true` (Administration: four-eyes on, sidebar enforcement off).

### 23.3 Corrections to older copies of this document
Standard input height is **36px** (not 41px); sidebar nav item gap is **2px** (not 1px); form section title rail is **180px** (not 220px); the Holiday Calendar form has **no** jump bar (only the Legal Entity *create* page does); Legal Entity create supports **multiple** inline Additional Information and Contact records; Legal Entity Types and Account Types are Domain Data domains; plain `FactCards`, the form card and several tiles do carry a 1px border; the `RecordHero` tag chip is filled purple-50, not bordered; Static Data categories are named **Country** and **Trading Book** and the pairs table is **Currency Pairs**; the master/detail view is no longer Account-only; the Legal Entity form **does** have a required Legal Entity Type field again (the earlier "don't reintroduce" rule is withdrawn).

### 23.4 What changed in this revision (2026-11-03)
See §0 for the full list: one design (no version selection), dark theme, Activity side panel, roomier shared success pop-up, `AttributeGrid` boxes, the two-step sign-in with OTP / Authenticator, Legal Entity rework (numeric Unique ID, plain additional information, slimmer contacts, read-only Account section), Country/Currency/Account/Holiday Calendar removals, Accounting trimmed to four sections with one status, Operation › All Deals and Batch Deals (with the inline-editable upload table), Home › Workflow on live data, Book Authority and Workflow Authority, the two-factor policies.

### 23.5 Earlier revision (2026-10-26)
* **Design guidelines** (§2) written out as a rulebook: principles, colour, type, spacing, shape, icons, component choice, states, content & voice, motion, accessibility, responsive, do/don't.
* **Administration** module (§19): Roles (with authority configuration), Users, Authorities, Policies, Audits, the two-step staging model, `AdminLayout`, `AdminStagedBar`, `AuditActivity`, `DateRangeFilter`.
* **Delete → Recycle** in every menu, dialog, toast and empty state; `ConfirmDialog` defaults to "Recycle".
* **Master/detail view** (mini list, inline edit, "+" in the title, small Edit/Deactivate buttons, icon fact cards, recycle strip) now covers Account, Country, Currency, Currency Pair, Holiday Calendar, Legal Entity and Trading Book (§11.4).
* **Pull Countries** (§13.5) and **Pull Legal Entity** (§16.7); Pull Account Multiple now works on account numbers (§12A.3); the Account "+" menu.
* **Country:** no ISO numeric or default calendar; 18 time zones; Pull button.
* **Currency:** ISO numeric code, Additional information, no holiday calendar. **Currency Pairs:** fully redesigned (spot days, point value, rate type, basis point, tolerances, effective date).
* **Holiday Calendar:** Country column/filter; Used by = legal entities and trading books; dates edited inline on the view page.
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
4. Build the shell: `AppLayout` (state, Activity-panel push), `Sidebar` (+ `SubPanel` with the Accounting fold-out, sidebar look switch, tenant card), `Topbar` (+ breadcrumbs hook, markets drawer, account menu with the one-click theme toggle), `state/theme.js` + `dark.css`, `state/activityPanel.js` + `ActivityPanel`, `AttributeGrid`.
5. Add `config/navigation.js` + `config/staticData.js`, then `approvalStore.js`, `auditTrail.js` and the mock data modules (§21), then pages in this order: auth (username + two-factor) → Home → the shared master/detail CSS (§11.4) → Account (with `PullMenu`/`PullAccountModal`) → Country (+ `PullCountriesModal`) → Holiday Calendar → Currency/Currency Pairs → Legal Entity (+ AI, Contact, `PullEntityModal`) → Trading Book → Domain Data → Configuration › Accounting and Processing Cycle Setup → Operation › All Deals (picker, form, review page, view, approver review), Batch Deals (upload with the inline deals table, view, review) and Processing Cycle → Administration (`AdminLayout`, `AdminStagedBar`, Roles, Users, Authorities, Book Authority, Workflow Authority, Policies, Audits) → placeholders and Not found.
6. Wire `useBreadcrumbs`, the `use<Module>Actions` hooks, `useUnsavedChanges`, quick-fill, CSV/Excel export, and the success/toast flows.
7. Walk through the app (in both themes): sign in with OTP and with Authenticator; create a deal → review page → submit → approve it from Home › Workflow; upload a batch file, edit a cell, add and remove a row, submit; open the Activity panel and post a comment and an email; pull accounts (individual and multiple), countries and a legal entity; open each module's details page, use the mini list, "+", Edit in place → Save (banner shows "Changes pending approval"), Deactivate, and find Recycle only at the bottom. In Administration: create a role, configure its authorities, add a user, change a policy, then **Save all for approval** and check the staged bar, banners and Audits.
8. Verify against §2 (guidelines), §11 (page anatomy), §4.4 (shape rules) and §23.1 (removed items). Check at 1440px that no `.table-wrap` scrolls horizontally on the standard list pages and that no stray scrollbar is visible anywhere.
