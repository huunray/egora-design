# Egora — Complete Design & Functional Specification

> **What this document is.** A complete handover of the Egora front-end as it is built today. It covers the design guidelines (the rules behind every visual decision), the layout and structure of every page type, every shared component, every screen with its fields, buttons, messages and rules, and the mock data behind it. Someone who has never seen the app should be able to bring their own work in line with it, or rebuild a visually and functionally identical copy, from this file alone.
>
> **How to use it.** Read §2 (Design guidelines) first: it explains *why* things look and behave the way they do. §3–§11 describe the system (themes, tokens, shell, components, behaviours, routes, page patterns). §12–§20 describe each screen, including Configuration (Accounting, Processing Cycle Setup) and Operation (All Deals, Batch Deals, Processing Cycle) in §18A–§18E. §21–§24 cover data, code conventions, things that were deliberately removed and a checklist. Wherever this document gives a pixel value, colour, label, route or message, it is copied from the working code — match it exactly rather than "improving" it.
>
> **One design.** The app has a single layout and there is **no version switch** anywhere (the old avatar-menu "Versions" entry has been removed). Everything below describes that one design. The only appearance choice a user has is **light or dark theme** (§3).
>
> **Scope.** Everything in the app is covered: every module, screen, flow, field, message, colour, font, size and motion. Deal Capture no longer exists — new deals are captured from **Operation › Deals** (§18C).
>
> **Rebuilding in another framework (e.g. SolidJS).** The design, CSS, routes, data shapes and behaviours below are framework-neutral; React names (`useX` hooks, `createPortal`, `useSyncExternalStore`) describe *what* each piece does. §25 maps every React-specific mechanism to its equivalent and lists the traps to avoid (the 1.05 page zoom, retired dead code, hidden modules).
>
> **Last verified against the source on 2026-11-19.** What changed since the previous revision is listed in §0 and §23.4.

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
18M. [Messaging (Financial Messages)](#18m-messaging-financial-messages)
18N. [Accruals (Operation)](#18n-accruals-operation)
18O. [Notifications](#18o-notifications)
18S. [Audit](#18s-audit)
19. [Administration (Authority, Roles, Users, Security Policy, Audits)](#19-administration)
20. [Placeholder & Not found pages](#20-placeholder--not-found-pages)

**Part D — Data, code & reference**
21. [Mock data layer & seed data](#21-mock-data-layer--seed-data)
22. [Tech stack, project layout, conventions](#22-tech-stack-project-layout-conventions)
23. [Things deliberately removed, known quirks & change log](#23-things-deliberately-removed-known-quirks--change-log)
24. [Replication checklist](#24-replication-checklist)
25. [Rebuilding in another framework (SolidJS)](#25-rebuilding-in-another-framework-solidjs)

New in this revision: §2.14 Standing rules from reviews · §6.7C Person profile panel · §10.3 Inbox · §19.4A Teams · §25 Rebuild guide.

---

## 0. Recent updates (2026-11-05)

Everything below is described in full in the section given in brackets.

**19 Nov 2026 — Business Process › Workflows rebuilt** after the Kachasi Business Process spec, in Egora's design: a **product grid** (all 27 deal products by category, like Business Rules › Use cases), a **product page** with one row per action (Action · Steps chips · Approval · Status · Last Published), a **Create workflow** pop-up (Action; Start from: a starting point with a searchable *Which one*, copy another workflow, or blank) and a full **builder**: Flow | List, a palette of ten blocks to drag or click-place, a dotted canvas from Start to End with paths side by side, zoom, fit, find a step, full screen, a properties panel with Remove block / Done, and a footer with Review changes · Discard · Publish (step chain comparison, go-live date, reason). Every change is the draft at once (§18G.4, §18G.5).

**20 Nov 2026 — front office tools** (EGORA-BRD-FOT-001): Operation gains **Dealer**, **Deal Blotter**, **FX Position**, **Securities Position**, **Money Market Position**, **Dealer P&L** and **Rate Board** (with the Customer Rate Sheet) after Deals; Configuration gains **Front Office Tools** (the settings, maker-checker). The document's example day is added to the deals store and every figure matches its worked examples (§18C.4).

**20 Nov 2026 — deal screens for Money Market, Repo, FX and Debt Instruments** from the four screen specifications: each family has its own tabs (Deal Terms / Main, Maturity and Settlement or Settlement and Compliance or Settlement and Charges, Cash Flow Schedule, Collateral, Swap Legs, External Documents, Implied Terms, Messages), worked-out figures, charges with Waive, collateral cover, every SWIFT and e-mail message with Send / Reason / View Message, Price Check and Instrument details (debt), Save with warnings (FX), the Deal Saved pop-up, Amend mode with a version comparison, Cancel Deal, and the approver's flags and own-deal block. One Save sends the deal to approval (no review page). Repurchasing Agreement is renamed Repurchase Agreement. Counterparties show code and full name; the central bank can be chosen (CBN facilities) (§18C.2A).

**19 Nov 2026 — block settings panel rebuilt** after the Kachasi panel: collapsible sections with REQUIRED badges and summary chips per block type (Participant: Who does it · What they do · What they can change · Checklist with Required ticks and Add from library · Target time · If things go wrong; System step: What it calls · Reshape data · Data sent · Data returned · Timing & retries; Transform, Decision with the rule in plain words, Parallel, Wait, Repeat, Reusable step with Open steps, Send message, AI agent with a prompt box). Rename in the panel header (§18G.5.1).

**23 Nov 2026 — workflow properties panel rebuilt from the Kachasi configuration panel document** (Flow and List): every step type's sections, descriptions, help lines, defaults and behaviours as in the document, with treasury option lists (`config/bpPanel.js`); one-line card summaries; the document's step icons; checklist library, rule preview and template steps pop-ups; If things go wrong with fixed late / fail targets and a meanwhile event (§5.1).

**19 Nov 2026 — workflow builder List view made a full editor:** palette, drag and drop (rows and palette blocks, into and out of paths), click-to-place, + menus per row and per path, path groups with guide lines, Start/End rows, Find and full screen, and the properties panel, exactly as the canvas. The palette folds to an icon rail with tooltips and opens again from its toggle (§18G.5).

**19 Nov 2026 — full verification pass of this document.** The app-wide sections were brought back in line with the code: product overview (§1), the menu (§5.2: Administration now Authority · Roles · Users · Teams · Security Policy · Audits; Configuration › Products is a fold-out of seven product pages; Accounting is hidden; Operation is Deals · Processing Cycle; Business Process and Market Risk groups), the top bar's Inbox icon (§5.5), the route map (§8), placeholders (§20), data stores (§21), folders (§22.3) and the checklist (§24). New sections: standing rules from reviews (§2.14), the person profile panel (§6.7C), Inbox (§10.3), Teams (§19.4A) and the rebuild guide (§25). **Fix:** the Teams *Add member* picker is positioned with the page zoom divided out, so it no longer runs off the right edge (§25.3).

**18 Nov 2026 — Static Data › Global Parameters.** A new Static Data category (`SlidersHorizontal`) with one entry, `/static-data/global-parameters/global-parameters`; the menu lists it alphabetically and the address opens the standard PlaceholderPage ("Global Parameters is on the way") until its spec lands.

**18 Nov 2026 — Person profile, user pictures.** `PersonLink` (a span with role=button, so it can sit inside rows and buttons) opens `PersonPanel` (mounted once in AppLayout, state in `data/people.js`): a 400 px panel from the right that pushes `.app__main` like the Activity panel (opening one closes the other; Esc closes). Head: 52 px picture or initials, name, roles, email, team alias chips (open the team), *Open user record*. Tabs **Activity** (180 sample actions per person, newest first, 50 then *Load 50 more*; each opens its record) · **Tasks** (count of open ones; a **Next up** card, then rows with Overdue red / Due today amber / Due in N days / Done struck through) · **Comments** (bubbles with the record they are on) · **Calendar** (Connect Google Calendar / Microsoft Outlook; once connected, the next working days' meetings with time, title and place; Disconnect). Names are links in: Users list Full Name, the user view hero, team member names and Created By, Activity panel authors, Inbox senders. The user view's Activity is what the person did (their record's own history plus their actions), `RecordActivity step={50}` with *Load 50 more*. **Picture** on New / Edit user (`PhotoField` at the top of Personal Info: upload PNG/JPG/WebP up to 2 MB as a data URL, change, remove; staged with the other changes; field `photo`, shown as "New picture" in change lists). The team view's Overview became a compact strip (Alias, Members, Created, Created By); Edit still swaps in the Overview form.

**18 Nov 2026 — Administration › Teams.** A new Administration entry **Teams** (`UsersRound`, `/administration/desks`, `TeamsPage`, store `data/teams.js`, members are system users). Table: S/N · **Team** (name, description in grey) · **Members** (`TeamMembers`: three 26 px initials circles overlapping slightly, a grey **+N** with the rest in its tooltip, then a dashed **user-plus** button; it drops a searchable list of active users not on the team, and clicking one adds them at once with a toast; hovering a circle shows a red × that removes that person) · **Alias** (`@` + the name in lower case with hyphens, mono, purple; follows the name) · **Created** · row menu View, Edit, Recycle. **New Team** (md pop-up, filled in): Team Name (required, unique, 60), the alias it will get, Description (200), Members (multi-select with search). Clicking a row opens the team's **view page** `/administration/desks/:id` (`TeamViewPage`; was a pop-up until later on 18 Nov): the teams on the left (name, alias · N members, search), the team on the right: hero (alias tag, name, description), **Overview** (Alias, Members, Created, Created By, Description; header **Edit** swaps it for the form in place, `?edit=1` from the row menu), **Members (N)** table (Name with initials, Email Address, Role, × to remove; *Add member* with the user-plus picker in the section head), Activity (created, edited with the changes, members added and removed) and **Recycle** at the bottom. The **+** beside the page title opens New Team (`/administration/desks?new=1`). Teams are kept for the page load only.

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
* **Additional information** on every view page is shown in the **same faint boxes, four per row, as every detail card** — the name on top, the value underneath (`AttributeGrid`, §6.7).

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
* **All Deals** — list, a minimal **New Deal** product picker (Category › Product › Sub-product, an icon per category), the deal form, a **Review before you submit** page (not a pop-up) with a sticky **Back to editing / Submit** footer, the deal view, Amend, and the approver's review (§18C).
* **Batch Deals** — list, **Upload** page, view, approval queues and the approver's review. **New:** after a file is uploaded, its deals appear in a full-width, inline-editable table under the upload; rows can be added, edited, removed, or the whole file cleared and re-uploaded before Submit (§18D).
* **Home › Workflow** — the Deal tab reads the live stores (single deals and uploaded batches, told apart by the **Mode** filter); clicking a row opens the approver's review (§10).
* **Processing Cycle** — unchanged (§18E).

**Administration**
* **Book Authority** and **Workflow Authority** (§19.17, §19.18); **Policies** gained **Two-Factor Method** and **OTP Validity (Seconds)** (§19.13).

---

## 1. Product overview

Egora is a **Treasury Management System** for banks and financial institutions. Staff record deals done externally (CBN, counterparty banks) — T-bills, bonds, commercial paper, FX, fixed deposits / SDF, collateral — and the system tracks lifecycle, interest, day-count and maturities. The tenant shown in the UI is **Meristem** (type "Securities"). The signed-in user is **Pamela Ogochukwu**, role **Administrator**.

What exists today (sidebar order, 19 Nov 2026):

* A **sign-in flow**: username (or email) + password, then two-factor verification by emailed OTP or authenticator number matching (§9).
* **Home** with two tabs: **My Work** (what's coming up, pick up where you left off, needs your attention, how the business is doing; the single place every approval reaches its approver) and **Dashboard** (the active role's dashboard, read-only) (§10, §18F.5).
* **Inbox** (top-bar envelope): mentions, tasks assigned, approvals, send-backs and messages for the signed-in user (§10.3). Clicking any person's name opens their **profile panel** (§6.7C).
* **Administration**: **Authority**, **Roles** (with Configure › Authority and Configure › Books), **Users** (with a picture), **Teams**, **Security Policy** and **Audits**. Every administration change is *staged* first and submitted for approval in one batch (§19).
* **Static Data** (reference data) with eight categories: **Account, Country, Currency, Domain Data, Global Parameters** (placeholder), **Holiday Calendar, Legal Entity, Trading Book**. Each follows *List → Form → View*; most use **maker-checker approval**. Account, Country and Legal Entity can **pull** records from an external source (§12–§18).
* **Configuration**: **Business Rules** (§18R), **Products** (seven pages; §18T), **Limits** (Limit Types, Limit Definitions, Limit Monitoring, Check Transaction, Day End; §18H), **Settlement** (SSI, Transfer Workbench, Netting Rules, Settlement Controls; §18A2), **Processing Cycle Setup** (§18B) and **Dashboards** (§18F). **Accounting** is built but hidden behind a feature flag (§18A, §25.5).
* **Business Process**: Workflows (with a visual designer), Queues, Transformation Rules, Integrations, Checklist Items, AI Skills, Templates and Workflow History (which also lists batch deal uploads) (§18G).
* **Operation**: **Deals** (capture, review page, view, amend and approve across 16 products, plus batch upload) and **Processing Cycle** (the control room for the night run) (§18C, §18E); **Posting** is its own sidebar module, after Operation (since 15 Dec 2026; Events, Posting rules, Journals, GL hand-off, Exceptions; §18C2).
* **Messaging** (§18M): Financial Messages from the Kachasi spec (v103), in Egora terms: **GPI Tracker**, **Incoming Messages – Product Map**, **Incoming Messages** and **Outgoing Messages** with the message builder; approvals reach Home › My Work.
* **Accrual Engine** (§18N): the Kachasi accrual engine in Egora terms — a daily run that accrues interest, income and fees per component per calendar day into an append-only ledger, rate fixings, recompute-and-diff amendments approved in Home › My Work, suspension (memo accrual), period end with FX revaluation, reconciliation and locking, and blocking exceptions.
* **Notifications** (§18O): the Kachasi notification engine in Egora terms — designed, approved templates per channel (email, SMS, WhatsApp, in-app, web) in the Meristem brand kit with live design checks; rules from Egora events to recipients and a channel plan with fallback; milestone reminders on deals that follow business days and move when a deal changes; delivery tracking, acknowledgement and proof; resend and bulk resend; consent, preferences and suppression; campaigns with audiences, A/B tests, journeys and measurement, kept apart from notices; approvals in Home › My Work; the top-bar bell opens My Notifications.
* **Audit** (§18S): the record of everything that happens in Egora, sealed event by event. Twelve pages: Overview, Audit Explorer, Entity Trail, Transaction Trace, Actor Activity, Control Register, Integration Ledger, Batch Audit, Integrity, Coverage Register, Exports and Reports, Findings. A changed event stops End of Day until it is cleared.
* **Configuration › Market Risks** (1 Dec 2026, before Products): Market Governance (Market Data Governance, §18H.0), Yield Curves and Pricing (§18H.00), Revaluation (the Revaluation Monitor, §18H.000). The old top-level Market Risk group and its Valuation and Market Quotes entries are gone; the Limit module lives in Configuration › Limits.
* **Insights**: Reports, Analysis (placeholders).
* Every view page has the **Activity side panel** (history, comments with @mentions, emails), and the whole app has a **light and a dark theme**.
* An in-app **Not found** page and a standard placeholder for every menu item that isn't built yet (§20).

There is **no backend**. All data is an in-memory mock layer that resets on page reload (only the theme and the active role are remembered in the browser).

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
* Shell sizes: sidebar **204px** (64px collapsed rail), sub-panel **184px** (44px folded), top bar **64px**, Activity panel **360px** (right).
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
| To filter a table | `TableToolbar` → `SearchField` + one **Filter** button opening `FilterPanel` (chips / compact dropdowns, dates inside); active filters as minimal "Label: Value ×" chips beside it | Status tab rows; filters lined up in the bar |
| To switch views of the same thing | `Tabs` (underline style) | Pill/segmented tabs (only exceptions: the Domain Data tree filter and the Audit activity filter) |
| To jump around a long page | `SectionNav` (scroll guide; tabs never swap content) | Tabs that hide content |
| To pick a reference record | `LookupField` (read-only input + "+" opening a centred card pop-up) | A plain dropdown of records |
| To capture arbitrary name/value facts | `KeyValueEditor` | A grid of predefined attribute dropdowns |
| To confirm an action | `ConfirmDialog` (danger or primary tone) | Browser `confirm()` |
| To ask for a reason | `Modal` with a required Reason textarea | — |
| Short feedback after an action | Plain `Toast` (bottom-right, 3.2 s) | A modal |
| Feedback after a pull / import | Rich toast (top-centre, titled, 6.5 s) | — |
| Feedback after creating a record | `SuccessDialog` (animated check, "View record →" full width, other buttons below) | A toast alone |
| To check a record before it's submitted | A **review page** (e.g. `DealReview`: read-only cards + sticky "Back to editing / Submit" footer) | A review pop-up |
| An approver's decision on a workflow item | `WorkflowDecision` bar (Cancel · Pend | Reject · Approve) | Ad-hoc buttons |
| Arbitrary facts on a view page | `AttributeGrid` (faint boxes, four per row) | A two-column table |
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

### 2.14 Standing rules from reviews

These came out of design reviews with the product owner and apply to **every** module, including new ones. When a request removes or changes a kind of element in one module, the change is applied app-wide.

| Rule | What it means in practice |
|---|---|
| **Create pages open stacked** | Since 15 Dec 2026 every New page opens in the **stacked layout**, with no accordion (sections never fold), **never more than two fields in a row**, every **Description** a text area on a row of its own, and **one 36px field height** on every form, short or long (§6.5). The layout toggle in the page header still switches to the balanced two-column layout (§7.8). In that layout: Sections with `col: 1` and `col: 2` sit side by side without titles (each column is itself a two-field grid, so a "side by side" pair goes in the same column); a section without `col` runs full width with its title. When fields are reordered, keep the two columns and move fields between them; never merge them into one full-width block. |
| **Create pages open prefilled** | Every create page opens already filled with correct sample values, so Submit is enabled straight away (§7.7). There is no "Manual entry / Prefilled" tab. Editors the fill can't reach complete themselves on the `egora:quickfill` window event. |
| **Edit in place on view pages** | On a view page (list left, record right), **Edit** swaps the details box for the same fields as the New page, with Cancel / Save in the header. It never navigates to a separate edit page, and there are no steps or wizards. A table row's *Edit* opens the view with `?edit=1`. |
| **Recycle at the bottom** | Removing a record is a **Recycle** strip at the very bottom of the view, after Activity, never a header button (§7.5). |
| **List left, record right** | Whenever picking an item shows its details, use a compact list on the left and the record on the right, laid out like a view page (`country-split` / `country-mini`, §11.4). Never a table on top with the details appearing underneath. |
| **Approvals only through Home › My Work** | No module has its own approval-queue page. Items that need approval appear in **Home › My Work › Needs your attention** (`useWorkflowTasks` with a `path`); the decision is made on the record through its approval banner. |
| **No helper text** | No help lines under inputs, panel descriptions or page-header subtitles anywhere. Keep only error messages, warning callouts, empty states and the required-fields footer. |
| **Minimal and literal** | Few borders, no icon tiles or avatars in plain lists, text-coloured statuses where a pill would crowd, text actions instead of buttons, full-width sections rather than side-by-side panels. Build exactly the control asked for: when a request names an existing control (e.g. "a count on the Activity icon"), change that control rather than adding a new one. |
| **Fine, with subtle colour** | Compact and refined, never plain: soft pastel tints (lavender, sky, mint, peach, rose, butter: `.pastel-0…5` and the `.hue-*` system in `DashboardCards.css`), mostly one violet family plus greys, other hues only in small touches (icon squares, chart fills); green/red only for change values. Builder pages use a slim toolbar of small buttons. |
| **One style per component** | §2.1 rule 1: one tab style, one toolbar, one filter, one pill; change the shared component instead of adding a variant. |
| **Both themes** | Every new colour goes through a token with the light hex as fallback (§3). |
| **Sidebar always starts expanded** | Collapse state and sidebar look are never remembered across reloads. |
| **Parked, not deleted** | Modules taken off the menu keep their pages, routes and data so they can come back exactly as they were: Accounting (feature flag), Limit Hierarchy (`hidden: true`), Processes, Book/Workflow Authority (§25.5). |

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

* **`html { zoom: 1.05 }`** — the whole UI renders 5% larger. Fixed-position pop-ups placed from a measured element, and `vh` heights, must divide by this zoom (§25.3).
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
* Sidebar: 204px expanded, 64px collapsed rail; sub-panel 184px (44px when folded); top bar 64px. (Made compact 26 Nov 2026.)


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

`AppLayout` holds all shell state and passes it down: `collapsed` (manual toggle, **session-only, always starts expanded**), `mobileOpen`, `panelId` (which sidebar group is open as a sub-panel), `panelMin` (sub-panel folded to a strip). Root class list: `app [app--collapsed] [app--mobile-open] [app--panel] [app--panel-min]`. CSS variables on `.app`: `--sidebar-w: 204px` (64px when collapsed), `--panel-w: 184px` (when `app--panel`) / `44px` (`app--panel-min`). `.app__main { margin-left: calc(var(--sidebar-w) + var(--panel-w, 0px)); transition: margin-left .22s ease }`.

Effective collapsed state passed to the Sidebar: `(collapsed || Boolean(panelId)) && !mobileOpen`. The brand-row toggle: on mobile toggles the drawer; if a panel is open it **closes the panel** (and un-collapses); otherwise toggles collapse. Route changes close the mobile drawer; navigating to a page outside the open group (Home, Dashboard…) closes the panel.

**Activity panel and the shell.** When the Activity side panel (§6.7A) opens, `AppLayout` remembers the sidebar state, then folds the open sub-panel to its slim strip — or, with no sub-panel open, collapses the main sidebar to the icon rail. Closing the panel restores exactly what was there before. The page is pushed, not covered: `body:has(.act-panel) .app__main { margin-right: 360px }` with `transition: margin-right .26s cubic-bezier(.32,.72,0,1)`, so nothing is hidden behind the panel and there's no empty strip on the right while it's closed. Navigating to a page with no activity (a list or a form) closes the panel.

### 5.1 Sidebar (`Sidebar.jsx` / `Sidebar.css`)

* `position: fixed; top/bottom/left: 0; z-index: 40`, white, 1px right border, `width: var(--sidebar-w)`, transition `width .22s, transform .22s`.
* **Brand row** (64px, the same as the top-bar height): the Egora logo (`Logo` width 116, links to `/home`) on the left (padding `0 10px 0 18px`), plus a collapse button (`PanelLeftClose`, `IconButton` "Collapse sidebar").
  * **Collapsed:** only the logomark (32px), centred in a 40px button (radius 10, purple-700) labelled "Expand sidebar".
  * On hover/focus the mark cross-fades (opacity + scale 0.8) to a `PanelLeftOpen` icon, with a purple-50 background. Clicking expands.
* **Nav list** (`.sidebar__nav`, padding `6px 10px`; compact since 26 Nov 2026): scrolls with a hidden scrollbar; overflow is visible when collapsed so tooltips can escape. `ul.nav__list` is a flex column with **gap 1px**. There is no heading above the list.
  * Item: height **32px**, padding `0 10px`, radius 8, `gap 9px`, 13px / 500, `--ink-2`. Icon from `ICON`, drawn at **17px** (`.nav__icon`). The label is ellipsised.
  * Hover: bg `--purple-50`, text `--ink`.
  * **Active route** (`.is-active`): bg `--purple-100`, text `--purple-700`, weight 600.
  * **Parent whose child route is active, panel closed** (`.is-active-parent`): text `--purple-700`, no bg.
  * **Parent with its panel open** (`.is-open-parent`): same as active (bg purple-100, 600), with a purple chevron. Parent buttons carry `aria-expanded` / `aria-haspopup`.
  * Parent items show a right-edge `ChevronRight` (`ICON_SM`, `--ink-3`).
  * Collapsed rail: label and chevron are hidden, and the link becomes a 42px-wide square with a centred icon. Hover/focus shows a dark tooltip to the right (`left: calc(100% + 12px)`): `--ink` bg, white 12.5px text, padding `6px 10px`, radius 6. A parent with its panel open shows no tooltip.
* **Footer** (padding `8px 10px 12px`, top border):
  * Row 1: the **Sign out** nav link (`LogOut`; red text/bg `#fdecec`/`#c62828` on hover; navigates to `/login`), plus the **sidebar look switch** (palette icon, 32px, radius 8, `--ink-3`; hidden when collapsed).
  * Row 2: the **tenant card**, a bordered box (1px, radius 10, padding `7px 8px`, `margin-top 8`). It holds a 28px green (`#1f5c3a`) mark with radius 7, showing the tenant's initial in Fraunces 14px/600 (or an uploaded logo `img`, `object-fit: contain` on white). Beside it: name (12px/600, uppercase, letter-spacing .06em, `#1f5c3a`) over type (11px muted). Its `title` is "<name> <type>".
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
| **Administration** | `UserCog` | group, in this order: **Authority** (`KeyRound`) → `/administration/authorities`; **Roles** (`ShieldCheck`) → `/administration/system-roles`; **Users** (`Users`) → `/administration/users`; **Desks** (`UsersRound`) → `/administration/desks`; **Security Policy** (`ScrollText`) → `/administration/policies`; **Audits** (`History`) → `/administration/manage-audit-trail`. Book Authority and Workflow Authority are still routed but off the menu (book access is set from Roles › Configure › Books); Applications is gone. |
| **Static Data** | `Database` | declared as a link `to: '/static-data'`, but `navigationFor()` turns it into a group whose children are the eight categories (below) |
| **Rates** | `Percent` | group (since 7 Dec 2026; was the Static Data › Rate Engine fold-out), after Static Data: **Fixings** (count waiting for review), **Rate Types**, **Board Rates**, **History & Lookup**, **Exceptions** (count open) → `/rates/<seg>` (§18V). Sources moved to **Configuration › Rate Sources** (`/configuration/rate-sources`, after Market Risks) on 8 Dec 2026. Plain sub-menu links carry the counts too (`useBadge` on a top-level group's child). |
| **Configuration** | `Settings` | group, in this order: **Business Rules** (`ListChecks`) — a fold-out: Rules catalog · Templates (the Use cases page) · Approvals (with a waiting-count badge) · Explain a result · Vocabulary · AI governance, under `/configuration/business-rules` (§18R); **Products** (`Package`) — a plain link (no fold-out, 3 Dec 2026) to `/configuration/products`, which opens All Products (§18T); **Collateral Mgt** (`ShieldCheck`; page and breadcrumbs "Collateral Management") → `/configuration/collateral-management` and **Debt Instruments** (`Landmark`) → `/configuration/debt-instruments`, their own entries under Configuration since 3 Dec 2026; **Charges** (`Receipt`) → `/configuration/charges` and **Cash Flow** (`Waves`, cash flow templates, §18U) → `/configuration/cash-flow`, both directly under Configuration since 2 Dec 2026; **Limits** (`Gauge`) — a fold-out: Limit Definitions · Limit Monitoring (Limit Hierarchy is `hidden: true`) (§18H); **Accounting** (`BookOpen`) — *hidden* while `ACCOUNTING_ENABLED` is `false` (`config/features.js`); when on, a fold-out with four pages (below); **Settlement** (`ArrowLeftRight`) — a fold-out: SSI · Transfer Workbench · Netting Rules · Settlement Controls (§18A2); **Processing Cycle Setup** (`CalendarClock`) → `/configuration/eod-setup`; **Calendars** (`CalendarRange`) — a fold-out: All Calendars · Holidays · Cut-offs · Places · Dates and Periods · Date Checker · Change History, under `/configuration/calendars` (§18P); **Dashboards** (`LayoutDashboard`) → `/configuration/dashboards`. Processes is off the menu since 18 Nov 2026 (its placeholder still opens at `/configuration/processes`). |
| **Business Process** | `Workflow` | group (`BP_SECTIONS`, `/business-process/<seg>`): Workflows (`Workflow`), Queues (`Inbox`), Transformation Rules (`Shuffle`), Integrations (`Plug`), Checklist Items (`ClipboardCheck`), AI Skills (`Sparkles`), Templates (`LayoutTemplate`), Workflow History (`History`) (§18G) |
| **Operation** | `Briefcase` | group: **Deals** (`Briefcase`) → `/operation/my-deals` (the page is titled All Deals; batch uploads start from it and are listed in Business Process › Workflow History); then **Dealing Tools** (`LayoutGrid`) — a fold-out of the front office tools (§18C.4), `DEALING_SECTIONS` in `config/dealingTools.js`: Dealer → `/operation/dealer`, Deal Blotter → `/operation/deal-blotter`, FX Position → `/operation/fx-position`, Securities Position → `/operation/securities-position`, Money Market Position → `/operation/money-market-position`, Dealer P&L → `/operation/dealer-pnl`, Rate Board → `/operation/rate-board` (breadcrumb `Home › Operation › Dealing Tools › <page>`); then **Processing Cycle** (`Activity`) → `/operation/eod-operations`; then **Accruals** (`Hourglass`, since 7 Dec 2026; was the top-level Accrual Engine group) — a fold-out of **Overview** (the daily run), **Accruing Components**, **Accrual Ledger**, **Rate Fixings**, **Period End**, **Exceptions** → `/operation/accruals/<seg>`; approvals via Home › My Work (§18N.1). Dealing Tools no longer claims every `/operation/` address (its `match` was dropped), so Processing Cycle and Accruals pages mark their own entry. There is no Deal Capture or Batch Deals entry. |
| **Messaging** | `MessagesSquare` | group (`config/messaging.js`, after Operation): **Incoming Messages** (`MailOpen`, `incoming`), **Outgoing Messages** (`Send`, `outgoing`), **Exception Workbench** (`AlertOctagon`, `exceptions`), **Message Set-up** (`Settings2`, `setup`), **Sender Set-up** (`SendToBack`, `senders`), **Template Library** (`FileStack`, `templates`), **Catalogue & Gateways** (`Library`, `catalogue`) → `/messaging/<seg>` (`MESSAGING_SHOWN`; `/messaging` opens Incoming). Overview (`MessagesSquare`), GPI Tracker (`Radar`) and Incoming Product Map (`Route`) are parked since 24 Nov 2026 (`hidden: true`, code kept, §18M.1) |
| **Notifications** | `BellRing` | group (`config/notifications.js`, after Messaging): **Overview** (`Gauge`), **Message Log** (`ScrollText`), **My Notifications** (`Inbox`), **Templates** (`LayoutTemplate`), **Types** (`Tags`), **Branding** (`Palette`), **Rules** (`Workflow`), **Milestone Schedules** (`CalendarClock`), **Campaigns** (`Megaphone`), **Audiences & Consent** (`Users`), **Channels & Controls** (`SlidersHorizontal`) → `/notifications/<seg>`; approvals via Home › My Work (§18O.1) |
| **Configuration › Market Risks** | `ShieldAlert` | fold-out before Products (`MARKET_RISK_SECTIONS` in `config/marketRisk.js`, `/configuration/market-risks/<seg>`): **Market Governance** (`ShieldCheck`, the page is titled Market Data Governance), Yield Curves and Pricing (`TrendingUp`, §18H.00), Revaluation (`RefreshCw`, the page is titled Revaluation Monitor, §18H.000). `/market-risk` opens Market Data Governance; old `/market-risk/limit…` addresses open Configuration › Limits. The `sidebar.marketrisk` authority points at `/configuration/market-risks`. |
| Insights | `ChartPie` | group: Reports (`FileText`), Analysis (`ChartLine`) → `/insights/reports\|analysis` (placeholders) |
| **Audit** | `ScanEye` | group (`config/audit.js`, after Insights): Overview (`Gauge`), Audit Explorer (`Compass`), Entity Trail (`ScanSearch`), Transaction Trace (`Route`), Actor Activity (`Activity`), Control Register (`KeyRound`), Integration Ledger (`Plug`), Batch Audit (`Layers`), Integrity (`Link2`), Coverage Register (`ListChecks`), Exports and Reports (`Archive`), Findings (`TriangleAlert`) → `/audit/<seg>` (§18S) |

`navigationFor()` replaces Static Data with a group of the eight categories, **alphabetically**: **Account, Country, Currency, Domain Data, Global Parameters, Holiday Calendar, Legal Entity, Trading Book**. Each child's `to` is the category's first table route, and its `match` prefix is `/static-data/<group-slug>/`, so the child stays highlighted anywhere inside that category.

**Where you are, and the menus opening (1 Dec 2026).** One rule decides whether a page belongs to a menu entry (`entryHolds` / `entryAt` / `groupHolds` in `config/navigation.js`): its own address, its fold-out's `sectionAt`, or any of its fold-out pages (so Market Risks › Yield Curves keeps the Configuration menu open). **Arriving in a module opens its menu** (`AppLayout`: the group holding the page opens its sub-panel on arrival and on the first load; moving around inside it keeps it open; leaving it for Home or another group closes or switches it; closing it yourself is respected until you leave the group). **With the full sidebar showing**, the group holding the page gets a faint purple fill (`purple-50` with a `purple-100` inner line), purple 600 text, and a second line naming the entry you are in, e.g. *Configuration* / *Market Risks* (`.nav__where`, 11px purple-500). **Fold-outs slide**: the list is always rendered in a grid row that animates from 0 to its height (`.subpanel__fold`, .24s ease-out, with the chevron turning in step); reduced motion turns it off. The panel eases in from −14px.

**Accounting fold-out** (`SubGroup` in `Sidebar.jsx`). In the Configuration sub-panel, **Accounting** is a button with a `ChevronDown` (14px) that folds out an indented sub-list (`.subpanel__sublist`, links `.subpanel__link--sub`): **Accounting Books**, **Accounting Events**, **Accounting Rules**, **Audit Trail** — each `/configuration/accounting?tab=books|events|rules|audit` (`ACCOUNTING_SECTIONS` in `config/navigation.js`). **Settlement** folds out the same way (`SETTLEMENT_SECTIONS`, `settlementSectionAt`): SSI, Transfer Workbench, Netting Rules, Settlement Controls → `/configuration/settlement?tab=ssi|transfers|netting|controls` (Agents, Settlement Methods and Message Config were taken off on 16 Nov 2026, see §18A2). Each fold-out names its own `sectionAt`. It starts open whenever an Accounting page is showing; the current section is highlighted, including on a record's page (`/configuration/accounting/<books|events|rules>/…`, matched by `accountingSectionAt`). Folded while an Accounting page is showing, the Accounting button itself reads as active. **Only one fold-out is open at a time** (17 Nov 2026): `SubPanel` keeps which one (`openTo`); opening another closes it, clicking the open one closes it, and moving to a page of another fold-out opens that one.

`NAV_ROUTES` is the flat list of routable links used by placeholders and breadcrumbs: every group child (tagged with its group label), "Static Data" → `/static-data`, and every Static Data table (tagged `Static Data · <category>`). The seven Products pages are added to `NAV_ROUTES` separately (group Configuration, parent Products) so they get breadcrumbs and placeholders. Any nav route without a real page renders `PlaceholderPage` (§20), not a 404. "Built" means `/home`, `/inbox`, `/static-data`, anything under `/administration/` or under the Static Data category prefixes (except Global Parameters), Configuration › Business Rules, Limits, Settlement, Processing Cycle Setup and Dashboards (and Accounting when its flag is on), all of Business Process, and Operation › Deals and Processing Cycle.

### 5.3 Group click → second sliding panel (not an accordion)

Clicking a parent item **never expands inline**. Instead:

1. The main sidebar folds to the 64px icon rail.
2. A **sub-panel** (`SubPanel`, `<aside class="subpanel">`, aria-label "<group> menu") slides in to its right: `left: var(--sidebar-w)`, 184px wide, `z-index 39`, bg `#f7f3fd`, right border `#e9e1f6`, animation `subpanel-in .22s` (fade + translateX(−10px)), width transition `.2s`. Header: 64px, padding `0 8px 0 16px`. It holds the group name (11.5px / 600 / uppercase / letter-spacing .09em / purple-700, ellipsised) and a collapse icon button (`PanelLeftClose`, "Collapse menu").
3. Links: padding `5px 10px`, radius 7, 12.5px/500, gap 1px, list padding `2px 8px 12px`. Hover bg `rgba(117,71,173,.08)`. **Active child:** white pill with `0 1px 3px rgba(80,40,130,.12)` shadow, text purple-700 / 600, plus a **3px purple-600 left tab** (`::before`, top/bottom 8px, radius `0 3px 3px 0`). Active links get `aria-current="page"`; focus-visible ring `0 0 0 3px --purple-100`. **Where you are** (17 Nov 2026): each entry (`li.subpanel__item`) has a faint 1px line under it (`rgba(117,71,173,.09)`; none under the last, nor right above the current one). The entry holding the page on screen (`.is-current`: a plain link, or a fold-out such as Limits with its pages) is tinted lilac as one block (`rgba(117,71,173,.09)`, radius 10, padding 4); a fold-out's name turns purple-700 / 600. The current page keeps its white pill inside the tint. Purple and gray looks have their own line and tint.
4. Collapsing the panel (its own button, or clicking the already-open group's rail icon again) **folds it to a 44px slim strip** that stays on screen. The header becomes a column (padding `18px 0`, gap 14) with a `PanelLeftOpen` icon button ("Open <group> menu") above a vertical (`writing-mode: vertical-rl`) uppercase 11.5px/600 label. Click either to unfold; the label underlines on hover.
5. Clicking a *different* group swaps the panel's contents.
6. The panel follows the chosen sidebar look (`subpanel--purple`: bg `#2f1a4a`, white-ish text, active `rgba(255,255,255,.14)` with purple-200 tab; `subpanel--gray`: bg `#f6f5f8`).

### 5.4 Mobile (≤ 900px)

The sidebar becomes an off-canvas drawer (`translateX(-100%)`; open state `none` with a soft shadow), always at the full 204px width, opened by the top-bar hamburger, with a dark scrim (`rgba(27,27,31,.35)`, z-index 35) that closes it. `.app__main` margin-left 0. The sub-panel is hidden unless the mobile drawer is open (then it gets the same shadow). Content padding becomes `20px 16px 40px` (`--content-pad: 16px`).

### 5.5 Top bar (`Topbar.jsx`)

64px, sticky `top: 0`, `z-index: 30`, white, 1px bottom border, padding `0 24px` (12px under 640px), gap 16px. Layout: `[hamburger (≤900px only)] [Breadcrumbs (flex 1)] [right cluster]`.

Right cluster (gap 6px, `margin-left: auto`), left → right:

1. **Business-date chip** — a pill (`--purple-50` bg, 32px high, padding `0 12px`, radius 999, 12.5px `--ink-2`, `margin-right: 8px`, `title="Business date"`). It holds a `CalendarDays` (`ICON_SM`) icon, the word "Business date" (hidden ≤1500px), and the **bold purple date** (600, purple-700) in `en-GB` `dd Mon yyyy` (e.g. "26 Oct 2026", today's date). The whole chip is hidden ≤1100px.

**Global search** (30 Nov 2026; `components/GlobalSearch.jsx` + `.css`, `data/globalSearch.js`): the `Search` icon before Markets & rates opens a centred pop-up (700px, 20px corners, blurred page behind). Before typing it shows *Recent* (the last five opened, this visit) and *Go to* tiles, one per module. Typing searches every menu page, the create pages and the records of every module (deals and batches, legal entities and contacts, accounts, limits, rules and decisions, workflows, library items and runs, messages and exceptions, SSIs and transfers, accruals, notification types, templates and campaigns, static data, calendars, users, roles, desks, audit records and findings, dashboards). Results are grouped with pastel icons and the typed words marked; chips narrow to one group; four per group, then *Show all n*. Capitals, accents and the slashes in a reference do not matter; every word typed must be found. Up, Down, Enter, Esc. Results are links, so a form with unsaved changes still asks. A new module adds its records to `buildIndex`.

2. **Markets & rates** icon button (`ChartCandlestick`) → opens `MarketsDrawer` (right slide-over). While open it has an active style (purple-100 bg, purple-700 icon).
3. **Inbox** icon button (`Mail`, an envelope) → navigates to `/inbox` (§10.3). It carries a small purple count of unread items (from `useInboxUnread()` in `state/inbox.js`; hidden at 0), its `aria-label` is "Inbox, N unread" (or "Inbox"), and it takes the active style while `/inbox` is showing.
4. **Notifications** icon button (`Bell`) with a small red dot — visual only, no panel.
5. 1px × 28px vertical divider (margin 0 8px).
6. **Account menu** trigger: 36px circular avatar (gradient `145deg #8a5cc4 → #643a93`, white initials "PO", 13px/600) + name (14px/600, ellipsised) over role (12px muted) + `ChevronDown`; hover bg `--purple-50`. Items, in order: **My profile** (`User`), **Settings** (`Settings`), the theme toggle — **Dark theme** (`Moon`) in the light theme or **Light theme** (`Sun`) in the dark theme; one click switches and closes the menu (§3) — **Roles** (`ShieldCheck`) — a sub-menu that opens **on click** (clicking Roles again, choosing a role, or closing the menu shuts it; hover only highlights) flying out to the left with every live role from Administration › Roles (Admin, Treasury Head, Trader, Treasury Dealer, …; the card scrolls past 420px); the active role is ticked, and picking one makes it active (`state/currentRole.js`, remembered in localStorage `egora.role`, starts on Admin) — and **Sign out** (`LogOut`, danger red → `/login`). The line under the user's name shows the **active role's name**. My profile/Settings have no action yet. There is no version item.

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

Also: `/inbox` → `Home › Inbox`; `/administration/desks` → `Home › Administration › Desks` (`› <desk name>` on a desk); Products pages → `Home › Configuration › Products › <page> › <record>` (`useProductCrumbs`); Business Process, Business Rules, Settlement and Limits pages build their crumbs as described in their own sections.

Styling (compact since 18 Nov 2026): **12.5px**, `--ink-3`, **3px** gaps; links turn purple on hover. Separators are `ChevronRight` **12px** `#c4c3cc`. The current crumb is `--ink`/500. Earlier crumbs never shrink (max-width 150px, ellipsis); only the current page truncates (max-width 220px), and each crumb has its full text as `title`. ≤640px only the last two crumbs show.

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

**`SegmentedControl`** (`options:[{value,label}]`, `value`, `onChange`, `label`, `size="sm"`, `disabled`) — a compact two-or-more-option pill switch; used for the sign-in **OTP | Authenticator** switch (§9). Inside a form field (`fill`) the choices share the field's width by their own words (a long one takes more) and, when the field is narrow, a long choice wraps onto two lines inside its own highlight; text never spills past or is cut off.

**`FactCards`** (1 Dec 2026) — every fact card has the small tinted icon tile (32px, 10px radius) beside a 10.5px uppercase label and a 13.5px value on one line (… with the full value on hover). Pages that pass no icon get one picked from the label (dates → calendar, times → clock, amounts → coins, rates → percent, curves → trend line, channel → radio, counts → hash, sources / items → database, people → user, entities → building, status → dot…, else a tag) and tones stepping purple · blue · green · amber across the row.

**`StatusPill`** (pill with a 6px `currentColor` dot, 12.5px/500, padding `3px 10px`). **Chip text is always sentence case, never capitals (14 Dec 2026, app-wide):** `utils/chipCase.js` turns a label written all in capitals (PENDING, PENDING APPROVAL, RATE_SOURCE_DOWN) into "Pending", "Pending approval", "Rate source down"; acronyms (GL, FX, EOD, SWIFT, ACK, NAK, currency codes…) and words with digits keep their capitals. StatusPill, the EOD `Tone`, the Business Rules `StatusChip`, `Badge`, `KvTag` and the calendar class tag all pass their text through it, and no chip style uses `text-transform: uppercase`. Tone map:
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

**`Panel`** (`title`, `count`, `description`, `help`, `actions`, `id`): white, radius 14, `overflow: hidden`, no border/shadow. Header (padding `20px 24px`): title 16px/700 + purple count chip; description 13px/500 muted; actions on the right. **`help`** (14 Dec 2026): a 15px `HelpCircle` ? beside the title (`.panel__help`, muted, purple on hover/focus) that opens the designed `InfoTip` tooltip (title = panel title, text = the help) — used instead of a description line and a count chip on the Posting list pages (**All events**, **All posting rules**, **All journals**, **All exceptions**). `InfoTip` takes `icon` and `size` for this.

**`KvTable`** (`components/KvTable.jsx`, 9 Dec 2026; `groups` [{ title?, rows: [[label, value]] }] or `rows`, `wide`): a record's facts as a **two-column label / value table** — the one style for a fact table in a drawer or a view tab. 1px line-2 border, radius 12, white; rows 9px 14px, 13px, hairlines between them, purple-50 on hover; the **label column** (40%, or a fixed 240px with `wide` on a full-width panel) sits on the soft grey surface with a hairline right edge, 500 grey; **values** 600, tabular. A group's title is a full-width header row: 11px/700 uppercase purple-700 on a faint purple tint. Value helpers: **`KvCode`** (a code in a small grey 6px-radius chip, app font, 600), **`KvTag`** (a pill, amber; `tone="hard"` red), **`KvChips`** (a list as small grey chips; `code` makes them bold; empty → —). Used by the Limit Type slide-out, the calendar's Calendar Details tab and every Calendars slide-out (`ViewPanel`).

**`EmptyState`** (`icon`, `title`, `description`, `action`): centred, padding `32px 24px 36px`; **48×48 purple-50 rounded-12 tile** with a 22px purple-600 icon; title 16px/600; description 13.5px muted max 340px; optional action button. No dashed rings/dots/illustrations.

**`Callout`** (`tone`: info | warning | success | danger, `icon`, `title`, `actions`): 1px border, radius 12, padding `14px 16px`, 13.5px; tones — info: border `#e4dcf3` bg purple-50; warning: `#f6dfb4` / `#fffaf0`; success: `#c8ebd6` / `#f3fbf6`; danger: `#f5c9c9` / `#fef6f6`. 18px tone-coloured leading icon; bold ink title; body `--ink-2`; actions on the right (wrap below under 760px).

### 6.4 Data table system

**`DataTable`** — `columns:[{key,header,align?,width?,sortable?,sortValue?(row),render?(row,index),wrap?,headerWrap?,sticky?,total?}]`, `rows`, `rowKey='id'`, `pageSize` (default 8), `initialSort`, `empty`, `onRowClick`, `totals`, `compact`, `rowClass(row)`, `serial=true`.

* Wrapper `.table-wrap` scrolls horizontally (thin scrollbar) when columns exceed the width; the table is `width:auto; min-width:100%`, `border-collapse: separate`. **Columns size to their content** (nowrap).
* **S/N first on every table** (8 Dec 2026): DataTable adds an **S/N** column (56px, muted number, counting across pages in the current sort) in front of the others unless the table already has one (key `sn` / `serial`, or a header S/N, SN, #, No.); `serial={false}` leaves it off.
* **Pinned columns:** the first column (the S/N) is sticky-left and a column with key `actions` is sticky-right (white bg) unless a column sets `sticky` itself. **The 1px divider beside a pinned column shows only when the table is wider than its box and scrolls sideways** (`.table-wrap.is-scrolling`, set by a ResizeObserver, 8 Dec 2026); tables that fit have no divider.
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

**`TableToolbar`** (`search`, `onSearch`, `searchPlaceholder`, `filters:[{key,label,value,options,allLabel,onChange}]`, `extra`, `extraActive`, `onClearExtra`, `aside`, `onExport`, `exportAsIcon=true`, `actions`) — the standard bar above every table: flex wrap, gap 10, padding `16px 20px`. **Since 8 Dec 2026 the filters never line up in the bar**: they sit behind one **Filter** button (below). Order, left to right:
1. **SearchField** (flex `1 1 260px`, max 420px);
2. the **Filter** button (`FilterPanel`, shown when the table has `filters` or `extra`): `ListFilter` 15 + "Filter", 34px high, radius 8, 12.5px 500; a purple count badge (18px round, purple-600) and a purple-50 / purple-200 tint while any filter or `extraActive` is on;
3. **active filters** (`ActiveFilters`): one really minimal tag per filter that is narrowing the table — 22px high, radius 6, purple-50 fill, no border, 11.5px: grey "Label:" then the value 500 purple-700 (ellipsis, tag max 220px), a tiny grey × (16px, 11px icon; purple-100 on hover) that resets that filter;
4. `aside`: controls that stay in the bar (a Sort menu, an "Advanced Filters" button, a channel chip);
5. **"× Clear"** text button (`X` 14, 38px high, padding `0 8px`, 13px muted; hover slate-bg/ink). It appears only when search, any filter or `extraActive` is set, and resets everything (calling `onClearExtra`);
6. right-aligned group (`margin-left:auto`, gap 10): **Export** (a 38px outline `IconButton` "Export" with `Download` 17px; `exportAsIcon={false}` gives a labelled neutral button with `Download` 15) then any `actions` (e.g. "New import").

**`FilterPanel`** (`filters`, `more`, `count`, `onClearAll`; 8 Dec 2026, after the user's reference, made finer) — the panel the Filter button opens: portalled, fixed under the button (left-aligned, clamped to the screen), **360px**, radius 14, 1px line-2, soft double shadow, a 0.14s drop-in. **Head**: "Filter" 14/700, a "n on" purple-50 pill when filters are on, a 28px round × close. **Body**: one soft box (1px line-2, radius 12, scrolls past ~600px) with a group per filter, hairlines between: an 11.5px 600 grey title, then **chips** — 28px pills, 12.5px, the picked one purple-50 / purple-200 / purple-700 600 with a ✓ — when the list has eight choices or fewer (plus All), otherwise a full-width compact `FilterSelect`. **`extra` controls** go in the same box under the groups, restyled to match: a `DateRangeFilter` becomes its label on top and two date boxes side by side; page `SelectField`s / text filters get the 11.5px grey label and 34px / 12.5px boxes, hairlines between. **Foot**: "Clear all" purple link (greyed when nothing is on; resets filters and `extra`, not the search) and a small purple **Done**. Filters apply as they are picked. Closes on Done, ×, Escape (unless a date or dropdown pop-up is open), a click elsewhere on the page or page scroll — never on a click inside its own date picker or dropdown lists. Front Office's and Message Set-up's own "Filters ▾" pop-ups were folded into it.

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

**`FormLayout`** (`onSubmit`, `note`, `actions`, `wide`, `head`, `children`) — the create/edit shell. `head` = `{ title }`: a heading at the top of the card in the stacked layout (a stepper form's step name; not drawn in the two-column layout).
* Structure: `<div.form-layout>` (max-width **920px** in the two-column layout's base, **1040px** stacked, centred) → `<form.form-layout__card>` (1px line border, radius 14 — 16 stacked —, white, `noValidate`) → sections → **pinned footer**.
* Footer (the action bar): **pinned to the bottom of the window at all times** (15 Dec 2026), on short and long forms alike, and **edge to edge across the page's content area** beside the sidebar (from the Import Letter of Credit reference): `position: fixed; bottom: 0; z-index 30`, `box-sizing: border-box`, a flat white bar with a 1px top line only (no radius), padding `14px calc(var(--content-pad) + 8px)` so the buttons line up with the page content, soft upward shadow `0 -6px 18px rgba(60,36,100,.05)`. `usePinnedFoot` sets its `left` and `width` to `.app__content`'s box (divided by the shell's CSS zoom, 1.05), re-measured on any resize, scroll, transition or animation end (ResizeObserver + listeners). The page wrapper gets `.form-layout--pinned` (padding-bottom = the bar's height + 12px, via `--fl-foot-h`) so the last fields scroll clear of it. A form with neither actions nor a note draws no bar. Left: `note` (12.5px muted, e.g. "Fields marked **\*** are required" with the `*` in red). Right: the action buttons (gap 10).
* **Quick-fill** (§7.7) is attached on every route ending in `/new` (and `/new-import`, `/new-export`).
* **`wide`** (from the layout toggle, §7.8) adds `.form-layout--wide` and arranges children by their `row`/`col` props into balanced two-column rows; a section with a `row` but no `col` spans the full width below that row's columns (this is how the Batch Deals "Deals in the File" table sits under Deal Details and Upload, §18D). Exports `WideSlot` (context) and `WideColumns({left, right})` for forms whose sections sit inside a shared fields component.

**Stacked-layout look (15 Dec 2026, from the Import Letter of Credit reference; the two-column layout is unchanged).** The wrapper is `width: 100%` up to max-width **1040px**, centred — the same on every page, including pages whose wrapper is a flex column, where auto margins alone would shrink the card to its content (fixed 15 Dec 2026 after Country came out narrow) — and none inside a stepper, where the card fills beside the Form sections panel. Pages that lay out their own two columns (Country, Currency, Account, Calendar) pass `wide` and `laidOut` to FormLayout, so the two-column layout keeps its full-width card and spacing (Additional information below a divider, 28px clear) and the stacked styles never leak into it. The card: 1px `--line-2` stroke, radius 16, padding `30px 34px 34px`, a faint shadow. A stepper form opens it with the step's name (17px bold) over a hairline, 26px above the first group — no "Section 01 of 02" line (removed at the user's request). Sections are **groups inside the one card**: no title rail and no divider lines; the title sits above the fields as a small **uppercase** heading (12px bold, letter-spacing .07em, the *Optional* pill stays sentence case), 18px above the fields, 36px between groups. Fields: labels 12.5px, label gap 7, **every input, select, date trigger, lookup and side-by-side choice (`.segmented--fill`) is one height, 36px** (13.5px text, padding-left 12; the user chose the smaller height for all, 15 Dec 2026), grid gap `20px 32px`.

**Stacked-layout rules (15 Dec 2026, `useStackedRules` in `FormLayout.jsx`).** When `wide` is off:
* **Two fields a row at most.** Any grid inside the form that holds `.field`s and draws more than two columns (product `.prd-whole` rows, the posting event's four-up rows, …) gets `.fl-two` → `repeat(2, minmax(0, 1fr))`; a cell that spanned several of the old columns gets `.fl-full` (the whole row). **Exception (15 Dec 2026):** a field grid holding exactly **three** fields (not counting full-row cells such as the Description text area) gets `.fl-three` and puts all three on one row, instead of two on top and one alone below (e.g. Product Code · Product Name · Product Type; Counterparty Types · Currency Pairs · Directions). Re-checked on every change to the form (MutationObserver) and on resize.
* **Description = text area, own row.** `TextField` renders a 3-row `textarea.field__textarea` when its label ends in "Description" or "Comment(s)" (comments added 15 Dec 2026); any field holding a text area spans the full row.
* **Long forms are compact.** When the form is taller than the window (− 140px) it gets `.form-layout--dense`: the same 36px fields, only tighter gaps (field gap 5, grid gap `14px 28px`, 30px between groups). It drops back to normal only below 80% of that height, so it never flickers.

**Additional information, one look everywhere (15 Dec 2026).** On the stacked layout it is a normal `FormSection` titled *Additional information* with the **Optional** pill under the title on the left rail; inside, a `.form-section__full` `KeyValueEditor`: **+ Add attribute** top right, then *Attribute name* | *Attribute value* rows with a × at the end. Products render their `kv` section this way too (no longer a stacked half-width block), and Settlement's editor uses the same labels.

**`FormSection`** (`title`, `optional`, `fold` (ignored since 15 Dec 2026), `stacked`, `header=true`, `id`, `row`, `col`; `description` is accepted but never shown):
* A grid with a `180px` title rail + fields.
  * Padding `14px 18px`, gap 18, `border-top` between consecutive sections.
  * Title 14px/600, with an optional grey **"Optional"** pill (slate-bg, ink-3, 11px/500, padding `1px 8px`).
  * Fields grid: 2 columns, gap `10px 12px`. A child with class `form-section__full` spans both.
  * **No fold (since 15 Dec 2026):** sections are never an accordion; there is no `+` / `−` button and `fold` is ignored. `header={false}` / `stacked` put the fields full-width, with the title absent / above.
  * Under 760px: single column, padding 20.
  * Inside `<FormLayout wide>`: a section placed in a column renders with **no title row and no fold**; a full-width section keeps its title but has no fold.
* `useCollapse()` + `<CollapseButton>` remain exported for the calendar's date panes, but `CollapseButton` draws nothing since 15 Dec 2026, so the panes stay open.

**`TextField`** (`label`, `type`, `required`, `error`, `inputRef`, …input props) → `.field` (flex column, gap 4).
* Label 13.5px/500 `--ink-2`, with a red `*` when required (`.field__req`, margin-left 3).
* Input 36px, padding `0 12px`, radius 8, 14.5px, placeholder `#7b7b87`; focus purple-500 border + `0 0 0 3px --purple-100`. Error text 12px red below.
* `type="password"` adds an eye toggle (30px button, "Show password"/"Hide password").
* **No `hint`/helper text is rendered by the component.** Pages still pass `hint` props, but they are ignored. (Administration pages render their own `<p class="field__hint">` lines — §19.)
* Disabled: bg `#f8f8fa`, `--ink-3`, not-allowed. Read-only: bg `#f8f8fa`, `--ink-2`.
* Error state: border `#f0b4b4`; on focus, red-ink border + red-bg ring.

**Dropdowns and date pickers (1 Dec 2026) — never the browser's own.** `components/Dropdown.jsx` and `components/DatePicker.jsx` (one stylesheet, `Dropdown.css`) replace every native list and date box:
* **Dropdown**: the field is a button with the field's look (text left, `ChevronDown` right that turns while open, a purple ring while open, placeholder in grey); the list opens under it in a 12px-radius card with a soft shadow (above it near the bottom of the screen), options 34px with a faint purple hover, the picked one purple with a tick, a **Search** box when there are more than 8, "Nothing to choose yet" when empty; keys ↑ ↓ Home End Enter Esc and type-to-jump. `SelectField` uses it; every raw `<select>` was swapped for its drop-in `Select` (same props and `<option>` children). Wrappers that draw their own box (the rule builder's inline fields, the AND / OR pill) keep their look.
* **DatePicker**: the field is a button showing **dd/mm/yyyy** with a calendar icon; the calendar card has ‹ month year ›, a click on the title steps to months, then years; Monday-first weeks, today ringed, the picked day filled purple, days outside min / max greyed; **Today** and **Clear** (when optional) at the bottom; keys: arrows a day or week, Page Up / Down a month, Enter, Esc. `TextField type="date"` uses it; raw `<input type="date">` became `DateInput`, and inputs whose type may be date became `Input`.
* Both keep a **hidden native control** underneath with the same id, value and options, so `<label for>`, forms and the create pages' quick fill keep working. `onChange` still receives an event-like `{ target: { value } }`.

**`SelectField`** — a Dropdown styled like TextField: `options` as strings or `{value,label,disabled}`, placeholder (default "Select…"), `clearable` lets the empty choice be picked again.

**`TextAreaField`** — min-height 72px, padding `8px 12px`, vertical resize, `rows` default 4, optional label; forwards its ref.

Errors show only after the field is touched/blurred or the form was submitted.

**Lookup pop-up (15 Dec 2026, from the Customer Lookup reference; replaces the sheet that dropped from the top and its table).** A **centred** card (640px wide, max 86vh, radius 18, deep shadow, fades/scales in over a 40% scrim). Head: a 38px purple-50 icon tile (chosen from the title: Globe countries, Coins currencies/pairs, CalendarDays calendars, BookOpen books, Users users/roles/dealers, Wallet accounts, Package products, else Building2), the title (16px semibold) over one muted line (the definition's `note`, else *Click a record to select it* / *Tick one or more records*), × on the right; hairline under. A grey band with the full-width search (40px, radius 10) and any filter chips. Body: **one record per card line** (1px `--line-2`, radius 10, padding 12/14, gap 8): the name (`label`, 14px semibold) with its code in a small grey chip (the first column's value, or the id, when it differs from the name), then the other columns as a muted *a · b · c* line (12px). Hover tints purple-50; the current pick is tinted with a purple-500 stroke, purple name and a ✓ circle on the right. **A single pick is made by clicking the card** (no Select button); multi-pick cards carry a checkbox. Footer (grey band): *N records* (or *Selected (n)*) on the left; **Close** on the right (multi: Cancel + the add button). Quick-fill picks by clicking the first card.

**`LookupField`** — the **one pattern for a reference field**: a read-only input (cursor pointer) + `+` button (purple, opens a pick-list pop-up) and, when filled (single mode), a `×` clear button. Props: `lookup` (key into `data/lookups.jsx`), `multiple`, `filter(record)`, `canRemove(id)` (returns a reason string to block removal), `editable` (also allow typing; value is text), `info` (a small ⓘ with tooltip beside the label), `tag` (small amber "Advised" pill), `addLabel`, `disabled`, `placeholder`. **Multi-pick pop-up:** the same card lines as a single pick, each with a checkbox first (see *Lookup pop-up* above). A lookup definition may give `flags(record)` → currency codes: currencies show their flag, currency pairs both flags overlapped (`.lookup__flags`, 20px, a thin white edge); the flags lead the card line. Product lookups `LK_CCY` and `LK_PAIRS` use it; pairs read e.g. *US Dollar / Euro · Spot T+2*.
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

**`DetailSection`** (`title`, `description`, `fields:[[label,value,{wide|span}]]`, `actions`, `children`, `columns=4`) — **the one way every view page shows facts (24 Nov 2026).** A `Panel` (padding `20px 24px 24px`, `container-type: inline-size`) with a plain header — 15px/700 title, **nothing drawn before it** (no tick or edge line — the user dislikes lines in front of text), optional 13px muted description under it, no hairline, 16px below — then a `<dl>` grid **four fields per row** (`columns={3}` for long values), gap `14px 12px`. **Each field is its own box**: a very faint grey fill `color-mix(in srgb, var(--slate-bg) 45%, var(--surface))` (≈ #f8f8fa) and a faint stroke `1px color-mix(in srgb, var(--line) 45%, var(--surface))` (≈ #ece9f0), radius 10, padding `10px 14px 11px`; boxes in a row share the row's height. `dt` 11px/600 uppercase (letter-spacing .05em, `--ink-3`, wraps anywhere so one-word labels like CORRESPONDENCE_LANGUAGE stay inside), 4px gap, `dd` 13.5px/600 ink, wraps between words. **Spans:** `{span: 2|3}` takes that many columns (two `span: 2` fields sit side by side — Trading Book "Who books here" Products | Traders, Legal Entity Role(s) beside Entered Date/Time); **`{wide: true}` takes the rest of the row when two or more columns are still free there** (so a long value never leaves a half-empty row above it — e.g. Trading Book Description, Currency Comment, Contact Comment, User Address / System Roles), otherwise a whole row. Spans are worked out against four columns; container queries drop to 3 columns ≤580px of card width (span fields then take a whole row), 2 ≤430px, 1 ≤260px. `children` render under the fields with the same 14px gap (the deal's notes). **No page overrides the field grid** — the Account, Account-columns and Legal Entity overrides were removed; all view pages were crawled (every menu route → first record) and checked for four columns, row gaps and half-empty rows.

**`AttributeGrid`** (`items:[{label, value}]`, `empty='No attributes recorded.'`) — **how additional information shows on every view page** (Account, Country "Attributes", Currency, Currency Pair, Trading Book, Legal Entity): the **same faint boxes as `DetailSection`** (four per row, name on top with its full text as a tooltip, value underneath; "—" when blank). No pairs → the muted `empty` line. Pairs are added and changed only through **Edit** (`KeyValueEditor`).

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

### 6.7C Person profile panel (`PersonLink`, `PersonPanel`, `data/people.js`)

**What it is.** Any person's name in the app can be clicked to see who they are and what they're doing, without leaving the page.

* **`PersonLink name=…`** renders the name as a `span` with `role="button"` (so it can sit inside table rows and buttons without nesting buttons); purple on hover, Enter/Space opens it. Names are links in: the Users list *Full Name*, the user view hero, team member names and *Created By* on a team, Activity panel authors, Inbox senders.
* **`PersonPanel`** is mounted **once** in `AppLayout`; which person is open lives in `data/people.js`. It is a **400px panel from the right that pushes `.app__main`** exactly like the Activity panel (§6.7A). Opening one closes the other; **Esc** closes it.
* **Head:** a 52px picture (the user's uploaded `photo`) or initials circle in the person's tone, the name, their roles, email, and the **team alias chips** (`@treasury-desk`, mono purple; each opens the team), plus *Open user record*.
* **Tabs** (the standard underline `Tabs`):
  * **Activity** — everything the person did across the system (180 sample actions per person), newest first, 50 at a time with **Load 50 more**; each row opens its record.
  * **Tasks** — the count of open ones; a **Next up** card, then rows tagged **Overdue** (red), **Due today** (amber), **Due in N days**, and **Done** (struck through).
  * **Comments** — speech bubbles, each with the record it is on.
  * **Calendar** — two buttons, **Connect Google Calendar** and **Connect Microsoft Outlook**; once "connected" (simulated), the next working days' meetings with time, title and place, and **Disconnect**.
* **User pictures.** New / Edit user has a **Picture** field (`PhotoField`, top of Personal Info): upload PNG, JPG or WebP up to **2 MB** (kept as a data URL), Change, Remove; it is staged with the other admin changes (field `photo`, shown as "New picture" in change lists) and shown on the user view and in the profile.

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

**Add-row tables everywhere (1 Dec 2026).** Every table or list where rows are added in a form (Products `RowsEditor`, Business Process `RowsEditor` and rule rows, `KeyValueEditor` attributes, Limits *Group Members*, deal collateral *Add Security / Add Row*) has its **+ Add** as the small `.rows-add` text button at the top right, above the rows, never a dashed button below. Each opens with one blank row already showing (stored only once something is typed or picked).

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

Create/edit forms show a small `Columns2` (16px) `IconButton` in the page-header actions. By default it is ghost, with tooltip/aria "Try the balanced two-column layout". When on, it is outline with `.layout-toggle.is-active` (purple-50 bg, purple-200 border, purple-700) and tooltip "Back to the original layout". It defaults to the stacked layout (again the default for every create page since 15 Dec 2026, including the page-local toggles below) and is never persisted. (This is a per-form layout toggle, not an app version.) The deal form and the Batch Deals upload page have it too.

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
| `/home` (`?tab=dashboard`) | Home › My Work (or Dashboard) |
| `/inbox` | Inbox (§10.3) |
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
| `/static-data/global-parameters/global-parameters` | `PlaceholderPage` ("Global Parameters is on the way") |
| `/configuration/products` · `/configuration/products/<fx\|repo\|cashflow-engine\|charges\|collateral-management\|debt-instruments\|money-market-placement>` | → the first product page · `PlaceholderPage` per product |
| `/configuration/limits` (`?view=summary`) · `/new` · `/:id` (`?edit=1`) · `/hierarchy` · `/monitoring` (`?limit=`) · `/alerts` (`?alert=`) | Limits (§18H.2); `/market-risk/limit…` → here |
| `/configuration/accounting…` | **Only mounted while `ACCOUNTING_ENABLED` is true** (it is `false`), then the rows below |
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
| `/operation/batch-deals` | → `/business-process/workflow-history?mode=batch` |
| `/operation/batch-deals/new` | Batch upload page |
| `/operation/batch-deals/:ref` | → `/business-process/workflow-history/batched/:ref` (old address) |
| `/business-process/workflow-history/batched/:ref` | Batch view page |
| `/workflow/batch-deals/:ref` | The approver's batch review |
| `/operation/deal-capture` | → `/operation/my-deals` |
| `/business-process/*` | Business Process (every library, the designer, runs; §18G.2) |
| `/messaging` → `/messaging/incoming` | Messaging opens Incoming Messages (Overview, GPI Tracker and Product Map parked 24 Nov 2026; their addresses redirect there) |
| `/messaging/exceptions`, `/messaging/exceptions/:id` | Exception Workbench and one exception (§18M.7) |
| `/messaging/setup`, `/setup/new`, `/setup/:id` | Message Set-up list, new definition, definition (§18M.8) |
| `/messaging/approvals/:id` | A set-up change request for the Checker, opened from Home › My Work (§18M.9) |
| `/messaging/senders`, `/senders/new`, `/senders/:id` | Sender Set-up (§18M.10) |
| `/messaging/templates`, `/templates/:id` | Template Library (§18M.11) |
| `/messaging/catalogue` (`?tab=`) | Catalogue & Gateways (§18M.12) |
| `/operation/accruals` → `/run` (old `/accruals/*` forwards here; paths below relative to it) · `/accruals` → `/accruals/run`; `/accruals/components`, `/components/new`, `/components/:id`, `/ledger`, `/fixings`, `/period-end`, `/exceptions`, `/approvals/:id` | Accrual Engine (§18N) |
| `/notifications` → `/notifications/overview`; `/log`, `/centre`, `/templates`, `/templates/new`, `/templates/:key`, `/brand-kit`, `/rules`, `/rules/new`, `/rules/:id`, `/schedules`, `/schedules/:id`, `/campaigns`, `/campaigns/new`, `/campaigns/:id`, `/audiences`, `/settings`, `/approvals/:id` | Notifications (§18O) |
| `/messaging/gpi-tracker` (`?tab=overview|outgoing|incoming|recalls`) · `/messaging/gpi-tracker/:uetr` | GPI Tracker (`GpiTrackerPage`) · a payment (`GpiPaymentPage`) |
| `/messaging/product-map` (`?review=<changeId>`) · `/new` · `/:id/edit` | Incoming Messages – Product Map list (with the approval review drawer) · New / Edit Product Map |
| `/messaging/incoming` · `/messaging/incoming/:id` | Incoming Messages list · a message |
| `/messaging/outgoing` (`?tab=all|drafts|waiting|released|sent|failed`) · `/new` · `/:id` · `/:id/edit` | Outgoing Messages list · builder · a message · builder for a draft or resend |
| `/market-risk` · `/market-risk/<seg>` | → Valuation · `PlaceholderPage` per section |
| `/operation/dealer` | Dealer (front office start page) |
| `/operation/deal-blotter` (`?book=&type=`) | Deal Blotter |
| `/operation/fx-position` | FX Position |
| `/operation/securities-position` | Securities Position |
| `/operation/money-market-position` | Money Market Position |
| `/operation/dealer-pnl` | Dealer P&L |
| `/operation/rate-board` (`?tab=sheet&sheet=CRS-…`) | Rate Board and Customer Rate Sheet |
| `/configuration/front-office-tools/*` | Taken off 30 Nov 2026: opens Calendars |
| `/configuration/calendars/*` | Calendars (§18P) |
| `/operation/eod-operations` | Processing Cycle |
| `/administration` | → `/administration/system-roles` |
| `/administration/system-roles` · `/new` · `/:id` · `/:id/edit` · `/:id/configure` | Roles list / create / view / in-place edit / configure authorities |
| `/administration/system-role-authorities` · `/:id/*` | → `/administration/system-roles` · → `/administration/system-roles/:id` (old addresses) |
| `/administration/users` · `/new` · `/:id` · `/:id/edit` | Users list / New User / view / in-place edit |
| `/administration/desks` (`?new=1`) · `/:id` (`?edit=1`) | Desks list (New Desk pop-up) / desk view (edit in place) (§19.4A) |
| `/administration/authorities` · `/:code` | Authorities list / details |
| `/administration/book-authority` · `/:id` · `/:id/configure` | Book Authority list / role view / Configure Books |
| `/administration/workflow-authority` · `/:id` · `/:id/configure` | Workflow Authority list / role view / Configure Workflows |
| `/administration/policies` | Policies |
| `/administration/manage-audit-trail` · `/:id` | Audits list / details |
| `/administration/*` (anything else) | `NotFoundPage` inside `AdminLayout` |
| every other nav route (`/configuration/processes`, `/insights/*`) | `PlaceholderPage` |
| anything else inside the shell | `NotFoundPage` |

Static Data categories (`config/staticData.js`, sorted alphabetically by label; each table gets an icon from `TABLE_ICONS`):

| Category (slug · label · icon) | Tables (slug · label · icon) |
|---|---|
| `account` · **Account** · `Users` | `accounts` · **Account Definition** · `Wallet` (the page title reads "Account", §12A) |
| `countries` · **Country** · `Globe` | `country-configuration` · **Country Configuration** · `Globe` |
| `currency` · **Currency** · `CircleDollarSign` | `currency-definition` · **Currency Definition** · `Coins`; `pairs` · **Currency Pairs** · `ArrowRightLeft` |
| `domain-manager` · **Domain Data** · `Boxes` | `domains-values` · **Domains** · `ListTree`; `change-history` · **Audit** · `History`, `hidden: true` (no tab; its page stays for the item panel's *Open in Audit* link). Domain Registry, Constraints and Import / Export were folded into Domains on 3 Dec 2026; their addresses forward to Domains. A table with `hidden: true` keeps its page and crumbs but gets no tab (`GroupSection`, `CategoryTabs`) and no landing entry. |
| `global-parameters` · **Global Parameters** · `SlidersHorizontal` | `global-parameters` · **Global Parameters** (placeholder) |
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

### 10.3 Inbox (`/inbox`, `InboxPage`, `state/inbox.js`)

**Purpose.** One place for everything addressed to the signed-in user: mentions, tasks assigned, approvals, send-backs, comments and messages. It is opened from the top-bar envelope (§5.5), whose purple count is the number of unread items.

**Item shape** (`state/inbox.js`): `{ id, kind, by, at, what (the record), where (module), text?, to (address to open), path? (the record page whose Activity holds the comment), read?, cleared? }`. Kinds and their sentence (`INBOX_KINDS`): **mention** "mentioned you in", **assigned** "assigned you", **approved** "approved your change to", **rejected** "sent back your change to", **message** "sent you a message on", **comment** "commented on". Seed: 11 hand-written items (limits, breaches, Business Rules, settlement transfers, Domain Data) plus generated ones to **100**. A comment posted in any Activity panel that @mentions the signed-in user adds a new **mention** item.

**Page layout** (compact):
* `PageHeader` **Inbox**; actions (small neutral buttons, not on Cleared, only when the list has items): **Mark all read** (only while something is unread) · **Clear page** (clears the items on the current page).
* Underline `Tabs` with counts: **Primary** (everything not cleared) · **Unread** · **Cleared**.
* The list, newest first, grouped under plain day labels without a band: **Today**, **Yesterday**, then the weekday and date. Each row is **32px at 12px text**: an unread dot, a **20px avatar** (initials in the person's tone), "**Who** mentioned you in **Record**" and then the message in grey on the same line (ellipsised), the module as plain grey text, the time ("3:37 pm" today, "17 Nov, 3:37 pm" earlier). The sender's name is a `PersonLink` (§6.7C).
* **Row tools appear on hover** over the time: **Mark read / Mark unread** and **Clear**; on Cleared, **Move back**.
* The standard pager: **25 a page**, rows-per-page 25 / 50 / 100.
* **Empty states** (`Inbox` icon): Primary "Your inbox is empty" / Unread "You’re all caught up" — both "Mentions, tasks, approvals and messages for you show here."; Cleared "Nothing cleared yet" / "Items you clear move here."

**Flow.** Clicking an item marks it read and opens `to`. A mention opens the record **with the Activity panel open on that comment**. Items are kept for the page load only.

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
  4. the module's `DetailSection` cards — **Additional information always as an `AttributeGrid`** (four per row, like the other cards);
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
  4. `DetailSection` **"Basic Info"** — description "How the account is classified, who owns it and where it sits." — fields **four per row** (the standard `DetailSection` grid): **Number, Name, Type, Core Banking Acct. No., Multicurrency Account** (Yes/No), **Legal Entity, Currency, Branch, Created Date** (date · time), **Effective Date** (dd/mm/yyyy), **Default Charge Account, Portfolio Managed Account** (Yes/No), **External Reference, Status**. (Created By is not shown.)
  5. `DetailSection` **"Additional information"** — "Extra facts kept against the account." — an `AttributeGrid` (four per row, name over value).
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
3. **Basic Info** — "Who the entity is, where it sits and what it does. Contact details and identifiers are kept in Contact and Additional Information." — four per row (standard `DetailSection`): **Unique ID**, Short Name, Full Name, Parent (code chip link), Country / Nationality ("NG – Nigeria"), Holiday ("NGLAG — …"), Classification, Status, User, Entered Date/Time, **Role(s)** (`span: 2`, chips — beside Entered Date/Time), Comment (wide); then an embedded **Hierarchy** tree (ancestors → this entity highlighted → children, links) with "Children inherit SSIs and configuration from the parent unless overridden."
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

> **Since 7 Dec 2026** Domain Data is **one page with no tab bar**: **Domains**, a table of every domain (S/N, Name, Description, Key, Items, Status, Last Modified, ⋯; search "Search name, key or item…", Status filter, **+ New Domain** top right). **+ New Domain** opens a pop-up (Name\*, Description\*; *"The system makes the key when you proceed. Add the items on the next page."*; **Cancel · Proceed** — the edit pop-up keeps **Save**). **Proceed** creates the domain (Active, no items) and goes straight to its page with an empty items table: the empty state reads *No items yet — This domain has no items. Add the first one.* with an **+ Add Item** button. Add Item opens the item side panel (Value, Display text, Description, Metadata; **Save and add another** for several in a row); each saved item shows in the table at once, so there is never a need to search for it. A row opens the domain at `/domains-values/:domainId` (header with back arrow, edit and activate/deactivate icons, **+ Add Item**; then the standard icon `FactCards` (§6.7): **Key** (`KeyRound`, purple; the key in monospace with a small copy button) · **Items** (`ListTree`, blue) · **Active** (`CircleCheck`, green; "All active" or "3 of 4") · **Last updated** (date · time, `History`, amber); then the items table straight under the cards — **no search box** on a domain's page — a row opening the item's details panel). `?domain=<id>` opens that domain; `?domain=limitType` forwards to Configuration › Limits › Limit Types, which has its own page (§18H.1). The Audit page (§18.5) has no tab; it is reached from an item's pending request (*Open in Audit*). Limit Type is kept by Configuration › Limits › Limit Types (§18H), not listed here. §18.1–18.4 below describe the earlier two-pane workspace and the folded pages.

"Domains" are named controlled lists of allowed values driving dropdowns across the app. Category tabs (`GroupSection`, until 7 Dec 2026): **Domains & Values | Domain Registry | Constraints | Import / Export | Audit**. Wrapper `.dm-page`. **Controlled** domains send changes to a second approver (resolved from the Domain Data Audit page); **Standard** domains apply immediately; the reserved **System** domain `domainName` lists every registered domain name and can't be edited.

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
* **Rules catalog** (`/`): count chip, **+ New rule** (pop-up, every field prefilled; **Rule key** is greyed out and follows the Rule name and Calling module: `<module's first word>.<name-in-dashes>`, made unique with -2…; **the Calling module also decides what the *Product class* condition offers in the rule builder (1 Dec 2026)**: `data/brProductClasses.js` holds one list per module, taken from Egora's modules and BRDs, e.g. Limits → the limit types (Counterparty, Settlement, Country, Issuer, Dealer, Product, Tenor, NOP, Stop-loss, VaR, PV01… 26 in all), Payments → MT103 / MT202 / RTGS / NIP…, EOD → the batch jobs, Notification → the alert kinds, FX Deal Capture → Spot / TOD / TOM / Forward / Swap / NDF…. **The condition field list itself follows the module too**: `MODULE_TERMS` names the fields each module offers (Limits 28: Product class, Limit check result, Limit utilisation, Limit amount, Current exposure, Available headroom, Amount over the limit, Limit status, Limit measured on, Breach kind, Days in breach, Override requested, Temporary increase, Days to limit expiry, tenor and tenor bucket, dealing desk, NOP, loss to date, VaR, PV01, counterparty rating / segment / sector / country, issuer type; Payments 17; EOD 11; and so on), with about 90 new fields in `MODULE_TERMS_SEED` added to the vocabulary; a new rule takes its module's fields as its vocabulary, `vocabularyFor` gives `BrDecisionEditor` only those (plus any field a decision already uses), and a module without counterparty ratings starts its first decision from its own product classes; `withModuleClasses` swaps the term's values in `termsForRule` and `BrDecisionEditor`, and a value a decision already holds stays in the list), four KPI tiles, search + Domain + Tier filters, a rules-only table grouped by domain (Rule + key, Module, Tier, Decisions, Live version, Evaluations 30d, Health chips, Owner, ⋯ View rule / Add decision / Rule summary).
* **Rule workspace** (`/rules/:key`, `?v=` version, `?tab=`, `?add=1`, `?d=` decision): a clean header (back, name, tier and version pills, meta line, the **Activity** icon and a small **Basic information** button; no demo-user pill — the signed-in user is in the top bar (7 Dec 2026)), then a banner when one applies, the **version strip** (In progress / Pending approval → Live or Approved → Earlier versions), the tabs with a small "Viewing v4 · Draft" cue, and a **sticky action bar** at the bottom that stays in view while scrolling:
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
  * **Basic information (7 Dec 2026 — a pop-up, no longer a tab):** the **Basic information** button at the top right of the header reopens the New rule pop-up titled *Basic information*, filled with the rule’s details (Rule name, Rule key greyed out and fixed, Domain, Calling module, The question it answers, Outputs, Default tier, Business owner) and **Cancel · Save**; read-only with just **Close** while the rule is locked or for a read-only role. Save (`updateRuleInfo`) writes them to the rule (audit + activity), so the header, the builder and every tab follow; a new Calling module gives the rule that module’s fields (`MODULE_TERMS`, keeping any field a decision uses) and Product class values. A rule opens on **Decisions**, and whenever the address names no tab it stays on Decisions (so saving one decision and adding the next never jumps away). A draft’s steps are Decisions → Decision table → Tests & simulation (Back / Next in the bar). **Create** in the New rule pop-up lands straight on Decisions (`?tab=decisions&add=1`) with the first decision open, ready to save.
  * **Tier 3 autopilot (1 Dec 2026)** (`data/brAutopilot.js`, `components/BrAutopilot.jsx`): creating a **Tier 3** rule opens it with `?auto=1` and the AI builds v1 by itself, one step at a time, switching to the tab it is working on: read the basic information → draft 3 decisions → build the decision table (Product class + the module's next list field, First hit policy, 3 rows + default) → write a test per decision and row → run the tests → simulate on past results → prepare v1 → set up monitoring. A panel above the tabs shows the eight steps (spinner, tick, one-line result each) and a progress bar; at the end it turns green with chips (decisions, table rows, tests passing, v1 draft) and **Review it myself** (closes the panel). Submit for approval appears **only once**, in the workspace's bottom bar, not in the panel. A Tier 3 draft offers **Build it with AI** on Decisions. Each step uses the same store calls a person would.
  * **New rule sample follows the module:** `MODULE_SAMPLES` gives each calling module a name, domain, question and outputs (e.g. Charges → "Charge selection", Charge applies (Yes/No), Rate %, Reasons); changing the module in the pop-up swaps them in unless the text was edited by hand.
  * **Decisions:** list with tags and **+ Add decision ▾** (New decision / From template / Decision-table row) · the **decision editor** · right column Rule assistant, Where it's used, Vocabulary for this rule. **Rule assistant (1 Dec 2026):** a tier chip (T1 Suggestions · T2 AI proposes, you decide · T3 AI builds), three small steps (Describe → Check → Adjust and save), the sentence box (prefilled with the first idea), **three idea chips** made from the rule's own module fields (`ideasFor`), and a **live preview** that follows the typing: the decision's name, IF chips and THEN chips, and an amber note for anything not understood. **Use this decision** puts it in the editor to adjust and save; the assistant never saves. The parser (`utils/brAssistant.js`) now reads any field of the module: "<field> above/below/at least … <number>", "<field> is <value>", Yes/No fields by name (with "no"/"not" for No); field names are blanked out before values are matched, and a threshold right after a number field's name is that field's, not the deal amount. Footer: Remove · Discard · Save as template · Save decision · Submit for approval.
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
* **Code:** `src/config/businessRules.js`, `src/data/businessRules.js` + `businessRulesSeeds.js`, `src/utils/brLogic.js` (operators, plain language, validation, prefills), `src/utils/brAssistant.js`, `src/components/BrDecisionEditor.jsx`, `BrWs*.jsx`, `BrUserSwitch.jsx` (catalog and insight pages only), `BrAlert.jsx`, pages `BrCatalogPages.jsx`, `BrWorkspacePage.jsx`, `BrInsightPages.jsx`, `src/hooks/useBrCrumbs.js`.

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

**Message Config** (`?tab=messages`, `Mail`) — **back in Configuration › Settlement (24 Nov 2026)**, second in the Settlement sub-menu (SSI · Message Config · Transfer Workbench · Netting Rules · Settlement Controls). It was parked on 16 Nov 2026 for a SWIFT message module; the user asked for it back here, so it is not part of Messaging. It is the standard Settlement list (`SetListTab` with `MESSAGES` from `config/settlementEntities.jsx`), with New (`/configuration/settlement/messages/new`) and a view page (`/configuration/settlement/messages/:id`); data `messageConfigsStore` in `data/settlement.js` (six seeds; the Transfer Workbench reads it to pick a transfer’s message). Fields: Config Name, Processing Org, Role, Transfer Type, Pay/Rec, Settlement Method, Currency, Message Standard → Message Type (list follows the standard), Gateway, Trigger, Release Mode, Template, Cover message. Wiring: `MESSAGES` in `SETTLEMENT_ENTITIES`, `messages: MESSAGES` in `LISTS` (`pages/SettlementPage.jsx`), `{ tab: 'messages', label: 'Message Config', seg: 'messages' }` in `SETTLEMENT_SECTIONS`; the old redirect of `/configuration/settlement/messages/*` is gone.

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
| Notification Delivery | Figures · teal ("Live") | 1 | share of notifications delivered on at least one channel as a ring, and how many acknowledgements are awaited (Notifications, 26 Nov 2026); expanded: every notification with recipient, channels and state |
| Notifications by Channel | Charts · violet ("Live") | 2 | pastel bars of messages per channel (Email, SMS, WhatsApp, In-App, Web); expanded: per channel messages, delivered, failed and delivery rate |
| Revaluation Run | Figures · violet ("Today") | 1 | share of today's revaluation items valued as a ring, with flagged and accepted counts (Revaluation, 2 Dec 2026); expanded: the Run Summary per revaluation type (items, valued, flagged, postings, IFRS P&L, IFRS OCI, management P&L) |
| Fair Value by Level | Charts · sky ("NGN · Today") | 2 | half donut of today's fair values (absolute, NGN) by IFRS 13 level 1 / 2 / 3; expanded: per level how it was found, items, fair value and share |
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

**The product picker** is a **three-column** modal, *New Deal — Select a product to get started.* **Categories carry an icon** (Foreign Exchange ArrowLeftRight, Fixed Income Landmark, Money Market Banknote, Derivatives GitFork, Funds & Fees Wallet, Equity ChartCandlestick) in a small white tile; the **chosen category** is a white card with a purple border and soft shadow, its icon tile filled purple with a white icon and its count in a purple pill (23 Nov 2026). Category › Product › Sub-product, a footer showing the chosen path and **Cancel**:

1. **Category** (with a count of its products): Foreign Exchange, Fixed Income, Money Market, Derivatives, Funds & Fees, Equity.
2. **Product** — **27 products** across the categories:
   - *Foreign Exchange* (5): Spot, Outright Forwards, Swap, Non Deliverables Forwards, Non Deliverables Swap.
   - *Fixed Income* (4): Zero Coupon Bonds, Bonds, Promissory Notes, Collateral Management.
   - *Money Market* (5): Deposit / Placement / Taking, Lending, Call Account Trade, Call Deposit, Repurchase Agreement.
   - *Derivatives* (7): Forward Rate Agreement, Interest Rate Swap, Cross Currency Swap, Total Return Swap, Currency Options, Future, Contract for Difference.
   - *Funds & Fees* (5): Funds, Fee, Portfolio, Optimal, Exchange Traded Funds.
   - *Equity* (1): Equity.
3. **Sub-product**, from a list built from existing data: currency pairs (FX; non-deliverable pairs for NDF/NDS), instruments (Treasury Bills, FGN Bonds, Promissory Notes), standard terms and CBN facilities (money market), currencies (call products), reference rates (FRA/IRS), underlying assets, and fixed lists for Funds, Fees, Portfolios, Optimal, ETFs and Equity types.
4. The create page opens with the sub-product's facts already filled in.

**Zero Coupon Bonds** sub-products: **Treasury Bill** (replaced "NTB 91-day"; keeps the same id so saved deals still resolve), NTB 182-day, NTB 364-day.

Important: **four deal families have their own deal screens (§18C.2A, 20 Nov 2026)**: Money Market, Repurchase Agreement, FX and Debt Instruments (13 products). **Every other product** (Collateral Management, the 7 Derivatives, Funds & Fees, Equity) still uses the Zero Coupon / Treasury Bill form described in 2.3–2.10. For the families the **sub-products are the product set-ups** of `config/dealFamilies.js`: Deposit / Placement / Taking → Interbank placement, Corporate taking, Secured placement, Secured taking, CBN Standing Deposit Facility; Lending → Term loan (corporate), Secured lending; Call Account Trade / Call Deposit → one per currency; Repurchase Agreement → Classic reverse repo (term), Classic repo (term), Classic reverse repo (open), Buy/sell-back (term), CBN Standing Lending Facility; Zero Coupon Bonds → Treasury Bill, NTB 182-day, NTB 364-day; Bonds → CORP_A 6.375% 2037, FGN APR 2029, FGN MAR 2034; Promissory Notes → three notes; FX products → the active currency pairs.

### 18C.2A Deal families: the deal screens (20 Nov 2026)

Built from the four screen specifications: **Money Market** EGORA-SCR-MMP-004 v1.4, **Repo** EGORA-SCR-RPO-002 v1.2, **FX** EGORA-SCR-FXD-001 v1.2 and **Debt Instruments** EGORA-SCR-DI-004S v4.1, in Egora's design (no desktop-window chrome, no numbered red markers, no hint strips — §2.14). Code: `config/dealFamilies.js` (families, tabs, product set-ups, SSIs, securities, holdings, instruments, charges set-ups), `config/dealFamilyFields.js` (every field of every tab), `data/dealMath.js` (figures, cash flows, collateral cover, charges, messages and their texts, checks, sample values), `components/DealFamilyTabs.jsx` + `.css` (the tabs) and `components/DealFamilyDialogs.jsx` (pop-ups). `familyOf(productId)` returns `mm | repo | fx | debt | legacy`.

**Page.** The same create page as 2.3 (header with reference + queue badge, the layout icon, Change product; two-column balanced layout by default). The left **Deal Setup** menu lists the family's **tabs** instead of the Treasury Bill areas, each with a captured counter of its required fields (no counter on tabs without required fields). A tab that does not apply is greyed, cannot be opened and shows a tooltip. Every tab after the first starts with a **key terms strip** (soft lavender band): reference · product code · direction and counterparty · amount and rate · dates · maturity / repurchase amount. **Every new deal opens filled in** with the specification's example values (house rule), so Save is enabled straight away. Dates follow the app's format (`20 Nov 2026`); date pickers are native. Dates are rolled to business days (modified following, weekends only).

| Family | Products | Tabs |
|---|---|---|
| Money Market | Deposit / Placement / Taking, Lending, Call Account Trade, Call Deposit | Deal Terms · Maturity and Settlement · Cash Flow Schedule · Collateral (secured products only; tooltip "Collateral applies to secured products (MM_SECURED) only.") · Messages |
| Repo | Repurchase Agreement | Deal Terms · Maturity and Settlement · Cash Flow Schedule · Collateral (always, required) · Messages |
| FX | Spot, Outright Forwards, Swap, Non Deliverables Forwards, Non Deliverables Swap | Deal Terms · Settlement and Compliance · Cash Flow Schedule · Swap Legs (FX swaps only; tooltip "Swap legs apply to FX swaps only.") · Messages |
| Debt Instruments | Zero Coupon Bonds (T-bills), Bonds, Promissory Notes | Main · Settlement and Charges · Cash Flow Schedule · External Documents · Implied Terms · Messages |

**Footer.** Cancel · Save as draft · Next · **Submit** (Save Amendment in Amend mode; Next moves to the next Deal Setup area). There is **no review page** for the families: one Submit runs the checks and sends the deal to approval (status Submitted in FO Input, shown as **Pending Approval**). Deal Status reads New / Pending Approval / Live / Returned / Matured / Closed / Cancelled on these screens (the app's stored statuses are unchanged).

#### A.1 Money Market (MMP-004)
- **Deal Terms** — *Deal*: Deal Reference (read-only), Deal Status (pill "New" inside a read-only input box, so it lines up with its neighbours; every pill field, e.g. Settlement Status, does the same), Product (read-only code, e.g. MM_PLC_FIXED_INTERBANK), Direction (read-only from the product: Placement / Taking, never Buy / Sell), Counterparty* (lookup, "CODE: Full name"), Entity / Desk (read-only "MERISTEM / DESK_MM"), Trade Date*, Start Date* (renamed from Settlement Date), Currency* (call products: their own currency only), Principal* (replaces Face Value, Tentative Face Value and Type), Tenor* (7–365 days; hidden for call deals), Maturity Date* (read-only = start + tenor, rolled; hidden for call deals), Investment Type. *Interest*: Rate Type (read-only, Fixed), Rate (%)* (4 decimals), Day Count (read-only ACT/365 Fixed), Interest Payment* (the product's options: At maturity / Monthly / Quarterly), Gross Interest = principal × rate × days ÷ 365, WHT (10%) = gross × 10% (CBN facilities exempt: "WHT (exempt)"), Net Interest = gross − WHT. *Deal Notes*. Removed: Prefilled Fields, Price, Discounted Nominal, Current Yield. Example: NGN 500,000,000.00 at 18.50% for 90 days → 22,808,219.18 · 2,280,821.92 · 20,527,397.26.
- **Maturity and Settlement** — Maturity Instruction* (Repay principal and interest / Roll principal / Roll principal and interest), Maturity Amount (principal + net interest, e.g. 520,527,397.26), Settlement Method (Gross RTGS (from product) / Net settlement / Book transfer), **Bank Pays (start)*** (placement; "(maturity)" on a taking) = the counterparty's SSI in the deal currency, **Bank Receives (maturity)*** = the bank's own SSI, Settlement Message (read-only: pacs.009 / MT202 for banks, pacs.008 / MT103 for customers), Confirmation Method (MT320 (SWIFT) for banks, E-mail for customers). Then **Charges and Tax** (A.6). No checks panel.
- **Cash Flow Schedule** — read-only grid: Value Date · Flow · Direction (Bank pays / Bank receives / Tax credit / Tax payable) · Ccy · Amount · SSI · Status (pill Projected). Rows: principal at start, interest (one per period for monthly / quarterly), WHT, principal at maturity; a roll shows "Bank receives: rolled, no cash". Under it: Net Cash at Start, Net Cash at Maturity, Version "V1 (on approval)", Cash Flow Template (CFT_MM_TERM_01 / CFT_MM_CALL_01), linking to the template in Configuration › Cash Flow (§18U).
- **Collateral** (A.5) — placement: counterparty pledges (record only), with Custodian / Lien Ref; taking: bank pledges own holdings, with Auto-allocate.
- Codes: MMD-002 tenor, MMD-003 amount (1m–50bn), MMD-005 rate band, MMD-007 no SSI, MMD-014 maturity instruction, MMD-016 counterparty type (interbank products: banks; corporate and call-deposit products: corporates and individuals; CBN products: the central bank), MMD-019 not covered, MMD-020 ineligible security, MMD-021 above the free holding, MMD-031 message reason.

#### A.2 Repurchase Agreement (RPO-002)
- **Deal Terms** — Deal Reference, Deal Status, Product (RR_CLASSIC_INTERBANK…), Type / Direction (read-only "Classic, term / Reverse repo"), Counterparty* (code and full name; needs a master agreement on file — banks and the central bank have "GMRA 2011", corporates none → RPD-018), Entity / Desk, Master Agreement (read-only), Trade Date*, Start Date*, Currency* (one currency, replaces the three selectors), Cash Amount*, Tenor* and Maturity Date* (hidden for open repos), Investment Type. *Rate and Interest*: Repo Rate (%)*, Day Count, Repo Interest = cash × rate × days ÷ 365, Repurchase Amount (buy/sell-back: "Repurchase Amount (forward price)"; open repos "On notice"). Removed: Price, Face Value, Discounted Nominal, Current Yield, Prefilled Fields, the Implied Terms section. Example: NGN 1,000,000,000.00 at 19.00% for 30 days → 15,616,438.36; repurchase 1,015,616,438.36.
- **Maturity and Settlement** — Maturity Instruction* (Repurchase and return collateral / Roll cash and interest, same collateral / Roll cash only, same collateral), Repurchase Amount, Settlement Method (DVP (from product)), Custodian*, Our Cash SSI*, Counterparty Cash SSI*, Our Securities Account*, Counterparty Securities SSI*, Depository (CSD) (read-only), Settlement Messages (read-only "pacs.009 (cash); sese.023 (securities)"), Confirmation Method (MT320). Charges: CUST_COMM 0.01% of cash, SEC_TRF_FEE 5,000.00 per DVP leg.
- **Cash Flow Schedule** — cash at start, securities received / delivered (nominal), the collateral's coupon and the manufactured coupon passed back when a coupon falls inside the term (classic repo), cash repurchase, securities returned; open repos show "On notice". Template CFT_REPO_01.
- **Collateral** (A.5) — always required; reverse repo: counterparty delivers (record only, with an Eligibility column); repo: bank inventory, **no Auto-allocate**. Save is blocked until Covered (RPD-005).

#### A.3 FX (FXD-001)
- **Deal Terms** — *Deal*: Deal Reference, Deal Status, Product (FX_SPOT_CORP / FX_FWD_CORP / FX_SWAP_IB / FX_NDF_IB / FX_NDS_IB), Deal Type (read-only: Spot / Outright forward / FX swap), Counterparty*, Entity / Book (read-only), Dealer (read-only, logged-in user), Trade Date*, Trade Time*, Deal Channel (Voice / Platform / Branch), Broker (None + brokers), Currency Pair* (active pairs), Bank Direction* ("Bank sells USD / buys NGN" / "Bank buys USD / sells NGN"; on a swap it is the near leg), Deal Amount (USD)*, Amount Entered In* (Base / Quote; the other amount is worked out), Tenor* (Spot: SPOT only; forwards: 1W … 1Y, Broken), Spot Date (read-only: trade date + 2 business days), Value Date* (from the tenor; a date field when Broken), External Reference. *Pricing*: Market Spot (reference) (read-only), Spot Rate*, Forward Points (forwards only; from the curve, editable), Dealer Rate = spot + points, Margin*, Customer Rate = dealer ± margin (+ when the bank sells the base), Counter Amount, Margin Income = amount × margin, NGN Equivalent (cross pairs only), Deviation vs Market ("0.03%: within tolerance"), Deal Notes. Removed: Price, Discount Rate, Current Yield, Tentative Face Value, Discounted Nominal, Type "Upfront", Investment Type, Implied Terms, Security Information. Example: USD 1,000,000.00, spot 1,520.00 + 120.00 = 1,640.00; margin 5.00 → 1,645.00; NGN 1,645,000,000.00; margin income NGN 5,000,000.00.
- **Settlement and Compliance** — Bank Pays (USD)* and Bank Receives (NGN)* (the bank's SSI per currency), Settlement Method (Gross / Net), Settlement Message (read-only by counterparty type), Confirmation Method (MT300 (SWIFT) / E-mail / portal (customer)); **Customer Deal Compliance** (customer counterparties only): Purpose of Transaction*, Regulatory Document Ref* (e.g. FORM-M/2026/004512), Customer Account* (FXD-022). Charges: FX_COMM 0.10% of the deal amount (waived by default for customers), PAY_FEE NGN 2,500.00.
- **Cash Flow Schedule** — two rows per leg, one per currency (a swap shows four). Template CFT_FX_SPOT_01 / _FWD_01 / _SWAP_01.
- **Swap Legs** (swaps) — Near Tenor / Date (SPOT / spot date), Far Tenor* (and Far Date when Broken), Near Rate*, Swap Points*, Far Rate = near + points, Even amounts (tick; untick shows Far Amount), Roll Convention (Modified Following); tables **Legs** (Leg, Value Date, Bank Direction, base amount, Rate, quote amount) and **Net by Currency** (Near, Far, Net). Example: bank buys USD 2,000,000.00 at 1,500.0000 and sells it back at 1,560.0000 → USD 0.00, NGN +120,000,000.00.
- **Save with warnings** — at Save, warnings (rate deviation above 0.50% FXD-020, margin above the tier 10.00 FXD-005, net open position at or above 90% of the desk limit FXD-021) open a pop-up: a Check / Result table (amber pills), **Override Reason***, Back to Deal / **Save with Reason**. The warnings and the reason are kept on the deal and shown to the approver.

#### A.4 Debt Instruments (DI-004S)
- **Main** — *Deal*: Deal Reference, Product (DI_TBILL / DI_BOND / DI_PN), **Instrument*** (the product's instruments as "ISIN Name", with an ⓘ button), Direction* (Buy | Sell), Counterparty*, Legal Entity (read-only), Trading Book*, Trade Date*, Settlement Date (T+n)* (bonds default T+2 business days, T-bills T+0). *Price and Amounts* — bond: Nominal (face)*, **Quote Entry*** (Clean price | Yield + value, 6 decimals), Yield or Price (auto), Quantity (units) = nominal ÷ denomination, Dirty Price (auto), Accrued Days ("87 (15 Sept to 12 Dec)"), Principal = nominal × clean ÷ 100, Accrued Interest (30E/360 or Actual/365 from the last coupon), Settlement Amount = principal + accrued, Dealer; T-bill: Type* (Upfront / Primary auction / Secondary market), Tentative Face Value*, Quote Entry* (Discount rate | Yield), Face Value, Yield or Price ("Price 91.273973"), Discounted Nominal = face × price ÷ 100 with price = 100 × (1 − rate × days ÷ 365), Quantity, Dirty Price, Accrued Days "n/a (no coupon)", Accrued Interest 0.00, Settlement Amount. **Sell** adds **Profit / Loss (auto)** (green Profit / red Loss pill and amount) and the **Holding to Relieve** section: Cost Method (weighted average cost of the book), a Tranche table (Tranche, Deal, Nominal / Face Value Held, Amortised Cost, Relieve) and two tiles **Cost relieved** and **of which OCI recycled**. Example (bond buy): USD 2,000,000.00 at 101.25 → accrued 30,812.50, settlement 2,055,812.50, dirty 102.790625, yield 6.1862%.
- **Price Check** (header button, debt only) — pop-up: badges Quote found / Within tolerance (±0.25 price points); **Market Quote** (source MD_FEED_01, quote time, bid / ask, mid); **Deal against Market** table (clean / dirty price or discount rate / price, yield, cash: Dealt, Market (mid), Dealt minus market); **Pricing Results** tiles NPV (deal v market), Market value (dirty), Modified duration, DV01. With no quote (NTB 364-day): **"Quote is not available"** with What Was Looked For and three What To Do steps. Nothing on the deal changes.
- **Instrument details** (ⓘ) — view-only pop-up: badges (type, currency, coupon kind); Identification, Terms and Dealing and Settlement facts from the instrument master.
- **Settlement and Charges** — Dealing Method* (Phone / Broker / Platform), Custodian* (CUST_LOCAL_01 / CUST_INTL_01), Settlement Method (DVP (from product)), Our SSI (from the custodian), Counterparty SSI*, Depository (CSD), Settlement Message ("sese.023 (receive against payment)" / "(deliver …)"), Confirmation Method (SWIFT / SWIFT and e-mail / E-mail); Charges (CUST_COMM 0.01% of settlement, SEC_TRF_FEE, WHT_CPN_10 at each coupon on corporate bonds, WHT_ZC_10 10% of the discount at maturity on bills; government bonds are WHT-exempt); **Currency Reporting** (Base FCY Equivalent – USD, Local CCY Equivalent – NGN, each "amount @ rate"); Settlement Status (Pending).
- **Cash Flow Schedule** — Value Date · Flow · Direction · Ccy · Gross · WHT · Net · SSI · Status: purchase, every coupon ("Coupon k of N"; more than 9 rows show the first three, a "Coupons 4 to N−2, every 15/03 and 15/09" row and the last two) and redemption at par; T-bill: purchase and maturity (WHT on the discount). Summary: Total Coupons (net) "USD 1,032,750.00 (18 × 57,375.00)" or Discount Earned (gross).
- **External Documents** — the External Document table (+ Link document) and the Documents table with the debt list (Management Approval, CLIENT MANDATE 06, Customer Request Form, Allocation Notice, Evidence of Payment; all optional).
- **Implied Terms** — view only. Bond: Bought At Disc / Prem, Discount / Premium, Profit Bought / Sold opt., Profit Bought / Sold (accrued), Amortization Rate (%) (yield), Profit Accrued Adj., Disc / Prem Amortized, Disc / Prem Un Amortized, Daily Profit Amount, Daily Amortization Amount, Unearned Income Profit/Loss Type, Unearned Buy Income, Account Profit/Loss Type, Account Profit, Trade Profit/Loss Type, Trading Profit, EIR (%) = (1 + y/2)² − 1. T-bill: Discount Amount, Discount Amortized, Discount Amortized Adjustment, Daily Discount, Unearned Buy Profit/Loss Type, Unearned Buy Income, Account Profit/Loss Type, Account Profit, Trade Profit/Loss Type, Trade Profit. On a sale the premium / discount of the part sold is split into amortised and unamortised and the trade profit is the P/L.

#### A.5 Collateral tab (MM secured, Repo)
Facts: Selection Source and Required Cover. **Record mode** (placement / reverse repo; the counterparty's securities): + Add Row / Add Security, a table ISIN / Security (security master select) · Description · Nominal (typed) · Price · Market Value · Haircut · Value after Haircut · Eligibility (pill) · ×; an ineligible ISIN shows its error on the row. **Holdings mode** (taking / repo; the bank's own): a search box, **Bank's Unencumbered Holdings (eligible only)** (Security, Type, Maturity, Dirty Price, Haircut, Unencumbered Nominal, + Add — adds the nominal needed to cover), Auto-allocate (MM only), and **Pledged by the Bank / Collateral Delivered by the Bank** (nominal editable, values, ×). Both end with the **coverage line**: Required cover · Pledged after haircut · Excess / Shortfall · Covered / Not covered pill. Value after haircut = nominal × price ÷ 100 × (1 − haircut).

#### A.6 Charges and Tax (every family)
From the charges set-up of the family: Code · Type (Fee / Tax) · Basis · Amount · Ccy · **Waive** (tick box). A waived fee's amount shows struck through then 0.00; tax shows "Not waivable". Under it: **Charges Payable** ("NGN 0.00 (WHT at maturity)"). The approver sees every waiver.

#### A.7 Messages tab (every family) and View Message
"Messages for this Deal": # · Event · Message · Channel (SWIFT blue pill / E-mail grey) · Recipient (BIC or e-mail) · Generated (On approval, Start date, Maturity − 2 days, After CIO Approve, On each event…) · **Send** (tick; defaults to the set-up) · Reason · **View** (no Config column — removed 24 Nov 2026). Switching a message from its set-up marks the row **Changed** (amber) and needs a **Reason** (select; MMD-031 / RPD-031 / FXD-031) before Save. The list follows the counterparty type: banks get MT320 / MT300 / MT518 and pacs.009, customers e-mail confirmations and pacs.008. **View Message** (24 Nov 2026: **the same slide-out as the deal page's Messaging tab**, `MessageDrawer` from the right, via `toDrawerMessage` in `DealFamilyDialogs.jsx`; footer "Message n of N · ref" + **Export**): the route strip (Meristem Securities (us) / MERINGLAXXX → the counterparty and its BIC, or From → To with Cc for e-mail); no details box (removed 24 Nov 2026); then, for SWIFT / ISO 20022, the side-by-side **In plain language** | **What will be sent** view described under the deal page's Messaging tab (the key fields on the left, the MT320 / MT300 / MT518 / sese.023 / pacs.008 / pacs.009 text on the right) — or, for e-mail, the mail-client view (subject + Outgoing / topic tags, FX Sales — Meristem Securities avatar row, to / cc chips, "On approval · Not sent yet", the body with the deal rows as a facts table and the sign-off as a signature, the attachment card). Title "pacs.008 · FI to FI Customer Credit Transfer" (code · name) or the e-mail subject; no Delivery section until the message exists.

#### A.8 After Save, Amend, approval and Cancel
- **Deal Saved** (pop-up): "Deal {ref} saved", "Version 1, saved by {dealer} at {time}. Sent to the FO Input queue."; a green panel with Deal Reference + Copy, Deal Status (amber Pending Approval), Workflow link "CRE-0001: waiting at FO Input"; **What next?** tiles Copy Reference · New Deal (the product picker) · View Workflow (the deal page on Queue History); the note "You cannot approve your own deal…"; Close (to the deal page) and primary **Open Master Page**.
- **Amend** (Manage service › Amend Deal on a family deal): the same screen in **Amend mode** — callout "Only the product's amendable fields are open. Saving creates version 2…"; only the amendable fields are open (MM: maturity instruction, SSIs, settlement and confirmation method, notes; Repo: maturity instruction, cash and securities SSIs, confirmation; FX: SSIs, settlement and confirmation method, compliance fields; Debt: dealing method, custodian, counterparty SSI, confirmation); tables are view only. Every tab starts with **Version 1 (approved) → Version 2 (this amendment)** (Field, Version 1, Version 2), **Reason*** (bank list) and Comment (250). The Cash Flow tab becomes **Proposed Cash Flow Schedule** with a Change column (New / Changed / Removed / Unchanged; old values struck through) and "V2 (draft) compared with V1". Save Amendment raises the version and sends it to FO Input with the reason in the queue history.
- **Approver** (`/workflow/deals/:ref`): read-only tabs; a warning callout **Flags for the approver** lists waived fees, messages changed from the set-up with their reasons, FX warnings and the override reason. **Approve is blocked for the person who created the deal** ("You cannot approve your own change. (MMC-009)").
- **Cancel Deal** (Manage service › Cancel, every deal): md pop-up. Deal Reference and Cancellation Type (Cancel: no cash effect before the start date / Reversal: payments, entries and accruals are reversed after it) are shown read-only in one quiet info box (faint grey fill, fainter stroke, radius 10, label 11.5px grey over value 13.5px/600) — not as inputs; no Start Date. Only **Reason*** (select) and **Comment** (a 3-row text area, 250) are entered; **Submit for Approval**; recorded in the queue history and activity as "Cancel requested" / "Reversal requested".
- **View page Summary** for a family deal: a card per group of the Deal Terms and Settlement tabs (and Implied Terms / Swap Legs), Collateral, and the V1 cash flows.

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
| Activated | Limited: Common Reference, Deal Notes, Charge/Settlement Account (Amend Deal opens every term) | No |
| Matured / Liquidated / Inactive | No | No |

A **Rejected** deal can be edited and saved: it is resubmitted from the first queue (the queue history records *Resubmitted*).

Other state rules: **Deactivate** is allowed for deals in the workflow and Activated deals only; **Liquidate** only for Activated deals (the balance is liquidated and the deal marked Liquidated).

#### 2.12 Approving a deal (`/workflow/deals/:ref`)

The same create page, read-only, opened from Home › Workflow › Deal tab (row click or View details). A banner shows status and queue (*Submitted · BO Authorizer Queue*), with a hint of what approving does.

- Footer: the shared **decision bar** — **Cancel** and **Pend** (left), **Reject** and **Approve** (right). Each is disabled with a reason when not allowed (Pend only while Submitted; Approve/Reject while Submitted or Pending).
- **Approve**: confirmation prompt only, **no note field** ("It will move to the {next} Queue. This can't be undone."; at the last queue "This is the last approval: it will be activated and leave the workflow." and the deal lands on Deals).
- **Reject** and **Pend**: a **mandatory Reason** is entered in the confirmation dialog. Reject: "It goes back to the person who submitted it. This can't be undone." Pend: "It stays in this queue as Pending until it is approved or rejected."
- The reason shows in the queue history and in the status banner.
- The approver sees the dealer as the deal's creator.

#### 2.13 Deal view page

- Left master list of deals, hero (reference, counterparty, product, status, trade/settlement/currency), fact cards (Start Amount, Balance Amount, Trade Date, Settlement Date), and a workflow callout for deals still in the queues.
- **"Manage service ▾"** (24 Nov 2026) sits on the **Service History** panel header, top right of that table (not in the page header), in this order (Revaluate and Confirm added 25 Nov 2026): **Amend** (opens the deal form for editing with every term changeable; re-approval; available for any status as long as the product has a form) · **Adjust** (a md dialog "Adjust Deal", opened filled with the deal's current values: Deal Reference read-only, External Reference, Deal Notes, Reason — Reference corrected / Notes updated / Counterparty request / Operational correction — and Comment; **Save Adjustment** changes those non-financial details in place, logs "Adjusted" with old → new and the reason, no re-approval; disabled for closed deals) · **Cancel** (the Cancel Deal pop-up above) · **Liquidate** (one md dialog "Liquidate Deal", `LiquidateDealModal`; needs an Activated deal). The dialog opens with a small **Part Liquidation | Full Liquidation** switch (SegmentedControl sm), then the info box (Deal Reference, Current Balance, and Balance After while a valid part amount is entered). *Part:* **Amount to Liquidate*** opened at a quarter of the balance, must be less than the balance; **Liquidate Part** lowers the balance, adds a Partial liquidation and logs "Part liquidated"; the deal stays Activated. *Full:* a soft amber note "The whole balance of USD … will be liquidated today and the deal marked Liquidated. This can't be undone."; red **Liquidate in Full** marks it Liquidated. Both take **Reason*** (Counterparty request / Liquidity need / Limit reduction / Portfolio rebalancing) and **Comment** (3-row text area), logged with the event. No liquidation date: it is always today. The Settlement tab's Liquidate button opens the same dialog. **Revaluate** (md dialog "Revaluate Deal", `RevaluateDealModal`; needs an approved deal): info box Deal Reference · Revaluation Date (today) · Booked Rate (FX: NGN per USD to 4 dp; others: % p.a.) · Days to Maturity (not FX); **Market Rate*** opened a little off the booked rate (FX +3.25, others +0.25 pp); below it a tinted line **Revaluation Gain** (green) or **Revaluation Loss** (red) with the amount, worked out as you type (FX: the USD leg × (market − booked), in NGN; others: amount × (booked − market) × days left / 36500); **Reason*** (Market rate moved / Month-end revaluation / Risk request / Price correction) and **Comment**; **Revaluate** logs "Revalued" (rate old → new, gain/loss) and adds a Completed **Revaluation** row to Service History. **Confirm** (md dialog "Confirm Deal", `ConfirmDealModal`; disabled once confirmed, the reason naming when): info box Deal Reference · Counterparty · Confirmation Date (today); **Confirmed By*** (SWIFT MT300/MT320/MT541 by product · E-mail · Recorded phone line · Signed confirmation), **Counterparty Reference*** (filled from their BIC), **Confirmed With** (filled "Treasury Operations") and **Comment**; **Confirm Deal** logs "Confirmed by the counterparty" and adds a Completed **Deal Confirmation** row to Service History. **Reverse** is no longer on the menu. Dematerialize, Confirmation and Manual Posting are no longer on this menu. There is **no "Delete this deal" strip** on this page.
- **Tabs (24 Nov 2026):** **Summary, Service History, Messaging, Cashflow, Settlement, Revaluation, Balance, Documents** — Posting moved onto Summary, Charges and Liquidation into Settlement; Queue History (the workflow screens show it) and OS Error were removed. **Own style on this page only (23 Nov 2026), not the shared underline tabs:** one grey segmented track (`--slate-bg`, radius 10, 3px inset) spanning the box's full width; the tabs share it equally (`flex: 1 1 0`, 32px tall, 12.5px), split by 1px hairlines (hidden either side of the selected tab); the selected tab is lifted onto white (`--surface`, purple-700 600 text, soft shadow + 1px line ring). Names that don't fit end in "…". Tabs have no tooltip (removed 30 Nov 2026); each is as wide as its name needs. Always one row. (The shared Menu divides its trigger rect by the page zoom, so every dropdown opens exactly under its button.)
- **Summary** (24 Nov 2026): the same **open/close sections** as Settlement (`AccordionSection` = `AccordionCard` + the shared `FieldGrid`), 12px apart; **only the first is open** to start. The first section is always titled **"Deal Summary"** (Briefcase, purple; new families' "Deal" group, older products' first group). The others keep their group names with an icon by name — Pricing / Price and Amounts (tag, blue), Interest / Rate (percent, green), Swap Terms (repeat), Implied Terms (calculator, amber), Collateral / Compliance / Security (shield, green), Maturity / Booking and Settlement (calendar-check, amber), Currency Reporting (globe), Auxiliary (wrench) — and a closed line made of their first two values (e.g. "Live · FX_SPOT_CORP", "Fixed · 27.5000"). Fields are the standard four-per-row faint boxes. Settlement and the Cash Flow Schedule are not on Summary (they have their own tabs). **Deal Notes** leave the grid and show inside Deal Summary, under its fields, as a full-width note box (same faint fill and stroke, radius 10, padding `12px 14px`): a 36px purple-50 tile with a quote-bubble icon, "DEAL NOTES" label, the text in 14px italic, and "dealer · date time" under it. The last section is **Posting** (notebook icon, green; "n entries · n posted · balanced"; closed to start): posting date + batch, event, GL / account, Debit, Credit, status; balanced entries for booking, settlement, charges + VAT, accrual / FX revaluation, maturity; Total row. Activity (creation, edits with old → new, workflow events) is in the Activity side panel.
- **Every tab is populated** (sample data built from the deal in `src/data/dealTabs.js`: amount, dates, product kind fx / money market / security / bond / fund, counterparty, and a seed from the reference so a deal always shows the same rows; newer product families use their own maturity date, rate and customer rate). Each tab is a card with title + count — **no summary chips above any table** (removed 24 Nov 2026); amounts sit under headers naming the deal currency (`Amount (NGN)`), only a leg in another currency carries its code; related fields pair up in two-line cells (main + muted second line) so no table scrolls sideways beside the deal list. A deal still in the approval workflow shows nothing posted/sent/settled yet (all Pending/Projected).
  - **Service History** (24 Nov 2026): **ten services per deal**, oldest first, plus one per real liquidation. Common: New Deal Booking, Deal Confirmation, Settlement Instruction Update. Money market: Settlement, Interest Accrual, Rate Revaluation, Deal Amendment, Liquidation Quote, Withholding Tax Remittance, Maturity Repayment. FX: Nostro Funding, Pay Leg Settlement, Receive Leg Settlement (counter currency, shown with its code), Customer Advice, Revaluation, Position Transfer, Deal Amendment. Securities / bonds / funds: DVP Settlement, Custody Lodgement, Discount or Coupon Accrual, Mark-to-Market Revaluation, Deal Amendment, Coupon Payment (bonds) or Liquidation Quote, Redemption. A service is Completed once its day has passed (deal live), In progress on its day, Pending before; accruals run until maturity; a deal still in approval has only booking started. Columns: **Service** (+ ref. `SRV-nnnn-nn`), **Amount (CCY)**, **Status**, **Started**, **Completed**, **Action** (soft eye). A row or its eye opens the **service slide-out** (`ServiceDrawer`, `Drawer className="svc-drawer"`, panel `min(1080px, 94vw)`, canvas-grey body; view only). Header: service name; subtitle ref · deal ref + status pill. No summary band (removed at the user's request). Then the sticky **deal-page tab bar with icons** — Service & Parties, Banking & Routing, Terms, Documents & Settlement, Charges & Valuation — and white **sections**, each headed by a 30px pastel icon tile + 15px/700 title (+ an optional chip or pill on the right):
    - *Service & Parties:* **Service details** (FileText, purple; "Channel: …" chip) — the impact sentence with a green dot; three **metric boxes** (Service amount purple, Net amount green, Charges amber "Debited separately") — minimal and compact: the same faint box as the fields (padding `10px 14px 11px`), uppercase label, the figure at 15px/700 in its colour; the box itself is not tinted; then the remaining ten fields as the standard faint boxes. **Parties** (Users, blue) — two cards: initials avatar (green for us, blue for the counterparty), role + name, Payer/Payee pill, lines with icons (# account / BIC, pin address, mail e-mail) and, for the counterparty, a footer "Receiving bank … [BIC]".
    - *Banking & Routing:* **Payment route** (Route, blue) — a compact left-to-right flow, no boxes: three numbered stops (blue 20px step circles) on one line joined by a light-blue rule ending in an arrow; each leg is labelled on the arrow with the message that carries it (a small blue monospace chip: **pacs.008** from stop 1 to 2, **pacs.009** from 2 to 3), and under each stop the role (uppercase label), bank name (13.5px/600), BIC chip + reference / role / account, and the address on one line (cut with "…", full text on hover); **Standard settlement instructions** (Landmark) — our SSI and the counterparty's, then the instruction to the correspondent as a purple-50 quote block with a quote mark.
    - *Terms:* **Key terms** — four metric boxes (same compact style; Rate purple, Tenor or counter amount blue, Interest or day count green, Maturity amber) + the other terms as faint boxes; **Narrative** (Quote, blue) — the sentence, then "Sender to receiver information" as a dark monospace code strip; **Deal exposure** (Scale, green) — one 10px bar (settled green, this service purple, the rest grey) and a four-item legend (deal amount, this service, settled to date, remaining balance).
    - *Documents & Settlement:* **Document checks** (FileCheck2, green; Verified/Pending pill) — six check rows in two columns, green tick or amber clock + label + detail; **Settlement statement** (currency chip) — gross, less withholding tax (red "−"), **Net amount** row highlighted purple, and charges debited separately as a muted line.
    - *Charges & Valuation:* **Fees and charges** (Receipt, amber; "n items") — a contained table (faint border, rounded, grey header band; Fee item left, **Amount centred** and semi-bold, Status right; row hover; Total in a purple-50 band) and a faint strip "# Charge account … · Borne by …"; commission (0.05%) only on services that move money (booking, settlement, receive leg, funding, maturity, liquidations), every service has its channel's processing fee and 7.5% VAT; **Currency valuation** (Repeat, blue; no chip) — Base (purple tile) → rate → USD equivalent → rate → NGN equivalent.
    Reverse Deal is in **Manage service ▾**. Charges show the ISO 20022 code **SHAR** for shared (the counterparty SSI and "Borne by").
  - **Settlement:** four **open/close sections** (`AccordionCard`, 12px apart): each a white card whose header is a 32px pastel icon tile, the title (15px/700) and a one-line summary that shows even when closed, a chevron in a small grey square (purple when open, turns 180°), and optional buttons that don't toggle; the body slides open. **Settlement instruction** (Landmark, blue; "method · SSI ref."; the only one open to start) — the instruction fields as faint boxes; **Settlement legs** (purple; "n legs · n open"; closed) — leg (+ ref.), value date, Pay/Receive badge, amount, account, status; **Charges** (Receipt, amber; "n items · total CCY …"; closed — was its own tab) — charge (+ type · basis), rate, amount, borne by, GL account (+ date), status, Total row; **Liquidation** (Ban, red; "n executed · n quotes"; closed; the **Liquidate** button sits in a small strip at the top right of the table, inside the section — not on its header; an executed FX liquidation shows no accrued interest and its net proceeds = amount) — executed liquidations plus early-liquidation quotes.
  - **Messaging** (was Swift Message): SWIFT messages and e-mails together, oldest first. Columns: message (a label chip — purple "MTxxx" with a send icon for SWIFT, blue "E-mail" with a mail icon for mail — + direction Outgoing / Incoming / Internal), description (+ subject for mail), reference / party (:20: + BIC for SWIFT; address + attachment count for mail), date & time, status (Sent, Matched, Received, Delivered, Pending), and a soft eye button (30px, radius 8, purple-50 fill, purple-600 eye, purple-100 on hover). SWIFT: MT300/202/910/950 for FX, MT320/202/910/950 for money market, MT541/545/202/535/950 for securities — plus, for every deal, the ISO 20022 **pacs.008** (customer credit transfer – pay leg; sends with its **pacs.009 COV** cover through the correspondent) and **pacs.009** (bank transfer – cover via correspondent) on the settlement date. The MTs stay until the full mapping document lands. The Settlement instruction also lists **Payment Messages** (FX: pacs.008 · pacs.009 (COV) · MT202; MM: pacs.008 · pacs.009 · MT202; securities: pacs.009 · MT541 / MT545). Mail: deal confirmation to counterparty, the counterparty's confirmation reply, settlement advice, deal ticket to back office (internal). A row or its eye opens the **message slide-out** from the right (`MessageDrawer`, same frame as the service slide-out: `Drawer className="svc-drawer msg-drawer"`, `min(1080px, 94vw)` (the same width as the service slide-out), canvas-grey body, view only). Header: title (the MT type · description, or the e-mail subject); subtitle = the SWIFT / E-mail label chip, category · direction · deal ref., status pill. First a **route strip** — one slim card (12px × 16px padding, faint border, white with a soft purple tint at the sender's end and a soft blue tint at the receiver's): the sender on the left (solid purple 32px initials badge with a white ring, 10px uppercase "SENDER"/"FROM", name, BIC or address), the receiver mirrored on the right (solid blue badge, right-aligned, Cc under it for mail), joined by a thin purple → blue line with a purple dot at the start, a white pill with the channel ("E-mail" or "MT300 · SWIFTNet FIN") riding on it and a blue arrow at the receiver's end; long text ends in "…"; on narrow screens the two stack. Then white sections with pastel icon tiles — **no Message details / E-mail details box** (removed 24 Nov 2026, so the message itself comes straight under the route). **SWIFT** (`SwiftView`): two cards side by side (1fr | 1.15fr; stacked under 1000px). Left **In plain language** (FileText, blue): label (130px, 13px grey) / value (13.5px/500) rows with an optional grey line under the value — pacs: From (+ account), To (+ address), Their account, Their bank, Through (correspondent), **Amount** (20px/700), For (+ description), Charges "Shared (SHAR)", Value date, Reference, UETR; MT: Amount, then each field by its plain name with the value made readable (yyyymmdd → date, USD2000000,00 → USD 2,000,000.00, 1452,7500 → 1452.7500), UETR last; references and UETR in monospace. Right **What will be sent — ISO 20022** (or — SWIFT FIN) (Code2, purple): a row of **pill chips**, one per message that goes out — on every SWIFT message, MT ones included (the full ISO 20022 / CBPR+ set built from the deal by `isoRaws` in `src/data/isoMessages.js`): **pacs.008.001.08** · **pacs.009.001.08 (COV)** · **pacs.002.001.10 (Status)** (three chips; `isoExtras` keeps pacs.009, head.001 and camt.054 for later); the chip matching the message's own type comes first and is selected. The chips sit on **one line** (no wrapping; more than fit scroll sideways). Pills are compact: 999px-round, 3px × 11px, 12px/500, white with a faint border; hover purple border and text; the chosen one filled purple-700 with white 600 text. The chosen message shows below as code (`Code`): a **dark editor** (deep navy #0d1526, border #1e2a44, radius 12) with a sticky darker line-number gutter (#0b1222, numbers #4b5b7c, hairline on its right), 12.5px monospace at line-height 1.75, indentation kept, no wrapping, a row highlight on hover, and syntax colour — tag names lilac #c4a7ff, attribute names sky #7dd3fc, attribute values green #86efac, element values amber #fbbf77, brackets slate #64748b; MT field tags lilac. The XML is complete (group header, payment ids and UETR, payment type, amounts, settlement times, charges, agents with addresses, intermediary, debtor / creditor with address, id and contact, accounts, purpose, CBN regulatory reporting, remittance), so a pacs.008 runs to ~170 lines and scrolls inside the box both ways (keyboard-focusable). Both cards are the same height (the code box at least 440px). The heading says ISO 20022 for MX chips. Message shape: `plain` rows [label, value, sub?, look] and `raws` [{ label, body }] (optional; otherwise derived from `fields` and `body`). Or **E-mail** — the e-mail as a good mail client shows it (`MailView`): a card (radius 16, soft shadow) whose head has a faint purple-50 wash, the subject (18px/700) and tags (direction and topic — Confirmation / Settlement / Deal ticket — plus "n messages" in purple when it is part of a thread). Below, the **thread**: earlier e-mails on the same subject (ignoring "RE:") come first as folded rows (small avatar, sender, a one-line snippet, time; click to open), the e-mail you opened is open. An open message: 40px initials avatar (purple gradient for us, blue for the counterparty, with a soft ring), **sender** and address, "to" / "cc" recipients as grey chips, and on the right the date · time with "how long ago" under it; the body indented under the sender in a 680px reading column (14px, line-height 1.75) with deal references as purple chips, amounts in bold, dates formatted, a block of "Label: value" lines as a zebra facts table, and the closing block as a signature (the sign-off line plain, the name lines in a small faint card); attachments as cards with a tiny page preview (three text lines and a type badge on its corner — PDF red, DOCX blue, XLSX/CSV green), the file name and "PDF document · size"; **Delivery** — one faint row per step (green tick or amber clock, step + detail, date · time · who on the right). The old centred message dialog was removed.
  - **Cashflow:** terms card in the standard four-per-row grid (charge & settlement account, start/end date, tenor, rate, day count, interest or counter amount — two rows) above the schedule: date, cashflow, In/Out badge, amount, running net, status (Settled / Projected).
  - **Revaluation** (rebuilt 2 Dec 2026 as SCR-02 Valuation of the Revaluation BRD, §18H.000): the deal's snapshots from the end-of-day revaluation run — *Valuation on* with the date and version pickers, fair value, level, carrying amount, difference, PV01, method, flags and inputs; the deal's share of its position (securities); Revaluation by Accounting Book with the journal; Valuation History. `?tab=Revaluation` on the deal's address opens the page on this tab (the monitor's View Deal uses it). A deal that is not open shows *Not revalued*. The old MTM table (`revaluations()` in `dealTabs.js`) is gone.
  - **Balance:** as of, event, movement, principal, accrued interest, book value — booked, settled, month-end accruals, liquidations/maturity, current balance.
  - **Documents** (renamed from External Doc. 24 Nov 2026; `dealDocuments` in `dealTabs.js`): the deal's document repository — what the product requires and what is on file. Columns: **S/N** · **Document Type** (uppercase type, 12.5px/600, may wrap to two lines; what it is on one grey line under it, cut with "…", full text on hover) · **Reference** (— when none) · **Service** (a small blue chip with the service name — Booking, Confirmation, Settlement, Funding, Amend, Maturity — and its code under it, e.g. BKG/001) · **Requirement** (Mandatory in a grey chip / Optional as plain grey text) · **Issue Date** · **File / Status** (file name cut with "…", then a green dot "Attached" or a grey dot "Not attached"; italic "No file attached") · **Action** (row-action ⋮ menu: **View**, **Download** — disabled with "No file attached" when there is none). A row click also opens View. The list depends on the product: FX — Deal Ticket, Counterparty Confirmation, Settlement Instruction Letter, Form M / Purpose of Payment (mandatory), Nostro Funding Advice, Amendment Request (optional, not attached); Money market — Deal Ticket, Placement Confirmation, Term Sheet, Credit Approval Memo (mandatory), Maturity Instruction (not attached), Board Resolution (optional); Securities, bonds and funds — Deal Ticket, Contract Note, CSCS Trade Confirmation, Custodian Settlement Advice (mandatory), Allotment Letter (optional, not attached). Documents linked on the deal form follow as optional links.
    **View** opens the **document slide-out** (`DocumentDrawer`, right, `min(760px, 94vw)`, white body). Header: a purple-50 file icon tile and the type; under it the reference, the Requirement chip and the green "Attached" chip; footer **Close** · **Download**. Body: **DOCUMENT INFORMATION** (11.5px uppercase grey label) — one faint grey box, three columns: Document Type, Reference, Requirement, Issue Date, Attachment Status, File Name, Issuing Party, Service, Document Source. **DOCUMENT PREVIEW** with "File size: 1.2 MB" and an **Expand** button on the right — the document as paper on a grey mat (`DocPaper`): the issuer's letterhead (name + division / address), Ref and Date on the right, a tilted green double-ruled stamp "ORIGINAL · RECEIVED · date" beside the title, the centred underlined title and "Relating to deal …", a two-party box (Counterparty / Our bank), a terms box (heading, the deal's amounts, rate, dates in two columns, and a short paragraph), and a footer "Issued by …" with a handwritten-style signature over "Authorised Signatory". **Expand** shows the same paper large in an xl pop-up. **Download** (drawer footer or the row menu) saves the paper as a standalone .html file named after the document (the app has no PDF library). A document without a file shows a dashed "No file attached" panel and Download is disabled; a linked document shows its link.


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

`useWideLayout({ showInV2 })` in `components/LayoutToggle.jsx`. Every create page starts stacked (15 Dec 2026), Deals and the batch upload included; those two show the icon in every app version.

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
| Front office tools: data and figures (positions, P&L, ladder, blotter rows, rate sheets, settings) | `src/data/frontOffice.js` |
| Front office tools: the eight screens | `src/pages/FrontOfficePages.jsx` + `.css` |
| Dealing Tools fold-out (menu sections) | `src/config/dealingTools.js` |
| Deal families: tabs, product set-ups, SSIs, securities, instruments, charges | `src/config/dealFamilies.js` |
| Deal families: every field of every tab | `src/config/dealFamilyFields.js` |
| Deal families: figures, cash flows, collateral, messages, checks, samples | `src/data/dealMath.js` |
| Deal families: tab content and pop-ups | `src/components/DealFamilyTabs.jsx` + `.css`, `src/components/DealFamilyDialogs.jsx` |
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


### 18C.4 Front office tools (Operation, 20 Nov 2026)

Built from **EGORA-BRD-FOT-001 v1.0** (Front Office On-screen Tools) in Egora's design, under **Operation › Dealing Tools** (a fold-out after Deals). **Layout of every screen (reworked 20 Nov 2026):** PageHeader with at most one or two actions → the standard **FactCards** row (icon tiles in the fact-card tones; five to a row on these screens via `.fo-page .fact-cards { repeat(auto-fit, minmax(200px, 1fr)) }`; no pastel tiles) → one **Panel** holding the grid, whose header carries the screen's own tools on the right: **Filters ▾** (a FilterSelect-styled button with a purple count of active filters; it opens a 340px dropdown, `position: fixed` and zoom-aware, with one labelled field per row and **Reset** / **Done** at the foot), then icon buttons Expand all, Collapse all and Export → a one-line grey status line with the context (entity, start level, date, what is included). Column headers carry short tooltips (what Unrealised, Gap, Encumbered, Available mean). No desktop window, numbered markers or hint strips (§2.14); trees are compact tables with a chevron per level. Code: `data/frontOffice.js` (books and desks, settings store, the example day, blotter rows, FX position engine, securities, money market ladder, dealer P&L, rate board, rate sheets store, My Work tasks), `pages/FrontOfficePages.jsx` + `.css`. The screens **read and display only**; they never change a deal or a position. The Liquidity Cash Flow Blotter (SCR-07, 07A) is **not built** (not asked for).

**Shared data.** Legal entity **MERISTEM**; desks **DESK_FX** (books FX_DESK_01, FX_DESK_03), **DESK_MM** (MM_DESK_01), **DESK_FI** (DEBT_FVTPL_01, DEBT_FVOCI_01, DEBT_AC_01); FX_DESK_02 is Inactive. Business date = `BUSINESS_DATE` (today, back to Friday at weekends). The signed-in user starts at **Bank** level (Treasurer); dealers are Chinedu Okafor and Sarah Ojomo, Chief Dealer Femi Adewale. The document's example day is added to the **deals store** as real deals (`dealsStore.seedDeals`), so Open Deal works and the screens agree with Deals: FXS2026/0000123 Buy USD 2,000,000.00 @ 1,452.7500 (Verified, Instructed), FXS2026/0000122 Sell 1,500,000.00 @ 1,453.1000 (Verified, Matched), FXS2026/0000125 Buy 1,000,000.00 @ 1,451.2000 (Captured, in the workflow), MMP2026/0000087 placement NGN 5,000,000,000.00 @ 27.50% (Confirmed, Settled), BND2026/0000045 bond buy (Returned). Opening positions come from snapshot SNP-000975; closing rates USD 1,452.0000, EUR 1,669.0000, GBP 1,903.0000; prior close USD 1,449.5000. Position limits per level and currency come from the Limits engine (sample); use at or above **60%** is amber (FOT-006), above 100% red (FOT-007), with the message as the pill's tooltip. Pills: `fo-use` (green / amber / red / grey "No limit").

#### 4.1 Dealer (`/operation/dealer`, SCR-01; named "Dealer" on request)
Header actions: a Badge "Dealing open · cut-off 16:00" (or Closed), **Books** filter (All my books (6) or one), Open Blotter, **New Deal ▾**. FactCards: Deals today, Provisional (Captured), Returned for correction, Highest limit use ("65.00% · FX_DESK_01"), Today P&L (NGN). Two columns: **My Positions** panel (book, position, amount, limit-use pill; "FX Position" link) on the left; on the right **Alerts** (each row: a fact-card icon tile — red returned, amber limit or stale rate, blue waiting approval —, a title over a grey line, the time; click opens the screen) and **Rates** (USD, EUR, GBP against NGN: bid, ask, change; "Rate Board" link). The business date is in the top bar, so it is not repeated.

#### 4.2 Deal Blotter (`/operation/deal-blotter`, SCR-02 and 02A)
Header: **Save View**. The table's own toolbar (TableToolbar) shows only **Search deal ID** (ignores every other filter and the dates, setting 5), **Book**, **Status** (default "All except Cancelled"), the **date range** (labelled by the date type) and **Filters ▾** holding the rest: View (My books: today (default) + saved views), Quick range (Today · Last 7 days · Last 30 days), Date type (Trade / Value / Maturity; default by role), Deal type, Settlement status, Counterparty (alone, it widens the dates to the maximum range), Dealer (All dealers on my books / Me / one), As-of (Live or one of the last ten business days, "(saved at close)"); then Clear and the Export icon (CSV of the rows and columns shown, with a filters line; over 100,000 rows FOT-017). The grid lists **every deal in the deals store** (DataTable, 10 a page, click opens the deal): Deal ID, Trade Date, Value Date, Product, Book, Counterparty, Dealer, Side, Ccy, Amount, Rate / Price, **Deal Status** and **Settlement Status** pills; no totals or P&L; "Showing N deals · Trading book: …" under it. Deal status maps the store: in the workflow → Captured, Rejected → Returned, Inactive → Cancelled, Matured / Liquidated → Settled, Activated → Confirmed (Settled once its value date has passed); Captured and Returned have the tooltip "Provisional". Callouts: As-of "Saved blotter of {date} — Read-only, as at that day's close. (FOT-022)"; Inactive book FOT-018; range longer than the setting FOT-001; from after to FOT-002; no rows FOT-003. **Save Blotter View** pop-up: View Name* (unique per owner, FOT-016), Filters Saved (read-only), Date Rule (Business date only / Rolling from business date + days back and forward / Fixed dates), Columns*, Sort, "Open this view when I open the blotter", "DESK_FX can use this view". Views store filters and columns only (kept in the browser); one shared desk view is seeded ("FX desk: value date this week").

#### 4.3 FX Position (`/operation/fx-position`, SCR-03, section 9.1)
Header: Refresh. FactCards: one per currency ("USD position — Long 8,500,000.00", "GBP position — Short 400,000.00", short in red), Unrealised (NGN), Today P&L (NGN). Panel "Positions by bank, desk, book and deal" with Filters (Currency; Include Captured deals (not yet verified), default from setting 6), Expand, Collapse, Export. Tree per currency: **USD · MERISTEM (Bank) ▸ DESK_FX ▸ book ▸ Opening, SNP-000975 and today's deals** (latest 20 in place; more shows "View all N deals in the blotter"). Columns: Position, Average rate (weighted; above book level weighted by cost), Revaluation rate, Unrealised (NGN) = position × (revaluation − average), Today P&L (NGN) (by line: buy amount × (close − rate), sell amount × (rate − close), opening × (close − prior close)), Position limit, Use (deal rows show the deal's status pill). Positive figures green, negative red. Weighted-average rule: a buy adding to a long sets a new average; a sell realises amount × (rate − average before); a flip realises the closed part and opens the rest at the deal rate. Today's FX deals in the deals store (pair against NGN, not cancelled) feed the position live, so a newly booked spot deal moves FX_DESK_01. Example: bank USD 8,500,000.00 @ 1,448.3387 (17.00%); FX_DESK_01 6,500,000.00 @ 1,447.8275, unrealised 27,121,428.57, today 13,450,000.00, 65.00%; FX_DESK_03 2,000,000.00 (40.00%); EUR 750,000.00, GBP −400,000.00. Untick Captured: FX_DESK_01 5,500,000.00 @ 1,447.2143, unrealised 26,321,428.57. Status line: rates time, last deal event, refresh time.

#### 4.4 Securities Position (`/operation/securities-position`, SCR-04, section 9.5)
FactCards: Holding cost, Market value, Unrealised, Encumbered nominal, Available nominal. Panel tools: Search ISIN or issue, Filters (Classification), Expand, Collapse, Export. Tree **DESK_FI ▸ book ▸ issue ▸ purchases and encumbrances**. Issue columns: Class, Nominal, Avg cost price, Holding cost = nominal × cost ÷ 100, Market price, Market value, Unrealised = value − cost, Encumbered (live repos and collateral pledges), **Available** = nominal − encumbered (green; amber at 0; red below 0 with FOT-015). Desk and book rows show cost, value and unrealised only (no nominal). Encumbrance lines read in amber ("RP2026/0000031 Repo, ACCESS, to 25 Nov 2026"). AC unrealised has the tooltip "Not recognised". Example: FGN MAR 2031 500,000,000.00, avg 98.5000, cost 492,500,000.00, unrealised 3,000,000.00, available 300,000,000.00; DESK_FI cost 1,752,300,000.00, value 1,755,000,000.00.

#### 4.5 Money Market Position (`/operation/money-market-position`, SCR-05, section 9.3)
FactCards: Placed, Taken, Net lent, Overnight gap, Live deals. Panel tools: Filters (Level: Bank / DESK_MM / MM_DESK_01; Currency NGN or USD), Export. Ladder by **remaining days** into the buckets of setting 15 (O/N 1 day; 1W to 7; 1M to 31; 3M to 92; 6M to 183; 1Y to 366; >1Y): Placements, Takings, Gap, Cumulative gap, Avg rate placed, Avg rate taken (weighted by principal). Repo counts as taking, reverse repo as placement, call deals go in O/N. A bucket opens to its deals ("MMP2026/0000071 Taking, ZENITH, to 14 Dec 2026 · 24 days left"). A Total row: 12,500,000,000.00 placed, 9,500,000,000.00 taken, net 3,000,000,000.00 (9 live NGN deals).

#### 4.6 Dealer P&L (`/operation/dealer-pnl`, SCR-06, section 9.2)
Panel tools: Filters (Asset class: FX, Money market, Debt, All; Period: Today, Month to date, Year to date), Expand, Collapse, Export. FactCards for the **selected row** (click any bank, desk or book row; it turns lavender with a purple bar): Dealer P&L, Realised, Change in unrealised, Fees and charges, Accounting P&L (IFRS). Tree **MERISTEM (Bank) ▸ desk ▸ book ▸ Carried position (book) and each dealer ▸ deal**: Realised, Change in unrealised, Carry, (Debt and All add Day-one and Price movement), Fees, Dealer P&L; dealer and deal rows show the P&L by line only. Month and year to date add an "Earlier this period" line per book. **Reconciliation** panel: Dealer P&L, Accounting P&L, Explained (OCI and AC not recognised, when any), Unexplained (green at 0.00; otherwise red with FOT-012). Example (FX, Today): bank 18,450,000.00 = realised 8,828,571.43 + change in unrealised 9,621,428.57; FX_DESK_01 13,450,000.00 (carried 12,500,000.00, Chinedu Okafor −700,000.00, Sarah Ojomo 1,650,000.00).

#### 4.7 Rate Board (`/operation/rate-board`, SCR-08 and 08A)
Tabs **Rate Board** | **Customer Rate Sheet** (with the count of sheets waiting). Rate Board: panel "Market rates" with Filters (Group); the status line says the source and the stale threshold; table Instrument, Bid, Ask, Mid, Change (green / red), Time (entity time zone), Status **Live** or **Stale** (older than setting 7; tooltip FOT-005). Customer Rate Sheet: the sheets on the left (ID, version, group · status; **+ New**), the sheet on the right: actions by status — Draft: **Save** (a new version) and **Submit**; Pending Approval: **Return** and **Approve** (disabled for the maker, FOT-014); Approved: **Publish**; Published: **Withdraw**; any other: **Copy to New**; always **Export**. Fields: Sheet ID (version), Customer Group* (with its spread range), Board Rates At, Status, Valid From*, Valid To* (after From; at most setting 9 hours, FOT-010), Channels*; Customer Rates table (pair, board bid and ask, spreads we buy / we sell — editable in Draft —, customer sells to us = bid − spread, customer buys from us = ask + spread); a spread outside the group's range follows setting 10 (warn, warn and require a **Reason**, or block; FOT-009). A published sheet past Valid To reads **Expired** (FOT-011). Versions table (version, what, by, when). Seeded: CRS-000045 v3 CORP_TIER_1 Pending Approval by Chinedu Okafor; CRS-000044 RETAIL published yesterday (Expired). Sheets waiting for approval appear in **Home › My Work** (Review opens the sheet).

#### 4.8 Configuration › Front Office Tools (`/configuration/front-office-tools`, SCR-09) — taken off the menu and routes 30 Nov 2026; the page code is kept and the settings' values still drive Dealing Tools
View page with **Edit** (in place). Card "MERISTEM" + status pill, four groups: **Blotters** (Default date, Default date type by role — Dealer / Back Office / Middle Office, Default books, Maximum date range 1–3,660, Deal ID search ignores dates, Show provisional deals), **Rates** (Stale rate threshold, Approval before publish, Maximum validity, Spread outside range), **Liquidity Office** (Unplanned flow approval, Approval threshold (NGN equiv.), Cash blotter range — kept for the cash flow blotter), **Saved Blotters and Money Market** (Retention 1–20 years, Tenor buckets). Edit shows the same groups as fields (two per row); **Submit for approval** (FOT-013) — the change applies from the **next business date** after a second user approves; a warning callout shows the change (old → new) with Withdraw (maker) or Reject / Approve (another user; FOT-014). History table (when, what, by, changes). The change also appears in Home › My Work. The settings drive the screens: date type, range, ID search, provisional default, stale threshold, rate sheet approval, validity, spread rule and buckets.

## 18C2. Operation → Posting (14 Dec 2026, Egora Posting Module Build Spec)

Built from *Egora_Posting_Module_Build_Spec.md* (14 Dec 2026), which is the full spec: structure, rules, messages (PST-001…PST-010) and the 21 acceptance tests. This section records where it lives in Egora and the choices made where the spec and the app met.

* **Menu:** **Posting** is its own sidebar module (15 Dec 2026; it was a fold-out under Operation until then), placed right after Operation, icon `FileStack`; its five pages are the sub-menu, in order: **Events** · **Posting rules** · **Journals** · **GL hand-off** · **Exceptions**. Operation keeps Deals, Dealing Tools, Processing Cycle and Accruals. Badges: events, rules and journals waiting for approval (amber); Exceptions open (red, `badgeTone: 'red'`). There is no GL accounts page. Base `/posting` (`POSTING_BASE`; old `/operation/posting/…` links redirect there) opens on Events (renamed from "Posting events" 14 Dec 2026; field labels say "Event" too). The four list pages head their table with "All events" / "All posting rules" / "All journals" / "All exceptions", no count chip, and a ? tooltip holding what the page is (Panel `help`). Breadcrumb `Home › Posting › <page> › <record>`.
* **Addresses:** `/events`, `/events/new`, `/events/:key`; `/rules`, `/rules/new`, `/rules/:id?v=2.0`, `/rules/:id/edit?v=&step=`; `/journals`, `/journals/new`, `/journals/:id`; `/handoff` (`?create=1` opens Create batch), `/handoff/:id`; `/exceptions` (`?open=JNL-…` opens the slide-in).
* **Who acts:** the signed-in user (top bar, Pamela Ogochukwu, accounts officer). There is no user switch on the pages: `?as=approver` on a record's address acts as Femi Adeyemi (financial controller). The *Sent for approval* pop-up offers **Review as approver**, and the maker's review panel shows PST-004 with the same link.
* **Lists** (S/N, ⋯ menu with View, Filter panel, primary button top right of the table): as spec §7.1, §8.1, §10.1, §11.2, §12.1, with the spec's page descriptions behind the panel's ? (Panel `help`). Journals has a tick box on **every** row (14 Dec 2026: no row without one) and **Add to hand-off batch (n)**, which counts and sends only the Ready journals among those ticked. The Journals table has no Posting rule column (14 Dec 2026); the rule shows on the journal's view, when there is one. Columns: Journal ID, Value date, Deal, Event, Debit total, Status.
* **Create pages** open filled in: New event (since 16 Dec 2026 a pop-up modal from the Events list, not a page; /posting/events/new opens the list with it open. Fields, two to a row: Product\*, Services\* (a multi-select of what that product does: Amend, Adjust, Cancel, Liquidate, Revaluate, Confirm, New deal, plus per-product ones such as Rollover, Coupon payment, Redemption; `servicesFor`), Event name\*, Event key (read-only, made by `keyFrom` from the product and the name), Module\*, Reference (greyed: "Generated when the event is created", EVT/yyyy/nnnn), Description. No category, event property, retroactivity or named amounts on screen; the engine keeps defaults for them) and New manual journal (Journal, then the Entry lines add-row table with a running Debit total · Credit total · Difference). Their sections have no +/− fold (`fold={false}`).
* **New posting rule** is the standard stepper form (`SetupLayout`, as Products): the Setup menu on the left lists six steps (**Event and details · Entries · Release · Duplicates and notifications · Simulate · Submit**; the spec's Event and Details steps are one) with done/total counts and the gauge; Back · Next on the left of the footer, Cancel · Save as draft · Submit for approval on the right (Submit live only on Submit). Going forward checks every step on the way and saves the draft, so drafts and returned rules reopen with **Continue editing**; problems show in a red callout above the form. The header carries Draft, the rule ID and version on the title line.
  * **Event and details** (16 Dec 2026): first a *Rule details* row of three: Rule name · Source reference (a drop-down: Policy or Circular) · Effective from. Then *Event*: the active events as a grid of cards (`.pst-evpick`, auto-fill, about 250px wide). Each card shows the product with the service chips beside it, the event name in bold and a two-line description. The chosen card is purple-tinted with a "Selected" chip. A new version locks its event (the other cards are dimmed). An amber line follows if the event already has an active rule. The grid carries `.fl-solo`, so the two-column layout never pairs it with another section. Changing the event keeps a typed name, source and date.
  * **Entries:** the grey dotted board (as the Business Rule workspace) holding one white table per transaction group. The title line reads **Entries**, a tag (balanced / n groups out of balance) and, on the right, **View balance check**.
    * Each group has a header line (**Group X** tag, entries, balanced / out of balance) and column heads D/C · Resolved by · Account / mapping · Amount · % · Narration. Each entry is one line: **D/C** drop-down (D / C), **Resolved by** drop-down (Settlement nostro, Product mapping, Named GL account, Suspense), the account or mapping drop-down (nostro and suspense show as read-only text), **Amount** drop-down listing the event's named amounts by label (e.g. Principal, Interest of the day), %, narration and × to remove.
    * The groups take the place of the spec's per-row Group column: dashed **+ Debit / credit pair** and **+ Single entry** sit under each table, and **+ Transaction group X** under the last.
    * **+ Single entry** adds exactly one entry (the user's call, 14 Dec 2026, over spec §8.3.1 and acceptance test 8). On an out-of-balance group it is the entry that balances it; otherwise it is a plain debit.
    * **View balance check** opens the balance check in a slide-in from the right: *Against the sample event <ref>.*, then one table, Group · Debits · Credits · Result (balanced, or out of balance by …), one row per group. The footer has Close and **Balance it for me** (live only when a group is out).
  * **Release:** per group, Release mode as a drop-down (since 16 Dec 2026; SYNC · ASYNC · DEFERRED · MANUAL, each with what it means) beside Wait time (SYNC only), then Auto-retries · Release only after · Funds check; *Across groups*: Order · If a group does not post · After the cut-off as drop-downs (tried here first instead of segmented controls, which read as tabs).
  * **Duplicates and notifications:** Business-duplicate action as a drop-down, Window (off for Allow), Match on (read-only); notifications as one row per moment (When posted / rejected / unknown / held) of on/off chips.
  * **Simulate:** reference and one box per named amount (grouped digits), **Simulate** button (Enter in any box runs it). Pressing it shows the result table loading for a moment (spinner, column heads, shimmer rows; the button reads *Simulating…*), then the result: the generated groups and findings, or a note when the inputs changed since the last run. Next is blocked until it has run on the current inputs.
  * **Submit:** the read-only summary.
* **View pages:**
  * **Posting event** and **Journal** use the standard record layout: a searchable list of the records on the left, the record on the right (RecordHero, four FactCards, for an event, Event details as a two-column KvTable (Product, Services, Event name, Event key, Module, Reference, Defined by, Status, Description; since 16 Dec 2026), then *Posting rules for this event*; for a journal, a DetailSection of the facts four per row; or the journal's Entry lines). A journal shows only the fields it has (no empty boxes). Editing a posting event is in place on its view (key read-only).
  * **Posting rule** is laid out like the Business Rule summary: key and version chips and the event link under the title, FactCards, then *About this rule* (label | value rows) and *Entries* (the groups on the canvas, read-only) and *Journals raised* in the main column; Versions, Release (a card per group with its mode) and Duplicates and notifications in a 320px side column.
  * All three have the **activity icon** after the actions (`RecordActivity`), opening the record's history. Waiting approval shows the standard approval banner (amber, Send icon): the maker sees PST-004 with **Withdraw** and a *Review as approver* link; the approver sees **Return** / **Reject** and **Approve**. Exceptions and Create batch are slide-ins from the right (`Drawer`); the GL hand-off batch page and Exceptions are unchanged.
* **Engine** (`src/data/posting/engine.js`): spec §8.5 `generate`, resolvers (§5.2), findings, the Entries-step helpers (+ Debit / credit pair, + Single entry, Balance it for me: balancing is by named amount and %, so a balanced group balances for any amounts), event and manual-journal checks. One journal per transaction group.
* **Hand-off:** Create batch → `Created` (journals `In batch`) → Send → `Sent`; the general ledger's answer comes back about 1.5 s later: each journal `Posted` with a ledger reference `CB000…`, or `Failed` when a line's account is closed (PST-006). A posted reversal makes its original `Reversed`.
* **Held in suspense → Resolve:** pick the active rule for the event; the correction is debit Suspense, credit the rule's non-cash accounts (for `bond.sell`: Investment securities – FVOCI 1,000,000,000.00 and Interest receivable 12,500,000.00). Approving the correction releases the held journal to `Ready` too, so both post together and the amount leaves suspense.
* **Retry** rebuilds a failed automatic journal's lines from the event's current active rule, so a new rule version naming an open account fixes JNL-000515.
* **Where it differs from the spec, and why:**
  * The business date is the top bar's (today), not 03/12/2026: new rules are effective, and new batches dated, from it. Seeded records keep the spec's dates.
  * Seeded automatic journals run JNL-000470 to JNL-000517 (spec: from 481): the three earlier batches hold 42 journals (17 + 11 + 14).
  * GLB-20261202's refusal of JNL-000515 is dated 02/12/2026 19:05, with the batch.
  * Dates show as dd/mm/yyyy, as in the spec. The look follows Egora's theme (font and purple), not the prototype's Urbanist palette.
  * Closed accounting period (PST-008): any value date before the first day of the business-date month.
  * Not built because nothing in Egora triggers them yet: raising events from deal steps and the end-of-day hand-off batch. The engine is ready for both, and the seeds are made by it.
* **Files:** `src/data/posting/` (`reference.js`, `engine.js`, `seed.js`, `store.js`), `src/config/posting.js`, `src/hooks/usePostingCrumbs.js`, `src/pages/PostingRoutes.jsx`, `PostingBits.jsx` + `Posting.css` (shared), `PostingEventPages.jsx`, `PostingRulePages.jsx`, `PostingJournalPages.jsx`, `PostingHandoffPages.jsx`, `PostingExceptionsPage.jsx` (each with its own CSS: `pst-ev-`, `pst-rl-`, `pst-jn-`, `pst-ho-`, `pst-ex-`).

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
| 3 | **Transformation Rules** | `/business-process/transformation-rules` | Field mappings that reshape deal data (e.g. into a SWIFT message) |
| 4 | **Integrations** | `/business-process/integrations` | Three tabs: APIs · Events · Connections |
| 5 | **Checklist Items** | `/business-process/checklist-items` | Checks a person, a rule or an API must pass at a step |
| 6 | **AI Skills** | `/business-process/ai-skills` | Two tabs: AI skills · AI agents |
| 7 | **Templates** | `/business-process/templates` | Two tabs: Starting points · Reusable steps |
| 8 | **Workflow History** | `/business-process/workflow-history` | Every run and every batch (Mode filter: Single / Batch) |

Visiting `/business-process` redirects to Workflows. Breadcrumbs follow the menu (`Home › Business Process › Queues › Treasury input queue`).

The pages are added to the **Authorities** list automatically (`sidebar.<page>` codes), so a system role can be given access to them (see the Administration document).


### 18G.2 Routes

| Route | Screen |
|---|---|
| `/business-process/workflows` | Workflows: the product grid (`?tab=setup` for Setup changes) |
| `/business-process/workflows/products/:productId` | A product's workflows, one row per action (`?create=<action>` opens Create workflow) |
| `/business-process/workflows/records/:recordTypeId` | A setup record type's workflows (same page) |
| `/business-process/workflows/new` | Old address: opens the product's page with Create workflow (`?product=…&action=…`, `?kind=setup&record=…`) |
| `/business-process/workflows/:id` | Workflow view page (history, runs, library items) |
| `/business-process/workflows/:id/design` | The builder |
| `/business-process/queues` · `/new` · `/:id` | Queues list · create · view |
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

- **Product workflows** are for deals. **Every product of the deal catalogue (27) carries workflows**, grouped by the catalogue's six categories (`WORKFLOW_CATEGORIES` / `WORKFLOW_PRODUCTS` in `config/businessProcess.js`, each product with a reference prefix and a one-line `about`): **Foreign Exchange** (Spot, Outright Forwards, Swap, Non Deliverables Forwards, Non Deliverables Swap) · **Fixed Income** (Zero Coupon Bonds, Bonds, Promissory Notes, Collateral Management) · **Money Market** (Deposit / Placement / Taking, Lending, Call Account Trade, Call Deposit, Repurchase Agreement) · **Derivatives** (Forward Rate Agreement, Interest Rate Swap, Cross Currency Swap, Total Return Swap, Currency Options, Future, Contract for Difference) · **Funds & Fees** (Funds, Fee, Portfolio, Optimal, Exchange Traded Funds) · **Equity** (Equity). The eight seeded products keep their ids (`spot`, `outright-forwards`, `bonds`, `zero-coupon-bonds`, `deposit`, `repo`, `irs`, `fra`).
- **Actions** (eight, for every product): **Create · Amend · Authorise · Cancel · Inquiry · Manual posting · Settle · Close**.
- **Setup changes** use the same engine for records that are not deals. Three **record types** register what starts a workflow:

| Record type | Area | Actions that start a workflow |
|---|---|---|
| EOD processor | End of day | Upload new version · Retire version · Change settings |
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

#### 4.3 Workflows: the product grid (`/business-process/workflows`, rebuilt 19 Nov 2026)

Built after the Kachasi Business Process spec, in Egora's design (`WorkflowsPage` in `pages/BpWorkflowScreens.jsx`). It reuses the **Business Rules › Use cases** grid (`ucl` classes from `BrUseCases.css`, `brs-tone-*` tones from `BrScreens.css`).

- **Header:** "Workflows" (no subtitle, no button).
- **One panel**, no tab row (the Products / Setup changes tabs were removed on 19 Nov 2026). It shows the products; `?tab=setup` still opens the same grid for the setup record types.
- **Left: categories** — *All products* (count), a rule, then each category with its soft-tone icon tile and count (Foreign Exchange `ArrowLeftRight` tone 1, Fixed Income `Landmark` 2, Money Market `Coins` 3, Derivatives `Sigma` 4, Funds & Fees `PiggyBank` 0, Equity `CandlestickChart` 2). Setup changes group record types by area: End of day (`CalendarClock`), Business Process (`Workflow`), Administration (`UserCog`). Clicking a category shows only it.
- **Right:** search ("Search products, categories or codes…": name, about, prefix, category), then a **section per category** (icon, name, count) holding a **card grid** (`minmax(250px, 1fr)`). Each **card**: the category icon tile, top right **"N of M set up · K drafts"** (set up = published; M = actions not marked Not used; drafts = never-published drafts), the product name, its one-line description (two lines max), and the footer **View workflows →** in the category's tone. Clicking a card opens the product's page. Nothing matches → `SearchX` "Nothing matches / Try other words, or pick All."

#### 4.4 A product's workflows (`/business-process/workflows/products/:productId`, `…/records/:recordTypeId`)

`WorkflowSubjectPage`. One row per action of the product.

- **Header:** back arrow (to the grid, keeping the tab), the product name; right: grey **"N of M set up · K drafts"**, primary **+ Create workflow** (disabled with the tooltip "Every action already has a workflow" when none is free), and a ⋯ menu with **Export to Excel** (`<product>-workflows.xls`).
- **Toolbar:** search "Search actions by name or step (e.g. Create, Limit check, Authorise)…" (matches the action, code and any top-level step name) · **Status: All statuses** filter (Published, Unpublished changes, Draft, Not set up, Not used).
- **Columns:** **Action** (bold, then the workflow's code as a small mono purple chip) · **Steps** (the top-level step names as small grey chips joined by → arrows; more than four shows the first two, "…", the last, then a purple **+N more** counting every step including those inside paths) · **Approval** (from the Authorise steps along the way: *None*, *1 approver, not the maker*, *2 approvers, not the maker*, or a range *1–2 approvers, not the maker* when a Decision path adds more — `approvalRange` in `bpBlocks.js`) · **Status** (`StatusPill`) · **Last Published** (date, or "Live dd/mm/yyyy" while waiting for a go-live date) · ⋮ row menu.
- **Not set up** rows show "No workflow" and a small lavender **+ Create workflow** button; **Not used** rows are muted with "Not used".
- **Row click:** a set-up workflow opens **the builder**; a not-set-up action opens **Create workflow** on that action.
- **Row menu:** Create workflow / Open the builder · View history (the workflow view page, §4.5) · Mark as used · Edit code · Start a run · Copy steps from another product · Save as template · Mark as not used · Discard changes.

#### 4.4a Create workflow (pop-up)

A **md `Modal`**, title **Create workflow**, description "For {product}. You can change every step after it’s created." It opens filled in.

- **Action*** — a select of the actions **without a workflow** (Not used ones read "Create (not used)"); it opens on the clicked action, else the first free one. If none: an info callout "Every action of {product} already has a workflow."
- **Start from** — three option cards (one radio each; the chosen one gets a purple border and lavender wash):
  1. **A starting point** *(recommended)* — "A ready-made shape from Templates, such as maker-checker." When chosen, **Which one**: a **searchable dropdown** (`SearchSelectField`) of active Starting point templates as "CODE · Name (n steps)", preselected **MCQ · Maker checker (3 steps)**.
  2. **Copy another workflow** — "Start from a workflow that already exists, for example Create." When chosen, **Which workflow**: searchable dropdown of every set-up workflow of the same kind ("Spot · Create (11 steps)"), this product's first. The copy also takes its start trigger, messages and workflow-wide event.
  3. **Blank** — "Starts with one capture step. You add the rest."
- Footer **Cancel · + Create**. Create makes a **draft**, counts the template's use, toasts "Draft of {product} › {action} created. Nothing is live until it is published." and opens the builder.
- Starting-point templates added for this (Templates library, all Active): **MCQ** Maker checker (Capture request → Authorise request → Post charges & accounting), **MCLT** Maker checker with limit check (Capture → Counterparty limit check (reusable) → Authorise & release → Post to core banking → Send confirmation), **INPUT-AUTO** Input – auto (Input → Complete → Release), **AUTH** Authorisation (Authorise → Complete), beside the existing **STDCAP** Standard deal capture.
- The old address `/business-process/workflows/new?product=&action=` (and `?kind=setup&record=`) opens the product's page with this pop-up (`?create=<action>`).

#### 4.5 Workflow view page (`/business-process/workflows/:id`)

Reached from the builder's ⋯ **View history** and the row menu's **View history** (breadcrumb `… › {product} › {action} › History`; back goes to the product's page). Master/detail: a searchable list of workflows on the left (name and "code · status"), the workflow on the right. Header: **Open the builder** and a ⋮ menu with the row actions.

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

- **Every change in the builder is kept as the draft at once** (no Save button); the published version keeps running. Opening the builder without changing anything creates no draft.
- **Publish** needs: no designer issues (see §5.3) and a **reason**. The dialog asks *When it goes live*: **As soon as it is published** or **On a date** (the previous version runs until then).
- Every publish adds a history entry: version, date, who, reason, number of changes, a summary and the steps before and after.
- **Runs already started finish on the version they started on** (each run keeps its own copy of the steps).
- Marking an action **Not used** hides it; marking it **used** restores it.

#### 4.7 Start a run (demo)

Row action **Start a run** (published workflows only) opens *Start {Product › Action}*: Deal reference (generated if empty), Counterparty (default "Dangote Industries"), Amount (default 45,000,000), Currency (NGN/USD/EUR/GBP). For workflows with an API or system step a checkbox **Make the first API or system step fail, to see how a failure is handled**. Set-up workflows ask only for the item. Starting opens the new run in Workflow History.


### 18G.5 The workflow designer and its eleven step types

**The builder** (`/business-process/workflows/:id/design`, `WorkflowBuilderPage` in `pages/BpWorkflowScreens.jsx`, pieces in `components/BpBuilder.jsx` + `BpBuilder.css`; rebuilt 19 Nov 2026 after the Kachasi designer). Breadcrumb `Home › Business Process › Workflows › {product} › {action}`.

**Header.** "← Back" (to the product's page) above the title **"{Product} · {Action}"** (21px/700) with a state chip — amber **New draft · never published**, amber **Unpublished changes**, or green **Published vN** — and the code chip; under it "{n} blocks · Never published" / "· vN published dd/mm/yyyy". Right: a small **Flow | List** segmented switch and a ⋯ menu: **Copy from another action** (searchable pick of a set-up workflow, shows its step chips, "Copy steps" replaces this draft's steps) · **Save as template** · **If something happens at any point** (toggle "Stop the workflow when an event happens", **Event** searchable from the Integrations events, **Then route it to** Stop and exit / Exceptions queue / Cancel deal workflow; shown on the canvas as the pill "At any point: if {event} → {target}") · **How it starts** (also opened by clicking the trigger chip under Start: *Someone starts it* / *A message arrives* + messages / *A change is submitted*) · **Edit code** · **View history** (divider above).

**Body** (fills the window, `calc(100vh / 1.05 − 246px)`, min 480px, a fixed height with `flex: none` and one `minmax(0, 1fr)` row (never `flex: 1`, which sized it to the tallest column and made the whole page scroll); the dotted canvas, the list, the palette and the panel each scroll on their own with `overscroll-behavior: contain`, so the page itself stays still; scrollbars hidden): **palette (236px, or a 52px icon rail) | canvas or list | properties panel (440px, only while a block is selected)**. The palette and the panel are the same in **Flow** and **List**; switching views keeps the selected block.

- **Palette "Add to workflow"** — the **ten blocks**, each a bordered card with a grip, its pastel icon tile, name and one line: Participant "Someone captures, checks or approves." · System step "The system does something: checks a limit, sends a message, asks another system." · Transform data "Reshape data using a transformation rule." · Decision "Choose a path using a rule." · Parallel "Do several things at the same time." · Wait "Pause for a time, a date or an event." · Repeat for each "Do the same steps for every item." · Reusable step "Add a step sequence from Templates." · Send message "Email, in-app message or an event." · AI agent "An AI assistant reviews or drafts." (`PALETTE_TYPES` / `PALETTE_ABOUT`). A 28px **collapse** button (`PanelLeftClose`) sits right of the "ADD TO WORKFLOW" title and folds the palette to the **icon rail**; on the rail the same button (`PanelLeftOpen`) opens it again. Hovering (or focusing) an icon on the rail shows a **tooltip** to its right: a white card, 220px, radius 10, soft shadow, the block's name (12.5px/600) over its one line (11.5px, ink-3); it is `position: fixed` (placed from the icon's rect divided by the page zoom) so the rail never clips it. **Drag** one onto the canvas or the list, or **click** it to enter **placement mode** (the card gets a purple ring; a banner "Click a + to place the {block}" with ×; every drop point becomes a dashed **Drop step here** zone; Esc cancels). The older *Call an API* type is not in the palette: such blocks show as **System step** and keep their API settings.
- **Canvas** — white with a 16px dot grid, radius 14. Top right, sticky: **Find a step** (filters by step name, shows the match count, highlights matches amber and scrolls to the first; "/" focuses it; red border when nothing matches) · zoom group **− 100% + | Fit** (50–150%; Ctrl/⌘ + − 0; Ctrl/⌘ + wheel; Fit picks the largest zoom that shows the whole workflow) · **full screen** toggle. Bottom tip pill: "Pinch, or hold Ctrl / ⌘ and scroll to zoom · drag empty space to move around" (× hides it). Dragging empty space pans.
  - Top to bottom: the workflow-wide event pill (when on) · **Start** (32px green circle with a tick, "START", the trigger chip) · the blocks · **End** (dark circle, "END"). Between blocks a short wire, a 20px round **+** (opens a two-column mini menu of the ten blocks to insert there) and an arrow.
  - **Block card** (300px, radius 12, white, hairline shadow): grip · UPPERCASE type label · the type's icon tile top right; the step name (14px/600); two to four facts as "Label value" lines (label in soft purple) — Participant: Queue · Who · Does · Fields ("Can edit (all sections)"); System: Does · Reply ("Waits for response" / "Runs and continues"); API: Calls · Reply; Transform: Rule → saved as; Decision: Using · Paths; Parallel: Continue · Paths; Reusable: Steps (template · Linked); Send message: Send by · Template; AI agent: Agent · Can. Footer: the clock and SLA ("4 h") for a Participant, and "⚠ N to fix" in amber when the block has problems (amber border). Selected: purple border + 3px lavender ring.
  - **Decision / Parallel / Repeat** draw their paths side by side in a dashed, softly tinted frame under the card; each path has a tag (amber for Decision paths, "· otherwise" on the fallback; blue for Parallel; grey "For each item" for Repeat) and its own lane with + points.
  - **Drag and drop:** palette blocks and existing cards can be dropped on any + (including inside paths; a block can't go inside its own paths). While dragging, every + gets a ring and the one under the pointer opens into **Drop step here**.
- **List view** (`ListView`) — **everything the canvas does, as rows** (many people prefer it). A white card (radius 14, padding 12) with a toolbar — **Find a step** (same behaviour as the canvas; "/" focuses it) or, while placing, the banner "Click between rows to place the {block}" — and the **full screen** button on the right. Under it a compact table with a sticky header: **Move** · **Step** · **Type** · **Queue or Action** (gives way first and ends in "…" when space is short; full text on hover) · **Approvals** ("1 approver" for Authorise steps) · **Time** (SLA) · **Actions**.
  - Rows top to bottom: **Start** (20px green tick dot, "START", the trigger chip that opens *How it starts*, and the workflow-wide event line when on) · each block · **End** (dark dot, "END").
  - **Block row**: Move = a grip (drag handle) and ↑ ↓ (within its level); Step = icon tile + name (600), ⚠ in amber when it has problems; Actions = **+** (add a step below: the two-column menu of the ten blocks, `position: fixed` so the table never clips it; flips up near the bottom), ✎ (select), 🗑 (remove). Clicking a row selects it (lavender row, 3px purple bar on the left) and slides the properties panel in; clicking it again closes it. Find matches are tinted amber.
  - **Decision / Parallel / Repeat**: under the block row, each path is a **tag row** (amber Decision paths with "· otherwise" on the fallback, blue Parallel, grey "For each item") followed by its steps and a **+ Add step** row (opens the same block menu, inserts at the end of that path). Nesting is shown by indenting 20px per level with a thin vertical guide line per level that runs the full height of the rows. A Decision or Parallel with no paths shows "No paths yet · add them in the block's settings".
  - A **+ Add step** row also ends the main lane, above End.
  - **Drag and drop**: drag a palette block or a block row (the whole row is draggable) over the list — over the top half of a row a 2px purple line shows above it, over the bottom half below it (a block with paths only takes "above", so "below" never reads as into its first path); over a path tag it lands first in that path; over Start it lands first in the workflow. While dragging, every **+ Add step** becomes a same-size dashed **Drop step here** zone (nothing moves under the pointer). A block can't go inside its own paths.
  - **Placement mode** works the same as on the canvas: click a palette block, then click a row (above/below by pointer position, with the same line), a path tag or a Drop step here zone; the cursor is a copy cursor.
- **Properties panel** — header: the block's icon tile (hover: its family), its type (UPPERCASE) and its name with ✎ (rename in place; empty shows "Untitled step"), × ("Close properties panel"). Body: the block's collapsible settings sections (§5.1). Footer: red **🗑 Remove block** and primary **Done**. Cards and list rows show the one-line summary of §5.1.

**Footer** (pinned to the bottom of the window: `position: fixed`, left at the sidebar edge `calc(var(--sidebar-w) + var(--panel-w))`, right 0; white, top border; the builder page is exactly the window height — `.app:has(.bpb)` min-height `calc(100vh / 1.05)`, content padding-bottom 72px, body `calc(100vh / 1.05 − 246px)` — so nothing scrolls and there is no space under the footer): the state with a dot — "Not published yet" / "Unpublished changes" (amber) / "All changes published" (green) — then **Review changes** (purple text, an amber count of problems), **Discard** (neutral; enabled with a draft) and primary **⬆ Publish** (enabled with a draft).

- **Review changes** (md pop-up): "N steps changed since the published version." (or "never been published"), then **N problems to fix before publishing**, each a row "Step · problem →" that closes the pop-up and selects that block (in whichever view is showing) (start/event problems open their dialog); with none, a green "Nothing to fix. It is ready to publish."
- **Publish workflow changes** (md pop-up, "{Product › Action} · version N"): a warning callout with *Review changes* while problems remain (Publish stays disabled); the **step chain comparison** — "Published vN" chips over "New vN+1" chips; **Goes live** As soon as published | On a date (+ **Date it goes live**, then "vN+1 goes live on dd/mm/yyyy. Deals started before then keep using vN." or, for a first version, "Until then, no new deals use it."); **Reason for these changes*** (255). Publish toasts the version and when it goes live.
- **Discard** asks first: with a published version the draft is removed and the canvas goes back to that version; a never-published draft is removed (the action is Not set up again) and you return to the product's page.
- **Full screen** (the button on the canvas or the list toolbar): the builder covers the window on the canvas colour; a slim top bar "{Product} · {Action}  n blocks" with the **Flow | List** switch, **Exit full screen** (Esc) and **Publish**; the palette starts as the 52px **icon rail** (hover for the tooltip, or use the toggle to open it to full names and fold it back); the panel still opens on the right. Leaving full screen opens the palette again. **Esc** stops placement, then leaves full screen, then closes the panel.
- The older read-only flow (`BpDesigner`) is still used on the workflow view page and inside the **Template** form.

#### 5.1 The step types and their settings panel

The settings panel (`BlockSettings` in `components/BpBlockSettings.jsx` + `.css`; **rebuilt 23 Nov 2026 from "Kachasi Workflow Builder: Right-Hand Configuration Panel" (22 Nov 2026)**; option lists in `config/bpPanel.js`) is the same in the builder's properties panel (Flow and List) and the Template designer's step panel. The builder passes the workflow's **context** (product and action): it picks the deal form's sections, the decision rules, the checklist items, the AI skills and the Wait events. Egora keeps its own library (queues, APIs, rules, events, checklist items, templates, agents); the document's trade-finance lists are replaced by treasury equivalents (below). **This panel carries the document's section descriptions and help lines** (an exception to §2.14, at the user's request: "don't miss any details").

**Shell (§1.1).** 440px wide on the right, slides in. Header: the step's **icon tile** (hover names the family: People, Systems, Data, Flow, Timing, Templates, Messages, AI), the type in UPPERCASE, the **name** in bold with ✎ (click → text box; Enter or leaving saves; empty shows "Untitled step"), × (aria "Close properties panel"). Body scrolls. Footer: red **🗑 Remove block** left, primary **Done** right. Every change is saved at once; there is no Save. The Template designer shows a **Step name*** field at the top instead of the header rename.

**Sections (§1.2).** Title (13.5px/600) with a red **REQUIRED** tag when it must be filled, a one-line grey description under it, a chevron (aria "Expand {title}" / "Collapse {title}"); closed, it shows its summary as small grey pills. Most start open; those marked *closed* below start closed. Help lines are 11.5px grey; notes are tinted boxes (blue info, amber warning); locked rules are grey rows with a padlock and a "Locked" / "Always on" tag.

**Step icons (§1.4):** Participant User · System step Globe · Transform data ArrowLeftRight · Decision GitFork · Parallel Columns3 · Wait Clock · Repeat for each RotateCw · Reusable step Layers · Send message Send · AI agent Bot.

**Card summary (§1.3).** Every card (and the List view's Summary column) shows **one line** from `stepLine` (`BpViewers.jsx`); a Participant also shows its target time ("30 m"):
Participant "{Queue} · {first role}" · System step "{API} · Immediate|Later" (+ " · uses {rule}") · Transform "{rule} → {saves as}" or "No rule chosen" · Decision "Rule: {rule}" or "{n} paths · by condition" · Parallel "{n} paths · All|Any finished" · Wait "Waits for: {event} · up to {n} {unit}" / "Waits for date: {date} (+{n} business days)" / "Waits for: {n} {unit}" · Repeat "For each {list} · all at once|one after another" · Reusable "{n} blocks · Linked · v{n}" · Send message "{Email + In-app} · {template} · To: {first} +{n} · Cc {n}" or "Event · {event}" · AI agent its autonomy ("Suggest — a person accepts or changes it").

| Step | Sections, fields and behaviour |
|---|---|
| **Participant** | **Who does it*** (*The queue and role that pick up this task.*) — **Queue*** (active queues; default Treasury input queue; help "Where this work waits to be picked up. Queues are set up in Library › Queues."; picking a queue with a type sets *What they do*; a queue limited to some deals adds a note "Takes deals above 1,000,000") · **Who in the queue can do it*** — a chip box opening a searchable list "Search 100+ roles..." grouped by **department** with counts (10 treasury departments, 100+ roles); chips with ×; the last chip has no × and can't be unticked; closes on a click outside; default Treasury dealer. **What they do** (description follows the choice: Input *Fills in or completes the deal, then submits it*; Review *Checks it and passes it on, or sends it back. Doesn't count as an approval*; Authorise *Approves or rejects. Counts as an approval*) — segmented Input / Review / Authorise (default Input); switching to Review or Authorise with no outcomes fills Pass on + Return to maker, or Approve + Reject + Return to maker. Review and Authorise only: **Outcomes allowed** ticks Approve (shown "Pass on" for Review) · Reject · Return to maker · Request info; **Reason required when rejecting or returning** (on); **Approvals needed** number 1–5 (clamped) "different people must approve this step"; **Order** radio Any order / One after another (2 or more); locked **Four-eyes rule** "Each approver must be a different person, and not the one who captured it — always on"; help "If anyone rejects or returns it, the step stops and all approvals start again." **What they can change** (closed; *What this person can edit, only see, or not see on the form*, "deal" without a product; summary "All editable / All read only / All hidden" + "{n} changes") — *Default for every section* **All edit** · **All read only** (the first Participant in the workflow defaults to all editable, later ones to all read only); status "Same for every section" or "{n} changes from the default"; one row per **form section** of the product's deal form (the field groups of its family, e.g. FX: Deal, Pricing, Deal Notes, Settlement, Customer Deal Compliance, Swap Terms, Cash Flow Schedule, Messages; products without a family: Transaction details, Parties, Terms and conditions, Documents, Charges, Settlement) with a 3-way **Edit · Read only · Hidden** (green / blue / red); choosing for a section clears its field choices; a chevron opens the section's **fields**, each with its own 3-way; a mixed section shows "Mixed — open to see fields". **Checklist** (*Checks they must tick before finishing.*; "{n} items") — rows: text, 🗑 (aria "Remove checklist item"), a Person / Rule / API tag, **Required** tick; empty "No checks yet."; **+ Add from library** opens the pop-up (below), new items Required. **Target time** (closed; *How long this task should take.*; "Due in 30 minutes") — Target SLA (min 1, default 30) + Unit Minutes · Hours · Days (default Minutes). **If things go wrong**. Stored, not shown: customOutcomes, escalateToQueue (BOA03), notifyChannels (In-app, Email). |
| **System step** | **What it calls*** (*An API set up in Integrations.*) — **API from Integrations*** (active APIs; default the first, Post to core banking); picking one copies its inputs (mapped), reply, reply wait and retries, and renames a step still called "System step" / "Call API…" / another API's name; under it **POST** `/postings` and a tag "Immediate reply" / "Reply later". An older Egora-action System step shows its action as "{action} (Egora action)" until an API is picked. **Reshape data** (*Optional. Only when the API uses a different layout from Egora.*; open only when a rule is set; "Sent as it is / Sent via {rule}" · "Reply kept as it is / Reply via {rule}") — Reshape data before sending (optional) "None – send data as it is" + rules; Reshape the reply (optional) "None – keep the reply as it is" + rules (active rules, and rules waiting for approval with an active earlier version as "{name} · v{n} active"); **👁 View rule** under each chosen rule; help "Rules come from Library › Transformation Rules." **Data sent*** (*Where each input comes from.*) — with a send-side rule a note "The data sent is built by {rule}. The inputs below are filled from it."; one row per input: name (red * if required), type, "comes from", a compact dropdown of the workflow data fields. **Data returned** (closed, read only; "{n} outputs") — `field → savedAs`. **Timing & retries** (closed; "Immediate reply" or "Waits for {event}" · "{n} retries") — Reply timing (read only "Immediate" or "Later — waits for {event}"); Later only: **Wait up to** + Minutes / Hours (default 2 Hours) with help "If no reply within this window, card exits to "No response"."; read-only "Retries: 2 · Codes: 5XX, timeout"; link **Change in Integrations ↗**. **If things go wrong** (+ *Carry on and flag for resend*). |
| **Transform data** | **Transformation*** (*The rule that reshapes the data, and where the result is saved.*) — **Use rule*** (each option shows "{source} → {target}" under its name; default SWIFT MT300 confirmation); picking fills an empty *Saves as* ("mt300Payload", otherwise "{target}Payload"); read-only "FX deal → SWIFT MT300"; **Saves as*** (placeholder "e.g. mt300Payload"; help "Workflow data name for transformed payload."); **👁 View rule**. |
| **Decision** | **How it decides*** (*Use a rule from the library, or write a simple condition.*) — radio *A rule from the library* (default) / *A simple condition*. **The rule*** (*What the chosen rule does, in plain words.*) — searchable **Rule** dropdown ("Search rules"), only rules that fit the workflow's **product and action**, grouped "{Product} · {service}" / "{Product} · any service"; each option "Yes / no" or "{n} answers: A, B, C"; rules not yet approved are greyed with a **Not approved** tag and "Waiting for approval, can be picked once approved"; help "Showing rules for {product} · {action}. Rules for other instruments are hidden."; a card: name, "v3 · Active", question, "Applies to: …", **In plain words** (numbered), "Paths: A · B · C (one for each answer)", an amber line when the rule is set up for other products. Picking a rule gives one path per answer; steps on a path of the same name stay. **Conditions and paths*** (*Each condition sends the deal down its own path.*) — help "Checked in order; Otherwise catches the rest." and **+ Add condition** (adds "Deal.amount is above 1,000,000 → Path {n}"); each row **If** [field] [is above · is below · is · is not] [Value] **→ go to** [Path name], 🗑 hidden when only one condition is left; a locked last row 🔒 **Otherwise →** [Fallback path name] "Locked fallback". Default: "Deal.amountUsdEquivalent is above 1,000,000 → Two levels", Otherwise "One level". |
| **Parallel** | **Paths*** (*Each path runs at the same time.*) — "{n} paths", **+ Add path** ("Path {n}"), a name box per path (aria "Path name") with 🗑 (aria "Remove path") only when there are more than 2. **Continue when** (*When the workflow moves on after the paths.*) — All paths have finished (default) / Any one path has finished. |
| **Wait** | **What to wait for*** (*An event, a date or a length of time.*) — segmented Event / Date / Time (default Event). Event: **Incoming event** (by the workflow's action: Settle, Close, Manual posting → Counterparty confirms settlement, Funds received from counterparty, SWIFT MT910 credit advice received, Payment instruction released, Court injunction issued; Create, Amend → Counterparty confirms the deal, Counterparty responds to amendment, Signed deal ticket received; anything else → Counterparty responds to query, Counterparty confirms the deal, Counterparty responds to amendment, Signed deal ticket received), **Wait up to** (min 1, default 3) + Minutes / Hours / Business days (default Business days). Date: **Wait until** Value date · Maturity date · Settlement due date; **Plus/minus** (may be negative) "business days", help "Number of business days before or after the target date." Time: **Wait for** (default 3) + unit (default Business days). Stored, not shown: noResponseTarget ("Send counterparty chaser (MT399)"). |
| **Repeat for each** | **What to repeat over*** (*The list, and whether items run one by one or together.*) — **For each** Settlement legs · Cash flows · Coupon dates (default Settlement legs); **Run** One after another / All at once (default All at once). **Continue when** (*When the workflow moves on.*; "All are done" / "{n} done") — All are done (default) / A number are done + **Number** (min 1, default 1). |
| **Reusable step** | **Sequence*** (*A saved step sequence from Templates.*) — **Pick from Templates → Reusable steps** ("{name} ({n} blocks)"; default Counterparty limit check); renames a default-named step; a linked card "{name} · {n} blocks · Linked · v{n}" with **Open steps** (read-only pop-up of the template's steps). **Data it needs*** (*Where each input comes from.*) — one row per template input: name (*), type, "comes from", a dropdown "Select source…" + workflow data fields; a red line "Missing required input {name} — choose a source." Counterparty limit check needs counterpartyId (String, required) ← Counterparty.id and dealAmount (Amount, required) ← Deal.amount; it returns withinLimit → limitWithinLimit and availableLimit → limitAvailable. **If things go wrong**. |
| **Send message** | **What to send*** (*A message to people, or an event for other systems.*) — segmented A message / A system event. Message: **Send by** ticks Email · In-app (default Email; at least one stays; unticking Email removes deal parties from To and clears Cc), help "Tick both to send the same message both ways. SWIFT messages are sent by a System step."; **Template** Deal confirmation · Settlement advice · Amendment notification · Payment confirmation advice · Payment received advice. Event: **Event to send** (library events, default the first), help "Tells other systems or workflows that something happened. No one receives a message." (Who gets it hidden). **Who gets it*** (messages only; *Deal parties or bank staff.*; "{n} in To, {n} in Cc") — **To** ("Send to" without Email) and **Cc** (Email only): chip pickers "Add people, teams or deal parties" with three groups **From the deal** (Counterparty contact, Counterparty back office, Broker, Custodian, Correspondent bank, Settlement bank, Relationship manager; only with Email), **People in the bank** (five named staff with their roles), **Teams** (Treasury desk, Back office team, Settlements team, Risk team, Relationship management); Backspace removes the last chip, Esc closes; "No one matches. Only deal parties and bank staff can receive messages." / "Everyone is already added."; To and Cc exclude each other. Lines: "Who gets it: No one yet. Add at least one recipient." or "Who gets it: {n} in To, {n} in Cc, by email and in-app."; with deal parties "Deal parties are filled in from each deal's contacts in Counterparty." (and with both channels "In-app goes to bank staff only; deal parties get the email."); always "Only deal parties and bank staff can receive messages." Default To: Counterparty contact. |
| **AI agent** | **What the AI does*** (*Tell it in your own words; it proposes the setup.*). Compose view (new step, or after Edit): **Can do** — one sideways row of three abilities **Check documents** (Document checker), **Read & fill fields** (Data reader), **Draft messages** (Drafting assistant), each with ⓘ opening a card *Reads · Checks against · Gives back · Won't*; **Skills** — active bank skills for the product and the chosen ability, or "No bank skills for this yet"; the **prompt box** "Tell the AI what to do at this step…" with **Send**, "**Reads:** …" and removable chips for the ability and skills; after Send **"Here's how I'll set up this step"** (Ability name and version, Reads, Checks against, Bank skills or None, Gives back) with **Change request** / **Apply to step**; foot "Checks, reads and drafts. Never approves, sends or posts: a person or another step does that." and link "Cancel and keep the current setup". Configured view (after Apply): a card with the ability icon, "{ability}", "{agent} · v1", **Edit**; the instruction in quotes; tags Reads / Checks and skills (green); amber lines for anything it can't do (approve, send or publish, post); **Try on a sample deal** (disabled with warnings); **› Details** — Reads dropdown and Checks against toggle chips. Applying renames a default-named step after the agent. Default agent Drafting assistant. **How much it can do** (closed; *A person always reviews its work.*; "Advise only / Suggest" · "Never approves or sends") — radio *Advise only — a person decides* · *Suggest — a person accepts or changes it* (default) · *Act on its own within limits* (disabled, Locked, tooltip "Available after 3 months of results."); locked "Can't count as an approver" and "Can't send, post or publish anything itself" (Always on); help "A Participant step must review the agent's work before any API call or message uses it. You can't publish until one does."; note "If unavailable, the task continues without it." |

**If things go wrong (§12)** — Participant, System step and Reusable step only, always last, closed (*If it runs late, fails, or something happens meanwhile.*; "Late → {queue}" · "Fails → {queue}" · "Stops if {event}"). **If late:** *Remind (task stays where it is)* tick (off), **Escalate to** (active queues; default Back office authorise), help "Uses the queue's working hours." **If it fails:** **Go to path** Exceptions queue · Authorisation queue · Treasury input queue, and on a System step **Carry on and flag for resend** ("The deal carries on; the step is flagged to resend later" + note "The deal isn't held up. The step shows as failed on the deal, and someone resends it: SWIFT from the deal page, postings from Accounting Entries."). **If something happens meanwhile:** a switch, then **Pick an incoming event** (library events; default "Counterparty cancelled the deal", EVT-004) and the fixed line "**Stop this step and go to:** Stop path (shown as dashed exit on card)". Stored as `rules: { late: { remind, escalateTo }, fail: { goTo }, event: { on, event } }`; older shapes are read through `rulesOf`.

**Pop-ups (§13).** *Add from Checklist Library* ("Pick pre-approved operational, rule or API checks.", search "Search checklist items...", active items for this product or all products, each with what it applies to and its tag; a click adds it Required and closes; Cancel). *Open steps* (the template's steps, read only, Close). *View rule* (name, "Version n" + Active, description, From (source), To (target), Mappings configured "{n} fields mapped", Close).

**Checks before publishing** (`blockIssues`), shown in red and counted in Review changes: Missing step name · Participant: Missing queue, No role assigned · System: No API chosen · Transform: No rule chosen, Missing "Saves as" · Decision (rule): No rule chosen · Parallel: No paths · Wait (event): Missing event, No time limit · Repeat: No list chosen · Reusable: No reusable step chosen · Send message: Missing message template, No one to send to, No event chosen · AI agent: Missing agent.

**Defaults of a new step** (`data/bpBlocks.js` DEFAULTS): a new System step is an API call to API-001; a new Decision uses DR-001 with paths Standard, Senior, Executive; others as listed above.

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

For demonstration the app seeds published workflows — e.g. **Spot › Create** (v3, code SPTC): *Capture deal → Review deal → Counterparty limit check (reusable) → Approval level (decision: Standard / Senior / Executive) → Post to core banking (API) → Send confirmation → Update trading position*. Others include Spot Amend / Authorise / Cancel / Settle, Outright Forwards Create (with an AI agent and a SWIFT MT300 transform), Bonds Create (message-started), Deposit, Repo, IRS, FRA, and the *EOD processor › Upload new version* set-up workflow. Some are seeded as drafts or "Not used" so every status can be seen.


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


### 18G.7 Decision Rules (removed)

The Decision Rules page, its create and view pages and the *Decision rule* set-up record type were **removed on 30 Nov 2026**; `/business-process/decision-rules/*` opens Workflows. The seeded rules (`DR-001` Approval level, `DR-002` Counterparty limit check, `DR-003` Settlement route) stay only as options of the workflow **Decision** step and of Rule-type checklist items. A rule's name is plain text wherever it is shown (it has no page).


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
| Workflows grid, a product's workflows, Create workflow, the builder page and its dialogs | `src/pages/BpWorkflowScreens.jsx` + `.css` |
| Builder pieces: palette, canvas, list view, properties panel | `src/components/BpBuilder.jsx` + `.css` |
| Block settings panel (every block type; builder and Template designer) | `src/components/BpBlockSettings.jsx` + `.css` |
| Searchable single select (Which one / Which workflow) | `src/components/SearchSelectField.jsx` (the list floats over the page in a portal, placed under or over the field, so no panel clips it) |
| Workflow view page, row actions and shared dialogs (code, run, copy, template) | `src/pages/BpWorkflowPages.jsx` |
| Insert / move at a position, approval range | `insertAt`, `moveBlockTo`, `approvalRange` in `src/data/bpBlocks.js` |
| Workflow History and run pages | `src/pages/BpRunPages.jsx`, `BpFlowSteps.css` |
| Styles | `src/pages/BusinessProcess.css` |
| Routes | `src/App.jsx` |
| Breadcrumbs | `businessProcessCrumbs` in `src/hooks/useBreadcrumbs.js` |
| Status pill labels | `src/components/StatusPill.jsx` |

## 18H. Market Risk and Configuration › Limits

### 18H.000 Configuration › Market Risks › Revaluation (2 Dec 2026, EGORA-BRD-REV-001 v0.3)

`/configuration/market-risks/revaluation`: title *Revaluation Monitor* and **two small tabs** in the segmented track: **Run** · **Settings** (`?tab=settings`). SCR-02 Valuation is the **Revaluation** tab of every deal's page (the tab keeps its name). Files: `config/marketRisk.js` (`RV_BASE`, `RV_TABS`, `rvTab`), `data/revaluation/engine.js` (pure rules), `data/revaluation/ops.js` (the book, the run, snapshots, rerun, accept), `data/revaluation/defs.js` (settings record on the Products engine, key `rvSettings`), `pages/RevaluationPages.jsx` + `pages/Revaluation.css` (`rv-`), `components/ValuationView.jsx` + `.css` (SCR-02, shared by the deal page and the monitor).

* **What is revalued.** One run per legal entity and business date (run ref `REV-yyyymmdd-<entity>`; the business date is Market Data Governance's, today or Friday at weekends). The book holds the BRD's example dataset (bill position NGTB27070902 with deal DL-DI-000102, corporate bond position NGCRP2029007 with DL-DI-000131 / 135, FGN bond NGFGN2034035, MM-000208, MM-000215 (USD), FX-000412 and the twelve NIBOR deals MM-000233 to 244), the open deals of Operation › Deals (securities grouped into positions by sub-product and currency) and generated items so the day has exactly the BRD's counts: **214 securities positions, 386 FX deals, 684 money market and repo deals = 1,284 items; 31 in a foreign currency**. Values are illustrative; the BRD's named items keep the BRD's numbers to the cent.
* **Rules (engine).** Table 8 per accounting book (IFRS: AC disclosure only, FVOCI to the OCI reserve, FVTPL to P&L; Regulatory as IFRS; Management always to management P&L); FX forwards and swaps are FVTPL in every book and never translated; RV-02 adjustment = fair value − carrying amount (reverse and re-post); RV-03 FX gain = foreign balance × (closing − deal rate), the daily movement from the previous close is kept on the snapshot; RV-04 levels (1 own market price, 2 curves, 3 manual price, or 2 when setting 7 says so); RV-05 last value kept with its date; 9.2 shares to purchase deals pro-rata to nominal, remainder to the largest holding. **Inputs from the other modules:** each curve's version and status from Yield Curves and Pricing (a curve on *Failed: previous used* flags every deal on it *Previous curve*; seeded: NGN.NIBOR.3M.PROJ, so the twelve NIBOR deals); a price item that is Missing, Rejected, Unmapped, Exception or Override pending on today's Workbench does not price (government securities fall back to NGN.GOVT.YIELD at Level 2, so NGFGN2034035 is curve-priced today; others keep their last value); the official close USDNGN.OFFICIAL.CLOSE (1,512.30 today, 1,498.10 the day before) translates the foreign items.
* **SCR-01A Run.** Toolbar **Rerun · Accept · View Deal · Export** (small neutral buttons, greyed by status: Rerun needs every ticked/selected item to be other than Valued, or nothing selected for the whole run; Accept needs flagged items; View Deal one row; only today's run can be changed). Filters Run Date (today and the four business days before it; other dates show an empty state), Legal Entity, Show (Needs action / All), Search (deal, ISIN or book, 40). Seven tiles: run reference with *Completed 18:09*, Items, Valued, Last value kept, Previous curve, Posting rejected, Accepted (click to filter). **Run Summary** card with the job steps top right (✓ Inputs ready 18:05 · Valued 18:08 · Posted 18:09 · Shared 18:09) and one row per revaluation type: Revalued Per, Items, Valued, Flagged, Postings, IFRS P&L, IFRS OCI, Management P&L, Status — summed from the snapshots' posting lines, so they always equal the day's journals (FR-RV-06). Seeded day: 1,284 / 1,271 / 1 / 12 / 0 / 0; postings 642 · 1,158 · 684 · 93. **Items Needing Action** (Show = Needs action): tick, Item, Product / Book, Value (NGN), Level, Problem, Fix, Status; with Show = All (or the Valued / Accepted tile) it is **All Items**: tick, Item, Type, Book / Measurement, Fair Value (NGN), Level, IFRS Posted (amount and where: OCI, P&L or disclosure), Management Posted, Journal, Status. The Fix is read against today's inputs, so a rebuilt curve reads *Curve rebuilt (CV-…): Rerun*. **Selected Item: Detail**: Valued With (curve and market data versions), Posted (e.g. *Management book only (AC); flag carried on the journal*), On Last Value (business days since the price, escalates after setting 4, REV-012), Accepted. Export downloads the grid to Excel with the posted amounts and journal. View Deal opens the deal page's Revaluation tab for a deal of Operation › Deals, a small list of the position's deals for a securities position, and otherwise a wide slide-out with the same Valuation view.
* **Statuses** (Table 16): Valued (green), Flagged: last value kept and Flagged: previous curve (amber), Posting rejected (red), Accepted (blue).
* **SCR-01B Rerun Revaluation** (md modal): Run / Date, Scope (Selected deals (n) / Whole run), Inputs Now Available, **Input Check** (green *All selected deals can now be valued without a flag* or amber *n of m would still be flagged: …*; a warning, not a block), Postings (*Reverse the earlier adjustments and post the new ones*), Reason (required, 200; opens prefilled), and an amber note that earlier snapshots are kept and closed periods are not reopened. Rerun creates a new snapshot version per item (`SNP-yyyymmdd-nnnnnnn-v`), a new journal, clears any acceptance and is audited (E06). **Accept** (md modal, one reason, no second approver): status Accepted, the flag stays on the snapshot (E07). A corrected official close published by Market Data Governance reruns the foreign-currency items by itself when its *Correction after Publish* setting is *Rerun affected runs*; otherwise an amber callout on the Run tab offers **Rerun FX revaluation** (9.9).
* **SCR-01C Settings** (`RVS-`, one per legal entity, Products engine: list with + New top right of the table, stepper form, view with Edit in place, four-eyes approval in Home › My Work, FR-RV-04). No Legal Entity field on the form, view or edit (removed 2 Dec 2026; a new record takes the bank's entity, like Pricing Setup; the list still names the entity of each record). **Run**: Run Trigger (tooltip: changes need a checker and take effect from the next business day, REV-011) (After official curves are built / At a set time), Latest Start Time, Deal Cannot Be Valued (Keep last value, flag it / Leave unvalued and raise exception), Escalate After (1–10 BD); **FX Revaluation, Levels and History**: FX Revaluation (On, daily / On, month-end / Off), FX Revaluation Rate (rate sets, e.g. OFFICIAL (USDNGN.OFFICIAL.CLOSE)), Level for Manual Prices (Level 3 / Level 2), Snapshot History (5–30 years), On Market Data Correction (read-only, from Market Data Governance), Posting Rules (read-only, per accounting book). Today's run keeps the settings it started with. **The view is drawn, not boxed** (2 Dec 2026, `components/RevalSettingsView.jsx`, `rvs-`, through the engine hook `def.viewTabs(r, tabs)`; the form and edit are the usual stepper): **Run** is a flow of four steps on a dashed rail with arrow heads — round tinted icon nodes (purple Starts, amber No later than with the time large and "entity time", rose Deal cannot be valued, sky Escalate after with the number large and "business days"), each with a small "n · LABEL" and its value; **FX Revaluation, Levels and History** is three faint tiles — FX Revaluation (a green On pill or grey Off, then the rate set large with its item code in mono), Level for Manual Prices (a Level 1 / 2 / 3 segmented scale, the chosen level lifted onto white), Snapshot History (years large, an amber meter between 5 and 30) — and a line **Set in other modules** with chips: On market data correction (links to Market Data Governance settings) and Posting rules. Fact cards: Starts, Latest start, FX revaluation, Settings version.
* **SCR-02 Valuation** (the deal page's **Revaluation** tab, `ValuationView`): card *Valuation on dd/mm/yyyy* with Export (Excel of the book lines) and a bar of **Valuation On** (every snapshot date, newest first) and **Snapshot Version** (only when a rerun made more than one) with the status pill on the right; fields Fair Value (deal currency, plus NGN for a foreign deal), Fair Value Level (with how it was found), Carrying Amount (amortised cost / fair value at the last posting), Difference (red / green), PV01, Method, Flags (last value kept with its date, previous curve, accepted with who and why), Inputs (curve and market data versions and the snapshot). A securities purchase deal adds **Deal's Share of the Position** (position, nominal held of the total, share %, share of fair value, adjustment and OCI reserve); a position opened from the monitor shows **Shares to Purchase Deals**. Then **Revaluation by Accounting Book** (Book, Event REVAL / FXREVAL, Measurement, Rule, Adjustment (NGN; disclosure-only amounts in grey), Posted To, Journal) and **Valuation History** (today's versions, then one row per business day since the deal was booked, up to ten; a row opens that snapshot). Deals not open (in approval, matured, funds) show *Not revalued*. Example MM-000208: 5,043,592,818.64, Level 2, carrying 5,039,452,054.79, difference 4,140,763.85, PV01 −105,016.18, management P&L JB-…-55102.
* **Dashboards:** *Revaluation Run* and *Fair Value by Level* (§18F.4).

### 18H.00 Configuration › Market Risks › Yield Curves and Pricing (1 Dec 2026, EGORA-BRD-YCP-001 v0.2)

`/configuration/market-risks/yield-curves-and-pricing`: title *Yield Curves and Pricing* and **three small tabs** (the segmented track): **Curves Definition** · **Pricing Setup** · **Curve Build Monitor** (`?tab=pricing|monitor`); the header's + New follows the tab. Files: `data/yieldCurves/math.js` (M-01 to M-11), `defs.js` (curve and pricing set-up records on the Products engine, keys `ycCurve`, `ycPricing`), `ops.js` (builds, versions, monitor), `pages/YieldCurvePages.jsx`.

* **SCR-01 Curve** (`CRV-`): steps **General** (Curve Code, Description, Curve Purpose — Discount, Index projection, Government bond yield, FX forward — Currency or pair, Index (projection only, YCP-007), Build Method and Interpolation **filtered by purpose** (table 47, FR-YC-01), Extrapolation, Curve Time Basis read-only *ACT/365F, continuous zero rates*, Calendar, Business-Day Convention, Data Class, Legal Entities, Curve Owner) and **Instruments** (pillar rows Tenor · Instrument Type (by build method, YCP-004) · Market Data Item (Active items of the curve's currency only, YCP-002) · Side · Day Count · Compounding · Mandatory; FX only Spot Item and Point Factor (YCP-008); Reprice Tolerance, Allow Negative Rates). Rules: YCP-001, YCP-003 (unique increasing tenors). The view is the Overview: facts, **Readiness** (items Active, calendar, test build passed, linked in Pricing Setup; YCP-009) and tabs General · Instruments · **Points and Graph** (a compact bar: Curve Date and Version dropdowns, then a faint grey strip with Built From and Build Result (a green / amber / red pill plus the max reprice error); points Tenor · Date · Days · Input · Discount Factor · Zero % · Forward %, or Points · Forward Rate for FX; an SVG graph titled Zero curve / Yield curve / Forward rate with the legend top right: a 1.75px purple zero line over a soft purple fade, thin dashed amber forward steps, small solid pillar dots, dotted gridlines with % ticks, tenor labels that skip when crowded, and a hover crosshair with a card showing the pillar's date, zero, forward and DF). More › **Test Build** builds today from the latest data without storing. Deactivate is refused while the curve is in an Active pricing set-up (YCP-006). Seeded: NGN.MM.DISC (v2), USD.SOFR.OIS (deposits then OIS bootstrapped), NGN.NIBOR.3M.PROJ, USDNGN.FWD (official close + forward points), NGN.GOVT.YIELD.
* **SCR-02 Pricing Setup** (`PRS-`; no Legal Entity field on the form since 1 Dec 2026, a new setup takes the bank's entity): **Curves and Rates** rows (Use · Currency / Index / Pair · Curve or Rate Item · Data Class; every currency an Active product uses needs a discount curve, YCP-010) and settings Price Side, If a Curve Fails, Build Trigger, Intraday Builds, PV01 Shift (read-only +0.01%), Curve History (5–30); **Valuation Methods** fixed rows (MM placement / taking, MM floating, Repo / reverse repo, FX forward / FX swap, FX spot (unsettled)) with Valuation Method filtered by type — MM placement / taking and Repo: Discounted cash flow or Projected and discounted cash flow; MM floating: the same, projected first; FX forward / swap: Forward curve, discounted or Spot rate, discounted; FX spot (unsettled): the same, spot first — and read-only Curves Used (follows the method picked) and If Inputs Missing (follows setting 6); view tab **Debt Instruments** read-only from the debt products (government: market price then NGN.GOVT.YIELD; others: market price, stale on the Workbench).
* **SCR-03 Curve Build Monitor**: toolbar Rebuild · Accept Previous · View Points · Export (greyed by status); filters Curve Date, Legal Entity, Data Class, Show (Needs action / All); six tiles (Curves, Built, Built with warning, Failed: previous used, Failed: held, Previous accepted; click to filter); grid Curve · Purpose · Version in Use · Data Version · Problem · Fix · Status; **Selected Curve: Detail** (inputs read, used by today). **Rebuild (SCR-03A)**: Curve / Date, Version in Use, Last Problem, Market Data Version, **Pillar Check** (Rebuild refused until every mandatory pillar has a value, YCP-021), Reason; creates a new version (YCP-025). **Accept Previous**: reason, audited, no second approver (YCP-027). Seeded day: four curves built, NGN.NIBOR.3M.PROJ *Failed: previous used* because NIBOR 6M is Missing on the Market Data Workbench; entering or linking that value lets it rebuild, and a newly published market data version rebuilds failed curves by itself (E07, `onMarketDataPublished`).
* **Engine**: curve inputs are read from Market Data Governance (the Workbench value when there is one, else the item's published value); pillar dates move off weekends by the convention; M-03 deposits and bills, M-04 OIS bootstrapping, M-05 yields, M-06 zero rates, M-07 FX spot plus points; interpolation linear on zero rates, log-linear on DF, flat; extrapolation flat or linear; checks CHK-01 to CHK-05. The curve-input items (NGN.DEP.*, USD.SOFR.*, USD.SOFR.OIS.*, NGN.GOVT.YLD.*, NGN.NIBOR.ON / 1Y) were added to Market Data Items; MDG-001 now counts the tenor as part of an item.

### 18H.0 Configuration › Market Risks › Market Data Governance (1 Dec 2026, EGORA-BRD-MDG-001 v0.3)

**Menu.** Configuration › **Market Risks** sits before Products with three entries: **Market Governance** (Market Data Governance), **Yield Curves and Pricing** (§18H.00) and **Revaluation** (§18H.000). Nothing else is under Market Risks.

**Page.** `/configuration/market-risks/market-data-governance`: title *Market Data Governance*, then **four small tabs** in the segmented track, hugging their width (`.mdg-track`, the same track as the calendar pages): **Market Data Item Definition** · **Source and Settings** · **Market Data Workbench** · **History and Correction** (`?tab=sources|workbench|history`; Source and Settings and History and Correction have a second row of underline tabs inside the card). The header's **+ New …** button follows the tab (item, source, governance settings, price item template). Files: `config/marketRisk.js`, `data/marketData/defs.js` (set-up records), `data/marketData/ops.js` (daily operation and the governance engine), `pages/MarketDataPages.jsx`, `pages/MarketData.css`.

**Set-up records run on the Products engine** (list, stepper form with Back · Next and Submit for approval, view with Edit in place, Deactivate, Export PDF, four-eyes approval in Home › My Work; registered in `DEFS` as `mdItem`, `mdSource`, `mdSettings`, `mdTemplate`; tasks carry `category: 'market-data'`). Three small engine hooks were added for them: `def.extraTabs(r)` (extra view tabs), `def.actions(r, toast)` (extra More menu items) and `def.readyText` (readiness line).

* **SCR-01 Market Data Item** (`MDI-` ids): steps **General** (Item Code, Description, Data Type of nine shipped types, Underlying lookup by type (pair, currency/index or debt issue; Active only, MDG-004), Rate Set (OFFICIAL, INTERBANK, MARKET, FIXING, INTERNAL), Data Class (Official EOD, Intraday), Sides Held, Unit and Decimals (defaulted by type), Tenors (term-structure types only), Calendar, Legal Entities, Item Group, Data Owner, and the **Rate Index Details** panel for Rate index fixing) · **Sources and Fallback** (ranked rows Rank 1–3 or Check · Source · Vendor Code · Vendor Field · Side · Wait · Use; If All Sources Fail, Fallback Needs Approval, Mixed Sources per Tenor, Manual Entry Allowed) · **Validation** (Tolerance Method, Limit %, Absolute Limit, Breach Severity, Stale After, Carry Forward on Holiday, Minimum/Maximum, Zero or Negative, Bid/Ask check (read-only), Max Spread, Cross-Source Check source and allowed difference, Mandatory Tenors). Rules: MDG-001 (code and underlying + type + rate set unique), FR-MD-02 (code fixed once used), MDG-006, FR-MD-07 (ranks 1, 2, 3 no gaps), FR-MD-08, MDG-002 (source + code + field to one item). The view is the **Overview (SCR-01D)**: facts, a **Readiness** ring (underlying active, calendar, ranked sources active, vendor codes unique, tested on history; *Activation is refused while a check fails (MDG-003)*), the three step tabs plus **Last 5 Approved Values** (the test view with the item's settings) and **Where Used** (consumers from BRD Part 5). Seeded: USDNGN.OFFICIAL.CLOSE, USDNGN.INTERBANK (intraday, bid/ask), USDNGN.FIXING, USDNGN.FWD.POINTS (1M–1Y), EURNGN and GBPNGN official closes, NGFGN2034035/NGFGN2033078/XS2703150412 prices, NGTB27070902.DISC, NGN.NIBOR.3M and 6M, SOFR.ON (pending approval by Sarah Ojomo) and a matured, inactive bond.
* **SCR-02A Sources** (`SRC-`): Source Code, Name, Type (Feed, File, Manual, Internal), Channel, File Template and Code Field (files/feeds), Expected Arrival, Arrival Days, Usage Restriction, Support Contact; list shows Items Mapped and Last Received. MANUAL can't be deactivated; a source used by active items can't (MDG-008). More › **Test Connection** reports the channel and last arrival without loading values. Seeded VENDOR_A (feed), VENDOR_B, MARKET_FILE, MANUAL, VENDOR_C (inactive).
* **SCR-02B Governance Settings** (`MDS-`, one per legal entity, versioned): EOD Cut-off, Publish Deadline, Sign-off Scope, Auto-approve Clean Feeds, Intraday Publication, Override Approver (Checker; Risk above N%), Late Value after Publish, Correction after Publish, Default Stale After (1–10), Duplicate Value, History Retention (5–30, not below the 5-year look-back, MDG-045), Missing at Cut-off. The entity field's tooltip says a change takes effect from the next business day (MDG-042).
* **SCR-02C Price Item Templates** (`TPL-`): Template Code, Applies to Products (one active template per product, MDG-014), Data Type, Rate Set / Class (read-only MARKET / Official EOD), Item Code Pattern (must contain {ISIN}), Sides, Decimals, Group, Owner, Stop Expecting Values, Sources and Vendor Code Rule rows, Validation Defaults; view tab **Items Created from this Template**. **10.8:** every Active debt issue whose product is in an active template gets its price item, Active straight away (`syncPriceItems`, run on load and when the page opens).

**SCR-03 Market Data Workbench** (one day set per entity, business date and class; business date = today, back to Friday at weekends). Toolbar: Refresh Feeds · Upload File · Enter Value · Confirm Warning · Request Override · Cancel Override · Link Code · Ignore · Export · **Submit Day Set** (primary, right; **Open Sign-off** once submitted). Buttons are greyed by the selected row's status exactly as BRD Table 36. Filters: Business Date, Legal Entity, Data Class, Show (Needs action / All), Search, Item Group, Source, Status. Eight tiles (Expected, Validated, Warnings, Exceptions, Fallback used, Missing, Unmapped, Cut-off in); clicking a tile sets the Status filter. Grid: tick (Warning and Unmapped rows, for Confirm Warning and Ignore together), Item, Tenor, Side, Previous, Today, Move, Source (rank), Received, Check, Status. Under it **Selected Value: Detail** (rule, limit / actual, cross-source, why) and **Sources Received for this Item**. Statuses: Missing, Validated, Warning, Exception, Override pending, Fallback, Rejected, Unmapped. Dialogs, all prefilled with the BRD's examples: **03A Request Override** (Item/Date, Value/Move, Override Action, Replacement Value, Reason Code, Evidence (MDG-030), Approver Route from SCR-02B), **03B Upload Result** (file/source, mode, lines read/loaded/rejected/unmapped, uploaded by, Lines Needing Action; Error Report, Link Code), **03C Upload File** (Daily values or Historical load; Source, Template from the source, Business Date or Date From/To, File, Processing Mode; Preview 10 Lines; a historical range over a published date is refused, MDG-044), **03D Enter Value** (items with MANUAL only, MDG-016; live Check Result; Save or Save and Request Override), **03E Link Code** (Link to Item, Vendor Field, Side, Replaces Old Code, Reason). Submit is refused while an Exception, Missing value or Override pending remains, listing them (MDG-032); a late submission is flagged (MDG-034). Seeded day: an Exception (NGFGN2034035.PRICE −3.02%), a stale Warning (NIBOR 3M), a Fallback (forward points 1Y from VENDOR_B), Sarah Ojomo's pending override (XS2703150412.PRICE), NIBOR 6M Missing and its renamed code NGN_NIBOR_6M Unmapped.

**Governance engine** (`validateValue`): format, zero/negative, range (hard errors, MDG-020/028), bid above ask (MDG-023), tolerance % or absolute (Exception or hard error, MDG-021), cross-source (MDG-025), stale (Warning, MDG-022), spread (Warning, MDG-024).

**Approvals (four-eyes, MDG-007).** Overrides, code links, corrections and history loads are requests (`MDR-`) that open `…/requests/:id` from Home › My Work (Approve / Reject with reason). The day set opens **SCR-04 Sign-off and Publish** (`…/sign-off/:id`): Day Set, Submitted by, Status, Checker Comment; eight **Checks** (values present, no hard errors, overrides approved, warnings confirmed, fallbacks to approve, unmapped handled, checker is not the maker, before deadline); **Summary by Group**; **Published Versions** (intraday I-14 then V1); **Approve and Publish** (refused while a check is red, MDG-033) or **Reject** (comment required, back to Open). Publishing writes V1 to the time series and supersedes the intraday version. The signed-in user is the maker of their own requests and day set, so another user approves them; the seed gives the checker work: Sarah Ojomo's override and the second legal entity's day set (submitted by her).

**SCR-05 History and Correction.** *History*: Item, Date From/To, Data Class, Versions; a line with the official count and the **missing-days** check; grid Effective Date, Tenor, Version, Value, Source, Captured, Approved, Published, Flag (Observed, Carried forward, Fallback, Manual…), Status (Official, Superseded); Export; row ⋯ **Request Correction** opens **05A** (Item/Date/Version, Published Value, Corrected Value, Reason Code, Evidence (MDG-040), read-only **Impact** of consumer reads with the money at stake, Downstream Action when the setting is *Notify and owner decides*); approval publishes V(n+1) and supersedes the old one. Seeded: a restated USD/NGN close two days ago (V1 superseded, V2 official). *Audit Trail*: Object, User, Date filters, search; Time, Event (E01…E18), Item, User, Before, After, Reason; read-only.


> **Rebuilt 16 Nov 2026 from EGORA-BRD-LIM-002 v1.1 (Limit Configuration).** The earlier ten sub-modules (Country, Global Position, Desk Limit…) were removed. The Market Risk menu keeps Valuation, Market Quotes, Market Data Governance, Yield Curves and Pricing and Revaluation as placeholders; old `/market-risk/limit…` addresses open Configuration › Limits.

### 18H.1 What is in, and where

| BRD screen | Where it lives |
|---|---|
| SCR-01 Limit Type Configuration | **Configuration › Limits › Limit Types** (`/configuration/limits/types`, first on the Limits menu; moved out of Static Data › Domain Data on 7 Dec 2026 — the old Domain Data address forwards here, and Domain Data and the Domain Registry no longer list it): the structured domain **`limitType`** on **its own page** (`LimitTypesPage.jsx`, 8 Dec 2026 — not the Domain Data item screen): PageHeader *Limit Types*, a panel *All limit types* (count) with **+ New Limit Type** top right and the limit-type table (S/N · Code · Name · Group · Limit Object · Measure · Status · ⋯ Edit / Deactivate / Recycle), and the **New / Edit Limit Type pop-up** (md Modal, two columns, every field below; New opens filled in: DESK_NOTIONAL *Desk notional limit*, Market, Desk, Outstanding notional, Soft limit, 80.00, 100.00, Allowed, 12). A new type is Active at once. Above the table (8 Dec 2026): search "Search code, name, object or measure" and the **Filter** panel — Category, Type (Single / Group), Limit Object, Status. **A row opens the type's view as a slide-out from the right** (`Drawer`): title = name, the code under it; the status pill and "Used by n limits"; one **two-column label / value table** (the shared `KvTable`, §6.3: 12px-radius stroked box, label column 40% on the soft grey surface with a hairline right edge, values bold and tabular, hairline rows, purple-50 hover) in three groups under small uppercase purple header rows — **Limit type** (Code as a grey mono chip, Name, Type *Single / Group*, Category, Limit Object, Measure), **Defaults for a new limit** (Control as a tag — amber Soft, red Hard — Warning at %, Limit level %, Temporary excess, Review cycle *Every n months*) and **Record** (Created who · when, Last modified); footer **Deactivate** (disabled while limits use it, LMT-011) and **Edit** (opens the Edit Limit Type pop-up). (fourteen shipped types: CPTY, CPTY_GROUP *Counterparty group limit*, TRADER_GROUP *Trader group limit*, DEALER_GROUP *Dealer group limit*, BOOK_GROUP *Trading book group limit*, SETTLE, COUNTRY, ISSUER, DEALER, PRODUCT, TRADING_BOOK, TENOR, NOP, STOPLOSS; the four group types have Group = Yes). The table shows Code, Name, **Group** (Yes / No), Limit Object and Measure; the edit pop-up has a **Group** switch (a group type's limits get the Group panel and Group Members; the Limit Type pop-up shows it as Type *Group / Single*) and adds Category, Default Control, Default Warning %, Default Limit Level %, Temporary Excess and Review Cycle (optional). Code, group, category, object and measure lock once a limit uses the type (LMT-010); a type in use can't be deactivated or recycled (LMT-011); a Regulatory type must be Hard and can't allow excess; warning % must be below level % (LMT-006). |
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
| `/configuration/limits/types` | Limit Types (the `limitType` records; New Limit Type, Edit, Deactivate, Recycle) |
| `/configuration/limits` (`?view=summary`) | Limit Definitions (table or summary) |
| `/configuration/limits/new` | New limit (opens filled with a sample counterparty limit, Submit ready) |
| `/configuration/limits/:id` (`?edit=1`) | A limit's view; Edit in place |
| `/configuration/limits/hierarchy` (`?h=`, `?node=`) | Limit Hierarchy |
| `/configuration/limits/monitoring` (`?limit=`) | Limit Monitoring, with the deals of the picked limit |
| `/configuration/limits/alerts` (`?alert=`) | Opens Limit Monitoring with that alert's limit and the alert picked |

Menu (7 Dec 2026): **Limit Types** · Limit Definitions · Limit Monitoring · **Check Transaction** · **Day End**. Breadcrumbs: *Home › Configuration › Limits › Limit Definitions › LIM-000311*, *… › Limits › Limit Monitoring*, *… › Limits › Check Transaction*, *… › Limits › Day End*.

### 18H.3 Limit Definitions

* **Table:** Limit ID · Limit Name · Type · Entity · Limit · Usage (hairline bar, amber from the warning level, red over the limit level) · Expiry · Status · row menu (View, Edit, Recycle). Filters Type / Entity / Status, search, CSV export.
* **Form (New and Edit):** the standard **two-column layout** (layout toggle in the header), four fields a side, two rows each (18 Nov 2026): left Limit Name | Limit Type, Warning % | **Allow temporary excess, max %** (the tick is the label of the Max Excess % box); right Effective Date | Next Review Date, Expiry Date | On Expiry. **Legal Entity and Limit Owner are not asked for**: a new limit keeps the defaults (LE_001, RISK_01) and the view still shows them. Superseded (17 Nov): five a side with Legal Entity under Limit Type and Limit Owner last. With the toggle off it is one General block in the same order. Control Type, Limit Level % and Approval Reference are not asked for: control and level come from the limit type. Then **Limit Details: {type}**, and for a group type **Group Members**, each full width. Lookups show names, not codes. Superseded (16 Nov): left Limit Name, Legal Entity, Limit Type, Limit Owner, Approval Reference, Effective Date, Expiry Date; right **Control Type** (two radio buttons), On Expiry, Limit Level %, Warning %, **Allow temporary excess** (under Limit Level %) with **Max Excess %** beside it (greyed until ticked), Next Review Date. Then **Limit Details: {type}** full width. The in-place Edit groups the same fields as *General and Dates* and *Controls and Review*. BRD fields 1–17. Limit Name (follows the object until typed over), Legal Entity, Limit Type (lookup to Limits › Limit Types; read-only after first save, LMT-038), Limit Owner, Approval Reference; Control Type (Soft / Hard; always Hard for Regulatory), Warning %, Limit Level %, Allow temporary excess (only when the type allows it), Max Excess %; Effective, Expiry, Next Review, On Expiry. Picking a type copies its defaults and shows its panel, with sample values filled so Submit stays ready.
* **Panels:** Counterparty (counterparty, parent group limit: fills itself with the counterparty's own live group limit for the same entity, offers only that one, and is greyed out when there is none, LMT-003; currency, amount, max tenor, product scope) · Group (group, parent, currency, amount, scope; then **Group Members**: a tree of counterparties, each with an optional allocation, *+ Child* to add one under it, a bin to remove it with its children, *+ Add member* for a top-level one; picking the group fills it with the group's counterparties; a counterparty can be a member once) · **Trader group** and **Dealer group** (team, currency, amount, scope; a dealer group also max per deal and per day; the members are **people of the picked team**, each with an optional Allocation in a trader group (18 Nov 2026: the Location column is gone, every group type keeps Allocation); the pickers offer only that team's people, with Team, Location and Desk columns) · **Trading book group** (book group, measured on, currency, amount; the members are the book group's trading books). What a group type's members are follows its Limit Object: Trader group, Dealer group (or Dealer), Trading book group (or Trading book), anything else counterparties (17 Nov 2026) · Settlement (counterparty, currency, daily payment amount, payment currencies, counted on, released when) · Country (country, kinds covered, currency, amount, counterparties covered) · Issuer · Dealer (max per deal, per day, tenor) · Product (desk, product type, sub-products, measured on, book scope) · Trading book · Tenor (applies to a counterparty or a product type) · NOP (method, capital base, long/short %, computed long/short amounts) · Stop-loss (desk, dealer or trading book; period). Read-only fields are filled by Egora.
* **Save checks** list every failure with its code: LMT-001 required, LMT-003 the parent must be the counterparty's group limit, LMT-004 one active limit per entity + type + object, LMT-005 amount above zero, LMT-006, LMT-007 dates, LMT-040 NOP percentages.
* **View:** list on the left; hero; approval banner (maker ≠ checker); fact cards Limit · Usage · Available · Next review (a tenor limit shows Max tenor · Expiry · Effective · Next review); General, Controls, Dates and Status, Limit Details (with *Monitor usage*), Group Members (a group limit: the tree with each allocation; people show their location as a small tag); Activity; **Recycle** at the bottom, refused while deals use the limit (LMT-023). An approved edit makes a new version.

### 18H.4 Hierarchy, Monitoring, Alerts, Approvals

* **Limit Hierarchy:** a hierarchy picker (HIER-LE_001-CREDIT / -MARKET) and the tree on the left. On the right: a pending-change callout (Approve / Reject), Node Details (node limit, parent, Sharing Mode, Max Over-allocation %, parent amount, sum of children with LMT-008), Child Limits with a parent row, and **Room for a New Deal** (the smallest availability up the path is binding). Add Child, Move Node (never under itself or its child, LMT-009) and Save all go for approval.
* **Limit Monitoring, with Breach & Alerts inside** (17 Nov 2026, tidied the same day): no fact cards above the list. Each list row is just the name, the limit type and the usage bar (*All / Warning+ / Breached / Alerts* filter on top). On the right: hero (a breached limit shows a larger red **Breached** badge whose alert icon blinks; still for reduced motion), the **Usage** strip (one compact line: % used and the amounts, a small Warning / Limit legend, the bar under it; no Open limit link), eight compact fact cards (the limit: Limit · Used · Available · Usage; all limits: Active · In warning · Breached · Reviews due), then for a limit with alerts **Breach & Alerts** as **amber banners** (3 Dec 2026), one per alert, most urgent first: amber fill with a 4px amber left edge and a round amber icon (siren for a breach, triangle for a warning); top line the alert ID (mono), the type in bold, its status pill and an "escalated to …" chip; on the right the raised time · usage at alert · owner; under it what happened; the actions at the bottom right: Acknowledge (open only), Escalate (until escalated) and **Resolution** (*View resolution* once resolved) — Resolution slides in from the right with Root Cause, Action Taken, Resolve By and Comment, and Cancel · Save · Resolve. A resolved alert turns grey. `?alert=` rings its banner. Then Limit and Deals. No alert history on the page: who raised, acknowledged, escalated, saved and resolved each alert is in the **Activity** panel (the icon in the header), with the limit's own history. Earlier layout, for reference: as-of time with Refresh (amber after 10 minutes, LMT-027) and Export in the header; fact cards Active · In warning · Breached · Reviews due in 30 days. Under them, **the limits on the left** (search, *All / Warning+ / Breached*, each row the object, "LIM-… · type" and its usage bar; highest usage first) and **the picked limit on the right** (`?limit=`, else the top one): hero with the usage status, fact cards Limit · Used · Available · Usage, a **Usage** meter (filled to the usage, the warning and limit levels marked; *Open limit*), the **Limit** details (name, type, entity, owner, control, warning, level, temporary excess, next review, open alerts), then **Deals Using This Limit** with a total that equals Used.
* **Breach & Alerts** (its own page until 17 Nov 2026, now inside Limit Monitoring): Export in the header; **the alerts on the left** (search, *Not resolved / All*, each row the object, "ALT-… · type", the usage and status), **the picked alert on the right** (`?alert=`): hero, fact cards Usage at alert · Usage now · Limit · Escalated to, **Alert** details (raised, limit, type, owner, object; *Monitor usage*), **Resolution** with Acknowledge, Escalate (to Head of Risk), Save and Resolve in its header (Resolve needs root cause, action, resolve-by date and comment; a breach still over its limit can only be closed as *Accepted by Risk Officer*, LMT-017), and the **History**.
* **Check Transaction** (3 Dec 2026, `/configuration/limits/check-transaction`, `pages/LimitToolPages.jsx`, logic `data/limitCheck.js`): what the deal screen asks the Limit Service before anything is saved; nothing is stored. **Top:** one compact line (two at most on narrow screens) — Product · Counterparty · Amount (m) · Currency · Tenor (days) · Dealer · **Check**, opening filled (MM Placement, Bank A Plc, 5,000, NGN, 30, Chinedu Okafor); each has an ⓘ. **Below:** *Result for MM-2026-000508* with the count of limits that apply and the verdict pill on the right (Stopped — not saved / Goes ahead — with alerts / Passes — with warnings / Passes / No limit applies); the table Limit (name; ID · type · Hard/Soft) · How it counts · Before · This · After · Line (m, with currency) · Usage after (bar) · Outcome (pill Pass / Pass — warning / Over — soft limit / Stopped, the code, one line why); the verdict sentence under it. Which limits apply: counterparty (product in scope), its group, settlement (currency among payment currencies; value date = business date + 2, before 0), country (counterparty's country and kind), tenor (by counterparty or product), dealer (per deal and per day), dealer group (the dealer's team), product (product and the dealer's desk). Over the limit level: hard → Stopped (LMT-014), soft → Over — soft limit (LMT-013); from the warning % → Pass — warning; a dealer's per-deal maximum stops a single larger deal. **A row opens its detail from the right:** the outcome box, The transaction, Usage (before, this — with the conversion when the currency differs — after, line, available or over, and the bar), The limit (control, currency, warning, level, temporary excess, expiry); Close · **Open limit**.
* **Day End** (3 Dec 2026, `/configuration/limits/day-end`): what the service does on its own at each business-date roll; a preview, nothing is stored. An info callout *A limit can be passed without a new deal* explains it; then one line: USD/NGN rate at the close (1,500) · Market value move, trading books % (0) · Advance the business date by (1, 7, 14 or 35 days) · **Run day end**, each with an ⓘ explaining it (try 1,650; try +6; 35 days passes the issuer limit's expiry). **What will be checked** (every active limit with a line: Limit · Expires with "in N d" · Review · Excess until · Usage) loads first; Run day end opens a **pop-up that plays the run**: *Running day end for <date>…* with the rate, market move, roll and run time under the title, a progress bar with the % and the seven steps as tiles (Waiting → spinner with what it is doing → tick with its count, amber when limits expire or alerts are raised), about 0.65 s a step; the button reads *Running…* meanwhile and *Run in background* closes the pop-up without stopping the run. When the last step ends the title becomes *Day end result for <date>*, the result table appears under the steps and the button reads Close; and the same result stays at the bottom of the page as **Last run result** (kept while the app is open): seven step tiles (Revalued, Daily measures reset, Limits expired, Review warnings, Excesses ended, Stale reservations released, Alerts raised — amber when any) and the changed limits: Limit · Usage before · Usage after · Used (m) · What happens (pills: Revalued, Daily measure reset, Expired, Review due / overdue, Excess ended (over limit), Breach (passive), Still over, Warning, each with one line). Revaluation: USD usage on NGN limits (FX deals) moves by rate / 1,500, NGN usage on foreign-currency limits (40% of usage) by 1,500 / rate; market-value measures move by the %; dealer, dealer group, settlement, "amount dealt today" product and daily stop-loss measures reset to zero.
* **Field ⓘ tooltips** (3 Dec 2026, `components/InfoTip.jsx`): every field's ⓘ (TextField, SelectField, LookupField, MultiSelectField, TextAreaField, product fields) opens a designed dark tooltip on hover or focus — the field name, then what it is for and where it is used — in a portal so nothing clips it, flipping below near the top. The limit form's important fields carry these texts (`data/limitInfo.js`).
* **Approvals:** no Approval Queue page. Requests (new limits, limit changes, hierarchy changes) reach the Risk Officer as items in **Home › My Work**; the decision is made on the record (maker ≠ checker, LMT-020).

### 18H.5 Where things live in the code

| What | File |
|---|---|
| Routes, sections, paths | `src/config/limits.js`, `src/pages/LimitRoutes.jsx` |
| Data: reference lists, panels, validation, seeds, usage, deals, hierarchy, alerts, requests, summary | `src/data/limits.js` |
| Limit types | `src/data/domains.js` (`limitType`, `home: /configuration/limits/types`), `src/pages/LimitTypesPage.jsx` (its own page since 8 Dec 2026; a one-line `LimitTypesPage` wrapper in `src/pages/LimitPages.jsx` routes to it) |
| Form fields | `src/components/LimitFields.jsx`; usage bar `src/components/LimitBits.jsx` |
| Pages | `src/pages/LimitPages.jsx` (definitions, summary, new, view), `src/pages/LimitOpsPages.jsx` (hierarchy, monitoring, alerts, approvals), `src/pages/LimitToolPages.jsx` (Check Transaction, Day End; logic `src/data/limitCheck.js`), `src/pages/LimitPages.css` |
| Lookups | `limitType`, `limitCounterparty`, `limitGroup`, `limitCountry`, `limitIssuer`, `limitDealer`, `limitBook`, `limitParent` in `src/data/lookups.jsx` |
| Breadcrumbs | `src/hooks/useLimitCrumbs.js` |
| Home and dashboards | `useWorkflowTasks` in `src/data/dashboardData.js`; cards Limit Utilisation, Limit Watch, Limit Alerts, Limits by Status |

## 18M. Messaging (Financial Messages)

**24 Nov 2026 — built from the Kachasi "Messaging › Financial Messages" rebuild spec (prototype v103), in Egora terms and on Egora's design system** (purple, not Kachasi's navy; our shared components; list-left / record-right view pages; create forms open prefilled in the two-column layout; no helper text; approvals only through Home › My Work). Kachasi's trade-finance words map to treasury: *instruments* are **deals** (Operation › Deals) and **settlement transfers** (Configuration › Settlement › Transfers); *Inflows* are **Settlement › Transfers**; *products* are the deal products (`DEAL_PRODUCTS`); our bank is **Meristem Securities Limited, `MERINGLAXXX`**; customers and counterparties come from Legal Entities; the nostro correspondents are JPMorgan Chase NY (`CHASUS33`, USD), Deutsche Bank Frankfurt (`DEUTDEFF`, EUR) and Standard Chartered London (`SCBLGB2L`, GBP). Demo times follow the real clock (`ago`, `hoursAgo`, `daysAgo`), so waiting times and alerts always read as live.

### 18M.1 Where it sits

> **Parked 24 Nov 2026 — Overview, GPI Tracker and Incoming Product Map are off the menu.** Messaging shows only **Incoming Messages** and **Outgoing Messages**. The three are hidden, not deleted: `hidden: true` on the GPI Tracker and Product Map entries in `config/messaging.js` (the menu lists `MESSAGING_SHOWN`); `/messaging`, `/messaging/overview`, `/messaging/gpi-tracker/*` and `/messaging/product-map/*` redirect to Incoming Messages (`MESSAGING_START`); `useMessagingTasks` returns only Outgoing approvals; the list pages have no back arrow; their pages, components and data stay in the code (§18M.1 landing, §18M.3, §18M.4 below describe them for when they return — restore steps are in the comment in `App.jsx`). **Product mapping is being redone**: instead of a separate product map, each product will carry its own **Message Type** chosen when the product is created (Static Data › Products and the FX / deal product set-up) — to be built with the product view.

**Sidebar › Messaging** (after Operation): Incoming Messages, Outgoing Messages, then the **Messaging Framework** screens (25 Nov 2026, from the BRD *Messaging Framework* EGR-BRD-MSG-001 v1.0): **Exception Workbench**, **Message Set-up**, **Sender Set-up**, **Template Library**, **Catalogue & Gateways** (§5.2). Change Approvals (the BRD's Screen 5) is not on the menu: every set-up change is a request a second person approves from **Home › My Work**, which opens `/messaging/approvals/:id` (§18M.9). The BRD's desktop-window chrome (Minimize / Maximize, status bar) and its orange/blue field numbers are not built: Egora pages follow the app's own design system.

**Messaging Framework — shared domain data** (`src/data/messaging/framework.js`, configuration not code): product types (ALL, the six deal categories as product groups, the 27 products), event types grouped (trade status, transfer status, rates and securities, exception status, others: FX_VALUATION, LIQUIDATED_POSITION, ACCOUNT_STATEMENT), the **14 message types** of BRD §7.1 (CONFIRM, SUPPLEMENT, EXERCISE_NOTICE, TICKET, PAYMENTMSG, RECEIPTMSG, RECEIPT_ADVICE, PAYMENT_ADVICE, SEC_DELIVERYMSG, SEC_RECEIPTMSG, RATE_RESET, PRICE_FIXING_ADVICE, ACCOUNT_STATEMENT, MC_STATEMENT — what each is, when it starts, who gets it, typical SWIFT output), processing orgs with parents and contact types, receivers, receiver roles (CounterParty, Processing Organization, Agent, ConfirmReceiver), contact types, languages (EN mandatory; FR, DE, ES, AR right to left), address types, format types (incl. SWIFT Near / Far leg for FX Swaps), the **compatibility table** (Address Type → Gateway → formats → what the contact needs), the **24 gateways** of §5.2 with region, phase, adapter and health (only Phase 1 gateways are offered in set-ups), registered sender adapters and `resolveAdapter()`, JMS queues, SD filters, generation modes, audit filters and the three audit modes with `regenerates()`, the §6.4 precedence table, the message lifecycle (§4.2) and matching statuses (§8.2) with pill tones, request types and statuses, `messageRef()` ([ORG]-[TYPE]-[YYYYMMDD]-[SEQ]), the §6.11 **validation texts used word for word** (`VALIDATION`), the full **catalogue** (114 MT + 59 MX with phase) and the MT↔MX translation pairs. **Breadcrumbs** (`hooks/useMessagingCrumbs.js`): Home › Messaging › <screen> › <record>, e.g. … › Outgoing Messages › MT300 (EG26112486950); every crumb but the last is a link.

**Landing page** (`/messaging/overview`, `MessagingHomePage`): title **Messaging**; a search box "Search messaging tables, templates, SWIFT message types, or regulatory forms…" that matches each card's name, description, reference code, keywords and group; two columns — left a panel **Message Groups (3)** listing *Financial Messages (4)*, *Regulatory Messages (2)*, *Gateway IO Message (1)* with how many cards match the search (the chosen group in purple-50 / purple-700); right the group header ("Financial Messages", "SWIFT MT and MX messages: tracking, product map, incoming and outgoing messages · 4 tables") and its cards, two per row. A card: a 38px pastel icon tile (GPI Tracker `Radar` purple, Product Map `Route` blue, Incoming `MailOpen` green, Outgoing `Send` amber), the title, a grey badge (gpi · Product Map · Inward Queue · Outward Queue), the description, the reference code in monospace (FIN-GPI-00, FIN-MAP-02, FIN-INC-04, FIN-OUT-05) and **View details →** (purple text) that opens the screen. Regulatory Messages (CBN FX Returns, NFIU Reports) and Gateway IO Message (Gateway Message Log) are listed with "Not available yet" in place of View details. While searching, a group with no match gives way to the first group that has one; nothing at all → "Nothing matches".

**Tabs on Messaging pages** use the deal view page's segmented icon track: `<div className="tabs-track"><Tabs … /></div>` (CSS in `components/Tabs.css`, shared with `.deal-tabs` on the deal page and the Service History slide-out). It is one grey track spanning the width. Tabs share it equally, each with a lucide icon, its label and its count chip, and are split by hairlines. The selected tab is lifted onto white with purple text. No tooltip on hover. On a page (not inside a panel) the track sits on a white strip (padding 6, radius 14).

### 18M.2 Shared pieces (`src/data/messaging/common.js`, `src/config/messaging.js`)

* `OUR_BANK`, the bank directory `BANKS` (BIC, name, city, country, on gpi), `bankByBic`, `NOSTROS`.
* `PEOPLE`: Ngozi Okafor (Treasury Ops Maker), Femi Adewale and Grace Williams (Treasury Ops Checkers), Omotoyosi Iodeyeyiwa (Payments Supervisor), Sarah Ojomo (Settlements Maker), Chinedu Okafor (Messaging Setup Admin), John Doe (IT Support); the signed-in user is Pamela Ogochukwu.
* `MESSAGE_TYPES` (treasury catalogue: code, name, builder group, who normally sends it, MX, MT⇄MX pair, payment, retired) and `BUILDER_GROUPS`: Free format and queries · Answers to another bank · **Deal messages** (Kachasi's "Instrument messages") · Payments (ISO 20022).
* Code lists word for word from the spec: gpi ACSP reasons G000–G004, reject reasons, recall reasons, NAK codes, intake issues with what to do, SWIFT query types.
* Rules: character sets X and Z (R1), the BIC pattern (R4).
* Wording: `fmtStamp` "07 Oct 2026 · 9:12 AM", `fmtDay`, `fmtMoney` "USD 1,200,000.00", `elapsed` "1 d 16 h 55 min" (R14), `uetrFrom`, and a small `createStore`.
* Stores (each `useSyncExternalStore`): `gpi.js`, `productMap.js`, `incoming.js`, `outgoing.js`; `tasks.js` gathers every Messaging approval for **Home › My Work** (`useWorkflowTasks` in `dashboardData.js`).
* `StatusPill` takes `tone` and `label` overrides (e.g. "Matched" in green, "1 of 2 approvals") and knows the Messaging statuses: Released, ACK, NAK, Waiting for approval, Not matched, Technical issue, Failed at intake, Linked, Needs action, Done, Credited, Recall requested, Awaiting approval, Awaiting response, Waiting for answer, Declined, Declined by supervisor, Accepted.

### 18M.3 GPI Tracker (`/messaging/gpi-tracker`, `?tab=overview|outgoing|incoming|recalls`, `?status=`; `/messaging/gpi-tracker/:uetr`)

Follows each cross-border payment bank by bank, shows who holds it, answers recalls both ways and flags what is late. Data `src/data/messaging/gpi.js` (`gpiStore`); pages `src/pages/GpiTrackerPages.jsx` + `Gpi.css`; dialogs `src/components/GpiDialogs.jsx`; the Activity SWIFT tab `src/components/GpiSwiftComposer.jsx` (through the optional `extraTab` prop of `RecordActivity`).

**Page frame:** PageHeader (back → Messaging overview), title **GPI Tracker** + ⓘ "Follow each payment through the banks, see where it is held, answer recalls both ways, and act on what is late." Tabs in a white bar: **Overview** · **Outgoing payments** [total][red: to act on] · **Incoming payments** [total][red] · **Recalls** [total][red: waiting on us]. Overview on the first visit, then the last tab used (localStorage `egora.gpi.lastTab`).

**Overview**
* Limits strip (purple-50) reading the four limits in words ("Alerts when a bank holds a payment over 4 h, 24 h end to end, confirm incoming within 120 min, no update after a bank not on gpi over 24 h") + **Change Limits** → right drawer: Held at one bank (h, default 4) · End to end (h, 24) · Time to confirm an incoming payment (min, 120) · No update after a bank not on gpi (h, 24), each with ⓘ; footer **Defaults** / **Save**.
* Six tiles (click → the filtered list): In flight ("2 EUR · 3 USD · USD 3.7m in total") · Credited ("average 2 h 33 min") · Beyond a limit ("n outgoing · n incoming") · Returned or rejected ("funds coming back") · Recalls open ("n waiting on us") · Incoming to confirm ("our gpi obligation").
* **Needs Attention Now** (red heading + red count + ⓘ "Beyond a limit, returned or rejected, our confirmation due, or a recall waiting on us"): S/N · Payment (reference chip; direction · amount) · Customer → counterparty · What needs doing (the alert in words, wrapping) · Status · ⋯ (View payment). Order: a recall waiting on us → beyond a limit → our confirmations due → returns.
* Charts (Outgoing by Status, Speed to Credit) behind `SHOW_OVERVIEW_CHARTS = false`.

**Outgoing payments:** search "UETR, reference, customer, counterparty, BIC, bank or amount"; **Status**: Needs action, Beyond a limit, Still moving, In progress, Credited, Returned, Rejected, Recall requested. Columns: S/N · Reference (chip + MT103 / pacs.008) · Customer → beneficiary · Amount · **Where it is** (one dot per bank — dashed not reported, purple reported, green ACCC, red RJCT — then "holder bank · ACSP G00x" or "With us · …", "There 1 d 2 h · 1 d 6 h in all" / "Took 3 h") · Status · **Action due** (bold words + short chips Confirm due, Our SLA, Nostro, Pending, Stuck, No word, End to end; red when beyond a limit; the full sentence on hover) · Last update · ⋯ (View payment; Stop and recall / Request return of funds). Row click opens the payment. Empty: "No payments found. Try a different search or clear the filter."

**Incoming payments — search first** (redesigned at the user's request): a centred column (max 620px) on a soft purple-50 → blue-bg card with a faint dot pattern; a small inline SVG of three bank nodes on a dashed route ending at a globe; "Find an incoming payment"; a 44px search "UETR or reference" with **Search** beside it; a "Try BARC26112409921" chip that fills the box; **Recent** (last 4 opened, localStorage `egora.gpi.recent`) chips; "Show all received payments →" — no help line under the title. Exact match on UETR or reference: empty → "Enter the UETR or reference."; an outgoing hit → "That is an outgoing payment. Find it under Outgoing payments."; none → "No incoming payment with that UETR or reference yet. Check it with the sender; it may still be on its way to us." The all-payments view is the outgoing table with "Payer → our customer" and "← Search by UETR or reference instead"; row ⋯ adds **Confirm Credit in My Work**, **Mark Pending**, **Reject and Return** while the payment is with us. Action due here can be Answer recall, Match in My Work (G004) or Post in My Work (G002).

**Recalls:** SegmentedControl Incoming recalls (n) / Outgoing recalls (n). Columns: S/N · Payment (reference; customer) · Other bank (name; BIC) · Amount · Reason (code; words) · Status (Awaiting approval + "In My Work · TSK…"; Awaiting response; incoming waiting adds red "Response due in …" / "Response overdue by …"; Declined shows "Declined by supervisor"; Accepted; Rejected) · Requested (date; by) · ⋯ (View payment / Answer recall; Open in My Work; demo **Simulate Their Answer** on our recalls awaiting a response).

**Payment page** (list-left / record-right; left list "Out / In · amount · status" with search):
1. Header: **Open deal** (outgoing with a deal) / **Open payment** (incoming → Settlement › Transfers) · **Download PDF** (toast "Journey downloaded"; a plain-text journey, the app has no PDF library) · **Stop and recall** (before credit) / **Request return of funds** (after credit) when allowed · Activity icon.
2. Hero: arrow icon; tag "Outward · pacs.008"; "EUR 1,200,000.00 to HeidelbergCement AG" (incoming "… for <our customer>"); "Paid by … · reference … · started …"; the UETR chip; status pill.
3. Fact cards: Instructed · Taken by banks on the way · Credited ("—" while moving, "Nothing (returned)") · Total time ("Still moving"); under them "≈ NGN … at … NGN/EUR" when the currency differs.
4. Banners, most urgent first: incoming recall (red; Reject / Accept) · alerts merged into one (red when beyond a limit; **Chase <bank>** logs a chase in Activity; Open in My Work when it is with us) · **Possible duplicate of <ref>** (amber; "same invoice …, same amount and beneficiary"; View it) · **It is with us · 4 d 19 h 5 min** (blue, red when late; Match Nostro Entry (G004) · Mark Pending · Reject and Return · Confirm Credit — disabled until the nostro is matched) · **Our recall** (its stage and next step; Approve / Decline for a supervisor who did not request it; Simulate Their Answer once sent) · **Our return** (Approve / Decline likewise) · **Returned** (rose; amount back, charges, reason and note; View SWIFT Message).
5. **Journey** ("n banks · n reported"): numbered cards joined by a line — bank, BIC, role (Ordering bank, Our bank, Correspondent, Intermediary, Beneficiary bank), on gpi / not on gpi, hop state (Passed on, With this bank now, Credited, Rejected, Not reached yet, Can't track), reported time, code + meaning (e.g. G002 "Credit may not be the same day"), charges taken, "Reported by us", note. For a returned payment a rose **Return Journey** follows back to us (bank, BIC, step, reason, charges, amount back, "Money back with us" time).
6. **Tracker updates**: Bank · Status (ACSP G000…) · Reported · Meaning.
7. **SWIFT Messages**: Message · Direction · About · Date · 👁 → right drawer with **Readable / Raw** (Copy); the payment (MT103 / pacs.008), a return (MT103 RETN / pacs.004), our return, a recall (MT192 / camt.056) and its answer (MT196 / camt.029), and queries sent.
8. **Activity** with tabs Comment · Email · **SWIFT**: To (any bank on the route except us; default the holder) · Send as (Query · camt.110 / Query · MT 199 / General · MT 999; default camt.110 for pacs.008, MT 199 for MT103) · message (~6 lines) · **Pre-fill** · **Expand** (large editor with a character count) · **Preview** (Readable: To, Through, Message, Our reference, About payment, UETR, Amount, Text; Raw + Copy) with the MT rules (field 79 in capitals, ≤ 50 characters a line, ≤ 35 lines, SWIFT characters; MT 199 block 3 `{111:001}{121:UETR}`; reference shortened to 16 characters, e.g. MER-PAY-26112300004 → MERPAY26112300004 trimmed; "PLEASE PASS TO …" through the bank next to us when not adjacent) · **Send** (toast "Sent to <bank>. It is also in Outgoing Messages."; recorded in Activity; added to Outgoing Messages as Sent; no approval — queries move no money). The quick-phrase row and field help are behind `SHOW_QUICK_PHRASES` / `SHOW_FIELD_HELP = false`.
9. The "Linked in Egora" card (message, posting, deal, transfer) is behind `SHOW_LINKED_CARD = false`; a possible duplicate shows as the amber banner instead.

**Dialogs** (open prefilled): **Stop and recall / Request return of funds** (reference, amount, beneficiary; Reason with DUPL preselected for a possible duplicate — "Choose a reason."; NARR needs a note — "Explain the reason for the other bank."; **Submit for Approval** → Payments supervisor in My Work, "It is in My Work for approval.") · **Mark Pending** (radio G002 / G003 / G004 + note to the sender; Send; reported at once, no approval) · **Reject and Return** (AC01, AC03, AC04, AC06, AM04, BE01, RR03, RR04, MS03 + note; Submit for Approval) · **Accept recall** (optional note → Accepted; the payment Returned, funds back by pacs.004) · **Reject recall** (note required) · **Confirm Credit** · **Decline** (note).

**Rules:** R12 alerts from the limits for every payment not final (Credited, Rejected, Returned are final): OUR_DUE, OUR_SLA, NOSTRO, PENDING, STUCK, BLIND, E2E (§5.8 labels and fixes). R13 Action due order: Answer recall → Contact customer (returned / rejected) → Match in My Work (G004) → Post in My Work (G002). R14 elapsed "d h min". R15 recall only on outgoing, no open recall, not Rejected or Returned; four-eyes. R16 Confirm Credit needs the nostro match; Mark Pending needs a reason and a note; Reject and Return needs approval. Our own reports for incoming: ACSP G004 on arrival without cover, G002 once matched, ACCC when posted. Recalls and returns are Home › My Work tasks (`useGpiTasks`, category `messaging`); nobody approves their own.

**Data:** payment `{ uetr, direction, ourReference, customer, counterparty, messageType, instructedAmount, creditedAmount?, currency, chargeBearer, startedAt, hops[{ bic, bank, role, onGpi, status?, reason?, at?, deducted?, note?, explicit? }], returnHops?, returnedAmount?, returnNote?, dealRef?, transferRef?, duplicateOf?{ ref, uetr, why }, inward{ pending?, reject? }, messages[{ type, name, direction, at, summary, readable, raw }], activity[] }`; recall `{ id, uetr, direction, reference, customer, counterpartyBank, counterpartyBic, amount, currency, reason, note, requestedAt, requestedBy, taskReference, status, approvedBy?, answeredAt?, answerNote? }`; limits `{ hopHours 4, e2eHours 24, inboundMin 120, nonGpiHours 24 }`.

**Demo** (times relative to now): outgoing — MTN Nigeria → Ericsson (credited); Dangote Cement → HeidelbergCement EUR 1,200,000.00 credited, and a second EUR 1,200,000.00 held at Deutsche Bank 1 d 2 h flagged as a possible duplicate (deal FXS2026/0000122); BUA Foods → Pacific Grain USD 1,750,000.00 returned AC04 (Return Journey); Nestle Nigeria → Swiss Packaging, no word after a bank not on gpi; Lafarge Africa recall awaiting response; Paystack recall awaiting approval; a Meristem pacs.009 to Zenith. Incoming — Paystack from Hartwell Cocoa Trading Ltd, London (BARC26112409921, recall from Barclays waiting on us, our confirmation overdue); Dangote from Sinoma (G004, with us 4 d+); Nigerian Breweries from Heineken (within the limit); MTN from Vodafone (credited); MTN from Ericsson (pending G003). Nostros: JPMorgan Chase NY (USD), Deutsche Bank Frankfurt (EUR), Standard Chartered London (GBP).

**Switches** (`gpi.js`, all `false`, code kept): `SHOW_OVERVIEW_CHARTS`, `SHOW_LINKED_CARD`, `SHOW_QUICK_PHRASES`, `SHOW_FIELD_HELP`.

### 18M.4 Incoming Messages – Product Map (`/messaging/product-map`, `?review=<changeId>`, `/new`, `/:id/edit`)

Which Egora product each incoming SWIFT message (MT or MX) links to. Every add, change, activate or deactivate goes for approval (maker–checker) through Home › My Work.

**List** (`ProductMapListPage`): back to Messaging; title "Incoming Messages – Product Map" with an ⓘ tooltip ("Which product each incoming SWIFT message (MT or MX) links to."); primary **New**. Toolbar: search "Search message type, product, customer, branch…", **Status** (All, Active, Inactive, Waiting for approval). Columns: S/N · Message Type (bold code, name under it) · Product (category under it) · Customer · Servicing Branch · Effective Date (dd Mon yyyy) · Status (Active green / Inactive grey / Waiting for approval amber) · ⋯ (**Edit**, **Deactivate** or **Activate** — both disabled while a change is pending, tooltip "Waiting for approval: wait for this change to be decided."). Pages of 8. Row click opens the review drawer when a change is pending, otherwise the form. Empty: "No results match your filters" / "Try a different search or status."

**Deactivate / Activate** (Modal): "Deactivate map" / "Activate map", the effect in words ("Incoming MT300 messages stop linking to Spot." / "start linking"), Cancel · **Submit for Approval** → the row shows Waiting for approval.

**New / Edit Product Map** (`ProductMapFormPage`): two-column FormLayout with the layout toggle; one "Basic Information" section in two columns; opens prefilled on New (MT299 · Standard Chartered · Any deal · Head Office - MWML · Sarah Ojomo · tomorrow · Active). Fields: **Message Type*** (every MT, then each MX marked "(MX)"; ⓘ "MT or MX (ISO 20022) message"), **Customer*** (lookup: SWIFT CUSTOMER first, then active legal entities; ⓘ "Use SWIFT CUSTOMER for any sender"), **Product*** (lookup: Any deal, Settlement transfers, then every deal product), Product Category (read-only, filled from the product; ⓘ), Send to customer after authorisation (tick box), Home Branch, **Servicing Branch***, Relationship Manager, **Effective Date***, Status (radio Active / Inactive). Errors beside each field and in a summary at the top. Footer note "Fields marked * are required · Submitting sends this to My Work for approval. The map changes once it is approved."; Cancel · **Submit for Approval** → toast "Submitted for approval · PMAP-000120 · Add map · MT299 → Any deal. It is in My Work for approval." and back to the list (a new map shows as Waiting for approval). The form is blocked while a change on that row is pending.

**Approval** (Home › My Work, then the review drawer): task id `pmap-<changeId>`, category `messaging`, "Product map · <action> · <MTxxx → Product>", from Messaging setup, queue "Messaging setup approval queue", status Submitted, path `/messaging/product-map?review=<id>`. The drawer (720px, right): "Product map · <action>", the change id and status pill; facts Item, Map, Action, Submitted By, Submitted, Queue; a **Before / After** table (changed rows amber) with Change, Message type, Product, Product category, Customer, Send to customer, Home branch, Servicing branch, Relationship manager, Effective date, Status; the tick "The details are correct"; footer Back · Return · Reject (each asks for a reason) · **Approve** (enabled once ticked). The maker sees "You submitted this change. Another person must approve it." and no decision buttons; a decided change shows its outcome. Approved → the row is added or replaced, live from its effective date; Rejected or Returned → dropped.

**Rules:** R10 routing (first Active rule for the type whose condition holds — is / starts with / contains, case-insensitive — else the rule with no condition, else Not matched); R11 linkable deals (the target product's deals; all deals for "Any deal"; transfers for "Settlement transfers", Egora's stand-in for Kachasi's "Inflow workflow"); R17 required fields, product category from the product, the maker cannot approve.

**Data** (`src/data/messaging/productMap.js`, pickers in `productMapLookups.jsx`): `ProductMapRow { id, messageType, product, productCategory, customerCode, customer, sendToCustomer, homeBranch, servicingBranch, relationshipManager, effectiveDate, status, pendingId?, isNew? }`; `MapChange { id, action, rowId, before, after, maker, submittedAt, status, decidedBy?, decidedAt?, reason? }`; `ProductMapRule { id, messageType, linksTo, findBy, condition? }`; `RouteCondition { field, op, value }`.

**Demo:** 8 rows — PM-001 MT300 → Spot (SWIFT CUSTOMER) · PM-002 MT320 → Deposit · PM-003 MT330 → Call Account Trade (Access Bank, Lagos Island Branch) · PM-004 MT518 → Bonds (Stanbic IBTC Asset Management) · PM-005 MT545 → Zero Coupon Bonds (CBN, Inactive) · PM-006 MT103 → Settlement transfers · PM-007 MT202 → Settlement transfers (change PMAP-000118 pending) · PM-008 pacs.008 → Settlement transfers (new map PMAP-000119 waiting). 19 routing rules: R01–R03 MT300 → FX Forward (field 72 starts with /FXCONF/FWD), FX Swap (/FXCONF/SWP), else Spot; R04–R05 MT320 → Repo (72 contains REPO), else Deposit; R06 MT330 → Call Trade; R07–R08 MT518 → Zero Coupon Bonds (35B contains NGTB), else Bonds; R09 MT545 → Bonds; R10 MT547 → Zero Coupon Bonds; R11–R12 MT103 / pacs.008 → Spot (70 starts with /FXDEAL/), else transfers; R13 MT202 / pacs.009, R14 MT910 / camt.054, R15 MT950, R16 MT940 / camt.053 → transfers; R17–R19 MT199, MT299, MT296 → Any deal.

### 18M.5 Incoming Messages (`/messaging/incoming`, `/:id`)

Every SWIFT message received, the deal or transfer it links to, and the ones that need a person.

**List** (`IncomingListPage`): title with an ⓘ explaining the stages — **Matched**: linked to its deal or transfer and gone on to its workflow; **Not matched**: someone links it by hand; **Technical issue**: the engine stopped it, for IT; payments and credit confirmations go to Settlement › Transfers. Toolbar: search "Search reference, type, bank, BIC, deal…", **Message type** (All message types + the types present), **Status** (All statuses, Matched, Not matched, Technical issue), **Sort** (Newest first, Oldest first, Reference: A to Z), Export CSV ("Export ready"), Refresh ("List refreshed"). Columns: S/N · Reference (code chip) · Type (code, an amber "n discrepancies" chip, the name under it) · From (bank, BIC under it in monospace) · Deal / Transfer (link) · Amount (right) · Status (Matched green via the `tone` override, Not matched amber, Technical issue red) · Date (day, time under it) · ⋯ (View message, Open deal / Open transfer, Copy reference → "Reference copied"). Pages of 8.

**Message page** (`IncomingMessagePage`, list-left / record-right): header **Copy SWIFT**, **Reply** (not for a technical issue) and the Activity icon. Left: "Type · Reference" with a stage-coloured dot and the bank, with a search. Right: hero (mail icon, type tag, name, "From: bank (BIC)", stage pill, reference and received-time chips); fact cards Deal or Transfer (link), Amount, Received; a **stage card**:
* **Technical issue** (red): "Technical issue · <issue>", the engine's detail, "What to do: …" (§13); no linking.
* **Not matched** (amber): "It could not be linked (no deal found by <field>). It may belong to <product> deals." with **Match by hand**.
* **Needs action** (amber; e.g. an MT300 or MT320 confirmation with discrepancies): "Needs action · n discrepancies · decide by <deadline>", the discrepancies, "The decision is made on the deal.", **Open deal confirmation**.
* **Matched** (green): "Linked to <ref> (<customer>) by product map rule R03: MT300 → Spot, found by Field 22C (common reference)" (+ the condition when there is one), or "… by hand by <person>: <note>" (title "· matched by hand", and "· Done" when done); **Open deal** / **Open transfer**.

Then the **Message** card with a **Readable | SWIFT** switch: Readable groups the fields (Message, Parties, Terms, Amounts and dates, Settlement, Narrative) in faint boxes three per row, labelled "Name · :TAG:", value in monospace; SWIFT shows the raw message on the dark strip. History is in the Activity panel (Received → intake passed or stopped → routed by rule → Linked / Not matched → Done / matched by hand). Mark as done exists in the logic (`handleMarkDone`) with no button yet (spec §19).

**Match by hand** (Modal): the raw message with references and amounts highlighted (whole words only); "<Product> deals n" — a radio list of linkable deals, suggestions first and marked (reference, customer · product, amount); a Note; Cancel · **Confirm** (once one is picked) → Linked, `matchedByHand`, a history step, toast "Matched by hand · <customer> · <product>. It now goes on to that deal's workflow."

**Reply** (Modal): "Reply to MT300", "The builder opens with the receiver, deal and their reference.", a radio list of the answer types that fit (e.g. MT399 / MT299 / MT999 for MT300 and MT320; MT599 / MT999 for MT518); Cancel · **Open Builder** → `/messaging/outgoing/new` with `state.prefill { type, receiverBic, receiverName, instrument { ref, kind }, fields: { '21': theirReference }, replyTo }`.

**Rules:** R18 raw is the truth (readable fields are parsed from `rawContent`: MT `:TAG:` lines, MX leaf elements); R10/R11 from the Product Map; R19 technical issues never reach a deal. Intake issues: Invalid SWIFT message, Duplicate message, Denied by RMA, Not a SWIFT message.

**Data** (`src/data/messaging/incoming.js`): `SwiftMessageRecord { id, direction: 'in', messageType, messageName, reference, counterpartyBic, counterpartyBank, amount?, currency?, date, status: Linked | Done | Needs action | Not matched | Failed at intake, instrumentReference?, instrumentKind: deal | transfer, instrumentCustomer?, ruleId?, discrepancies?, deadline?, docRef?, intakeIssue?, intakeDetail?, whatToDo?, matchedByHand?, matchedBy?, matchNote?, rawContent, history[] }`; stage = Failed at intake → Technical issue, Not matched → Not matched, else Matched.

**Demo** (26 messages IN-026001…026): 10 Matched (MT300 Zenith → FXS2026/0000123, MT320 Access → MMP2026/0000087, MT330 Access → IBC2026/0000154, MT545 CSCS → BND2026/0000045 Done, MT910 JPMorgan → TRF-100219, MT950 Deutsche → TRF-100236 Done, MT103 Deutsche → TRF-100244, MT199 Barclays → FXS2026/0000219 Done, MT518 Stanbic → FGN2026/0001034, pacs.009 Deutsche → TRF-100236); 3 Needs action (MT300 Zenith → FXS2026/0000125 rate 1,456.00 vs 1,451.20 and value date, due today 16:00; MT320 First Bank → MMP2026/0000412 interest difference; MT547 CSCS → NTB2026/0000781 NGN 2,500.00 short); 4 Not matched (MT300 UBA, MT320 Ecobank, MT299 Standard Chartered, MT518 First Bank); 9 Technical issues (3 Invalid SWIFT message, 2 Duplicate message, 2 Denied by RMA, 2 Not a SWIFT message — a CSV file and a mailer-daemon bounce).

> **Updated 25 Nov 2026 (supersedes the matching text above):** **The message** is shown once, the same way as Outgoing and the deal slide-out: `SwiftView` (compact) — **In plain language** (every field of every group by its plain name, values made readable, amount large, reference monospace) beside **What will be sent — SWIFT FIN / ISO 20022** (the message type chip and the dark code editor with the message exactly as it arrived). Copy SWIFT and Reply stay in the page header.

### 18M.6 Outgoing Messages and the message builder (`/messaging/outgoing`, `/new`, `/:id`, `/:id/edit`)

Every SWIFT message we send: made by a workflow (**Workflow**) or by hand (**Manual**), approved by dual control, released to SWIFT, answered with an ACK (delivered) or a NAK (refused).

**Data** (`src/data/messaging/outgoing.js`; field specs, checks, MT/MX building, paste parsing, samples from a deal or transfer, receiver format preferences and RMA gaps in `outgoingTypes.js` for all 27 builder types). Record: id, reference (field 20 / MsgId), messageType, messageName, format MT | MX, counterpartyBank, counterpartyBic, instrumentReference + instrumentKind (deal | transfer) + instrumentCustomer, amount, currency, fields, rawContent, uetr (payments; made once, kept on edit and resend — R20), mur, approvalsRequired (default 1; some 2), approvedBy[], maker, history[{step, actor, timestamp, status, note}], confirmation {kind Waiting | ACK | NAK, at, errorCode, meaning, raw}, rejectionReason. Status → label/tab: Draft → Draft (Drafts) · Waiting for approval → "Waiting for approval" or "k of N approvals" (Waiting for approval) · Sent → **Released** (Released) · Accepted → **ACK** (Sent) · Rejected → **NAK** (Failed). State machine: Draft → Submit → Waiting → all N approvals → Released → ACK | NAK; Waiting → Return (reason) → Draft; NAK → Edit and resend → Waiting; Released with no answer → Resend → Waiting. R9: the maker can't approve ("You made this message, so another person must approve it."), nobody approves twice ("You have already approved this message."), a Return reason becomes an Activity comment. `useOutgoingTasks()` puts every waiting message in Home › My Work (category `messaging`, from the maker's role, to Treasury Ops Checker, path the message page). Demo: 16 messages (MT300, MT320, MT330, MT518, MT541/543, sese.023, MT202/pacs.009, MT103/pacs.008, MT199/MT299/MT999) across Draft, Waiting (incl. 1 of 2), Released, ACK and NAK (T47 on field 20), tied to Egora deals and transfers; one made by the signed-in user so "maker can't approve" shows.

**List** (`OutgoingListPage`): back · primary **New Outgoing Message**. Tabs with counts (`?tab=`): All · Drafts · Waiting for approval · Released · Sent · Failed (Waiting and Failed counts red when above zero). Toolbar: search (reference, type, bank, BIC, deal), Type ("All Message Types"), Sort (Newest First, Oldest First, Reference: A to Z, Type: A to Z), Export CSV ("Export ready"), Refresh ("List refreshed"). Columns: S/N · Reference · Type (code + name) · Sent by (Workflow / Manual) · To (bank + BIC) · Deal / Transfer (link) · Status · Date · ⋯ (Review & Approve / View Message / Edit Draft · Edit & resend (NAK) · Resend (Released) · Open Deal · Copy Reference → "Reference copied"). Row click opens the message; a draft opens in the builder.

**Message page** (`OutgoingMessagePage`, list-left / record-right): hero (type tag + name, "reference · To: bank (BIC)", status); facts Deal / Transfer · Amount · Date; a status card — **Waiting**: "Dual-control release" (k of N) with who made it and each approver slot, **Return** (reason + comment → Draft) and **Approve and send** ("Approved (k of N) · It goes to SWIFT once the remaining approvers have approved." / final "Message Approved & Sent"); the maker, or someone who already approved, sees a note instead of buttons. **Released**: "Sent. Waiting for SWIFT to answer with an ACK (delivered) or a NACK (refused)." with Resend. **ACK**: the delivered line and **View network confirmation** (the raw `{451:0}` block). **NAK**: Error Code and What It Means boxes, the raw confirmation, **Edit and resend message** (back through approval, UETR kept). A returned draft shows who returned it and why. Then the **Readable | SWIFT** card (Tag · Field · Value, or the raw strip) with Copy SWIFT; history in the Activity panel.

**Builder** (`MessageBuilderPage`; New Outgoing Message, a draft, Edit & resend, a reply or another module): opens prefilled (MT300 for FXS2026/0000123 to Zenith Bank) or from `location.state.prefill = { type, receiverBic, receiverName, instrument {ref, kind}, fields {'21': theirRef}, replyTo }` ("Reply to <type> <reference>" under the title). Header: demo **Fill sample** / **Clear** and the layout toggle. Left (two-column form): **Message** — type picker grouped Free format and queries · Answers to another bank · Deal messages · Payments (ISO 20022), each showing who normally sends it; payments add **Format** MX (default) / MT, values carried over, and a receiver preference note "Their middleware still expects MT for payments." with Use MT. **Receiver and deal** — BIC (R4), Find bank by name, Linked Deal or Transfer (fills the receiver and the matching fields). **Fields** — "Fill in fields" | "Type or paste" (Paste XML for MX; read into the fields; unreadable or retired types refused); Required fields (n) first, "Show optional fields (n)"; option letters (50K/A/F, 59/A/F, 82A/J…) as a select (stored `{tag}__opt`, R3); UETR read-only. Right (sticky): **Live preview** — raw MT blocks 1–4 with `{108:MUR}` and `{121:UETR}` for payments (R5), or MX (AppHdr + Document); **Checks · n** with Go to field (no type, bad BIC, missing required, length and lines e.g. 35×50, X/Z character sets R1–R2, slash rule, date formats, no RMA with the receiver for the type, camt.056 NARR needs a note). Footer: Cancel ("Discard this message? Everything you have entered will be lost." when changed) · Save as draft ("Draft Saved" → Drafts) · **Submit for Approval** (disabled until the checks are clear — "Resolve all checks to submit for approval"; confirm, then "Submitted for Approval" → Waiting). Editing a NAK shows its error at the top, keeps the UETR, and resubmits as "Edited and resent for approval". No live SWIFT network: a Released message waits until resent; demo ACK / NAK messages carry a stored confirmation.

> **Updated 25 Nov 2026 (supersedes the matching text above):**

**Status shows once, in the hero.** The delivery cards carry no status pill of their own (no second "Released" / "ACK" / "NAK").

**SWIFT delivery confirmation** (status Sent or Accepted): one compact amber alert (`.out-alert`: amber-50 fill, faint amber border, radius 12, 10px × 14px), amber icon (clock while waiting, tick once delivered), bold "SWIFT delivery confirmation" with the line beside it. Sent: "Sent. Waiting for SWIFT to answer with an ACK (delivered) or a NAK (refused)." Accepted: "SWIFT accepted the message and delivered it to <bank> · <date time>". The action sits on the right of the same line as a small white outline button in amber text: **Resend** (Sent; back through approval) or **View confirmation** (Accepted; opens the network confirmation pop-up). A NAK keeps its red "SWIFT refused the message" card (error code, meaning, network text, Edit and resend), without the pill.

**The message** is shown exactly as on the deal page's Messaging slide-out (`SwiftView` from `components/MessageDrawer.jsx`, `compact`): two cards side by side, **In plain language** (each readable field by its plain name, values made readable — dates, MT amounts — the amount large, references and UETR in monospace) and **What will be sent — SWIFT FIN / ISO 20022** (by the message type: MT or MX) with the pill chip(s) on one line (the message type) and the dark code editor (line numbers, syntax colour) scrolling inside itself; both cards one height. Compact mode: rows 8px apart; the plain-language card grows with its rows (no scroll inside it), the code card takes the same height and scrolls inside itself (at least 300px). The Readable | SWIFT switch, the tag table and Copy SWIFT on this panel are gone.

**Builder › Live preview** shows the message being built in the same dark code editor (`Code`, MX colouring for MX formats) instead of a plain text strip.

`SwiftView` is exported from `MessageDrawer.jsx` and takes `compact` (Outgoing / Incoming pages); the deal page uses it without `compact`, unchanged. Its value reader only treats "CCY + digits with a decimal comma" as an MT amount, so references such as MER260006 or ZEN26112400412 stay as written.

### 18M.7 Exception Workbench (`/messaging/exceptions`, `/messaging/exceptions/:id`)

The work queue for every message that failed validation, matching or delivery, or is held (BRD §8, EXC-01..06, MAT-01..06, CMP-01/02/07/10, SND-08/09). Data `src/data/messaging/exceptions.js` (`exceptionsStore`, `useExceptions`, `findException`, `exceptionPath`, `runAction`, `bulkAssign`, `bulkResend`, `ageOf`, `summary`, `actionsFor`, `releaseBlock`, `useExceptionTasks`); pages `src/pages/ExceptionWorkbenchPages.jsx` + `ExceptionWorkbench.css` (prefix `exc-`).

**Kinds and queues** (`KINDS`): Validation — validation failure (notify within 5 min); Delivery — SWIFT delivery failure (NAK or time-out; 3 retries 5 min apart, then the Failed queue and an alert within 60 s; resolve within 1 h), document delivery failure (e-mail bounce; manual re-send); Matching — partial match break, value date break, unmatched allegement (ALLEGED), unmatched confirmation (UNMATCHED: aged T+1, escalate T+2, legal hold T+3), NACKED document, document mismatch (MISMATCH), disputed match (escalate within 4 h), cancellation break (camt.056 after settlement → Finance); Held — regulatory hold (sanctions), AML review (≥ USD 10,000 equivalent), high-value payment release (four-eyes); Duplicates — DUPLICATE_REJECTED; Nostro breaks — timing difference, amount difference, missing item, unknown item (§8.4). Breaks (Matching and Nostro) clear within 24 h (target 90 %).

**Queue page:** PageHeader "Exception Workbench". Four tiles (click filters the table): **Open** (n escalated) · **Past SLA** ("Validation 5 min · delivery 1 h · dispute 4 h") · **Held** ("Sanctions, AML, release, legal hold") · **Breaks cleared within 24 h** (% with "n of m · target 90%", red under 90). Panel: queue Tabs with counts — All · Validation · Delivery · Matching · Held · Duplicates · Nostro breaks; TableToolbar search ("Search reference, message, counterparty, deal…"), Owner, Age (Under 1 hour, 1 to 24 hours, Over 24 hours, Past SLA), **Show** (Open · Closed · Open and closed; default Open), export. Columns: ☐ · Reference (EXC-2026-0101; queue under it) · Exception (kind; cause or break type on one line, a red lock when on legal hold) · Message (type bold; message reference, cut) · Counterparty (deal ref or BIC under it) · Amount · **Status · Age** (status pill; under it the age and its SLA note — amber at 75 % of the SLA, red past it; T+1 / T+2 / T+3 for allegements and unmatched) · Owner · ⋯ (View, Re-send for delivery failures, Assign, Escalate). Ticking rows shows a purple-50 **bulk bar**: "n selected · Assign to [owner] · Assign · Re-send · Clear"; bulk re-send only re-sends delivery failures ("2 re-sent · 1 skipped (not a delivery failure)"). Row click opens the item.

**Item page** (list-left / record-right; left list of open items with an age dot green / amber / red): header **Copy Message**. RecordHero (queue icon; tag = message type; title = kind; "Outbound · Citibank N.A. (CITIUS33) · SWIFT"; status pill; highlights id, raised, legal hold). FactCards: Deal (link) · Amount · Value date · Owner. **Cause card** (left border green / amber / red by age): chips (queue, age · SLA note, Escalated, "Legal hold: cannot be changed or archived"), the cause, "Next: …" (from the §8.2 status table), then the actions that fit (§8.5): ACK · NACK · Match (pick the Egora record) · Repair (edit the wrong values; → REPAIRED, re-enters matching) · Re-send (reuses the same reference, never sent twice; the network ACK follows → DELIVERED) · Reject (rejection notice) · Escalate (choose Operations, Dealing desk, Compliance, Finance or IT; owner changes) · Dispute (→ DISPUTED) · Send Amendment Request (camt.087, agreed value date) · Raise to Finance · Send Query (MT n95, unknown nostro item) · Resolve (timing difference) · **Release / Block** (sanctions and AML: Compliance Officer only) · **Release Payment** (four-eyes: disabled with "You booked this payment…" / "You approved this payment…") — plus Assign and **Legal Hold / Lift Legal Hold** (Compliance only; a held item offers no other action). Each opens a md dialog (message, counterparty, amount; the fields it needs; Comment, prefilled, required for NACK, Reject, Escalate, Dispute, Release, Block, Raise to Finance and legal hold — "Enter a comment.").

Context panels as they apply: **Match keys** (instrument chip; Key · Ours (Egora) · Theirs · Tolerance (±0.01, ±0.000001, ±0.0001%, Exact) · Result "Agrees" / "Differs by …", the differing row on a red wash) · **Reconciliation** (statement line vs Egora ledger side by side, dashed "Not there" for the missing side; account; the §8.4 action) · **Sanctions screening / AML review** (list, matched entry or rule, score, checked fields, refreshed) · **Four-eyes release** (booked by, approved by, requested, "Not the booker or the approver"; limit chip) · **Duplicate of** (original vs this message; the SHA-256 fingerprint of type, sender BIC, reference, amount, value date; 90-day window) · **Delivery attempts** (NAK code and meaning; original and three retries with result and time) · **Message** (direction · gateway · reference; the raw MT / MX / document text on the dark code background; UETR for payments) · **Audit trail** (Date / time (UTC) · User · Action · Field · Old value · New value; only grows). The Activity panel shows the same entries.

**Rules:** every action writes an audit entry (user, UTC time, old / new). Closed statuses: MATCHED, REPAIRED, ACKED, REJECTED, BLOCKED, READY_TO_SEND (released), RESOLVED, DELIVERED. The signed-in user acts as Operations User and Compliance Officer (`MY_ROLES`). High-value releases (CMP-07) reach **Home › My Work** (`useExceptionTasks`, category messaging, "Release MT202 · USD 5,000,000.00 to JPMorgan Chase Bank, N.A.", path to the item); the release itself happens on the item page.

**Demo** (24 open, 6 closed): CITIUS3 bad BIC on an MT202; pacs.008 without the creditor's town and country; duplicate MT910 (10 days) and pacs.008 (2 days); MT300 rate 1452.77 vs 1452.75 and MT320 principal off by NGN 1,000,000; MT300 NAK H50 and a pacs.009 time-out; confirmation e-mail bounce (Dangote); MT320 value date a day apart; UBA allegement; First Bank unmatched at T+2; Stanbic NACK; CSCS quantity mismatch; Zenith dispute; OFAC 92 % hit; AML USD 250,000; MT202 USD 5,000,000 (releasable by you) and pacs.009 EUR 3,000,000 (booked by you); Barclays camt.056 after settlement; four nostro breaks (JPMorgan timing, Deutsche Bank EUR 25.00 charges, Standard Chartered missing GBP 86,500, JPMorgan unknown USD 640,000). Closed: an FX amount 0.005 inside tolerance (matched), a repaired field 20, a timing difference cleared next day, an ACKed supplement, a 30-hour match, an auto-rejected duplicate.

> **Updated 25 Nov 2026 (supersedes the matching text above):** Queue tabs in the shared segmented track (`.tabs-track`) at the top of the queue panel, each with an icon and its count: **All** (Inbox) · **Validation** (AlertOctagon) · **Delivery** (Send) · **Matching** (Scale) · **Held** (ShieldAlert) · **Duplicates** (Fingerprint) · **Nostro breaks** (Landmark).

### 18M.8 Message Set-up (`/messaging/setup`, `/new`, `/:id`; BRD EGR-BRD-MSG-001 Screens 1, 3, 4)

What is created, for which event, for whom, in which format and through which gateway. Data `src/data/messaging/setups.js` (`setupsStore`, `useSetups`, `findSetup`, `setupPath`, `resolveDefinition`, `duplicateOf`, `diff`); domain lists from `framework.js`; templates from `templates.js` (`templatesFor`); pages `src/pages/MessageSetupPages.jsx` + `MessageSetup.css`. Every change is a maker-checker request (§18M.9) — nothing on this screen changes production directly.

**Definition shape:** `{ id (Set-up Id, e.g. 100245), product ('ALL' | 'group:<category>' | product id), event, kind (one of the 14 message types), org, orgContact, inheritOrgContact, universalBic, receiver ('ALL' | legal entity), role, recContact, inheritRecContact, language, address, gateway, format, templateId, templateVersion, sdFilter, genMode, auditFilter, auditMode ('A' | 'B' | 'C'), matching, doNotSend, inactive, status ('ACTIVE' | 'INACTIVE' | 'PENDING APPROVAL'), usage { generated, first, last }, lastApproved { by, at, request }, pendingNew?, copiedFrom? }`. A New or Copy exists as PENDING APPROVAL (`pendingNew`) until approved; a rejected one disappears. Status is PENDING APPROVAL while any request on it is pending (locked).

**Seed (17):** 100231 ALL/CONFIRMED_TRADE/CONFIRM MT300_FX v4; 100245 FX Swap/CONFIRMED_TRADE/CONFIRM, SWIFT – Near leg, MT300_FXSWAP_NEAR_FAR v2, SD Filter CP_NOT_INTERNAL (Specific only), Audit Filter FX_ECON_FIELDS mode B, Matching, 1,284 messages (Update request 2026-0431 pending → locked); 100247 Currency Options/EXERCISED_TRADE/EXERCISE_NOTICE EMAIL PDF; 100299 Bonds SEC_DELIVERYMSG MT543 (Delete request pending); 100310 ALL/AUTHORISED_PAYMENT/PAYMENTMSG role Agent MT202 (SD filter AGENT_HAS_MSG_FLAG); 100311 the same for receiver Access Bank Plc with **Do Not Send**; 100402 IRS RATE_RESET MT362 (my own Update pending); 100455 ACCOUNT_STATEMENT FILE PDF **inactive**; 100501 EX_MARGIN_CALL MC_STATEMENT SFTP PDF; 100512 Spot CONFIRM MT300 (Specific and general); 100520 Deposit CONFIRM MT320 (Deactivate pending); 100533 PAYMENTMSG pacs.008 XML for Meristem Lagos Treasury; 100540 TICKET FILE PDF to Processing Organization; 100548 ACCOUNT_STATEMENT EMAIL PDF; 100599 the catch-all ALL/ALL/ALL CONFIRM EMAIL PDF; 100560 (New, pending) and 100561 (Copy of 100310 to Abuja, inactive, pending).

**List** (Panel "Find Configurations" + count): header **Test a Definition** (neutral) and **New Message Set-up**. Toolbar search "Search Set-up Id, product, event, receiver or template…" and filters Product Type, Event Type, Message Type, Processing Org, Gateway (live gateways only), Status (default label **Active + Inactive**; Active, Inactive, Pending approval). Columns: Set-up Id (code chip) · Product · Event Type (mono) · Message Type (mono) · Receiver & Role (two lines) · Gateway / Format (two lines) · Template (id mono; "v3 · EN" under it) · Status (pill ACTIVE green / INACTIVE slate / PENDING APPROVAL amber; a red "Do Not Send" flag beside it). Inactive rows grey italic. Row click opens the definition.

**New** (`/new`, FormLayout + layout toggle, opens prefilled with the BRD worked example: FX Swap · ACTIVATED_TRADE · CONFIRM · ALL org (SWIFT contact, inherit) · ALL receivers CounterParty (SWIFT) · EN · SWIFT/SWIFT/SWIFT – Near leg · MT300_FXSWAP_NEAR_FAR v3 · CP_NOT_INTERNAL Specific only · FX_ECON_FIELDS Regenerate on listed fields). Sections: **What triggers the message** (Product Type*, Event Type*, Message Type*), **From (sender)** (Processing Org*, Proc. Org Contact Type*, ☑ Inherit parent org contact, ☐ Use universal sender BIC (MERINGLAXXX)), **To (receiver)** (Receiver*, Receiver Role*, Rec. Contact Type*, ☑ Inherit parent contact), **How it is sent** (Language*, Address Type*, Gateway*, Format Type*, Template* with **Preview** beside it, then green lines "✓ Address type, gateway and format are compatible" and "✓ Template v3 has an EN version"), **Rules & filters** (SD Filter, Generation Mode, Audit Filter, Audit Filter Mode, ☐ Matching ☐ Do Not Send Message ☐ Inactive). Drop-downs offer only valid choices (UXR-03): Address Type only those with a delivered gateway (SWIFT, EMAIL, SFTP, FILE, DTCC); Gateway by Address Type; Format by Gateway (Near/Far leg only for FX Swap); Template by product (exact, its group or ALL), message type and format; Language only the template's languages. Changing one resets the ones after it; Generation Mode and Audit Filter Mode are off until their filter is set, and the mode defaults to A. A saved definition keeps its template version; when a newer one exists the green line offers **Re-point to vN** (MSG-16). Errors (§6.11 texts word for word) show under a field when it is left and as a red list on Submit: required, Address/Gateway, Format/Gateway, template language, contact missing on the org (with parent inheritance) or the receiver, duplicate active key (MSG-30, on Message Type), Generation Mode needs an SD Filter, Audit Filter Mode needs an Audit Filter, and "TICKET documents go to internal gateways only: FILE or internal e-mail." (DOC-10). **Submit for Approval** asks for a **Reason** (required) and creates the New request; toast "Set-up N waits for a Checker (Request …). It applies only after approval." Leaving with changes asks "You have unsaved changes. Save, discard or cancel?".

**Preview** (lg pop-up): chips (format · Test data · Not saved or sent); SWIFT → the MT text on a dark code strip (MT 300 near or far leg, 320, 202, 210, 543, 541, 362, 950, 503); XML → the MX skeleton (fxtr.014, pacs.008, camt.057, sese.023, camt.053); documents → a paper with the nine standard fields (reference EGR-<TYPE>-20261125-000142, UTC time, sender with LEI, recipient with LEI, trade reference, terms, version 1 (original), confidentiality notice, signatory and "Page 1 of 1"); Arabic renders right to left.

**View** (`/:id`, list-left / record-right): left the set-ups (Id · type, product · event; inactive italic). Header ⋯ menu: Edit, Copy, Activate / Deactivate, Preview, Test this Definition, Delete (red); Edit, Deactivate and Delete are disabled "Locked: Request … is waiting for a Checker." while a request is pending. Hero: Settings2 tile, tag "Set-up N", title "<type> · <product>", subtitle event · to every/receiver role · address / gateway / format, status pill (+ Do Not Send flag). Facts: Event Type, Gateway · Format, Template, Messages generated. Banners: **locked** (info, lock icon) "<type> request N is waiting for a Checker · made by … · This set-up is locked until the request is decided" + Open Request; **returned** (warning) with the Checker's comment + **Fix and Resubmit** (reopens the edit with the returned values; resubmits under the same number) or Resubmit. Five DetailSections in faint boxes (the form's groups; How it is sent has **Preview** on the right; Template shows "(vN available)"), then the grey strip "Last change approved by X on … (Request …)". **Audit Filter check** (when an audit filter is set): chips of the filter's fields (dashed) plus Counterparty Reference, Trader and Book; pick the fields changed in one update and the table shows modes A, B, C → "New message (SUPPLEMENT)" or "No message", this set-up's mode highlighted (§6.7 worked example). **Audit Trail** panel (read only): Date / time (UTC) · User · Action (CREATED, SUBMITTED, APPROVED, UPDATED, REJECTED, RETURNED, DELETED chips) · Field · Old value · New value · Request. **Edit** swaps the sections for the same form in place (wide); **Update** is enabled once something changed ("n fields changed") and asks for a Reason showing the field-by-field change table; it creates an Update request and locks the set-up.

**Copy (Screen 3, md):** Source configuration strip; "Copy to (choose one)": radio Another Processing Org (select) / Another Product Type (select, "— select —"); ☑ Create the copy as Inactive (recommended); Reason*. The copy gets a new Set-up Id, everything else unchanged, and goes for approval as a Copy request; a copy that duplicates an active definition is refused with the §6.11 duplicate text.

**Delete (Screen 4, lg):** amber banner "This configuration has already generated messages — Deleting cannot be undone…" when it has; usage summary boxes (Set-up Id, Messages generated, First used, Last used); Reason for deletion* ("Enter a reason for the deletion."); buttons Cancel · **Deactivate instead** (primary when it has been used; a Deactivate request) · **Delete (needs approval)** (red outline, enabled only with a reason). After approval the definition leaves the lists; the audit trail keeps it.

**Test this definition (MSG-32, xl pop-up from the list header or the view menu):** Product, Processing Org (book owner), Receiver, Receiver Role, Event Type, Message Type, ☑ The trade meets the SD Filter. Result card: outcome pill (Message created / Nothing created (Do Not Send) / Nothing created (SD Filter) / Nothing created), link "Set-up N · row R", the steps of §6.4 (matching definitions, the precedence row that wins, parent org fallback, Do Not Send, SD filter and Generation Mode, what goes to whom by which gateway and template), other matches lower in the table, "Nothing is sent."

> **Updated 25 Nov 2026 (supersedes the matching text above):**

**Find Configurations** toolbar: search, then **one visible filter, Message Type**. The other filters (Product Type, Event Type, Processing Org, Gateway, Status — default "Active + Inactive") sit behind a **Filters ▾** button (SlidersHorizontal icon, the same control as Front Office's). It opens a 320px popover with one select per row and Reset · Done. A purple count badge on the button shows how many of those filters are set, and the toolbar's Clear also resets them. Export icon on the right.

**New** (`/messaging/setup/new`) uses exactly Sender Set-up's layout: `FormLayout` in the two-column compact layout (layout toggle in the header, default on) with non-folding sections placed by row / col. The sections are returned as plain children, not wrapped in a component, so FormLayout can arrange them. The rows are:
- **Row 1:** What triggers the message | From (sender)
- **Row 2:** To (receiver) | How it is sent (Template, Preview and the two green compatibility lines)
- **Row 3:** Rules & filters (SD Filter, Generation Mode, Matching / Do Not Send Message / Inactive) | Audit filter (Audit Filter, Audit Filter Mode)

Footer note: "Fields marked * are required · Changes apply only after a Checker approves them", with Cancel · Submit for Approval. Inline Edit on the record uses the same sections.

**Test this definition** (MSG-32) is a wide right slide-out (`min(1180px, 96vw)`, canvas-grey body, Close in the footer).
- **Right column (320px, sticky white card):** "Sample trade" — Product, Processing Org (book owner), Receiver, Receiver Role, Event Type, Message Type, "The trade meets the SD Filter", and a full-width **Run Test** button (Play icon). Nothing runs until it is pressed.
- **Left (white card):** the result. Before a run it shows "No test run yet". After a run:
  - a larger outcome pill: Message created / Nothing created · Do Not Send / · SD Filter not met / · no definition
  - the winning **Set-up id** as a large purple link
  - four fact boxes: Winning definition, Precedence row ("Row n of 8"), Sent to (the receiver, or "Every <role> on the trade · here <receiver>"), How (format · gateway · template and version)
  - the numbered steps (14px)
  - "Also matched, lower in the table: …"
  - **The message that would be created**: the same preview as the Preview button, i.e. MT/MX code or the document.

Nothing is sent.

### 18M.9 Change Approvals (maker-checker) (`/messaging/approvals/:id`, reached from Home › My Work; BRD Screen 5)

Data `src/data/messaging/changeRequests.js`: `submitRequest({ kind 'setup'|'sender', type New|Update|Copy|Deactivate|Delete, targetId, targetLabel, reason, changes [{ field, from, to }], payload })`, `approveRequest`, `rejectRequest`, `returnRequest` (id, comment), `resubmitRequest(id, { reason, changes, payload })` (same number), `pendingRequestFor`, `auditTrailFor` / `useAuditTrail`, `registerApplier(kind, fn)` (each set-up store applies its approved changes) and `registerStatusSync(kind, fn)` (the target's status follows the lock), `useChangeRequestTasks()` → My Work (category messaging, "Request N", "<type> · Message Set-up N · <label>", from Setup Maker to Setup Checker). Rules (enforced in the store, not only the screen): every change is a PENDING request with a reason; a target with a pending request is locked (a second request is refused); the Checker is never the Maker ("You cannot approve your own change."); Reject and Return need a comment ("Enter a comment to reject or return this request."); approval is all or nothing; every step (SUBMITTED, APPROVED with one UPDATED/CREATED/DELETED line per changed field, REJECTED, RETURNED) is appended to an audit log that cannot be edited. Request numbers 2026-NNNN.

**Seed:** 2026-0429 New 100560 (Ngozi Okafor, 50 h → escalated), 2026-0431 Update 100245 (Chinedu Okafor, template v2 → v3, Audit Filter Mode B → A), 2026-0432 Copy 100561 (Ngozi Okafor, 26 h → amber), 2026-0433 Deactivate 100520, 2026-0434 Delete 100299, 2026-0435 Update 100402 by the signed-in user (shows the own-change block).

**Page** (list-left / record-right): left **Pending approvals (n)** — requests by others plus the open one, oldest first: "<number> · <type>", "Set-up Id N · maker", an age chip (grey; amber over 24 h; red over 48 h). Hero: shield tile, tag "Request N", "<type> · Message Set-up N" (Sender Set-up / Config Id for senders), the target label, status pill (PENDING amber, APPROVED green, REJECTED red, RETURNED blue). Over 24 h an amber banner "Waiting 26 h"; over 48 h a red one "… · escalated to the Head of Operations". **Change details** boxes: Request, Type, Set-up Id (link), Status, Maker, Submitted, Reason; after a decision Decided by and Checker comment. **What will change**: Field · Current value · Proposed value, proposed cells highlighted amber. **Checker decision** (while pending): Checker comment (text area) and Return to Maker · Reject (red outline) · **Approve**; all three disabled with the red line "You cannot approve your own change." on your own request. Toasts: "Request N approved." (Change Applied), returned, rejected. **Audit Trail** of the target underneath.

### 18M.10 Sender Set-up (`/messaging/senders`, `/new`, `/:id`) — BRD Screen 2 (§6.8, SND-01..12)

When and how a message created by a Message Set-up is sent. Data `src/data/messaging/senders.js` (`sendersStore`, `useSenders`, `findSender`, `senderPath`, `blankSender`, `adapterOf`, `adapterRegistered`, `diffSender`, `nextSenderId`); pages `src/pages/SenderSetupPages.jsx` + `SenderSetup.css`. Every New, Update, Copy, Deactivate / Activate and Delete is a maker-checker request (`submitRequest({ kind: 'sender', … })` in `changeRequests.js`, approved in Home › My Work → `/messaging/approvals/:id`); the store registers `registerApplier('sender', …)` (after module load, via `queueMicrotask`) so an approved request applies all at once; `changeRequests.js` writes the audit entries.

**List** (`Sender Set-up`, button **New Sender Set-up**; panel "Sender Configurations" n): search "Config Id, advice type, gateway or adapter"; filters **Message Status · Advice Type · Product Type · Gateway**. Columns: Config Id (bold) · Message Status (mono) · Advice Type (mono) · Product · Address / Gateway · Sender adapter (mono; "Not sent" when Send is off) · Dispatch ("Real-time" / "Batch 18:00 UTC") · Retry ("3 × 5 min") · Status pill (**ACTIVE** green · **INACTIVE** slate · **PENDING APPROVAL** amber). Inactive rows and New / Copy requests not yet approved show greyed italic; a waiting row opens its request. Seed (10): 200101 CONFIRM SWIFT/SWIFT GatewaySWIFTSender real-time (the BRD worked example; SD filter CP_NOT_INTERNAL; cut-offs applied; 1,284 sent) · 200102 CONFIRM EMAIL EMAILSender · 200110 PAYMENTMSG SWIFT · 200115 ACCOUNT_STATEMENT FILE batch 18:00 · 200120 RATE_RESET (Interest Rate Swap) EMAIL · 200131 MC_STATEMENT SFTP batch 09:00, 5 × 5 · 200140 TICKET FILE · 200150 RECEIPTMSG SWIFT by Method + Gateway (SWIFTGatewaySWIFTSender) · 200155 PAYMENTMSG Money Market (group) by JMS to EGR.ERP.GL.POSTINGS (GatewayJMSSender) · 200160 PAYMENT_ADVICE EMAIL batch 07:00 **inactive**. Each has its own history (created, approved; 200101 an SD-filter update, 200131 a retry change, 200160 a deactivation).

**New** (two-column `FormLayout` + layout toggle, opened with the BRD example 200101). Sections: **When to send** — Message Status* (READY_TO_SEND / HELD / FAILED), Advice Type* (the 14 message types; picking PAYMENTMSG or RECEIPTMSG ticks cut-offs), Product Type (ALL, a group or a product), Static Data Filter (None or an SD filter). **Where to send** — Address Type* (FAX shown "(Phase 2)", disabled), Gateway* (only gateways that fit the address type and are delivered). SND-03: a message definition with the same message type, address type and gateway must exist, else the Gateway error "No message definition sends CONFIRM by EMAIL / EMAIL. Copy the definition in Message Set-up first." (blocks). **What to do** — Save to database · Send the message; under them a faint box Send By Method · Send By Gateway · Send By JMS (greyed while Send is off; none ticked → "Choose at least one Send By option."); JMS Name (only with JMS); **Resolved sender adapter** read only in a mono box, with an ⓘ showing the §6.8 lookup (Method → <AddressType>Sender · Gateway → Gateway<Gateway>Sender · both → <AddressType>Gateway<Gateway>Sender · JMS → GatewayJMSSender) and a green "Adapter found and registered" line, or red "No sender adapter named … is registered. Ask Technology to register it." (blocks save, SND-05). **Delivery behaviour** — Dispatch Mode* (Real-time / Batch), Batch Time (UTC) (enabled and required only for Batch; 18:00 when switched on), Retry Attempts* (3), Retry Interval (min)* (5), Apply payment cut-off times (value-date to next business day if missed), Config Id (read only "Created on first save"). Footer note "Fields marked * are required · Changes apply only after a Checker approves them", Cancel · **Submit for approval** (greyed until valid) → a Reason* dialog → request **New** (target Config Id = the next free id, counting waiting requests) → back to the list; toast "Request 2026-0436 sent for approval. It applies after a Checker approves it." Leaving with changes asks "You have unsaved changes. Save, discard or cancel?".

**Record** (list left — "200101 · CONFIRM / SWIFT / SWIFT · Real-time", inactive names grey — record right). Header: **Edit** · **Copy** · **Deactivate** / **Activate** (all disabled with "A change is waiting for approval." while locked); + beside the title for New. Hero: SendToBack icon, Config Id tag, the advice type, "ALL · SWIFT / SWIFT · Real-time", status pill. While a request waits: an amber **locked** strip "Request 2026-0436 (Update) is waiting for a Checker. This set-up is locked until it is decided." + **Open request**. Fact cards: Sender adapter · Dispatch · Retry · Messages sent. Sections (four-column faint boxes): **When to send** (Message Status, Advice Type, Product Type, Static Data Filter with its rule) · **Where to send** (Address Type, Gateway, Contact must have (from the §6.6 table), Message definitions — the matching Set-up Ids) · **What to do** (Save to database, Send the message, Send By, JMS Name, Resolved sender adapter + "Registered") · **Delivery behaviour** (Dispatch Mode, Batch Time (UTC), Retry Attempts, Retry Interval, After the last failure "Failed queue · Operations alerted within 60 s" (SND-08), Payment cut-off times "Applied · value-dated to the next business day if the RTGS, CLS or CHIPS cut-off is missed" / "Not applied" (SND-11)). Then a blue-edged line "Last change approved by Femi Adewale on 28 Oct 2026 · 2:05 PM (Request 2026-0411)." and **Audit trail** ("Read only"): Date / time (UTC) · User · Action (CREATED, SUBMITTED, UPDATED, APPROVED, REJECTED, RETURNED, DEACTIVATED) · Field · Old value · New value, newest first — the seed history plus `useAuditTrail('sender', id)`. At the bottom a dashed **Delete this sender set-up** strip.
- **Edit** swaps the sections for the same form in place (header Cancel · Submit for approval); Submit shows the changed fields (field, old struck through, new in purple) and a Reason* → request **Update**. No change → the form just closes.
- **Copy** (Screen 3 for senders): source line "Config Id 200101 · CONFIRM · ALL · SWIFT / SWIFT", **Another Product Type***, "Create the copy as Inactive (recommended)" ticked, Reason* → request **Copy** (new Config Id; address type and gateway are copied unchanged).
- **Deactivate / Activate**: Reason* → request **Deactivate** (payload inactive true / false).
- **Delete** (Screen 4): amber banner "This configuration has already sent messages — Deleting cannot be undone. To stop sending, deactivate it instead." when it has sent any; usage boxes Config Id · Messages sent · First used · Last used; **Reason for deletion*** ("Enter a reason for the deletion."); **Deactivate instead** (primary when used) · **Delete (needs approval)** (red outline, enabled only once a reason is typed) · Cancel.

### 18M.11 Template Library (`/messaging/templates`, `/messaging/templates/:id`)

The versioned templates every message definition points at (BRD §7.3, DOC-09, MSG-16/17/34). Data `src/data/messaging/templates.js` (`templatesStore`); pages `src/pages/TemplateLibraryPages.jsx` + `Templates.css`.

**Template record:** `{ id, name, product (ALL | group:<category> | product id), kind (one of the 14 message types), format (PDF, HTML, TEXT, CSV, SWIFT, SWIFT – Near leg, SWIFT – Far leg, XML), version (the newest version Legal approved — what new set-ups get), languages (EN always; FR, DE, ES, AR), active, versions[{ v, date, note, author, legal: Approved | Pending, legalBy, legalAt }] }`. 31 seeds cover every message type (e.g. MT300_FXSWAP_NEAR_FAR v3, MT300_FX v4, FXTR014_FX, CONFIRM_FX PDF EN/DE/ES, PACS008_PAYMENT, MT202_PAYMENT, SESE023_DELIVER, MT362_RATE_RESET, MT950_STATEMENT, CAMT053_STATEMENT, STATEMENT_PDF EN/FR/AR, STATEMENT_TEXT, MT503_MARGIN, MC_STATEMENT_PDF; CONFIRM_FX_OLD inactive). `templatesFor({ product, kind, format, language })` is what Message Set-up's Template field offers: active templates whose product is the same product, its group or ALL, with the same message type, format and language. Actions: `newVersion(id, note)`, `approveLegal(id)`, `setActive(id, on)`; `templateSource(t, v)` gives each version's source lines (for Compare).

**List:** PageHeader "Template Library"; TableToolbar — search "Search template ID, message type, format…", filters Message Type (14), Format, Language, Product (ALL, groups, products), Status (Active / Inactive). Columns: Template ID (monospace) · Version (purple-50 chip "v3") · Product · Message Type (monospace) · Format (amber chip for document formats, blue for SWIFT/XML) · Languages (small outlined chips) · Used by (how many set-ups point at it, from `useSetups`) · Legal approval (Approved green / Pending Legal amber) · Active (Active green / Inactive slate; inactive rows grey italic). Row click opens the template.

**Template page** (list-left / record-right; left list "ID" with "type · format · vN"):
1. Header: **Deactivate / Activate** (toast) · **New Version** (disabled while a version waits for Legal) → md dialog "New Version · <id>" with **Change note*** (text area, 250; "Change note is required.") → **Save vN**: the version is added as Pending; toast "vN saved. It waits for Legal approval before production use."
2. Hero: document or code icon; tag = format; title = template ID; subtitle "<message type> · <product>"; Active pill; chips "In use: v3", "Last version <date>".
3. Amber banner while the newest version waits for Legal: "vN waits for Legal approval. Set-ups keep using vM until Legal signs it off." with **Record Legal Approval** (records Adaeze Nwosu, Legal; the version becomes the one in use).
4. **Template** facts (faint grey boxes, four per row): Template ID, Message Type, Product Type, Format, Version in use, Languages, Legal approval, Used by, Status, Last changed (date · author), Typical output (from §7.1), Internal only (TICKET: "Yes (FILE or internal e-mail)").
5. **Preview** with test data (nothing saved or sent, MSG-17); a language switch (SegmentedControl) with only the template's languages; Arabic renders right to left. Document formats draw a document carrying the **nine standard fields** (§7.2): document reference `EGR-<TYPE>-20261029-000142`, date and time `2026-10-29T09:41:07Z` (UTC, ISO 8601), sender legal entity (Meristem Securities Limited, registered address, LEI), recipient (Zenith Bank Plc, address, LEI), trade or transaction reference, confidentiality notice (translated), version flag ("Version 1 · Original", or "Version 2 · Supplement to EGR-CONFIRM-…" with the changed term highlighted amber), "Page 1 of 2", and a signatory block (signature over "Authorised signatory · Femi Adewale, Head of Treasury Operations"). Amounts carry the ISO code and the currency's decimals (USD 1,250,000.00; JPY with none), the amount in words on payment instructions, dates read "29 October 2026" in the chosen language. Each message type has its own test terms (FX confirmation: trade/value date, we buy / we sell, rate; MM: principal, rate, maturity, interest; payment: value date, amount, amount in words, ordering party, beneficiary, purpose code; statement: opening/closing balances, debits, credits, period; margin call: valuation date, portfolio value, threshold, minimum transfer, collateral held, call amount, deadline; rate reset, securities, exercise notice, ticket…). PDF is paper on a mat; HTML the same without the page shadow; TEXT and CSV as plain monospace text. SWIFT and XML templates show a full sample message (MT300/320/202/210/541/543/362/950/503 with blocks 1–5, Near/Far leg marked; fxtr.014 / pacs.008 / sese.023 / camt.053 with structured addresses and LEIs) in the dark code editor shared with the message slide-out (`Code`).
6. **Versions** table: Version · Date · Change · Author · Legal approval ("Adaeze Nwosu · 29 October 2026" or Pending Legal) · Used by (the set-up Ids still on that version — a set-up keeps its version until a user re-points it).
7. **Compare Versions** (MSG-34; when there are two or more): two version pickers (default the previous and the newest) and the two versions' source side by side; lines only in the older one red, lines only in the newer one green.

### 18M.12 Catalogue & Gateways (`/messaging/catalogue?tab=types|mt|mx|gateways|compatibility|translations|statuses`)

Reference data for the framework, read from `src/data/messaging/framework.js` (configuration, not code). Page `src/pages/CatalogueGatewayPages.jsx` + `Catalogue.css`. PageHeader "Catalogue & Gateways"; the shared Tabs with counts.

* **Message Types** (§7.1): one panel per family (Confirmations, Payments and settlements, Rates and fixings, Accounts and margin): Type (monospace) · What it is · Starts when · Delivered to, and timing · Typical SWIFT output.
* **MT Catalogue** (114) and **MX Catalogue** (59) (Appendix A): four tiles that also filter — All / Phase 1 / Phase 2 / Phase 3 with counts; toolbar search and Phase filter; the types grouped by category (MT: Categories 1, 2, 3, 5, 6, 7, 9 and System and Administrative; MX: pacs, pain, camt, fxtr, sese/semt, admi), two groups per row; each group header shows its count and Ph.1 / Ph.2 / Ph.3 chips (green / blue / purple) like the §5.1 table; each row ID · name · phase chip.
* **Gateways** (§5.2, GWY-04): tiles Connected · Degraded · Down · Not delivered yet · "Alert after a failure: Within 60 s"; table Gateway or network (name + id) · Region · Used for · Phase · Adapter (e.g. GatewaySWIFTSender) · Primary / secondary connection · Health (Connected green, Degraded amber with its note, Down red); Phase 2 and 3 gateways show "Phase N — not delivered yet" on a faint grey row.
* **Compatibility** (§6.6): Address Type · Gateway · Formats allowed (chips) · The contact must have; plus Custom → a registered custom gateway, as registered.
* **Translations** (CAT-05, Phase 2 chip): MT ↔ MX pairs (MT 103 ↔ pacs.008, MT 202 ↔ pacs.009, MT 202 COV ↔ pacs.009 (COV), MT 300 ↔ fxtr.014, MT 940 ↔ camt.053, MT n92 ↔ camt.056, MT 210 ↔ camt.057, MT 900 / 910 ↔ camt.054) and the rule (SWIFT's published rules, fall-back elements, logged before and after).
* **Statuses**: side by side — **Message Lifecycle** (§4.2: PREVIEW, READY_TO_SEND, HELD, SENT, DELIVERED, FAILED, REJECTED, CANCELLED, ARCHIVED with meaning, moves to, moved by) and **Matching Statuses** (§8.2: PENDING, MATCHED, PARTIAL MATCH, ALLEGED, UNMATCHED, ACKED, NACKED, MISMATCH, CANCELLED, REPAIRED, DISPUTED with meaning and what happens next); every status is a pill with text (never colour alone).

> **Updated 25 Nov 2026 (supersedes the matching text above):** Tabs in the shared segmented track, each with an icon and count where it has one. Short labels (no tooltip on hover, removed 30 Nov 2026):
- **Types** (Layers, 14; Message Types)
- **MT** (BookOpen, 114; MT Catalogue)
- **MX** (FileCode2, 59; MX Catalogue)
- **Gateways** (Network, 24)
- **Compatibility** (Link2)
- **Translations** (ArrowLeftRight)
- **Statuses** (Activity)

`?tab=types|mt|mx|gateways|compatibility|translations|statuses`.


## 18N. Accruals (Operation)

> **Since 7 Dec 2026** the module is called **Accruals** and sits in **Operation** as a fold-out (after Processing Cycle), no longer a sidebar group of its own. Its pages moved from `/accruals/<seg>` to **`/operation/accruals/<seg>`** (`ACCRUALS_BASE` in `data/accruals/config.js`); any old `/accruals/…` address forwards to the same page (`Moved` in `App.jsx`). Breadcrumbs read Home › Operation › Accruals › <page> › <record>. Everywhere the app names the module (notification sources and types, Audit modules, Business Rules event sources, calendar *used by*, rate impact text, the run's own messages) it reads *Accruals*. The paths below still show the old `/accruals` prefix: read them as `/operation/accruals`.

Built 25 Nov 2026 from the *Kachasi Accrual Engine* specification (KCH-DES-ACC-001) and its *Build Blueprint*, in Egora's design system and terms (Meristem; Egora deal references and customers; NGN and USD). It works out, every calendar day, for every accruing element of every live instrument, how much interest, income or fee has been earned, and writes it to a ledger that is never edited; from the ledger come postings, balances, projections, settlement quotes and period-end figures.

### 18N.1 Where it sits

**Sidebar › Operation › Accruals** (`Hourglass` fold-out after Processing Cycle; `config/accruals.js`; until 7 Dec 2026 *Sidebar › Accrual Engine*, after Messaging): **Overview** (`PlayCircle`, `/accruals/run` — the daily run, renamed from "Daily Run" 26 Nov 2026; `/accruals` redirects there) · **Accruing Components** (`Layers3`, `/accruals/components`, `/new`, `/:id`) · **Accrual Ledger** (`BookText`) · **Rate Fixings** (`LineChart`) · **Period End** (`CalendarCheck2`) · **Exceptions** (`TriangleAlert`). The Blueprint's **Approvals** screen is not on the menu: amendment, suspension and reinstatement requests reach a checker in **Home › My Work** (`useAccrualTasks`, category `accruals`) and open `/accruals/approvals/:id`. Breadcrumbs (`hooks/useAccrualCrumbs.js`): Home › Accrual Engine › <screen> › <record> (an approval: Home › My Work › Request APR-0001).

**Business date and who acts** (updated 25 Nov 2026). The pages carry no business-date chip and no role switch: the run date is the **business date in the top bar** (`todayIso()`; the store keeps `state.businessDate` on it before every action), and whoever is signed in acts (`state.user` = `CURRENT_USER.name`; the role comes from the avatar menu › Roles like everywhere else). The one control kept is maker-checker: the requester of a change can never approve it ("You requested this, so you cannot approve it."). A reason is mandatory on every request; every action is audited (`state.audit`). Header actions (`AccrualHeaderActions`) hold only each page's own buttons.

### 18N.2 The engine (`src/data/accruals/`)

- `engine.js` — pure calculation, no clock or I/O: date arithmetic (ISO dates, UTC), **half-even rounding to the currency's minor unit, once, at the entry**; `basisOn` / `rateOn` (fixed with steps; floating = fixing for the last reset ≤ day + spread (with spread steps); a missing fixing fails — only projections and previews may assume the latest fixing, and say so); `compute` (time-based: `basis × rate / 100 / denominator` (ACT/365F 365, ACT/360 360), MEMO while suspended; amortised: `total ÷ tenor days` or the re-amortisation window, **the final day takes total − everything recognised before** so the total is exact); `accrue` (Blueprint §6.1: from `lastAccrued + 1` to `min(upto, end − 1)`, one entry per day, skip a day already accrued, stop at the first failure so missed days catch up one by one; closes on the last day unless suspended); `aggregate` (postings by debit · credit · currency, memo and PPA pairs, each keeping its entry ids); `balances`, `projection`, `settlementQuote`, `expectedOn`; `previewAmendment` / `applyAmendment` (**recompute-and-diff**: rate or basis changes rebuild every day from the effective date and diff against the ledger — originals marked REVERSED, a REVERSAL and a replacement appended per changed day, version + 1, rows in a locked month flagged PPA; tenor changes are prospective re-amortisation of the remaining deferred amount).
- `config.js` — component types and GL pairs (adapted codes): Interest receivable 1410 → 4310 Interest income · Income accrued 1420 → 4210 Commission income · Periodic charge 1430 → 4230 Fee income · Penalty interest 1415 → 4315 Penalty income · Income deferred 2410 → 4210 · Charge amortised 2420 → 4230; memo 1419 → 2490 Interest in suspense; PPA credit 4990 Prior-period adjustment; day counts, currencies and minor units, benchmarks (NIBOR-3M, TERM-SOFR-3M), collections, roles, the exception catalogue (RATE_FIXING_MISSED, ACCRUAL_FAILED, ACCRUAL_RUN_INCOMPLETE, ACCRUAL_RECON_BREAK, SCHEDULE_GAP, BACKDATE_BEYOND_WINDOW) and the 90-day back-date window.
- `state.js` — the state and its actions (each returns `{ state, result }`; a refusal returns `{ error }` and changes nothing): `seedState({ blueprint })`, `runEod` (run id `ACC-<date>-<nn>`; accrues every component up to and including the business date; raises one RATE_FIXING_MISSED per failing component, resolves them on a clean run, checksum entries = postings; each run keeps `lines` — per component: entries written, amount, memo, failure — for the run's progress and details; the blueprint seed alone rolls its own date after a clean run), `rerunLastDate` (idempotent: 0 written), `publishFixing` (an existing reset is a correction that supersedes), `createComponent` (catches up to yesterday at once), `requestAmendment` / `requestStatus` / `decide` (requester ≠ approver), `periodEnd` (accrued to min(month-end, yesterday), FX revaluation `Σ USD accrued at that date × (closing − booked)`, reconciliation by credit account and currency), `lockPeriod` (month ended, nothing behind, no open blocking exception; records who and when in `state.locks`), `setFxClosing`, `setUser`, `setBusinessDate`. Amendment kinds: RATE, BASIS, TENOR and TOTAL (the upfront amount of an amortised component; recompute-and-diff from the effective date). A suspension window (`suspendedFrom` … `reinstatedFrom`) turns any component's days into MEMO.
- `store.js` — React binding (`useAccruals`, `actions` incl. `prepareRun` / `commit` for the Overview's run progress, paths, `useAccrualTasks` for My Work).

**App seed** (`seedState({ today, user })`, updated 25 Nov 2026): the eight components below replayed **day by day** from 1 Sep 2026 to the day before the top-bar business date, one run a day (`ACC-<date>-01`, 18:30 WAT, Pamela Ogochukwu), so Run History is real (87 runs to 24 Nov). September is locked on 3 Oct and October on 3 Nov (by Femi Adewale). Two days are blocked by a late NIBOR-3M fixing — 5 Nov and 20 Nov: run -01 fails C1, Chinedu Okafor publishes the fixing, run -02 catches up — giving two resolved RATE_FIXING_MISSED exceptions. Every component has a **suspension window** (memo days; C1 27 Oct–1 Nov, C2 22–26 Oct, C3 6–8 Nov, C4 1–4 Nov, C5 12–15 Oct, C6 4–6 Nov, C7 18–21 Oct; C8 stays suspended from 10 Nov) and an **approved back-dated amendment** (amended days; C4 rate 1.10% from 15 Oct, C8 23% from 20 Oct, C5 9.25% from 28 Oct — its October days are prior-period adjustments, C7 0.45% from 3 Nov, C2 fee total NGN 5.25m from 5 Nov, C1 spread 4.25% from 9 Nov, C6 12% from 10 Nov, C3 commission NGN 1.5m from 12 Nov), so every component's chart shows accrued, memo and amended days. One request waits in My Work: C5 rate 8.5% from 2 Nov, raised by Femi Adewale. **Siblings (added 26 Nov 2026):** every instrument carries at least two components — C9 *Dealer arrangement fee* (PMN2026/0004387, charge amortised, NGN 600,000 upfront), C10 *Guarantee issuance fee* (FEE2026/0000912, income deferred, NGN 750,000), C11 *Facility arrangement fee* (LND2026/0000031, charge amortised, NGN 2.5m) and C12 *Penalty on overdue interest* (LND2026/0000061, penalty interest 6% on NGN 7.2m, suspended from 10 Nov with C8) — twelve components in all. **Two open warnings** are raised on the business date (Accrual Engine, so they show in Needs Attention and Exceptions without blocking anything): ACCRUAL_RECON_BREAK on C7 ("Ledger total for <yesterday> is NGN 1,250.00 short of the GL movement on 4230 · Fee income") and BACKDATE_BEYOND_WINDOW on C4 ("An amendment effective <105 days back> is 105 days back — beyond the 90-day window").

**Blueprint seed** (`seedState({ blueprint: true })`, used by the acceptance test; Blueprint §13 with Egora instruments; business date 17 Nov 2026, months 2026-09 and 2026-10 locked, USD booked 1,580 / closing 1,592): C1 LND2026/0000142 Dangote Cement Plc — import finance interest, NGN, 300m from 5 Oct then 500m from 20 Oct, NIBOR-3M + 4% (resets 5 Oct, 20 Oct, 5 Nov, **20 Nov unpublished**, 5 Dec, 20 Dec), ACT/365F, 5 Oct 2026 → 5 Apr 2027 · C2 same loan — management fee, charge amortised, 5,000,000 · C3 PMN2026/0004387 BUA Foods Plc — promissory note issuance commission, income deferred, 1,440,000, 3 Nov 2026 → 15 Jan 2027 · C4 FEE2026/0000912 Lafarge Africa Plc — guarantee commission, income accrued, 250m at 1%, quarterly in arrears · C5 LND2026/0000098 MTN Nigeria — USD term loan interest, 2,000,000 at 9.5%, ACT/360 · C6 same — penalty on overdue instalment, 150,000 at 11.5% from 1 Nov · C7 LND2026/0000031 Nestle Nigeria — commitment fee on undrawn, 1bn then 750m from 10 Nov at 0.5% · C8 LND2026/0000061 Paystack — working-capital interest, 120m at 24%, **suspended from 10 Nov** (memo). History is accrued to 16 Nov: **361 entries**.

**Acceptance** (Blueprint §14, all reproduced exactly by the build): balances C1 15,173,972.58 · C2 1,181,318.79 (deferred 3,818,681.21) · C3 276,164.42 · C4 431,507.16 · C5 40,639.06 (quote 2,041,405.78) · C6 766.72 · C7 619,862.99 · C8 4,024,109.61 + memo 552,328.77; runs of 17–19 Nov write 8 entries each (NGN 551,445.14, USD 575.70, 8 postings, checksum matches); 20 Nov writes 7 and fails C1 "No NIBOR-3M fixing for reset 2026-11-20" (date stays); publishing NIBOR-3M 20 Nov = 25.65% and running again writes 1 and rolls to 21 Nov; re-runs write 0; amending C5 to 8.5% from 25 Oct affects 27 days, −1,500.12 USD, 7 days PPA, ledger + 54, accrued 42,750.18 → 41,250.06, version 2; C3 tenor to 14 Feb 2027 re-amortises 1,084,931.46 over 85 days and still recognises exactly 1,440,000.00.

### 18N.3 Overview — the daily run (`/accruals/run`, `AccrualRunPage` in `src/pages/AccrualRunPages.jsx` + `AccrualRun.css`)

**Header.** Title **Overview** (menu and breadcrumb also read Overview) with an ⓘ tooltip: "Accrues every live component for every calendar day up to the business date and writes one ledger entry per component per day."
- **Actions** (updated 25 Nov 2026): only **Re-run the Last Date** (neutral button, RotateCcw icon). There is no Run EOD Accrual button and no ⋯ menu (Reset demo data removed). Re-run prepares the run for the day before the business date (`actions.prepareRerun()`) and plays it in the Last Run box below (switching to the **Last Run** tab first).

**Run progress — in the Last Run box, no pop-up** (updated 25 Nov 2026). **Re-run the Last Date** prepares the run without saving it (`actions.prepareRerun()`); the Last Run box turns into the running run (the button is disabled meanwhile):
- title "Running — ACC-2026-11-25-01", on the right "for Nov 25, 2026" and a purple **RUNNING** pill; a faint purple-200 outline;
- a purple progress bar with the percentage;
- four stage cards — **Checking inputs** ("8 live components · fixings checked") · **Accruing components** ("4 of 8") · **Aggregating postings** ("8 postings") · **Checksum** — grey while waiting, purple-50 with a spinner while running, green with a tick when done;
- **Results by component** ("4 of 8 done"), a table filled in row by row: progress icon (grey circle waiting, purple spinner and purple-50 row while accruing, green tick done, red cross failed) · Component (instrument link over name) · Outcome (**Accrued** green, **Memo** purple, **Skipped** slate, **Failed** red with the reason; "Accruing…" / "Waiting" before) · Entries · Amount.
- When the last stage ends the run is saved (`actions.commit`) and the same box becomes **Last Run** with that run's result (below), with a brief green outline.

**Exception banners.** There is one red banner per open exception (red-bg, faint red border, AlertOctagon icon): a bold "RATE_FIXING_MISSED · BLOCKING", then "<instrument> · <component>: <message>. Publish the fixing in **Rate Fixings**, then run again — the missed days are accrued one by one."

**Four tiles** (white cards, 34 px pastel icon tile, label, value, a one-line foot). There is no Accrued to or Ledger entries tile (removed 26 Nov 2026):
1. **Active components** (Layers3, blue): non-closed count, foot "1 suspended (memo)".
2. **Expected today** (Coins, green): one line per currency from `expectedOn()`, foot "At today's inputs, memo included".
3. **Status** (CalendarCheck2 purple; XCircle red when the last run was incomplete): the last run's result — **Complete**, **Incomplete**, **Up to date** (idempotent re-run) or **No run yet**; foot "Accrued to Nov 25, 2026 · today is done" or "… · next run Nov 26, 2026" (the earliest last-accrued day of the live components).
4. **Needs attention** (TriangleAlert, amber; red when anything is blocking): count of open items, foot "n blocking · n to review" or "Nothing open". The tile is a button: it opens the **Needs Attention** tab.

**Tabs** (the deal view page's segmented track — `<Panel className="tabs-track">` + `Tabs` — with icons and counts), under the tiles, **compact**: the track hugs its labels (`.acr-tabs`: fit-content, each tab sized to its label with 16 px side padding) instead of stretching across the page; only the chosen tab's content shows:
- **Last Run** (PlayCircle) — the Last Run card below (or the running run).
- **Run History** (History, count of runs) — the Run History panel below.
- **Needs Attention** (TriangleAlert, count) — a panel "Needs Attention" with a table, 10 per page: **S/N** · **Reference** (instrument in mono over the component name) · **What** · **Status** pill · a **⋯ row menu** (`MoreVertical`, `row-action`; row actions are always a ⋯ menu, never buttons): **View**, **Open Rate Fixings** (fixing items), **Open Component**, **Open Request** (approvals). Rows, in order (`needsAttention(s)`):
  - open exceptions — **Blocking** red / **Warning** amber, What = the exception message (seed: the two warnings above);
  - floating components whose next reset is within **14 days** with no published fixing — **Due soon** blue, "NIBOR-3M fixing for the Dec 5, 2026 reset is not published yet — due in 9 days";
  - requests waiting for a checker — **Awaiting approval** purple, "Amendment: <summary>";
  - suspended components — **Suspended** amber, "Suspended from <date> — accruing as memo, not to P&L" (seed: C8 and C12).
  - Empty: "Nothing needs attention".
  - **View** (or a row click) opens a drawer from the right. An exception opens `ExceptionDrawer` (as on Exceptions; **Open Rate Fixings** in its footer only for RATE_FIXING_MISSED). Everything else opens `AttentionDrawer`: title the instrument, subtitle the component; a tinted hero (fixing due blue LineChart "NIBOR-3M fixing due <date>" · "In n days · benchmark + spread"; request purple ShieldCheck "Amendment request APR-… " · "By … · when"; suspended amber PauseCircle "Suspended — accruing as memo") with its status pill; a "What it means" card (the reason and summary for a request); Customer · Currency · Accrued to · Version boxes; footer **Open Component** + the primary **Open Rate Fixings** / **Open Request** / (suspended) **Open Component**.
- **Exception banners** (red) show only **blocking** exceptions; warnings live in Needs Attention and on Exceptions.

**Last Run card** (Panel "Last Run — ACC-2026-11-24-01"): header right "for Nov 24, 2026", a result pill (green **COMPLETE**, red **INCOMPLETE**, slate **IDEMPOTENT RE-RUN**), a checksum pill and **View Details** (opens the run drawer); four faint fact boxes (Components processed, Entries written, Skipped, Failed — red when > 0); right after a run, a result line (green "Run complete — 8 entries written for Nov 25, 2026 · NGN … · USD …", red "Run incomplete — <reason>. Publish it in Rate Fixings, then run again.", slate "Nothing to write — …"); **Results by component** (the same table as during the run, "8 accrued · 0 failed"); **Aggregated postings** with "Totals NGN … · USD …" and a compact table Debit · Credit · Entries · Amount.

**Run History** (Panel with count; 10 per page): Run (monospace) · Date · Written · Skipped · Failed · Totals · Result pill · By (name over date · time). **A row click opens the run from the right** (`RunDrawer`, 640 px): title the run id, subtitle "for <date> · <by> · <date-time>"; a tinted result hero (green / red / slate: result, totals, result and checksum pills); Processed · Written · Skipped · Failed boxes; the failure list (red; component link, date — reason); **Results by component** (Component link over name · Entries · Amount · Outcome pill); **Aggregated postings** as rows "debit → credit · n entries · amount".

### 18N.4 Accrual Ledger (`/accruals/ledger`, `AccrualLedgerPage`)

**Header.** Title **Accrual Ledger** with an ⓘ tooltip ("Every entry the engine wrote, newest first. Nothing is ever edited or deleted: a correction adds a reversal and a replacement."). No header actions.

**Panel.**
- **Toolbar:**
  - search "Search entry, date, instrument, run…" (matches entry id, ISO and formatted date, instrument, component name, customer, run id)
  - type pill chips **All · Accrual · Recognition · Memo · Reversal · PPA**, the chosen one filled purple-700
- **Count line:** "**392** entries · net P&L in view: **NGN … · USD …**", where net = Σ of non-memo entries that are ACTIVE, plus reversals.
- **Table** (20 per page), newest first: date desc, then entry number desc. Columns:
  - Date
  - Entry (monospace E-number)
  - Instrument / component: purple link to `/accruals/components/:id` over the component name
  - Type (`EntryTypePill`: ACCRUAL green, RECOGNITION blue, MEMO purple, REVERSAL red, plus an amber **PPA** pill)
  - Amount, coloured: reversal red, memo purple, PPA amber
  - Run (monospace, grey)
  - Status (ACTIVE green / REVERSED red; reversed rows at 60% opacity)
- **Explain:** a row click opens the shared **Explain** slide-out (`ExplainDrawer`, 620 px; redesigned 25 Nov 2026), title "Entry E525", subtitle "instrument · component":
  - a **hero** tinted by the entry type (ACCRUAL green, RECOGNITION blue, MEMO purple, REVERSAL red): white icon tile, the date, the amount large in the type colour, one line ("Earned for the day and posted to P&L" / "Released from deferred income for the day" / "Worked out but held in suspense, not P&L" / "Cancels an earlier entry; the original stays"), the type and status pills on the right;
  - banners for a reversal, a PPA or a superseded entry;
  - **How it was worked out**: for a time-based entry the factors as soft chips — Basis (purple) × Rate (blue) × Day fraction 1/365 or 1/360 (amber) = Exact (slate, 6 dp) → Rounded (half-even) (green); otherwise the formula on a purple-50 monospace strip; then the source line (e.g. "fixed 23% (step from 2026-10-20)");
  - **Posting**: a red Debit box (red-50 fill, red left stroke) (code large, account name) → the amount over an arrow → a green Credit box (a reversal shows the pair swapped; a PPA credits 4990);
  - four faint fact boxes: Day count, Version, Run, Customer.

### 18N.5 Accruing Components (`/accruals/components`, `/accruals/components/:id`)

Pages in `src/pages/AccrualComponentPages.jsx` + `AccrualComponents.css`; every figure comes from the engine (`data/accruals/engine.js` — `balances`, `projection`, `settlementQuote`, `basisOn`, `rateOn`, `previewAmendment`) and every change goes through `actions` in `data/accruals/store.js`. A refused action returns `{ error }`, shown as an amber toast.

**List.** PageHeader "Accruing Components" · **New Component**. Panel "Components (n)" with a search (instrument, component, customer, type) and a compact table: **Instrument / Component** (instrument bold, then "name · customer" grey) · **Type** (monospace code) · **Basis / Total** (basis today for time-based, amount collected upfront for amortised) · **Rate** (`9.50% fixed`, `NIBOR-3M + 4%`, `straight-line`) · **Convention** · **Accrued / Recognised** · **Deferred / Memo** (deferred remaining for amortised; memo in purple for a suspended component; — otherwise) · **Accrued To** · **Status** (ACTIVE green, SUSPENDED purple, CLOSED grey; closed rows muted). A row opens the component.

**Component (record).** List-left / record-right. The left list (updated 25 Nov 2026) is a column of compact rows, one per component, with no icon (removed 8 Dec 2026): the instrument bold with a small grey currency chip on the right, the component name, then a status dot (Active green / Suspended purple / Closed grey) and the accrued balance on the right; rows are flat with a hairline between them (8 Dec 2026, like the shared side list); the current row is purple-50 with its instrument in purple-700 and a straight 3 px purple bar on its left. Header buttons: **Amend** and, for time-based components, **Suspend (non-accrual)** / **Reinstate** — enabled while no request is pending and the component is not closed; otherwise disabled with the reason as the tooltip.
- Hero: Layers3 icon, the instrument as tag, the component name, "customer · type label · start → end · collected X", status pill + grey `vN` pill.
- **Pending strip** (amber, lock icon) when a request is waiting: "Amendment request APR-0001 by Femi Adewale is waiting for approval in Home › My Work." · **Open request**.
- **No tabs** (since 8 Dec 2026; tabs were Basic Details · Terms · Other Components · Ledger): the **four fact tiles** come first, then, in `.acc-sections` (gap 14): **Daily amounts** — an `AccordionCard` (the deal view's accordion; `BarChart3`, purple, *open*; meta "Last 45 days to <date>") holding the chart and, under a dashed rule, the **Terms** table · **Other components on <instrument>** — a plain `DetailSection`, *not* an accordion, always shown · **Ledger** — an `AccordionCard` (`BookText`, amber, closed; meta "Append-only · n entries"). The tiles' amounts may break after the currency (NGN / 20,118,493.16) so nothing is cut off in the narrow cards.
- **Four fact tiles** (main figure + a quiet second line), per Blueprint §11.3:
  - time-based: Accrued to date (to <last accrued day>) · Basis today (rate % · day count) · Projected to maturity (n days remaining) · Early-settlement quote (principal + accrued on the instrument) for interest components, otherwise the Posting pair (account codes, then names).
  - amortised: Recognised to date · Deferred remaining (of the total) · Projected to end of tenor · Posting pair.
  - suspended: Accrued to date · Memo (in suspense) since <date> · Projected (memo days not counted) · Memo posting (1419 → 2490, interest in suspense, not P&L).
- **Daily amounts — last 45 days** (rebuilt 26 Nov 2026; plot height 110 in the 900-wide viewBox since 8 Dec 2026, was 160): an inline SVG column chart, one column per accrued day ending at the last accrued day; columns ≤ 18 px with a 4 px rounded top and a square base. A y-axis on the left with three ticks (0, half, a tidy top: 1 / 2 / 2.5 / 5 × 10ⁿ) in compact form (250k, 12.5k, 1.2m) and faint dashed gridlines; a dashed **Average** line labelled "Average 381.4k". States — **Accrued** / Recognised lilac **#a77fe0**, **Memo (suspended)** amber **#e39a3b** (dark **#d0882a**), **Amended day** rose **#e46f8c** (dark **#e066a0**) with a red dot above; colours run through the dataviz validator for light and dark (colour-blind separation passes; the contrast warning is relieved by the legend, the hover card and the Ledger tab). **Hover** (the whole column is the hit target): the other columns fade to 38%, the hovered one lifts (slight brighten + shadow), and a white card beside it (to its right, or left past 55% of the width) shows the **amount** (bold), a line key + state · date, "Rate 29.8000% on NGN 500,000,000.00", "Was <amount> before the amendment" for an amended day, "Prior-period adjustment", and "E455 · v1 · ACC-2026-11-08-01" in mono. **Keyboard**: the plot is focusable; ← → step through the days, Esc clears. First and last dates under the axis; legend pills with the day count of each state, and "Total <sum> · highest <max>" on the right.
- **Terms** (inside the Daily amounts box since 8 Dec 2026, under the chart; a small uppercase "Terms" heading; no rate fixings and no schedules on this page — the Basis history and the resets / rate history tables were removed; the schedule preview belongs to New Component only):
  - a **two-column label / value table** (`.acc-kv`, full width of the box): 1 px `--line-2` border, radius 12, hairlines between rows; compact rows (cell padding 6 × 16, line-height 1.35); the label cell 32 % wide on a faint `--surface-2` fill with a divider, grey 500; the value 600, tabular figures; the first row (the Rate) in purple-700; a row tints purple-50 on hover. Rows — time-based: Rate (`rateLabel`) · Rate today · Basis today · Day count · Start · Maturity · Collection · Rounding ("Half-even, 2 decimals"); amortised: Collected upfront · Method · Tenor (n days) · Day count · Start · End · Collection · Rounding ("… · last day takes the residual"); then, when present: Re-amortised from · Suspended from (date · approver) · Reinstated from.
- **Other components on <instrument>** section (a `DetailSection`, not an accordion): a compact table: Component (name over type) · Rate / Total · Accrued / Recognised (bold) · Accrued To · Status; a row opens that component. Empty state "No other components" (no seed instrument has only one).
- **Ledger** accordion ("Append-only · n entries" as its meta), edge to edge: Date · Entry · Type (ACCRUAL green, RECOGNITION blue, MEMO purple, REVERSAL red, + amber PPA) · Basis (component currency, e.g. **Basis (NGN)**) · Rate · Amount (reversals red, memo purple) · v · Status (ACTIVE / REVERSED, reversed rows muted), newest first, 10 a page. A row opens **Explain** (`ExplainDrawer`, shared): the formula on a dark strip (e.g. `2,000,000.00 × 9.5000% × 1/360 (ACT/360) = 527.777778 → rounded 527.78`), banners for a reversal, a PPA or a superseded entry, and facts — basis as of the day, rate and source, convention · version, type, exact, posted (rounded), posting debit → credit, status.

**Amend** (xl modal "Amend <instrument> · <component>"): one row of Change (time-based: *Rate (%)* — *Spread over the benchmark (%)* for floating — or *Basis (amount)*; amortised: *Tenor (end date)* only), New value (opens prefilled: rate − 1, today's basis, or end + 30 days), Effective date (time-based; opens 23 days before the business date, never before the start; must be within start … business date) or "Effective from <next accrual date>" (tenor, read-only), and **Recompute and Preview** (any edit clears the preview). An amber line warns when the date is more than 90 days back (BACKDATE_BEYOND_WINDOW). The preview (`previewAmendment`) shows three tiles — **Days affected** (n, first → last date, or "none: prospective"), **Net P&L effect** (signed, red when negative, "posted per instrument"), **Period** (amber "Prior-period adjustment · n days in a locked month" or "Current period") — and the per-day table Date · Actual (to reverse) · Recomputed (new) · Difference · Period (amber "Locked → PPA" / Open); a tenor change shows its prospective summary instead. **Reason** (required textarea). **Submit for Approval** (enabled after a preview) → `requestAmendment` → toast "Amendment APR-000n sent for approval in Home › My Work." Example (seed, business date 17 Nov): C5 USD term loan rate 9.5% → 8.5% from 25 Oct → 23 days, 527.78 → 472.22 a day, net − USD 1,277.88, prior-period adjustment (7 days in locked October).

**Suspend (non-accrual) / Reinstate** (md modal): facts (component, effective = business date, what changes: "P&L accrual stops; memo accrual continues into interest in suspense." / "P&L accrual resumes; memo accrual stops."), Reason (required, prefilled), **Submit for Approval** → a request in Home › My Work.

### 18N.6 Rate Fixings (`/accruals/fixings`)

- **Red alert** per missing fixing: a reset on or before the business date that a live floating component uses and that has no fixing — "No NIBOR-3M fixing for reset Nov 20, 2026. LND2026/0000142 · Import finance — interest cannot accrue from that day until the fixing is published."
- **Amber alert** per fixing due within 20 days and not yet published, with the instruments using it.
- **Publish a Fixing** panel: Benchmark (NIBOR-3M, TERM-SOFR-3M), Reset date (opens at the first missing or due reset), Fixing (%) (opens at 25.65), **Publish** — enabled when the fields are valid. Publishing a reset that already has a fixing first asks **Correct a published fixing?** ("… Publishing x% supersedes it; components that accrued with y% are corrected by amendment (recompute-and-diff).") · **Publish Correction**. Toast: published ("Run the daily accrual to catch up") or corrected.
- **One panel per benchmark** (count = published fixings): Reset date · Fixing (bold %, or a red **Missing** / amber **Due** pill for a scheduled reset with no fixing) · Published by / at (person, then date-time and source: FMDQ NIBOR or CME Term SOFR) · Used by (instrument links) · Supersedes (the previous value after a correction). Newest reset first.

### 18N.7 Period End (`/accruals/period-end`, `AccrualPeriodEndPage`)

**Header.** Title **Period End** with an ⓘ tooltip ("Close a month: every component accrued to month-end, foreign-currency accruals revalued, the ledger reconciled to the GL, then the month is locked."). No header actions. Redesigned 25 Nov 2026 as a guided close.

**Month strip** (scrolls sideways): one chip per month from the earliest locked or component month through the month after the business month — a 22 px state dot (grey with a lock = **Locked**, green ring = **Open**, amber ring = **Ready to lock**, blue = **Not started**), the month name ("November 2026") over its state. The selected chip has a purple-700 border and a purple-100 ring; it opens on the business month.

**Closing hero** (tinted by state: green open, amber ready, slate locked, blue future): "CLOSING" over the month large, then one line — "Month-end is Nov 30, 2026 — 6 days to go." / "Month ended on <date>. Finish the checks below, then lock it." / "Locked by Femi Adewale on Nov 3, 2026. Its ledger is read-only; later corrections post as prior-period adjustments." / "Starts on <date>." On the right a white score card: "**1**/4 checks done" with four small bars (green done, purple in progress, amber needs attention, grey to do).

**Checklist** — four steps down a vertical line, each a numbered circle (green tick when done, purple ring in progress, amber warning when attention is needed, grey to do) and a white card with the step's title and its status on the right:
1. **Accrue every component to month-end** — "Accrued to Nov 24, 2026" / "All accrued to Oct 31, 2026" / "n behind". A purple→green meter of days accrued ("24 of 30 days"); components behind are listed (instrument link, name · accrued to <date>).
2. **Revalue foreign-currency accruals** — "Preview at today's closing rate" (open month) / "Unrealised gain NGN …". A sum laid out as boxes: **USD accrued** (as at the month's end) × **Closing − booked** (the closing rate is an input, applied on blur or Enter via `actions.setFxClosing`, minus 1,580.00) = **Gain** (green) or **Loss** (red) in NGN; under it "1410 · Interest receivable → 4520 · FX revaluation gain · reversed on the 1st of the next month".
3. **Reconcile the ledger to the GL** — "n accounts · no breaks". The table Account · Ledger · GL movement · Difference (green 0.00), one row per credit account and currency of the month's ACTIVE non-memo entries (PPA under 4990 · Prior-period adjustment).
4. **Lock the month** — the reason in words instead of a tooltip ("Available from Dec 1, 2026, once the month has ended." / "n components are behind: run the daily accrual first." / "n blocking exceptions are open." / "Every check is done. Locking makes the month read-only.") and **Lock <Month YYYY>** (enabled only when ready); a locked month shows a green shield "Locked by <name> · <date-time>". Success toast: "<Month YYYY> locked. Later corrections into it post as prior-period adjustments."

### 18N.8 Exceptions (`/accruals/exceptions`, `AccrualExceptionsPage`)

**Header.** Title **Exceptions** with an ⓘ tooltip ("Anything that stops a component accruing. A blocking exception keeps the component from accruing until it is resolved."). No header actions. The same red banners as the Overview show for open exceptions.

**Panel "Accrual Exceptions"** (count). Its ⓘ tooltip lists the catalogue from `EXCEPTION_TYPES`: RATE_FIXING_MISSED, ACCRUAL_FAILED, ACCRUAL_RUN_INCOMPLETE, ACCRUAL_RECON_BREAK, SCHEDULE_GAP, BACKDATE_BEYOND_WINDOW, each with its class and meaning.

Table, open first, then newest:
- Exception (type in bold over the EXC-nnnn id, monospace)
- Class (red BLOCKING / amber WARNING)
- Component (instrument link over the component name)
- From (date)
- Detail: the message, plus the resolution note in green when resolved, e.g. "Fixing published; component caught up in ACC-2026-11-20-02."
- Status (OPEN red / RESOLVED green)

**A row click opens the exception from the right** (`ExceptionDrawer`, 640 px; added 25 Nov 2026): title EXC-nnnn, subtitle "<type> · raised <date-time>"; a hero (red while open, green when resolved) with the message, the catalogue meaning ("A floating component resets and no fixing is available") and the class and status pills; **What it means** (a blocking exception stops that component from the day on; the others accrue as normal); **Component** (a purple-50 link card: instrument, name · customer, benchmark + spread, day count); **Timeline** (red dot "Raised in ACC-2026-11-20-01" · date-time · by; blue dot "NIBOR-3M Nov 20, 2026 published at 25.65%" · date-time · by; green dot "Resolved in ACC-2026-11-20-02" with the note — or an open dot "Waiting to be resolved"); **How it is resolved** (numbered steps). While open, the footer has **Open Rate Fixings**.

Empty state: "No exceptions — Every run so far completed cleanly."

### 18N.9 New Component (`/accruals/components/new`)

The same two-column `FormLayout` as Sender Set-up (layout toggle in the header; note "Fields marked * are required"; Cancel · **Create Component**), opened prefilled:
- Row 1, col 1 **Component**: Component type (the six type labels: Interest receivable, Income accrued, Periodic charge, Penalty interest, Income deferred, Charge amortised; choosing an amortised type sets Collection to Upfront), Instrument (LND2026/0000175), Customer (Seplat Energy Plc), Name (Trade finance loan — interest).
- Row 1, col 2 **Amount and rate**: Currency (NGN, USD), Basis — or *Amount collected upfront* for amortised types — (440,000,000), Rate type (Fixed / Floating) and Rate (%) (22.5) or Benchmark + Spread (%) + Reset dates (comma-separated; one must be on or before the start); Day count (ACT/365F, ACT/360). Amortised types have no rate fields.
- Row 2, col 1 **Dates**: Start (the business date), End / maturity (start + 90 days), Collection.
- Row 2, col 2 **Preview** (live on every change): tiles Tenor (n days) · Total projected · Posting, daily (debit → credit codes); **Schedule preview**: the daily rule is said once in a soft purple box ("Each day", the engine's formula in mono, then "= exact, rounded to amount"); an amber line if any day can't be computed yet. Below it sits a bordered table: Day (n) · Date · Rate (interest types only) · Amount · Running total (muted). It shows the first four days, a hatched "n more days" row and the final day (for amortised types the final day absorbs the residual). A footer reads "Total over n days" with the projected total. Hovering a row shows its full formula. Floating rates use the latest published fixing for unpublished resets in the preview.
- Create → `createComponent` → opens the new component; when the start is before the business date the toast adds "caught up n days to yesterday".

### 18N.10 Approvals — through Home › My Work (`/accruals/approvals/:id`)

There is no Approvals menu item or list. Every pending amendment, suspension and reinstatement is a Home › My Work task (`useAccrualTasks`: ref = instrument, "Amendment · <component>", from Finance to Checker) that opens the review page:
- Header "Request APR-000n" (back to Home) with **Decline** and **Approve and Apply** (both only while pending, enabled for anyone but the requester; otherwise disabled with the reason).
- Hero: ShieldCheck icon, request id as tag, the kind (Amendment / Suspension (non-accrual) / Reinstatement), "instrument · component · customer", status pill (PENDING amber, APPROVED green, DECLINED red).
- While pending, a banner: amber "You requested this, so you cannot approve it."; green "You may approve or decline this request. Approving applies it at once."
- **Request** facts: Component (link), Requested by, Business date, Change (e.g. "Rate → 8.5% from Oct 25, 2026"; "Tenor: end Jan 15, 2027 → Feb 14, 2027"), Requested at, Status, Summary, Reason, and once decided Decided by · at and Note.
- For a pending amendment, **Recomputed now** (the preview recomputed at view time, "nothing applied yet"): the same three tiles and per-day table as the Amend modal.
- After approval, **Applied**: entries appended, schedule version, net P&L effect, postings (debit → credit: amount per currency, per instrument).
- **Note** (optional textarea) while pending; it is saved with the decision. Toasts: "Request APR-000n approved and applied." / "… declined. Nothing changes."

## 18O. Notifications

Built 26 Nov 2026 from the *Kachasi Notification Engine* design (KCH-DES-NTF-001 v1.1: templates, channels, scheduled and milestone notifications, campaigns, acknowledgement, resend and delivery assurance), in Egora's design system and terms. It gives every module one governed way to tell people things: **what is said** is a template that is designed, previewed, test-sent and approved; **how** is a channel plan with fallback; **when** is immediate for events and scheduled for deal milestones on business days; **whether it arrived** is tracked to delivery and, where required, to an explicit acknowledgement that can be proved later; **failures** retry, fall back and can be resent; **who may receive what** follows consent and preferences, with notices we must send going out regardless. **Campaigns**, the messages the bank chooses to send to many, are kept apart from notices.

### 18O.0 Current flow (30 Nov 2026)
Rebuilt to **NOTIFICATIONS.md** in Egora terms (customer → counterparty, relationship manager → dealer, instrument → deal, Head of Trade → Head of Treasury). **Menu:** Overview · Message Log · Adhoc Messages · Campaigns · Schedules and Reminders · Types · Templates · Non-Product Templates · Branding (no group headings). Data and actions: `data/notifications/flow.js` (log, acks, remRules, remDeals, nonProduct, cmps, inapp) beside the older slices. My Notifications, Rules, Audiences & Consent and Channels & Controls are off the menu and open the Overview; their page code is kept. The In-app method was called Pop-up until then. Where §18O.1–2 below differ from this, this is current.

### 18O.1 Where it sits

**Sidebar › Notifications** (`BellRing`, after Accrual Engine; `config/notifications.js`):
- **Overview** (`Gauge`, `/notifications/overview`; `/notifications` redirects there)
- **Message Log** (`ScrollText`)
- **My Notifications** (`Inbox`)
- **Templates** (`LayoutTemplate`, `/templates`, `/new`, `/:key`)
- **Types** (`Tags`, `/types`, `/new`, `/:code`) — added 27 Nov 2026 (§18O.6A)
- **Branding** (`Palette`)
- **Rules** (`Workflow`, `/rules`, `/new`, `/:id`)
- **Milestone Schedules** (`CalendarClock`, `/schedules`, `/:id`)
- **Campaigns** (`Megaphone`, `/campaigns`, `/new`, `/:id`)
- **Audiences & Consent** (`Users`)
- **Channels & Controls** (`SlidersHorizontal`, `/settings`)

Breadcrumbs (`hooks/useNotifyCrumbs.js`): Home › Notifications › <screen> › <record>. An approval reads Home › My Work › Request NA-01.

**The top-bar bell** opens **My Notifications**, the notification centre. Its count is the in-app items that are unread or still waiting for your acknowledgement (`useUnreadCount`). The envelope beside it stays the general Inbox.

**Approvals** come only through **Home › My Work** (`useNotifyTasks`, category `notifications`, from Notifications to Checker). Six kinds of request wait there: a template version, a notification rule, a campaign launch, a bulk resend, a brand kit version, and an acknowledgement recorded on someone's behalf. Each opens `/notifications/approvals/:id` (`NotifyApprovalPage`):
- Header: **Reject** and **Approve** (small). Both are disabled for the requester ("You asked for this, so a second person must decide.").
- Hero: ShieldCheck icon, the kind and the summary.
- **Request** facts: requested by and at, approver needed, status, summary; once decided, who decided and the note.
- What is being approved, by kind:
  - template: the message preview with channel tabs, beside its design checks;
  - rule: its trigger, template, recipients, channel plan, acknowledgement and escalation;
  - campaign: its facts, the launch checklist and the content;
  - bulk resend: the notifications to resend;
  - acknowledgement on behalf: the notification and the evidence;
  - brand kit: old against new colours.
- An optional **Note**.

A rejection needs a note.

**Terms.** The design's terms map to Egora's as follows:

| Design term | In Egora |
|---|---|
| Kachasi, KachasiUIX | Egora |
| Customer | Counterparty, through its contacts |
| Relationship manager | The dealer on the deal |
| Instruments (LC, collection, guarantee) | Deals: Money Market, FX, Bonds, T-Bills, Promissory Notes, Repo |
| Producers | Deals, Settlement, Accounting, Accrual Engine, Messaging, Limits, Business Process, Processing Cycle, Sign-in |
| workflow-service | Business Process, with approvals in Home › My Work |
| Rules Engine | Business Rules |
| Calendar Service | Business Calendar (Static Data › Holiday Calendar) |
| Report satellite | Insights › Reports |
| Exceptions framework | Exceptions |
| Audit | Activity |
| Staff roles | Teams |

**Milestones** follow the same mapping:

| Design milestone | In Egora |
|---|---|
| LC expiry, bill maturity | Placement or deposit maturity |
| — | Rollover instruction deadline |
| — | FX value date |
| — | Bond coupon date |
| — | T-Bill maturity |
| — | Promissory note / CP maturity |
| — | Repo repurchase date |
| Facility review | Limit expiry or review date |
| — | Counterparty KYC review |
| Rate reset | Floating rate reset |

Amounts are in NGN. The tenant is Meristem Securities.

### 18O.2 The data (`src/data/notifications/`)

- `config.js` — the reference data:
  - **channels** (§A6): Email, SMS, WhatsApp, In-App and Web, plus Webhook as an extension, each with its evidence and typical failure;
  - **categories** (§A4): Transactional advice, Milestone reminder, Action required, Regulatory notice, Operational alert, Security, Service information, Campaign — service and awareness, Campaign — promotional, each with its opt-out rule and default priority. The mandatory categories are transactional, regulatory, security and action;
  - **priorities**: Critical, High, Normal and Low, with their send targets;
  - **events and their data models**: each event publishes the fields its templates may use. Examples are `deal.booked`, `settlement.completed`, `deal.liquidated`, `posting.posted`, `task.assigned`, `limit.breached`, `accrual.run-incomplete`, `message.nack`, `cycle.failed`, `signin.new-device`, `tax.wht-deducted`, `service.maintenance` and `campaign.send`. Sensitive fields are flagged;
  - **milestones** with their data models;
  - recipient kinds;
  - template states (§A5.3) and blocks (§A5.6); the header, legal footer and unsubscribe blocks are locked;
  - message and notification states (§B6);
  - failure classes (§A11.1) and the retry policy (§B7);
  - campaign kinds, states, topics, policy exclusions and journey steps (§A15);
  - approval kinds.
- `engine.js` — pure helpers:
  - business-day adjustment (previous, next, or send anyway) and reminder dates per offset (§B5);
  - **strict rendering**: an unknown placeholder or a missing value fails the render; sensitive values are masked on SMS and WhatsApp;
  - **SMS segments**: 160/153 characters in the basic alphabet, 70/67 when a wider character forces it;
  - **design checks** (§A5.9): contrast from the brand palette (4.5:1), image text, reads without images, weight, dark mode, safe content, links on allowed domains, legal footer, unsubscribe in campaigns, no promotion in a notice, placeholders in the data model, and deliverability for campaigns;
  - the message → notification **roll-up**;
  - **campaign reach**: matched, then reachable per channel after exclusions, with the reasons;
  - a stable hash.
- `seed.js` — demo data worked out from the real clock:
  - the Meristem brand kit (v4);
  - 17 templates;
  - 9 rules (NR-009 on its kill switch);
  - 10 milestone schedules and 12 live milestones on Egora deals (one stopped by a liquidation, one moved by an amendment);
  - 16 counterparty contacts with consent, marketing opt-in and its source, preferences and topics;
  - 4 suppressions and 5 audiences (one a static list with its attestation);
  - 6 campaigns, one in each state, with a running A/B test, a lifecycle journey, one waiting in review and one draft;
  - providers with circuit states (the primary SMS gateway half-open after an outage);
  - the settings;
  - about 53 notifications with their messages and every delivery event. These cover delivered, read, bounced with a fallback to SMS, retrying, failed in the outage, expired, awaiting, overdue and acknowledged, plus suppressed, skipped, held for quiet hours and cancelled;
  - 5 requests waiting in My Work.
- `state.js` — actions; each returns `{ state, result }`, or a refusal `{ error }` that changes nothing:
  - templates: create, save (editing a live version starts the next draft), preview, test send, submit (refused while any design check fails), retire (refused while an active rule uses the template);
  - rules: create and change (both go for approval);
  - schedules: save; **move a milestone date** (pending reminders recalculated, sent ones kept); **stop a milestone** (remaining reminders cancelled);
  - notifications: **resend** (as sent, refreshed as a new linked notification, or to a corrected address), cancel, acknowledge, record an acknowledgement on behalf, ask for a bulk resend, mark read;
  - consent, topics, preferences, unsubscribe from all promotional messages, lift a suppression;
  - audiences and campaigns: create, test send to the seed list, the **launch checklist**, submit, pause, resume, launch or cancel, choose the A/B winner;
  - the brand kit: save as a new version for approval; on approval, the dependent templates are marked for recompilation;
  - settings and kill switches;
  - `decide`: the requester can't decide; a rejection needs a note.
- `store.js` — the React binding:
  - `useNotify`, `notifyActions` and `notifyPath`;
  - lookups;
  - `useMyNotifications` and `useUnreadCount` for the centre and the bell;
  - `useNotifyTasks` for My Work.

**Shared UI** (`components/NotifyShared.jsx`):
- **Channel chips**: a pastel tint per channel. Email is lavender, SMS sky, WhatsApp mint, In-App peach and Web rose. The chip turns red or amber when its message failed.
- Pills for category, priority, template state, notification state, message state and campaign state.
- **PlaceholderText**: placeholders shown as purple chips.
- **ChecksList**: pass green, warn amber, fail red.
- **MessagePreview**, the message as the recipient sees it:
  - an email built from its blocks in the brand kit (header bar in the primary colour, hero, heading, text, details table, data table, callout tones, progress steps, columns, button, signature, legal footer and unsubscribe), on desktop or mobile, light or dark, images on or off;
  - an SMS bubble with its character and segment count;
  - a WhatsApp bubble with its approved template name and buttons;
  - an in-app card;
  - a browser toast.

**Dashboards** gained **Notification Delivery** and **Notifications by Channel** (§18F.4).

### 18O.3 Overview and Message Log (`NotifyDeskPages.jsx`, `NotifyFlowBits.jsx`, `NotifyFlow.css`, prefix `nfl-`) — 30 Nov 2026
**Overview:** an Event filter (narrows Latest and Next Reminders only), five channel cards, Next Reminders (six), Needs Attention (five counts linking to the log) and Latest (eight).

**Message Log:** three hugging tabs with counts (red when something is in them).
- **All:** one row per notification; chips read "✓ Email delivered · ✗ SMS failed · ✓ Print printed" and open that channel; State filter. The panel has a tab per channel: sent to, state and reason, attempts, sent by, attachments (file cards that open the advice on the letterhead, with Download), the message as sent, a timeline, an optional different address and **Resend by <channel>** (no reason asked).
- **Failed:** Class, Reason with the retry schedule, What happened next; ⋯ Open, Resend; **Bulk Resend** goes to a supervisor in My Work and, once approved, resends.
- **Acknowledgements:** Pending, Overdue and Acknowledged figures; ⋯ Counterparty Confirms (Demo), Time Runs Out (Demo, tells the dealer in the bell), Record Confirmation, Record Outcome, Email the Counterparty (logged; warns when the address is stopped).

### 18O.4 Templates (`NotifyTemplatePages.jsx`; `/notifications/templates`, `/new`, `/:key`, `?edit=1`) — 30 Nov 2026
One row per notification type: S/N, Notification Type, Product, Delivery Methods (chips: normal active, struck through off, amber waiting), Subject or Message (`${Field}`), Effective Date, Status (Active, Inactive, Waiting for approval), ⋯ View and Edit.

### 18O.5 The template form
Notification Details: the type (its product, recipient, priority and advices show under it; a type that already has templates opens with them) and five method tiles. **The tick is the method's Active switch**; unticking keeps the wording; an amber dot means it changes on approval. A wording card per ticked method: Email and Print subject + rich text (Print adds Post / Hand), SMS plain text with characters and number of SMS, WhatsApp plain text, In-app title + up to 250 characters. Control Information: one effective date. One submit (`submitTemplateChange`) carries every changed method as Added, Changed, Turned off or Turned on. Errors are the document's.

### 18O.6 The live preview
A tab for **every** method, ticked or not; an unticked one shows starter wording with "Not sent by SMS yet". Desktop / Mobile for email, Send a test, and a link to Branding. The view page reads the same wording on the left; Edit works in place.

### 18O.6A Types (`NotifyTypePages.jsx`, `NotifyTypes.css`, `data/notifications/types.js`) — added 27 Nov 2026

Types are the notifications the bank sends: a code, a product, what each is about, who gets it, its priority, the advices attached and how it is sent. A type's wording is the template with the same code (`codeFor`). Every change goes to **Home › My Work** for approval (kind `TYPE`, "Notification type") and applies once approved. Until then the type shows a lock and the actions are off ("Waiting for approval"). A rejected new type is removed; a rejected change shows "Last change sent back: …".

**Sidebar:** **Types** (`Tags`) sits after Templates (`/notifications/types`, `/new`, `/:code`). Breadcrumbs read Home › Notifications › Types › CODE.

**List:**
- **Header:** "Notification Types" with the subtitle *Each notification the bank sends: its product, who gets it, its priority and the advices attached.* and a primary **New Type** button.
- **Toolbar:** search "Search by code, description, product or recipient", **Product** (the products in use, "CODE · name") and **Status** (Active, Inactive, Pending approval).
- **Table** (10 a page):
  - **S/N**
  - **Code** (bold)
  - **Description**
  - **Product** (code over name)
  - **Recipient** (Counterparty or Dealer, over "High priority · Ad hoc")
  - **How It's Sent**: channel chips for the methods used together; "then" and the fallbacks as muted chips; "Confirm in 24 h" in amber.
  - **Advices** (paperclip and count, or —)
  - **Status** (Active green, Inactive slate, Pending approval amber, a lock while a change waits)
  - **⋯** menu: **Edit** (the view with `?edit=1`), **How It's Sent** (the drawer), and **Deactivate** in red or **Activate**.
- Inactive rows are muted, and a row opens the view.

**How It's Sent** (right drawer, 540 px; title "How It's Sent", subtitle "CODE · description"):
- A blue sentence that follows the choices, e.g. "Send by Email and SMS; if they fail, Print. Must be confirmed within 24 h, else the Dealer is told. Not sent twice within 5 minutes."
- **Send By**: checkboxes for the five methods.
- **If They Fail, Try**: numbered chips in order, each with an ×, then dashed "+ Method" buttons for the methods left.
- Two-column selects:
  - **Counterparty (or Dealer) Must Confirm**: No / within 4, 24 or 48 h;
  - **If Not, Tell**: — / Dealer / Head of Treasury / Treasury Operations; off when "No";
  - **Don't Send the Same Notice Twice Within**: Off / 5 minutes / 1 hour / 1 day;
  - **Quiet Hours (9 PM – 7 AM)**: Urgent: send at any time / Hold until 7 AM.
- Footer: **Back** and **Submit for Approval**.

**Deactivate / Activate:** a modal with a Reason\* and Submit for Approval.

**New Type** (`FormLayout` two-column with the layout toggle). It opens filled in with MMPLIQADV · Placement liquidation advice · MMP · Deal · Counterparty · Medium · Ad hoc Yes · advice MMPCONF · tomorrow · Active.
- **Notification Details** (col 1):
  - **Code**\*: 3–14 capitals or digits, unique, upper-cased as typed.
  - **Description**\*.
  - **Product**\*: every deal product by reference prefix (MMP, FXS, BND, PMN, LND, RP, ZCB…), then the modules SET Settlement, LIM Limits, ACR Accrual Engine, MSG Messaging, WRK Business Process, SEC Sign-in, SVC Service and MKT Campaigns.
  - **Primary Object**\*: from the product. Deal products: Deal, Confirmation, Settlement, Maturity, Rollover, Coupon, Auction. Modules have their own, e.g. Limit / Breach. It is off until a product is chosen.
- **Recipient and Priority** (col 2): segmented **Recipient Category**\* (Counterparty / Dealer), **Priority**\* (High / Medium / Low) and **Ad hoc Generation**\* (Yes / No).
- **Attachment Advices** (full width): a short **Configured Advices** select (420 px; the product’s advices not yet attached), then **Add**. Added rows stack underneath; the table never pages. The table shows S/N · Advice Code · Advice Name · Advice Description · ⋯ Remove; when empty: "No advices · The message goes without attachments". Changing the product drops advices from another product.
- **Control Information**: **Effective Date**\* and **Status** (Active / Inactive).
- Footer: Cancel · **Submit for Approval**.

**View** (list left / record right):
- **Left:** the types (code over "description · status").
- **Hero:** `Tags` icon, code tag, description, "PRODUCT · name · object", status and priority pills. A pending strip links to the request.
- **Notification Details**: a four-column grid.
- **How It's Sent**: chips and the sentence, with a **Change** button that opens the drawer.
- **Attachment Advices** table.
- **Wording**: the template's methods and name · version, with **Open Template**. It warns in amber when a planned method has no wording; with no template it shows "No template yet".
- Then Activity and the **Deactivate / Activate** box at the bottom.
- **Edit** turns the three sections into the form in place (the code is read-only). The header then shows Cancel · Submit for Approval, and the change waits in My Work.

**Approval** (`/notifications/approvals/:id`, kind TYPE): the type as it will be, plus **What Changes** as old → **new** per field.

**Seed:** 20 types, one per template code plus FXSETADV, RPREPUR and LNDREPAY. CPSURVEY is inactive. The plans and advices match the templates' methods.

### 18O.7 Branding (`NotifyBrandingPages.jsx`, `NotifyBranding.css`; `/notifications/branding`) — replaced the Brand Kit 27 Nov 2026

Branding controls how the bank's messages look, set separately for **email, print and SMS**. Every email, letter and text preview in Notifications reads it (`brand.email`, `brand.print`, `brand.sms`; the old `/brand-kit` redirects here).

Any change goes to **Home › My Work** for approval (kind `BRAND_KIT`, labelled "Branding"; `saveBrandKit({ channel, [channel]: … })`) and applies once approved. While one waits:
- a lock strip names it;
- its card shows "Waiting for approval" (amber);
- every Edit is off.

The approval page shows **What Changes** (old → **new** per field) and **How It Will Look** (the sample, in the new branding).

**Branding page:** the header is "Branding" with the subtitle *How the bank's messages look, set separately for email, print and SMS.* Below it are three equal cards (Email `Mail` · Print `Printer` · SMS `MessageSquareText`). Each card has:
- the name and an "In use" pill;
- a small drawn thumbnail:
  - email: a colour line, the logo line and a coloured footer band;
  - letter: the name and date over a colour rule;
  - text: the sender ID over a bubble;
- details in this order:
  - **Email:** "Egora layout · Recommended" or "Our own layout", then "From <sender name>", then "n social links";
  - **Print:** "Egora letter · Recommended" or "Our own letterhead", then "A4, footer with address";
  - **SMS:** "Sender ID MERISTEM", then "Plain text, no logo";
  - on each, "Last changed <date> by <name>";
- **Edit** (primary) and **Preview** (outline).

**Preview** slides in from the right (a 720 px drawer, "<Channel>: what counterparties get now"). It shows the sample, a Deal confirmation advice with its type's advices attached. Email adds a Desktop / Mobile switch.

**Edit** (`/notifications/branding/email|print|sms`) is step by step:
- **Header:** "Edit <Channel> Branding" with "Step n of N: <step>".
- **Step bar:** one bar per step; done steps are lilac with ✓ and can be clicked, the current step is purple and bold.
- **Body:** the step's card on the left, and a sticky **Live Preview** on the right (Desktop / Mobile for email) that updates as you type.
- **Footer:** **Cancel** on the left; **Back** and **Continue** on the right, with **Submit for Approval** on the last step.
- A step's errors show after Continue.

The steps for each channel:
- **Email, Egora layout:**
  1. **Layout:** two radio cards.
     - Egora layout (Recommended): "Add the logo, colour, sender and footer…", Next: Brand · Sender · Footer and social · Review.
     - Our own layout (Advanced): "Upload the bank's own HTML email design…".
  2. **Brand:**
     - Bank Name\* and Team in the Header.
     - **Logo** and **Logo for Dark Backgrounds**: drop zones (PNG, SVG or JPG under 1 MB). An uploaded logo replaces the name; Remove clears it.
     - **Brand Colour**\*: a picker plus a Hex field, and a live "Aa" chip, e.g. "White text reads well on it (7.92:1)", red under 4.5:1.
  3. **Sender:** Sender Name\*, Sender Email\* and Reply-to Email.
  4. **Footer and Social:**
     - **Contact and Footer:** Address, Help Line (phone icon), Website (https:// prefix) and Footer Disclaimer (n/400).
     - **Social Media:** one row per link, with a mark in the brand colour, a Platform select (LinkedIn, X, Facebook, Instagram, YouTube, TikTok, WhatsApp), the https:// address, and ↑ ↓ and delete. A dashed **Add Social Link** row sits below.
  5. **Review.**
- **Email, our own layout:**
  1. Layout.
  2. **Upload and Check:**
     - A blue note: "The file must have **$(Message body)**… It can also use $(Subject), $(Details), $(Attachments)", with **Download a starter file**.
     - An .html drop zone (under 500 KB). After upload: file name and size, Replace, ✕.
     - The checks: Message body (fails without the token), Safe content (scripts removed), Image text, Secure links (https) and Size (102 KB).
     - The preview then renders the bank's file, sanitised, with the message in place of the tokens.
  3. Sender.
  4. **Test:** Send to, then **Send Test** ("Test sent to …").
  5. Review.
- **Print:**
  1. **Letter Style:**
     - Egora letter (Recommended): "The logo and a colour line at the top, the bank address at the bottom".
     - Our own letterhead (Advanced): "Upload the top of the bank's printed letterhead as an image".
  2. **Brand and Footer** (Egora letter): a dashed **Use the same as email** button (name, logo, colour, address, help line, website), Bank Name\*, Logo, Brand Colour\*, then **Footer Line**: Address, Help Line and Website.
     - With our own letterhead, this step is **Letterhead** instead: an image drop zone.
  3. Review.
- **SMS:**
  1. **Sender ID**\*: up to 11 capitals or digits, with an n/11 counter. The handset preview updates as you type.
  2. Review.

**Review** is a plain **summary of what was filled in**: one card per step, the values in the four-column fact grid (logos as images, colour as a swatch with its hex, social links with their marks), and a **Change** button that jumps back to that step. Submit for Approval returns to Branding with a toast. An email change also sets `palette.primary`, which the design checks read.

**What the previews show:**
- **Email:** From, To and subject (and the time); a 4 px brand-colour line; the header (logo or a coloured initial square with the name, and the team on the right); the banner; a tinted label chip with the template name; the message; the **attachments**, as dashed rows with a red file icon (the type's advices); then a footer in the brand colour (white logo or initial and name, social marks, "address · help line · website", disclaimer, and unsubscribe for campaigns).
- **Letter:** the logo and date over a colour rule (or the bank's letterhead image); then the recipient and stamp, subject, body and signatory; "Enclosed: …"; and a grey band "name · address · help line · website".
- **SMS:** the handset shows the sender ID.

### 18O.8 Schedules and Reminders (`NotifyReminderPages.jsx`; `/notifications/schedules`, `/schedules/new`) — 30 Nov 2026
Two hugging tabs (`deal-tabs tabs-hug`): **Reminders** and **Schedules**. Reminders: search; Milestone, State and When filters; one row per reminder (Reference, Milestone, Offset, Send Day with "moved from Sun", State, Result); ⋯ View Deal, Change Date, Close Deal. The deal opens from the right (Open / Closed, previous date, a timeline of its reminders with who each goes to, View in Message Log on the sent ones). **Change Date** previews the new reminders; sent ones stay, unsent ones are worked out again. **Close Deal** cancels the unsent ones. Both apply at once. Send days move to a business day from Configuration › Calendars (`NG`); the time is the contact's preferred time. Schedules: three seeded (Placement maturity −30 −14 −7 WhatsApp and Email; Promissory note maturity −14 −7 −1 Email; Repo repurchase −30 −14 Email); Edit is a drawer; New Schedule is a two-column form with "What This Schedule Does". Both go to My Work (`SCHEDULE`).

### 18O.9 Campaigns (`NotifyCampaignDesk.jsx`; `/notifications/campaigns`, `/new`, `/:id`, `/:id/edit`) — 30 Nov 2026
Email only, no marketing consent. The list: two rule cards, four figures (Contacts 248, Reachable 238, Uploaded 40, Unsubscribed · on hold 7 · 3), the table (Campaign, Kind, Status, Sent, Opened, Clicked, Converted, Uplift vs Control; ⋯ View, Preview, Edit while Draft or Declined) and an example journey. The form: 1 Campaign · 2 Audience (audience, Segment / Sector / Branch / Product narrowing that really changes the reach, uploaded list with attestation) · 3 Message (subject, subject B with test share, rich text with a count, button, unsubscribe line) · 4 Sending; beside it the live email (A / B) and a summary; **Save Draft**. A promotion may not call itself an advice, reminder or notice. The campaign page: Preview, Edit, Send a Test, Submit for Approval (only when every Readiness line is ticked), Send Now (Demo) once Scheduled; Readiness, Approvals (Compliance, Head of Treasury), Message, Audience and Reach, Sending, Recipients. Changing the message clears the test. Draft → Waiting for approval → Scheduled → Sent, or Declined.

### 18O.10 Adhoc Messages (`NotifyDeskPages.jsx`; `/notifications/adhoc`, `/adhoc/new`) — 30 Nov 2026
Sent by hand for one deal; no approval. The list shows adhoc sends only. The form: type (active, adhoc), deal (of the type's product), one delivery method (those with active wording), send to (from the contact, editable), advices, subject, message; a live preview beside it; **Send**. From this list a failed message offers Resend and Change recipient and resend, a delivered one Send again (a reason is asked), a printed one Print again, a waiting one nothing.

### 18O.11 Non-Product Templates (`NotifyNonProductPages.jsx`; `/notifications/non-product`, `/new`, `/:id`) — 30 Nov 2026
Password reset, New user, User locked, Password about to expire, End of day finished, Rates uploaded; one method each, user and branch fields only, live preview. New, Edit, Activate and Deactivate go to My Work (`NONPRODUCT`).

### 18O.12 Approvals and in-app messages — 30 Nov 2026
Every set-up change, schedule, campaign and bulk resend is a task in My Work: **Claim task** → tick "The details are correct" → **Approve**, **Return to maker** or **Reject** (a reason for the last two), each in a dialog. The submitter sees "You submitted this change, so you can't approve it." The top-bar bell opens the user's in-app messages from the right (`InAppDrawer.jsx`): opening one shows it as sent and marks it read; **Mark All Read** clears the count.

## 18P. Configuration → Calendars

Built 30 Nov 2026 from **CALENDARS.md** (KCH-DES-CAL-001), in Egora's design and with no extra content. The document's sections 5–14 are the functional spec; this section says where Egora puts things and where it differs. Code: `data/calendars/{config,engine,seed,store}.js`, `components/CalendarBits.jsx`, `pages/FoCalendarsPage.jsx` (the seven pages, `section` prop), `FoCalendarPage.jsx` (one calendar), `FoCalendarForms.jsx` (every form), `FoCalendarApprovalPage.jsx`, `FoCalendars.css` (prefix `fcl-`), `hooks/useFoCalendarCrumbs.js`. It is separate from Static Data › Holiday Calendar (§15), which legal entities and trading books still use.

**Menu:** Configuration › Calendars is a fold-out of seven pages (`CAL_SECTIONS` in `data/calendars/config.js`), one per sub-menu entry, with **no tabs across the top**: All Calendars (`/configuration/calendars/all`; the base redirects there), Holidays (`/holidays`), Cut-offs (`/cut-offs`), Places (`/places`), Dates and Periods (`/dates-and-periods`, headed "Business Date & Periods"), Date Checker (`/date-checker`), Change History (`/change-history`). A calendar's own pages highlight All Calendars; period and policy forms highlight Dates and Periods. Front Office Tools was taken off Configuration the same day.

**Routes** (under the Calendars base): the seven pages above (`/dates-and-periods?area=date|rolls|periods|policies`); `/add`; `/view/:code` (`?area=details|year|holidays|rules|history`), `/view/:code/edit|retire|load`, `/view/:code/rules/add`, `/view/:code/rules/:id` (`?end=1` = End rule); `/holidays/declare|import`, `/holidays/:id/confirm|withdraw`; `/cut-offs/add`, `/cut-offs/:id/change|override`; `/places/add`, `/places/:id/change`; `/periods/:id/lock`; `/policies/:id/change`; `/approvals/:ref`.

### 18P.1 The seven pages
- **Header:** the page's name, with its main buttons on the right: Add calendar (beside the calendar version and publish time), Import from feed and Declare holiday, Add cut-off, Add place.
- The business date strip and Needs Attention are on **All Calendars** only.
- **Business date strip:** four cells in one bordered card: Business date · Last date roll · EOD starts · Tomorrow. The business date is fixed at 10 Nov 2026 (`BUSINESS_DATE`).
- **Needs Attention:** one closed line (amber icon, count pill, a short phrase per item, View ⌄) that opens into a list: grey icon, title and detail, amber pill, action with a chevron; the whole row is the button. Stays open when coming back from a row's page; closes after leaving Calendars; absent when empty.
- Each page is one Panel: a TableToolbar and DataTable with ⋯ row menus (Dates and Periods has the deal view page's tab track, `Panel.deal-tabs.fcl-track` + `Tabs`, hugging its labels rather than full width: Business Date · Date Rolls · Periods · Bank Policies; each tab's content is a Panel below it). View opens a 520 px drawer (`ViewPanel`: tags, hero, note, the facts as a **`KvTable`** two-column label / value table (§6.3, 9 Dec 2026 — was a grid of boxes), change history, actions; a Change History record groups its table as **The change** — Calendar as code chips, Before, After · **Why** — Reason, Impact report as a code chip · **Who and when** — Asked by, Approved / Rejected by, When, Note); Calendars rows open the calendar page.
- **Date Checker** (redone 30 Nov 2026, replacing the example pills and fill-in sentence): seven question cards in a row (`fcl-qs`, icon over plain words: When will a payment settle? · Is it a business day? · Move a date off a closed day · Add business days · Count business days · Does an LC expiry move? · When does a deadline end?). Picking one opens it filled with an example. Below: the question's labelled fields on the left; on the right the answer panel (green, red for no, amber when it cannot be worked out) with a caption and large result ("The payment settles on / Thu 12 Nov 2026"), a **day strip** (open days white, closed days hatched with the holiday's name in red, the dates that matter outlined purple: Sent, Settles…; more than seven days shorten to "n more days"), **Why**, then calendar version and business date.

### 18P.2 One calendar
Calendars list on the left (`country-split`), then hero, the amber below-18-months banner with its fix, and the five areas as tabs: Calendar Details (a `KvTable`, 9 Dec 2026: **Calendar** — Calendar ID as a code chip, Type, Weekend, Time zone, Banking hours when set; **Holidays** — Holidays loaded to *date · n months ahead*, Includes or Made of as code chips; **Where it is used** — Used by as chips, Part of as code chips), Year View (twelve months; holiday red, provisional dashed amber, half-day blue, force majeure near-black, weekend grey, business date ringed; picking a day says why and offers **Declare a holiday on this day** when open), Holidays, Holiday Rules (inherited rules are view only), Change History. Actions: Load *year*, Declare holiday, ⋯ (Edit, Load holidays for a year, Retire).

### 18P.3 Forms and approval
Every form is a two-column FormLayout, opens filled with the document's prefilled example (no Manual / Prefilled switch), shows the document's error messages after Submit, and Cancel / Back return to where it was opened (`location.state.from`). Calendars are ticked as chips (`fcl-tick`). Declare, Confirm and Withdraw show the **Impact Preview** in the second column; rule forms show **What it makes**. Submitting creates `CAL-CHG-nnnn` in Home › My Work ("Setup change · …"). The approval page: Claim task → tick "The details are correct" → Approve, Return to maker or Reject (reason required for the last two), each confirmed in a dialog. The submitter cannot decide it. Import from feed is the only change without approval.

### 18P.4 Where it differs from the document
Faults listed in the document's section 16 that were not copied:
- cut-off times are dated, so a change keeps the old time (G1);
- confirming on another date moves the holiday (G2);
- a market window keeps its closing time (G3);
- editing a rule keeps its half-day (G4);
- `NG-LA` includes `NG` (G5) and `DEUTDEFF` includes `EUR` (G6);
- the place form offers every calendar it can suggest (G7);
- GB has its full rules, and the CNY feed covers 2028 (G8);
- upcoming closures include inherited ones (G9);
- an override beats the year-end time on its day (G10), and clocks are converted (G11);
- Return to maker closes the request everywhere (G21);
- approvals apply at once (G22);
- changes to several calendars show in each one's history (G25), and impact references do not repeat (G26).

Still as in the document: policies are text only, one approval even when retroactive, and nothing outside Calendars reads these dates.

## 18S. Audit

Built 30 Nov 2026 from **AUDIT.md**, in Egora terms. Letter of credit → deal (`FXF2026/0000014`, an Outright Forward for Lafarge Africa Plc), customer → counterparty, tariff → charge (`FX_COMM`), Form M rules → the Deal validation rule package, MT700 → MT300, Internal Audit → Grace Williams, Trade Operations → Treasury Operations. View only for business records.

### 18S.1 Files

| File | Holds |
|---|---|
| `data/audit/config.js` | paths, classes, flags, tones, declared actions (51), saved queries, dates, SHA-256 |
| `data/audit/seed.js` | the 87 events (3–7 Nov 2026): the first 32 (AE-0001–0032) are the AUDIT.md story; AE-0033 onwards fill every record's timeline (Screening decisions 17, Lafarge, Nestle, both users and the 03 Nov End of Day run 8 each, FX_COMM 6, Deal validation 5) without new flags. Flag states, finding AUD-F-0007, the demo tamper |
| `data/audit/store.js` | seals and `verify`, records, actors, register, batch run, coverage, day seals, as-of, `eodBlockedByAudit`, the actions (`audit.*`), CSV exports |
| `config/audit.js`, `hooks/useAuditCrumbs.js` | the twelve sidebar entries with their ⓘ text; breadcrumbs |
| `components/AuditBits.jsx` | tags, `AuditDesk` (every page is wrapped in it: it opens the event panel, Raise Finding, and the reason pop-ups), event panel, finding form and panel |
| `pages/AuditPages.jsx`, `pages/AuditMorePages.jsx`, `AuditPages.css` (prefix `adt-`) | the pages |
| `components/SignedExport.jsx`, `SignedExport.css` (prefix `sx-`, builds on `.doc-paper`) | the signed export: `buildExport` (body + SHA-256 document hash), the paper, the pop-up |

### 18S.2 Routes

`/audit` → `/audit/overview`; `/explorer` (`?q&type&module&date&result`), `/entity-trail`, `/entity-trail/:ref` (encoded), `/trace?id=`, `/actors?actor=`, `/controls?show=overrides`, `/ledger`, `/batch`, `/integrity`, `/integrity/:id` (Changed Event), `/coverage`, `/exports`, `/findings?open=`, `/findings/new?event=`.

### 18S.3 Rules

- **Seals:** each event's fixed text form (without its flag) is hashed with the seal before it. `verify` compares every event with its seal **and its place**, so a changed, deleted or moved event is found. `changedFields` shows recorded against stored, including who, when and evidence.
- **End of Day:** Operation › Processing Cycle. Start EOD, and the start with warnings, both check the trail at that moment (Audit need not have been opened): a red notice and a disabled button until Integrity › Clear End of Day, which is valid for that exact set of events. `startRun` refuses too.
- **Flags:** Unknown outcome becomes Breached limit after 4 hours, worked out live. Needs Attention leaves out changed events.
- **Findings:** Waiting for explanation → Explained → Fix agreed → Closed; only the raiser closes. Due and Fix By start 14 days ahead and cannot be in the past; errors show under the fields. Choosing another linked event refills every field.
- **Recorded under the signed-in user:** show hidden values, review, findings, holds, clear EOD, Tell IT, exports, verify.
- **Signed export** (Exports and Reports › Generate Signed Export): opens a pop-up (`Modal` xl, titled "Signed export · <ref>") with the export as paper, in the deal-document paper style: letterhead (tenant, "Audit · Signed record export", Ref `EXP/yyyymmdd/nnnn`, date), a green **SIGNED · SEALS VERIFIED** stamp (red **NOT INTACT · SEAL BROKEN** when one of the record's events is changed), title **AUDIT TRAIL EXPORT** relating to the record, an **Export details** box (Tenant, Entity, Generated by name · role, Events, Period, Day anchors), an **Events** table (S/N, When, Who + role, What happened, Seal first 10 characters), a **Signature** box (Document hash SHA-256, Chain anchor = the last event's seal, Day anchors, Verify at), and a footer with the generator and the Egora Export Service signature. The paper scrolls inside the pop-up; footer **Close** and **Download PDF + JSON** (the paper as a standalone page, the app has no PDF library, plus the JSON). Generating records an event; no toast.
- **Flagged-event rows** (amber cards above Activity, e.g. Actor Activity): their buttons (View Finding, Mark Reviewed, Raise Finding) are small outline buttons, 28px high, 12px text, 6px apart.
- **Transaction Trace** hops use the Entity Trail timeline (`.adt-line`, day headings), slimmer: time, actor icon (28px), what happened (with any flag tag beside it), one grey line "who · module · action code · class", the wait line when there is one, then a **progress bar** (180px, 6px track, purple fill with an end dot up to where the hop falls between the first and last hop; red for an unconfirmed outcome) and, on the right, **Hop n** over the time since the hop before (`+17 min`, first is **Start**).
- **Hidden values** (amounts, limits, fees) show as `••••••` everywhere, including Changed Event and its evidence file.
- **Worked out from the events:** Control Register, Coverage Register (28 of 51 seen), Batch Audit, Actor sessions and source IPs.
- **Not connected yet:** modules do not write events, the signed export is not stored by a server (it downloads in the browser), a legal hold has no archive to stop, findings notify no one, the access check is off.


## 18T. Configuration → Products

> **As built in this project (30 Nov 2026).** Built from the Products module document below, in this app's components and tokens. Differences: every record kind runs on one shared engine. **Since 2 Dec 2026** the product types are consolidated into **All Products** (one table, one New Product form, §18T.2); Charges and Cash Flow sit directly under Configuration. **Files:** `src/data/products/` (`core.js` field language, bank policy, store, lifecycle; `refs.js` reference records; one file per kind: `fx`, `mm`, `repo`, `charges`, `collateral`, `debt`; `readiness.js` the Configuration Summary checks; `link.js` the deal screens; `index.js` all kinds and the My Work tasks), `src/pages/ProductRoutes.jsx` (addresses, Collateral and Debt pages), `ProductPages.jsx` (list, form, view), `ProductSimPages.jsx` (simulation, summary), `Products.css`, and `src/components/` `SetupLayout`, `ProductFields`, `RecordTabs`, `ReadinessPanel`, `RunProgress`; `src/utils/overviewPdf.js`; `src/hooks/useProductCrumbs.js`. File names in the text below are the document's own; the list above is where things live here. Edit opens the form in place of the view (`?edit=1`); `/:id/edit` forwards to it. Deal screens read products through the `PRODUCT_LISTS`, `PRODUCT_FINDERS` and `PRODUCT_LINK` registries in `config/dealProducts.js`, filled by `link.js` when it loads (no import cycle).

### 18T.1 What the Products submodule is

Configuration › Products is where the bank defines **what can be traded and on what terms**. Each product is set up once, tested, checked for readiness, approved by a second person and only then offered on the deal screens in Operation › Deals.

**Consolidated 2 Dec 2026; split 3 Dec 2026.** Products holds one page, **All Products**. Collateral Management and Debt Instruments (3 Dec 2026), Charges and Cash Flow (2 Dec 2026) are their own entries directly under Configuration, in the order Products · Collateral Management · Debt Instruments · Charges · Cash Flow. They still run on the same product engine:

| Page | What it defines | Used by |
|---|---|---|
| **All Products** | Every product of the four **Product Types** in one table, and one **New Product** form: **Foreign Exchange** (FX products of the bank's FX Types: Spot, Outright Forward, FX Swap, NDF, NDS), **Repurchase** (classic and buy/sell-back repos, term or open), **Debt Products** (bond, treasury bill, commercial paper, promissory note) and **Money Market** (term, call, secured and non-interest placements and takings) | The deal screens of each family |
| **Collateral Management** | Collateral agreements per counterparty, haircut schedules, bank policy defaults and a configuration summary | Secured Money Market and Repo products and deals |
| **Debt Instruments** | The **instruments** (issues, by ISIN) built on the debt products | Bond, T-bill and promissory note deal screens |

Each product type keeps everything it had: its own steps, fields, bank policy, rules, simulation, Configuration Summary, readiness, approval and its records' addresses. All Products only lists them together and starts the form.

Directly under Configuration (not Products):

* **Charges** (`/configuration/charges`): fees, charges, commissions and taxes on deals, on the same engine as before (list, New, view, simulation, summary, approval). By its own BRD it is a shared service rather than a product.
* **Cash Flow** (`/configuration/cash-flow`): the cash flow templates, §18U (rebuilt 10 Dec 2026). A template attaches products; products themselves have no template field.

---

### 18T.2 Navigation, routes and breadcrumbs

#### 18T.2.1 Menu

Configuration › **Products** (`Package` icon) is a **plain link** to `/configuration/products`, which opens **All Products** (`/configuration/products/all`); one page needs no fold-out. `PRODUCTS_SECTIONS` in `config/navigation.js` keeps All Products and the four product types' own addresses (`hidden: true`, `under: 'all'`), so their records light up Products in the sidebar and read "… › Products › All Products › <code>" in the breadcrumbs. Then, as direct links under Configuration: **Collateral Management** (`ShieldCheck`, `/configuration/collateral-management`), **Debt Instruments** (`Landmark`, `/configuration/debt-instruments`), **Charges** (`Receipt`) and **Cash Flow** (`Waves`). Their routes are `CollateralRoutes`, `DebtRoutes` and `ChargeRoutes` in `pages/ProductRoutes.jsx`; the old `/configuration/products/collateral-management/*` and `/configuration/products/debt-instruments/*` addresses redirect to the same page at the new address, keeping the rest of the path and the query.

#### 18T.2.2 All Products (`AllProductsPage` in `pages/AllProductsPages.jsx`; the types are `PRODUCT_FAMILIES` in `data/products/catalog.js`)

* **Page:** title *All Products*; one panel with the table toolbar (search "Search name, code or subtype"; **Product Type** filter: All Products · Foreign Exchange · Repurchase · Debt Products · Money Market, kept in `?type=fx|repo|debtProduct|mm`; **+ New Product** at the top right) and the table, 10 a page. **Going back always lands on the plain table** (8 Dec 2026): Back, Cancel and the breadcrumb from any product form or view go to `/configuration/products/all` with no category filter (`listTo: allProductsPath()`); the filter is set only by the user picking it. **Rows are mixed, not grouped** (8 Dec 2026): one product from each category in turn (FX, Repurchase, Debt, Money Market, then round again; a category that runs out drops out), so the first page shows every category; a column sort still reorders them.
* **Columns:** S/N · Product Type · Product Subtype · Name (bold) · Effective From · Version · Status · Actions (⋯ View, Edit). Product Subtype is the record's own subtype field as its form shows it (`subtypeOf`): FX the FX Type's name (Static Data › Domain Data › FX Type: Spot, Outright Forward, FX Swap, Non-Deliverable Forward (NDF), Non-Deliverable Swap (NDS)); Repurchase Classic repo or Buy/sell-back; Debt Products Bond, Treasury bill, Commercial paper or Promissory note; Money Market Term, Call, Secured, Mudarabah, Wakalah or Commodity murabaha. A row opens the record's view.
* **Sample data:** 30 products: 8 FX, 6 Repurchase, 4 Debt Products and 12 Money Market, in every status.

#### 18T.2.3 New Product (`/configuration/products/all/new`, `AllProductsNewPage`)

> **Since 7 Dec 2026** **+ New Product ▾** on All Products opens a menu of the product categories (`NewProductMenu`, from Domain Data › Product Category); the one picked opens its form at `/all/new?type=<key>` (no type → back to All Products). On the title line, after *New Product* and its *Draft* pill, the category in use shows as a **chip** (`ProductForm`'s `badge` prop; `.prd-category` in `Products.css`: 24px high, the category's icon + name, 13px semibold purple-700 text on purple-50 with a purple-200 stroke, fully rounded). The footer of every form on the product engine (all four product categories, Charges, Collateral, Debt Instruments) reads **Cancel · Save as draft · Submit** (Submit for approval in the classic flow) while creating, and while a Draft or Rejected record is edited: Save as draft needs only the code and name, and what is filled in must be right. **Change category ▾** (top right) swaps to another category, asking first if anything was changed. The points below describe the earlier type dropdown.

* The first step is always **General**, and its first field is **Product Type** (a dropdown: Foreign Exchange · Repurchase · Debt Products · Money Market). It opens with **Foreign Exchange** selected, so all of FX's steps and fields show at once.
* Choosing a type loads that type's own form (`ProductForm` with `lead` = the dropdown and title *New Product*): its steps in the Setup menu, its fields (the subtype field reads **Product Subtype** and offers that type's subtypes), its bank policy, rules, Back · Next and Submit. Changing the type starts that type's form afresh. The choice is kept in `?type=`, so `/all/new?type=mm` opens Money Market directly; Tab once fills the type's sample, as before.
* Each type's own form shows **Product Type** first as a read-only field (`productTypeField` in `core.js`), so Edit and the view page show it too; on New Product the dropdown takes its place.
* Saving opens the new record's view at its type's address; Cancel and Back return to All Products.

#### 18T.2.4 Routes (under `/configuration/products` unless shown)

| Record | List | New | View (Edit in place with `?edit=1`) | Old edit address | Simulation | Summary |
|---|---|---|---|---|---|---|
| FX | `/all?type=fx` (`/fx` redirects) | `/all/new?type=fx` (`/fx/new` redirects) | `/fx/:id` | `/fx/:id/edit` → `?edit=1` | `/fx/:id/simulation` | `/fx/:id/summary` |
| Money Market | `/all?type=mm` | `/all/new?type=mm` | `/money-market-placement/:id` | `…/:id/edit` | `…/:id/simulation` | `…/:id/summary` |
| Repurchase | `/all?type=repo` | `/all/new?type=repo` | `/repo/:id` | `/repo/:id/edit` | `/repo/:id/simulation` | `/repo/:id/summary` |
| Debt product | `/all?type=debtProduct` | `/all/new?type=debtProduct` | `/debt-products/:id` (old `/debt-instruments/products/:id` redirects) | `…/:id/edit` | — | — |
| Debt instrument | `/configuration/debt-instruments` (`?product=` pre-filters) | `…/instruments/new` | `…/instruments/:id` | `…/instruments/:id/edit` | — | — |
| Collateral agreement | `/configuration/collateral-management` (tab Agreements) | `…/agreements/new` | `…/agreements/:id` | `…/agreements/:id/edit` | — | Configuration Summary tab |
| Haircut schedule | `/collateral-management?tab=schedules` | `…/schedules/new` | `…/schedules/:id` | `…/schedules/:id/edit` | — | — |
| Charge | `/configuration/charges` | `/configuration/charges/new` | `/configuration/charges/:id` | `…/:id/edit` | `…/:id/simulation` | `…/:id/summary` |

Old addresses `/configuration/products/charges/*` open Configuration › Charges, and `/configuration/products/cashflow-engine` opens Configuration › Cash Flow.

#### 18T.2.5 Breadcrumbs

`Home › Configuration › Products › <page> › <record>`; a product type's records read `… › Products › All Products › <code>`, and New Product `… › All Products › New Product`. Charges: `Home › Configuration › Charges › <charge>`. "Configuration" is never a link.

---

### 18T.3 The product lifecycle (shared by every product)

#### 18T.3.1 Two flows

**FX, Money Market, Repo and Charges** use the save-then-summary flow:

1. **Create and Save.** The form has one button, **Save**. It never sends anything for approval. A new record is saved as a **Draft**.
2. **Simulate.** Run a sample deal against the product (§12). A run with no failed check is stamped on the product.
3. **Configuration Summary.** Check the readiness list, record the required sign-offs, and **Submit for approval**. Submit exists only on this page and stays disabled, with its reason, until every readiness item is done (§13).
4. **Approve.** A second user approves it (§14). It becomes **Active** from its Effective From date.
5. **Change a live product.** Saving an edit to a live product does not touch the approved version: the change is held on the record (`change`). The view shows a warning callout *Changes saved, not yet submitted* with **Discard** and **Open summary**, the list shows the status *Unsubmitted changes*, and deals keep using the approved version. The change goes through Simulate → Summary → Submit → Approve like a new product.
6. **Stamps follow the settings.** A simulation or a sign-off counts only for the exact configuration it was given on (`configOf(p)` and `configKey(v)`). Any saved change asks for them again.
7. **Retire / Deactivate.** Takes the product off the deal screens (second user approves). Deals already booked keep it.
8. **Recycle.** Only a **draft** can be recycled (removed). A product that was ever live is retired, never recycled.

**Debt products, Debt instruments, Collateral agreements and Haircut schedules** use the classic flow: the form has **Cancel · Save as draft · Submit for approval**, a draft can also be submitted from its view page, and there is no simulation or configuration-summary step for them.

#### 18T.3.2 Statuses

| Status | Meaning |
|---|---|
| Draft | Saved, never submitted. Editable, can be recycled. |
| Pending approval | Waiting for a second user (create, change, retirement or deactivation). |
| Active | Approved and in force from Effective From. |
| Unsubmitted changes | (List only.) An Active product with a saved change not yet submitted. |
| Inactive | Retired or deactivated. Off the deal screens; existing deals keep it. |
| Rejected | Sent back by the approver; fixed and resubmitted in place. |
| Expired | (Collateral agreements.) Past the review date. |

#### 18T.3.3 IDs and codes

* Products: `PRD-000nnn` (FX 3xx, Money Market 2xx, Debt 4xx, Repo 5xx). The **Product Code** (e.g. `FX_FWD_CORP`) is the business key: capitals, digits and underscores, unique per family.
* Charges: prefix by rule type — `FEE-`, `CHG-`, `COM-`, `TAX-` — plus six digits.
* Collateral agreements `COL-AGR-000nnn`; haircut schedules `HCS-000nnn`; debt instruments `DI-000nnnn`.
* Code locks: FX Product Code locks once a deal has been booked on it (FXC-001); Debt Product Code locks after approval; Charges Rule Type locks after approval.

---

### 18T.4 Shared screens, components and behaviours

#### 18T.4.1 List pages

Every product page starts with a list (`DataTable`) with search, filters, a **New** button and a row menu. Rows open the record's view page.

> **2 Dec 2026:** Foreign Exchange, Repurchase, Money Market and Debt Products no longer have list pages of their own; they are listed together in **All Products** (§18T.2.2). Their rows below describe the columns each type still keeps in its definition (used by the record view's side list and search). Charges' list is at Configuration › Charges; Debt Instruments lists only instruments, with no tabs.

| Page | Columns | Filters |
|---|---|---|
| Foreign Exchange | S/N, ID, Code, Name, FX Type, Effective from, Version, Status | FX Type, Status |
| Money Market Placement | ID, Code, Name, Type, Direction, Regime, Currencies, Version, Status | Type, Direction, Regime, Status |
| Repo and Reverse Repo | ID, Code, Name, Type, Direction, Maturity, Currencies, Version, Status | Type, Direction, Maturity, Status |
| Charges (Charge Catalogue) | Definition, Charge Type, Name, Rule Type, Direction, Trigger, Products, Counterparty, Precedence, Version, Status | Rule Type, Direction, Status |
| Collateral › Agreements | Agreement, Name, Scope, Type, Counterparty, Directions, Margin, Review date, Status | Scope, Type, Status |
| Collateral › Eligibility and Haircut | Schedule, Name, Version, Effective From, Haircut Applies To, Eligible, Agreements, Status | — |
| Debt › Debt Products | ID, Code, Name, Type, Coupon allowed, Trading books, Instruments, Effective from, Version, Status | Type, Status |
| Debt › Debt Instruments | Instrument, Name, ISIN, Product, Interest basis, Currency, Issue date, Maturity, Status | Product, Interest Basis, Status |

#### 18T.4.2 View pages (record pages)

Layout, the same on all eight record types (FX, Money Market, Repo, Debt product, Debt instrument, Charge, Collateral agreement, Haircut schedule):

* **Master/detail:** a searchable mini-list of the page's records on the left, the record on the right.
* **Page header:** back arrow, title with a **+** to create a new record, and the actions (§4.3).
* **Approval banner** (`ApprovalBanner`) when a change is pending: Approve / Reject for another user; *You can't approve your own change* for the maker.
* **Unsubmitted-change callout** (FX, Money Market, Repo, Charges): *Changes saved, not yet submitted* · Discard · Open summary. "This page shows the approved version."
* **Hero** (`RecordHero`): icon, code tag, name, a subtitle (e.g. *Outright forward · Deliverable · Conventional*), status.
* **Fact cards** (`FactCards`): four facts, e.g. Currency pairs · Effective from · Version and deal count · Last updated.
* **Readiness** where the record has it: the Debt product view shows its readiness list in a folding `ReadinessPanel` (§4.6).
* **Record tabs** (`RecordTabs`, §4.4) with the whole record, area by area.
* **Activity** lives in the side panel (`RecordActivity`), not in the page body.
* **Recycle this draft** strip at the bottom, for drafts only.

#### 18T.4.3 Header actions: one main button and a menu

**Edit** (purple, primary) is the only button. Everything else is in a **More ▾** menu (`Menu`, neutral small button, styled like the deal page's *Manage service*):

| Page | Menu items (in order) |
|---|---|
| FX | Simulate · Configuration summary · Export PDF · Deactivate |
| Money Market | Simulate · Configuration summary · Export PDF · Retire |
| Repo | Simulate · Configuration summary · Export PDF · Retire |
| Charges | Simulate · Configuration summary · Export PDF · Retire |
| Debt product | Submit for approval (drafts) · Export PDF · Deactivate |
| Debt instrument | Submit for approval (drafts) · Export PDF · Deactivate |
| Collateral agreement | Submit for approval (drafts) · Retire |
| Haircut schedule | Submit for approval (drafts) · Retire |

* Retire / Deactivate sits last, in red, under a divider.
* Each item keeps its own rule for when it shows (e.g. Retire only on Active or Pending records) and when it is disabled, with the reason as its tooltip (e.g. *A change is waiting for approval*; the readiness reason on Submit).
* When every item is hidden for a record (e.g. a pending collateral agreement), the More button does not show; only Edit.
* **Edit** is disabled while a change is pending approval. Edit opens the form **in place** on the view page (`?edit=1`); Cancel and the back arrow return to the record.

#### 18T.4.4 Record tabs (view-page body)

`components/RecordTabs.jsx` lays out the record like the deal view page:

* A segmented **tab track** (`.deal-tabs tabs-hug`, as wide as its labels, not the full page) across the top: one tab per area of the record, the same areas as its form (e.g. FX: General · Pricing and Margin · Trading Rules · Settlement and Confirmation · Accounting · Lifecycle).
* Under it, each section is a card that opens and closes (`AccordionCard` / `AccordionSection`):
* **No icon on the section headers (14 Dec 2026, app-wide):** `AccordionCard` no longer draws the pastel icon tile; the header is the title, the one-line summary and the chevron. `icon` / `tone` props are still accepted and ignored, so the icon names listed elsewhere in this file are historical. Summary cards (FactCards, tiles) keep their icons.
  * an **icon and colour** picked from the section title (pricing → percent, settlement → arrows, accounting → calculator, collateral → shield, dates → calendar, rules → list, documents → file…),
  * the **title**,
  * a **closed line** showing the section's first two values (e.g. *FMDQ · Mid*); tables show their row count (*5 rows*),
  * the **first card of each tab starts open**.
* **Only one of something, no chrome for choosing (1 Dec 2026):** a record with a single area shows **no tab track**, and a tab with a single section shows it as a plain open card (icon, title, closed-line text as a subtitle) with **no chevron and no fold** (`AccordionCard fixed`).
* **How a section's fields show (14 Dec 2026, every product view page):**
  * **Boxes** (`s.as = 'tiles'`) for **Scope**, **Dates and Tenor** / **Dates**, and **Settlement…** (e.g. Settlement and Confirmation). The boxes share one row (as many columns as fields, up to four; they wrap below 1100px). Each box is **neutral**: a soft grey fill (surface-2), a thin line-2 border, a 12px radius, **no coloured side line and no tone** (the user dislikes both), an uppercase grey label and a 15px semibold dark value. A comma list shows as small white chips (Currency Pairs: USD/NGN · EUR/USD · GBP/USD), and an empty value reads a muted *Not set*.
  * A **two-column table** (`s.as = 'table'`, the shared `KvTable`, label | value) for every other section of fields: Product, Pricing, Interest, Trading Rules, Lifecycle…. **Additional Information** turns into the same table once it holds attributes; empty, it reads *None set.*
  * Tables of rows (Per-Currency Settings, Instruments…) keep their own columns.
  * `ProductViewPage` sets `as` by section title (`TILE_SECTIONS`); other RecordTabs users keep the faint-box grid.
* Extra tabs: Debt products add **Instruments** (the issues built on it, clickable); Haircut schedules have **Schedule** and **Used by Agreements**.
* Content comes from each product's overview builder (`fxProductOverview`, `productOverview` for MM/Repo/Debt, `chargeOverview`, `agreementOverview`, `instrumentOverview`), which also feeds Export PDF.

#### 18T.4.5 Create and edit forms (`SetupLayout`)

All product forms use the deal form's layout (`components/SetupLayout.jsx`):

* **Stacked layout (15 Dec 2026, from the Import Letter of Credit reference): a "Form sections" panel** instead of the Setup menu (`FormSections` in `SetupLayout.jsx`, also used by the deal form; `.fs-panel` in `DealPages.css`). A 280px white card (1px `--line-2`, radius 14, padding 16, sticky): **FORM SECTIONS** (11.5px uppercase bold), *N of M sections completed* with the share of required fields filled in as a bold purple % on the right, a 6px purple bar; then one bordered card line per step (radius 10, min 44px): its number *01* (muted) and name (13px semibold), and on the right a green ✓ circle when its required fields are all filled in, otherwise *done/total* (red with an error; *Optional* when nothing is required — nothing on family deals). The current step is tinted purple-50 with a purple stroke and a 3px purple edge. Greyed-out steps fade and carry no number. The card on the right opens with the step's name (§6.5).
* **Two-column layout: the "Setup" menu** (unchanged), one line per area/tab, with its count of required fields filled of all (e.g. *3/5*). The count turns green when complete and red when the area has an error. Areas with no required fields show *Optional*. Areas that do not apply to the chosen type are greyed out with a tooltip (e.g. Collateral on a non-secured MM product).
* **A gauge** under the menu: *N of M required filled in*, with a progress bar. A field counts as required when blanking it fails validation (`utils/setupProgress.js`).
* **Right: the form**, in a balanced two-column layout (toggle for the stacked layout), with `FormSection`s; table sections use `stacked`.
* **Header:** title (*New FX product*, *Edit PRD-000302*) with the record's **status pill** right after it (`PageHeader status`), and the footer buttons Cancel · **Submit** (or Cancel · Save as draft · Submit for approval) on the right. There is no Save button.
* **Back · Next (1 Dec 2026)** (`StepButtons` in `SetupLayout.jsx`, `.step-btn` in `styles/global.css`): one small joined control on the **left of the footer** (a white box with a hairline border, 10px radius and 3px padding holding two 30px buttons: **Back** in grey ink, **Next** on a faint purple fill in purple; hover darkens the fill and nudges the chevron outwards; a disabled one fades), in place of the *Fields marked * are required* note (stepper forms show no note). They move to the previous / next open area in the Setup menu, skipping greyed-out ones, and scroll to the top of the form; Back is greyed on the first area and Next on the last. **On a create page Submit stays disabled until the last area** (`isLastStep`), or after a submit attempt so errors can be fixed and resubmitted; edit pages can submit from any area. The deal form (Deal Setup stepper) works the same (`FormButtons locked`), and its family deals submit with **Submit** (Save Amendment and Save Changes keep their names).
* **Unsaved-changes guard:** leaving with changes asks *Save* or discard.
* **Tooltips, not helper text.** No helper text under fields. Extra detail (what a field does, a condition, the BRD code) is in the field's ⓘ tooltip (`FieldInfo`, the `info` prop on TextField, SelectField, MultiSelectField, RadioGroup, LookupField).
* **References are lookups.** Fields pointing at other records (legal entities, desks, templates, agreements, products, parties…) use `LookupField` with a searchable pop-up. A multi-pick lookup keeps its chips on one line: two show both; three or more show the first chip and *+N more*, which opens the pop-up with all selections.
* **Short sections sit in one even row.** On the wide layout a section with four fields or fewer is not split into two halves (which left a gap between them); its fields sit evenly in one row, four columns, left-aligned under the section title (`.prd-whole`, decided in `ProductForm`). Longer sections keep the two halves. (2 Dec 2026) A full-width field in such a row spans only the columns the fields above it use, so its right edge lines up with the last of them (8 Dec 2026; full width again under 900 px). The product **Description** is a one-line text input, the fourth field in the Product row (8 Dec 2026), not a text area. The row reads **Product Code · Product Name · Product Type · Description**, in that order, in every category. **Additional Information** (8 Dec 2026): every category ends its Settlement and Lifecycle step with its own titled section *Additional Information* under Lifecycle — the standard attribute / value editor (`KeyValueEditor`, "+ Add information" top right, Attribute · Value · ×, one blank row to start), half the row wide so Attribute and Value line up with the columns above (field type `kv`, stored as `attributes` [{ key, value }]). The product view shows it as its own card, an Attribute · Value table ("None set." when empty); Export PDF prints it the same way. **Every typed field has a placeholder** (8 Dec 2026): Product Code and Product Name show an example from the category ("e.g. RR_CLASSIC_SME", "e.g. Classic reverse repo – SME"), Description "What this product is for"; any other text or number box prompts with its label ("Enter back-value days"); number cells in add-row tables show "0"; selects keep "Select…".
* **Radios as segmented controls.** `RadioGroup` uses `SegmentedControl fill` so options sit on one line (e.g. Debt and Collateral choices of two or three options).
* **Row tables** (`RowsEditor`) for margin tiers, rate bands, amount rules, per-currency settings, bands, beneficiaries, rate by payee, exemptions, amortisation and option rows. **A small *+ Add* text button sits on the right of the table's title row** (`.rows-head` / `.rows-add` in `styles/global.css`: no border, 12.5px/600 purple, faint purple on hover) and adds a row at the end. Each row ends with **×** (removes it). **An empty table opens with one blank row** to type into; it is stored only once something is typed, so it never counts as an entry or triggers a check, and its × is disabled. Rows aren't reordered: tiers, bands and schedules are matched by their values (amount range, life range, dates), not by their position. Required tables — MM Rate Bands per Currency, Haircut bands, a debt issue's Amortisation and Option schedules — open with one row and can't lose their last one (its × is disabled). Tables scroll sideways inside their own box (`.bp-rows__scroll`) and inputs keep a minimum width of 64 px, so a wide table never overflows the page.

**Create pages open blank** (since 30 Nov 2026), like Settlement › SSI:

* Only defaults are set: Effective From today, the usual type/direction/methods, and the **bank policy values** (§5). Identity fields (code, name…) are empty.
* **Tab quick fill:** pressing **Tab** once, before typing anything, fills every field still at its blank value with the page's sample product; after that Tab moves between fields as usual (`onQuickFill` on `SetupLayout`, `fillBlank` in `utils/sampleFill.js`). The Haircut schedule fills its bands table on the `egora:quickfill` event.
* The app-wide timed auto-fill is switched off for product pages only (`FormLayout autoFill={false}`); other create pages in Egora keep it.

#### 18T.4.6 Readiness panel

`components/ReadinessPanel.jsx`, used on the Configuration Summaries (FX, Money Market, Repo, Charges), the Collateral Configuration Summary and the Debt product view:

* **Closed by default:** a progress ring with items done of all, a status line (e.g. the sign-off line), and a chip *N open* or *Ready*.
* **Click to open:** the full `CheckList` slides down (grid-rows animation; respects reduced motion; inert while closed).
* Each line: green ✓ done/pass, amber open/warning, red ✗ fail, grey — not applicable; some lines carry a text action (e.g. **Sign off**).

#### 18T.4.7 Confirmation dialogs

Short, one or two sentences saying what changes. The button already says *Submit for approval*.

| Dialog | Message |
|---|---|
| Deactivate FX product | Effective To will be updated to {today}. {code} will no longer be available in deal capture. |
| Retire MM / Repo product | {code} will no longer be available in deal capture. Live deals run to maturity. |
| Deactivate Debt product | {code} will no longer be available for new instruments or deals. |
| Deactivate Debt instrument | {name} will no longer be available in deal capture. |
| Retire Charge | {id} will no longer apply to new deals. |
| Retire Collateral agreement | {id} will no longer be available for new records or deals. |
| Retire Haircut schedule | {id} will no longer be used for new valuations. |
| Submit for approval (summary or form) | A second user must approve it. |
| Recycle draft | {code} will be removed. This can't be undone. |
| FX product in use, can't recycle | It's used by N Foreign Exchange deals. Deactivate it instead. |

#### 18T.4.8 Export PDF

Every product view has **Export PDF** (in the More menu). It prints the whole record, tab by tab (the same content as the record tabs). FX uses `utils/fxProductPdf.js`; the others use `utils/overviewPdf.js`, which also prints an optional checklist (readiness and references on summaries). A blocked pop-up shows *Allow pop-ups to export a PDF.*

#### 18T.4.9 My Work and the dashboard

Every record waiting for approval appears as a task in Home › My Work (`fxProductWorkflowTasks`, `mmProductWorkflowTasks`, repo, `chargeWorkflowTasks`, `collateralWorkflowTasks`, `debtProductWorkflowTasks`, `debtInstrumentWorkflowTasks`), e.g. *FX product · Corporate Outright Forward*, from *Product Manager* (Charges: *Charge Administrator* or *Tax Officer*; Collateral: *Treasury Ops* or *Market Risk*) to the approver, opening the record.

---

### 18T.5 Bank policy on the product forms

Optional fields that "fall back to bank policy" when blank are shown with the policy's value, so the user sees what the policy sets and can change it.

#### 18T.5.1 How it works

* **New records open with the policy values filled in** (`POLICY_VALUES` and `POLICY_PREFILL` in each product's data file; helpers in `utils/bankPolicy.js`).
* **A field cleared again falls back to the policy**, and its empty option names the value: *Bank policy: Modified Following*. Text fields show it as the placeholder.
* **Mock records carry the policy too:** the seeded products, charges and agreements fill every blank policy field that applies to their type (`fillPolicy`, run in each data file's `seed()` before sign-off keys are worked out). No field on a mock record shows a plain "Bank policy".
* **Type-dependent fields are not filled on a new record** (they would be wrong after a type change); their empty option still names the policy:
  floating resets, open-repo notice, secured pledges, cash margin interest, Collateral *Margin Applies* and *Swap Required* (follow the agreement type), FX *Minimum/Maximum Tenor* (the type's shortest and longest tenor), a charge's *Accounting Nature* (by rule type), and an MM secured product's Standard Agreement.
* Values come from each BRD's bank-policy table where it gives one; the rest are mock values.

#### 18T.5.2 Policy values

**Foreign Exchange** (FX BRD table 11 + mock; the fields the 1 Dec 2026 review took off the product have no policy value here, and Confirmation Method starts empty)

| Field | Policy value |
|---|---|
| Minimum / Maximum Tenor | The engine's shortest / longest tenor (worked out from the FX Type) |
| Settlement Methods | SWIFT, RTGS |
| SSI Selection | Counterparty default SSI |
| Payment Message | MT202 |
| Revaluation Method / Frequency / Curve | Discounted MTM / Daily / Pair forward points curve |
| Realised P&L | At settlement |
| Profit Centre | PC_TREASURY |
| Extension Rate Basis | Current market rate (BRD: historical rate not allowed) |

**Money Market** (MM BRD table 11 + mock)

| Field | Policy value |
|---|---|
| Minimum / Maximum Tenor | 1 day (overnight) / 365 days |
| Maturity Entry | Tenor or date |
| Start Date Rule | Same day (T+0) |
| Forward Start | Not allowed |
| Business Day Convention | Modified Following |
| Calendar | Deal currency |
| Payment Options / Default Payment | At maturity, Monthly, Quarterly / At maturity |
| Payment Date Rule | Same day of month |
| Rate Reset Frequency / Fixing Lag | Quarterly / 2 days (floating only) |
| Deal Cut-off Time | 16:00 |
| Back-dated Booking | Within policy window |
| Approval Rule | Above threshold |
| Maturity Instruction | Required at booking |
| Accounting Books | IFRS, Regulatory |
| IFRS 9 Classification | Amortised cost |
| Accrual Frequency | Daily |
| Income Recognition | Effective interest |
| Profit Centre | PC_TREASURY |
| Rollover Options | Principal only, Principal + interest |
| Default at Maturity | Repay |
| Rollover Rate | Dealer enters rate |
| Liquidation By | Either party |
| Break Cost Method | Placement: Replacement cost · Taking: Reduced rate (BRD: contract minus 5.00%) |
| Standard Agreement / Pledge Held In / Release at Maturity | COL-AGR-000402 / Pledged custody / On full repayment (MM_SECURED only) |

**Repo** (Repo BRD table 12 + mock)

| Field | Policy value |
|---|---|
| Rate Type | Fixed |
| Day Count | ACT/365 Fixed |
| Interest Rounding | Half up, 2 decimals (BRD) |
| Standard Agreement | COL-AGR-000402 Customer Secured Standard (BRD) |
| Collateral Held In | Bank custody account |
| Auto-allocation Order | Lowest haircut first |
| Minimum / Maximum Tenor | 1 day / 365 days (term only) |
| Notice Period | 1 business day (open only, BRD) |
| Start Date Rule | T+0 |
| Business Day Convention / Calendar | Modified Following / Deal currency |
| Interest Payment | At maturity |
| Rate Reset Frequency | Daily (floating only) |
| Settlement Method | CSD (BRD: delivery versus payment) |
| Cash SSI Selection | Counterparty default SSI |
| Securities Account | Default custody account |
| Payment Message / Securities Messages | pacs.009 / MT202 / MT540 to MT543 |
| Settle on Holiday | Not allowed |
| Confirmation Method | SWIFT |
| Matching Mode / Chase After | Auto-match / 1 business day |
| If Unconfirmed | Override (BRD: block, approver override) |
| Accounting Books / IFRS 9 / Accrual Frequency | IFRS, Regulatory / Amortised cost / Daily |
| Profit Centre | PC_TREASURY |
| Rollover Options | Cash only, Cash plus interest (classic term only) |
| Default at Maturity | Repurchase |
| Termination By | Either by agreement |
| Break Cost Method | Replacement cost |

**Charges** (Charges BRD table 12 + mock)

| Field | Policy value |
|---|---|
| Calculator | Manual (dealer keys the amount) — shown as *Manual (bank policy)* |
| Rounding | Half-up (BRD) |
| Frequency | One-off |
| Anchor Date / Lag / Lag Unit | Trade date / 0 / Business days (BRD: trade date, lag 0) |
| Currency Rule | Deal currency |
| Calendar | Deal currency calendar |
| Business Day Convention | Modified Following |
| Day-count Basis / Accrual Start / Accrual End | ACT/365 Fixed / Deal start / Maturity (accrual calculator only) |
| Settlement Treatment | Own transfer (BRD) |
| Price Treatment | Gross (BRD) |
| Accounting Nature | Commission: Transaction cost · Fee and Charge: Service fee now · Tax: Tax pass-through (BRD) |
| Payment Timing | With deal settlement (commissions) |
| Waive Without Approval (%) | 25 (BRD: up to 25% without approval) |
| Override Tolerance (%) | 10 |

**Collateral agreements** (Collateral BRD table 14)

| Field | Policy value |
|---|---|
| Margin Applies | The agreement type's default (worked out from the type) |
| Margin Method | Haircut (% of market value) |
| Margin Threshold % | 2.00 |
| Min. Transfer (NGN) | 10,000,000.00 |
| Margin Deadline | 10:00 next business day |
| Margin Form | Securities only |
| Cash Margin Interest | None (only when cash is allowed) |
| Eligibility and Haircut | HCS-000101 |
| Price Source | FMDQ quotations list |
| Substitution | With consent |
| Re-use of Collateral | Not permitted |
| Notify Team | Treasury Ops: Collateral Desk (TEAM-009) |
| Swap Required | The agreement type's default (Required → Yes, Optional → No) |
| Swap Notice / Swap-by Buffer | 10 / 2 business days |

#### 18T.5.3 Settlement methods come from Domain Data

FX **Settlement Methods**, Repo and Debt **Settlement Method** list the **Active** records of Static Data › Domain Data › **Settlement Method** (the same list SSI uses; `productMethodCodes` in `data/settlement.js`):

* FX: methods that apply to **CASH** or **BOTH** (SWIFT, RTGS, ACH, FED, DDA, Internal, Letter).
* Repo and Debt: methods that apply to **SECURITY** or **BOTH** (CSD, SWIFT, Internal, Letter).
* A record keeps a method it already has even if that method is later deactivated.
* ⓘ tooltip: *From Static Data › Domain Data › Settlement Method: the active methods that settle cash* (or *securities*).
* Mock values: FX SWIFT and RTGS; Repo and Debt CSD (they were Gross / Bilateral netting and DVP / Free of payment before).

---

### 18T.6 Foreign Exchange (FX products)

Route `/configuration/products/fx` · menu, page title and breadcrumb **Foreign Exchange** · FX Product BRD Part 2, as cut down by the **FX product review of 1 Dec 2026** · data `data/products/fx.js` (definition, simulation, seeds), references `data/products/refs.js`, deal link `data/products/link.js`.

**The rule behind the review:** a product holds only what no other part of Egora owns. Amount limits, below-margin handling, dealer override and back-dated booking are **Rules Engine** rules; approval is the **workflow**; date convention and cut-off times come from the **calendars and currencies**; follow-ups (chase, if unconfirmed, fixing lag) are **Notifications** milestone reminders; matching is the **SWIFT engine / workflow**; posting rules live in the **posting engine**; accounting books sit on the **template / trading book**; whether the bank is conventional or non-interest is a **bank-wide** setting.

#### 18T.6.1 FX Type

**FX Type** (was *Product Type*) lists the **Active** records of Static Data › Domain Data › **FX Type** (`fxType`, a structured domain: Code, Name, Engine). The bank adds its own kinds of FX there, structured products included. Each one maps to one of Egora's five engines, which price and book it; Code and Engine lock once a product uses the type.

| Code | Name | Engine | Notes |
|---|---|---|---|
| FX_SPOT | Spot | Spot | Tenors TOD, TOM, Spot; the only engine allowed with the Non-Interest Window on (FXC-002) |
| FX_FORWARD | Outright forward | Forward | |
| FX_SWAP | FX swap | Swap | |
| FX_NDF | NDF | NDF | Non-deliverable; liquidated by cash settlement only |
| FX_NDS | NDS | NDS | Non-deliverable swap (was FX_SWAP + Settlement Form *Non-deliverable*) |

The deal screens take the live products whose type runs on their engine (Spot → Spot, Outright Forwards → Forward, Swap → Swap, NDF → NDF, NDS → NDS). Accounting templates fit an engine, not a type code.

#### 18T.6.2 Form (SCR-01) — six areas

**General** (required)

| Field | Notes |
|---|---|
| Product Code | Capitals, digits, underscores; unique (FXC-001); locks once a deal uses it |
| Product Name | |
| FX Type | The FX Type list above; changing it resets fields that no longer apply (tenors, templates, NDF-only and spot-only fields) |
| Non-Interest Window | On/off switch (`f.switch`, `ToggleField`), Off by default. On = the product generates no interest; only a Spot-engine type is allowed (FXC-002) |
| Counterparty Types | At least one; only these types can deal on the product |
| Currency Pairs | Active pairs with spot lag and calendars (FXC-003) |
| Effective From / Effective To | To must be after From |
| Directions | Dropdown: *Buy Only*, *Sell Only*, *Both* |
| Required Sign-offs | Lookup of functions (Treasury, Finance, Compliance…); drives the approval |
| Description | Up to 250 characters |

Off the form: Settlement Form, Banking Regime (now the switch), Version (still on the list and the view page). Status is a pill next to the page title.

**Pricing and Margin**

| Field | Options |
|---|---|
| Rate Source | one of the Configuration › Rate Sources (FMDQ, Refinitiv, Bloomberg, CBN, Manual entry); e.g. FMDQ (required) |
| Reference Rate Side | Bid / Mid / Offer (required) |
| Forward Points Source | Pair forward points curve — **hidden** for a Spot-engine type |
| Broken-date Method | Linear by days / Flat to nearest tenor — **hidden** for a Spot-engine type |
| Margin Method | Rate points / Percent of rate / Fixed amount (required) |
| Rate Rounding | Half up / Down / Up (required) |
| **Margin Tiers** | **Optional.** Rows: Counterparty Type, **Currency Pair**, **Deal Amount From**, **Deal Amount To**, Margin, Max Override. Deal amounts are in the pair's base currency. Only the product's own counterparty types and pairs; no overlap or gap (FXC-004); max override ≥ margin. Opens with one blank row that is not stored until typed into. |

Off the form: Dealer May Override, Margin Below Tier.

**Trading Rules** (optional): Minimum / Maximum Tenor (tenors of the engine), Broken Dates Allowed (n/a for spot).
Off the form: Date Convention, End-of-month Rule, Back-dated Booking, Deal Cut-off Time, Approval Rule, Amount Rules per Currency.

**Settlement and Confirmation** (optional): Settlement Methods (Domain Data, §5.3; the channel is picked on the deal), SSI Selection, Payment Message (*MT202 / MT203 / pacs.009*); **Confirmation** — Confirmation Method (*Email / SWIFT*, the only two methods since 15 Dec 2026; empty on a new product); **NDF Settings** (NDF and NDS engines only): Fixing Source (blank uses the pair's default fixing), Settlement Currency.
Off the form: Settle on Holiday, Matching Mode, Chase After, If Unconfirmed, Fixing Lag, Fixing Calendar.

**Accounting** (optional): Accounting Template (must fit the engine), Revaluation Method, Revaluation Frequency, Revaluation Curve, Realised P&L, Profit Centre (lookup).
Off the form: Accounting Books, Event to Posting Rule Mapping.

**Lifecycle** (optional): Liquidation Methods (an NDF only by cash settlement), Minimum Liquidation, Extension Rate Basis, Maximum Extensions, Amendable Fields. (Change After Confirm off since 15 Dec 2026: the workflow owns it.)

**Still open after the review (kept as they are until decided):** where Charges lives once off the menu; Version on the list; whether margin tiers are by deal amount (built) or by rate; Minimum/Maximum Tenor and Broken Dates; Accounting Template versus accounting events + posting rules + the trading book's financial standard (applies to every product); Revaluation Method/Frequency (probably off), Revaluation Curve, Realised P&L, Profit Centre, Cash Flow Template; Liquidation Methods; whether the policy prefill stays (§18T.5).

#### 18T.6.3 Simulation (SCR-02)

Sample deal: Counterparty, Direction, Currency Pair, Amount, Trade Date, Tenor, Broken Date (when the tenor is *Broken*), Value Date (read-only).

Checks: product active and effective; counterparty type allowed (FXD-016); direction allowed; pair active with calendars (FXC-003); tenor in range (FXD-002); value date a business day in both currencies (FXD-001); amount above zero (FXD-003 — limits are Rules Engine rules); rate and forward points available; margin tier found (FXC-004 — a **warning**: with no tier the margin comes from a rule, or 0); SSIs (FXD-007); fixing source for NDF/NDS (FXC-005); templates active (FXC-011).

**Pricing preview** — every row says *how* it was worked out:

| Item | How (example, USD/NGN spot) |
|---|---|
| Spot rate (mid) | FMDQ, USD/NGN |
| {tenor} forward points (forwards) | Interpolation between tenors, or *Pair forward points curve, 6M tenor* |
| Near leg rate (spot) (Swap, NDS) | The near leg settles at spot |
| Dealer rate | *Spot rate, no forward points* or *Spot 1,520.00 + points 120.00* |
| Margin | Margin tier: Financial Institution, USD/NGN, 1 rate point — or *No margin tier: 0 unless a rule sets it* |
| Customer rate | Dealer rate + margin (the bank sells USD) |
| Customer pays/receives (quote ccy) | USD 1,000,000.00 × 1,521.00 |
| Margin income (quote ccy) | USD 1,000,000.00 × 1.00 |
| Fixing date (NDF, NDS) | 2 business days before the value date, from the fixing source |
| Settlement currency (NDF, NDS) | From the product's NDF settings |

**Accounting and messages preview:** E01 memo entries, E02 confirmation (*No confirmation method set* when empty), E05/E07/E11/E12 by engine. Market data is illustrative; USD/NGN follows the BRD's worked examples.

#### 18T.6.4 Configuration Summary (SCR-03)

Header facts (Product, Status, **FX Type** and engine, Last Simulated); **Reference records used** (FX Type, pairs, calendars, rate source, forward curves, fixing source, templates — each with a status pill); **Readiness** (references active · simulation passed for this configuration · one line per Required Sign-off with **Sign off** · NDF settings). Submit for approval only here (FXC-008).

#### 18T.6.5 On the deal screens

* At Save a deal is checked against the product's counterparty types, pairs, effective dates and tenor range. Amount rules are no longer product settings (Rules Engine).
* The margin a new deal opens on comes from the matching tier; with none it is 0, and the *Margin within tier* warning (FXD-005) is not raised — the Rules Engine decides.

---

### 18T.7 Money Market Placement

Route `/configuration/products/money-market-placement` · MM BRD · data `data/mmProducts.js`, `data/mmSimulation.js`, `data/mmOverview.js`, references `data/mmRefs.js`.

#### 18T.7.1 Product types (engines)

| Type | Rate types | Notes |
|---|---|---|
| MM_TERM | Fixed, Floating | Term placement/taking |
| MM_CALL | Fixed (changeable) | No maturity; notice period instead of tenor; one product per direction, its currencies are the call deal's sub-products |
| MM_SECURED | Fixed, Floating | Opens the **Collateral** area |
| MM_MUDARABAH | Declared after period | Non-interest; profit pool and investor share |
| MM_WAKALAH | Expected return | Non-interest; profit pool |
| MM_CMURABAHA | Mark-up at start | Non-interest; mark-up basis; cannot roll |

Non-interest types add the **Advisory Board** sign-off automatically and move the regime off Conventional.

#### 18T.7.2 Form (SCR-01)

**General** (required): Product Code (MMC-001), Product Name, Product Type, Direction (*Placement \| Taking* — changing it resets Break Cost to the policy value for the new direction), Banking Regime (checked against the type, MMC-002), Counterparty Types, Currencies (only currencies with an active holiday calendar, MMC-003), Effective From/To, Required Sign-offs, Description.

**Interest and Pricing** (required): Rate Type (of the type), Day Count (ACT/365 Fixed / ACT/360 / 30/360), Reference Index and Spread (%) (floating, MMC-012), Interest Method (Simple / Compound), Interest Rounding, Profit Pool / Investor Profit Share / Indicative Profit Rate / Mark-up Basis (non-interest types, MMC-005), **Rate Bands per Currency** (rows: Currency, Min, Max, Action *Block / Approver sign-off*; one per currency, MMC-004).

**Tenor and Schedule** (optional): Minimum / Maximum Tenor (1 day … 365 days), Maturity Entry, Notice Period (call only), Start Date Rule, Forward Start, Business Day Convention, Calendar, Payment Options, Default Payment, Capitalisation, Payment Date Rule, Rate Reset Frequency and Fixing Lag (floating).

**Trading Rules** (optional): Deal Cut-off Time, Back-dated Booking (ⓘ "Whether a deal can have a past start date, up to the bank policy window. (MMD-009)"), Approval Rule, Maturity Instruction, **Amount Rules per Currency**.

**Accounting and Tax** (optional): Accounting Template (matching type and direction), Accounting Books, IFRS 9 Classification, Accrual Frequency, Income Recognition, Profit Centre, WHT Applies, WHT Code, Exemption by Counterparty, Event to Posting Rule Mapping (MMC-007).

**Lifecycle** (optional): Rollover Options (not for call or commodity murabaha), Default at Maturity, Rollover Rate, Liquidation By, Break Cost Method (*Placement:* Replacement cost / Fixed fee / None; *Taking:* Reduced rate / Fixed penalty rate / No interest), Minimum Liquidation, Amendable Fields. (Change After Confirm off since 15 Dec 2026: the workflow owns it.)

**Collateral** (MM_SECURED only): Standard Agreement (for customers, from Collateral Management, MMC-013; ⓘ "Used for customer deals. Bank counterparties use their own agreement with a signed NMRA or GMRA."), Cover Basis, Pledge Held In, Release at Maturity; the agreement's eligibility, haircut and margin shown greyed out.

Fields that don't apply to the type show as *n/a* (e.g. *Notice Period (days) — n/a: term deal*).

#### 18T.7.3 Simulation (SCR-02)

Sample deal: Product, Counterparty, Currency, Principal, Start Date, Tenor (or call), Rate (*Indicative Profit Rate* for declared-after-period types), Maturity Date (read-only; *On notice* for call).

Checks: product active; Effective From; counterparty type (MMD-016); currency and calendar (MMC-003); start date a business day and maturity moved to one (MMD-001); tenor range (MMD-002); amount rules (MMD-003) and senior approval amount; rate band (MMD-005, block or approver sign-off); index (MMC-012); profit pool (MMC-005, MMD-018 indicative note); SSI (MMD-007); the bank's own agreement with a signed contract, or the standard one for secured customer deals (MMD-023, MMC-013); templates and posting rules (MMC-007, MMC-011).

**Interest preview:** Days (day count and dates), Interest / Profit (principal × rate × days ÷ basis), WHT (not applied / exempt / deducted by the counterparty — tax credit / deducted by the bank), Net interest (interest less WHT), Maturity amount (principal + net), Daily accrual (principal × rate ÷ basis). **Cash flows and postings preview.**

BRD example: NGN 500,000,000.00 at 18.50% for 90 days → interest 22,808,219.18; 522,808,219.18 at maturity.

#### 18T.7.4 Configuration Summary (SCR-03)

Reference records; readiness (all references active · simulation for this configuration · each sign-off with **Sign off** · Advisory Board for non-interest products). Submit for approval only here (MMC-008).

---

### 18T.8 Repo and Reverse Repo

Route `/configuration/products/repo` · Repo BRD · data `data/repoProducts.js`, `data/repoSimulation.js`, `data/repoOverview.js`, references `data/repoRefs.js`.

#### 18T.8.1 Types

* **REPO_CLASSIC** — classic repo; coupon treatment *Manufactured payment*; term or open.
* **REPO_BSB** — buy/sell-back; coupon *In forward price*; always term; no substitution or rollover.
* Direction *Repo \| Reverse repo*; Maturity *Term \| Open* (radios).

#### 18T.8.2 Form (SCR-01) — seven areas, only General required

**General:** Product Code (RPC-001), Product Name, Product Type, Direction, Maturity (a BSB is term only), Banking Regime (repos only in Conventional by bank policy, RPC-002), Counterparty Types, Currencies (active calendar, RPC-003), Effective From/To, Required Sign-offs, Description.

**Rate:** Rate Type, Day Count, Reference Index and Spread (floating, RPC-012), Interest Rounding, **Rate Bands per Currency** (RPC-004).

**Collateral:** Standard Agreement (non-bank counterparties; default COL-AGR-000402; RPC-005; ⓘ "Used when the counterparty isn't a bank. Banks use their own agreement with a signed GMRA or NMRA."), Collateral Held In, Auto-allocation Order; the agreement's schedule, price source, substitution and margin terms shown greyed out, and its **Eligibility and Haircut** bands as a table.

**Tenor:** Minimum / Maximum Tenor (term) or Notice Period (open, 0–5 business days), Start Date Rule, Business Day Convention, Calendar, Interest Payment (*Monthly* only for open repos), Rate Reset Frequency.

**Settlement:** Settlement Method (Domain Data, securities), Cash SSI Selection, Securities Account, Payment Message, Securities Messages, Settle on Holiday, Confirmation Method, Matching Mode, Chase After, If Unconfirmed.

**Accounting and Tax:** Accounting Template (matching the direction, RPC-007), Accounting Books, IFRS 9, Accrual Frequency, collateral recognition (read-only from the direction), WHT Applies / Code, Profit Centre, Event to Posting Rule Mapping.

**Lifecycle:** Rollover Options (classic only), Default at Maturity, Termination By, Break Cost Method, Minimum Liquidation, Amendable Fields. (Substitution Approval, Change After Confirm and the read-only Coupon Treatment off since 15 Dec 2026: approvals belong to the workflow.)

#### 18T.8.3 Simulation (SCR-02)

Sample deal: Product, Counterparty, Cash Amount, Start Date, Tenor (or open), Repo Rate, Security and Nominal, Dirty Price (read-only).

Checks: counterparty type (RPD-016); business-day maturity; tenor (RPD-002); rate band (RPD-021); the bank's own agreement with a signed GMRA/NMRA, or the standard one for non-banks (RPD-018 / RPC-005); eligibility and haircut from that agreement's schedule (RPD-004); cover after haircut (RPD-005); unencumbered holding for a repo (RPD-022); SSIs (RPD-007); templates and posting rules.

**Deal preview:** Dirty price, Market value (nominal × dirty ÷ 100), Haircut (schedule from the agreement), Value after haircut (covers / short of the cash), Repo interest (cash × rate × days ÷ basis), WHT, Repurchase amount (cash + interest; *Repayment on notice* for open), Forward (sell-back) amount for a BSB with a coupon in the term (repurchase − coupon − interest on the coupon), Daily accrual. **Cash flows and postings preview.**

BRD example: NGN 1,000,000,000.00 for 30 days at 19.00% → interest 15,616,438.36; repurchase 1,015,616,438.36. The BRD shows an 8% haircut on SEC-GB-2031; Egora takes the haircut from the agreement's schedule, so ZENITH (HCS-000101) gets 5% (decision: accept ZENITH's 5%).

#### 18T.8.4 Configuration Summary (SCR-03)

Reference records (currencies and calendars, standard agreement, its schedule, price source, index, templates, WHT, posting rules); readiness (references · simulation for this configuration · sign-offs). Submit only here (RPC-008).

---

### 18T.9 Charges

Route `/configuration/products/charges` · Charges BRD Part 2 · data `data/charges.js`, `data/chargeSimulation.js`, `data/chargeOverview.js`, references `data/chargeRefs.js`.

Covers every amount on a treasury deal other than principal and interest: **Fee, Charge, Commission, Tax** — all on one Charge Definition screen.

#### 18T.9.1 Form (SCR-01) — tabs by rule type

Only **General** is required. **Calculation** is hidden for taxes; **Commission Sharing** shows for commissions only; **Tax** for taxes only.

**General:** Rule Type (Fee / Charge / Commission / Tax; locked after approval; switching to Tax sets party role *Tax authority* and clears calculation fields), Charge Type (CHC-001, capitals/digits/underscore), Charge Name, Direction (*We receive / We pay*), Party Role, Trigger Event (events allowed for the rule type, CHC-004; a tax fires with its parent), Application Mode (*Automatic*, or dealer's choice), Products (any product in Configuration › Products), Legal Entity, Currency, Counterparty with its Agreement Reference (CHC-015; an expired agreement is refused), Precedence (1–999; same type + same precedence + overlapping conditions is blocked, CHC-002), Effective From/To (CHC-003).

**Calculation:** Calculator (Flat amount, Rate on base, Per unit, Slab, Volume band, Accrual, Percentage of another charge, Percentage of interest, Manual — *Manual (bank policy)* when blank), Calculate On (Principal, Nominal, Market value, Interest or coupon amount, Cash flow amount, Parent charge; must be a base the products publish, CHD-007), Rate and Rate Unit (% of base / bps of base), Flat Amount, Day-count Basis, Parent Charge Types (no circular link, CHC-007), **Bands** (slab / volume band, CHC-006), Minimum / Maximum (CHC-005), Rounding.

**Dates:** Frequency, Currency Rule (fixed currency not allowed when included in settlement, CHC-008) and Fixed Currency, Anchor Date + Lag + Lag Unit, Business Day Convention (calendar days), Calendar, Accrual Start / End (periodic charges).

**Treatment and Accounting:** Settlement Treatment (Own transfer / Include in settlement / No cash), Price Treatment (Gross / Net; included in settlement needs net, except tax, CHC-009), Accounting Nature, Accounting Template (active, CHC-011), Linked Taxes, Waivable + Waive Without Approval (%), Allow Override on Deal + Override Tolerance (%), Disclose to Client.

**Commission Sharing** (commissions): **Beneficiaries** (rows: beneficiary, paid as cash or sales credit, share %, tax; must total 100.00%, CHC-010), Payment Timing (With deal settlement / Monthly in arrears / At maturity), Clawback on Early End, Payout Approval Threshold.

**Tax** (taxes): Tax Type, Tax Authority, Legal Reference, Taxed Charge Types, Tax Treatment (add / withhold), Final or Creditable, **Rate by Payee** (rows by residency, payee type and TIN), **Exemptions**, Remittance Frequency, Due Day (1–28), Credit Note.

#### 18T.9.2 Simulation (SCR-02)

Sample deal: Product, Currency, Principal, Trade and Start Dates, Tenor, Rate (interest worked out), Coupon Rate, Broker, Introducer.

Runs the engine's steps with every live definition (the one being tested with its saved settings): **match** → keep **one per Charge Type by precedence** (a tie fails, CHD-001) → **calculate** (min, max, one rounding) → **VAT added and WHT withheld** at the payee's rate (CHD-002) → **charge date** from anchor + lag on the currency's calendar → **commission shares** paid on their timing (monthly in arrears = month-end rolled Preceding). Output: **Charges on this deal** and **Tax payables**.

BRD examples come out exactly:

| Case | Result |
|---|---|
| Agreed brokerage via Broker A (COM-000102, 0.30% of interest) | 68,424.66 + VAT 5,131.85 − WHT 3,421.23 = **70,135.28** paid 11/11/2026; WHT due 21/12/2026 |
| Standard slab via Broker B (no TIN) | 70,000.00; WHT 10% → 68,250.00 |
| Introducer (COM-000103) | 200,000.00 → Agent D 126,000.00 cash on 30/11/2026, 60,000.00 sales credit to RM_SALES_01 |
| Transfer charge | 1,000.00 on 04/11 |
| Custody (FEE-000301, 0.04% monthly accrual) | 2,717.81 for 31 days |

#### 18T.9.3 Configuration Summary (SCR-03)

Reference records (products, counterparty and agreement, templates, linked taxes, tax authority); readiness (references · no precedence clash · simulation for these settings · sign-off: **Finance** for fees, charges and commissions, **Tax** for taxes) in the folding ReadinessPanel. Submit only here (CHC-012). Only a draft can be recycled (CHC-014).

#### 18T.9.4 Mock references (`data/chargeRefs.js`)

Parties: CPTY_BROKER_A (resident company with TIN), CPTY_BROKER_B (no TIN), AGENT_D (individual), CUSTODIAN_01, SETTLE_AGENT_01, TAX_AUTH_01; sales team RM_SALES_01; agreements BRK-2026-0007, AGT-2026-0003, BRK-2025-0011 (expired); tax authorities; accounting templates (ACT_CHG_00 inactive); cash flow templates. Lookups: chargeProduct, chargeParty, chargeAgreement, chargeAccountingTemplate, chargeCashFlowTemplate, chargeAuthority, chargeTax.

---

### 18T.10 Collateral Management

Route `/configuration/collateral-management` (its own Configuration entry since 3 Dec 2026) · Collateral BRD · data `data/collateral.js`, `data/collateralOverview.js`.

One page with tabs **Agreements | Eligibility and Haircut | Configuration Summary**.

#### 18T.10.1 Collateral Agreement (SCR-01)

Form areas: **General** (required), **Margin Terms** and **Collateral Rules** (optional; blank uses bank policy). Buttons: Cancel · Save as draft · Submit for approval.

**General:** Agreement Name, Agreement Scope (*Bank-specific \| Standard*), Agreement Type (types of the scope), Counterparty (bank-specific types need a bank counterparty, COL-035; one active agreement per bank and type, COL-004), Legal Entity, Allowed Directions (by type), Signed Date (not in the future), Review Date, Netting Opinion (bank only), Version; **Documents** (rows: type, file, version, signed date, expiry; a signed contract is required before approval for bank agreements, COL-034; types Signed contract, Template, Legal opinion, Approval memo, Lien letter, Pledge confirmation, Other).

Agreement types:

| Type | Scope | Margin | Swap | Directions |
|---|---|---|---|---|
| Interbank (NMRA) | Bank-specific | Yes | Optional | Pledged From, Pledged To |
| Interbank (GMRA) | Bank-specific | Yes | Optional | Pledged From, Pledged To |
| Central bank pledge | Bank-specific | No | Required | Pledged To |
| Institutional pledge | Bank-specific | No | Optional | Pledged From, Pledged To |
| Customer secured | Standard | Yes | Optional | Liened From, Liened To |
| Lien | Standard | No | Optional | Liened From, Liened To |
| Custody | Standard | No | Not used | Custody |

**Margin Terms:** Margin Applies, Margin Method (*Haircut (% of market value) / Margin ratio*), Margin Threshold %, Min. Transfer (NGN), Margin Deadline, Margin Form (*Securities only / Cash or securities*), Cash Margin Interest (when cash allowed). Fields that don't apply show *n/a*.

**Collateral Rules:** Eligibility and Haircut (haircut schedule lookup), Price Source, Substitution, Re-use of Collateral, Notify Team (team lookup), Swap Required, Swap Notice (days), Swap-by Buffer (days; fewer than the notice).

An agreement past its review date shows as **Expired**.

#### 18T.10.2 Eligibility and Haircut (SCR-02) — haircut schedules

Fields: Schedule Name (unique), Effective From (today or later), Haircut Applies To (*Dirty / Clean market value*), Status, and **Eligible Collateral and Haircuts** (rows: Instrument type, Life From (years), Life To (blank = no limit), Haircut %, Max Share %, Status *Eligible / Not eligible*). Bands must not overlap or leave gaps (COL-005). Market Risk approves changes; they apply from Effective From. Instrument types: NTB, CBN OMO bill, FGN bond, State government bond, Corporate bond, Central bank eligible list.

Schedule view: Schedule tab (schedule facts and the bands) and **Used by Agreements** (agreements using it, *On the agreement* or *Through bank policy*). The bank policy's schedule (HCS-000101) can't be retired.

#### 18T.10.3 Configuration Summary (SCR-01E)

View-only, per legal entity, one block under another:

1. **Readiness checklist** first, as a folding ReadinessPanel (closed by default; progress ring; the sign-off line as its status; chip *N open* / *Ready*). Items (BRD Figure 5):
   * signed contracts — *Every bank agreement has a signed contract* or one line per agreement without one (COL-034);
   * **Users and roles** — done when the Collateral Desk team has members (*Users and roles set (Collateral Desk, N members)*);
   * deals with an agreement — *Every repo and secured deal has an active agreement* (COL-033);
   * one line per open warning — agreement not active (COL-002), review date within 30 days (COL-003);
   * sign-off line — *Sign-off waits for N open items* / *Ready for sign-off* (COL-020).
   (The old schedule line was removed from the checklist.)
2. Four clickable **agreement cards**: Active · Pending approval · Expired · Review in 30 days — each opens the Agreements tab filtered (`?status=`).
3. **Eligibility and Haircut** table (schedule, name, version, agreements using it; a row opens the schedule).
4. **Deals without an agreement** (only when there are any).
5. **Bank policy** table (setting, value, effect), with the policy version and approval date.

Export PDF prints the same.

#### 18T.10.4 Bank policy defaults (table 14)

| Setting | Value | Effect |
|---|---|---|
| Valuation runs | End of day 18:30 | Optional intraday 13:30 |
| Price basis / max price age | Dirty / 1 business day | Older prices count as stale (COL-013) |
| Missing price action | Hold record, raise exception | Or use last approved price within max age |
| Margin terms when blank | Threshold 2.00%; minimum transfer 10,000,000.00; deadline 10:00 next business day; securities only | Used when Margin Terms fields are blank |
| Collateral rules when blank | Schedule HCS-000101; FMDQ prices; substitution with consent; re-use not permitted | Used when Collateral Rules fields are blank |
| Concentration | Per counterparty, above 10,000,000,000.00 | Smaller portfolios not tested (COL-007) |
| Call face rounding / call approval | 1,000,000 / above 500,000,000.00 | Suggested face; second approver (COL-022) |
| Unmet call action | Margin Default and notify Repo | Or escalate only (COL-009) |
| Return of excess | On request only | Or propose automatically (COL-019) |
| Deal collateral maturity buffer | 5 business days | Must not mature within this of deal maturity (COL-016) |
| Swap rule when blank | Notice lead time 10 business days; swap-by buffer 2 business days | COL-025, COL-026 |
| Notify team | Treasury Ops: Collateral Desk | Default team on records and agreements |
| Dispute escalation | 24 hours | COL-012 |
| Notification channels | Email, SWIFT MT | Offered on margin calls |

Policy version 1, approved 20/10/2026.

---

### 18T.11 Debt Instruments

Route `/configuration/debt-instruments` (its own Configuration entry since 3 Dec 2026) · Debt Instruments BRD Part 2 · data `data/debtProducts.js`, `data/debtInstruments.js`, `data/debtOverview.js`, `data/debtSchedule.js`, references `data/debtRefs.js` (issuers, CSDs, agents, rate indices, books, templates, tax codes).

One page with tabs **Debt Products | Debt Instruments** (`?tab=instruments`, `&product=` pre-filters). Classic flow: Cancel · Save as draft · Submit for approval; Deactivate (second user); Recycle only a draft.

#### 18T.11.1 Debt Product (SCR-01)

**General:** Product Code (locked after approval), Product Name, Product Type (Bond / Treasury bill / Commercial paper / Promissory note), Description, Coupon Allowed (a treasury bill is locked to no coupons; Product Type and Coupon Allowed lock once a deal uses the code, DIC-003), Directions (Buy, Sell; *Issue* shown disabled, post-MVP), Banking Regime, Legal Entities (active, DIC-005), Markets (Primary, Secondary), Effective From/To (DIC-006), Version.

**Pricing:** Quote Type (Clean price / Yield / Discount rate / Simple yield), Discount Pricing Basis (required for issues without coupons, DIC-007), Yield Convention, Price Base (100), Price / Yield / Amount Decimals (0–12, DIC-008), Price Tick, Rounding Method, Allow Negative Rates.

**Trading Rules:** Counterparty Types, Desks and Trading Books (lookups), **Per-Currency Settings** (rows), Allow Short Sale, Back-Value Days (0–30).

**Settlement:** Settlement Method (Domain Data, securities), Default CSD, Settlement Message, SSI Selection, Auto-Confirmation, Confirmation Method.

**Accounting and Tax:** Accounting Templates (one row per measurement AC / FVOCI / FVTPL; only Active templates, DIC-012), Premium / Discount Method, Accrual Posting, Revaluation Source, Regulatory Asset Class, Tax Treatment, Withholding Tax Code (required when Taxable).

**Lifecycle:** Coupon Processing, FRN Rate Fixing, Maturity Processing, Call / Put Exercise, Sale Before Maturity, Reclassification, Pledge as Collateral, Cancellation Window. (Amendment Approval off since 15 Dec 2026: the workflow owns approvals.)

The product holds no coupon terms (FR-DP-07).

**View (SCR-01G):** starts with a folding **Readiness** panel — entities, currencies, books, a template for each measurement its books use, CSD, tax code, Sell vs Sale Before Maturity — then the six tabs and an **Instruments** tab.

#### 18T.11.2 Debt Instrument (SCR-02)

**General:** Instrument Name, Product (lookup; sets the allowed interest bases and defaults; must be active), ISIN (check digit and uniqueness, DIC-014/015; a draft may leave it blank for a when-issued line), Issuer (sanctions block, DIC-022), Country of Risk, Issue Currency (set up on the product, DIC-009), Issue Date, Interest Start Date, Maturity Date (after interest start, DIC-016), Issue Price, Redemption Price, Amount Issued, Face Value per Unit, Minimum Denomination (≥ face value, DIC-010), Denomination Increment.

**Coupon:** Interest Basis (Fixed / Floating / Zero coupon, or Discount only, DIC-033), Coupon Rate (DIC-017), Day Count, Coupon Frequency, Reference Rate Index, Spread (bps, −1,000 to 10,000), Fixing Lag (BD), Cap / Floor, Issue Rate. For a discount issue, **Issue Price and Issue Rate are linked both ways**: the one typed last wins, the other shows *(auto)*, with the money-market yield.

**Schedule and Market:** Holiday Calendars, Calendar Combination, Business Day Convention, Accrual Period Adjustment, Generation Direction, Roll Day, First / Penultimate Coupon Date, Ex-Coupon Rule and Days (1–60), Record Date Offset, Payment Lag, Quote Type, Listing / Venue, Depository (CSD), Paying Agent, Registrar.

**Redemption:** Principal Profile (bullet, or amortising rows totalling 100%, DIC-019), Issuer Call, Holder Put, **Option Schedule** (ascending dates between issue and maturity, prices above 0, DIC-018).

**Regulatory:** CFI Code, FISN, Seniority, Security / Guarantee, Guarantor, Credit Ratings, HQLA Category and Risk Weight (derived from the prudential tables; an override needs a reason), SPPI Result, Regulatory Asset Class, Restricted.

**Coupon Schedule:** the schedule of dates rebuilt live from the terms (periods by direction and roll day; payment by lag and business-day convention over the issue's calendars; record and ex-dates; days; rate; no amounts), yield and modified duration at the issue price, and **Edit Dates** to override a payment date with a required comment (DIC-020). Economic terms lock when the bank holds the ISIN (DIC-021). Example A and B match the BRD's AT-02 / AT-04 figures.

---

### 18T.12 Simulation (FX, Money Market, Repo, Charges)

Shared by the four simulation pages: `components/SimulationRun.jsx`, `components/RunProgress.jsx`, `hooks/useProductSimulation.jsx`.

#### 18T.12.1 Page layout

* Page header: *FX product simulation* (etc.) with a **Configuration summary** button.
* Form card: **Sample deal** and **Terms/Dates** sections (opening with the product's sample deal), footer *Nothing is booked.* · Cancel · **Run simulation** (disabled with *Fill in the sample deal first* until complete).
* After a run: a full-width **Result** section inside the form card, under the sample deal. Nothing shows there before the first run (no empty state).
* Below the form: the previews (FX: Pricing preview, Accounting and messages preview; MM: Interest preview, Cash flows and postings preview; Repo: Deal preview, Cash flows and postings preview; Charges: Charges on this deal, Tax payables). Every preview row has a **How** column saying how it was worked out.

#### 18T.12.2 Running simulation modal

*Run simulation* opens a **Running simulation** modal (size md):

* Status line with a spinner: *Checking pricing… (2 of 5)*.
* **Run progress** (`RunProgress`, the same component as the Accruals run): a rounded purple bar with the percentage in it, and one tile per stage — grey *Waiting*, purple with a spinner *Checking…*, then green ✓ *2 checks*, amber ⚠ *1 warning* or red ✕ *1 failed*.
* Stages, only those with checks: **Product, Deal event, Counterparty, Dates, Amount, Pricing, Collateral, Tax, Accounting, Other**. Tiles sit in even rows (5 → 3 + 2, 6 → 3 + 3, 7 → 4 + 3, 8 → 4 + 4); names stay on one line.
* The deal being run under the tiles.
* One stage about every 0.3 s; when done the status reads *Sample deal passed* or *Sample deal failed: N checks* and the modal closes itself. Closing it early shows the result at once. Reduced motion shows it all at once.
* A passed run is recorded on the product (*Simulation passed* toast); a failed one shows *Simulation failed*.

#### 18T.12.3 Result card

One card with a 3 px top edge in the outcome's colour (green passed, red failed):

* **Header:** round badge ✓ / ✕, *Sample deal passed* or *Sample deal failed*, the deal that was run (e.g. *Placement NGN 500,000,000.00 at 18.50% for 90 days, ZENITH*), and count pills (*1 failed*, *1 warning*, *5 passed*).
* **Stepper:** one dot per stage on a connected line, each ending green ✓, amber ⚠ or red ✕ with *2 checks* / *1 warning* / *1 failed* under it.
* **Body:**
  * *What to fix* (or *To note* when only warnings): one row per failed then warned check, with a red or amber left edge, the check's text with its BRD code as a small tag (e.g. `MMD-003`), and a 🔧 line saying how to make it pass;
  * or *Nothing to fix. This deal can be booked on the product as it is set up.* and *The run is recorded on the product for its Configuration Summary.*
* **All checks** in a card that opens and closes (every check, pass/warn/fail).

How-to-fix advice is chosen from what the check says (`adviceFor`), e.g.:

| Check | How to fix |
|---|---|
| Counterparty type not allowed | Pick a counterparty of an allowed type, or add its type under General › Counterparty Types. |
| Amount outside the product's limits | Use an amount inside the limits, or change Amount Rules per Currency on Trading Rules. |
| Rate outside the band | Use a rate inside the band, or widen the band for this currency. |
| No holiday calendar | Set up and activate a holiday calendar for that currency in Static Data › Holiday Calendars. |
| No SSI | Add an SSI for this counterparty and currency in Configuration › Settlement › SSI. |
| No agreement / no signed contract | Set up or activate the agreement, with its signed contract, in Collateral Management. |
| Security not eligible | Pick an eligible security, or add it to the agreement's haircut schedule. |
| Inactive template / posting rule | Pick an active template / activate those posting rules. |
| No margin tier | Add a margin tier for this counterparty type, pair and amount on Pricing and Margin. |
| Charge loses on precedence | Give this definition a lower precedence number than the one that wins, or test a deal only it matches. |
| Precedence tie | Give the two definitions different precedence numbers. |
| Senior approval amount | Nothing to fix: a real deal this size goes to a senior approver. |
| (anything else) | Fix the product setting or the sample-deal value it names, then run the simulation again. |

#### 18T.12.4 Fix

* When the **sample deal** is what failed, a dashed purple strip under *What to fix* says what will change — *Fix changes the sample deal's principal and rate and runs it again.* — with a **Fix** button (`Wand2`).
* Fix puts the product's sample values in those fields, shows a toast (*Sample deal changed: principal, rate. Running it again…*) and re-runs through the modal.
* How the change is found (`findFix`): each sample-deal field is tried with the product's sample value and kept when the run then has fewer failed checks (or as many and fewer warnings), twice over. The product's own `simulate()` is the judge, so no per-check rules are needed.
* When changing the sample deal **can't** clear a failure (e.g. two charges tie or one loses on precedence, a template is inactive), the strip says *Changing the sample deal won't clear this: it needs a change to the product's set-up.* and offers **Edit product** (the product's page with its form open).
* If Fix clears only some failures, it says how many would still fail and shows both buttons.

---

### 18T.13 Configuration Summary and readiness

FX, Money Market, Repo and Charges each have a **Configuration Summary** (`/:id/summary`):

* Header facts (product, status, type/engine, last simulated) and a **Submit for approval** button.
* **Reference records used:** every record the product points at, each with a status pill.
* **Readiness** in the folding ReadinessPanel. It stops a half-configured product reaching the approver and shows the maker what is still open. Items:
  * **All reference records active** — or one line per inactive one (e.g. *Accounting template ACT_… : inactive*). A product can't go live pointing at a retired template or a currency with no calendar.
  * **Simulation run and passed** — for this exact configuration (*Simulation run and passed: date, by*). Editing after simulating reopens it.
  * **One line per Required Sign-off** — *Treasury sign-off: name* or *… sign-off pending*, with a **Sign off** text action. Editing after sign-off reopens it. MM non-interest products include the Advisory Board; Charges need **Finance** (fees, charges, commissions) or **Tax** (taxes).
  * **No precedence clash** (Charges, CHC-002).
  * **NDF settings** (FX NDF).
* **Submit for approval** stays disabled with its reason until every item is done (FXC-008, MMC-008, RPC-008, CHC-012).
* FX, MM and Repo summaries use the same ReadinessPanel as Collateral (decision: match Collateral).
* Export PDF prints the readiness and the references ahead of the tabs.

The Debt product view has its own readiness (§11.1); Collateral has its own Configuration Summary (§10.3).

---

### 18T.14 Approval (maker-checker)

* Every create, change, retirement and deactivation needs a **second user** to approve: four-eyes, segregation of duties. The maker cannot approve their own change: the approval banner shows *You can't approve your own change* instead of Approve.
* The BRDs name an **Approver** role, set up in Administration (Users and roles is a BRD prerequisite owned by Security); they don't name a specific person or team.
* **In the mock app:** the signed-in user is always **Pamela Ogochukwu (Administrator)**; tasks go to Home › My Work, addressed to the seeded approver **Omotoyosi Iodeyeyiwa**; seeded pending records were "submitted" by **Sarah Ojomo**, so Pamela can approve those. Roles are not checked — any user other than the maker can approve — and the summary sign-offs are recorded by whoever is signed in. Anything Pamela submits can't be approved in the demo (no second user to switch to).
* Rejected records are fixed and resubmitted in place; live records hold the change until approved.

---

### 18T.15 How products reach the deal screens

`data/productLink.js`, `config/dealProducts.js`, `data/dealMath.js`, `data/deals.js`.

#### 18T.15.1 Pick list

Operation › Deals books Money Market, Repo and FX deals only on products that are **live** (Active, or Active with a change or a retirement waiting for approval) and effective that day:

| Deal screen | Products offered |
|---|---|
| Deposit / Placement / Taking | MM_TERM and MM_SECURED products |
| Lending | MM placements whose counterparty types are customers only |
| Call Account Trade / Call Deposit | The currencies of the MM_CALL product of that direction |
| Repurchase Agreement | Repo products |
| FX Spot | FX_SPOT pairs |
| Outright Forwards | Deliverable FX_FORWARD pairs |
| Swap | Deliverable FX_SWAP pairs |
| NDF | FX_NDF pairs |
| NDS | Non-deliverable FX_SWAP pairs |
| Bond / T-bill / Promissory note | The product of the instrument type (DI_BOND, DI_TBILL, DI_PN) |

A retired product leaves the list; deals already booked on it keep showing it.

#### 18T.15.2 Set-up

Each product becomes the set-up the deal screens use (code, direction, currency, rate band, day count, secured, call, term or open). The deal screens' old fixed set-ups (`config/dealFamilies.js`) are matched by code (`legacyId`) and only give a new deal its sample rate, tenor and counterparty; deals saved before the link still find their product. A call deposit's sample rate is kept inside the product's band.

#### 18T.15.3 Rules at Save (`productRuleErrors`)

The product must be live and effective on the trade date; counterparty type (MMD/RPD/FXD-016); currency or pair offered; tenor in range (MMD/RPD/FXD-002); amount rules (MMD-003, FXD-003); rate band (MMD-005, RPD-021). The FX margin tier (FXD-005) is a warning with a reason, against the product's tier for the counterparty type, pair and amount, and a new FX deal opens on the tier's margin (shown to the pair's decimals).

#### 18T.15.4 What the deal stores

`productRef` (product ID), `productVersion` and `productCode` (FX: the live product that fits the counterparty and pair).

#### 18T.15.5 Related deal-form change

**Process Action** was removed from every deal form (Money Market, Repo, FX, Debt and the older forms) on 30 Nov 2026: it is no longer required, and the approver's review no longer waits for it before Approve.

---

### 18T.16 Wording and layout rules for the product screens

* **Short labels and options.** A BRD's field names and option texts are a source, not the wording to copy. Keep them short but keep the proper financial term where it adds precision (*business day*, *forward points*, *profit share*): *Notice Period (days)*, *Counterparty default SSI*, *DVP*, *Auto-match*, *Above threshold*. Write words out when the full term is still short (*Minimum*, not *Min.*). No conditions in an option (no "(approval needed)"): they go in the ⓘ tooltip.
* **Tooltips, not helper text.** Nothing under a field; detail goes in its ⓘ tooltip, including the BRD code.
* **Codes and error messages keep the BRD's wording.**
* **Plain, grounded language** in callouts and dialogs; one or two sentences.
* **Recycle**, never "Delete". Only drafts are recycled.
* **One style per component**; reuse the deal screens' components (SetupLayout, tab track, accordions, Menu, RunProgress).
* **References are lookups** (`LookupField`).
* **Status as a pill next to the title**, not a form field.
* **Edit in place** on the view page; Activity in the side panel; no slide-out drawers to view a record.

---

### 18T.17 Seeded (mock) records

**FX Products**

| ID | Code | Type | Status |
|---|---|---|---|
| PRD-000301 | FX_SPOT_INTERBANK | FX_SPOT | Active v3 |
| PRD-000302 | FX_FWD_CORP | FX_FORWARD | Active v1 |
| PRD-000303 | FX_SWAP_INTERBANK | FX_SWAP | Active v2 |
| PRD-000304 | FX_NDF_INTERBANK | FX_NDF | Active (effective 02/11/2026; renamed from FX_NDF_USDNGN) |
| PRD-000305 | FX_SPOT_CORP | FX_SPOT | Active |
| PRD-000306 | FX_FWD_SME | FX_FORWARD | Pending approval |
| PRD-000307 | FX_NDS_INTERBANK | FX_SWAP (non-deliverable) | Active |
| PRD-000308 | FX_FWD_RETAIL | FX_FORWARD | Draft |

**Money Market**

| ID | Code | Type | Direction | Status |
|---|---|---|---|---|
| PRD-000201 | MM_PLC_FIXED_INTERBANK | MM_TERM | Placement | Active v2 |
| PRD-000202 | MM_TKG_FIXED_CORP | MM_TERM | Taking | Active |
| PRD-000203 | MM_PLC_FLOAT_USD | MM_TERM | Placement | Active |
| PRD-000204 | MM_CALL_IB_NGN | MM_CALL | Placement | Active |
| PRD-000205 | MM_MUD_INV_NGN | MM_MUDARABAH | Taking | Pending approval |
| PRD-000207 | MM_PLC_SECURED_INST | MM_SECURED | Placement | Active |
| PRD-000208 | MM_TKG_SECURED_INST | MM_SECURED | Taking | Active |
| PRD-000209 | MM_PLC_CBN_SDF | MM_TERM | Placement | Active |
| PRD-000210 | MM_LND_TERM_CORP | MM_TERM | Placement (lending) | Active |
| PRD-000211 | MM_LND_SECURED | MM_SECURED | Placement (lending) | Active |
| PRD-000212 | MM_CALL_DEP | MM_CALL | Taking | Active |
| PRD-000213 | MM_PLC_FIXED_SME | MM_TERM | Placement | Draft |

**Repo**

| ID | Code | Type | Direction | Maturity | Status |
|---|---|---|---|---|---|
| PRD-000502 | RR_CLASSIC_INTERBANK | REPO_CLASSIC | Reverse repo | Term | Active |
| PRD-000503 | RP_CLASSIC_INTERBANK | REPO_CLASSIC | Repo | Term | Active |
| PRD-000504 | RR_CLASSIC_OPEN | REPO_CLASSIC | Reverse repo | Open | Active |
| PRD-000505 | RR_BSB_INTERBANK | REPO_BSB | Reverse repo | Term | Active |
| PRD-000506 | RR_CORP_SECURED | REPO_CLASSIC | Reverse repo | Term | Draft |
| PRD-000507 | RP_CBN_SLF | REPO_CLASSIC | Repo | Term | Active |

**Charges**

| ID | Rule type | Charge type | Name | Status |
|---|---|---|---|---|
| COM-000101 | Commission | BROKERAGE | Brokerage, standard slab (precedence 50) | Active |
| COM-000102 | Commission | BROKERAGE | Brokerage, agreed (Broker A) — 0.30% of interest, precedence 10 | Active v2 |
| COM-000103 | Commission | INTRODUCER | Introducer commission — AGENT_D 70% cash (WHT_COMM), RM_SALES_01 30% sales credit | Active |
| CHG-000201 | Charge | TRANSFER | Funds transfer charge — flat 1,000 | Active |
| FEE-000301 | Fee | CUSTODY | Custody fee — accrual 0.04% monthly, no cash | Active |
| FEE-000302 | Fee | COUPON_COLLECT | Coupon collection charge | Active |
| TAX-000401 | Tax | VAT | VAT on charges — 7.5%, added | Active |
| TAX-000402 | Tax | WHT_COMM | WHT on commissions — withheld; resident company with TIN 5%, without 10%, individual 10%, non-resident 10%; government exempt | Active |
| CHG-000202 | Charge | CANCELLATION | Deal cancellation charge | Pending approval |
| CHG-000203 | Charge | EARLY_BREAK | Early termination charge | Draft |

**Collateral agreements**

| ID | Name | Type | Status |
|---|---|---|---|
| COL-AGR-000300 | CBN Pledge Facility | Central bank pledge | Active |
| COL-AGR-000318 | ZENITH Interbank (NMRA) | Interbank (NMRA) | Active |
| COL-AGR-000355 | ACCESS Interbank (NMRA) | Interbank (NMRA) | Active |
| COL-AGR-000377 | CITI-NY Interbank (NMRA) | Interbank (NMRA) | Active |
| COL-AGR-000430 | SCB-LON Interbank (GMRA) | Interbank (GMRA) | Active |
| COL-AGR-000402 | Customer Secured Standard | Customer secured | Active |
| COL-AGR-000410 | Customer Lien Standard | Lien | Active |
| COL-AGR-000420 | Custody Standard | Custody | Active |
| COL-AGR-000441 | JPM Institutional pledge | Institutional pledge | Pending approval |

**Haircut schedules:** HCS-000101 Interbank repo: FGN and CBN securities · HCS-000102 Secured placements · HCS-000103 Central bank facility (margin ratio 1.05) — all Active.

**Debt products:** PRD-000401 DI_BOND (Active, effective 02/01/2026) · PRD-000402 DI_TBILL (Active, effective 02/01/2026) · PRD-000403 DI_CP (Pending approval) · PRD-000404 DI_PN (Active; counterparty type Corporate added).

**Debt instruments:** DI-0001847 CORP_A 6.375% Sr Notes 2037 (XS2703150412) · DI-0001848 TBILL 182D 09/07/2027 (NGTB27070902) · DI-0001849 FGN 15.45% MAR 2034 (NGFGN2034035) — Active; DI-0001850 CORP_A FRN NIBOR 3M + 95 2030 — Draft.

---

### 18T.18 Validation messages and codes

Messages as shown under fields (codes in brackets). Required-field messages (*Enter the product code.*, *Choose at least one desk.*…) are omitted where obvious.

**FX:** Product code already exists (FXC-001) · Use capital letters, digits and underscores only · Product type is not allowed in this banking regime (FXC-002) · FX_NDF is always Non-deliverable · Currency pair is inactive or missing spot lag or calendars (FXC-003) · Margin tiers overlap or leave a gap (FXC-004) · Fill in every margin tier · Max override must be at least the margin · Not a tenor for this product type · Must not be shorter than the Minimum Tenor · Enter a time as HH:MM · Enter whole business days from 0 to 10 · An NDF can only be liquidated by cash settlement · Accounting template does not match the product type / is inactive · Cash flow template selected is inactive or does not match the product type (FXC-011) · Posting rule selected is inactive (FXC-007) · Effective To must be after Effective From · Keep it to 250 characters.

**Money Market:** Product code already exists (MMC-001) · Product type does not suit this banking regime (MMC-002) · Currency is inactive or missing a holiday calendar (MMC-003) · Add a rate band for each currency (MMC-004) · Non-interest settings are required for this type / Enter the indicative rate / Investor share between 0 and 100% / Choose the mark-up basis (MMC-005) · Floating rate needs an index and spread (MMC-012) · Reference index is not active · Choose a rate type of this product type · Must not be shorter than the minimum tenor · Notice 0 to 30 business days · Fixing lag 0 to 10 days · Choose one of the payment options · Cash flow template inactive or not matching type and direction (MMC-011) · Posting rule inactive (MMC-007) · Collateral agreement is inactive in Collateral Management (MMC-013) · WHT code is not active.

**Repo:** Product code already exists (RPC-001) · Repos are not allowed in this banking regime (RPC-002) · Currency inactive or missing a calendar (RPC-003) · A buy/sell-back is always term · Floating rate needs an index and spread (RPC-012) · Notice 0 to 5 business days · Standard agreement inactive (RPC-005) · Posting rule or template inactive or not matching the direction (RPC-007) · Cash flow template does not match the type and direction (RPC-011).

**Charges:** Charge Type must be capitals, digits or underscore (CHC-001) · Same precedence and overlapping conditions (CHC-002) · Precedence 1 to 999 · Effective To after Effective From (CHC-003) · Trigger event not allowed for this rule type (CHC-004) · Maximum is below minimum (CHC-005) · Parent charges form a circular link (CHC-007) · Included in settlement cannot use a fixed currency (CHC-008) · Included in settlement needs net price, except tax (CHC-009) · Commission shares must total 100.00% (CHC-010) · Template inactive (CHC-011) · Agreement reference required for a named counterparty (CHC-015) · Agreement is not active · {product} does not publish {base} (CHD-007) · Lag 0 to 365 · Due day 1 to 28 · Rate 0 to 100 on every row.

**Collateral:** An active agreement of this type already exists for this bank (COL-004) · Haircut bands overlap or leave a gap (COL-005) · Attach the signed document before approval (COL-034) · {type} is a {scope} agreement · Signed date cannot be in the future · Review date must be after the signed date · Threshold 0 to 100 · Swap buffer must be fewer days than the notice lead time · A schedule with this name already exists · Effective From today or later · Choose an active haircut schedule.

**Debt product:** Required fields (DIC-002) · Code already exists (DIC-001) · Legal entity not active (DIC-005) · Effective To after From (DIC-006) · Discount Pricing Basis required for issues without coupons (DIC-007) · Decimals 0 to 12 (DIC-008) · Template not active: deals in {measurement} books would be refused (DIC-012) · Withholding tax code required when Taxable · Back-value 0 to 30.

**Debt instrument:** ISIN not valid (DIC-014) · ISIN already used (DIC-015) · Maturity after interest start (DIC-016) · Rate outside the allowed range (DIC-017) · Ex-days 1 to 60 / option schedule rules (DIC-018) · Amortisation dates (DIC-019) · Currency not set up for the product (DIC-009) · Minimum denomination ≥ face value (DIC-010) · Issuer or country blocked by sanctions (DIC-022) · Interest basis not allowed for the product · An issue without coupons repays in one bullet · Floor not above the cap · Reason required to override derived HQLA or risk weight.

---

### 18T.19 Decisions taken

| Decision | Where |
|---|---|
| Product forms use the deal form's layout (SetupLayout) | All product forms |
| Short labels and options; detail in tooltips | All product forms (§16) |
| FX Recycle only for drafts; *Allowed with approval* wording | FX |
| FX_NDF_USDNGN renamed FX_NDF_INTERBANK (no currency in the name) | FX seeds |
| USD/NGN spot lag set to 2 | Currency pairs |
| Accept ZENITH's 5% haircut (from its schedule) over the BRD's 8% | Repo simulation |
| FX, MM and Repo summaries use the same ReadinessPanel as Collateral | Summaries |
| Collateral checklist: add *Users and roles*, remove the schedule line; make it collapsible with a slide animation | Collateral summary |
| Debt product Readiness made collapsible | Debt product view |
| Cashflow Engine removed from the Products menu (not a product) | Navigation |
| Create pages open blank, Tab fills a sample | All product create pages |
| Status pill next to the title instead of a Status field | All product forms |
| Bank-policy fields show the policy value (new and mock records) | FX, MM, Repo, Charges, Collateral |
| Settlement methods from Domain Data | FX, Repo, Debt |
| Directions as a dropdown: Buy Only, Sell Only, Both | FX |
| Product Type shown without the FX_ prefix | FX |
| Row tables: × on each row, + after it on the last row; required tables keep at least one row | All product forms |
| Multi-pick lookups on one line: two chips, or one chip and +N more (opens the pop-up) | All lookups |
| View pages laid out like the deal view page | All product view pages |
| Header: Edit + More menu | All product view pages |
| Shorter confirmation dialogs | All product pages |
| Simulation: progress modal, result in the form, Fix | Simulation pages |
| Reuse the Accruals run progress (shared `RunProgress`) | Simulation modal |
| No "Not run yet" empty state | Simulation pages |
| Process Action removed from deal forms | Operation › Deals |
| Legal Entities and Desks removed from the FX, Money Market and Repo forms (and the *Dealers entitled* readiness line with them) | FX, MM, Repo |

---

### 18T.20 Not built yet, and open questions

**Not built**

* **Charges, deal side and after-deal:** SCR-04 Charges tab on the deal screens and SCR-04A Explain dialog, SCR-05 Charge Transactions with SCR-05A Waive or Adjust, SCR-06 Tax and Commission Payables. The deal screens still show a static charges set-up.
* **Cashflow Engine:** not part of Products; not built here (an attempt was undone on 30 Nov 2026; it will be handled by someone else).
* **Linking still to do:** deal collateral → Collateral Management agreements and schedules; debt deals → Configuration Debt Instruments (deals still pick from the deal screens' own instrument list); product defaults filling deals (settlement, confirmation, accounting); limits product scope.
* **Approval roles** are not checked; there is no switch-user in the demo.
* **Font:** Euclid Circular A is set in CSS, but the font files are not in `public/fonts`, so most viewers see the system font.

**Open questions (for the team lead)**

* Which Administration role approves products, and does it differ per product (Treasury for FX, Finance for Charges…)?
* Should the demo have a "switch user" to show the full maker-checker flow?
* Charges: by its BRD it is a shared engine rather than a product — should it move out of the Products menu (its own Configuration item, with transactions and payables under Operation)? Who owns it now?
* Statuses wording across products and deals; product vs deal wording mismatches.
* Cashflow Engine tabs on the deal screens; swapping the deal form fully to SetupLayout.

---

### 18T.21 Change history

| Date | Change |
|---|---|
| Nov 2026 | FX Products built (SCR-01 to SCR-03), then Collateral Management, Debt Instruments, Money Market, Repo |
| Nov 2026 | Product forms moved to SetupLayout; labels and options shortened; tooltips (FieldInfo); Margin Tiers overflow and Settlement Form wrapping fixed |
| 26 Nov 2026 | Product changes migrated into the team's main project; products linked to the deal screens (pick list + product rules) |
| Late Nov 2026 | Charges built from its BRD (SCR-01 to SCR-03) |
| 30 Nov 2026 | Cashflow off the Products menu; create pages open blank with Tab fill; status pill by the title; bank policy values on forms and mock records; settlement methods from Domain Data; FX Directions on one row; view pages like the deal view page; Edit + More menu; shorter confirmations; simulation progress modal, result in the form and Fix; shared RunProgress; How column filled on every preview row; Process Action removed from deal forms; Legal Entities and Desks removed from the FX, MM and Repo forms; FX Directions as a dropdown and Product Type without the FX_ prefix; multi-pick chips on one line with +N more |

---

### 18T.22 Glossary

| Term | Meaning |
|---|---|
| Product | A tradable offer set up in Configuration › Products (e.g. FX_FWD_CORP) |
| Instrument | A debt issue (ISIN) built on a debt product |
| Charge definition | One fee, charge, commission or tax rule |
| Agreement | A collateral agreement with a counterparty (NMRA, GMRA, pledge, lien, custody) |
| Haircut schedule | Eligible collateral and haircut bands by instrument type and remaining life |
| Bank policy | The bank's defaults, used when an optional product field is blank |
| Simulation | A test deal run against the product; nothing is booked |
| Configuration Summary | The page where readiness is checked, sign-offs are recorded and the product is submitted |
| Readiness | The checklist that must be complete before Submit |
| Sign-off | A function's (Treasury, Finance, Compliance, Tax, Advisory Board) confirmation of the product's settings |
| Maker / Checker | The person who makes a change / the second person who approves it |
| Live | Active, or Active with a change or retirement waiting for approval |
| Retire / Deactivate | Take a product off the deal screens; deals already booked keep it |
| Recycle | Remove a draft (only drafts) |
| NDF / NDS | Non-deliverable forward / swap |
| BSB | Buy/sell-back repo |
| WHT / VAT | Withholding tax / value added tax |
| SSI | Standing settlement instruction |
| CSD | Central securities depository |
| BRD codes | FXC/FXD (FX), MMC/MMD (Money Market), RPC/RPD (Repo), CHC/CHD (Charges), COL (Collateral), DIC (Debt) — C = configuration, D = deal |

## 18U. Configuration → Cash Flow (Cash Flow Templates)

**Rebuilt 10 Dec 2026.** The read-only page of 3 Dec (Layouts · Rules · Prerequisites tabs, `data/cashflow.js`, `CashFlowPage.jsx`) is gone. Configuration › Cash Flow now holds the **cash flow templates** that deals name on their Cash Flow Schedule (CFT_MM_TERM_01 and so on): a table, a New page and a view. This departs from the Cashflow Engine BRD's "derive, not configure" on the user's instruction; layouts, flow types, columns and the worked examples still come from **EGORA-BRD-CF-001 v2.0** Part 2.

**Rule: nothing repeated.** A template never asks for what the product, the debt issue or the deal already holds: day count, calendar, start date rule, payment options / default payment, payment date rule, rate reset frequency, fixing lag, capitalisation, WHT (products); coupon dates, frequency, business day convention, roll day (debt issue); amount, rate, dates (deal). Debt templates therefore have no date settings.

**Files:** `src/data/cashflowTemplates.js` (types, layouts, flows, columns, store `cftStore`, `validateTemplate`, seeds, `previewOf`), `src/pages/CashFlowPages.jsx` (`CashFlowRoutes`: list, New, view), `src/pages/CashFlow.css` (prefix `cft-`). Routes `/configuration/cash-flow`, `/new`, `/:id` (`?edit=1` opens Edit). Crumbs Home › Configuration › Cash Flow › New / <code>. Global search lists templates (kind Products) and "New Cash Flow Template".

> **11 Dec 2026, on the user's instruction:** the template no longer picks a *Cash Flow Type*. It picks a **Product**: the product subtype, named as in Domain Data › Product Category (Money Market Term · Money Market Call · Money Market Secured · Repo · FX Spot · FX Outright Forward · FX Swap · Bond · Treasury Bill / CP / PN). The flows are now called **Flow Type** (Placement / Drawdown, Interest, Instalment, Maturity, Settlement, Coupon, Repo Start / End, Securities Receipt / Return, FX Delivery, Tax, Fee — BRD 8.1) and follow from the Product. The multi-select of attached products is labelled **Sub Products** (list column, summary card and Basic Details row too). Internally the field is still `type` (`CF_TYPES`). Labels below that say Cash Flow Type / Flows Included read Product / Flow Type; the list columns are Product and Flow Types, the view card is Flow Type, the form section is Schedule, Flow Type and Columns.

### 18U.1 The template

| Field | Choices | Shown for |
|---|---|---|
| Template Code* | capitals, digits, `_`, 3–40, unique; locked after create | all |
| Template Name* | text | all |
| **Product*** (was Cash Flow Type) | Money Market Term · Money Market Call · Money Market Secured · Repo · FX Spot · FX Outright Forward · FX Swap · Bond · Treasury Bill / CP / PN | all; changing it resets products, flows, settings and columns |
| Layout | read-only, from the type: Money market (SCR-03) · Repo (SCR-04) · FX delivery (SCR-05) · Bond (SCR-01) · Discount (SCR-02) | all |
| Products* | multi-select of the type's family (MM, Repo, FX, Debt Products); a product sits on one template only ("PRD-… is already on CFT_…") | all |
| Description | text field (beside Products) | all |
| Principal Repayment | Bullet · Amortising | MM term |
| Instalments* | Monthly · Quarterly · Half-yearly | MM term, Amortising |
| Business Day Convention | Following · Modified following · Preceding | MM, Repo |
| Accrual Dates | Unadjusted · Adjusted | MM, Repo |
| Net by Currency Row | Show · Hide | FX swap |
| **Flow Type** (was Flows Included) | toggle chips; locked chips (lock icon) are always on | all |
| Opens Showing | All rows · Interest · Principal · Next 12 months | MM, Bond; set on the Preview, above its table |
| **Columns Shown** | toggle chips of the layout's columns; #, Flow Type, Payment Date, Total, Amount, Ccy, Status locked | all |

Flows per type (locked first): MM term bullet — Placement / Drawdown, Maturity; Interest, Tax, Fee · MM term amortising — Placement / Drawdown, Instalment; Tax, Fee · MM call — Placement, Interest, Maturity; Tax, Fee · MM secured — Placement, Maturity, Securities Receipt, Securities Return; Interest, Tax, Fee · Repo — Repo Start, Repo End, Securities Receipt, Securities Return; Tax, Fee · FX — FX Delivery; Fee · Bond — Settlement, Coupon, Maturity; Tax, Fee · Discount — Settlement, Maturity; Tax, Fee.

Columns per layout: MM `# · Flow Type · Accrual Start · Accrual End · Days · Payment Date · Opening Principal · Rate % · Principal · Interest · Total · Status`; Bond the same with Face for Opening Principal; Discount `# · Flow Type · Payment Date · Face · Discount Rate % · Price · Principal · Discount · Total · Status`; Repo `# · Leg · Flow Type · Payment Date · ISIN / Ccy · Nominal · Rate % · Principal · Interest · Total · Status`; FX `# · Leg · Flow Type · Payment Date · Ccy · Amount · Rate · Status`.

Every field with choices has an ⓘ (what it means, how Egora uses it, what the value does).

### 18U.2 Screens

* **Table** — title *Cash Flow Templates*; toolbar: search (code, name, type, product), Filter (Cash Flow Type, Status), **+ New Template** small, right. Columns S/N · Template Code (link) · Name · Cash Flow Type · Layout (grey) · Products (two names, or first + "+n") · Flows (count) · Status · ⋯ (View, Edit, Deactivate / Activate, Recycle). Row opens the view.
* **New** (reorganised 11 Dec 2026) — FormLayout with the layout toggle, opens prefilled (CFT_MM_TERM_02, SME Fixed Placement). Full-width titled sections, fields four to a row like the Product forms (`cft-grid`; two on the narrow layout): **Basic Information** (product first, 11 Dec 2026: Product · Sub Products · Template Code · Template Name, then Layout · Description (three columns)) · **Schedule, Flows and Columns** (one section, every field in one row and a little smaller (32px inputs, 12px labels on one line) so the Preview sits higher: the type's settings, then Flows Included and Columns Shown as multi-select dropdowns that read "5 of 5 flows" / "12 of 12 columns" with no chips under them; open, the fixed ones are ticked with a lock and can't be cleared (MultiSelectField `summary`, `chips={false}`, option `locked`). Columns are at least as wide as their labels; where it is too tight (six fields under ~980px, five under ~720px, e.g. Edit beside the list) the row becomes two rows of three; `cft-row`) · **Preview**. *Opens Showing* is not a field: it is a small segmented control (All rows · Interest · Principal · Next 12 months) on the right of the Preview's sample-deal line, above the table, and the preview follows it. Cancel · **Create Template** → the new template's view, toast "<code> created".
* **View** (reorganised 11 Dec 2026) — list left (search, name + code) / template right: RecordHero (Waves icon, name, "code · type", status), FactCards (Cash flow type, Layout, Products, Last updated), then accordion cards (AccordionCard, each with a summary line): **Basic Details** (open; a full-width KvTable: Template code · Template name · Cash flow type · Layout · Description · Products (one per line, name + code, each linking to its product) · Status · Created) · **Schedule** (table Setting | Choice; only when the type has settings) · **Flows Included** (the form's compact chips, read-only, in one row: lock = always on, purple = included, dashed and struck = left out; a small key on the right) · **Deal Cash Flow Tab** (read-only Opens showing tabs with the one it opens on picked out, then a table On the tab | Columns: one row each for Always, Shown, Hidden, columns as chips) · **Preview** (open; edge-to-edge table, scrolls sideways when wide); Activity panel; Recycle box at the bottom. Header: Edit, Deactivate / Activate. **Edit** turns the right side into the same form in place, Cancel / Save in the header.
* **Preview** — the deal's Cashflows tab as the template shapes it, on the BRD's worked example for the type ("Sample deal · …"): only the chosen columns and flows, Status as small Fixed (green) / Projected (amber) tags, Net by currency rows for a swap, and a totals row ("n flows", Principal, Interest, Discount, Total) except where the sample leaves rows out (the bond's "… 14 more coupons").

### 18U.3 Seeds and deals

Ten templates, each with its products: CFT_MM_TERM_01 (PRD-000201, 202, 203, 209), CFT_MM_LOAN_01 (amortising, quarterly; PRD-000210), CFT_MM_CALL_01 (204, 212), CFT_MM_SECURED_01 (207, 208, 211), CFT_REPO_01 (502–505, 507), CFT_FX_SPOT_01 (301, 305), CFT_FX_FWD_01 (302, 306), CFT_FX_SWAP_01 (303, 307), CFT_DI_BOND_01 (401), CFT_DI_TBILL_01 (402–404). Mudarabah Investment (205), Interbank NDF (304), Retail Forward (308) and SME Fixed Placement (213) have none, so the New sample can use 213.

On the deal screens, **Cash Flow Template** under the Cash Flow Schedule links to the template's view (`TemplateLink` in `DealFamilyTabs.jsx`, looked up by code with `templateByCode`). Deactivate and Recycle ask first; Recycle warns how many products are left without a template.

---

## 18V. Rates (own module; was Static Data → Rate Engine)

> **Since 7 Dec 2026** the Rate Engine is **Rates**, its own sidebar module (`Percent`, after Static Data) with the six pages as its sub-menu. Addresses moved from `/static-data/rate-engine/<seg>` to **`/rates/<seg>`** (`RATE_BASE` in `data/rates/config.js`); old addresses forward (`Moved` in `App.jsx`). Breadcrumbs read **Home › Rates › <page> › <record>**. Reviews in Home › My Work come *from Rates*.

**Built 3 Dec 2026 from the user's *Rate Engine Build Blueprint*, in Egora terms.** It is the single source of every rate. It defines each rate once (a *rate type*), fixes it from market sources into one official value per date, and serves it with a status. Nothing was added beyond the blueprint.

### 18V.1 Menu and addresses
Sidebar › **Rates** (`Percent` icon, a top-level group after Static Data; until 7 Dec 2026 a fold-out in Static Data) lists five pages under `/rates/<seg>`. There are no tabs and no Approvals page. **Rate Sources** (8 Dec 2026, was Rates › Sources) is a plain link in **Configuration**, after Market Risks, at `/configuration/rate-sources` (`RATE_SOURCES_PATH`); the page is unchanged apart from its title "Rate Sources", crumbs Home › Configuration › Rate Sources, and `/rates/sources` forwards to it.

| Page | Address | Badge |
|---|---|---|
| Fixings (page "Fixing Desk") | `fixings` (`?fixing=<id>` opens the fixing view) | Count waiting for review |
| Rate Types | `rate-types`, `rate-types/new`, `rate-types/<key>` | — |
| Board Rates (page "Board Rates & Quotes") | `board-rates` (`?version=<id>`) | — |
| History & Lookup | `history` (`?inst=<instrument>`) | — |
| Exceptions | `exceptions` (`?exception=<id>`) | Count open |

Breadcrumbs read Home › Rates › <page> › <record> (`hooks/useRateCrumbs.js`).

### 18V.2 Review without an Approvals screen
- **Who acts** is the signed-in user.
- **Where review happens:** every list shows a **Status**. The record's view carries an amber **review panel** with the proposal, the evidence, and **Approve / Decline**. The panel is **slim** (8 Dec 2026): padding 8 × 12, a 3 px amber left edge; one line holds *Waiting for approval* · *Prepared by …* on the left and small (30 px) Decline / Approve on the right (or the "you cannot approve" note); the change sits under it as an inline list (field, old struck through → new in bold, *v1.0 → v1.1*), and a tolerance change adds one amber warning line, not a callout box. No second "This version is awaiting approval" strip. For fixings the buttons read **Approve and publish / Reject and collect again**.
- **The preparer cannot approve.** They see *You entered this value, so you cannot approve it* (or *You requested / proposed this…*).
- **My Work:** each waiting item is also a task in **Home › My Work** (`useRateTasks`) that opens the same view.
- **Until approved, nothing is used:**
  - a pending fixing is PROVISIONAL;
  - a pending rate-type change leaves the active version in force;
  - a pending board rate leaves the current one in force.
- **Seeded item:** the seed holds one change prepared by a colleague (Chinedu Okafor: Term SOFR source agreement 0.5 → 0.75), so a reviewer has something to decide.

### 18V.3 Screens
- **Every page header** has the rates clock chip (*Thu 3 Dec · 10:30 WAT*). Its menu holds the demonstration controls:
  - **+30 min** collects every expected fixing whose time has passed, and expires quotes;
  - **Next business day** moves to 08:30 with today's fixings expected;
  - **Reset**.

  The plain-words help for each page sits behind the ⓘ beside its title.
- **Fixing Desk:** the header button is **Collect everything due now**. Below it:
  - an amber *Source conditions* banner when a source is not healthy;
  - a red banner naming fixings from earlier days that are still expected, missing or pending;
  - six tiles: Published · Ready to publish · Waiting for their time · Awaiting approval · Carried · Missing (red above zero);
  - **the day's fixings:**
    - Rate, with the key beneath;
    - Fixing time: "in 1 h 30 min", or a red "due now". Derived rates show "when inputs publish";
    - Status · Value · Previous;
    - Change, red beyond the move tolerance;
    - Source used;
    - Each row ends in the standard **⋯** menu (9 Dec 2026; no buttons in the row): **View details** (opens the fixing view) and, on expected and missing rows, **Collect now**. Collect now collects the quotes and runs the checks, then opens the fixing view; it never publishes by itself. When every check passes the fixing waits as **Ready to publish** (blue) until the person presses **Publish** in the view; a failed check (or a rate type that always needs a second person) sends it to *Pending approval* as before. Only the service’s own run at the fixing time (and *Collect everything due now*, which stands in for it) publishes automatically;
  - *Rates fixed on announcement*: Rate · Current value · Published · Source · **⋯** menu with **Enter new rate** (9 Dec 2026; not a row button).
- **Fixing view** (slide-out from the right):
  - value, how it was chosen, and the previous fixing;
  - a *Derived from* line for derived rates;
  - *Quotes collected*: Source · Instrument code · Quote · Time · Result (a discarded quote shows why);
  - *Checks*, each marked ✅, ⚠️ or ❌;
  - the manual or correction note, then the review panel;
  - Collected · Published · By.

  MISSING and CARRIED fixings show their banners; a READY TO PUBLISH fixing shows "Every check passed. Nothing uses this value until you publish it." The footer actions depend on the status: Collect now · **Publish** (ready to publish) · Carry previous (needs approval) · Manual fixing · Collect again · Correct this fixing · History · Close.
- **Manual fixing / Enter new rate** (pop-up):
  - fields: Value (unit), Evidence, and Reason (*Sources unavailable at the fixing time* · *Announced by the Central Bank* · *Every source quote was stale* · *Sources disagree beyond tolerance* · *Source quote rejected as wrong* · *Not enough valid sources* · *Administrator published after the fixing time* · *Set by a regulatory circular* · *Market closed or disrupted*);
  - the amber note *A manual rate always needs a second person…*;
  - a value and evidence are both required.
- **Correct a published fixing** (pop-up):
  - the note *A fixing is never edited…*;
  - Published value (read-only);
  - Corrected value, proposed as the published value × 1.002;
  - Reason;
  - *What used this fixing*.
- **Rate Types:**
  - **List columns:** Rate type · Family · Unit · Tenors · Fixes at · Sources, in order (the formula for derived rates) · Method · Tolerances · If missing (a red *block*, or *carry n d*) · Version · Status.
  - **New form:** **Define a new rate type** opens it with the two-column layout toggle, filled with the blueprint's defaults.
  - **A rate type's page:** *What the rate is* as facts (four to a row), then **How it fixes** — four steps side by side, each a faint box washed at the top with its pastel tone and joined by small chevrons in round chips. Each step: a white icon square, *Step n* + title, a large headline value with a short line under it, a dashed divider, then its rules. **Collect** (sky — headline the fixing time or *On announcement*; sources in order as numbered chips, oldest acceptable quote, calendar) → **Check** (mint — headline *3 checks · all must pass to publish*; each check a ticked line: move tolerance, source agreement, valid sources needed) → **Choose the value** (lavender — headline the method; decimal places, unit) → **Publish** (peach — headline *Automatic* or *Second person*; if no fixing). Derived types show **How it is derived** as three steps: Wait for the inputs (*n inputs*) → Compute (function, formula, spread, rounding) → Publish. Two steps to a row on narrow screens. Edit still swaps in the four-section form.
  - **Editing:** **Edit** turns the facts into the form in place, under the note *Changes create version n and need a second person's approval*. Sources are picked as numbered chips; the order is the priority.
  - **Review panel:** each changed field, old → new, with the tolerance warning when a tolerance changes.
  - **Owner** is a dropdown (8 Dec 2026) of the active values of the Domain Data domain **`rateType`** — Treasury, Trade, Credit, Online Banking, Retail Banking, Corporate Banking, Finance, Risk Management, Compliance (stored by name; an owner no longer active stays selectable on a record that has it).
- **Rate Sources** (Configuration › Rate Sources since 8 Dec 2026):
  - **Four cards:** FMDQ, Refinitiv, Bloomberg, Central Bank of Nigeria. Each has a health pill, what it provides, *Primary for*, *Fallback or cross-check for*, and a *Condition (demonstration)* dropdown: Healthy · Down · Sending stale quotes · Sending a wrong value.
  - ***Instrument mapping*:** each Egora instrument against each source's code. A dash means the source is not permitted; an amber *(to be mapped)* means it is permitted but has no code.
  - ***Collection log*:** the latest 12, green when every quote arrived.
- **Board Rates & Quotes:**
  - ***Current board rate*:**
    - the mid and its basis;
    - Segment · Margin · We buy USD at · We sell USD at;
    - three margin inputs;
    - the latest market rate;
    - **Propose a new board rate**.
  - ***Quote for a transaction*,** beside it:
    - **Currency** first (8 Dec 2026): chips (`TickList single`, radio buttons) of USD plus every currency with an active close against USD (EUR, GBP); **exactly one** is picked, USD by default — picking another replaces it;
    - Counterparty wants to: *Buy <currency> from us* / *Sell <currency> to us* for the picked currency; a non-USD rate is the USD board rate × the currency's close against USD;
    - Segment, Amount (<currency>);
    - the live Rate and NGN;
    - **Issue quote**.
  - ***Quotes issued*:** a valid quote's row ends in the **⋯** menu with **Use on a deal** (9 Dec 2026; not a row button).
  - ***Board-rate versions*:** a Status column. A row opens its view with the review panel.
- **History & Lookup:**
  - an instrument picker in the header;
  - the last 14 fixings as bars (carried days in amber), with low and high;
  - *What would a module get?*: pick a date to see the value, unit, answer status and its sentence;
  - the latest 30 fixings, all versions, with superseded values struck through. A row opens the fixing view.
- **Exceptions:**
  - **Tiles:** Open · Blocking (red above zero) · Waiting for review · Resolved today.
  - **Filters:** search; Status (Open means not resolved, the default) · Class · Type · Rate or source; and a date.
  - **Columns:** Exception (id beneath) · Class · Rate or source · Raised · What happened · What it blocks · Age (red past the type's limit) · Status. Blocking exceptions come first, then the oldest.
  - **The exception view** (opened from a row; redesigned 14 Dec 2026, CSS prefix `rte-xv-`):
    - title the type's label (e.g. *Mapping missing*), subtitle `TYPE · id`;
    - a headline card: the class icon on a tinted tile (Blocking red, Warning amber, Info blue), the class and status pills, then what happened in 15px;
    - four neutral fact boxes: Rate or source (code beneath) · Raised · Age (red past the type's limit; "Closed" and the resolved time once resolved) · Owner;
    - **What it blocks** and, once resolved, **Resolution** as neutral boxes with a small icon;
    - **What to do next** (open exceptions only): numbered steps by type, with **Open the fixing** / **Open sources**;
    - **History** as a timeline, newest first, each step with who and when; the note box sits under it (Enter or **Add note**);
    - footer actions: **Acknowledge**, **Take ownership**, **Close**.

    Exceptions the service resolves cannot be closed by hand. RATE_CORRECTED closes on acknowledgement.
  - **Seeded exceptions (since 14 Dec 2026, `seedExceptions` in the seed):** the page opens with work on it. Four are open: RATE_CORRECTED (Info) on NIBOR 1M yesterday, waiting for acknowledgement; RATE_MAPPING_MISSING on GBP/USD close (Bloomberg's code no longer recognised); RATE_STALE on USD/NGN close, acknowledged and owned by Chinedu Okafor (the board rate rests on yesterday's close); RATE_SOURCE_DISCREPANCY on NIBOR 3M (FMDQ against Refinitiv, beyond the 1% tolerance). Four are resolved, with their history: Bloomberg down this morning (counts in Resolved today), Refinitiv down two days back, a blocking RATE_FIXING_MISSED on NIBOR 6M two days back, and yesterday's USD/NGN tolerance breach approved by Femi Adewale. The badge reads 4.

### 18V.4 Engine (`data/rates/engine.js`, pure)
**Blueprint §7, exactly:**
- expect (§7.1);
- fetch, with staleness (§7.2);
- collect (§7.3), with the PRIMARY / MEDIAN / AVERAGE methods and the five checks. Check 2 is a warning only, and the exception takes the type of the first failing check;
- missing / carry, with `carryDays` enforced (§7.4);
- publish (§7.5);
- derived rates: CROSS / ADD_SPREAD / INVERSE recompute and supersede (§7.7);
- corrections (§7.8);
- serving: FINAL / CARRIED / PROVISIONAL / PREVIOUS / MISSING (§7.9);
- board rates and 5-minute quotes (§7.10).

**Open blueprint points, decided:**
- an on-announcement rate answers **FINAL** ("in force since …") until the next announcement;
- a newly approved announced rate supersedes the earlier one for that date;
- an approved carry becomes CARRIED.

RATE_STALE and RATE_MAPPING_MISSING are in the catalogue (filters, guidance) but are not raised yet, as in the prototype.

**Seed** (`seedState`):
- the business date (top bar) at 10:30;
- ten earlier business days, published from the market value;
- the two announced rates, once, on the first of those days;
- today's nine daily instruments, expected;
- the board rate, based on the previous close.

With a start of Thu 26 Nov 2026 it reproduces every Blueprint §16 figure (scratchpad test `ratetest.mjs`).

**Egora terms:**
- consumers → modules (Accrual Engine, Revaluation, Charges, Board Rates);
- customer → counterparty;
- "Use on a payment" → **Use on a deal**;
- the accrual run → the Accrual Engine run;
- workflow → Home › My Work;
- Kachasi instrument → Egora instrument.

**Files:**
- data: `data/rates/config.js` (addresses, wording, formatting), `engine.js`, `store.js` (actions, badges, My Work tasks);
- components: `components/RateBits.jsx` (pills, clock, fixing view, review panel, pop-ups);
- pages: `RateFixingPages.jsx`, `RateTypePages.jsx`, `RateDeskPages.jsx`;
- styles: `RateEngine.css` (prefix `rte-`).

Rate types are in the global search.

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
| **Desks** | `/administration/desks` | Built | Desks (§19.4A) |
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
| `/administration/desks` | Desks table (`?new=1` opens New Desk) |
| `/administration/desks/:id` | Desk view page (`?edit=1` opens the Overview in edit mode) |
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


### 19.4A Desks (renamed from Teams 26 Nov 2026 — menu, titles, labels, messages and URL say Desk; code names stay `team`; `/administration/teams` redirects) (`TeamsPage`, `TeamViewPage`, `data/teams.js`, `components/TeamMembers.jsx`)

**Purpose.** Named groups of system users (a desk, a team) that can be @mentioned by their alias and used where a module needs people, e.g. the members of a Trader group or Dealer group limit (§18H.3). Teams are kept for the page load only.

**List** (`/administration/desks`). `PageHeader` **Desks** with the **+** beside the title (→ `?new=1`). Standard `TableToolbar` (search "Search desk, alias or member…", no filters) + `DataTable` (10 a page; Members, Alias and Created sortable):

| Column | Content |
|---|---|
| S/N | position in the current sort |
| **Team** | name (500) with the description in grey under it |
| **Members** | `TeamMembers`: the first three **26px initials circles**, overlapping slightly, in the person's tone (`toneOf(name)`: one of six pastel tones); a grey **+N** circle with the remaining names in its tooltip; then a dashed round **user-plus** button. Hovering a circle shows a small red **×** that removes that person at once (toast "<name> removed from <team>"). |
| **Alias** | `@` + the name in lower case with hyphens (e.g. `@treasury-desk`), mono, purple; follows the name |
| **Created** | date |
| ⋯ | row menu: **View**, **Edit** (view with `?edit=1`), **Recycle** |

Clicking a row opens the team's view page.

**Add-member picker** (the user-plus button, shared by the list and the view): a **260px pop-up** under the button (above it when there is less than 320px below), portalled to `<body>` with `position: fixed`, kept inside the window (8px margin) and re-placed on scroll and resize. It holds a `SearchField` "Search people…" (focused on open) and a list of **active users not already on the team**, sorted by name, each row a 22px avatar, the full name and the username in grey. **Clicking a person adds them immediately** (toast "<name> added to <team>"); the list stays open for more. Empty: "No one matches." / "Everyone is already on this team." Esc or a click outside closes it. Because the page is zoomed (§4.3), its coordinates are divided by the zoom (§25.3).

**New Team** (md `Modal`, opens filled in like every create form): **Team Name** (required, unique, max 60), the alias it will get shown under it, **Team Email** (required, a valid address, unique across teams, max 120; opens as liquidity-desk@meristem.com; seeded teams use `<alias>@meristem.com`; errors "Enter the team email." / "Enter a valid email address." / "Another team already uses this email."), **Description** (max 200), **Members** (`MultiSelectField`, "Select people…", search "Search people…"). Create → toast "<name> created" and the new row; Save on the view → "<name> saved"; Recycle → "<name> recycled".

**Desk view** (`/administration/desks/:id`), list-left / record-right like every view page:
* **Left:** the teams (name, "alias · N members"), with search "Search team or alias…"; the current one highlighted; **+** in the page title opens New Team.
* **Right:** hero (alias tag, name, description); **Overview** as a compact strip — **Alias · Team Email** (a mailto link, one line, cut with "…", full address on hover) **· Members · Created · Created By** (a `PersonLink`); the header **Edit** swaps it for the form in place (Team Name, alias preview, Team Email, Description; Cancel / Save; a changed email is logged old → new).
* **Members (N)** — section head action "**Add member**" + the user-plus picker; a compact table, 10 a page: **Name** (initials + `PersonLink`), **Email Address**, **Role**, and an **×** to remove.
* **Activity** (side panel): created, edited (with the changes), members added and removed.
* **Recycle this team** strip at the bottom: "The people stay as users. This can’t be undone."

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
`PlaceholderPage`: wrapper `.placeholder` (flex column, gap 24, max-width 1800, centred) → `PageHeader` with the nav label → a `Panel` with `EmptyState` using the nav item's icon, title "**<Label> is on the way**", description "This module hasn’t been built yet. It will appear here once it’s ready." Applies to (19 Nov 2026) Static Data › Global Parameters, the seven Configuration › Products pages, Configuration › Processes (off the menu), the five Market Risk sections and Insights › Reports / Analysis. The title is the page's full label (e.g. "Repo and Reverse Repo is on the way").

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
| `teams.js` | Teams (name, alias, description, `memberIds` of system users, created / created by, activity); `addMember`, `removeMember`, `membersOfTeam`, `aliasFor(name)` | §19.4A |
| `people.js` | Which person's profile panel is open, and each person's generated activity (180), tasks, comments and calendar | §6.7C |
| `state/inbox.js` | 100 Inbox items (11 written, the rest generated), `markRead`, `clearItems`, `restoreItems`, `useInbox`, `useInboxUnread` | §10.3 |
| `myWork.js` | Home › My Work: coming-up items, resume tiles, the attention list, business figures | §10.1 |
| `limits.js` | Limit reference lists, panels, validation, seeds, usage, deals, hierarchy, alerts, requests, summary | §18H.5 |
| `settlement.js` | SSIs, agents, methods, transfers, message configs (kept for the SWIFT module), netting rules, controls | §18A2 |
| `businessRules.js`, `businessRulesSeeds.js`, `brUseCases.js`, `rulesEngine.js`, `ruleAssistant.js` | Business Rules: rules, versions, decisions, approvals, use cases, the assistant | §18R |
| `bpLibrary.js`, `bpLibraryData.jsx`, `bpLibrarySeeds.js`, `bpBlocks.js`, `bpWorkflows.js`, `bpRuns.js` | Business Process libraries, workflow designer blocks, workflows and the run engine | §18G.18 |
| `state/currentRole.js` | The active role from the avatar menu (localStorage `egora.role`, starts on Admin) | §5.5 |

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
  config/       navigation.js, staticData.js, icons.js, features.js (ACCOUNTING_ENABLED), limits.js, marketRisk.js,
                businessProcess.js, businessRules.js, dashboardCards.js, settlementEntities.jsx, dealProducts.js (deal
                catalogue, queues, addresses, the deal form), dealAreas.js (the deal form's other areas)
  data/         in-memory mock stores + reference data (accounts, countries, currencies, currencyPairs, domains,
                holidayCalendars, legalEntities, legalEntityTypes, additionalInfo, contacts, tradingBooks, fxReference,
                coreBanking.js, coreLegalEntities.js, lookups.jsx, approvalStore.js, auditTrail.js, bankProfile.js,
                mockData.js; deals.js, batchDeals.js; accounting.js, eodSetup.js, eodOps.js; Administration:
                adminAccess.js, adminStaging.js, authorityRegistry.js, bookAuthorities.js, workflowAuthorities.js,
                passwords.js, policies.js, roleAuthorities.js, systemRoles.js, users.js, teams.js, people.js; and the
                module stores listed in §21: limits, settlement, businessRules…, bp…, dashboards, dashboardData, myWork)
  hooks/        useBreadcrumbs, useRecordActions, use<Module>Actions (incl. useDealActions, useSystemRoleActions,
                useUserActions), useUnsavedChanges
  state/        theme.js (light / dark), activityPanel.js (the Activity side panel), inbox.js, currentRole.js,
                appVersion.js (fixed on Version 1; dead code, §23.2)
  styles/       global.css, dark.css (v11.css and v2.css: dead, never applied)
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
* **Fixed-position pop-ups and the page zoom.** `html { zoom: 1.05 }` scales `position: fixed` coordinates too, while `getBoundingClientRect()` and `window.innerWidth` report real screen pixels. A pop-up placed from a measured rect must divide by the zoom or it lands 5% too far right/down and can run off the window. The Teams add-member picker does this (19 Nov 2026); other measured pop-ups (`Menu`, `FilterSelect`, `ColumnPicker`, `PullMenu`, `NewDealMenu`) have not been checked yet (§25.3).
* Inbox items, teams, person activity and calendar connections reset on reload like every other store.

### 23.3 Corrections to older copies of this document
Standard input height is **36px** (not 41px); sidebar nav item gap is **2px** (not 1px); form section title rail is **180px** (not 220px); the Holiday Calendar form has **no** jump bar (only the Legal Entity *create* page does); Legal Entity create supports **multiple** inline Additional Information and Contact records; Legal Entity Types and Account Types are Domain Data domains; plain `FactCards`, the form card and several tiles do carry a 1px border; the `RecordHero` tag chip is filled purple-50, not bordered; Static Data categories are named **Country** and **Trading Book** and the pairs table is **Currency Pairs**; the master/detail view is no longer Account-only; the Legal Entity form **does** have a required Legal Entity Type field again (the earlier "don't reintroduce" rule is withdrawn).

### 23.4a What changed in this revision (2026-11-19)
A verification pass of the whole document against the code (§0, first entry): the app-wide sections (§1, §5.2, §5.5, §5.6, §8, §19.1, §20, §21, §22.3, §24) now match the current menu and routes, and Inbox, the person profile, Teams, the standing review rules and the framework rebuild guide have full sections (§10.3, §6.7C, §19.4A, §2.14, §25).

### 23.4 What changed in the revision of 2026-11-03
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
4. Build the shell: `AppLayout` (state, Activity-panel and person-panel push), `Sidebar` (+ `SubPanel` with its fold-outs — one open at a time — sidebar look switch, tenant card), `Topbar` (+ breadcrumbs hook, markets drawer, Inbox icon with unread count, account menu with the one-click theme toggle and the Roles sub-menu), `state/theme.js` + `dark.css`, `state/activityPanel.js` + `ActivityPanel`, `PersonLink` + `PersonPanel` (§6.7C), `AttributeGrid`.
5. Add `config/navigation.js`, `config/staticData.js`, `config/features.js` and the module configs, then `approvalStore.js`, `auditTrail.js` and the mock data modules (§21), then pages in this order: auth (username + two-factor) → Home (My Work, Dashboard) and Inbox → the shared master/detail CSS (§11.4) → Static Data: Account (with `PullMenu`/`PullAccountModal`) → Country (+ `PullCountriesModal`) → Holiday Calendar → Currency/Currency Pairs → Legal Entity (+ AI, Contact, `PullEntityModal`) → Trading Book → Domain Data → Configuration: Business Rules, Limits, Settlement, Processing Cycle Setup, Dashboards (Accounting only if its flag is on) → Business Process → Operation › Deals (picker, form, review page, view, approver review, batch upload) and Processing Cycle → Administration (`AdminLayout`, `AdminStagedBar`, Authority, Roles, Users, Teams, Security Policy, Audits; Book/Workflow Authority routed only) → placeholders and Not found.
6. Wire `useBreadcrumbs`, the `use<Module>Actions` hooks, `useUnsavedChanges`, quick-fill, CSV/Excel export, and the success/toast flows.
7. Walk through the app (in both themes): sign in with OTP and with Authenticator; create a deal → review page → submit → approve it from Home › Workflow; upload a batch file, edit a cell, add and remove a row, submit; open the Activity panel and post a comment and an email; pull accounts (individual and multiple), countries and a legal entity; open each module's details page, use the mini list, "+", Edit in place → Save (banner shows "Changes pending approval"), Deactivate, and find Recycle only at the bottom. In Administration: create a role, configure its authorities, add a user, change a policy, then **Save all for approval** and check the staged bar, banners and Audits.
8. Verify against §2 (guidelines, including §2.14 standing rules), §11 (page anatomy), §4.4 (shape rules) and §23.1 (removed items). Check at 1440px that no `.table-wrap` scrolls horizontally on the standard list pages, that no stray scrollbar is visible anywhere, and that every pop-up stays inside the window at the page zoom (§25.3). Check every New page opens filled in and two-column with Submit enabled.

---

## 25. Rebuilding in another framework (SolidJS)

Everything in §1–§24 is the **product contract**: what the user sees and does. The React code is only one way to deliver it. This section says what carries over unchanged, what needs translating, and which traps to avoid when rebuilding the app in **SolidJS** (or any other framework).

### 25.1 Carry over unchanged

* **All CSS.** The styling is plain CSS with plain class names (BEM-ish: `.country-mini__row`, `.team-pick__item`), one co-located `.css` per component/page plus `global.css` and `dark.css`. No CSS-in-JS, no Tailwind. Copy the files and keep the class names; the markup in a Solid component should produce the same DOM classes. Use `class=` instead of `className=`.
* **Tokens and themes** (§3, §4): `:root` tokens in `global.css`, `:root[data-theme='dark']` in `dark.css`, the light-hex fallback rule for generic tokens.
* **Fonts** (§22.4): Euclid Circular A 400/500/600 via `@font-face` from `/public/fonts` (licensed files still to be added), Fraunces from Google Fonts in `index.html` only for the sign-in brand.
* **Routes and query parameters** (§8, plus each module's route table): the same paths, the same `?edit=1`, `?new=1`, `?tab=`, `?mode=batch`, `?limit=`, `?from=` conventions, the same redirects for old addresses.
* **Data shapes and seeds** (§21): the `src/data/*.js` modules are mostly plain JavaScript arrays and functions. Only their `useX()` hooks are React-specific (§25.2).
* **Copy**: every label, toast, empty state, confirmation and error message is given verbatim in this document.
* **Browser storage**: only `localStorage` **`egora.theme`** (`light` | `dark`) and **`egora.role`** (the active role id, default Admin). On load the app removes the stale keys `egora.appVersion` and `egora.sidebarTheme`. Nothing else persists.
* **The quick-fill event**: create pages fire `window` **`egora:quickfill`** after the generic fill, so editors it can't reach complete themselves (§7.7).

### 25.2 Translate: React mechanism → Solid equivalent

| Used in Egora (React) | What it does | Solid equivalent |
|---|---|---|
| `useSyncExternalStore(subscribe, get)` in every `useX()` store hook (`useTeams`, `useUsers`, `useInbox`, `useTheme`, `useActivityPanel`, `usePersonOpen`, approval stores…) | a module-level in-memory store that components re-render from | `createStore` / `createSignal` at module level (or `createRoot` for a shared store); export the getter and the mutators. Keep the same mutator names (`addMember`, `markRead`, `approve`, `reject`…) |
| `createApprovalStore(...)` (`data/approvalStore.js`) | maker-checker records: pending changes, approve / reject, activity, audit | the same factory returning a Solid store; the logic is plain JS |
| `react-router-dom` 7: `BrowserRouter`, `Routes`/`Route`, nested routes for `/administration/*` under `AdminLayout`, `Navigate` for redirects, `useNavigate`, `useLocation`, `useParams`, `useSearchParams` | routing | `@solidjs/router`: `<Router>`, `<Route>` (nested for `AdminLayout`), `<Navigate>`, `useNavigate`, `useLocation`, `useParams`, `useSearchParams` |
| `createPortal(node, document.body)` (Modal, Drawer, Menu, ColumnPicker, LookupField sheet, Toast, SuccessDialog, ActivityPanel, PersonPanel, TeamMembers picker, Business Rules dialogs, dashboard expanded card) | overlays outside the page's stacking context | `<Portal mount={document.body}>` |
| React context: `ToastProvider` (`useToast`), `SuccessProvider` (`useSuccess`, must sit inside the router because it navigates), `FormLayout`'s context for sections | app-wide feedback, form layout state | `createContext` / `useContext` with the same provider nesting: Router → Toast → Success → routes |
| `useState` / `useMemo` / `useEffect` / `useLayoutEffect` | local state, derived values, side effects | `createSignal` / `createMemo` / `createEffect` / `onMount` + `onCleanup`. Measure-then-place pop-ups (`useLayoutEffect` today) go in `onMount` or an effect reading the open signal |
| `useUnsavedChanges` (blocks navigation with unsaved edits; Administration's staged-changes guard) | leave guard | `useBeforeLeave` from `@solidjs/router` + `beforeunload` |
| `lucide-react` with `ICON` / `ICON_SM` (`size 20/16, strokeWidth 1.6, absoluteStrokeWidth`) | every icon | `lucide-solid`, the same icon names and the same props |
| `key` props to reset a page per record (e.g. `<SetNewPage key={e.seg} …/>`) | remount when the entity changes | `<Show keyed>` or `<Dynamic>` keyed on the same value |
| Lists rendered with `.map()` | rows, menus | `<For>` (or `<Index>` for primitive lists) |
| JSX in `.jsx` files only (Vite rule, §22.3) | — | Solid uses `.jsx`/`.tsx` too; keep the components / pages folder split |

Vite stays the build tool (`vite-plugin-solid` instead of `@vitejs/plugin-react`); `vercel.json`'s SPA rewrite stays as it is.

### 25.3 The page zoom: handle it once

`html { zoom: 1.05 }` (§4.3) makes the whole UI 5% larger. It has two side effects a rebuild must handle **centrally**, not per screen:

1. **Measured, fixed-position pop-ups.** `getBoundingClientRect()`, `window.innerWidth` and `innerHeight` are in screen pixels, but `top` / `left` / `width` set on a `position: fixed` element inside the zoomed page are multiplied by 1.05. Read the zoom with `parseFloat(getComputedStyle(document.documentElement).zoom) || 1`, do the clamping in screen pixels, then divide the final `left` / `top` / `bottom` by the zoom. Do the placement in **one shared helper** used by every anchored pop-up (menus, filter lists, column picker, pull menu, new-deal menu, member picker). Reference: `place()` in `components/TeamMembers.jsx`.
2. **Viewport units.** `vh` is scaled too, so full-height pop-ups divide it back: e.g. `height: min(calc(92vh / 1.05), 980px)` (the Business Rules use-case pop-up, `BrUseCases.css`).

Alternatively, drop the zoom and scale the type and spacing tokens by 1.05 instead; then neither workaround is needed, but every pixel value in this document must be read as ×1.05.

### 25.4 Don't port

* **Version 1.1 / Version 2**: `state/appVersion.js` is fixed on `v1`; `styles/v11.css`, `styles/v2.css`, `CategoryTabs`, the `…DetailsLegacy` components and the cards-mode branches of `FormLayout` / `FormSection` never render (§23.2).
* Dead CSS listed in §23.2, the unused `useVisibleNavigation`, and the sub-table definitions in `legalEntitySections.jsx` that no page uses.
* Anything in §23.1 ("Do not reintroduce").

### 25.5 Hidden and parked modules (port them, keep them hidden)

| Module | How it is hidden | To bring it back |
|---|---|---|
| Configuration › **Accounting** (Books, Events, Rules, Audit Trail) | `ACCOUNTING_ENABLED = false` in `config/features.js` gates the menu entry and every `/configuration/accounting/*` route | set the flag to `true` (accounting books were folded into the trading book on 11 Nov 2026, so revisit the trading-book and rules-engine attachments too) |
| Configuration › Limits › **Limit Hierarchy** | `hidden: true` on its `LIMIT_SECTIONS` entry; the page still opens at `/configuration/limits/hierarchy` | remove `hidden: true` |
| Settlement › Agents, Settlement Methods | moved: agents to the Legal Entity framework, methods to the Domain Data domain `settlementMethod`; old addresses redirect | — |
| Configuration › **Processes** | off the menu; placeholder still at `/configuration/processes` | add it back to the Configuration children |
| Administration › **Book Authority**, **Workflow Authority** | routed but not in the menu | add to the Administration children |

### 25.6 Build order for the rebuild

1. Tokens, global CSS, fonts, theme state (`data-theme` set before first render) — §3, §4, §22.4.
2. The zoom-aware pop-up placement helper (§25.3) and the primitives (§6, §24 step 3).
3. The shell (§5): sidebar + sub-panel + fold-outs, top bar, breadcrumbs, Activity and person panels.
4. Stores (§21) as Solid stores, starting with `approvalStore` and `auditTrail`.
5. Screens in the §24 step 5 order, checking each against §2.14.
6. Walk through §24 steps 7–8 in both themes.
