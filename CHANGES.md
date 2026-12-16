# Egora frontend: changes since the last push

**Latest:** *Since the 3 Dec push* (to 9 Dec 2026) is first, with its summary in [UPDATE-NOTES-09-DEC-2026.md](UPDATE-NOTES-09-DEC-2026.md).

**Covers:** everything since the push of 18 Nov 2026 (commit 3a3a9d9). The list from 12 Nov to 18 Nov, and the earlier one from the *Initial commit* (3 Nov 2026) to 12 Nov, follow below it. A shorter area-by-area summary of this push is in [UPDATE-NOTES-02-DEC-2026.md](UPDATE-NOTES-02-DEC-2026.md).
Full details for every item are in [DESIGN.md](DESIGN.md). The section numbers in brackets point there.

---

## Since the 3 Dec push

The Bitbucket push of 3 Dec was `fac8034`; this list runs to the push of 9 Dec 2026. A short area-by-area summary, with a note to the dev team, is in [UPDATE-NOTES-09-DEC-2026.md](UPDATE-NOTES-09-DEC-2026.md).

- **Rates, its own module (7 Dec 2026)** (§18V): the Rate Engine left Static Data and is now **Rates** in the sidebar (after Static Data), at `/rates/<page>`: Fixings, Rate Types, Board Rates, History & Lookup, Exceptions. Old addresses forward.
- **Configuration › Rate Sources (8 Dec 2026):** the Sources page moved out of Rates into Configuration (after Market Risks), unchanged. `/rates/sources` forwards.
- **Rates details (8–9 Dec 2026):** the *Waiting for approval* review panel is slim (one line, buttons on the right); Rate Type **Owner** is a dropdown of the Domain Data domain `rateType`; the quote picks **one currency** first and the Buy / Sell choices follow it; row buttons (Collect now, Enter new rate, Use on a deal) became ⋯ menus.
- **Configuration › Limits › Limit Types (7–9 Dec 2026)** (§18H): limit types left Domain Data for their own page (first on the Limits menu): table, the New / Edit Limit Type pop-up, search, Filter, and a slide-out view with the facts as a grouped two-column table.
- **Accruals (7–8 Dec 2026)** (§18N): *Accrual Engine* renamed **Accruals** and moved to **Operation › Accruals** (`/operation/accruals/…`, old addresses forward). The component page has no tabs; the Terms table is compact; the left list has no icons and a straight purple bar on the selected row.
- **Domain Data (7 Dec 2026):** one page with no tab bar; **+ New Domain** opens a pop-up, then goes straight to the new domain.
- **Business Rules (7 Dec 2026):** Basic information is a pop-up (button at the top right), not a tab; no user switch on the rule workspace; create and add-decision stay on Decisions.
- **Products (7–8 Dec 2026)** (§18T): **+ New Product ▾** menu by category with a category chip on the form; Product row reads Code · Name · Type · Description (one-line input); placeholders on every typed field; an **Additional Information** section (Attribute / Value) under Lifecycle in every category; FX Rate Source lists the real Rate Sources; All Products rows mixed across categories; going back always shows the plain table.
- **Tables, app-wide (8 Dec 2026):** S/N first on every `DataTable`; pinned-column lines only when the table scrolls sideways; one **Filter** button opening `FilterPanel` instead of filters lined up in the bar; very small active-filter tags.
- **Two-column fact table (8–9 Dec 2026):** new `KvTable` for a record's facts, used by the Limit Type slide-out, the calendar's Calendar Details tab and every Calendars slide-out.
- **Smaller fixes (7 Dec 2026):** a field's label opens the designed dropdown or date picker, not the browser's own; pop-ups sit exactly under their button at the page's 105% zoom; multi-pick lookups show a two-column grid of cards.
- **Static Data › Rate Engine (3 Dec 2026)** (§18V): a new Static Data entry, built from the Rate Engine Build Blueprint in Egora terms.
  - **Six pages:** **Fixings** (the fixing desk and the fixing view), **Rate Types** (list, view with in-place edit, new), **Sources**, **Board Rates & Quotes**, **History & Lookup** and **Exceptions**.
  - **Review:** it happens on each record's own view, in a review panel, and through Home › My Work. The preparer cannot approve. There is no Approvals page and no role switch.
  - **Engine:** reproduces every figure in the blueprint's acceptance tests.
- **Deals › Revaluation tab no longer blank (3 Dec 2026):** a deal that had not been revalued yet showed a blank page. It now shows "Not revalued". `EmptyState` also falls back to an icon when a page passes none.

## Since the 2 Dec push

A short area-by-area summary of this push, with a note to the dev team, is in [UPDATE-NOTES-03-DEC-2026.md](UPDATE-NOTES-03-DEC-2026.md).

- **Products consolidated into one module (2 Dec 2026)** (§18T.1–18T.2):
  - **Menu:** Configuration › Products now has three pages: **All Products**, **Collateral Management** and **Debt Instruments**. The separate Foreign Exchange, Repurchase and Money Market pages are gone; their products live in All Products.
  - **All Products:** one table of every product (30 samples: 8 FX, 6 Repurchase, 4 Debt Products, 12 Money Market).
    - Columns: S/N, Product Type, Product Subtype, Name, Effective From, Version, Status, Actions.
    - **Product Type** filter: All Products, Foreign Exchange, Repurchase, Debt Products or Money Market.
  - **New Product:** opens on **General** with **Product Type** as the first field. Choosing a type loads that type's own steps, fields, rules and subtypes (the old type field now reads **Product Subtype**).
  - **Nothing removed:** every type keeps its simulation, Configuration Summary, readiness, approval and record pages. Edit and the view show Product Type read-only.
  - **Debt Instruments** now lists only the instruments (debt products moved to All Products), with no tab bar.
  - **FX Type names** read Spot, Outright Forward, FX Swap, Non-Deliverable Forward (NDF) and Non-Deliverable Swap (NDS).
- **Charges and Cash Flow (2 Dec 2026):** both left Products and are now their own entries directly under Configuration.
  - **Charges** (`/configuration/charges`) is visible again, with its list, records, simulation and summary.
  - Old addresses redirect.
- **New Product opens on Foreign Exchange (2 Dec 2026):** the whole FX form shows at once; changing Product Type loads that type's form.
- **Collateral Management and Debt Instruments left Products (3 Dec 2026)** (§18T.2.1): both are now their own entries directly under Configuration (`/configuration/collateral-management`, `/configuration/debt-instruments`), after Products. Products is a plain link to All Products. The sidebar reads **Collateral Mgt**; the page and breadcrumbs keep "Collateral Management". Old addresses under `/configuration/products/…` redirect.
- **Limits (3 Dec 2026)** (§18H.4):
  - **Breach & Alerts** in Limit Monitoring are now amber banners, one per alert, with Acknowledge, Escalate and Resolution at the bottom right; resolved ones turn grey.
  - **Check Transaction** (new): the transaction on one compact line, the limits it touches below with before, this, after, line, usage and outcome, and an overall verdict. A row opens its detail from the right.
  - **Day End** (new): closing rate, market move and date roll on one line. Run day end opens a pop-up that shows the progress, step by step, then the result. The same result stays at the bottom of the page as **Last run result**.
