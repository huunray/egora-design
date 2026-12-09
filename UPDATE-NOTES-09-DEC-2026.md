> ## NOTE TO THE DEV TEAM
> **THIS PUSH ADDS ONE NEW MODULE (RATES), ONE NEW PAGE (LIMIT TYPES) AND MANY DESIGN FIXES ACROSS THE APP.**
>
> Read section 1 (what is new) first, then section 3 (design fixes): most of them come from shared components, so they show on every page that uses those components.

# Egora frontend: what changed since the 3 Dec push

**Branch:** `dev` · **Previous Bitbucket push:** `fac8034` (3 Dec 2026, morning) · **This push:** 9 Dec 2026 · **Repository:** Bitbucket (`unionsystems_dev/egora-frontend-ui`), also on GitHub (`design` branch) for the designer

This note covers everything since the last push to Bitbucket. That includes commit `0406c00` (3 Dec 2026, evening), which went to GitHub only.
- Screen and field rules: [DESIGN.md](DESIGN.md). The section numbers in brackets point there.
- Short dated list: [CHANGES.md](CHANGES.md), under *Since the 3 Dec push*.

All data is still front-end mock data held in memory. It resets on page reload, and nothing calls an API yet.

---

## At a glance

| Area | Kind | What happened |
|---|---|---|
| **Rates** | New module | The Rate Engine, built from the Rate Engine Build Blueprint. Its own sidebar module with five pages: Fixings, Rate Types, Board Rates, History & Lookup, Exceptions [§18V] |
| **Configuration › Rate Sources** | New entry | The sources page, moved out of Rates into Configuration, after Market Risks |
| **Configuration › Limits › Limit Types** | New page | Limit types left Domain Data. They now have their own page: table, pop-up, search, filter and a slide-out view [§18H] |
| **Accruals** | Moved and renamed | Was *Accrual Engine*. Now **Operation › Accruals**. The component page has no tabs [§18N] |
| **Static Data › Domain Data** | Simplified | One page, no tab bar. **+ New Domain** opens a pop-up, then goes straight to the new domain |
| **Configuration › Products** | Changed | New Product menu by category, new field order, placeholders, Additional Information, real rate sources, mixed table rows [§18T] |
| **Business Rules** | Changed | Basic information is a pop-up, not a tab. There is no user switch on the rule workspace |
| **Every table** | Design fix | S/N column first. One **Filter** button instead of filters lined up in the bar. Very small active-filter tags. Row actions always in the ⋯ menu |
| **Record facts** | Design fix | A new two-column label / value table (`KvTable`) replaces boxed grids in slide-outs and some view tabs |
| **Smaller fixes** | Design fix | Dropdown labels, pop-up positions, Accruals list and terms table, Rates review banner (section 3) |

---

## 1. New modules and pages

### 1.1 Rates (new module) [§18V]

The single source of every rate. It defines each rate once (a *rate type*), fixes it from market sources into one official value per date, and serves it with a status. It was built on 3 Dec as a fold-out in Static Data. On 7 Dec it became its own sidebar module, **Rates** (`Percent` icon, after Static Data).

| Page | Address | What it does |
|---|---|---|
| **Fixings** (Fixing Desk) | `/rates/fixings` | Today's fixings with tiles (Published, Ready to publish, Waiting, Awaiting approval, Carried, Missing), the announced rates, and the fixing view as a slide-out |
| **Rate Types** | `/rates/rate-types` | List, view with in-place edit (each change is a new version that needs a second person), and New |
| **Board Rates** | `/rates/board-rates` | The current board rate, proposing a new one, **quotes for a transaction**, and board-rate versions |
| **History & Lookup** | `/rates/history` | The last 14 fixings of an instrument, and *What would a module get?* for any date |
| **Exceptions** | `/rates/exceptions` | Open problems (missing, stale, out of tolerance…) with what to do next |

