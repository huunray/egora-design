# Egora frontend: what changed since the 12 Nov push

**Branch:** `dev` · **Previous push:** `c18de0e` (12 Nov 2026) · **This push:** 18 Nov 2026

This note describes the app as it stands after this push, area by area. Day-by-day detail is in [CHANGES.md](CHANGES.md). Screen and field rules are in [DESIGN.md](DESIGN.md); the section numbers in brackets point there.

All data is still front-end mock data held in memory: it resets on page reload, and nothing calls an API yet.

---

## At a glance

| Area | What happened |
|---|---|
| **Inbox** (new) | A mail icon in the top bar opens a list of your mentions, tasks, approvals and messages |
| **Person profile** (new) | Clicking a person's name slides in their profile: activity, tasks, comments and calendar |
| **Administration › Teams** (new) | Teams of users with an @alias: a table, add or remove members in place, a view page |
| **Configuration › Business Rules** (new) | Replaces the Rules Engine: catalog, rule workspace, use cases, approvals, explain, vocabulary, AI governance |
| **Configuration › Limits** (rebuilt) | Limit Definitions and Limit Monitoring rebuilt from the Limit Configuration BRD, with group limits and breach resolution |
| **Static Data › Domain Data** | New structured domains: Tenor Codes, Limit Types, Settlement Methods |
| **Configuration › Settlement** | SSI route redesigned; Agents, Settlement Methods and Message Config left the menu |
| **Configuration › Dashboards** | New Treasury Analytics category and cards |
| **System Users** | User picture on Edit; a user's Activity is now what that person did |
| **Navigation** | Compact breadcrumbs, a clearer second sidebar, menu clean-up |

---

## 1. New: Inbox

- **Where:** a **mail (envelope) icon** between Markets and Notifications in the top bar. It shows a purple unread count and opens **`/inbox`**.
- **The list:** mentions, tasks assigned to you, approvals and send-backs of your changes, and messages. It is compact (one 32 px line per item: who, what, the message, module and time), grouped Today / Yesterday / by date, with 25 items a page (switchable to 50 or 100).
- **Tabs:** Primary (not cleared) · Unread · Cleared.
- **Actions:**
  - At the top: Mark all read and Clear page.
  - On hover over a row: mark read or unread, and clear. In Cleared, a row can be moved back.
- **Opening an item:** clicking a row marks it read and opens its record. A mention opens the record with its **Activity** panel showing the comment.
- **Live trigger:** a comment in any Activity panel that @mentions the signed-in user adds an Inbox item.
- **Data:** 100 sample items (`src/state/inbox.js`).

## 2. New: person profile

- **Where it opens:** click a person's name in any of these places:
  - Users list (Full Name);
  - the user view header;
  - team member names and Created By on a team page;
  - Activity panel authors;
  - Inbox senders.
- **How it looks:** a 400 px panel slides in from the right and pushes the page over, like the Activity panel. Opening one closes the other, and Esc closes it.
- **Header:** picture or initials, name, roles, email, team chips (each opens the team), and *Open user record*.
- **Tabs:**
  - **Activity:** everything the person did, newest first, 50 at a time with **Load 50 more**. Each entry opens its record.
  - **Tasks:** a **Next up** card, then each task with its due status: red *Overdue*, amber *Due today*, *Due in N days*, or struck through when *Done*.
  - **Comments:** what they wrote, with the record each comment is on.
  - **Calendar:** **Connect Google Calendar** or **Connect Microsoft Outlook**, then the coming working days' meetings (time, title, place). The connection is simulated.
- **Data:** activity, tasks, comments and calendar are sample data for each name (`src/data/people.js`).

## 3. New: Administration › Teams

- **Table:** Team (name and description), **Members**, **Alias**, Created, plus a row menu with View, Edit and Recycle.
  - **Members** shows three initials then *+N*, and a user-plus button. The button opens a searchable list of people; one click adds a person. Hover a circle and click × to remove that person.
  - **Alias** is made from the name, e.g. `@trading-team`, and changes when the team is renamed.
- **New Team:** a small pop-up with Team Name (unique), Description and Members (multi-select with search). It opens filled in.
- **Team view page** (`/administration/teams/:id`):
  - the teams list on the left;
  - on the right: a header with the description, a compact overview strip (Alias, Members, Created, Created By), **Edit** in place, a **Members** table (Name, Email, Role, × to remove, *Add member*), Activity (created, edited, members added or removed) and **Recycle** at the bottom.
