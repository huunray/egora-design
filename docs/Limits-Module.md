# Egora: Limits module

**Location in the app:** Configuration › Limits
**Base address:** `/configuration/limits`
**Describes:** the front end as built on 25 Nov 2026. Updated 3 Dec 2026 (Check Transaction, Day End, alert banners, field tooltips), 9 Dec 2026 (Limit Types page, Filter panel, S/N column) and 14 Dec 2026 (checked against the code for a rebuild on another platform; data shapes in Appendix C, building blocks and operations in Appendix D). The code is the source of truth; `DESIGN.md` §18H is the rebuild spec.
**Source BRD:** EGORA-BRD-LIM-002 v1.1 (Limit Configuration). Screen codes (SCR-xx), requirement codes (FR-LM-xx) and message codes (LMT-0xx) below come from it.
**Audience:** product and engineering people who will rebuild or extend the module, including on a platform other than React.

**How to use this document for a rebuild:** §2 gives the pages and addresses. §3 gives the data and the calculations. §4 gives the flows. §5 gives every check and message. §6 gives each screen, top to bottom. Appendix C gives the record shapes as JSON, Appendix D gives the shared screen parts and the operations a back end has to offer, and Appendices A and B give the sample data to load so the screens look as described.

---

## Contents

1. [Purpose and scope](#1-purpose-and-scope)
2. [Menu, pages and addresses](#2-menu-pages-and-addresses)
3. [Concepts and data model](#3-concepts-and-data-model)
4. [Process and flow](#4-process-and-flow)
5. [Validation rules and messages](#5-validation-rules-and-messages)
6. [Screen layouts](#6-screen-layouts)
7. [Integration with other modules](#7-integration-with-other-modules)
8. [Parked, hidden and not built](#8-parked-hidden-and-not-built)
9. [Known limitations](#9-known-limitations)
10. [File map](#10-file-map)
11. [Appendix A: seeded limits](#appendix-a-seeded-limits)
12. [Appendix B: seeded alerts and hierarchy](#appendix-b-seeded-alerts-and-hierarchy)
13. [Appendix C: record shapes](#appendix-c-record-shapes)
14. [Appendix D: building blocks and operations for a rebuild](#appendix-d-building-blocks-and-operations-for-a-rebuild)

---

## 1. Purpose and scope

The Limits module is where the bank (tenant **Meristem**) sets up the limits that cap its exposure, and where risk staff watch how much of each limit is used. It covers:

* **Limit definitions**: one record per limit (a counterparty limit, a country limit, a stop-loss, and so on). It has the common fields, plus a **Limit Details** panel that depends on the limit type.
* **Group limits**: a limit on a group (counterparty group, trader team, dealer team, trading-book group) with a tree of **Group Members** and an optional allocation for each member.
* **Maker-checker approval**: every new limit and every change waits for a second user. The decision is made on the limit's own page, which the approver reaches from **Home › My Work**.
* **Monitoring**: usage against each limit (Normal / Warning / Breached), the deals behind the usage, and **Breach & Alerts** with acknowledge, escalate and resolution.
* **Configuration summary**: a read-only view of limits by type and status, plus a readiness checklist.
* **Limit hierarchy** (parked): a tree of limits and appetite nodes, with sharing modes and over-allocation checks.

**Not in this module:** the deal-time screens (pre-deal limit check, deal override), limit-check rules (Business Rules), change requests and limit reports are outside it (see §8).

Everything runs in the browser on sample data. There is no limit engine or API yet; the code comments name `/api/v1/limits…` as the future endpoint.

---

## 2. Menu, pages and addresses

### 2.1 Sidebar

**Configuration** › **Limits** (gauge icon) folds out into:

| Menu entry | Page title | Address |
|---|---|---|
| Limit Types (7 Dec 2026) | Limit Types | `/configuration/limits/types` |
| Limit Definitions | Limit Definitions | `/configuration/limits` |
| Limit Monitoring | Limit Monitoring | `/configuration/limits/monitoring` |
| Check Transaction (3 Dec 2026) | Check Transaction | `/configuration/limits/check-transaction` |
| Day End (3 Dec 2026) | Day End | `/configuration/limits/day-end` |

**Limit Hierarchy** (`/configuration/limits/hierarchy`) is in `LIMIT_SECTIONS` with `hidden: true`, so it is not on the menu, but its page still opens at that address.

Limits sits after **Cash Flow** and before **Settlement** in the Configuration fold-out. **Accounting**, which would sit between Limits and Settlement, is hidden by a feature flag. A limit's own pages (New, view) light up the *Limit Definitions* entry (`limitSectionAt` in `config/limits.js`).

### 2.2 All addresses

| Address | What opens |
|---|---|
| `/configuration/limits` | Limit Definitions, table view |
| `/configuration/limits?view=summary` | Limit Definitions, Summary view |
| `/configuration/limits/new` | New limit (opens filled in, ready to submit) |
| `/configuration/limits/:id` | A limit's view page, e.g. `/configuration/limits/LIM-000311` |
| `/configuration/limits/:id?edit=1` | The view page with Edit already on (ignored while a change is pending) |
| `/configuration/limits/:id/edit` | Redirects to `…/:id?edit=1` |
| `/configuration/limits/monitoring` | Limit Monitoring, with the most-used limit picked |
| `/configuration/limits/monitoring?limit=LIM-…` | Limit Monitoring, with that limit picked |
| `/configuration/limits/monitoring?limit=…&alert=ALT-…` | …with that alert picked in Breach & Alerts |
| `/configuration/limits/alerts?alert=ALT-…` | Old Breach & Alerts address: redirects to Monitoring and keeps `?alert=`, which picks the alert's limit |
| `/configuration/limits/check-transaction` | Check Transaction (§6.8) |
| `/configuration/limits/day-end` | Day End (§6.9) |
| `/configuration/limits/approvals` | Old Approval Queue address: redirects to `/home` |
| `/configuration/limits/hierarchy` (`?h=HIER-…`, `?node=N-…`) | Limit Hierarchy (parked) |
| `/configuration/limits/*` (anything else) | Redirects to `/configuration/limits` |
| `/market-risk/limit/*` | Old Market Risk › Limit addresses: redirect to `/configuration/limits` |
| `/configuration/limits/types` | Limit Types (`LIMIT_TYPES_PATH`), first on the Limits menu |
| `/static-data/domain-manager/domains-values?domain=limitType` | Old Domain Data address: forwards to `/configuration/limits/types` |

### 2.3 Breadcrumbs (`hooks/useLimitCrumbs.js`)

* `Home › Configuration › Limits › Limit Types`
* `Home › Configuration › Limits › Limit Definitions`
* `Home › Configuration › Limits › Limit Definitions › LIM-000311` (or `New`, or `Not found`)
* `Home › Configuration › Limits › Limit Monitoring`
* `Home › Configuration › Limits › Limit Hierarchy`

*Home* and *Limits* are links. *Configuration* is plain text.

---

## 3. Concepts and data model

### 3.1 Limit types (Configuration › Limits › Limit Types · the `limitType` domain)

A limit type sets what a limit attaches to (**Limit Object**), how usage is measured (**Measure**), and the defaults a new limit copies. It is a structured domain in `src/data/domains.js`.

| Column | Values | Notes |
|---|---|---|
| Code | Capitals, digits and `_` | Unique (LMT-002) |
| Name | Text | |
| Group | Yes / No (a switch) | Shown as *Group* / *Single* in the Limit Type lookup |
| Category | Credit, Settlement, Market, Regulatory, Operational | Edit pop-up only |
| Limit Object | Counterparty, Counterparty group, Country, Issuer, Dealer, Dealer group, Trader group, Desk, Desk and Product Type, Trading book, Trading book group, Legal entity | |
| Measure | Exposure amount, Payments per value date, Face or market value held, Deal size, Outstanding notional, Market value of positions, Tenor (days), NOP amount, P&L loss | |
| Default Control | Soft limit / Hard limit | A Regulatory type must be Hard |
| Default Warning % | 1.00–99.99 | Must be below the level % (LMT-006) |
| Default Limit Level % | > 0 | |
| Temporary Excess | Allowed / Not allowed | A Regulatory type can't allow it |
| Review Cycle (months) | Whole months, optional | |

Once a limit uses a type, its Code, Group, Category, Object and Measure are locked (`lockWhenUsed`, LMT-010). A type in use can't be deactivated or recycled (LMT-011).

**The fourteen shipped types** (every one has Warning 80.00 and Level 100.00):

| Code | Name | Category | Object | Measure | Control | Excess | Review | Group |
|---|---|---|---|---|---|---|---|---|
| CPTY | Counterparty limit | Credit | Counterparty | Exposure amount | Hard | Allowed | 12 | No |
| CPTY_GROUP | Counterparty group limit | Credit | Counterparty group | Exposure amount | Hard | Allowed | 12 | Yes |
| TRADER_GROUP | Trader group limit | Market | Trader group | Outstanding notional | Hard | Allowed | 12 | Yes |
| DEALER_GROUP | Dealer group limit | Operational | Dealer group | Deal size | Hard | Not allowed | 12 | Yes |
| BOOK_GROUP | Trading book group limit | Market | Trading book group | Market value of positions | Hard | Allowed | 12 | Yes |
| SETTLE | Settlement limit | Settlement | Counterparty | Payments per value date | Hard | Allowed | 12 | No |
| COUNTRY | Country limit | Credit | Country | Exposure amount | Hard | Allowed | 12 | No |
| ISSUER | Issuer limit | Credit | Issuer | Face or market value held | Hard | Allowed | 12 | No |
| DEALER | Dealer limit | Operational | Dealer | Deal size | Hard | Not allowed | 12 | No |
| PRODUCT | Product limit | Market | Desk and Product Type | Outstanding notional | Soft | Allowed | 12 | No |
| TRADING_BOOK | Trading book limit | Market | Trading book | Market value of positions | Hard | Allowed | 12 | No |
| TENOR | Tenor limit | Credit | Counterparty | Tenor (days) | Hard | Not allowed | 12 | No |
| NOP | Net open position | Regulatory | Legal entity | NOP amount | Hard | Not allowed | 12 | No |
| STOPLOSS | Stop-loss limit | Market | Desk | P&L loss | Soft | Not allowed | 1 | No |

Only **Active** types are offered in the New limit's Limit Type lookup (`activeLimitTypes`).

### 3.2 Which Limit Details panel a type gets (`panelKeyOf`)

The type decides the panel. The order of the checks matters:

1. **Group = Yes**: the Limit Object picks the group panel. *Trader group* gives `traderGroup`. *Dealer group* or *Dealer* gives `dealerGroup`. *Trading book group* or *Trading book* gives `bookGroup`. Anything else gives `group` (counterparty group).
2. Measure *Tenor (days)* gives `tenor`.
3. Measure *NOP amount*, or Object *Legal entity*, gives `nop`.
4. Measure *P&L loss* gives `stoploss`.
5. Measure *Payments per value date* gives `settlement`.
6. Otherwise the Object decides. Counterparty group gives `group`, Country `country`, Issuer `issuer`, Dealer `dealer`, Desk or Desk and Product Type `product`, and Trading book `tradingBook`. Anything else gives `counterparty`.

### 3.3 Common fields of a limit (BRD fields 1–17)

| Key | Label | Asked on the form? | Allowed values / default |
|---|---|---|---|
| `id` | Limit ID | No (generated) | `LIM-` + six digits. The next number is one above the highest ID, and never below LIM-000396 |
| `name` | Limit Name | Yes, required, max 80 | Filled automatically ("CPTY_BANK_F counterparty limit") until the user types over it |
| `entity` | Legal Entity | **No** (since 18 Nov) | `LE_001` Meristem Securities Limited (default), `LE_002` Meristem Wealth Management. Shown on the view |
| `typeCode` | Limit Type | Yes, required. A lookup on New; read-only on Edit (LMT-038) | An active `limitType` code |
| `owner` | Limit Owner | **No** (since 18 Nov) | `RISK_01` Ngozi Okafor (default), `RISK_02` Tunde Bakare, `RISK_03` Adaeze Nwosu (all Limit Officers) |
| `approvalRef` | Approval Reference | No | Seeded only (e.g. `MCC/2026/118`) |
| `control` | Control Type | No: copied from the type | `Soft limit` / `Hard limit`. Always Hard for a Regulatory type |
| `warningPct` | Warning % | Yes, required | 1.00–99.99. Defaults to the type's warning (80.00) |
| `levelPct` | Limit Level % | No: copied from the type | Default 100.00 |
| `allowExcess` | Allow temporary excess | Yes (a tick box) | Can only be ticked when the type allows excess and is not Regulatory |
| `maxExcessPct` | Max Excess % | Yes, once ticked (required) | 0.01–100.00. Defaults to 10.00 when ticked; cleared when unticked |
| `effectiveDate` | Effective Date | Yes, required | New: today |
| `expiryDate` | Expiry Date | Yes, required | New: today + 1 year − 1 day |
| `reviewDate` | Next Review Date | Yes, required | Expiry − 30 days. If the type's review cycle is under 12 months: effective + cycle × 30 days |
| `onExpiry` | On Expiry | Yes, required | `Block new deals` (default) / `Suspend` |
| `status` | Status | No | See §3.7 |
| `used` | (usage) | No | Sample figure in the limit currency. 0 for a new limit |
| `version`, `approvedOn` | Version | No | 0 and blank until the first approval |
| `pending` | | No | `{ type: 'create' or 'edit', by, at, values?, changes?, previousStatus?, reason? }` |
| `activity` | | No | History list shown in the Activity panel |

### 3.4 Limit Details panels (SCR-02A to SCR-02K)

Read-only fields ("read") are filled by Egora and never typed in (FR-LM-15). *Required* is marked ✓.

**Counterparty limit (SCR-02A, `counterparty`)**. Object = counterparty.

| Field | Type | Req | Notes |
|---|---|---|---|
| Counterparty | lookup `limitCounterparty` | ✓ | |
| Parent Limit | lookup `limitParent` | ✓ when the counterparty's group has a live group limit | Fills itself with that group limit (same entity) and offers only that one. Greyed out with "None" when there is none (LMT-003) |
| Limit Currency | select NGN, USD, EUR, GBP | ✓ | |
| Limit Amount | money | ✓ | > 0 |
| Max Tenor (days) | days | | 1–18,250 |
| Product Scope | multi: MM Placement, MM Taking, FX Spot, FX Forward, FX Swap, Commercial Paper, Bonds, Treasury Bills, Repo | ✓ | |

**Counterparty group limit (SCR-02B, `group`)**. Object = group. Has members of kind *counterparty*.

| Field | Type | Req |
|---|---|---|
| Counterparty Group | lookup `limitGroup` | ✓ |
| Parent Limit | lookup `limitParent` (narrowed to country limits) | |
| Limit Currency | select | ✓ |
| Limit Amount | money | ✓ |
| Product Scope | multi: All Product Types + the product types | ✓ |
| Group Members | member tree (§3.5) | |

**Trader group limit (SCR-02B, `traderGroup`)**. Object = team. Members are the *traders* of the team.
Fields: Team (lookup `limitTraderTeam`, trading teams only) ✓ · Limit Currency ✓ · Limit Amount ✓ · Product Scope ✓ · Group Members.

**Dealer group limit (SCR-02B, `dealerGroup`)**. Object = team. Members are the *dealers* of the team.
Fields: Team (lookup `limitDealerTeam`, dealing teams only) ✓ · Limit Currency ✓ · **Max Per Deal** (stored as `amount`) ✓ · Max Per Day (money, > 0) · Product Scope ✓ · Group Members.

**Trading book group limit (SCR-02B, `bookGroup`)**. Object = book group. Members are the *trading books* of the book group.
Fields: Book Group (lookup `limitBookGroup`) ✓ · Measured On (Market value of positions / Notional of positions) ✓ · Limit Currency ✓ · Limit Amount ✓ · Group Members.

**Settlement limit (SCR-02C, `settlement`)**. Object = counterparty.
Fields: Counterparty ✓ · Limit Currency ✓ · **Daily Payment Amount** ✓ · Payment Currencies (multi of NGN, USD, EUR, GBP) ✓ · Counted On (read: "Each value date separately") · Released When (Payment sent / Payment confirmed / Counter-payment received) ✓.

**Country limit (SCR-02D, `country`)**. Object = country.
Fields: Country (lookup `limitCountry`) ✓ · Kinds Covered (Banks / Corporates / All) ✓ · Limit Currency ✓ · Limit Amount ✓ · Counterparties Covered (read, e.g. "2 active": counterparties in that country of the chosen kind).

**Issuer limit (SCR-02E, `issuer`)**. Object = issuer.
Fields: Issuer (lookup `limitIssuer`) ✓ · Product Types (multi: Commercial Paper, Bonds, Treasury Bills) ✓ · Measured On (Face value held / Market value held) ✓ · Limit Currency ✓ · Limit Amount ✓ · Include pending purchases (tick box).

**Dealer limit (SCR-02F, `dealer`)**. Object = dealer.
Fields: Dealer (lookup `limitDealer`) ✓ · Desk (read, from the dealer) · Product Type (select) ✓ · Limit Currency ✓ · **Max Per Deal** ✓ · Max Per Day · Max Tenor (days).

**Product limit (SCR-02G, `product`)**. Object = "`DESK` `Product Type`" (e.g. `DESK_MM MM Placement`).
Fields: Desk (select DESK_MM · Money Market, DESK_FX · FX, DESK_FI · Fixed Income) ✓ · Product Type ✓ · Sub Product Types (multi: Call, Fixed term, Rollover, Discounted, Interest bearing; empty means "All") · Measured On (Outstanding notional / Amount dealt today) ✓ · Limit Currency ✓ · Limit Amount ✓ · Book Scope (multi of trading-book codes; empty means "All books").

**Trading book limit (SCR-02H, `tradingBook`)**. Object = trading book.
Fields: Trading Book (lookup `limitBook`) ✓ · Desk (read) · Measured On (Market value of positions / Notional of positions) ✓ · Limit Currency ✓ · Limit Amount ✓ · Product Scope (multi; empty means "All products in the book").

**Tenor limit (SCR-02I, `tenor`)**. Object = counterparty or product type. It has no amount and no usage.
Fields: Applies To (radio: Counterparty / Product Type) ✓ · Counterparty ✓ (when Counterparty) · Product Type ✓ (when Product Type) · Max Tenor (days) ✓ (1–18,250) · Tenor Measured As (Trade date to maturity / Value date to maturity) ✓ · Product Scope ✓.

**NOP limit (SCR-02J, `nop`)**. Object = legal entity. Always measured in NGN (the capital base currency).
Fields: Legal Entity (read) · NOP Method (read: "Net aggregate (bank policy)") · Capital Base (read: NGN 600,000,000,000.00) · Long % ✓ · Short % ✓ (0.00–100.00, LMT-040) · Long Amount and Short Amount (read: capital base × %) · Currencies Covered (multi: All foreign currencies, USD, EUR, GBP) ✓.

**Stop-loss limit (SCR-02K, `stoploss`)**. Object = desk, dealer or trading book.
Fields: Applies To (radio: Desk / Dealer / Trading book) ✓ · Desk ✓ / Dealer ✓ / Trading Book ✓ (whichever applies) · Period (Daily / Month-to-date / Year-to-date) ✓ · Limit Currency ✓ · **Loss Amount** ✓ · Losses Counted (read: "Realised and unrealised") · Period Resets (read: "Start of the period, entity time").

Each panel has a `sample`. When a type is picked, its sample values are copied in so that Submit stays ready (see §4.1).

### 3.5 Group members

A group limit stores `members`: a flat list of `{ id, ref, amount, parent }`, read as a tree (`parent` is another member's `id`).

| Member kind | Group field | Lookup | Members come from | Allocation |
|---|---|---|---|---|
| counterparty | `group` | `limitCounterparty` | Any counterparty (not restricted to the group) | Optional |
| trader | `team` | `limitTrader` | Only people of the picked team | Optional |
| dealer | `team` | `limitDealer` | Only people of the picked team | Optional |
| book | `bookGroup` | `limitBook` | Only books of the picked book group | Optional |

* Picking or changing the group, team or book group replaces the members with every member of that group, each with a blank allocation.
* A member can appear only once.
* A blank allocation means the member "Shares the group limit" (this is how the view shows it).
* People keep a `location` in the data, but the form and view no longer show it (since 18 Nov).

### 3.6 Usage, the 100% line and usage status

* **Line** (`lineOf`), the amount usage is compared with:
  * Tenor limit: none, so no usage is shown.
  * NOP: capital base × Short %.
  * Dealer and Dealer group: **Max Per Day** when it is set, else the amount.
  * Every other type: Limit Amount.
* **Usage %** = `used / line × 100`.
* **Usage status** (`usageStatus`, FR-LM-23):
  * **Breached**: usage % is above the limit's Limit Level % (default 100).
  * **Warning**: usage % is at or above Warning % (default 80).
  * **Normal**: otherwise, and always for a tenor limit.
* **Usage bar** (`UsageBar`): a hairline bar with the % beside it. Soft green when Normal, amber when Warning, red when Breached. The width is capped at 100% and is at least 2%.
* **Available** = line − used. It can go negative.
* **Currency**: the limit currency, except NOP, which is always NGN. Dashboards and hierarchy roll-ups convert at the illustrative bank mid rates `FX_TO_NGN` (USD 1,500, EUR 1,650, GBP 1,900).
* **Amount display**: the table shows `NGN 40,000,000,000.00`. Fact cards and monitoring show millions, e.g. `NGN 40,000.00m`.

### 3.7 Statuses

**Limit status** (the `status` column; Status filter values: Active, Pending approval, Suspended, Expired, Closed, Rejected):

| Status | Set when |
|---|---|
| Pending approval | A new limit is submitted (`pending.type = 'create'`), or a change to an existing limit is submitted (`'edit'`) |
| Active | A new limit is approved, or an approved edit (unless the limit's `limitStatus` is otherwise) |
| Rejected | A new limit is rejected. It can be edited and resubmitted |
| (previous status) | A rejected edit returns the limit to the status it had before |
| Suspended | Seeded only (LIM-000305). No screen action suspends a limit |
| Expired, Closed | Offered in the filter, but nothing in the code sets them |

Suspended, Expired and Closed rows are muted in the table. A limit is **live** (`isLiveLimit`) unless it is Rejected, Closed, or a pending new limit.

**Usage status:** Normal · Warning · Breached (§3.6).

**Alert status:** Open · Acknowledged · Covered by override · Resolved. No screen action sets *Covered by override*.

**Alert types:** Warning, Soft limit exceeded, Hard limit stop, Breach (passive), Override approved, Excess ending, Excess ended over limit, Review due, Expiry due.

### 3.8 Reference data (sample, in `data/limits.js`)

* **Entities:** LE_001 Meristem Securities Limited (NGN), LE_002 Meristem Wealth Management (NGN).
* **Counterparties:** CPTY_BANK_A Bank A Plc, CPTY_BANK_A_SEC Bank A Securities Ltd (both in GRP_BANK_A), CPTY_BANK_E (GRP_BANK_E), CPTY_BANK_F (no group), CPTY_BANK_G (GRP_BANK_G), CPTY_BANK_UK, CPTY_BANK_LDN London Clearing Bank (GB), CPTY_BANK_US (US), CPTY_CORP_B Corporate B Ltd (Corporates).
* **Groups:** GRP_BANK_A, GRP_BANK_E, GRP_BANK_G.
* **Countries:** CTRY_NG, CTRY_GB, CTRY_US, CTRY_ZA.
* **Issuers:** ISS_CORP_C, ISS_FGN, ISS_BANK_D.
* **Desks:** DESK_MM, DESK_FX, DESK_FI.
* **Teams:** TEAM_FX_TRADING, TEAM_FI_TRADING (trader); TEAM_MM_DEALING, TEAM_FX_DEALING (dealer).
* **Traders:** TRADER_01 to TRADER_05.
* **Dealers:** DEALER_01 to DEALER_05.
* **Book groups:** BKG_TRADING, BKG_BANKING.
* **Books:** TB_FX_TRADING, TB_MM_BOOK, TB_FI_TRADING, TB_FX_SWAPS, TB_LIQUIDITY.
* **Bank policy** (`BANK_POLICY`): POL-LIM-LE_001 v2, approved 15 Oct 2026; refresh 5 min; stale after 10 min; escalate after 30 min to Head of Risk; approver role *Risk Officer*.
* **Capital base:** NGN 600bn, approved 30 Sep 2026.

Lookups show names, not codes. Each lookup's picker lists code and name, plus extra columns: a counterparty shows Group, Country of risk and Kind; a person shows Team, Location and Desk.

---

## 4. Process and flow

### 4.1 Creating a limit

1. The user clicks **New limit** on Limit Definitions (or the **+** beside the title on a view page).
2. The form opens **filled with a sample counterparty limit** (`blankLimit`): type CPTY, counterparty CPTY_BANK_F, NGN 20,000,000,000, max tenor 365, scope MM Placement / FX Spot / FX Forward, today to one year, On Expiry *Block new deals*, and name "CPTY_BANK_F counterparty limit". Submit is ready straight away.
3. Changing **Limit Type** copies the type's defaults and its panel's sample values (`typeDefaults`, FR-LM-08):
   * control (Hard for a Regulatory type)
   * warning %, level %
   * whether excess is allowed (Max Excess % 10.00 when it is)
   * review date
   * members of the sample group, for a group type
4. Picking a counterparty on a counterparty limit sets its **Parent Limit** to that counterparty's group limit, if one exists.
5. The name follows the object and type until the user types their own.
6. **Submit for approval** runs every check (§5). Any failure shows a red callout at the top, "Fix this / these N before saving", listing every message with its code, plus a toast "Fix the highlighted fields". Errors also show under the fields.
7. On success the limit is stored with status **Pending approval**, `used: 0`, `version: 0`. A success card titled *Submitted for approval* says: "LIM-000396 … was submitted for approval. The Risk Officer must approve it before it takes effect." It offers **View record** and **Back to limits**.
8. **Save as draft** keeps the form in the browser and returns to the list. The form offers to restore the draft next time. **Cancel** asks "Discard this limit?" when the form has changed.

### 4.2 Approval (maker-checker)

There is **no approval queue page**. Approvals go through **Home › My Work**:

```mermaid
sequenceDiagram
  participant M as Maker (Limit Officer)
  participant S as limitStore
  participant W as Home › My Work
  participant C as Checker (Risk Officer)
  M->>S: Submit for approval (create / edit)
  S-->>W: useLimitRequests() → limitWorkflowTasks()
  Note over W: Needs your attention: "New limit · CPTY_CORP_B", "Increase · CTRY_GB" …
  C->>W: Review
  W->>C: opens /configuration/limits/:id
  C->>S: Approve or Reject (with a reason) in the approval banner
  S-->>S: Approve: apply, version +1 (edit), audit "Limit"
```

* `buildRequests` turns every limit with a pending create or edit, and every pending hierarchy change, into a request. Each request has:
  * an ID `REQ-000…`
  * a type: *New limit*, *Increase* or *Decrease* (the amount changed), *Amend terms* (other fields), or *Configuration change* (hierarchy)
  * the object, the change, the maker, the time and a path
* `limitWorkflowTasks` maps each request to a My Work task: `id: limit-REQ-…`, `category: 'limit'`, `ref` = limit ID, `product: "<type> · <object>"`, from *Limit Officer* to *Risk Officer*, status *Submitted*, and `path` = the limit page (or `/configuration/limits/hierarchy?node=…`).
* **Review** in My Work opens that path. On the limit's page, the **approval banner** shows *New limit pending approval* or *Changes pending approval*, who submitted it, the changed fields (from → to), and **Approve** / **Reject**. Reject asks for a reason ("Tell the maker why, so they can fix it and resubmit.").
* **Maker ≠ checker** (LMT-020): the person who submitted sees "You can't approve your own change" and "Waiting for another user to approve." The signed-in demo user is *Pamela Ogochukwu*. Seeded requests come from *Sarah Ojomo*, so Pamela can approve them.
* On approval (`limitStore.approve`):
  * The pending values are applied and the status resolves to Active (or the seeded `limitStatus`).
  * A **new limit** gets version 1. An **approved edit** makes a new version (version + 1, FR-LM-12).
  * `approvedOn` = today.
  * The change is written to **Administration › Audits** with object type *Limit*.
* On rejection, a new limit becomes **Rejected**. Its banner shows the reason and *Edit and resubmit*, and resubmitting sends it back as a new-limit request. A rejected edit is dropped and the limit returns to its previous status.

### 4.3 Amending a limit

* **Edit** is on the view page header (or the row menu, or `?edit=1`). It is disabled with the tooltip "A change is waiting for approval" while anything is pending.
* Edit swaps the facts and details for the same fields **in place** (no separate page). **Limit Type is read-only** (LMT-038). The header buttons become **Cancel** / **Save**.
* **Save** validates. If nothing differs it shows the toast "No changes to submit". Otherwise it submits the change (`submitEdit`) and shows the toast "Changes to LIM-… submitted for approval; version N stays in force until approved". For a Rejected limit the toast is "LIM-… resubmitted for approval".
* While the edit is pending, the record keeps its current values and status *Pending approval*. Usage is still measured against the **current** amount.

### 4.4 Utilisation by deals

* Usage (`used`) is **sample data** on each limit. Deal capture does not update it.
* **Deals Using This Limit** (in Monitoring) comes from `dealsOf(limit)`:
  * LIM-000311 and LIM-000313 have fixed BRD deals, e.g. MM-2026-000398 NGN 20,000m Principal, and FX-2026-000405 counted as "MTM 120.00 + 7,500.00 × 5%".
  * A counterparty group limit rolls up its member counterparties' CPTY limit deals.
  * Other limits get two or three generated deals whose total **always equals Used** (FR-LM-24).
  * Each deal row shows *How it counts* for its type: Principal, Member usage, Amount dealt today, Market value of position, Amount paid on the value date, Counterparty usage converted, Face value held, Outstanding notional, Net short position, or Realised and unrealised loss.
* These deal references are not real records in Operation › Deals.

### 4.5 Breach checking and alerts

```mermaid
flowchart LR
  A[Usage changes] --> B{usage % vs levels}
  B -- "< Warning %" --> N[Normal]
  B -- ">= Warning %" --> W[Warning]
  B -- "> Limit Level %" --> X[Breached]
  W & X --> AL[Alert raised: Open]
  AL --> AC[Acknowledge → Acknowledged]
  AL --> ES[Escalate → Head of Risk]
  AC & AL --> RS[Resolution drawer]
  RS -- Save --> AL
  RS -- Resolve --> R[Resolved]
```

* Alerts are **seeded** (Appendix B). Nothing raises a new alert when usage changes. Their history lines quote the intended engine behaviour: LMT-014 hard stop, LMT-016 auto-escalation after 30 minutes, LMT-018 review due.
* **Acknowledge** shows only on an *Open* alert and sets it to *Acknowledged*.
* **Escalate** shows on an alert that is not resolved and not yet escalated. It sets *Escalated to: Head of Risk*.
* **Resolution** opens a right-hand drawer with these fields, all required to resolve:
  * Root Cause: Market movement (FX rate), MTM increase, Limit reduced, Limit expired, Deal booking error, Other
  * Action Taken: Exposure reduced, Temporary excess, Deal override, Limit increase requested, Accepted by Risk Officer, Other
  * Resolved Date: defaults to today
  * Comment: up to 500 characters
* **Save** stores the draft without resolving (toast "ALT-… saved"). **Resolve** sets *Resolved* (toast "ALT-… resolved").
* **LMT-017:** while the limit is still Breached, the only Action Taken that can resolve it is *Accepted by Risk Officer*.
* A resolved alert shows **View resolution**, with the drawer read-only and a single **Close** button.
* Every alert action is added to the alert's history, signed by the current user. The history shows in the page's **Activity** panel.

### 4.6 Retiring a limit (Recycle)

* **Recycle** is at the bottom of the view page ("Recycle this limit · This can't be undone.") and in the row menu. It is disabled while a change is pending.
* If the limit has usage (`used > 0`), a dialog says "LIM-… can't be recycled. Limit has live deals and cannot be closed (LMT-023). NGN … is still in use." and offers only **Close**.
* Otherwise a confirm dialog ("Recycle LIM-…? "…" will be removed. This can't be undone.") **removes the record immediately**. This does not go through approval, and the toast is "LIM-… recycled". From the view page it then returns to the list.
* There is no Suspend, Close or Expire action. *On Expiry* is stored but nothing acts on it.

### 4.7 Lifecycle summary

```mermaid
stateDiagram-v2
  [*] --> PendingCreate: Submit for approval
  PendingCreate --> Active: Approve (v1)
  PendingCreate --> Rejected: Reject (reason)
  Rejected --> PendingCreate: Edit and resubmit
  Active --> PendingEdit: Edit › Save
  PendingEdit --> Active: Approve (version + 1)
  PendingEdit --> Active: Reject (back to previous status)
  Active --> [*]: Recycle (only when used = 0)
  Rejected --> [*]: Recycle
  note right of PendingCreate: status "Pending approval"
  note right of PendingEdit: status "Pending approval", old values stay in force
```

### 4.8 Hierarchy changes (parked page)

On the Limit Hierarchy page, **Add Child**, **Move Node** and **Save** (Sharing Mode / Max Over-allocation %) each submit a change for approval through `hierarchyStore.submit`. There is one pending change per node, and every button is disabled while one is pending. The change appears in My Work as a *Configuration change*. The approver uses the **Change pending approval** callout on the node (Approve / Reject; the maker sees "You can't approve your own change"). Approve applies it. Reject drops it without a reason.

---

## 5. Validation rules and messages

### 5.1 Limit save (`validateLimit`, FR-LM-10)

| Code | Check | Message |
|---|---|---|
| LMT-001 | Required: Limit Name, Legal Entity, Limit Type, Limit Owner, Warning %, Effective/Expiry/Next Review Date, On Expiry; Max Excess % when excess is ticked; every required panel field | "{Label} is required (LMT-001)." |
| LMT-031 | A new limit's type must be Active | "This limit type is not active (LMT-031)." |
| LMT-005 | Money fields > 0 | "Amount must be greater than zero (LMT-005)." |
| (days) | 1 to 18,250 whole days | "Enter 1 to 18,250 days." |
| LMT-040 | NOP Long % / Short % between 0 and 100 | "Percentage must be between 0.00 and 100.00 (LMT-040)." |
| (warning) | Warning % 1.00–99.99 | "Enter 1.00 to 99.99." |
| LMT-006 | Warning % < Limit Level % | "Warning % must be lower than the limit level, 100.00% (LMT-006)." |
| (excess) | Max Excess % 0.01–100 | "Enter 0.01 to 100.00." |
| LMT-007 | Expiry after Effective | "Expiry must be after the effective date (LMT-007)." |
| LMT-007 | Review on or before Expiry | "Review must be on or before expiry (LMT-007)." |
| (members) | A row needs a member | "Pick a {counterparty / trader / dealer / trading book}." |
| (members) | No duplicates | "{Name} is already a member." |
| (members) | Must be in the picked team or book group (trader, dealer, book) | "{Name} is not in {group}." |
| (members) | Allocation > 0 when given | "Allocation must be greater than zero." |
| LMT-003 | The parent of a counterparty limit must be its own group's limit | "{CPTY} has no group limit, so it takes no parent limit (LMT-003)." / "The parent must be {LIM-…}, the {GRP} group limit (LMT-003)." |
| LMT-004 | One live limit per legal entity + type + object | "An active limit already exists for this entity, type and object: {LIM-…} (LMT-004)." (shown on the panel's first field) |
| LMT-038 | Limit Type can't change after first save | Enforced by making the field read-only on Edit |

The **Submit for approval** button (and Save as draft) stays disabled until every required field has a value. Format and business checks run when the user submits.

### 5.2 Limit Types

| Code | Message |
|---|---|
| LMT-002 | "Use capitals, digits and underscore only (LMT-002)." / "Limit type code already exists or is in use (LMT-002)." |
| LMT-006 | "Warning % must be lower than limit level % (LMT-006)." |
| (other) | "Enter 1.00 to 99.99." · "Enter a percentage above zero." · "Enter whole months." · "A Regulatory type is always a hard limit." · "A Regulatory type can't allow temporary excess." |
| LMT-010 / 011 | Locked fields once the type is in use; can't deactivate or recycle a type in use: "Used by N limits; it can't be deactivated (LMT-011)" / "{CODE} is used by N limits." |
| (required) | "Enter {field name in lower case}." for each empty required field (all but Review Cycle) |

The checks are in `validateLimitType` (`src/data/domains.js`). Code must match `^[A-Z0-9_]+$` and be unique among limit types. Warning must be 1.00–99.99 and below Level. Level must be above zero. Review Cycle, when given, must be whole months. A Regulatory category forces Default Control *Hard limit* and Temporary Excess *Not allowed*.

### 5.3 Other rules

| Code | Where | Rule / message |
|---|---|---|
| LMT-008 | Hierarchy | Children's allocated amounts may not exceed the parent beyond the allowed % (100% for *Allocated, strict*; Max Over-allocation % for *Allocated, parent cap binds*; not checked for *Shared pool*): "Child limits exceed the parent beyond the allowed …% (LMT-008)." |
| (hierarchy) | Hierarchy | Max Over-allocation % must be 100.00 to 200.00 |
| LMT-009 | Hierarchy | Move Node never offers the node itself, its descendants or its current parent |
| LMT-017 | Resolution | "Breach cannot be resolved while usage is above the limit, unless the approver accepts it (LMT-017)." |
| LMT-020 | Approvals | The maker can't approve their own change |
| LMT-023 | Recycle | "Limit has live deals and cannot be closed (LMT-023)." |
| LMT-027 | Monitoring | The As-of stamp turns amber with a warning icon once figures are 10+ minutes old: "Figures may be out of date: last refresh … (LMT-027)" |

---

## 6. Screen layouts

All pages use the standard `PageHeader`, small toolbar buttons (`btn--sm`), compact `DataTable`s and the shared components (Appendix D). There are no helper lines under fields. Colours come from theme tokens (light and dark themes).

**Every table** (since 8 Dec 2026):
* An **S/N** column comes first (1, 2, 3… on the page). `DataTable` adds it on its own.
* Row actions sit in a **⋮ menu** at the right end of the row, never as buttons in the row.
* The toolbar above a table (`TableToolbar`) holds, from left to right: the search box, one **Filter** button, small chips for the filters in use, **Clear** (once anything is searched or filtered), then **Export** as an icon button on the right. Filters never line up in the bar. The Filter button opens a panel with one dropdown per filter, each with an *All* option. The button shows how many filters are on, and the panel has its own Clear.
* The pinned-column divider shows only when the table is wide enough to scroll sideways.

### 6.1 Limit Definitions, table view (`LimitDefinitionsPage`, SCR-02)

* **Header:** title *Limit Definitions*. On the right, a small segmented control **Limits | Summary** (icons List / PieChart), which writes `?view=summary`, and the primary **+ New limit**.
* **Panel "Limits"** with a count, then the toolbar:
  * Search: "Search limit ID, name or object…". It matches ID, name, type name, object code and name, and entity.
  * **Filter** panel with **Type** (the limit types by name), **Entity** (LE_001, LE_002) and **Status** (Active, Pending approval, Suspended, Expired, Closed, Rejected). Each has an *All* option.
  * **Export** (icon button): downloads `limit-definitions.csv` with Limit ID, Limit Name, Limit Type, Legal Entity, Limit, Usage %, Expiry and Status. Toast "Exported N limits".
* **Columns** (all sortable except the menu):

| Column | Content |
|---|---|
| S/N | Row number |
| Limit ID | Purple link to the view |
| Limit Name | Bold, wraps |
| Type | Type name |
| Entity | Entity code |
| Limit | Right-aligned. Amount with currency, or "365 days" for tenor |
| Usage | Usage bar + % ("—" for tenor) |
| Expiry | dd Mon yyyy |
| Status | Status pill |
| ⋮ | **View**, **Edit**, **Recycle** (danger, after a divider). Edit and Recycle are disabled while pending ("A change is waiting for approval") |

* 10 rows a page. Clicking a row opens the view. Suspended, Expired and Closed rows are muted.
* **Empty states:** "No matching limits · Try a different search term, or clear the filters." / "No limits yet · Set up the first limit."

### 6.2 Limit Definitions, Summary view (SCR-12, read-only)

* A **Legal Entity** select (default LE_001, options "LE_001 · Meristem Securities Limited", …).
* **Fact cards:** Bank policy ("v2 · 15 Oct 2026") · Capital base (NGN 600,000,000,000.00) · Active limits · Due for review (review within 30 days).
* **Panel "Limits by Type and Status":** S/N · Limit Type · Active · Pending · Suspended · Expired · Due for review. Only types with at least one limit for the entity are listed, and zeros are greyed. Empty state: "No limits for this entity".
* **Panel "Readiness"**, with "N open" when anything fails. A checklist with a green tick or an amber alert icon:
  1. "N limit types active in Limit Types"
  2. "Every counterparty limit sits under its group limit" / "N counterparty limits not under their group limit"
  3. "Every credit and market limit is placed in a hierarchy" / "LIM-… not placed in a hierarchy" (tenor, NOP, STOPLOSS, DEALER and SETTLE are exempt)
  4. "No limit expires within 30 days" / "N limits expire within 30 days"
  5. "No review due within 30 days" / "N reviews due within 30 days"
  6. "Capital base approved 30 Sep 2026; NOP amounts current" (always ticked)
  7. "Risk Officer role held by 2 users (four-eyes possible)" (always ticked)

### 6.3 New limit (`LimitNewPage`)

* **Header:** back arrow to Limit Definitions, title *New limit*, and the **layout toggle** (two-column on by default; `useWideLayout`).
* The page **opens filled in** (§4.1).
* **Two-column `FormLayout`**, row 1, four fields a side in pairs:

| Left column | Right column |
|---|---|
| Limit Name · Limit Type | Effective Date · Next Review Date |
| Warning % · **Allow temporary excess, max %** | Expiry Date · On Expiry |

  *Allow temporary excess, max %* is the label of the Max Excess % box: a tick box with the input under it. The input is greyed until ticked, and the tick box is disabled with the tooltip "This limit type does not allow temporary excess" when the type forbids it.
* **Row 2, full width:** **Limit Details: {panel label}** (e.g. *Limit Details: Counterparty limit*), with the type's panel fields in the grid.
* **Row 3, full width (group types only):** **Group Members**:
  * Column heads *{Kind}* and *Allocation ({ccy})*.
  * Each row has a member lookup (excluding members already used and, for people and books, anyone outside the group), an Allocation box ("Optional"), **+ Child** to add a member under it, and a bin that removes the member and its children.
  * Children are indented with a corner-arrow icon.
  * **+ Add member** at the bottom adds a top-level row. With no rows the box reads "No members yet."
* With the layout toggle off, the same fields sit in one **General** block in the same order, followed by the panel and members.
* **Footer:** "Fields marked * are required" · **Cancel** · **Save as draft** · **Submit for approval** (both disabled until required fields are filled).
* A red failure callout appears above the form after a failed submit (§4.1).

### 6.4 Limit view page (`LimitViewPage`)

**List-left / record-right** layout (`country-split`):

* **Header:**
  * Back arrow to the list. Title *Limit Definitions*, with a ghost **+** (New limit) beside it when not editing.
  * Right: **Edit**, disabled while pending. When editing: **Cancel** · **Save**.
* **Left list:** search "Search limit ID or name…". Each row shows the limit name and "LIM-… · {type name}". The current row is highlighted. With no match it shows "Nothing matches "…"."
* **Right, top to bottom:**
  1. **Approval banner** (when pending or rejected; see §4.2).
  2. **Record hero:** the panel icon (e.g. a building for counterparty), the tag *LIM-…*, the limit name as title, the subtitle "{type name} · {object code} · {object name} · {entity}", and the status pill.
  3. **Fact cards**, four in a row:
     * Most limits: **Limit** ("NGN 40,000.00m") · **Usage** ("91.24% · Warning") · **Available** · **Next review** ("· due soon" within 30 days)
     * Tenor limit: Max tenor · Expiry · Effective · Next review
  4. **General:** Limit ID, Limit Name, Limit Type, Legal Entity (name), Limit Owner (name).
  5. **Controls:** Warning %, Allow temporary excess (Yes/No), Max Excess % (only when allowed).
  6. **Dates and Status:** Effective Date, Expiry Date, Next Review Date, On Expiry, Status, Version ("3 (approved 17 Oct 2026)" or "Not approved yet").
  7. **Limit Details: {panel label}:** every visible panel field, with read-only fields computed. **Monitor usage** in the section header links to `/configuration/limits/monitoring?limit=…` (only when the limit has a line, so not for tenor).
  8. **Group Members** (group types): a read-only tree. Each row shows the bold name, indented with a corner arrow for children, and the allocation amount, or "Shares the group limit". With no rows it shows "No members yet."
  9. **Activity:** the record's history (Created and submitted, Edited with from→to changes, Approved "Version N in force from …", Rejected with reason, Suspended).
  10. **Danger strip:** "Recycle this limit · This can't be undone." with **Recycle**.
* **Edit in place:** the facts and details are replaced by `DetailSection`s holding the same field groups as New (*General*, *Limit Details: …*, *Group Members*). The failure callout shows above them after a failed save. The approval banner and Recycle strip are hidden while editing.
* **Not found:** "Limit not found · It may have been recycled. Go back to Limit Definitions to pick another."

DetailSection facts render in the app's four-per-row grid of faint grey stroked boxes.

### 6.5 Limit Monitoring (`LimitMonitoringPage`, SCR-04 + SCR-07)

* **Header:** title *Limit Monitoring*. On the right:
  * **As of {date time}**: tooltip "Last end-of-day run 13 Nov 2026 …". Amber with a warning icon once 10 minutes old (LMT-027).
  * **Refresh**: resets the as-of time; toast "Usage refreshed". The figures themselves don't change.
  * **Export**: `limit-monitoring.csv` with Limit ID, Type, Object, Ccy, Limit, Used, Available, Usage %, Status and Open alerts.
* **Left list:**
  * Search "Search limit or object…" and a segmented filter **All | Warning+ | Breached | Alerts** (Alerts = limits with unresolved alerts).
  * Each row shows the object name (e.g. "Bank A Plc"), the type name and the usage bar.
  * Only live limits with a line are listed (no tenor limits, no pending new limits), sorted by usage, highest first.
  * Empty: "No limits with open alerts." / "No limits match."
* **Right (the picked limit:** `?limit=`, else the alert's limit, else the top row):
  1. **Hero:** gauge icon, tag LIM-…, the object name, the subtitle "{type} · {entity name}", and the usage-status pill. A breached limit also shows a larger red **Breached** badge whose alert icon blinks; it stays still when the user prefers reduced motion.
  2. **Usage strip:** one line reading "**91.24%** used · NGN 36,495.00m of NGN 40,000.00m", with a small legend *Warning 80.00%* / *Limit 100.00%*. The bar underneath has warning and limit markers, and its scale stretches past 100% so an overage is visible.
  3. **Eight compact fact cards:**
     * this limit: Limit · Used · Available (red when negative) · Usage (green / amber / red)
     * all limits: Active limits · In warning · Breached · Reviews due in 30 days
  4. **Breach & Alerts** as **amber banners** (3 Dec 2026), only when the limit has alerts. There is one banner per alert, sorted Open → Acknowledged → Covered by override → Resolved, newest first. Each banner:
     * **Look:** amber fill with a 4px amber left edge, and a round amber icon (a siren for a breach, a triangle for a warning).
     * **Top line:** the alert ID (mono), the alert type in bold, its status pill, and an "escalated to …" chip. On the right: raised time · usage at alert · owner.
     * **Body:** what happened.
     * **Actions at the bottom right:** **Acknowledge** (Open only) · **Escalate** (until escalated) · **Resolution** (**View resolution** once resolved).
     * **Resolved alerts** turn grey. `?alert=` rings its banner.
     * **Resolution drawer** (from the right): subtitle "ALT-… · {type} · {usage%}", fields as in §4.5, footer **Cancel · Save · Resolve** (or **Close** when resolved).
  5. **Limit** section: Limit Name, Limit Type, Legal Entity, Limit Owner, Warning at, Temporary excess ("Up to 10.00%" / "Not allowed"), Next review.
  6. **Deals Using This Limit** (count): Deal · Product Type · Maturity · Amount · How it counts · Used ({ccy} m) · Deal Status (Verified / Pending verification), with a **Total** row equal to Used. Empty: "No deals use this limit · Usage appears here as deals are saved."
  7. **Activity:** the limit's own history merged with every alert's history (siren icon, warning tone, note "ALT-… · type"), newest first. There is no separate alert history panel.
* **No limit picked:** "No limit picked · Pick a limit on the left to see its usage, alerts and deals."

### 6.6 Limit Hierarchy (parked; `LimitHierarchyPage`, SCR-03)

* **Header:** **+ Add Child** · **Move Node** (disabled on the root) · **Save**. All are disabled while the node has a pending change.
* **Left:** a **Hierarchy** select (HIER-LE_001-CREDIT / HIER-LE_001-MARKET) and the tree. The root is in bold. Each node shows its label (limit ID + object, or a sector or appetite label) and its amount in millions.
* **Right:**
  * **Change pending approval** callout (warning tone) with REQ number, maker, time, from→to list and **Reject / Approve**.
  * **Node Details:** Node Limit, Parent Node, **Sharing Mode** (Shared pool / Allocated, parent cap binds / Allocated, strict), **Max Over-allocation %** (only for *parent cap binds*), Parent Amount, Sum of Children (with % and the LMT-008 error).
  * **Child Limits ({ccy} m):** Limit · Object · Ccy · Allocated · Used · Available, with a *Parent* totals row. Empty: "No child limits".
  * **Room for a New Deal** (non-root nodes): the path from the node up to the root, with Level · Ccy · Limit (m) · Used (m) · Available (m). The level with the smallest availability is marked "· binding". Under the table: "The largest new deal under {node} is {amount}, set by {binding level}."
* **Modals:** *Add a child under {node}* has a **Child Limit** select, listing live limits with a line, not already in the tree, of the hierarchy's entity. *Move {node}* has a **New Parent Node** select. Both have Cancel · **Submit for approval**.

### 6.7 Limit Types (Configuration › Limits › Limit Types)

The first page on the Limits menu. It was added on 7 Dec 2026, when limit types moved out of Static Data › Domain Data; the old Domain Data address forwards here, and neither Domain Data nor the Domain Registry lists the domain any more. Since 8 Dec 2026 it is its own page (`src/pages/LimitTypesPage.jsx`), not the Domain Data item screen. The data is still the `limitType` structured domain in `src/data/domains.js` (fields in §3.1, record shape in Appendix C.1).

**Layout, top to bottom:**

* **Page header:** title *Limit Types*. Nothing else in the header.
* **Panel "All limit types"** with a count, and the primary **+ New Limit Type** button at the top right of the panel.
* **Toolbar:**
  * Search "Search code, name, object or measure". It matches code, name, limit object, measure and category.
  * **Filter** panel: **Category** (Credit, Settlement, Market, Regulatory, Operational) · **Type** (Single, Group) · **Limit Object** (the twelve objects) · **Status** (Active, Inactive, Pending approval). Each has an *All* option.
  * There is no Export on this page.
* **Table** (compact, 10 rows a page; every column except S/N and ⋮ sorts):

| Column | Content |
|---|---|
| S/N | Row number |
| Code | e.g. `CPTY` |
| Name | e.g. Counterparty limit |
| Group | Yes / No |
| Limit Object | e.g. Counterparty |
| Measure | e.g. Exposure amount |
| Status | Status pill (Active / Inactive) |
| ⋮ | **Edit** · **Deactivate** (only on Active types) · **Recycle** (danger) |

  Category and the five defaults are not table columns; they show in the view and the pop-up. Inactive rows are muted. Empty states: "No limit types yet" (nothing at all) / "No limit types match" (search or filters hide everything).

* **Row menu rules:**
  * **Edit** is disabled with the tooltip "A change is waiting for approval" while the type has a pending change.
  * **Deactivate** is disabled while limits use the type, with the tooltip "Used by N limits; it can't be deactivated (LMT-011)".
  * **Recycle** is disabled while a change is pending.

**Clicking a row opens the type's view as a slide-out from the right** (`Drawer`):

* **Title:** the type's name. **Subtitle:** its code.
* **Status line:** the status pill, then "Used by N limit(s)" or "Not used by any limit yet".
* **One two-column table** (label | value; the shared `KvTable`) in three groups. Each group has a small uppercase purple header row:

| Group | Rows |
|---|---|
| **Limit type** | Code (grey monospace chip) · Name · Type (*Single* / *Group*) · Category · Limit Object · Measure |
| **Defaults for a new limit** | Control (a tag: amber for Soft, red for Hard) · Warning at ("80.00%") · Limit level ("100.00%") · Temporary excess · Review cycle ("Every 12 months", "Every 1 month") |
| **Record** | Created ("{who} · {date time}") · Last modified (date time) |

  Empty values show "—".
* **Footer, right-aligned:** **Deactivate** (secondary; only on an Active type; disabled while limits use it, with the LMT-011 tooltip) · **Edit** (primary; disabled while pending). Edit closes the slide-out and opens the Edit pop-up.

**New / Edit Limit Type pop-up** (medium `Modal`, icon + or pencil, title *New Limit Type* / *Edit Limit Type*):

* The fields are in two columns, in this order: Code · Name · **Group** (on/off switch) · Category · Limit Object · Measure · Default Control · Default Warning % · Default Limit Level % · Temporary Excess · Review Cycle (months). All are required except Review Cycle.
* Code is turned into capitals as the user types. The number fields accept only digits and a point.
* **New opens filled in**, ready to save: `DESK_NOTIONAL`, *Desk notional limit*, Group off, Market, Desk, Outstanding notional, Soft limit, 80.00, 100.00, Allowed, 12.
* **Locked once in use:** when a limit uses the type, Code, Group, Category, Limit Object and Measure are read-only on Edit (LMT-010).
* **Footer:** **Cancel** · **Save**. Save runs the checks in §5.2, plus "Enter {field}." for each empty required field. Errors show under the fields only after the first Save.
* **Saving takes effect at once.** A new type is **Active** straight away (toast "Limit type added"). An edit applies at once (toast "Limit type updated"). Neither goes through approval (see §9).

**Deactivate:** a confirm dialog *Deactivate Limit Type?* reads "This limit type will be hidden from new limits but still show on existing limits." Choosing **Deactivate** sets the type to **Inactive** at once (toast "Limit type deactivated"). An inactive type drops out of the New limit's Limit Type lookup (`activeLimitTypes`), and existing limits keep it.

**Recycle:**
* While limits use the type, a danger pop-up *{CODE} can't be recycled* reads "{CODE} is used by N limit(s)." It has only **Close**.
* Otherwise a confirm dialog *Recycle limit type?* reads "{CODE} will be recycled and removed from the limit types. This can't be undone." Confirming removes it at once (toast "{CODE} recycled").

Every add, edit, deactivate and recycle is written to the Domain Data history (`domainStore`). The domain's *Used in* entry reads "Configuration › Limits › Limit Definitions › Limit Type".

### 6.8 Check Transaction (`CheckTransactionPage`, 3 Dec 2026)

What Egora's deal screen asks the Limit Service before anything is saved: which limits apply, how full each would be, and whether the transaction may go ahead. **Nothing is stored.** The logic is `checkTransaction` in `data/limitCheck.js`.

* **Top, one compact line** (two at most on narrow screens): Product · Counterparty · Amount (m) · Currency · Tenor (days) · Dealer · **Check**.
  * It opens filled: MM Placement, Bank A Plc, 5,000, NGN, 30, Chinedu Okafor.
  * Every input has an ⓘ tooltip.
* **Result panel:** *Result for MM-2026-000508*, with the count of limits that apply and the **verdict pill** on the right: Stopped — not saved / Goes ahead — with alerts / Passes — with warnings / Passes / No limit applies.
* **Columns:** Limit (name; ID · type · Hard/Soft) · How it counts · Before · This · After · Line (m, with currency) · Usage after (bar) · Outcome (pill, code, one line why).
* **Under the table:** the verdict sentence, for example "A hard limit stops this transaction. It can go ahead only with an approved override."
* **Which limits apply:**

  | Limit | Applies when |
  |---|---|
  | Counterparty | The product is in its scope |
  | Counterparty group | The counterparty belongs to the group |
  | Settlement | The currency is among its payment currencies. Value date = business date + 2; before = 0 |
  | Country | The counterparty's country and kind match |
  | Tenor | Set on the counterparty or on the product |
  | Dealer | Per deal and per day |
  | Dealer group | The dealer's team |
  | Product | The product and the dealer's desk |

* **Outcomes:**
  - over the limit level on a hard limit → **Stopped** (LMT-014);
  - over the limit level on a soft limit → **Over — soft limit** (LMT-013);
  - from the warning % → **Pass — warning**;
  - a dealer's per-deal maximum stops a single larger deal (LMT-014, "Above the {ccy} {n}m maximum per deal"), checked first, whatever the day's total;
  - a tenor over the limit's Max Tenor → **Stopped** (LMT-015, "{n} days is over the {max}-day maximum").
* **The sums for each row:** before = the limit's Used (0 for a settlement limit, which counts one value date). This = the amount × 1,000,000, converted into the limit currency at `FX_TO_NGN`. After = before + this. Usage after = after ÷ line × 100. Available = line × level % − after.
* **Verdict, first match wins:** no rows → *No limit applies*; any Stopped → *Stopped — not saved* (red); any soft overage → *Goes ahead — with alerts* (amber); any warning → *Passes — with warnings* (amber); otherwise *Passes* (green).
* The result reference is `{MM | FX | SEC | RP}-2026-000508`, the prefix taken from the product.
* Results are listed in this order: counterparty, group, settlement, country, tenor, dealer, dealer group, product.
* **A row opens its detail from the right:**
  - the outcome box;
  - *The transaction*;
  - *Usage*: before, this (with the conversion when the currency differs), after, line, available or over, and the bar;
  - *The limit*: control, currency, warning, level, temporary excess, expiry;
  - footer: Close · **Open limit**.
* **Worked example (the defaults):**

  | Limit | Result |
  |---|---|
  | Bank A Plc counterparty | 41,495 / 40,000 = 103.74% → **Stopped** |
  | Bank A Group | 94.99% → Pass — warning |
  | Settlement | 33.33% → Pass |
  | Tenor | 30 of 365 days → Pass |
  | Dealer | 90.00% → Pass — warning |
  | Product | 81.33% → Pass — warning |

  Verdict: **Stopped — not saved**.

### 6.9 Day End (`DayEndPage`, 3 Dec 2026)

What the service does on its own at each business-date roll. **A preview: nothing is stored.** The logic is `dayEnd` and `dayEndWatch` in `data/limitCheck.js`.

* **Callout:** *A limit can be passed without a new deal*. It explains revaluation, the passive breach, and how to try it.
* **One line of inputs:** USD/NGN rate at the close (1,500) · Market value move, trading books % (0) · Advance the business date by (1, 7, 14 or 35 days) · **Run day end**.
  * Each input has an ⓘ that says what the value does (9 Dec 2026):
    * **Rate:** the close rate revalues usage held in the other currency, so a weaker naira can push a limit over its line without a new deal. Today's bank mid rate is 1,500.
    * **Move:** the price move is applied to every limit measured on market value, and a rise can raise a passive breach.
    * **Days:** on the new date, daily measures start again at zero, limits past expiry expire, and reviews due within 30 days raise a warning.
* **What will be checked** loads first. It lists every active limit with a line: Limit · Expires ("in N d") · Review · Excess until · Usage.
* **Run day end opens a pop-up that plays the run:**
  * The title reads *Running day end for <date>…*, with the rate, move, roll and run time under it.
  * A progress bar shows the %, and the seven steps are tiles: Revalued, Daily measures reset, Limits expired, Review warnings, Excesses ended, Stale reservations released, Alerts raised.
  * Each step goes Waiting → spinner with what it is doing → tick with its count. Steps that expire limits or raise alerts turn amber.
  * Each step takes about 0.65 s. The button reads *Running…* meanwhile. **Run in background** closes the pop-up without stopping the run.
  * When the run ends, the title becomes *Day end result for <date>*, the result table appears under the steps, and the button reads Close.
* **Last run result** stays at the bottom of the page (kept while the app is open): the step tiles, then the changed limits with Limit · Usage before · Usage after · Used (m) · What happens.
* **What happens** uses these pills: Revalued, Daily measure reset, Expired, Review due / overdue, Excess ended (over limit), Breach (passive), Still over, Warning.
* **The rules:**
  - USD usage on NGN limits (their FX deals) moves by rate ÷ 1,500.
  - NGN usage on foreign-currency limits (40% of usage) moves by 1,500 ÷ rate.
  - Market-value measures move by the %.
  - Dealer, dealer group, settlement, "amount dealt today" product and daily stop-loss measures reset to zero.
  - Expiry and review are checked against the new date; a review due within 30 days counts.
* **Try it:** a 1,650 rate with a +6% move takes the FX trading book from 95.00% to 100.70%, which raises a **Breach (passive)** alert.

### 6.10 Field ⓘ tooltips (3 Dec 2026)

* **Every field type uses it.** TextField, SelectField, LookupField, MultiSelectField, TextAreaField and the product fields all route their `info` through `components/InfoTip.jsx`.
* **What it looks like:** a designed dark tooltip on hover or focus. It shows the field name, then what the field is for and where it is used.
* **Never clipped:** it renders in a portal and flips below the icon near the top of the window.
* **The limit form's important fields** carry these texts (`data/limitInfo.js`): name, type, dates, on expiry, warning %, temporary excess, review date, and every Limit Details field.

---

## 7. Integration with other modules

| Module | How it connects | Where |
|---|---|---|
| **Home › My Work** | Limit requests (new, increase, decrease, amend) and hierarchy changes appear under *Needs your attention*, category `limit`, from Limit Officer to Risk Officer. **Review** opens the limit (or hierarchy node), where the decision is made | `useWorkflowTasks` in `src/data/dashboardData.js`; `limitWorkflowTasks` in `src/data/limits.js`; `src/components/MyWork.jsx` (`reviewPath` uses `task.path`) |
| **Dashboards** | Four cards read the live limit store. **Limit Utilisation** (`kpi-limit`): share of approved counterparty, group and country limits in use (NGN). **Limit Watch** (`list-limits`): the five credit limits closest to full. **Limit Alerts** (`list-limit-alerts`): open alerts, worst first. **Limits by Status** (`chart-limit-status`): status rings. Each has an expanded details view | `src/config/dashboardCards.js`; `src/components/DashboardCards.jsx`; `src/components/DashboardDetails.jsx`; `limitWatch` in `data/limits.js` |
| **Administration › Audits** | Approved limit changes are recorded with object type *Limit* | `createApprovalStore({ audit: { object: 'Limit' } })` → `recordChange` in `src/data/auditTrail.js` |
| **Limits › Limit Types** | Limit types (`limitType` domain) feed the Limit Type lookup, the defaults and the panel choice | `src/data/domains.js` (data, checks, `domainStore`), `src/pages/LimitTypesPage.jsx` (page) |
| **Static Data › Domain Data** | Holds the `limitType` domain's store and history but no longer lists it. Its old address `…/domains-values?domain=limitType` forwards to Limit Types (the domain's `home`) | `src/pages/DomainsValuesPage.jsx`, `src/pages/DomainRegistryPage.jsx` |
| **Global search** (top bar) | Every limit is indexed by name or ID, with its ID, currency and control, and opens `/configuration/limits/:id` | `src/data/globalSearch.js` (`buildIndex`) |
| **Lookups** | `limitType`, `limitCounterparty`, `limitGroup`, `limitCountry`, `limitIssuer`, `limitDealer`, `limitTrader`, `limitTraderTeam`, `limitDealerTeam`, `limitBook`, `limitBookGroup`, `limitParent` | `src/data/lookups.jsx` |
| **Business Rules** | Not wired to the limit store. The vocabulary has *Limit check result* (Pass / Override needed / Breach) and *Limit utilisation (%)*, both with source *Limits*. Seeded rules *Limit check outcome* (`lim.check-outcome`) and *Limit utilisation alert* (`alert.limit-utilisation`), and a use case "Placements must pass the limit check", refer to limits | `src/data/businessRulesSeeds.js`, `src/data/brUseCases.js` |
| **Business Process** | Not wired. A reusable step *Counterparty limit check* (TPL-001, inputs counterpartyId, dealAmount; outputs withinLimit, availableLimit) and the template *Maker checker with limit check* (TPL-004) are used in sample workflows | `src/data/bpLibrarySeeds.js`, `src/data/bpWorkflows.js` |
| **Operation › Deals** | **No live link.** Deal capture neither checks nor consumes limits. The deals listed in Monitoring are sample references | — |
| **Configuration › Settlement › Controls › Limits** | A **separate**, unrelated settlement-limit list (Per transaction / Per counterparty / Per currency, Soft % / Hard %, Period), with its own store and audit object *Settlement Limit* | `LIMITS` in `src/config/settlementEntities.jsx`; `limitsStore` in `src/data/settlement.js` |
| **Market Risk** | Old `/market-risk/limit/*` addresses redirect here. Market Risk keeps only placeholder sections | `src/App.jsx`, `src/config/marketRisk.js` |

---

## 8. Parked, hidden and not built

| Item | State |
|---|---|
| **Limit Hierarchy** (SCR-03) | Off the menu since 17 Nov 2026 (`hidden: true` in `src/config/limits.js`). The page, route and data are kept, and it opens at `/configuration/limits/hierarchy`. Group membership is now kept on the group limit (Group Members). To bring it back, remove `hidden: true` |
| **Breach & Alerts page** (SCR-07) | Merged into Limit Monitoring on 17 Nov 2026. The old address redirects |
| **Approval Queue** (SCR-08) | Removed 16 Nov 2026. Approvals go through Home › My Work. The old address redirects to `/home` |
| SCR-05 Deal Workflow Limit Rules | Belongs to Business Rules; not built here |
| SCR-06 Pre-Deal Limit Check, SCR-09 Deal Override | **Check Transaction** (§6.8) previews the pre-deal check; the deal screen does not call it yet, and there is no override request |
| SCR-10 Limit Change Request | Changes go through Edit |
| SCR-11 Limit Reports | Meant for Insights › Reports; not built |
| Fields no longer asked | Legal Entity and Limit Owner (18 Nov); Control Type, Limit Level % and Approval Reference (17 Nov). They are still stored, and Entity and Owner show on the view |
| Member location | Kept in the data, no longer shown (18 Nov) |

---

## 9. Known limitations

* **In-memory data.** Limits, alerts and the hierarchy live in module-level stores (`createApprovalStore`, `miniStore`). Reloading the page resets everything to the seeds. Drafts of New limit are kept in browser storage only.
* **Usage is static sample data.** Refresh only moves the as-of time. Nothing recalculates usage, and deals don't consume limits.
* **No automatic alerts.** Alerts are seeded. No alert is raised when usage crosses a level, and nothing auto-escalates after 30 minutes. LMT-014 and LMT-016 appear only in the seeded history text.
* **No expiry, suspend or close processing.** *On Expiry* is stored but not acted on. Suspended, Expired and Closed can't be reached from the UI (except the seeded Suspended limit).
* **Recycle is immediate.** It skips approval, unlike create and edit.
* **Hierarchy rejection** takes no reason. The hierarchy picker always lists both LE_001 hierarchies.
* **Escalation target** is always *Head of Risk* (`BANK_POLICY.escalateTo`).
* **Request numbers** (`REQ-000…`) are generated per session (from REQ-000241), except the two seeded ones (REQ-000229, REQ-000233, and hierarchy REQ-000234).
* **Limit type changes skip approval.** Adding, editing, deactivating and recycling a limit type all take effect at once. Limits themselves go through maker-checker. The Status filter offers *Pending approval*, but nothing sets it for a limit type.
* **An inactive limit type can't be reactivated** from the Limit Types page. There is Deactivate but no Activate.
* **"Used by N limits" is a seeded count** (the type's `usage` field), not counted from the limit store. For example, CPTY says 3 while four seeded limits use it. A rebuild should count live limits per type, and use that count for the LMT-010 and LMT-011 locks.
* **The NOP type switches the entity.** Its panel sample sets `entity: 'LE_002'`, so picking NOP on New quietly moves the limit to LE_002. Legal Entity is not on the form, so the user can't see or change this.

**Where `DESIGN.md` §18H and the code differ** (this document follows the code):

| Topic | DESIGN.md | Code |
|---|---|---|
| Monitoring header | Calls As-of / Refresh / Export the "earlier layout" | As-of, Refresh and Export are still in the header |
| Edit in place, group titles | *General and Dates* / *Controls and Review* | *General*, *Limit Details: …*, *Group Members* (the same groups as New) |
| Group Members on the view | "people show their location as a small tag" | No location is shown (removed 18 Nov per CHANGES.md) |
| Resolution date field | *Resolve By* | **Resolved Date**, today by default (18 Nov per CHANGES.md) |
| Monitoring portfolio card | "Reviews due" | "Reviews due in 30 days" |
| Limit Types page source | §18H.5 says `LimitTypesPage` renders `DomainsValuesPage only="limitType"`; the Domain Data note says Limit Types "shows the same page" | Its own page, `src/pages/LimitTypesPage.jsx` (8 Dec 2026), described in §6.7. §18H.1 is right |

---

## 10. File map

| What | File |
|---|---|
| Base path, menu sections (`LIMIT_SECTIONS`, Hierarchy `hidden`), path helpers, old Market Risk base | `src/config/limits.js` |
| Sidebar entry (Configuration › Limits fold-out) | `src/config/navigation.js` |
| Top-level routes (`/configuration/limits/*`, `/market-risk/limit/*` redirect) | `src/App.jsx` |
| Sub-routes and redirects (`new`, `types`, `:id`, `:id/edit`, `monitoring`, `check-transaction`, `day-end`, `hierarchy`, `alerts`, `approvals`) | `src/pages/LimitRoutes.jsx` |
| Check Transaction and Day End pages | `src/pages/LimitToolPages.jsx` |
| Check and day-end logic (`checkTransaction`, `dayEnd`, `dayEndWatch`) | `src/data/limitCheck.js` |
| Field tooltip texts / component | `src/data/limitInfo.js` / `src/components/InfoTip.jsx` |
| Data: reference lists, panels, `panelKeyOf`, usage maths, form defaults, `validateLimit`, seeds, `limitStore`, `dealsOf`, refresh stamp, hierarchy store, alert store, requests and My Work tasks, summary and readiness, dashboard feed | `src/data/limits.js` |
| Generic maker-checker store (submitCreate / submitEdit / approve / reject / remove / amend) | `src/data/approvalStore.js` |
| Limit types domain (`limitType`, categories, objects, measures, type validation) | `src/data/domains.js` |
| Limit Types page (table, Filter panel, slide-out view, New / Edit pop-up, Deactivate, Recycle) | `src/pages/LimitTypesPage.jsx`, exported to the router through a one-line `LimitTypesPage` wrapper in `src/pages/LimitPages.jsx`. Styles `.lt-view`, `.lt-drawer__foot` and `.dm-record-form` in `src/pages/DomainPages.css` |
| Two-column label / value table used by the Limit Types view | `src/components/KvTable.jsx` |
| Table toolbar and Filter panel | `src/components/TableToolbar.jsx`, `src/components/FilterPanel.jsx` |
| Form fields shared by New and Edit (`useLimitForm`, `limitFieldGroups`, excess field, Group Members editor, `memberRows`) | `src/components/LimitFields.jsx` |
| Limit ID link and usage bar | `src/components/LimitBits.jsx` |
| Limit Definitions (table, summary), New, view with Edit in place, Recycle dialog | `src/pages/LimitPages.jsx` |
| Limit Hierarchy, Limit Monitoring (usage meter, Breach & Alerts, Resolution drawer, deals) | `src/pages/LimitOpsPages.jsx` |
| Styles (usage bar, meter, Breached badge blink, members tree, hierarchy tree, summary checks) | `src/pages/LimitPages.css` (also uses `CountryPages.css`, `AccountingPages.css`) |
| Breadcrumbs | `src/hooks/useLimitCrumbs.js` |
| Lookups for limit fields | `src/data/lookups.jsx` |
| Approval banner (pending / rejected, maker ≠ checker) | `src/components/ApprovalBanner.jsx` |
| My Work tasks and Review routing | `src/data/dashboardData.js` (`useWorkflowTasks`), `src/components/MyWork.jsx` |
| Dashboard cards | `src/config/dashboardCards.js`, `src/components/DashboardCards.jsx`, `src/components/DashboardDetails.jsx` |
| Spec and history | `DESIGN.md` §18H, `CHANGES.md` |

---

## Appendix A: seeded limits

Seed maker: Sarah Ojomo. Seed approver: Omotoyosi Iodeyeyiwa. All are for LE_001 unless noted. By default they run from 19 Oct 2026 to 18 Oct 2027, with review 30 days before expiry. Usage % is worked out from the seeds.

| Limit ID | Type | Object | Limit | Used | Usage | Status / notes |
|---|---|---|---|---|---|---|
| LIM-000305 | CPTY | CPTY_BANK_US | USD 50m | USD 12m | 24.00% | **Suspended** ("Counterparty downgraded…"), v2, owner RISK_02 |
| LIM-000310 | CPTY_GROUP | GRP_BANK_A | NGN 50,000m | 42,495m | 84.99% Warning | v2. Members: Bank A Plc 40,000m › Bank A Securities 15,000m |
| LIM-000311 | CPTY | CPTY_BANK_A | NGN 40,000m | 36,495m | 91.24% Warning | v3, parent LIM-000310, review 18 Sep 2027, five BRD deals |
| LIM-000313 | CPTY | CPTY_BANK_A_SEC | NGN 15,000m | 6,000m | 40.00% | parent LIM-000310 |
| LIM-000314 | CPTY_GROUP | GRP_BANK_E | NGN 30,000m | 18,200m | 60.67% | member Bank E (shares the limit) |
| LIM-000315 | SETTLE | CPTY_BANK_A | NGN 15,000m daily | 14,000m | 93.33% Warning | |
| LIM-000320 | ISSUER | ISS_CORP_C | NGN 10,000m | 7,500m | 75.00% | expires 31 Dec 2026, review 1 Dec 2026, owner RISK_03 |
| LIM-000330 | COUNTRY | CTRY_GB (Banks) | USD 200m | USD 214m | 107.00% **Breached** | **Pending approval**: increase to USD 250m (REQ-000233) |
| LIM-000340 | DEALER | DEALER_01, MM Placement | 10,000m per deal / 30,000m per day | 22,000m | 73.33% | no excess |
| LIM-000345 | TRADER_GROUP | TEAM_FX_TRADING | NGN 40,000m | 26,400m | 66.00% | "FX trading team limit". Members: Kemi Adeyemi 20,000m › Aisha Bello 8,000m; Daniel Mensah 12,000m |
| LIM-000350 | PRODUCT | DESK_MM MM Placement | NGN 150,000m | 117,000m | 78.00% | |
| LIM-000360 | TENOR | CPTY_BANK_A | 365 days | — | — | no usage |
| LIM-000370 | TRADING_BOOK | TB_FX_TRADING | NGN 60,000m | 57,000m | 95.00% Warning | |
| LIM-000380 | NOP | LE_001 | short 20% = NGN 120,000m | 15,500m | 12.92% | "LE_001 net open position" |
| LIM-000390 | STOPLOSS | DESK_FX, Daily | NGN 500m | 410m | 82.00% Warning | |
| LIM-000395 | CPTY | CPTY_CORP_B | NGN 5,000m | — | — | **Pending approval** (new limit, REQ-000229), owner RISK_03 |

## Appendix B: seeded alerts and hierarchy

**Alerts:**

| Alert | Limit | Type | Usage | Status | Notes |
|---|---|---|---|---|---|
| ALT-000071 | LIM-000330 | Breach (passive) | 107.00% | Open, escalated to Head of Risk | Root cause FX rate move; action *Limit increase requested* (REQ-000233) |
| ALT-000074 | LIM-000311 | Hard limit stop | 103.74% | Acknowledged | MM-2026-000502 NGN 5,000m not saved (LMT-014) |
| ALT-000072 | LIM-000311 | Warning | 91.24% | Acknowledged | MM-2026-000501 took it from 78.74% to 91.24% |
| ALT-000073 | LIM-000315 | Warning | 93.33% | Open | Payments to CPTY_BANK_A on 17/11/2026 |
| ALT-000075 | LIM-000370 | Warning | 95.00% | Open | Overnight price moves; owner RISK_02 |
| ALT-000070 | LIM-000320 | Review due | 75.00% | Open | Review due 01/12/2026 (LMT-018) |
| ALT-000069 | LIM-000390 | Warning | 82.00% | Resolved | Exposure reduced, 15 Nov 2026 |

**Hierarchy:**
* **HIER-LE_001-CREDIT**: LE_001 credit appetite (NGN 1,000bn).
  * SECTOR_BANKS_LOCAL (NGN 220bn): LIM-000310, which holds LIM-000311 and LIM-000313; and LIM-000314.
  * SECTOR_BANKS_FOREIGN (USD 400m): LIM-000330, LIM-000305.
  * SECTOR_CORPORATES (NGN 90bn): LIM-000320.
* **HIER-LE_001-MARKET**: LE_001 market appetite (NGN 300bn): LIM-000350, LIM-000370.
* Every node defaults to *Allocated, parent cap binds* with Max Over-allocation 120.00%.
* One pending change: REQ-000234 on N-310 (LIM-000310), Max Over-allocation 120% → 130%, by Sarah Ojomo.

---

## Appendix C: record shapes

The shapes below are the records the screens read and write, shown as JSON. In this build they live in browser memory. A rebuild can keep the same field names in its API, so the rest of this document still applies word for word.

* Amounts on limits are strings of whole units (`"40000000000"` = NGN 40bn). `used` is a number.
* Percentages are strings with two decimals (`"80.00"`).
* Dates are `yyyy-mm-dd`. Times are local ISO date-times (`2026-11-16T10:25:00`).

### C.1 Limit type (one record of the `limitType` domain)

```json
{
  "id": "v…",
  "value": "CPTY",
  "name": "Counterparty limit",
  "fields": {
    "code": "CPTY",
    "name": "Counterparty limit",
    "isGroup": "No",
    "category": "Credit",
    "object": "Counterparty",
    "measure": "Exposure amount",
    "control": "Hard limit",
    "warning": "80.00",
    "level": "100.00",
    "excess": "Allowed",
    "review": "12"
  },
  "status": "Active",
  "pending": null,
  "usage": 3,
  "createdBy": "…",
  "createdAt": "…",
  "updatedAt": "…"
}
```

* `status`: Active · Inactive.
* `usage`: the number of limits using the type. It drives the LMT-010 locks and the LMT-011 block. In this build it is seeded (see §9); a rebuild should count it.
* `isGroup` is derived for the shipped types from the object (an object ending in " group" makes Yes). After that it is the switch on the pop-up.
* Screens read a type through `allLimitTypes()` as `{ ...fields, status }`.

### C.2 Limit

The example is LIM-000311, a counterparty limit:

```json
{
  "id": "LIM-000311",
  "name": "CPTY_BANK_A counterparty limit",
  "typeCode": "CPTY",
  "entity": "LE_001",
  "owner": "RISK_01",
  "approvalRef": "MCC/2026/118",
  "control": "Hard limit",
  "warningPct": "80.00",
  "levelPct": "100.00",
  "allowExcess": true,
  "maxExcessPct": "10.00",
  "effectiveDate": "2026-10-19",
  "expiryDate": "2027-10-18",
  "reviewDate": "2027-09-18",
  "onExpiry": "Block new deals",

  "counterparty": "CPTY_BANK_A",
  "parentLimit": "LIM-000310",
  "currency": "NGN",
  "amount": "40000000000",
  "maxTenor": "365",
  "productScope": ["MM Placement", "FX Spot", "FX Forward"],

  "used": 36495000000,
  "version": 3,
  "approvedOn": "2026-10-17",
  "limitStatus": "Active",
  "status": "Active",
  "pending": null,
  "activity": [ { "id": "a1001", "action": "Approved", "by": "Omotoyosi Iodeyeyiwa", "at": "…" } ],
  "createdAt": "…",
  "updatedAt": "…"
}
```

* The first block holds the common fields (§3.3). The second holds the Limit Details fields of the type's panel (§3.4): only the panel's own keys are filled. The third holds the system fields.
* **Panel keys by panel:**

| Panel | Keys |
|---|---|
| counterparty | `counterparty`, `parentLimit`, `currency`, `amount`, `maxTenor`, `productScope[]` |
| group | `group`, `parentLimit`, `currency`, `amount`, `productScope[]`, `members[]` |
| traderGroup | `team`, `currency`, `amount`, `productScope[]`, `members[]` |
| dealerGroup | `team`, `currency`, `amount` (Max Per Deal), `maxPerDay`, `productScope[]`, `members[]` |
| bookGroup | `bookGroup`, `measuredOn`, `currency`, `amount`, `members[]` |
| settlement | `counterparty`, `currency`, `amount` (Daily Payment Amount), `paymentCurrencies[]`, `releasedWhen` |
| country | `country`, `kinds`, `currency`, `amount` |
| issuer | `issuer`, `productTypes[]`, `measuredOn`, `currency`, `amount`, `includePending` (true / false) |
| dealer | `dealer`, `productType`, `currency`, `amount` (Max Per Deal), `maxPerDay`, `maxTenor` |
| product | `desk`, `productType`, `subProducts[]`, `measuredOn`, `currency`, `amount`, `bookScope[]` |
| tradingBook | `tradingBook`, `measuredOn`, `currency`, `amount`, `productScope[]` |
| tenor | `appliesTo` (Counterparty / Product Type), `counterparty` or `productType`, `maxTenor`, `tenorMeasuredAs`, `productScope[]` |
| nop | `longPct`, `shortPct`, `currenciesCovered[]` (amounts are computed: capital base × %) |
| stoploss | `appliesTo` (Desk / Dealer / Trading book), `desk` or `dealer` or `tradingBook`, `period`, `currency`, `amount` (Loss Amount) |

* **Member** (`members[]`): `{ "id": "m310a", "ref": "CPTY_BANK_A", "amount": "40000000000", "parent": null }`. A blank `amount` means the member shares the group limit. `parent` is another member's `id`.
* **`status` vs `limitStatus`:** `status` is what the screens show, including *Pending approval*. `limitStatus` is the status the limit returns to once a request is approved.
* **`pending`** while a request waits:
  * new limit: `{ "type": "create", "by": "Sarah Ojomo", "at": "2026-11-15T15:02:00" }`
  * change: `{ "type": "edit", "by": "…", "at": "…", "values": { "amount": "250000000" }, "changes": [ { "field": "Limit Amount", "from": "USD 200,000,000.00", "to": "USD 250,000,000.00" } ], "previousStatus": "Active", "reason": "…" }`
* **Activity entry:** `{ "id", "action", "by", "at", "changes"?: [ { "field", "from", "to" } ], "note"? }`. Actions are *Created and submitted for approval*, *Edited and submitted for approval*, *Edited and resubmitted for approval*, *Approved*, *Rejected* (note = reason) and *Suspended*.

### C.3 Alert

```json
{
  "id": "ALT-000071",
  "at": "2026-11-16T09:40:00",
  "limitId": "LIM-000330",
  "type": "Breach (passive)",
  "usage": 107,
  "owner": "RISK_01",
  "escalatedTo": "Head of Risk",
  "status": "Open",
  "detail": "USD 214m used of USD 200m; cause: USD/NGN rate move; new CTRY_GB deals stopped.",
  "rootCause": "Market movement (FX rate)",
  "action": "Limit increase requested",
  "resolvedOn": "",
  "comment": "Increase to USD 250m raised as REQ-000233",
  "history": [
    { "at": "2026-11-16T10:25:00", "by": "Ngozi Okafor", "text": "Saved: limit increase requested (REQ-000233)" },
    { "at": "2026-11-16T10:10:00", "by": "Egora", "text": "Escalated to Head of Risk after 30 minutes (LMT-016)" },
    { "at": "2026-11-16T09:40:00", "by": "Egora", "text": "Breach (passive) raised at 107.00%" }
  ]
}
```

The value lists for `type`, `status`, `rootCause` and `action` are in §3.7 and §4.5. History is newest first. Each user action adds a line signed with the signed-in user's name: *Acknowledged*, *Escalated to Head of Risk*, *Saved: {comment}* and *Resolved: {action}*.

### C.4 Hierarchy, node and pending change (parked page)

```json
{ "id": "HIER-LE_001-CREDIT", "entity": "LE_001", "category": "Credit" }
```

```json
{ "id": "N-BANKS-LOCAL", "hier": "HIER-LE_001-CREDIT", "parent": "N-CREDIT",
  "label": "SECTOR_BANKS_LOCAL", "note": "Local banks", "ccy": "NGN", "amount": 220000000000,
  "sharing": "Allocated, parent cap binds", "maxOver": "120.00" }
```

```json
{ "id": "N-311", "hier": "HIER-LE_001-CREDIT", "parent": "N-310", "limitId": "LIM-000311",
  "sharing": "Allocated, parent cap binds", "maxOver": "120.00" }
```

* A node either points at a limit (`limitId`; its figures come from the limit) or stands for an appetite or sector (`label`, `ccy`, `amount`; its usage is the sum of its children, converted to its currency).
* **Pending change:** `{ "id": "HCH-1", "req": "REQ-000234", "hier", "kind": "settings" | "move" | "add", "nodeId", "values", "changes": [ { "field", "from", "to" } ], "by", "at", "reason" }`.
  * `settings` values: `{ sharing?, maxOver? }`.
  * `move` values: `{ parent }`.
  * `add` values: `{ limitId }`, and the new node goes under `nodeId`.

### C.5 Request and My Work task

A **request** is worked out from pending limits and pending hierarchy changes, and is never stored:

```json
{ "id": "REQ-000233", "kind": "limit", "type": "Increase", "limitId": "LIM-000330", "object": "CTRY_GB",
  "change": "USD 200,000,000.00 to USD 250,000,000.00", "maker": "Sarah Ojomo", "at": "2026-11-16T10:25:00",
  "reason": "…", "approvalRef": "ALCO/2026/07", "rows": [ { "field", "from", "to" } ], "path": "/configuration/limits/LIM-000330" }
```

Each request becomes one **My Work task**:

```json
{ "id": "limit-REQ-000233", "category": "limit", "ref": "LIM-000330", "product": "Increase · CTRY_GB",
  "from": "Limit Officer", "to": "Risk Officer", "user": "Sarah Ojomo", "submitted": "2026-11-16T10:25:00",
  "status": "Submitted", "path": "/configuration/limits/LIM-000330" }
```

### C.6 Check Transaction input and result (nothing stored)

* **Input:** `{ "product": "MM Placement", "counterparty": "CPTY_BANK_A", "amount": "5000", "currency": "NGN", "tenor": "30", "dealer": "DEALER_01" }`. The amount is in millions.
* **Result:** `{ "ref": "MM-2026-000508", "rows": [...], "verdict": { "tone", "label", "text" }, "input": {...} }`.
* **Each row:** `{ "id", "type", "control": "Hard" | "Soft", "counts", "ccy", "line", "before", "this", "after", "pctBefore", "pct", "warn", "level", "available", "converted": { "from", "to", "amount" } | null, "outcome": { "label", "tone", "code"?, "text" } }`.
* **A tenor row** has `"tenor": { "days", "max" }` in place of the amounts.

---

## Appendix D: building blocks and operations for a rebuild

### D.1 Screen parts

The screens are built from a small set of shared parts. Each part has one look everywhere, with no variants. Any platform can recreate them from this list.

| Part | What it is | Used on |
|---|---|---|
| **Page header** | Page title on the left. Optional back arrow before it. Small buttons on the right | Every page |
| **Panel** | White card with a title, an optional count chip, and actions at the top right | Tables, Summary, Monitoring sections |
| **Table toolbar** | Search · Filter button (opens a panel of dropdowns) · active-filter chips · Clear · Export icon on the right (§6) | Limit Definitions, Limit Types |
| **Data table** | Compact rows, sortable headers, S/N first, ⋮ row menu last, 10 rows a page with a pager, muted rows for inactive records, an empty state with an icon, title and one line | All tables |
| **Status pill** | Small rounded tag, coloured by the status: green (Active, Normal, Resolved), amber (Pending approval, Warning, Suspended), red (Breached, Rejected), slate (Inactive). The full map is `TONES` in `src/components/StatusPill.jsx` | Tables, heroes, banners |
| **Usage bar** | Hairline bar with the % beside it. Green, amber or red by usage status. Width capped at 100%, at least 2% (§3.6) | Definitions table, Monitoring list, Check Transaction |
| **Usage meter** | The wide bar on Monitoring, with warning and limit markers, and a scale that runs past 100% | Limit Monitoring |
| **Fact cards** | A row of four (or eight) small cards. Each has a tinted icon tile, an uppercase label and a bold value | Summary, view page, Monitoring |
| **Record hero** | Icon, small ID tag, big title, one-line subtitle and the status pill | View page, Monitoring |
| **Detail section** | Titled block of facts, four per row, each in a faint grey stroked box (label above value) | View page |
| **Label / value table** (`KvTable`) | Two-column table: label column 40% wide on soft grey, bold values, hairline rows, grouped under small uppercase purple header rows | Limit Types slide-out |
| **Two-column form** (`FormLayout`) | Fields in two columns with a layout toggle in the header. Full-width rows for the panel and members | New limit, Edit in place |
| **Lookup field** | A field that opens a searchable picker of code, name and extra columns, and shows the name once picked | Limit Type, counterparty, dealer and the other objects |
| **Designed dropdown / date picker** | Never the browser's own select or date box | All forms |
| **ⓘ tooltip** | Dark tooltip on hover or focus, showing the field name and what the field does. Never clipped (§6.10) | Form fields, Check Transaction, Day End |
| **Approval banner** | Callout above a record: who submitted, the from → to list, Approve / Reject (reason). Maker ≠ checker | View page |
| **Alert banner** | Amber card with a 4px left edge, a round icon, an ID · type · status line, the body, and actions at the bottom right (§6.5) | Monitoring |
| **Drawer** (slide-out) | Panel from the right with a title, a subtitle, a body and a footer of buttons | Resolution, Check Transaction detail, Limit Type view |
| **Modal / confirm dialog** | Centred pop-up with an icon, title, body and footer buttons. Danger tone for blocks and recycles | Limit Type pop-up, Recycle, Deactivate, hierarchy changes |
| **Toast** | Short message at the corner after an action | All actions |
| **Activity** | Newest-first history list: icon, action, who, when, from → to changes | View page, Monitoring |
| **Danger strip** | Bottom strip "Recycle this … · This can't be undone." with a Recycle button | View page |

Every page fits the window with no stray scrollbars. The left list and the record pane on the view and Monitoring pages scroll on their own.

### D.2 Operations a back end needs

These are the store functions the screens call today. A rebuild replaces each one with an API call. The code comments name `/api/v1/limits…` as the future base.

| Area | Operation | Today in the code | Notes |
|---|---|---|---|
| Limit types | List, add (Active at once), edit, deactivate, recycle | `domainStore.addValues / editValue / deprecateValue / removeValue('limitType', …)` | Enforce LMT-002, 006, 010 and 011 on the server too |
| Limits | List, get one | `limitStore.getAll / get` | |
| | Submit a new limit | `limitStore.submitCreate(values)` | Gives the next `LIM-` ID; status *Pending approval*, `used: 0`, `version: 0` |
| | Submit a change | `limitStore.submitEdit(id, values)` | Records `changes`; the old values stay in force |
| | Approve / reject | `limitStore.approve(id)` / `reject(id, reason)` | Maker ≠ checker (LMT-020). An approved edit adds 1 to `version` and writes the audit entry |
| | Recycle | `limitStore.remove(id)` | Blocked while `used > 0` (LMT-023). No approval in this build |
| | Validate | `validateLimit(form, record, all)` | Every rule in §5.1; returns `{ key: message }` |
| Usage | Deals behind a limit | `dealsOf(limit)` | Sample data. The total must equal Used (FR-LM-24) |
| | Refresh | `refreshUsage()` | Only moves the as-of time today |
| Alerts | List; acknowledge; escalate; save; resolve | `alertStore.acknowledge / escalate / save / resolve` | LMT-017 on resolve while still Breached |
| Hierarchy | List nodes; submit, approve or reject a change | `hierarchyStore.submit / approve / reject` | One pending change per node; LMT-008 and LMT-009 |
| Requests | Pending requests for My Work | `buildRequests` → `limitWorkflowTasks` | Computed from pending records |
| Check | Pre-deal check | `checkTransaction(input)` | Read-only (§6.8) |
| Day end | Preview a business-date roll | `dayEndWatch()`, `dayEnd(input)` | Read-only preview (§6.9) |
| Reference | Entities, owners, counterparties, groups, countries, issuers, desks, teams, traders, dealers, book groups, books, product types, currencies, bank policy, capital base | constants at the top of `src/data/limits.js` | §3.8 |

**The signed-in user** is *Pamela Ogochukwu* (`CURRENT_USER` in `src/data/mockData.js`). Seeded requests come from *Sarah Ojomo*, so the demo user can approve them. A rebuild takes the user from its login and checks maker ≠ checker on the server.
