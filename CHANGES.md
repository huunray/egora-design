# Egora frontend: changes since the last push

**Covers:** everything since the push of 12 Nov 2026 (commit c18de0e). The earlier list, from the *Initial commit* (3 Nov 2026) to 12 Nov, follows below it.
Full details for every item are in [DESIGN.md](DESIGN.md). The section numbers in brackets point there.

---

## Since the 12 Nov push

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
- **Group members (18 Nov):** no Location. Only trader groups keep Allocation; dealer, book and counterparty groups list members only.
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
