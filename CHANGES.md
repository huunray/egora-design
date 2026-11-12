# Egora frontend: changes since the last push

**Covers:** everything since the *Initial commit* (3 Nov 2026) up to 12 Nov 2026.
Full details for every item are in [DESIGN.md](DESIGN.md). The section numbers in brackets point there.

---

## At a glance

| Area | What changed |
|---|---|
| Sidebar | Home · Administration · Static Data · Configuration · **Business Process** (new) · Operation · **Market Risk** (new) · Insights |
| Administration | Authority · Roles · Users · Security Policy · Audits. Applications was removed. Book access now lives under Roles › Configure › Books |
| Configuration | Has new **Rules Engine**, **Products**, **Limits** (moved from Market Risk), **Settlement** and **Dashboards** entries. **Accounting** is hidden behind a flag |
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
