> ## NOTE TO THE DEV TEAM
> **UPDATE MADE ON LIMITS MODULE HAS BEEN DONE. THIS IS WHAT YOU SHOULD FOCUS ON.**
>
> Section 1 below covers the Limits work. The full write-up is in [docs/Limits-Module.md](docs/Limits-Module.md): §2 for the menu and addresses, §6.5 and §6.8–§6.10 for the screens.

# Egora frontend: what changed since the 2 Dec push

**Branch:** `dev` · **Previous push:** `11eebd1` (2 Dec 2026) · **This push:** 3 Dec 2026 · **Repository:** Bitbucket (`unionsystems_dev/egora-frontend-ui`)

This note describes what changed in this push, area by area, starting with Limits:
- day-by-day detail: [CHANGES.md](CHANGES.md), under *Since the 2 Dec push*;
- screen and field rules: [DESIGN.md](DESIGN.md); the section numbers in brackets point there.

All data is still front-end mock data held in memory. It resets on page reload, and nothing calls an API yet.

---

## At a glance

| Area | What happened |
|---|---|
| **Configuration › Limits** (focus) | Two new pages, **Check Transaction** and **Day End**. Breach & Alerts now show as amber banners with their actions |
| **App-wide: field tooltips** | Every field's ⓘ opens a designed tooltip. The limit form's important fields have detailed texts |
| **Configuration › Products** | One **All Products** table and one **New Product** form for every product type. Products is now a single link |
| **Configuration menu** | **Collateral Mgt**, **Debt Instruments**, **Charges** and **Cash Flow** are their own entries under Configuration |
| **Configuration › Cash Flow** (new) | A read-only page built from the Cashflow Engine BRD (configuration parts only). Products no longer pick a cash flow template |
| **Docs** | New [docs/Deals-Module.md](docs/Deals-Module.md) (every deal flow). [docs/Limits-Module.md](docs/Limits-Module.md) is updated |

---

## 1. Configuration › Limits [§18H.4] (focus)

The Limits menu now reads: **Limit Definitions · Limit Monitoring · Check Transaction · Day End**.

### 1.1 Limit Monitoring: Breach & Alerts as amber banners

A limit's alerts now show as **amber banners**, one per alert, most urgent first.
- **Top line:** the alert ID, the type in bold, the status pill and an "escalated to …" chip. On the right: raised time · usage at alert · owner.
- **Body:** what happened.
- **Actions at the bottom right:** **Acknowledge** (open alerts only) · **Escalate** (until escalated) · **Resolution**, which still opens the drawer from the right.
- **Resolved alerts** turn grey. A link with `?alert=` rings its banner.
- **Code:** `LimitAlerts` in `src/pages/LimitOpsPages.jsx`; styles `.limit-banner*` in `LimitPages.css`.

### 1.2 Check Transaction (new): `/configuration/limits/check-transaction`

What the deal screen will ask the Limit Service before saving: which limits apply, how full each would be, and whether the deal may go ahead. **Nothing is stored.**

- **Top, one compact line:** Product · Counterparty · Amount (m) · Currency · Tenor (days) · Dealer · **Check**. It opens filled with the BRD example (MM Placement, Bank A Plc, NGN 5,000m, 30 days, Chinedu Okafor).
- **Result:**
  - *Result for MM-2026-000508* and a verdict pill: Stopped — not saved / Goes ahead — with alerts / Passes — with warnings / Passes / No limit applies.
  - Table: Limit · How it counts · Before · This · After · Line · Usage after (bar) · Outcome (pill, code, reason).
- **Which limits apply:**

  | Limit | Applies when |
  |---|---|
  | Counterparty | The product is in its scope |
  | Counterparty group | The counterparty belongs to the group |
  | Settlement | The deal currency is a payment currency. Per value date (spot) |
  | Country | The counterparty's country and kind match |
  | Tenor | Set on the counterparty or on the product |
  | Dealer | Per deal and per day |
  | Dealer group | The dealer's team |
  | Product | The product and the dealer's desk |

- **Outcomes:** over the level on a hard limit → **Stopped** (LMT-014); on a soft limit → **Over — soft limit** (LMT-013); from the warning % → **Pass — warning**.
- **A row opens a slide-out from the right:** the outcome, the transaction, usage before / this / after (with currency conversion), line and availability, the limit's settings, and **Open limit**.
- **Expected result with the defaults:**

  | Limit | Result |
  |---|---|
  | Counterparty | 103.74% → **Stopped** |
  | Group | 94.99% → warning |
  | Settlement | 33.33% → pass |
  | Tenor | pass |
  | Dealer | 90.00% → warning |
  | Product | 81.33% → warning |

- **Code:** `CheckTransactionPage` in `src/pages/LimitToolPages.jsx`; the logic is `checkTransaction` in `src/data/limitCheck.js`.

### 1.3 Day End (new): `/configuration/limits/day-end`

What the Limit Service does by itself at each business-date roll. **A preview: nothing is stored.**