- **Data:** 8 sample teams (`src/data/teams.js`).

## 4. System Users

- **Edit user** has a **Picture** field (upload, change or remove; PNG, JPG or WebP up to 2 MB). The picture is staged with the other changes and shows on the user view and the profile.
- **A user's Activity** now lists what that person did across the system, together with the history of their own record, 50 at a time with *Load 50 more*.

## 5. New: Configuration › Business Rules (replaces the Rules Engine) [§18R]

- **Six pages:**
  - **Rules catalog**, with a Status column and filter;
  - **Use cases**: 70 ready-made scenarios, plus saved templates;
  - **Approvals**, with a waiting count and a Review page;
  - **Explain a result**;
  - **Vocabulary**;
  - **AI governance** (autonomy, guardrails, agents and kill switch, suggested decisions).
- **New rule:** the Rule key fills itself from the rule name and module (e.g. `repo.bond-coupon-check`) and is greyed out.
- **Rule workspace:** version boxes (In progress · Live · Earlier) and tabs Decisions · Decision table · Tests & simulation · Versions · Monitoring.
  - All actions sit in a sticky bar at the bottom: Decisions → Decision table → Tests & simulation → Submit for approval.
  - A change to a live rule always starts a new version.
  - A submitted version is locked until it is approved, rejected or withdrawn.
  - Maker and checker must be different people.
  - Every rule keeps an Activity log.
- **Decision editor:**
  - Fields: Decision name, Effective from, Priority and Description. There is no Owner field.
  - **IF:** the first row is IF. Each later condition has an **AND / OR** dropdown, and AND is checked before OR. The old All / Any tab and the *Any-of group* button are gone.
  - **THEN:** the first action is a plain **DO**. Each later action has an **AND / ELSE** dropdown; ELSE actions run when the conditions don't hold. At least one DO is required.
  - The plain-language sentence follows the dropdowns, e.g. *"…then add reason X; otherwise set Valid to No"*.
  - Decisions that use OR or ELSE are not turned into decision-table rows.
- **Tests & simulation:**
  - The test menu is **View** (and **Edit** in a draft). Tests can no longer be removed.
  - **View** opens a panel from the right with:
    - Inputs;
    - Expected and actual, with a tick or cross per check;
    - **What to change**, naming the decision and the condition that didn't hold with the real value (e.g. *tenor (days) is more than 540, but it is 400*), with *Open decision*;
    - why the rule answered what it did.
  - **Fix this** opens the test's edit pop-up with the issue marked: the expectation that differs and the input the condition looks at. **Save and run tests** re-runs everything.
- **Explain a result:** results list on the left (deal, rule, outcome dot), the explanation on the right.
- **Demo users:** a small switch changes between author, approver and Compliance.
- **Old links:** `/configuration/rules` addresses open the new catalog.

## 6. Configuration › Limits (rebuilt) [§18H]

- **Menu:**
  - **Limit Definitions** and **Limit Monitoring**.
  - **Limit Hierarchy** is hidden but kept (`hidden: true` in `src/config/limits.js`).
  - Breach & Alerts is now part of Monitoring; its old link redirects there.
  - The Approval Queue is gone: limit requests go to **Home › My Work**.
- **Limit Types** live in **Static Data › Domain Data** (`limitType`, 14 types). The Limit Type pop-up has a **Type** column (Group / Single), and Domain Data has a **Group** switch.
- **New / Edit limit** (two-column layout):
  - left: Limit Name | Limit Type, then Warning % | Allow temporary excess, max %;
  - right: Effective Date | Next Review Date, then Expiry Date | On Expiry;
  - then **Limit Details** for the chosen type, and **Group Members** for group types.
  - Control Type, Limit Level %, Approval Reference, Legal Entity and Limit Owner are not asked for. Entity and owner keep their defaults and still show on the view.
- **Group limit types:**
  - **Counterparty group limit** (code `CPTY_GROUP`, was *Group limit*);
  - **Trader group limit**, **Dealer group limit** and **Trading book group limit** (new).
- **Group Members:**
  - Picking the group (counterparty group, team or book group) fills in its members. The tree has *+ Child*, a bin, and *+ Add member*.
  - Trader and dealer pickers only offer people from the chosen team.
  - Every group type has an optional **Allocation** per member. No location is shown.
