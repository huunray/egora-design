# Egora frontend: what changed since the 18 Nov push

**Branch:** `dev` · **Previous push:** `3a3a9d9` (18 Nov 2026) · **This push:** 2 Dec 2026 · **Repository:** Bitbucket (`unionsystems_dev/egora-frontend-ui`; the project moved here from GitLab)

This note describes the app as it stands after this push, area by area. Day-by-day detail is in [CHANGES.md](CHANGES.md) under *Since the 18 Nov push*. Screen and field rules are in [DESIGN.md](DESIGN.md); the section numbers in brackets point there.

All data is still front-end mock data held in memory: it resets on page reload, and nothing calls an API yet.

---

## At a glance

| Area | What happened |
|---|---|
| **Configuration › Market Risks** (new) | Market Data Governance, Yield Curves and Pricing, and the Revaluation Monitor, each built from its BRD |
| **Configuration › Products** (new) | The Products engine: Foreign Exchange, Money Market Placement, Repo and Reverse Repo, Collateral Management, Debt Instruments, Cashflow |
| **Configuration › Calendars** (new) | Seven pages: calendars, holidays, cut-offs, places, dates and periods, a date checker and change history |
| **Messaging** (new sidebar group) | Incoming and Outgoing Messages, plus the five Messaging Framework screens |
| **Accrual Engine** (new sidebar group) | Daily run, accruing components, ledger, rate fixings, period end and exceptions |
| **Notifications** (new sidebar group) | Message log, ad hoc messages, campaigns, reminders, types, templates and branding |
| **Audit** (new sidebar group) | Twelve audit pages with a sealed, tamper-evident event trail |
| **Operation** | New deal screens for four deal families, a rebuilt deal view page, and the Dealing Tools |
| **Business Process › Workflows** | A full drag-and-drop workflow builder |
| **Business Rules** | Basic Information tab, Tier 3 autopilot, and fields and product classes that follow the calling module |
| **App-wide** | Global search, designed dropdowns and date pickers, finer view pages, stepper forms, a more compact sidebar |
| **Administration** | Teams renamed **Desks**; desks have an e-mail |
| **Docs** | Module write-ups and PDF guides in `docs/` |

---

## 1. New: Configuration › Market Risks [§18H.0–18H.000]

Market Risks now sits under Configuration, before Products, with three entries. The old top-level Market Risk group, with its Valuation and Market Quotes placeholders, is gone. Limits stay in Configuration › Limits.

- **Market Data Governance** (EGORA-BRD-MDG-001). Four small tabs:
  - **Market Data Item Definition:** items with sources and fallback, validation and tenors.
  - **Source and Settings:** Sources, Governance Settings and Price Item Templates.
  - **Market Data Workbench:** the day's values with validation, fallback, overrides, link code, upload, manual entry and submit.
  - **History and Correction:** versions, corrections with their impact, and the audit trail.

  Sign-off and Publish come through Home › My Work.
- **Yield Curves and Pricing** (EGORA-BRD-YCP-001). Three tabs:
  - **Curves Definition:** General, Instruments, and Points and Graph, with readiness and a Test Build.
  - **Pricing Setup:** Curves and Rates, Valuation Methods, and Debt Instruments (read only).
  - **Curve Build Monitor:** exceptions only, with Rebuild (and a pillar check), Accept Previous and View Points.
- **Revaluation** (EGORA-BRD-REV-001). The **Revaluation Monitor** has two tabs:
  - **Run** shows today's end-of-day run:
    - 1,284 items: 214 securities positions, 386 FX deals and 684 money market and repo deals, of which 31 are in a foreign currency;
    - seven tiles;
    - a Run Summary per revaluation type, with the amounts posted to IFRS P&L, IFRS OCI and management P&L;
    - the items that need action;
    - actions: **Rerun** (new snapshot versions, then reverse and re-post), **Accept** (with a reason), **View Deal**, **Show = All** and **Export** to Excel;
    - the four previous business days, to look back on.
  - **Settings** holds one record per legal entity and is approved in Home › My Work. It covers the run trigger, latest start time, what happens when a deal can't be valued, escalation, FX revaluation and its rate, the level for manual prices, and snapshot history. The view is drawn as a run flow and small tiles, and the record has no Legal Entity field.
  - **The deal page's Revaluation tab** now shows, for any date, the deal's fair value, level, carrying amount, difference, PV01, flags and inputs. It also shows the deal's share of the position, the postings per accounting book with their journal, and the valuation history.
  - **Checked against the BRD:** its worked examples come out to the cent. For example, MM-000208 posts +4,140,763.85 and FX-000412 posts +34,582,537.22.