- **Info tooltips (3 Dec 2026):** every field's ⓘ now opens a designed tooltip on hover (field name, what it is for, where it is used) instead of the browser's plain title. The limit form's important fields have them.
- **Docs (3 Dec 2026):** new [docs/Deals-Module.md](docs/Deals-Module.md) (every deal flow); [docs/Limits-Module.md](docs/Limits-Module.md) updated with Check Transaction, Day End, the alert banners and the tooltips.
- **Configuration › Cash Flow (3 Dec 2026)** (§18U), from the Cashflow Engine BRD v2.0, configuration parts only:
  - A read-only page with three small tabs: **Layouts** (the five layouts with their columns, formulas, worked examples and the products on each), **Rules** (common columns and rules) and **Prerequisites** (what the engine reads and which module owns it).
  - Following the BRD's "derive, not configure", the **Cash Flow Template** field is gone from FX, Money Market, Repurchase and Charges. Each product shows its derived **Cash Flow Layout** after Product Subtype instead.

## Since the 18 Nov push

- **Revaluation (2 Dec 2026)** (§18H.000): Configuration › Market Risks › Revaluation is built from the Revaluation BRD as the **Revaluation Monitor** with two small tabs. **Run** shows today's end-of-day run (1,284 items: 214 securities positions, 386 FX deals, 684 money market and repo deals, 31 of them translated at the official USD/NGN close), seven tiles, a **Run Summary** per revaluation type with the amounts posted to IFRS P&L, IFRS OCI and management P&L, and only the items needing action: the corporate bond kept on its last price and the twelve NIBOR deals valued on the previous curve (because the NIBOR curve failed in Yield Curves and Pricing). **Rerun** (selected items or the whole run, with an input check) makes new snapshot versions and reverses and re-posts; **Accept** takes a reason and keeps the flag; **View Deal** opens the deal's valuation; **Show = All** lists every item with what it posted and its journal; **Export** goes to Excel; the four business days before today can be looked back on. **Settings** holds one record per legal entity (run trigger, latest start, what happens when a deal can't be valued, escalation, FX revaluation and its rate, level for manual prices, snapshot history), approved by a second person in Home › My Work. The deal page's **Revaluation** tab now shows the deal's fair value, level, carrying amount, difference, PV01, method, flags and inputs for any date, its share of the position (securities), the postings per accounting book with the journal, and the valuation history. The BRD's examples come out to the cent (MM-000208 +4,140,763.85 to management P&L; the bill −5,351,422.36 to OCI; FX-000412 +34,582,537.22; MM-000215 FX gain 44,600,000.00; the bond kept at 486,250,000.00 and shared 291,750,000.00 / 194,500,000.00). Two new Dashboard cards: **Revaluation Run** and **Fair Value by Level**.
- **Foreign Exchange products after the FX product review (2 Dec 2026)** (§18T.6): *FX Products* is now **Foreign Exchange**, and **Charges** is off the Products menu (its page is kept). **FX Type** replaces Product Type and comes from a new Static Data › Domain Data list (**FX Type**) the bank can extend; each type maps to one of Egora's engines (Spot, Forward, Swap, NDF, NDS), so NDS is its own type. Banking Regime is a single **Non-Interest Window** switch (Spot only). Settings other parts of Egora own are off the product: Settlement Form, Version (form only), Dealer May Override, Margin Below Tier, Amount Rules, End-of-month, Date Convention, Cut-off, Approval Rule, Back-dated Booking, Settle on Holiday, Matching Mode, Chase After, If Unconfirmed, Fixing Lag, Fixing Calendar, Accounting Books and the posting-rule mapping. **Margin Tiers** are optional, with *Currency Pair* and *Deal Amount From / To* labels; Forward Points Source and Broken-date Method are hidden for Spot; Confirmation Method is MT300, ISO 20022 or Email and starts empty; Payment Message is MT202, MT203 or pacs.009. The list shows ID, Code, Name, FX Type, Effective from, Version and Status. On deals, amount limits are left to the Rules Engine, and a deal with no matching tier opens on a margin of 0 without the tier warning.
- **Business Rules T3 (1 Dec 2026)**: the finished AI panel no longer repeats Submit for approval; it lives only in the bottom bar.
- **Curve Points and Graph (1 Dec 2026)**: record tab bars are only as wide as their labels; the Points and Graph header is a compact bar (two dropdowns, then Built From / Build Result in a faint strip) and the graph is finer (thin line with a soft fade, dashed forward steps, % ticks, hover card per pillar).
- **Finer view pages (1 Dec 2026)**: fact cards at the top of every record now carry a small tinted icon and a quieter value; a record with one area has no tab bar, and a lone section is a plain open card with no fold. Market Data Governance and Yield Curves and Pricing lists have their **+ New** button at the top right of the table, beside the filters. Two-choice switches in forms wrap a long choice inside its highlight instead of spilling.
- **Yield Curves and Pricing (1 Dec 2026)** (§18H.00): built from the BRD under Market Risks with three tabs: Curves Definition (General, Instruments, Points and Graph with a graph, readiness, Test Build), Pricing Setup (Curves and Rates, Valuation Methods, read-only Debt Instruments) and Curve Build Monitor (exceptions only, Rebuild with a pillar check, Accept Previous, View Points). Market Risks sub-menu names stay on one line and end in … when long.
- **Dropdowns and date pickers (1 Dec 2026)** (§6): every dropdown and date field now uses the app's own designed list and calendar instead of the browser's (search on long lists, keyboard use, Today / Clear, dd/mm/yyyy); forms and quick fill work as before.
- **Sidebar (1 Dec 2026)** (§5.2): a module's menu opens when you arrive on one of its pages and stays open while you move inside it (Yield Curves and Revaluation no longer close it); with the full sidebar showing, the group you are in has a faint purple fill and names the entry under it (Configuration / Market Risks); fold-outs slide open and shut.
- **Configuration › Market Risks (1 Dec 2026)** (§18H.0): Market Risks moved under Configuration, before Products, with three entries: Market Governance, Yield Curves and Pricing (empty) and Revaluation (empty); the old Valuation and Market Quotes placeholders are gone. **Market Data Governance** is built from the BRD with four small tabs: Market Data Item Definition, Source and Settings (Sources, Governance Settings, Price Item Templates), Market Data Workbench (validation, fallback, overrides, link code, upload, enter value, submit) and History and Correction (versions, corrections with impact, audit trail), plus Sign-off and Publish from My Work. Business Rules: Tier 3 rules get **Allow T3 build** (secondary) in the assistant, which builds the whole rule.
- **Business Rules: Basic Information, Tier 3 autopilot, a clearer Rule assistant (1 Dec 2026):** a first **Basic Information** tab holds the New rule pop-up's fields as inputs, and Save changes the rule everywhere (a new module brings its own fields). Creating a **Tier 3** rule lets the AI build it alone (decisions, table, tests, test run, simulation, versions, monitoring) and stop at Submit for approval. The **Rule assistant** has idea chips for the rule's module, a live IF/THEN preview, and understands any field of the module. The New rule pop-up's sample follows the module. **Charges** gained 22 fields from the Charges screens (rule type, trigger event, calculation method, base, rate, tax type…) and its 11 real charges as product classes; Notification and EOD lists now match their modules' events and run types.
- **Business Rules: Product class follows the Calling module (1 Dec 2026)** (§ Rules catalog): the rule builder's *Product class* values now depend on the module picked in New rule, e.g. Limits lists the limit types, Payments the payment types, EOD the batch jobs, with a list for each of the 17 modules. The condition **field** dropdown follows the module as well: a Limits rule offers only limit fields (limit amount, exposure, headroom, breach kind, days in breach, NOP, VaR…), a Payments rule only payment fields, and so on.
- **Stepper forms and add-row tables (1 Dec 2026)** (§18T.4.5, §2): product and deal forms with the Setup menu on the left have small **Back · Next** buttons on the left of the footer (the *Fields marked * are required* note is gone there), **Submit** is active only on the last step of a create page, and their **Save** button now reads **Submit**. Every add-row table or list opens with one blank row and has a small **+ Add** at its top right instead of a dashed button below (Products, Business Process, attributes, Limits group members, deal collateral).
- **New module: Configuration › Products** (from the Products module document) (§18T): FX Products, Money Market Placement, Repo and Reverse Repo, Charges, Collateral Management and Debt Instruments, with bank policy defaults, simulation, readiness and Configuration Summary, maker-checker approval in My Work, Export PDF, and the link to the deal screens (pick lists, rules at Save, FX margin tiers, product stamped on the deal).
- **New module: Notifications** (sidebar, after Accrual Engine; from the Kachasi Notification Engine design v1.1, in Egora terms) (§18O):
  - **Overview:** kept simple. It has a tile per channel (delivered / sent, % delivered, failed), the next reminders, a *Needs attention* list (failed, retrying, held for quiet hours, awaiting and overdue acknowledgements, suppressed addresses) and the latest notifications. Each part opens the matching list.
  - **Notification Log:** every notification with its messages and delivery events. Resend as sent, refreshed or to a corrected address; cancel; record an acknowledgement; export proof; bulk resend after an outage through My Work.
  - **My Notifications:** the notification centre, opened by the **top-bar bell**, which now shows a count. Acknowledge from there.
  - **Templates:** a visual block editor in the Meristem brand. Placeholders come from each event's data model. Preview on desktop or mobile, light or dark, images on or off, with live design checks; test send; versions; approval.
  - **Brand Kit:** versioned and approved.
  - **Rules:** event → template → recipients → channel plan with fallback, with priority, acknowledgement, escalation, de-duplication, digest and a kill switch.
  - **Milestone Schedules:** reminders on deal maturities, rollover deadlines, FX value dates, coupons, T-Bills, CP, repo, limit and KYC reviews and rate resets. They follow business days; moving a date recalculates pending reminders, and stopping cancels the rest.
  - **Campaigns:** audiences, launch checklist, A/B tests, journeys, batches, auto-pause and measurement with uplift against a control group. Kept apart from notices.
  - **Audiences & Consent:** reach estimates, notice and marketing consent, the preference centre and suppression.
  - **Channels & Controls:** providers and circuit state, retry policy, quiet hours, caps, sandbox mode and kill switches.
  - Every approval (template, rule, campaign, bulk resend, brand kit, acknowledgement on behalf) arrives in **Home › My Work**. Two new Dashboard cards: Notification Delivery and Notifications by Channel.
- **Sidebar more compact:** 204px wide (64px collapsed), 32px items with 17px icons, tighter spacing and footer. The sub-menu panel is 184px.
- **Deal › Manage service ▾** gains **Revaluate** (market rate in, gain or loss worked out as you type, reason and comment) and **Confirm** (how the counterparty confirmed, their reference, who with); each has its own pop-up, is logged on the deal and adds a Completed row to Service History. **Accrual Engine, Daily Run:** only **Re-run the Last Date** stays in the header (Run EOD Accrual and the ⋯ menu removed); the re-run plays its progress in the Last Run box. The component ledger's Basis column reads **Basis (NGN)** (the component's currency). In **Explain**, the Debit box is red.
- **Accrual Engine, second round** (§18N): the pages no longer carry their own business-date chip or *Acting as* switch. The run date is the business date in the top bar and whoever is signed in acts (only rule kept: you cannot approve your own request). **Run EOD Accrual** now shows the run working inside the **Last Run** box (no pop-up): a progress bar, four stages and a *Results by component* table that fills in row by row; when it finishes, the same box shows that run's result — counts, the per-component results and the aggregated postings. **Run History** rows open the run from the right (result, counts, results by component, postings). The demo data is now real history to yesterday: daily runs, two days blocked by a late NIBOR fixing, and every component with suspended (memo) days and an approved back-dated amendment, so each component's **Daily amounts** chart shows **Accrued**, **Memo** and **Amended day** in three colours with counts. The component list on the left is a column of compact cards (type icon, currency, status, balance). The **Explain** slide-out is redesigned (tinted hero, the calculation as coloured factors, debit → credit boxes). **Period End** is a guided close: month chips with states, a closing hero with "n/4 checks done", and four checklist steps with plain-language status and the lock reason in words. **Exceptions** rows open the exception from the right (what it means, the component, a timeline from raised to resolved, how to resolve).
- **Limits module write-up:** [docs/Limits-Module.md](docs/Limits-Module.md) explains the Limits module end to end: purpose, menu and routes, data model, process and approval flow (with diagrams), validation messages, each screen's layout, integrations, parked parts, known gaps and a file map.
- **New module: Accrual Engine** (sidebar, after Messaging; from the Kachasi Accrual Engine spec and its Build Blueprint, in Egora terms): **Daily Run** (run EOD accrual for the business date — one entry per component per day, idempotent re-runs, blocking exception and no date roll when a fixing is missing, aggregated postings with a checksum), **Accruing Components** (list, detail with balances, projection, settlement quote, 45-day chart, terms, ledger and Explain; **Amend** by recompute-and-diff with a per-day preview and prior-period adjustments; **Suspend / Reinstate** with memo accrual; **New Component** with a live schedule preview), **Accrual Ledger** (append-only, every entry explainable), **Rate Fixings** (rates desk publishes and corrects), **Period End** (true-up, FX revaluation, reconciliation to GL, lock by the Head of Finance) and **Exceptions**. Amendments, suspensions and reinstatements are approved by the Head of Finance in Home › My Work; an *Acting as* switch on every page sets the role. Reproduces every acceptance number of the Blueprint (§14).
- **Messaging refinements:** Messaging tab bars (Exception Workbench, Catalogue & Gateways) now use the deal page's segmented icon track (shared as `.tabs-track`). Message Set-up › New has Sender Set-up's two-column layout; **Test a Definition** is a wide slide-out with a **Run Test** button, result on the left; the list keeps search + Message Type, the other filters sit behind **Filters ▾**. **Outgoing / Incoming message pages:** status shown once (hero), SWIFT delivery confirmation is a compact amber alert with a small Resend beside it, and the message shows like the deal page: **In plain language** beside **What will be sent** (dark code view), compact.
- **Messaging Framework** (from the BRD *Messaging Framework* EGR-BRD-MSG-001 v1.0; Incoming and Outgoing Messages unchanged): five new Messaging screens (§18M.7–18M.12). **Exception Workbench** — every failed, held, unmatched or duplicate message and nostro break, with SLA ages, queue tabs, bulk assign / re-send, key-by-key match comparison and the actions (ACK, NACK, Match, Repair, Re-send, Reject, Escalate, Dispute, Compliance release / block, legal hold); high-value payment releases go to Home › My Work. **Message Set-up** (Screen 1) — find and define what message an event creates, for whom, in which format, through which gateway and template, with only valid choices, the BRD's validation texts word for word, Preview, Test a Definition (§6.4 precedence), Copy and Delete dialogs and an audit trail. **Sender Set-up** (Screen 2) — when and how messages are sent (status, advice type, resolved adapter, real-time or batch, retries, cut-offs). Every set-up change is a maker-checker request approved by a second person from **Home › My Work** (Change Approvals, Screen 5; you cannot approve your own). **Template Library** — versioned templates with Legal approval, preview with the nine standard document fields or the message as code, language switch (Arabic right to left) and version compare. **Catalogue & Gateways** — the 14 message types, 114 MT and 59 MX types by phase, gateway health, compatibility, MT↔MX translations and status references. Shared domain data in `src/data/messaging/framework.js`.
- **Messaging trimmed:** the menu now has only **Incoming Messages** and **Outgoing Messages**. Overview, GPI Tracker and Incoming Product Map are parked (hidden, code kept; their addresses open Incoming Messages, and their approvals no longer reach My Work). Product-to-message mapping will move onto each product as a Message Type.
- **Messaging › What will be sent:** every SWIFT message (MT ones too) now shows three compact pill chips on one line — pacs.008, pacs.009 COV, pacs.002 status — each a complete, long XML message in a dark code editor (line numbers, syntax colour) that scrolls inside its box.
- **Deal page › Documents** (was External Doc.): S/N, Document Type, Reference, Service, Requirement, Issue Date, File / Status and a View / Download menu, with each product's own document list. **View** opens a document slide-out: the document information in a box, then a preview of the document as paper (letterhead, stamp, parties, terms, signature) with **Expand** and **Download**. **Messaging › What will be sent** now has pill chips for every message that goes out (pacs.008, its pacs.009 COV, the header, the debit advice), shown as code with line numbers and colour, scrolling inside its box.
- **Deal page, second round:** charges read **Shared (SHAR)** on every deal (no more "Ours (OUR)"), also the SSI ChargesBearer attribute. **Manage service ▾** is Amend · Adjust · Cancel · **Liquidate** (Reverse removed; Part and Full merged into one Liquidate dialog with a Part | Full switch, no liquidation date, Reason and a Comment text area; Full shows what will happen in an amber note). **Cancel Deal** shows Deal Reference and Cancellation Type in an info box (no Start Date); only Reason and Comment (text area) are entered. **Messaging slide-out:** the Message / E-mail details box is gone; SWIFT messages show **In plain language** beside **What will be sent** (tall scrolling raw text, small chips when several messages go, e.g. pacs.008 + pacs.009 COV). Every deal's Messaging list now also has **pacs.008** and **pacs.009** (MTs kept for now), and the Settlement instruction lists the Payment Messages. **Balance** tab: "As Of" is now **Date**.
- **Deal › Service History:** **Manage service ▾** moved from the page header onto the Service History table. In a service's slide-out: shared charges read **SHAR** (ISO 20022); the payment route's arrows are labelled **pacs.008** (1 → 2) and **pacs.009** (2 → 3); the fees table is contained with the amount centred and status on the right; the Currency valuation funding chip ("Treasury nostro cover") is gone; the tabs no longer show tooltips.
- **Workflow builder scrolling:** the dotted canvas (and the list, palette and panel) now scrolls inside itself; the page no longer scrolls with it. The Review changes · Discard · Publish footer is pinned to the bottom of the window with no space under it.
- **Workflow builder properties panel** (Flow and List) rebuilt from the Kachasi configuration panel document: every step type now has the document's sections, descriptions, help lines, defaults and behaviours (queue sets the task type, roles by department, approvals 1–5 with the four-eyes rule, edit / read only / hidden per form section and field, checklist library pop-up, API details and rule preview, decision rules filtered by product and action, simple conditions with a locked Otherwise, Wait events by action, recipients by group, the AI agent's compose → plan → apply flow, and If things go wrong). Cards show a one-line summary and the document's icons.
- **New Deal picker:** each category has an icon, and the chosen category is a white card with a purple border, a filled purple icon and a purple count, so it is obvious which one is selected. On the deal form, **Deal Status** sits in an input-style box like the fields beside it.
- **Deal view tabs, new style:** the twelve tabs sit in one grey bar across the full width of the box, equal widths, split by thin lines; the selected tab is white. Long names end in "…" and show in full when you hover. Dropdown menus across the app now open exactly under their button.
- **Deal view tabs, all populated:** Service History, Posting, Charges, Swift Message, Cashflow, Settlement, Balance, Queue History, Liquidation, External Doc. and OS Error are full of detailed sample rows built from the deal (balanced postings with totals, charges with VAT, SWIFT messages you can open to read the MT text, cashflow schedule with running net, settlement instruction and legs, balance history, time in each queue, liquidation quotes, documents, interface errors), each with summary chips at the top. A deal still waiting for approval shows nothing posted or settled yet.
- **View pages redesigned:** every card of facts on every view page (deals, accounts, currencies, countries, books, legal entities and the rest) now shows four fields to a row instead of two, each field in its own box with a very faint grey fill and a faint stroke (label on top, value underneath), with clear space between rows and no lines under the fields or in front of the card titles. Additional information uses the same boxes. A long field (description, comment, roles) now fills the rest of a half-empty row instead of leaving a gap; Trading Book shows Products and Traders side by side, and Legal Entity shows Role(s) beside Entered Date/Time. The Legal Entity and Account pages had their own older layouts overriding this; those were removed, and every view page was checked.
- **Deal view page reorganised:** tabs are now Summary, Service History, Charges, Messaging, Cashflow, Settlement, Balance and External Doc. Summary no longer repeats Settlement or the Cash Flow Schedule; Deal Notes show as a note inside the Deal box; the Posting table sits at the bottom of Summary. Liquidation is inside Settlement. Queue History, OS Error and the "Delete this deal" strip are gone. Charges no longer has the Fees / VAT / Total chips.
- **Deal tables are cleaner:** the coloured summary chips above every table on the deal view page (Posted / Pending, SWIFT / Mail, In / Out and so on) are gone.
- **Service History rebuilt:** one row per service on the deal (booking, confirmation, settlement, interest accrual or revaluation, amendment, liquidation, maturity) with its amount, status, started and completed dates, and a View button. View opens a wide slide-out with tabs (each with an icon, in the deal page's tab style): Service & Parties, Banking & Routing, Terms, Documents & Settlement, and Charges & Valuation. Reverse Deal now sits in the Manage service menu.
- **Service History, ten services:** every deal now lists ten services (for money market: booking, confirmation, instruction update, settlement, interest accrual, revaluation, amendment, liquidation quote, withholding tax, maturity; FX and securities have their own ten). The View slide-out was redesigned: sections with coloured icons, compact headline figures, party cards with initials, the payment route as a compact numbered flow with arrows, document checks with ticks, a settlement statement, a fees table with a total and a currency conversion strip.
- **Charges moved into Settlement:** the Charges tab is gone; Settlement now has four sections you open and close — Settlement instruction, Settlement legs, Charges and Liquidation — each showing a one-line summary while closed; only the first starts open, and Liquidate now sits with the liquidation table instead of on the section header.
- **Summary opens and closes too:** the Summary tab uses the same open/close sections, each with an icon and a one-line summary; the first is now called "Deal Summary" (with the deal notes inside) and is the only one open to start; Posting is the last section.
- **Revaluation tab:** a new tab after Settlement shows the deal's end-of-day mark-to-market: MTM to date, the latest market forward rate (FX) or market rate / yield, and the method in three compact boxes, then the last ten business days of revaluations with the daily change.
- **Manage service menu:** now Amend, Adjust, Cancel, Reverse, Part Liquidation and Full Liquidation. Adjust changes the deal's reference and notes (with a reason) without sending it back for approval; Part Liquidation pays back part of the balance (amount, date, reason) and keeps the deal live; Full Liquidation liquidates the whole balance.
- **Teams have an e-mail:** creating or editing a team now asks for a Team Email (required, a valid address, not used by another team; new teams start with one based on the name, e.g. liquidity-desk@meristem.com). It shows on the team's page next to the alias.
- **Messages for this Deal:** the Config column is gone from the deal form's messages table.
- **New Deal › Messages › View:** opens the same slide-out from the right as the deal page's Messaging tab (route strip, details, the message, Export in the footer); SWIFT / ISO 20022 messages switch between Fields and Raw text, and e-mails show as a mail client would.
- **New module: Messaging.** A new **Messaging** entry in the sidebar (after Operation) brings in the Financial Messages screens from the Kachasi spec, in Egora's terms and design: an **Overview** landing page (message groups and searchable cards), the **GPI Tracker** (where each cross-border payment is in the chain of banks, alerts, recalls both ways), **Incoming Messages – Product Map** (which deal product each incoming SWIFT message links to, with approval), **Incoming Messages** (every message received, matched to its deal or transfer, matching by hand, replies) and **Outgoing Messages** (every message we send, with a message builder, approvals and SWIFT's ACK or NAK). Every approval arrives in Home › My Work.
- **E-mail preview, better:** a reply now shows its conversation — the earlier e-mail folds above it and opens on a click; subject tags (direction and topic), recipients as chips, the time and how long ago, deal references and amounts highlighted, the sign-off as a small signature card, and each attachment as a little document preview.
- **Messaging tab** (was Swift Message): SWIFT messages and e-mails in one list (confirmation e-mail, counterparty reply, settlement advice, deal ticket to back office); opening an e-mail shows it as an e-mail with sender, recipients, body and attachments.
- **Message viewer is now a slide-out:** opening a message on the Messaging tab slides a wide panel in from the right, in the same style as the service slide-out: the route (sender → receiver), the details in boxes, the message itself and the delivery steps. A SWIFT message has a Fields / Raw text switch; an e-mail reads like a real mail client (sender avatar, recipients and time, the deal figures as a neat table, attachments as file cards). The sender → receiver strip at the top is slim, with initials badges and the channel on the link.
- **Swift message viewer:** a softer purple eye button on each message; it opens a wide window showing who sent it to whom and for how much, the message details (references, network, priority, UETR), the delivery steps with times, and every field with its plain-English name (the raw text folds out underneath). The FX counter amount is now right (USD × rate).
- **Business Process › Workflows rebuilt:** a grid of all 27 products by category; each product opens a table of its actions (steps, approval, status, last published) with **Create workflow** (start from a starting point, copy another workflow, or blank); the **builder** has a drag-and-drop canvas with Flow and List views, ten blocks, zoom, fit, find, full screen, a settings panel per block, and Review changes · Discard · Publish at the bottom.
- **Dealing Tools:** the front office tools now sit in one **Dealing Tools** fold-out under Operation, after Deals. Every screen was redesigned on the app's own components: the standard fact cards at the top (no pastel tiles), one panel with the table, and a **Filters** dropdown holding the less-used filters (with a count, Reset and Done). The Deal Blotter shows only search, book, status and dates; the rest are under Filters. The Dealer page is two columns (positions; alerts and rates) with the cut-off and book filter in the header.
- **Operation › front office tools** (from the Front Office On-screen Tools document), listed after Deals:
  - **Dealer:** the dealer's start page: business date, legal entity, cut-off, my books, five tiles (deals today, provisional, returned, highest limit use, today's P&L), my positions with limit use, alerts and the FX rates.
  - **Deal Blotter:** every deal with its deal status and settlement status side by side; filters for book, date type, dates (Today / Last 7 days / Last 30 days), deal type, status, settlement, counterparty, dealer, As-of a past day's close, and a Deal ID search that ignores dates; saved views; export.
  - **FX Position:** bank, desk, book and deal in one expandable tree with average rate, revaluation rate, unrealised and today's P&L, position limit and use; untick Captured deals to see the verified position.
  - **Securities Position:** desk, book and issue with holding cost, market value, unrealised, encumbered and available nominal, down to purchases and repos or pledges.
  - **Money Market Position:** placements against takings by remaining tenor (O/N to over 1 year), gap, cumulative gap and average rates, down to the deals.
  - **Dealer P&L:** bank, desk, book, dealer and deal for today, month or year to date, by asset class, with tiles for the selected row and the reconciliation to accounting P&L.
  - **Rate Board:** live rates (Live / Stale) and the **Customer Rate Sheet**: build spreads per customer group, submit, approve by a second person (it appears in My Work), publish, withdraw; sheets expire at Valid To.
  - The example deals from the document are now real deals (Open Deal works), and the figures match its worked examples to the cent.