- **A callout** explains that a limit can be passed without a new deal.
- **One line of inputs:** USD/NGN rate at the close · Market value move, trading books % · Advance the business date by (1, 7, 14 or 35 days) · **Run day end**.
- **What will be checked** loads first: every active limit with its expiry ("in N d"), review date, excess-until and usage.
- **Run day end opens a pop-up that shows the progress:**
  - a progress bar and seven step tiles: Revalued, Daily measures reset, Limits expired, Review warnings, Excesses ended, Stale reservations released, Alerts raised;
  - each step goes Waiting → running (spinner and what it is doing) → done (tick and its count); steps that expire limits or raise alerts turn amber;
  - **Run in background** closes the pop-up and the run keeps going.

  When the run finishes, the result table appears in the pop-up.
- **Last run result** stays at the bottom of the page.
- **Rules:**
  - USD usage on NGN limits moves by rate ÷ 1,500, and NGN usage on USD limits by 1,500 ÷ rate.
  - Market-value measures move by the %.
  - Daily measures reset to zero (dealer, dealer group, settlement, amount dealt today, daily stop-loss).
  - Expiry and reviews (within 30 days) are checked against the new date.
  - A limit that newly passes its line raises **Breach (passive)**.
- **Try it:** rate 1,650 with a +6% move takes the FX trading book from 95.00% to 100.70%, which raises a Breach (passive) alert.
- **Code:** `DayEndPage` in `src/pages/LimitToolPages.jsx`; the logic is `dayEnd` and `dayEndWatch` in `src/data/limitCheck.js`.

### 1.4 Field ⓘ tooltips on the limit form

- Every important field of New and Edit limit has an ⓘ explaining what it is for and where it is used. The texts are in `src/data/limitInfo.js`.
- Hints such as "Try 1,650" on the new pages live inside the tooltips, not as lines under the inputs.

### 1.5 What is still open for the backend

- The **deal screen does not call the limit check yet**. Check Transaction is a preview of that call, and there is no override request.
- **Day End is a simulation.** It does not change usage or create alerts in Limit Monitoring.
- **Usage and alerts are seeded sample data.** See [docs/Limits-Module.md](docs/Limits-Module.md) §9 for the full list of limitations.

---

## 2. App-wide: designed field tooltips

- **What changed:** every field's ⓘ (text, select, lookup, multi-select, text area and product fields) used the browser's plain hover text. It now opens a designed dark tooltip on hover or focus: the field name, then what the field is for and where it is used.
- **How it works:** it renders in a portal, so cards, drawers and tables never cut it off, and it flips below the icon near the top of the window.
- **Code:** `src/components/InfoTip.jsx` and `.css`.

---

## 3. Configuration › Products [§18T.1–18T.2]

- **All Products:** one table of every product (30 samples).
  - Columns: S/N, Product Type, Product Subtype, Name, Effective From, Version, Status, Actions.
  - A **Product Type** filter: All Products, Foreign Exchange, Repurchase, Debt Products, Money Market.
- **New Product:**
  - opens with **Foreign Exchange** selected and the whole FX form showing;
  - **Product Type** is the first field of General, and changing it loads that type's own steps, fields and subtypes;
  - the old type field now reads **Product Subtype**.
- **Nothing was lost:** each type keeps its simulation, Configuration Summary, readiness, approval and record pages. Old list and New addresses redirect to All Products.
- **FX Type names** now read: Spot, Outright Forward, FX Swap, Non-Deliverable Forward (NDF), Non-Deliverable Swap (NDS).
- **Code:** `src/pages/AllProductsPages.jsx`, `src/data/products/catalog.js`.

## 4. Configuration menu: own entries [§18T.2.1]

The Configuration menu now reads: **Products · Collateral Mgt · Debt Instruments · Charges · Cash Flow · Limits · …**

| Entry | Address |
|---|---|
| Products | A single link to All Products (`/configuration/products`) |
| Collateral Mgt (page "Collateral Management") | `/configuration/collateral-management` |
| Debt Instruments (instruments only; debt products are in All Products) | `/configuration/debt-instruments` |
| Charges | `/configuration/charges` |
| Cash Flow | `/configuration/cash-flow` |

- Old addresses under `/configuration/products/…` redirect, keeping the rest of the path and the query.
- **Code:** `CollateralRoutes`, `DebtRoutes` and `ChargeRoutes` in `src/pages/ProductRoutes.jsx`.

## 5. Configuration › Cash Flow (new) [§18U]

Built from the Cashflow Engine BRD v2.0, **configuration parts only**. The BRD's rule is "derive, not configure", so the page is read-only.

- **Three small tabs:**
  - **Layouts:** the five layouts (Bond, Discount, Money market, Repo, FX delivery), each with its columns, formula, worked example and the products that use it.
  - **Rules:** the common columns and rules.
  - **Prerequisites:** what the engine reads, and which module owns it.
- **Cash Flow Template** is gone from FX, Money Market, Repurchase and Charges. Each product now shows a read-only, derived **Cash Flow Layout** after Product Subtype.
- **Code:** `src/data/cashflow.js`, `src/pages/CashFlowPage.jsx`.

## 6. Docs

- **New: [docs/Deals-Module.md](docs/Deals-Module.md).** Every deal flow from start to finish: starting a deal, capture and submit, the approval queues, batch deals, the services after a deal is live, what each status allows, the four deal families, shared tabs, the deal page, validation codes and a file map.
- **Updated: [docs/Limits-Module.md](docs/Limits-Module.md).** The new pages, the banners and the tooltips.