## 2. New: Configuration › Products [§18T]

- **Products:** Foreign Exchange, Money Market Placement, Repo and Reverse Repo, Collateral Management, Debt Instruments and Cashflow. **Charges** is off the menu; its page is kept.
- **Every product has:**
  - bank policy defaults;
  - simulation;
  - a readiness check and a Configuration Summary;
  - maker-checker approval in Home › My Work;
  - Export PDF.
- **How products reach the deal screens:** they feed the pick lists, the rules run at Save, the FX margin tiers, and the product stamped on each deal.
- **FX product review (2 Dec):**
  - **FX Type** replaces Product Type. It is a new Static Data › Domain Data list the bank can extend.
  - Banking Regime is now a single **Non-Interest Window** switch.
  - Settings owned by other modules are off the product.
  - Margin Tiers are optional.

## 3. New: Configuration › Calendars [§18P]

- **Seven pages,** one per menu entry, with no tabs across the top:
  - All Calendars, with the business date strip and Needs Attention;
  - Holidays;
  - Cut-offs;
  - Places;
  - Dates and Periods;
  - Date Checker: seven everyday date questions, each answered with the date;
  - Change History.
- **One calendar** opens on its own page with Calendar Details, a twelve-month Year View, Holidays, Holiday Rules and Change History.
- **Forms** open filled in and show the impact before you submit. Approvals go to Home › My Work.
- **Removed:** Configuration › Front Office Tools is off the menu.

## 4. New: Messaging [§18M]

- **On the menu:**
  - **Incoming Messages:** each message matched to its deal or transfer, with matching by hand.
  - **Outgoing Messages:** with a message builder and SWIFT ACK / NAK.
  - **The five Messaging Framework screens** (EGR-BRD-MSG-001): Exception Workbench, Message Set-up, Sender Set-up, Template Library, and Catalogue & Gateways.
- **Parked** (code kept, addresses redirect): Overview, GPI Tracker and Incoming Product Map.
- **Approvals:** every set-up change is approved in Home › My Work.
- **What will be sent:** each outgoing message is shown as pill chips (pacs.008, pacs.009 COV, pacs.002), each opening the full XML in a code view.

## 5. New: Accrual Engine [§18N]

- **Pages:**
  - **Overview:** the daily run, with its progress shown inside the Last Run box.
  - **Accruing Components:** detail, projection, chart, ledger, Explain, Amend, Suspend / Reinstate, and New.
  - **Accrual Ledger:** append-only.
  - **Rate Fixings.**
  - **Period End:** true-up, FX revaluation, reconciliation to GL, and lock.
  - **Exceptions.**
- **Who acts and on which date:** the run date is the business date in the top bar, and whoever is signed in acts. You cannot approve your own request.

## 6. New: Notifications [§18O]

- **Menu:** Overview · Message Log · Adhoc Messages · Campaigns · Schedules and Reminders · Types · Templates · Non-Product Templates · Branding.
- **Templates:** a visual block editor with previews and test send.
- **Top-bar bell:** shows a count.
- **Approvals:** go to Home › My Work.
- **Dashboard:** two new cards.

## 7. New: Audit [§18S]

- **Twelve pages:** Overview, Explorer, Entity Trail, Trace, Actors, Controls, Ledger, Batch, Integrity, Coverage, Exports and Findings.
- **Sealed events:** each event is sealed to the one before it. A changed, deleted or moved event is caught, and it blocks End of Day until Integrity clears it.
- **Findings** go through four stages: waiting for explanation, explained, fix agreed, closed.
- **Hidden values** show as `••••••`.