- **Parent limit (LMT-003):** a counterparty limit's parent fills itself with the counterparty's own group limit. It is greyed out when there is none.
- **Limit Monitoring:**
  - **List:** shows name, type and usage bar.
  - **Header:** a breached limit has a **blinking red Breached** badge.
  - **Detail:** the usage strip is on top, with compact figure cards under it.
  - **Breach & Alerts:** Acknowledge, Escalate and **Resolution**.
  - **Resolution:** a panel from the right with Root Cause, Action Taken, **Resolved Date** (today by default) and Comment, and buttons Save and Resolve. The Activity records who resolved it.
  - **Alert history:** moved into the Activity panel.
- **Lookups (+ fields) show names instead of codes** across the app.

## 7. Static Data › Domain Data

- **Tenor Codes** (`tenorCode`, BRD EGORA-BRD-SD-TNR-001), new:
  - 21 shipped codes, ON to 10Y.
  - Fields: Code, Description, Unit, Number of Units, Day Type, Counted From, End-of-month Rule, Used By (modules) and Display Order.
  - Checks: **TNR-001** (duplicate code), **TNR-002** (units must be a whole number above 0), **TNR-003** (Business day type only for Day units) and **TNR-004** (a code in use can only be deactivated, not recycled).
  - Every save goes to a second user (**TNR-005**).
- **Limit Types** (`limitType`) and **Settlement Methods** (`settlementMethod`) are structured domains too.
- Domain Data now supports `switch` and `multi` columns, a prefilled New form, and per-domain in-use rules.

## 8. Configuration › Settlement (16 Nov review)

- **Menu:** Agents (now part of the Legal Entity framework), Settlement Methods (now a Domain Data domain) and **Message Config** (parked until the SWIFT message module) left the menu.
- **SSI Route** (New and Edit): no tabs. The route reads top to bottom: Processing Org → Agent → *+ Add an intermediary* → Beneficiary, each as a card. A *Through agents / Direct to an account* switch is at the top.
- **SSI table:** no Agent column; a direct SSI shows **Direct**. GL Account is greyed out for every role except Processing Org.

## 9. Configuration › Dashboards

- **Treasury Analytics:** a new category and template, listed first (45 cards in all).
- **New cards:** Balance Sheet Snapshot, Liquidity Coverage Ratio, Repricing Gap, Value at Risk, Trading P&L by Desk, Securities Portfolio, DV01 Ladder and Limit Alerts.
- **Live limits:** Limit Utilisation and Limit Watch read the real limits.

## 10. Navigation and layout

- **Breadcrumbs:** smaller and tighter (12.5 px).
- **Second sidebar:**
  - a faint line under each entry;
  - the section you are in is tinted lilac;
  - opening a fold-out closes the one that was open.
- **Menu changes:**
  - **Administration** gains **Teams**.
  - **Configuration › Processes** is off the menu (its placeholder page is kept).
  - **Products:** *Repo* reads **Repurchase**, and *Cashflow Engine* reads **Cashflow**.
- **Home › My Work:** the Workflow and My Deals cards were removed. Limit and rule approvals arrive here.

---

## For developers

- **New stores** (in-memory, `useSyncExternalStore`):
  - `src/state/inbox.js`
  - `src/data/teams.js`
  - `src/data/people.js` (profile and mock activity)
  - `src/data/businessRules.js` with `businessRulesSeeds.js`
  - `src/data/limits.js`
- **New shared components:**
  - `PersonLink` (wrap any person's name to open their profile) and `PersonPanel` (mounted once in `AppLayout`);
  - `TeamMembers` (initials stack and add-member picker);
  - `LimitFields` (the limit form and group members tree);
  - `BrDecisionEditor`, `BrWsTabs` and other `Br*` components for Business Rules.
- **Routes added:** `/inbox`, `/administration/teams` and `/administration/teams/:id`, plus the Business Rules pages under `/configuration/business-rules`.
- **`RecordActivity`** takes `step` (e.g. `step={50}`) to show *Load N more* instead of *Show all*.
- **User records** have a `photo` field (a data URL for now).
- **Removed:** the old Rules Engine pages (`RulesListPage`, `RuleNewPage`, `RuleDetailsPage`, `RulesPages.css`). Their old addresses redirect.
- **Not included in this push:** the generated PDF guides in `docs/` (Business Rules and Limits & Settlement). The Limits guide predates the latest limit form changes.