- **Review:** there is no Approvals page. Each record's view has a slim amber review panel with **Approve / Decline**, and every waiting item is also a task in **Home › My Work**. The person who prepared a change cannot approve it.
- **Old addresses forward:** `/static-data/rate-engine/…` goes to `/rates/…`.
- **Quote for a transaction (8 Dec):** pick **one currency** first (USD, EUR, GBP). The choices then read *Buy GBP from us* / *Sell GBP to us* for that currency, and the amount is in that currency.
- **Rate Type › Owner (8 Dec)** is a dropdown of the Domain Data domain **`rateType`** (Treasury, Trade, Credit, Online Banking, and others).
- **Engine:** `src/data/rates/engine.js` reproduces every figure in the blueprint's acceptance tests.
- **Files:** `src/data/rates/` (config, engine, store), `src/components/RateBits.jsx`, `src/pages/RateFixingPages.jsx`, `RateTypePages.jsx`, `RateDeskPages.jsx`, `RateEngine.css`, `src/hooks/useRateCrumbs.js`.

### 1.2 Configuration › Rate Sources (8 Dec)

The Sources page moved from Rates to **Configuration › Rate Sources** (`/configuration/rate-sources`). The page itself is unchanged: four source cards (FMDQ, Refinitiv, Bloomberg, Central Bank of Nigeria), the instrument mapping and the collection log. `/rates/sources` forwards there.

### 1.3 Configuration › Limits › Limit Types (7–9 Dec) [§18H]

Limit types are no longer a Domain Data item. They have their own page, first on the Limits menu: **Limit Types · Limit Definitions · Limit Monitoring · Check Transaction · Day End**.
- **Table:** S/N · Code · Name · Group · Limit Object · Measure · Status · ⋯ (Edit / Deactivate / Recycle).
- **Search and Filter:** search code, name, object or measure. Filter by Category, Type (Single / Group), Limit Object and Status.
- **New / Edit Limit Type pop-up:** the same pop-up as when limit types lived in Domain Data. It opens filled in. A new type is Active at once. Code, group, category, object and measure lock once a limit uses the type (LMT-010). A type in use cannot be deactivated or recycled (LMT-011).
- **View:** a row opens a **slide-out from the right**. It shows the status, "Used by n limits", and the facts as a two-column table in three groups (Limit type · Defaults for a new limit · Record), with **Deactivate** and **Edit** at the bottom.
- **Files:** `src/pages/LimitTypesPage.jsx`. The data is still the `limitType` domain in `src/data/domains.js` (new helper `itemForRecord`).

---

## 2. Modules moved or changed

### 2.1 Accruals (was Accrual Engine) [§18N]

- **Name and place (7 Dec):** the module is called **Accruals** and sits in **Operation** as a fold-out after Processing Cycle. Addresses moved from `/accruals/…` to `/operation/accruals/…`; old addresses forward.
- **Component page (8 Dec):** no tabs. Four fact tiles, then **Daily amounts** (a lower chart with the **Terms** table under it), **Other components on the instrument**, and the **Ledger** (closed to start).
- **Terms table:** a compact two-column label / value table, with shorter rows at the same width.
- **Left list:** no icons. Flat rows with a hairline between them. The selected row has a **straight** purple bar on its left, not a rounded one.

### 2.2 Static Data › Domain Data (7 Dec)

- **One page, no tab bar:** a table of every domain, with search, a Status filter and **+ New Domain** at the top right.
- **+ New Domain** opens a small pop-up (Name, Description, **Proceed**). Proceed creates the domain and opens it, ready for the first item.
- **Limit types** left Domain Data (see 1.3). The old address forwards to the new page.

### 2.3 Configuration › Products [§18T]

- **+ New Product ▾** opens a menu of the product categories. The chosen category shows as a chip beside the *New Product* title.
- **Product row:** **Product Code · Product Name · Product Type · Description**, in that order. Description is a one-line input in that row, not a text area.
- **Placeholders** on every typed field (for example *e.g. FX_SPOT_SME* and *What this product is for*).
- **Additional Information (8 Dec):** every category ends its Settlement and Lifecycle step with an *Additional Information* section: the standard Attribute / Value editor, half the row wide. The product view shows it as its own card.
- **Rate Source (FX)** now lists the real Rate Sources (FMDQ, Refinitiv, Bloomberg, CBN, Manual entry) instead of the made-up codes MKT_FX_RATES_01 / 02.
- **All Products table:** the rows are **mixed** (one product of each category in turn), not grouped by category. **Going back** from a product's view or form always lands on the plain table, with no filter set.
- **Footer** of every product-engine form: **Cancel · Save as draft · Submit**.