## 8. Operation

- **New deal screens** for Money Market, Repurchase Agreement, FX (Spot, Forwards, Swap, NDF, NDS) and Debt Instruments:
  - full pricing, settlement and collateral;
  - a Messages tab;
  - Amend mode;
  - Cancel Deal;
  - approver flags.
- **Deal view page:**
  - tabs in one segmented bar;
  - Summary and Settlement as sections you open and close;
  - Service History with ten services and a detailed slide-out;
  - Messaging (SWIFT and e-mail) in a slide-out viewer;
  - Documents with a paper preview;
  - Revaluation.
- **Manage service ▾** sits on the Service History table, with Amend, Adjust, Cancel, Liquidate (part or full), Revaluate and Confirm.
- **Dealing Tools** (a fold-out under Operation): Dealer, Deal Blotter, FX Position, Securities Position, Money Market Position, Dealer P&L and Rate Board, with the Customer Rate Sheet.

## 9. Business Process and Business Rules

- **Workflows:**
  - a grid of all 27 products, each with its own table of actions;
  - a builder with a drag-and-drop canvas, Flow and List views, and ten block types;
  - a full settings panel per block, zoom, find and full screen;
  - Review changes · Discard · Publish.
- **Business Rules:**
  - a first **Basic Information** tab;
  - **Tier 3 autopilot**, where the AI builds the whole rule and stops at Submit for approval;
  - a clearer Rule assistant;
  - Product class values and condition fields that follow the calling module (17 modules).

## 10. App-wide

- **Global search:** a search icon in the top bar opens a pop-up. It searches every menu page, create page and the records of every module.
- **Designed dropdowns and date pickers everywhere.** No browser-native select or date box is left.
- **View pages:**
  - fact cards with a small tinted icon;
  - four fields per row in faint boxes;
  - one area means no tab bar; one section means no fold.
- **Forms:**
  - stepper forms with small Back · Next buttons on the left, and Submit only on the last step;
  - add-row tables open with one blank row and have a small + Add at the top right.
- **Sidebar:**
  - more compact: 204 px wide, 64 px collapsed;
  - a module's menu stays open while you move inside it;
  - the group you are in is tinted.

## 11. Administration and Static Data

- **Desks:** Administration › Teams is now **Desks**; old `/administration/teams` links still open it. Each desk has a Team Email.
- **Group members:** Allocation is back on every group type. Only the Location column was removed.
- **Global Parameters:** Static Data › Global Parameters is on the menu, as an empty "on the way" page.

## 12. Dashboards

New cards for the new modules, including:
- Revaluation Run;
- Fair Value by Level;
- Notification Delivery;
- Notifications by Channel.

---

## For developers

- **New data folders** under `src/data/`: `marketData`, `yieldCurves`, `revaluation`, `products`, `calendars`, `messaging`, `accruals`, `notifications` and `audit`. All are in-memory `useSyncExternalStore` stores with a lazy seed.
- **New shared components:**
  - `Dropdown` / `DatePicker`, which replace native inputs;
  - `GlobalSearch`;
  - `AccordionCard` / `AccordionSection`;
  - `RecordTabs`, `ReadinessPanel`, `ProductFields`, `RichTextEditor` and `DocumentDrawer`;
  - `ValuationView` and `RevalSettingsView`.
- **The Products engine** (`src/data/products/core.js`) also runs the Market Data, Yield Curve and Revaluation set-up records. Each def can add `extraTabs`, `actions`, `readinessOf` and `viewTabs`.
- **Global search:** a new module adds its records to `buildIndex` in `src/data/globalSearch.js`.
- **Removed:** `src/components/AttributeGrid.css`.
- **Docs:**
  - `docs/` now includes the module write-ups (Administration, Business Rules, Dashboard Setup, Limits).
  - The PDF guides are now committed too (Business Rules, Limits, Limits and Settlement, Products, Business Rules flow chart).
- **Build:** `npm install`, then `npm run dev` or `npm run build`. `node_modules` and `dist` are not committed.