- **Configuration › Front Office Tools:** the settings for these screens (blotter defaults, stale rate threshold, rate sheet approval and validity, spread rule, retention, tenor buckets), edited in place and approved by a second user; changes apply from the next business date.
- **Deals: new deal screens for Money Market, Repo, FX and Debt Instruments** (from the four screen specifications):
  - **Money Market** (Deposit / Placement / Taking, Lending, Call Account Trade, Call Deposit): Deal Terms (product, direction, start date, principal, tenor, maturity date, rate, interest, WHT, net interest), Maturity and Settlement (maturity instruction and amount, SSIs, settlement message, confirmation method, charges with Waive), Cash Flow Schedule, Collateral for secured products (record what the counterparty pledges, or pledge the bank's own holdings with Auto-allocate) and Messages.
  - **Repurchase Agreement** (renamed from Repurchasing Agreement): cash leg with repo rate, interest and repurchase amount; master agreement check; cash and securities SSIs, custodian and DVP; a Collateral tab that must show Covered before Save.
  - **FX** (Spot, Outright Forwards, Swap, NDF, NDS): currency pair, bank direction naming both currencies, amount entered in base or quote, tenor, spot and value dates, full pricing (market spot, spot rate, points, dealer rate, margin, customer rate, counter amount, margin income, deviation vs market), Settlement and Compliance (one SSI per currency, customer compliance details), Swap Legs for swaps, and a Save with warnings pop-up that needs an override reason.
  - **Debt Instruments** (T-bills, Bonds, Promissory Notes): instrument with Instrument details, Buy / Sell, quote by clean price, yield or discount rate, dirty price, accrued interest, settlement amount, profit / loss and Holding to Relieve on a sale, Price Check against the market quote, Settlement and Charges with currency reporting, coupon cash flows, External Documents and Implied Terms.
  - **Every family**: a Messages tab listing each SWIFT and e-mail message the deal will send (switch one off or on with a reason; View shows the message as it will be sent), one **Save** that sends the deal to approval and opens a **Deal Saved** pop-up, **Amend mode** (only amendable fields open, version 1 against version 2, reason and comment, proposed cash flows compared), a **Cancel Deal** pop-up with reason, approver flags (waivers, changed messages, warnings) and a block on approving your own deal.
  - Every new deal opens filled in with the specifications' example figures. Other products keep the Treasury Bill form.
- **Workflow builder, block settings:** the panel on the right now follows the Kachasi layout for every block: collapsible sections with **Required** badges, and closed sections show their settings as chips. Participant: Who does it, What they do, What they can change, Checklist (each check with its type and a Required tick, **Add from library**), Target time, If things go wrong. System step: What it calls (an API or an Egora action, showing method and path), Reshape data, Data sent, Data returned, Timing & retries. Decision shows the chosen rule in plain words and makes one path per answer. Parallel, Wait, Repeat, Reusable step (Open steps), Send message (Email / In-app, Who gets it) and AI agent (a prompt box, Can do, Skills) match too. Rename a step with the pencil in the panel header. The Template designer uses the same panel.
- **Workflow builder, List view:** the list now does everything the flow does. The palette sits beside it; drag a block in (or click it, then click between rows), drag rows to reorder or move them into and out of paths, **+** on a row or **+ Add step** under a path adds a block there, paths show as tagged, indented groups, and clicking a row slides its settings in on the right. It has Find a step and full screen too.
- **Workflow builder, full screen:** the icon rail shows a tooltip with each block's name and what it does, and a toggle at its top opens it to full names and folds it back (also available outside full screen). The Flow | List switch is in the full-screen bar.
- **Teams › Add member:** the people picker no longer runs off the right edge of the screen (it now allows for the app's 105% zoom).
- **DESIGN.md** checked against the app end to end (19 Nov): menus, routes, Inbox, person profile, Teams, the standing design rules and a guide for rebuilding the app in another framework such as SolidJS.
- **Static Data › Global Parameters** is on the menu (between Domain Data and Holiday Calendar). It opens an empty "on the way" page for now.
- **Calendars (30 Nov 2026)** (§18P): **Configuration › Calendars** is its own fold-out of seven pages, built from CALENDARS.md with no tabs across the top: All Calendars (business date strip and Needs Attention), Holidays, Cut-offs, Places, Dates and Periods (Business Date, Date Rolls, Periods, Bank Policies), Date Checker (seven questions, each answered with the date) and Change History. A calendar opens on its own page with Calendar Details, a twelve-month Year View, Holidays, Holiday Rules and Change History. Every form opens filled in, shows the impact before submitting, and goes to a second person in Home › My Work. **Configuration › Front Office Tools** is off the menu.
- **Audit (30 Nov 2026)** (§18S): a new **Audit** group in the sidebar with twelve pages from AUDIT.md, in Egora terms: Overview, Explorer, Entity Trail, Trace, Actors, Controls, Ledger, Batch, Integrity (sealed events; a changed, deleted or moved event is found and blocks End of Day until cleared), Coverage, Exports and Findings. View only for business records; hidden values show as ••••••.
- **Global search (30 Nov 2026)** (§5): a search icon in the top bar opens a centred pop-up. It shows recent pages and Go to tiles, then searches every menu page, create page and the records of every module, grouped with chips to narrow; Up, Down, Enter and Esc work.
- **Desks (26 Nov 2026)** (§19.4A): Administration › Teams is now **Desks** (menu, titles, labels and address); old `/administration/teams` links still open it.

## 12 Nov to 18 Nov push

- **Inbox:** a message icon beside the bell, with an unread count, opens **Inbox**: a compact list, grouped by day, of mentions, tasks assigned, approvals, send-backs and messages, each with who, what, where and when. 100 sample items, 25 a page. Small 12 px rows with grey module and time; row tools show on hover. Tabs Primary, Unread and Cleared; Mark all read, Clear page; per item mark read or unread, clear, and move back. Clicking an item opens the record; a mention opens it with Activity showing the comment.
- **Breadcrumbs** in the top bar are smaller and tighter.
- **Person profile:** click a person's name (Users list, user view, team members, Created By, Activity authors, Inbox senders) and their profile slides in from the right, pushing the page over: picture or initials, name, roles, email, teams; tabs **Activity** (everything they did, 50 at a time with *Load 50 more*), **Tasks** (Next up, overdue, due today, due dates), **Comments** and **Calendar** (Connect Google Calendar or Microsoft Outlook, then the week's meetings).
- **System Users:** a user's Activity now lists what that person did across the system, 50 at a time. **Edit user** has a **Picture** (upload, change, remove; PNG, JPG or WebP up to 2 MB), shown on the user view and the profile.
- **Team view:** the Overview is a compact strip (Alias, Members, Created, Created By); the description is in the header.
- **Administration › Teams** (new): a table of teams with Team (name and description), Members (three initials, then +N, and an add-person button with a searchable list: one click adds; hover a circle for × to remove), Alias (e.g. @trading-team, from the name) and Created. **New Team** opens a small pop-up (name, description, members) filled in. Clicking a team opens its view page: the teams on the left, the team on the right with Overview (Edit in place), a Members table (add, remove), Activity and Recycle.
- **Products menu:** *Repo* reads **Repurchase**; *Cashflow Engine* reads **Cashflow**.
- **Business Rules (18 Nov, later):**
  - **Actions:** the first action is a plain **DO**. Every later action has an **AND / ELSE** dropdown (AND = also do, ELSE = do this when the conditions don't hold).
  - **Tests:** no Remove. In View, **Fix this** opens the test's edit pop-up with the issue marked; saving runs the tests again.
- **Group members (18 Nov):** no Location column. Every group type keeps Allocation.
- **Breach Resolution (18 Nov):** *Resolve By* became **Resolved Date** (today by default). The Activity shows who resolved it.
- **Processes** is off the Configuration menu (its page still opens at its address).
- **Tenor Codes** (BRD SD-TNR-001) are a new **Domain Data** domain, `tenorCode`: 21 shipped codes (ON to 10Y), the BRD's checks TNR-001 to TNR-004, every save sent for approval.
- **Business Rules (18 Nov):**
  - **Tests:** each test has **View**. It shows expected against actual, what to change (the decision and the condition that didn't hold), why the rule answered that, and **Fix test and run again**.
  - **Explain a result:** results on the left, the explanation on the right.
- **New limit (18 Nov):** Legal Entity and Limit Owner are gone; Warning % sits beside *Allow temporary excess, max %*.
- **Business Rules:**
  - **New rule:** the Rule key fills itself from the name and is greyed out.
  - **Decisions:** no Owner field; no All / Any tab; no Any-of group.
  - **Conditions:** each condition after the first has an **AND / OR** dropdown.
  - **Actions:** each action has a **DO / ELSE** dropdown. ELSE actions run when the conditions don't hold.
- **Second sidebar fold-outs close each other:** opening one (e.g. Settlement) closes the one that was open (e.g. Limits).
- **Second sidebar shows where you are:** a faint line under each entry. The entry you are inside (e.g. Limits, with its pages) is tinted lilac; the current page keeps its white highlight inside it.
- **SSI Route** (New and Edit): the tabs are gone. The route now reads top to bottom: Processing Org → Agent → *+ Add an intermediary* → Beneficiary, each agent as a card with its fields. A *Through agents / Direct to an account* switch at the top replaces the Direct tick.
- **Configuration › Limits** (17 Nov review):
  - **New limit:** Control Type, Limit Level % and Approval Reference are gone. The fields read in pairs: Limit Name | Limit Type, Expiry Date | On Expiry, and so on, with Limit Owner last.
  - **Group limit types:** Limit Types in Domain Data have a **Group** switch (the Limit Type pop-up shows Group or Single). A group limit gets a **Group Members** tree: *+ Add member*, *+ Child* under any member, an optional allocation each.
  - **More group types:** *Group limit* is now **Counterparty group limit** (code CPTY_GROUP). New group types **Trader group limit**, **Dealer group limit** and **Trading book group limit**. Members follow the group: pick a team and its traders or dealers come in, each with their location; pick a book group and its trading books come in.
  - **Limit Hierarchy** is off the menu for now (the page is kept).
  - **Limit Monitoring tidied:** the list shows only name, type and usage bar. A breached limit has a blinking red Breached badge. The usage bar sits on top, with compact figure cards under it. **Resolution** is a button that slides in a panel from the right. Alert history moved to the Activity panel.
  - **Breach & Alerts is inside Limit Monitoring:** breached limits are flagged in the list. Picking one shows its alert with Acknowledge, Escalate, Save and Resolve. The stats moved to the right, next to the limit's own figures.
  - **Every lookup (+) field shows the name, not the code**, across the app.
  - **New limit** (16 Nov) uses the standard two-column layout, balanced at seven fields a side. Control Type is two radio buttons, and *Allow temporary excess* sits under Limit Level % with Max Excess % beside it (greyed until ticked).
  - **The Approval Queue is gone.** Limit requests reach the approver in Home › My Work, and the decision is made on the limit (or the hierarchy).
  - **Limit Monitoring** and **Breach & Alerts** are laid out like view screens: the list on the left, and the picked limit or alert on the right. For a limit that means its usage and the deals using it; for an alert, its details, Resolution and history.
- **Configuration › Settlement** (Settlement review, 16 Nov):
  - **Agents** and **Settlement Methods** left the Settlement menu. Agents belong to the Legal Entity framework; settlement methods are now the Domain Data domain `settlementMethod`, which the SSI's Method dropdown reads.
  - **Message Config** is off the menu until the SWIFT message module; its code is kept (§18A2).
  - **SSI table:** no Agent column; a direct SSI shows **Direct** under Method.
  - **SSI form:** GL Account is greyed out and cleared for every role except Processing Org. The beneficiary's name shows on the Agent, Intermediary and Intermediary 2 tabs and in the view.
- **Configuration › Dashboards:** new **Treasury Analytics** category and template, listed first (45 cards now).
  - New cards: Balance Sheet Snapshot, Liquidity Coverage Ratio, Repricing Gap, Value at Risk (VaR), Trading P&L by Desk, Securities Portfolio and DV01 Ladder.
  - Moved into the category: Liquidity Gap Ladder (was Liquidity Gap), FX Net Open Position (NOP) (was Net FX Position) and Maturity Profile.
- **Configuration › Limits rebuilt** from the Limit Configuration BRD (§18H); the old ten sub-modules are gone. Five pages:
  - **Limit Definitions:** the table, a **Summary** view, New, and a view with Edit in place, approval on the page and Recycle at the bottom.
  - **Limit Hierarchy**, **Limit Monitoring** and **Breach & Alerts**.
  - **Approval Queue**, with a waiting count in the sidebar.
  - **Limit Types** live in **Static Data › Domain Data** (`limitType`, eleven shipped types).
  - One form for every limit: the Limit Details panel follows the Limit Type.
  - Limit requests also show on **Home › My Work**.
  - New dashboard card **Limit Alerts**; Limit Utilisation and Limit Watch now read the real limits.
- **Home:** the Workflow and My Deals cards were removed from My Work.
- **Business Rules:** the four stat cards now use the standard fact cards (tinted icon, label, value).
- **Configuration › Business Rules** replaces the Rules Engine (§18R). It is a fold-out with six pages:
  - **Rules catalog:** the rules grouped by domain, with health chips and a prefilled **+ New rule**.
  - **Use cases** (was Templates): a library of 70 ready-made business scenarios plus the saved templates.
  - **Approvals**, with a waiting count in the sidebar and a Review page.
  - **Explain a result**: the step-by-step trace of why a deal got its answer.
  - **Vocabulary**: the business terms decisions are written with, and where each is used.
  - **AI governance**: the autonomy table, guardrails, agents with the kill switch, and suggested decisions.
- **Rule workspace:** compact version boxes (In progress · Live · Earlier versions) and tabs Decisions · Decision table · Tests & simulation · Versions · Monitoring.
- **Decisions** are written on a grey **When / If / Then configuration canvas** with a live plain-language sentence, and every new decision opens prefilled.
- **+ Add decision works in every state** that isn't retired, and approval makes a version live (maker ≠ checker). Only *Sent for approval* uses a pop-up; other successes are green bars.
- **A change to a live rule always starts a new version** (v10 from live v9; v9 keeps running until v10 is approved). The short-lived "Where should this change go?" question (change v9 in place) was taken out on 16 Nov; templates, use cases and AI suggestions also go into the new version.
- **Step-by-step action bar** while building a version: **Decisions** (Save decision, Next) → **Decision table** (Back, Next) → **Tests & simulation** (Back, Run tests). **Submit for approval** stays greyed out until the version reaches Tests & simulation. Versions and Monitoring are only for looking.
- **Demo users:** a switch at the top right of these pages changes between author, approver and Compliance.
- **Business Rules workflow update:**
  - **Header:** the demo-user switch is now a small pill, and the header only holds the title, the meta line and an **Activity** icon.
  - **Action bar:** all rule actions sit in a **sticky action bar** at the bottom of the screen.
  - **Locked on submit:** a submitted version is **locked**. No decisions can be added or changed until it is approved, rejected or withdrawn.
  - **Rejected versions** go back to Draft with a red banner showing who rejected them and why.
  - **Approvers** see an approval banner with **Review changes** (a side drawer showing what changed), **Reject** and **Approve**, and no Add decision.
  - **Run tests** opens Tests & simulation. Each test shows as running, then passed ✓ or failed ✕, with failed tests highlighted in red.
  - **Status column:** the Rules catalog has a **Status** column and filter: Draft, In progress, Submitted for approval, Pending approval, Approved, Rejected (with the reason) and Live.
  - **Activity log:** every rule keeps one (created, versions, decisions, tests, submitted, approved, rejected, withdrawn, rolled back), shown in the Activity panel.
- **Tests and decision tables for every rule:** any rule can run tests, add tests, simulate and create a decision table, unless a version is with the approver. On a live rule, adding a test or a table starts the next version automatically. Every rule now starts with passing tests.
- **Tidier rule screen:** the tabs stay fixed at the top while scrolling, the decision list and the right column stay fixed beside the editor, the list is grouped (Decisions · Decision table) with small icons and quieter tags, and the right column is more compact.
- **Old links:** `/configuration/rules` addresses open the new catalog. The Trading Book's posting-rule attach still uses the older rules data for now.

- **Business Rules › Use cases** (replaces Templates):
  - **Use case library:** 70 ready-made scenarios in 15 categories, from deal checks and T-bill postings to settlement, sanctions, EOD and alerts. Search, filter, and open a preview of what each one does and where it goes.
  - **Use this use case:** copies the decisions into a draft of the right rule (or a new rule), ready to change and submit. A rule waiting for approval offers "Create as a new rule" instead.
  - **Saved templates** is the second tab. **Start from a use case** sits beside + New rule, and + Add decision ▾ has "From a use case…".

## Earlier: 3 Nov to 12 Nov

## At a glance

| Area | What changed |
|---|---|
| Sidebar | Home · Administration · Static Data · Configuration · **Business Process** (new) · Operation · **Market Risk** (new) · Insights |
| Administration | Authority · Roles · Users · Security Policy · Audits. Applications was removed. Book access now lives under Roles › Configure › Books |
| Configuration | Has new **Business Rules** (was Rules Engine), **Products**, **Limits** (moved from Market Risk), **Settlement** and **Dashboards** entries. **Accounting** is hidden behind a flag |
| Operation | Now holds **Deals** and **Processing Cycle** only. Deal Capture, Batch Deals, Market Risks, Auxiliary Services and Utilities were removed from the menu |
| Create forms | Every create page **opens already filled** with sample values, ready to submit. The *Manual Entry / Prefilled Fields* tab was removed |
| Look and feel | Dark theme, an Activity side panel, and one success pop-up style for every screen |

---

## App-wide

- **Dark theme.** Switch with *Dark theme / Light theme* in the avatar menu. The choice is remembered in the browser (§3).
- **No version selection.** The app is one design, and the version picker is gone (§3, §5.5).
- **Activity side panel** on every view page. It opens from an icon in the page header and has search, followers, the activity feed, and **Comment** (with @mentions) and **Email** tabs. New activity shows as a red count on the icon (§6.7A).
- **Roles in the avatar menu.** It lists every role, and Home › Dashboard follows the role you act as. Admin sees every dashboard (§5.5, §18F).
- **Success pop-up.** One card style for every screen (§6.6).
- **Additional information** on view pages shows as boxes, four per row (§6.7).
- **Create pages open prefilled.** Every create form fills itself with realistic sample values when it opens (empty fields only), so it can be reviewed and submitted straight away (§0).
- **Pop-ups keep your cursor.** Typing in a pop-up no longer jumps back to the first field.

## Sign-in

- Step 1 asks for **Username** and **Password**.
- Step 2 is two-factor: **OTP** (a 6-digit code by email) or **Authenticator** (number matching), with a countdown. The method and validity come from the Security Policy (§9, §19.7).

## Home

- **Two tabs: My Work | Dashboard.** The separate Dashboard sidebar item is gone (§10).
- **My Work** shows these sections:
  - *What's coming up*: counts, an EOD countdown and maturities.
  - *Pick up where you left off*.
  - *Needs your attention*.
  - *How the business is doing*.
- **Workflow card.** The tabs are **Deal · Settlement · Limit**, and the *Batch Deal* tab was removed. A new **Mode** filter (*Single / Batch*) sits beside Status, and uploaded batches show under Deal with Mode = Batch (§18C.4).

## Administration (§19)

- **Menu:** Authority · Roles · Users · Security Policy · Audits.
- **Roles:**
  - The header has *Edit · Configure ▾*, where Configure opens **Authority** or **Books**.
  - The view shows Assigned Authorities, Activated Trading Books and Users.
- **Users:** the page titles are *System Users / System User*.
- **Security Policy:** adds **Two-Factor Verification** (method, OTP validity). *Proxy User Validity Period* is now **Max. Proxy Duration**.
- **Audits:** also record Business Process, Limits and Book/Workflow Authority changes.

## Static Data

- **Legal Entity:**
  - A numeric **Unique ID** comes before Name.
  - Contacts are simplified.
  - A read-only **Account** section lists the entity's accounts (§16).
- **Country / Currency:** no "Used by" section. Currency no longer shows its pairs table (§13, §14).
- **Account:** Processing Organization was removed everywhere (§12).
- **Holiday Calendar:** the Non-Business Days column was removed (§15).
- **Trading Book:**
  - Each book now picks its **Financial Standard** and **Category**.
  - Posting rules attach to the book.
  - In the Products dropdown, **NDF** now shows "**Forward**" (it was "Forex Forward").

## Configuration

- **Rules Engine** (new, first entry, §18R). Holds reusable business rules: IF / AND / OR conditions, with versions and maker–checker approval. You create a rule with a form (**Basic**) or by chatting with the rule assistant (**Advanced**).
- **Products** (new fold-out). FX Products, Repo, Cashflow Engine, Charges, Collateral Management, Debt Instruments and Money Market Placement.
- **Limits** (§18H). Moved here from Market Risk:
  - **Ten sub-modules**: Country, Global Position, Desk Limit, Counterparty, Currency, Business Role, Product Category, Trading Book, Limit Review and Traders Limit.
  - **Navigation**: pick a sub-module from the **sidebar sub-menu**; the page has no tab bar.
  - **Records**: each has New, a view page and in-place Edit, with maker–checker approval.
  - **Old links**: old `/market-risk/limit/...` links redirect here.
- **Settlement** (new, §18A2). Seven sections, each with a table, a New page and a view with in-place Edit:
  - SSI
  - Agents
  - Settlement Methods
  - Transfer Workbench
  - Message Config
  - Netting Rules
  - Settlement Controls
- **Dashboards** (new, §18F):
  - **Who builds them:** only Admin builds dashboards, and each team gets one.
  - **New Dashboard:** start from five treasury templates or from scratch.
  - **The builder:** add cards, drag them into order, then **Assign** the dashboard to teams or users.
  - **Cards:** 37 in four categories, each with an expanded view. New ones include *Settlement Exceptions*, *Transfers by State*, *Limits by Status* and *Workflow Runs by Status*.
- **Accounting** is **hidden** (feature flag `ACCOUNTING_ENABLED` in `src/config/features.js`). Its pages are untouched and come back when the flag is set to `true`.
- **Processing Cycle Setup** (was EOD Setup, §18B).

## Business Process (new module, §18G)

- **Menu:**
  - Workflows
  - Queues
  - Decision Rules
  - Transformation Rules
  - Integrations (APIs, Events, Connections)
  - Checklist Items
  - AI Skills
  - Templates
  - Workflow History
- **Library items:** every item has a status life cycle, maker–checker approval, versions, a go-live date, "Used in" and an approval banner.
- **Workflow designer:** **eleven step types**, with checks before publishing and seeded workflows.
- **Workflow History:**
  - **Tabs:** All · Running · Waiting · Completed · Stopped. There is no *Batched Deal* tab.
  - **Filters:** a **Mode** filter (*Single / Batch*) comes first, then Product, Event and Queue.
  - **Batches:** uploaded deal batches appear as rows with Mode = Batch.
  - **Run pages:** each run page shows the run's progress and the actions you can take on it.

## Operation (§18C)

- **Menu:** Deals and Processing Cycle.
- **Deals:**
  - The list is now called **All Deals** (the address is unchanged: `/operation/my-deals`).
  - **New Deal ▾** offers *Single Deal* or *Batch Deal*. The product picker is a three-column pop-up with 27 products.
  - **Review before you submit** is a page with a sticky *Back to editing / Submit* bar.
  - Row menu: *View Details, Duplicate Deal, Deactivate*. Amend/cancel from the deal's **Manage service ▾**.
- **Deal form:**
  - **Deal Terms** gains these fields:
    - Type (Primary / Secondary Market)
    - Tentative Face Value
    - Current Yield
    - Settlement Account
  - **Implied Terms**: every amount shows a **currency box + value**. Grey (worked-out) fields show sensible values, and there is no "Calculated" tag.
  - **Security Information** adds Issue Date and Security Rate. **Auxiliary Service** adds Custodian and Custodian Commission.
  - **Deal Records**:
    - Liquidation (with Status)
    - Cashflow table and Charge Account
    - **Link document** and **Add document** pop-ups, with small buttons at the top right of their tables
    - Documents table with a per-row Upload
    - Charges (with Basis)
  - The **Deal Setup** menu on the left is now narrower and more compact, so the form is wider.
- **Batch deals:**
  - **Upload:** you upload from *New Deal ▾ › Batch Deal*. The file is read and its deals can be edited in place before you submit.
  - **Follow-up:** you follow a batch in Business Process › Workflow History (Mode = Batch).
  - **Approval:** when the last approval is given, its deals land in Deals.

## Market Risk (new module, §18H)

- **Sections:** Valuation, Market Quotes, Market Data Governance, Yield Curves and Pricing, Revaluation (placeholders for now). Limits live in Configuration › Limits.

## Removed

- **Admin:** the Applications page.
- **Operation menu:** Deal Capture, plus the Batch Deals, Market Risks, Auxiliary Services and Utilities entries.
- **Dashboards:** the Management Overview template.
- **Accounting menu:** General Business Rule, Posting Journal, Period Control and GL Export (and the whole Accounting menu is hidden for now).
- **Create pages:** the *Manual Entry / Prefilled Fields* tab.
- **Lists:** the *Batched Deal* tab (Workflow History) and the *Batch Deal* tab (Home › Workflow), both replaced by the **Mode** filter.

## Docs

- **DESIGN.md** has the four merged module specs (Administration, Business Process, Market Risk, Operation/Deals) and a "Recent updates" section at the top (§0).
- **CHANGES.md** (this file) summarises the changes since the last push.