### 2.4 Business Rules (7 Dec)

- **Basic information** is a pop-up opened from a small button at the top right of the rule, no longer a tab. Save updates the rule everywhere.
- **No user switch** on the rule workspace: the signed-in user is in the top bar.
- Creating a rule lands on **Decisions** with the first decision open, and adding a decision stays on Decisions.
- [docs/Business-Rules-Module.md](docs/Business-Rules-Module.md) is updated with a *What changed since 18 Nov 2026* table.

### 2.5 Deals (3 Dec)

- The **Revaluation** tab of a deal that has not been revalued yet showed a blank page. It now shows "Not revalued".

---

## 3. Design fixes (app-wide)

These come from shared components, so they apply on every page that uses them.

| Fix | What you see | Where in the code |
|---|---|---|
| **S/N on every table** | `DataTable` adds an **S/N** column in front, unless the table already has one (`serial={false}` turns it off) | `src/components/DataTable.jsx` |
| **Pinned-column lines** | The thin line beside the pinned first / last column shows **only when the table is wider than its box** and scrolls sideways | `DataTable.jsx` / `.css` (`.table-wrap.is-scrolling`) |
| **One Filter button** | Filters no longer line up in the table bar. A **Filter** button (with a count) opens a neat panel: chips for short lists, a dropdown for long ones, dates inside | new `src/components/FilterPanel.jsx` / `.css`, used by `TableToolbar` |
| **Active filters** | Each active filter shows as a very small tag (*Label: Value ×*) beside the button. **Clear** resets everything | `FilterPanel.jsx` (`ActiveFilters`) |
| **Row actions** | Row buttons are replaced by the standard **⋯** menu, for example *Collect now*, *Enter new rate* and *Use on a deal* in Rates | `Menu` + `MoreVertical` |
| **Two-column fact table** | A record's facts show as a clean label / value table, grouped under small purple headings, instead of a grid of boxes. Used by the Limit Type slide-out, the calendar's **Calendar Details** tab and every **Calendars** slide-out (for example a Change History record) | new `src/components/KvTable.jsx` / `.css` |
| **Designed dropdowns** | Clicking a field's label opens the designed dropdown or date picker, not the browser's own | new `src/components/labelOpensDesigned.js` |
| **Pop-up position** | Pop-ups (filter panel, menus) sit exactly under their button even though the page is zoomed to 105% | new `src/utils/pageZoom.js` (`unzoom`) |
| **Multi-pick pop-up** | Lookups that allow several picks show the records as a two-column grid of soft cards | `LookupField` |
| **Rates review banner** | The *Waiting for approval* banner is slim: one line with the buttons on the right, and the change listed under it | `RateBits.jsx` (`ReviewPanel`) |

---

## 4. Files at a glance

- **New:** `src/components/FilterPanel.jsx` / `.css`, `KvTable.jsx` / `.css`, `NewProductMenu.jsx`, `RateBits.jsx`, `labelOpensDesigned.js`; `src/data/rates/` (3 files); `src/hooks/useRateCrumbs.js`; `src/pages/LimitTypesPage.jsx`, `RateDeskPages.jsx`, `RateFixingPages.jsx`, `RateTypePages.jsx`, `RateEngine.css`; `src/utils/pageZoom.js`.
- **Removed:** `src/components/BrWsBasic.jsx` (the old Basic information tab).
- **Docs:** this note; [DESIGN.md](DESIGN.md) is updated throughout; [docs/Business-Rules-Module.md](docs/Business-Rules-Module.md) and [docs/Limits-Module.md](docs/Limits-Module.md) are updated; new [docs/Product-and-Domain-Data-Review-03-Dec-2026.md](docs/Product-and-Domain-Data-Review-03-Dec-2026.md) (changes asked for in the 3 Dec review call) and `docs/Why-a-Decision-Table.pdf`.
