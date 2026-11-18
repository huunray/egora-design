# Egora: Dashboard Setup and Viewing

*Functional description of Configuration › Dashboards and Home › Dashboard, as built in the Egora front end (React + Vite). Written from the code as of 18 Nov 2026.*

---

## Contents

1. [Overview](#1-overview)
2. [Key terms](#2-key-terms)
3. [Routes and entry points](#3-routes-and-entry-points)
4. [Who can do what](#4-who-can-do-what)
5. [The dashboard record: properties](#5-the-dashboard-record-properties)
6. [Screen: the Dashboards list](#6-screen-the-dashboards-list)
7. [Screen: New Dashboard, choose a template](#7-screen-new-dashboard-choose-a-template)
8. [Screen: the builder (create and edit)](#8-screen-the-builder-create-and-edit)
9. [Dialog: Add Card (the card library)](#9-dialog-add-card-the-card-library)
10. [Dialog: Assign dashboard](#10-dialog-assign-dashboard)
11. [The creation process, step by step](#11-the-creation-process-step-by-step)
12. [Editing an existing dashboard](#12-editing-an-existing-dashboard)
13. [Layout rules: the grid, card widths and order](#13-layout-rules-the-grid-card-widths-and-order)
14. [The card catalogue (45 cards)](#14-the-card-catalogue-45-cards)
15. [Viewing a dashboard (preview page)](#15-viewing-a-dashboard-preview-page)
16. [The expanded card view](#16-the-expanded-card-view)
17. [Home › Dashboard](#17-home--dashboard)
18. [Validation and messages](#18-validation-and-messages)
19. [Empty states](#19-empty-states)
20. [Sample dashboards shipped with the app](#20-sample-dashboards-shipped-with-the-app)
21. [Rules and constraints](#21-rules-and-constraints)
22. [Current limitations](#22-current-limitations)
23. [Points to confirm](#23-points-to-confirm)

---

## 1. Overview

A **dashboard** in Egora is a named page of **cards**. Each card shows one treasury measure (for example a liquidity ratio, a list of deals waiting for approval, or FX rates). Dashboards are set up in **Configuration › Dashboards** by the **Admin** role only. Admin starts from a ready-made **template** (a preset set of cards) or from an empty page, then adds, removes, reorders and resizes cards, names the dashboard and **assigns** it to teams (system roles) and/or individual users. A dashboard can then be previewed on its own page in Configuration, and it appears read-only on **Home › Dashboard**. On Home, a team member sees their team's one dashboard, and Admin can switch between all dashboards. Any card can be **expanded** to a larger view with headline figures and a searchable, exportable breakdown table. There are **45 cards** in five categories. The first category is **Treasury Analytics** (balance sheet, liquidity, interest-rate and market risk). There are **six templates**, and Treasury Analytics is listed first. All data is held in the browser's memory for now: there is no back-end API yet.

---

## 2. Key terms

| Term | Meaning in Egora |
|---|---|
| **Dashboard** | A saved, named arrangement of cards, assigned to teams and/or users. |
| **Card** | One tile on a dashboard that shows one measure (a figure, chart, list or market rates). A card's content comes from the card type. Users cannot configure it. |
| **Card type** | The definition of a card in the catalogue (name, description, category, default width, header note). A dashboard holds *instances* of card types. |
| **Template** | A preset list of card types that a new dashboard can start from. |
| **Start from scratch** | Creating a dashboard with no cards, then adding them one by one. |
| **Team** | A **system role** from Administration › Roles (for example Trader, Risk Manager). In this module "team" and "role" mean the same thing. |
| **Active role / "acting as"** | The role the signed-in user is currently working as, chosen from the avatar menu › Roles. It decides what Home › Dashboard shows and whether the user counts as Admin. |
| **Admin** | The built-in system role `SR-0001`. Only a user acting as Admin can create or edit dashboards. |
| **Span / width** | How many of the grid's 4 columns a card takes (1 to 4). |
| **Key figure** | A card whose default width is 1 column. It shows a single headline number. All other cards default to 2 columns. |
| **Expanded view** | A large overlay of a single card with its headline figures and a breakdown table. |
| **Header note** | A short label in a card's header such as "Live", "Indicative", "NGN" or "Last 14 days". |
| **Live (data)** | The card reads a store that other screens of the app change during the session (for example limits, batches, transfers). |
| **Sample (data)** | Fixed or generated figures that stand in until the API exists. |

Treasury abbreviations used by cards: **HQLA** (high-quality liquid assets), **LCR** (Liquidity Coverage Ratio), **VaR** (Value at Risk), **DV01** (value change for a one-basis-point rate rise), **bp / bps** (basis point(s), 0.01%), **NOP** (Net Open Position), **MTD / YTD** (month / year to date), **EOD** (end of day), **MPR** (Monetary Policy Rate), **NIBOR** (Nigerian Interbank Offered Rate), **SDF / SLF** (CBN Standing Deposit / Lending Facility), **FVOCI / FVTPL** (fair value through other comprehensive income / through profit or loss).

---

## 3. Routes and entry points

| Route | Screen | How you get there |
|---|---|---|
| `/configuration/dashboards` | **Dashboards list**: recently viewed tiles plus a list of all dashboards | Sidebar: Configuration › **Dashboards** |
| `/configuration/dashboards/new` | **New Dashboard: choose a template** | **+ New Dashboard** on the list (Admin only). Also from the empty Home › Dashboard (Admin only). |
| `/configuration/dashboards/new/:template` | **Builder** for a new dashboard. `:template` is a template id or `scratch`. | Clicking a template tile |
| `/configuration/dashboards/:id` | **Dashboard preview** (read-only) | Clicking a list row, a recently viewed tile, the row's **⋯ › View**, or **View Dashboard** after creating |
| `/configuration/dashboards/:id?edit=1` | The same page, switched **in place** into the builder (edit mode) | **Edit dashboard** on the preview, or the row's **⋯ › Edit** (Admin only) |
| `/home?tab=dashboard` | **Home › Dashboard**: the dashboard(s) for the active role, read-only | Home page, **My Work \| Dashboard** switch |
| `/dashboard` | Redirects to `/home?tab=dashboard` | Old link, kept as a redirect |

Template ids accepted in `/new/:template`: `analytics`, `treasury-desk`, `liquidity`, `risk`, `approvals`, `markets`, and `scratch`. An unknown id opens **Start from scratch**. The retired id `management` also opens Start from scratch (see §7).

**Breadcrumbs:**

- `Home › Configuration › Dashboards` on the list.
- `… › Dashboards › New` on the template page.
- `… › New › <template name>` in the builder.
- `… › Dashboards › <dashboard name>` on a dashboard.
- `… › <dashboard name> › Edit` in edit mode.
- On Home: `Home › Dashboard`.

---

## 4. Who can do what

Permissions depend only on the **active role** (avatar menu › Roles). That choice is remembered in the browser and starts on Admin. The dashboard screens do not check authorities from Administration › Authority.

| Action | Acting as **Admin** | Acting as any other role |
|---|---|---|
| Open Configuration › Dashboards list | Yes | Yes (read-only) |
| See **+ New Dashboard** button | Yes | No |
| Row **⋯** menu | **View** and **Edit** | **View** only |
| Open the template page or builder by URL | Yes | Shows the lock message "Only Admin can create dashboards" (§19) |
| Preview any dashboard | Yes | Yes |
| **Edit dashboard** button / `?edit=1` | Yes | No button. `?edit=1` is ignored and the preview shows. |
| Home › Dashboard | **Every** dashboard, switched with a picker | **One** dashboard: the one assigned to that role |
| Expand cards, search/export a card's breakdown | Yes | Yes |

---

## 5. The dashboard record: properties

### 5.1 Dashboard

These are the only fields a dashboard has in code (`src/data/dashboards.js`).

| Field | Type | Required | Rules / validation | Notes |
|---|---|---|---|---|
| **ID** (`id`) | Text, `DB-nnnn` | System | Generated on create: the highest existing number + 1, padded to 4 digits (e.g. `DB-0007`) | Not shown on screen. Used in the URL. |
| **Name** (`name`) | Text | **Yes** | Must not be empty or only spaces. Up to **60 characters**, enforced by the input. Leading and trailing spaces are trimmed on save. **No uniqueness check**: two dashboards may share a name. | Prefilled with the template's name, or empty for Start from scratch. Placeholder "Untitled dashboard". |
| **Template** (`template`) | Template id | Set by the system | Fixed at creation from the template chosen. It cannot be changed afterwards. `scratch` for Start from scratch. | Used only for display: the template label ("Treasury Analytics · 10 cards", or "Custom · N cards" for scratch) and the template's icon in lists. It does **not** tie the dashboard's cards to the template: later changes to either do not affect the other. |
| **Cards** (`cards`) | Ordered list of card instances | **Yes**, at least 1 | Each card *type* may appear **at most once** per dashboard. No upper limit apart from the 45 types. | Order in the list = display order (see §13). See §5.2. |
| **Assigned teams** (`teamIds`) | List of system-role ids | At least one team **or** one user | A team (role) can be on **only one** dashboard. The Admin role is exempt. This is enforced in the Assign dialog only. | Retired (recycled) roles are not offered. Drives Home › Dashboard. |
| **Assigned users** (`userIds`) | List of user ids | At least one team **or** one user | No per-user limit | Retired users are not offered. Shown on the list and in the export. **Not used by Home › Dashboard today** (see §17 and §23). |
| **Owner** (`owner`) | Text (person's name) | System | Set on create to the signed-in user. Not editable. | Shown on the list, in the preview subtitle and the export. Filterable on the list. |
| **Date created** (`createdAt`) | Date-time | System | Set on create | Shown in the preview subtitle ("created <date · time>") and the export. Used by the **Newest** sort. |
| **Last viewed** (`lastViewedAt`) | Date-time or empty | System | Empty on create. Updated whenever the dashboard is opened on its own page (preview or edit) or shown on Home › Dashboard. | Drives **Recently viewed**, the **Last viewed** sort and column, and the export. Records only one time for everyone. It is not tracked per user. |

**Not present in the code** (so not available): a description field, a category on the dashboard itself, a status (draft/active/retired), maker–checker approval, a "default dashboard" or "show on Home" flag, sharing or visibility settings beyond assignment, a last-updated date or updated-by, version history, dashboard-level filters or date ranges, duplicate, and delete.

### 5.2 Card instance (a card placed on a dashboard)

| Field | Type | Required | Rules / validation | Notes |
|---|---|---|---|---|
| **Instance ID** (`id`) | Text `c1`, `c2`, … | System | Generated when the card is added. It is unique only for the current browser session. | Internal. Used for ordering and drag and drop. |
| **Card type** (`type`) | Card type id (e.g. `kpi-lcr`) | Yes | Must be one of the 45 catalogue types, and not already on the dashboard | Decides everything the card shows. A type the catalogue doesn't recognise is skipped when the dashboard is laid out. |
| **Width** (`span`) | Whole number 1–4 | No | Key figures: **1–4**. All other cards: **2–4**. | Set only by resizing in the builder. If not set, the card type's default width is used (1 for key figures, 2 for everything else). The width shown on screen may be wider: see the row-balancing rule in §13. |

Cards have **no other settings**. There are no per-card titles, filters, date ranges, currencies or data sources.

### 5.3 Card type (catalogue entry, read-only)

Defined in `src/config/dashboardCards.js`. Admins can't change these.

| Field | Meaning |
|---|---|
| `type` | Unique id (e.g. `chart-balance-sheet`) |
| `name` | Card title shown in its header and in the library |
| `description` | One-line description shown in the library and the expanded view |
| `category` | `analytics` (Treasury Analytics), `figures` (Key Figures), `charts` (Charts), `lists` (Lists) or `markets` (Markets) |
| `span` | Default width: 1 (key figure) or 2 |
| `meta` | Optional header note (e.g. "Live", "NGN · EOD") |
| `preview` | Which small sketch is drawn for the card in the Add Card library |

---

## 6. Screen: the Dashboards list

**Route:** `/configuration/dashboards`. **Title:** "Dashboards". **Header action:** **+ New Dashboard** (Admin only) opens the template page.

### 6.1 Toolbar

| Control | Behaviour |
|---|---|
| **Search** ("Search name, team or user…") | Matches, case-insensitively, the dashboard name, any assigned team name or any assigned user's full name. |
| **Owner** filter | "All" or one owner. The options are the distinct owners of existing dashboards, sorted A–Z. |
| **Sort** ("Sort: *Last viewed*") | **Last viewed** (most recent first, never-viewed last; the default), **Newest** (by date created, newest first), **Name A–Z**. |
| **Clear** | Appears only while a search or the Owner filter is active. It resets both. It does not reset the sort. |
| **Export** (icon) | Downloads `dashboards.csv` with the dashboards currently listed (after search/filter, in their sorted order). Columns: Name, Assigned Teams, Assigned Users (both `;`-separated), Owner, Date Created, Last Viewed (blank if never viewed). Toast: "Exported N dashboards". |

### 6.2 Recently viewed

- Heading "Recently viewed". Shows up to **three** dashboards with the most recent *Last viewed* times, newest first. Dashboards never viewed are not shown.
- **Hidden** while a search or Owner filter is active. It is also hidden if no dashboard has been viewed yet.
- Each tile shows:
  - the template icon (a plain grid icon for dashboards built from scratch)
  - when it was last viewed: "Today, 8:05 pm", "Yesterday, 12:22 pm" or "30 Oct 2026"
  - the name
  - "<template name | Custom> · N cards"
  - who it is assigned to: teams first, then users, as up to two names plus "+n"
- Clicking a tile opens the dashboard.

### 6.3 All dashboards

- Heading "All dashboards" with a count. While searching or filtering, the heading reads **"Results"** with the count.
- One row per dashboard:
  - **Icon** of the template, then the **name** (a link) over "<template | Custom> · N cards".
  - **Assigned to**: up to two team names, then "+n" (hover lists the rest), then the initials of each assigned user (hover shows the full name).
  - **Owner**.
  - **Last viewed**: "Today, …", "Yesterday, …", a date, or "Not viewed yet". Hovering shows the exact date-time.
  - **⋯ menu**: **View**, plus **Edit** for Admin. Edit opens `…/:id?edit=1`.
- Clicking anywhere on the row opens the dashboard preview.
- On narrower windows some columns are dropped (Owner first). On phone width a row keeps only the icon, name and actions.

---

## 7. Screen: New Dashboard, choose a template

**Route:** `/configuration/dashboards/new`. Admin only (others see the lock message, §19). **Back arrow:** returns to the list.

The page is titled **New Dashboard**. Its heading is **"Choose a dashboard template"**, with the line "Start from a template, or build your own card by card." Below that is a grid of tiles. Each tile shows the template name and its one-line description. Template tiles also show a row of small markers, one per card in the template, and "N cards". Clicking a tile opens the builder for that template.

| # | Tile | Id | Description (as shown) | Cards (in order) | Count |
|---|---|---|---|---|---|
| 0 | **Start from scratch** | `scratch` | "An empty dashboard you fill card by card" | none. The Add Card library opens automatically. | 0 |
| 1 | **Treasury Analytics** | `analytics` | "Balance sheet, liquidity, interest rate and market risk" | Balance Sheet Snapshot, Liquidity Coverage Ratio, Value at Risk (VaR), Liquidity Gap Ladder, Repricing Gap, Trading P&L by Desk, FX Net Open Position (NOP), Securities Portfolio, Maturity Profile, DV01 Ladder | 10 |
| 2 | **Treasury Desk** | `treasury-desk` | "Dealing activity, volumes and live rates" | Transaction Volume, Activated Deals, Settlements Due Today, Pending Approvals, Volume Trend, Deals by Product, Booking Activity, Daily P&L, Recent Deals, FX Rates | 10 |
| 3 | **Liquidity & Funding** | `liquidity` | "Maturities, currency balances and funding rates" | Transaction Volume, Settlements Due Today, FX Net Open Position (NOP), Unsettled Deals, Liquidity Gap Ladder, Maturity Profile, Exposure by Currency, Upcoming Maturities, Money Market Rates, Yield Curve | 10 |
| 4 | **Risk & Limits** | `risk` | "Exposures, concentrations and maturity risk" | Limit Utilisation, FX Net Open Position (NOP), Unsettled Deals, Matured Deals, Limit Watch, Limit Alerts, Exposure by Counterparty Type, Exposure by Currency, Maturity Profile, Top Counterparties, Deals by Status | 11 |
| 5 | **Approvals & Workflow** | `approvals` | "What is waiting, where, and for whom" | Pending Approvals, Batches in Workflow, Unsettled Deals, Settlements Due Today, Workflow by Queue, Batch Deals by Status, Approval Queue, Recent Batches | 8 |
| 6 | **Market Watch** | `markets` | "FX and money market rates at a glance" | USD/NGN Trend, FX Rates, Money Market Rates, Yield Curve | 4 |

Start from scratch is always first. The six templates follow in the order above, with **Treasury Analytics** first.

**Retired template: Management Overview** (`management`, "Headline figures for the treasury as a whole"). It is **not offered** on this page, and `/new/management` opens Start from scratch. It is kept in code so that dashboards already built from it (the samples *Executive Overview* and *Financial Reports*) still show its name and icon. Its cards were: Transaction Volume, Portfolio Yield, Limit Utilisation, Pending Approvals, Daily P&L, Volume Trend, Deals by Product, Exposure by Counterparty Type, Top Counterparties, Workflow by Queue.

A template only fills the new dashboard's starting card list (all at their default widths). Everything can be changed in the builder before saving.

---

## 8. Screen: the builder (create and edit)

The same builder is used for a new dashboard (`/new/:template`) and when editing (`/:id?edit=1`).

### 8.1 Header

| | New | Edit |
|---|---|---|
| Title | "New Dashboard" | The dashboard's saved name |
| Subtitle | "From the <template> template" or "From scratch" | "Editing" |
| Back arrow | Returns to the template page. If something changed, it asks "Save or discard changes?" first (§18). | Returns to the preview. If something changed, it asks first. |

### 8.2 Toolbar (stays visible while scrolling)

Left to right:

1. **Name**: an inline text box. The placeholder is "Untitled dashboard" and the maximum is 60 characters. A validation error highlights it (§18).
2. **Assigned to**: up to two names (teams first, then users) plus "+n", or "Not assigned". Clicking it opens **Assign** (§10).
3. **Card count**: "N card(s)".
4. Buttons: **+ Add card** (opens the library, §9) and **Assign**. Assign shows a count of teams + users once anything is assigned.
5. Save buttons:
   - New: **✓ Create**.
   - Edit: **Cancel** and **✓ Save changes**.

### 8.3 Canvas (the editable grid)

The cards appear in the 4-column grid (§13) in editing mode:

- **Reorder:** drag a card and hold it over another card. The dragged card moves into that position at once, and the others shift as you move. The new order is kept when you let go. This is drag and drop with a mouse. There is no keyboard way to reorder.
- **Resize:** each card has a handle on its right edge (tooltip "Drag to resize"). Pull it and the card snaps to 1, 2, 3 or 4 columns. A "n/4" tag shows the width while you pull. With keyboard focus on the handle, **←** narrows and **→** widens by one column. Limits: key figures 1–4 columns, all other cards 2–4.
- **Remove:** the **×** on a card asks "Remove card?" before removing it (§18).
- **Expand:** the expand button works in the builder too (§16).
- In editing mode each card shows a drag grip, and header notes such as "Live" are hidden.
- **No cards:** the canvas shows "Add your first card" with an **+ Add card** button.

Changes in the builder are held on the page until **Create** or **Save changes**. Nothing is stored before then.

---

## 9. Dialog: Add Card (the card library)

Opened by **+ Add card** (toolbar or empty canvas). It also opens **automatically** when a Start from scratch builder loads, and when Create/Save is pressed with no cards.

**Title:** "Add Card".

### 9.1 Categories (left side)

Each category shows its card count.

| Category | Cards |
|---|---|
| All cards | 45 |
| **Treasury Analytics** | 10 |
| Key Figures | 10 |
| Charts | 13 |
| Lists | 8 |
| Markets | 4 |

The dialog opens on **All cards**. Within All cards, the Treasury Analytics cards come first, then the remaining cards in catalogue order. Clicking a category also clears the search.

### 9.2 Search and tiles (right side)

- The heading shows the current category name. While searching it reads **"Search results"**.
- **Search** ("Search cards…") matches card **name or description**, case-insensitively, across **all** categories (the category selection is ignored while searching). No match shows: No cards match "<text>".
- Each card is a tile showing:
  - a small **preview sketch** of the card's shape (figure with trend line, line/area, half-donut, rings, bubbles, steps, up/down columns, heatmap, paired columns, usage bars, split bar, share list, list rows, stacked bars, left/right bars, rate tiles)
  - the card's **name** and **description**
- **Already on the dashboard:** the tile is greyed, shows an **"Added"** tag and the tooltip "Already on this dashboard", and can't be picked.

### 9.3 Picking and adding

- Click tiles to pick them. Picked tiles show a tick. Click again to un-pick. Picks are kept while switching category or searching.
- Footer: "N selected", **Cancel**, and **Add card** (one picked) or **Add N cards** (several). The add button is disabled until something is picked.
- Added cards go to the **end** of the dashboard in the order they were picked, at their default widths.

---

## 10. Dialog: Assign dashboard

Opened by the **Assign** button, by clicking the "Assigned to" area, or automatically when Create/Save is pressed with nobody assigned.

- **Title:** "Assign dashboard".
- **Tabs:** **Teams** and **Users**, each showing a count of ticked items. Switching tab clears the search.
- **Search:** "Search teams…" matches role name. "Search users…" matches full name or username. No match shows "No matches".
- **Teams tab:** every role from Administration › Roles that is not retired. Under each name is the role's comment.
- **Users tab:** every user that is not retired. Under each name are that user's roles.
- **One dashboard per team:** a role that is already assigned to *another* dashboard is shown greyed out. It reads **"Has <dashboard name>"**, has the tooltip "This team already has a dashboard", and can't be ticked. The Admin role is never blocked. The rule only applies to teams: a user can be on any number of dashboards.
- **Buttons:** **Cancel** and **Save assignment**. Saving with nothing ticked on either tab shows **"Choose at least one team or user."** and keeps the dialog open.
- The assignment is applied to the builder only. It is stored when the dashboard is created or saved.

---

## 11. The creation process, step by step

Acting as **Admin**:

1. Go to **Configuration › Dashboards** and click **+ New Dashboard**.
2. On **Choose a dashboard template**, click either:
   - a template (e.g. **Treasury Analytics**). The builder opens with the template's cards and its name in the Name box. **Or:**
   - **Start from scratch**. The builder opens empty with an empty name, and the **Add Card** library opens by itself.
3. **Name** the dashboard in the toolbar's name box (required, up to 60 characters).
4. **Add cards:** click **+ Add card**, pick a category or search, tick one or more cards, and click **Add card / Add N cards**. Cards already on the dashboard show as "Added".
5. **Remove cards** you don't want: click **×** on the card and confirm **Remove card**. A removed card can be added again from Add card.
6. **Reorder:** drag cards onto each other until the order is right.
7. **Resize:** pull a card's right-edge handle (or use ←/→ on it) to set its width (key figures 1–4 columns, others 2–4). Rows rebalance automatically (§13).
8. Optionally **expand** a card to check its detail (§16).
9. **Assign:** click **Assign**, tick teams on the **Teams** tab and/or people on the **Users** tab, and click **Save assignment**. Teams that already have a dashboard can't be ticked.
10. Click **✓ Create**. The system checks, in this order:
    1. **Name** present. If not, the name box is flagged, the message "Give the dashboard a name." appears under the toolbar, and the cursor moves to the name box. Stop.
    2. **At least one card**. If not, the Add Card library opens. Stop.
    3. **At least one team or user**. If not, the Assign dialog opens. Stop.
11. On success the dashboard is saved with the next `DB-nnnn` id, the current user as **Owner**, now as **Date created**, and no Last viewed. It goes to the top of the store. A success card appears:
    - Title "Saved successfully"
    - Message "**<name> was created and assigned to <A, B +n>.**"
    - **View Dashboard** opens the new dashboard's preview, which marks it viewed. **Back to Dashboards** returns to the list. Closing the card also opens the dashboard.
12. The dashboard now appears in the list. Users acting as an assigned team see it on **Home › Dashboard** (§17).

**Leaving before Create:** if anything changed (name, cards or assignment), leaving asks "Save or discard changes?":
- **Keep editing**
- **Discard**
- **Create**: runs the same checks as step 10.

This applies to the back arrow, in-app links (sidebar, breadcrumbs) and closing or reloading the browser tab. The tab case uses the browser's own prompt. Leaving a template builder without touching anything does not ask.

**Not available:** a "set as default" or "show on Home" option, duplicating a dashboard, and deleting a dashboard. These features are not in the code.

---

## 12. Editing an existing dashboard

1. As Admin, open the dashboard. Either click **Edit dashboard** on its preview, or choose **⋯ › Edit** on its list row.
2. The page switches in place into the builder (subtitle "Editing"; URL gains `?edit=1`). It starts from the saved name, cards (with their widths) and assignment.
3. Change the name, cards, order, widths and/or assignment exactly as in §11 steps 3–9. In Assign, the dashboard's own teams stay tickable. Teams on other dashboards are blocked.
4. Click **✓ Save changes**. The same three checks as Create run (name → cards → assignment). On success the changes are stored, the toast "**<name> was saved**" appears and the page returns to the preview.
5. **Cancel** returns to the preview and **discards changes without asking**.
6. The **back arrow**, in-app links and closing the tab ask "Save or discard changes?" if anything changed. In this case the save button is labelled **Save changes**.

What cannot be changed: the template, the owner, the date created, the id.

---

## 13. Layout rules: the grid, card widths and order

- A dashboard is a **grid of 4 equal columns**. The same layout is used in the builder, on the preview and on Home.
- Cards are placed **in their saved order**, left to right, filling rows of 4 columns. A card that does not fit in the space left on a row starts the next row.
- **Rows always fill the width.** If a row has leftover columns, its cards are widened to fill them, one column at a time, starting with the widest card. Examples:
  - a 2-column chart followed by a 1-column key figure, then a card that does not fit, shows as **3 + 1**
  - a single card left alone on the last row spans **all 4** columns
- So a card's saved width is the **minimum it will take**. The displayed width can be larger.
- **Default widths:** key figures 1 column, every other card 2 columns. **Resize limits:** key figures 1–4, others 2–4.
- **Narrower windows:** at tablet width the grid becomes 2 columns, and cards 3–4 columns wide take both. At phone width it becomes a single column and every card is full width.

---

## 14. The card catalogue (45 cards)

The 45 cards are defined in `src/config/dashboardCards.js`, drawn in `src/components/DashboardCards.jsx` and expanded in `src/components/DashboardDetails.jsx`. Their numbers come from `src/data/dashboardData.js` and the app's live stores.

How to read the tables:

- **Width**: the default width, followed by the range it can be resized to.
- **Note**: the header note shown in view mode. "—" means none.
- **Expanded view**: the headline figures, then the breakdown table columns (§16).
- **Data**:
  - **Live** reads an app store that changes during the session.
  - **Sample** is fixed or generated stand-in data.
  - **Sample deals** is the fixed sample deal list. Deals booked in the session are *not* included.
- Example values (₦…, %) are what the sample data currently produces, and will differ once the API exists.
- On key-figure cards the **trend pill** (e.g. "+12%", "vs last week") is a **fixed sample value** unless stated otherwise. Its marking as favourable or unfavourable is set per card. The small trend lines on key figures and rate tiles are illustrative, except where stated.
- The status-ring cards draw at most the **four largest** statuses. The expanded view lists every status.

### 14.1 Treasury Analytics (10), listed first

| # | Card (type id) | Description (as shown) | Width | Note | What the card shows | Expanded view | Data |
|---|---|---|---|---|---|---|---|
| 1 | **Balance Sheet Snapshot** (`chart-balance-sheet`) | Assets against liabilities and equity at the last end of day | 2 → 2–4 | NGN · EOD | Two stacked bars with their totals (₦3T each): **Assets** (Cash & CBN balances, Due from banks, Treasury bills, FGN bonds, Loans & placements) and **Liabilities & equity** (Customer deposits, Interbank borrowings, Other liabilities, Equity). A key under each lists every line and amount. Hovering a segment shows its line, amount and share. | Figures: Total assets, Liabilities, Equity, Loans to deposits. Table: Side, Line, Amount, Share of side. | Sample |
| 2 | **Liquidity Coverage Ratio** (`kpi-lcr`) | High-quality liquid assets over 30-day net cash outflows | 1 → 1–4 | — | The ratio (144%) with its change since the previous reading in points (e.g. "+2 pts", favourable when rising) and "minimum 100%". The trend line shows the last 12 readings (real history series, not illustrative). LCR = HQLA after haircuts ÷ (30-day outflows − inflows). Inflows are capped at 75% of outflows. | Figures: LCR (1 decimal), Minimum, HQLA, Net outflows (30 days). Table: Component (HQLA / Outflow / Inflow), Line, Amount, Haircut, Counted. | Sample |
| 3 | **Liquidity Gap Ladder** (`chart-liquidity`) | Expected inflows against outflows by time bucket, and the gap | 2 → 2–4 | NGN | For each bucket (0–7d, 8–30d, 31–90d, 91–180d, 181d+), an inflow column and an outflow column side by side, with the signed net gap under each. Includes an Inflows / Outflows key. Hover shows amounts. | Figures: Inflows, Outflows, Net gap. Table: Bucket, Inflows, Outflows, Gap, Cumulative. | Sample |
| 4 | **Repricing Gap** (`chart-repricing`) | Rate-sensitive assets less liabilities, by when they reprice | 2 → 2–4 | NGN | For each repricing bucket (0–1m, 1–3m, 3–6m, 6–12m, 1–5y, 5y+), a column above zero (assets reprice first) or below zero (liabilities first), with the signed gap under it. Hover also shows the cumulative gap. | Figures: Rate-sensitive assets, Rate-sensitive liabilities, Gap within 1 year (first four buckets), Total gap. Table: Bucket, Assets, Liabilities, Gap, Cumulative. | Sample |
| 5 | **Value at Risk (VaR)** (`kpi-var`) | 1-day 99% VaR across the trading desks, against its limit | 1 → 1–4 | — | Total VaR (₦1.78B = sum of desk VaR less diversification), "1 day, 99%", and a ring with the share of the ₦2.4B limit used ("74% of limit"). No trend pill. | Figures: VaR, Limit, Used, Basis. Table: Desk, VaR, Share of limit. Rows: Fixed Income, FX, Money Market, Equities, Diversification, Total. | Sample |
| 6 | **Trading P&L by Desk** (`chart-desk-pnl`) | Today, month-to-date and year-to-date P&L for each desk | 2 → 2–4 | Today | Today's total for all desks, then one row per desk (FX, Fixed Income, Money Market, Equities, Derivatives). Each row has a bar either side of zero for today, then signed Today, MTD and YTD figures. | Figures: Today, Month to date, Year to date, Best desk today. Table: Desk, Today, Month to date, Year to date. | Sample |
| 7 | **FX Net Open Position (NOP)** (`kpi-fxpos`) | Open foreign currency position against NGN | 1 → 1–4 | — | Net position in USD equivalent ($3.1M) of the USD, EUR and GBP positions, with "net long · USD equivalent" (or "net short …"). Trend "+$0.4M" is a fixed sample. | Figures: one per currency (e.g. "USD position: Long $3.2M"). Table: Currency, Position, Direction, NGN equivalent. | Sample |
| 8 | **Securities Portfolio** (`chart-securities`) | Market value held, by instrument | 2 → 2–4 | NGN | A half-donut of market value by instrument with the total in the middle ("₦1.29T · market value · 5 instruments"). The key lists each instrument (Treasury bills, FGN bonds, State bonds, Corporate bonds, Eurobonds) and its value. Hovering a key item highlights its segment. | Figures: Market value, Face value, Weighted yield, Weighted duration. Table: Instrument, Book (Amortised cost / FVOCI / FVTPL), Face value, Market value, Yield, Duration (years), Share. | Sample |
| 9 | **Maturity Profile** (`chart-maturity`) | Balances falling due, by time bucket | 2 → 2–4 | NGN | A timeline with one circle per bucket (0–30d, 31–90d, 91–180d, 181d–1y, 1y+), sized by balance, with the amount above. The largest bucket is emphasised. | Figures: Total falling due, Largest bucket. Table: Bucket, Deals, Balance, Share. | Sample |
| 10 | **DV01 Ladder** (`chart-dv01`) | Value change for a one basis point rise in rates, by tenor | 2 → 2–4 | NGN per bp | For each tenor (3m, 6m, 1y, 2y, 5y, 10y, 20y+), the value change for +1 bp as a column below zero (loses value) or above zero, with the signed amount under it. | Figures: Total DV01 (per bp), Largest bucket, +100 bp shift. Table: Tenor, DV01 (per bp), +100 bp, Share. | Sample |

### 14.2 Key Figures (10)

All key figures default to 1 column (resizable 1–4). Each shows a headline value, an optional trend pill and a note, and then one of three visuals: a trend line, mini daily columns or a ring.

| # | Card (type id) | Description (as shown) | Note | What the card shows | Expanded view | Data |
|---|---|---|---|---|---|---|
| 11 | **Transaction Volume** (`kpi-volume`) | Value of deals booked this week | — | ₦9.48B, "+12%" (favourable), "vs last week", trend line. | Figures: This week, In USD, 14-day total, Daily average. Table: Day, Volume (14 days, newest first). | Sample |
| 12 | **Pending Approvals** (`kpi-pending`) | Deals and batches waiting in a queue | — | Count of approval items with status Submitted or Pending. Items are deals, batch uploads and limit requests, plus sample settlement tasks. "+14%" (unfavourable), mini daily columns. | Figures: Waiting, Pending, Deals, Batches. Table: Reference, Product, Queue, Originating User, Submitted, Status. | Live (+ sample tasks) |
| 13 | **Unsettled Deals** (`kpi-unsettled`) | Deals past trade date, not yet settled | — | 12 (a fixed number), "−8%" (favourable), trend line. | Figures: Unsettled, Due today, Value due today. Table: Deal Ref., Counterparty, Amount. This table lists the **settlements due today**, not the 12 unsettled deals (see §23). | Sample |
| 14 | **Activated Deals** (`kpi-activated`) | Deals live on the books | — | Number of Activated deals, "+6%", a ring with their share "of N deals". | Figures: Activated, All deals, Share. Table: Deal Ref., Counterparty, Product, Start Amount, Balance, Trade Date, Status. | Sample deals |
| 15 | **Matured Deals** (`kpi-matured`) | Deals that reached maturity this month | — | Number of Matured deals, "+3%", trend line. | Figures: Matured, All deals. Table: same deal columns as above. | Sample deals |
| 16 | **Settlements Due Today** (`kpi-settlements`) | Deals settling today and their value | — | Number settling (7) and "₦… to settle today" (NGN equivalent), mini columns. No trend pill. | Figures: Settling today, Value (NGN equiv.), Largest. Table: Deal Ref., Counterparty, Amount, NGN equivalent. | Sample |
| 17 | **Limit Utilisation** (`kpi-limit`) | Share of approved counterparty, group and country limits in use | — | Used ÷ approved across all **live counterparty, group and country limits** from Configuration › Limits (in NGN). Shown as a percentage, "+5%" (unfavourable), and a ring "of approved limits". | Figures: Utilisation, Used, Approved, Over 90% (count). Table: Limit ID, Object, Type, Approved limit, Used, Available, Utilisation (most-used first). | Live (real limits) |
| 18 | **Batches in Workflow** (`kpi-batches`) | Batch uploads waiting for approval | — | Number of batch uploads still in the approval workflow, with "N deals awaiting approval" and mini columns. No trend pill. | Figures: In workflow, Deals waiting, Activated, Rejected. Table: Reference, Product, Sub-Type, Deals, Queue, Uploaded By, Status (batches in workflow only). | Live |
| 19 | **Portfolio Yield** (`kpi-yield`) | Weighted yield across the investment book | — | 17.8% weighted yield, "+0.3 pts", "weighted, vs last month", trend line. | Figures: Portfolio yield, Highest, Lowest. Table: Asset class (Treasury Bills, FGN Bonds, Commercial Paper, Placements), Yield, Weight, Contribution. | Sample |
| 20 | **Settlement Exceptions** (`kpi-transfer-exceptions`) | Transfers held by an open exception | — | Number of settlement transfers held by an exception, with "N transfers pending settlement" and mini columns. No trend pill. | Figures: Open exceptions, plus one per exception type. Table: Transfer Id, Type, Counterparty, Amount, Value Date, State, Exception. | Live (Settlement › Transfer Workbench) |

### 14.3 Charts (13)

All default to 2 columns (resizable 2–4).

| # | Card (type id) | Description (as shown) | Note | What the card shows | Expanded view | Data |
|---|---|---|---|---|---|---|
| 21 | **Volume Trend** (`chart-volume`) | Daily transaction volume over two weeks | Last 14 days | Today's volume and its % change since the first day. Below that, 14 daily columns (the peak is tagged "Peak ₦…", today is emphasised), a 3-day smoothed trend line, and dates for the first day, the middle day and "Today". Hovering a column shows the date and amount. | Figures: Today, Peak, Low, 14-day total. Table: Day, Volume, Change (day on day), newest first. | Sample |
| 22 | **Deals by Product** (`chart-product`) | Share of deals per product | — | A half-donut of deal counts for the top 6 products, with "N deals · M products" in the middle and a key (product, count). Hovering a key item highlights its segment. | Figures: Deals, Products, Largest. Table: Category, Deals, Share (all products). | Sample deals |
| 23 | **Deals by Status** (`chart-status`) | How many deals sit in each status | — | Concentric rings, one per status (up to 4), each filled to its share. The key shows status, % and count. | Figures: one per status. Table: Category, Deals, Share. | Sample deals |
| 24 | **Workflow by Queue** (`chart-queue`) | Items waiting at each approval queue | Live | Four steps, **FO Input › BO Authorizer › Internal Control › Management Sign-off**. Each shows its count, a share bar and "N% of waiting". The busiest is tagged "Busiest". The footer reads "N waiting across the queues", followed by up to two other queues as "Queue · n". | Figures: Waiting, then one per queue. Table: Reference, Product, Queue, Originating User, Submitted, Status. | Live (+ sample tasks) |
| 25 | **Deals by Tenor** (`chart-tenor`) | How long the book's deals run | — | Horizontal bars for Overnight, ≤ 30 days, 31–90 days, 91–180 days, 181–365 days and > 1 year, each with its count and share. | Figures: Deals, Most common. Table: Category, Deals, Share. | Sample |
| 26 | **Exposure by Counterparty Type** (`chart-cptype`) | Balances with banks, government, corporates and funds | — | A half-donut of Banks, Government, Corporates, Funds and Individuals, with total exposure in the middle ("exposure · 5 types") and a key with amounts. | Figures: Total exposure, Largest. Table: Category, Exposure, Share. | Sample |
| 27 | **Daily P&L** (`chart-pnl`) | Profit and loss for each of the last two weeks | Last 14 days | The 14-day total ("+₦… over 14 days"), an area showing how it built up day by day (with a zero line only if it dips below zero), the first date and "Today", and three figures underneath: **Today**, **Best · <date>** and **Worst · <date>**. | Figures: Today, 14-day total, Best day, Worst day. Table: Day, P&L (newest first). | Sample |
| 28 | **Booking Activity** (`chart-heatmap`) | When deals are booked, by weekday and hour | This week | A grid of Mon–Fri × 9:00–16:00, each cell shaded by the number of deals booked. Hovering a cell shows "<day> <hour>:00 — N deals". The footer reads "Busiest <day> <hour>:00 · N deals" with a Fewer → More scale. | Figures: Deals this week, Busiest slot, Busiest day. Table: Day, 9:00 … 16:00, Total. | Sample |
| 29 | **Batch Deals by Status** (`chart-batch-status`) | Uploaded batches in each status | Live | Status rings for batch uploads (up to 4). | Figures: one per status. Table: Category, Batches, Share. | Live |
| 30 | **Transfers by State** (`chart-transfer-states`) | Settlement transfers in each workflow state | Live | State rings for settlement transfers (up to 4 largest states). | Figures: one per state. Table: Transfer Id, Type, Counterparty, Amount, Value Date, State, Exception (all transfers). | Live (Transfer Workbench) |
| 31 | **Business Rules by Status** (`chart-rule-status`) | Business Rules in each status: live, waiting for approval, or not live yet | Live | Rings for **Live**, **Pending approval** and **Draft**. A rule with a version waiting for approval counts as Pending approval. Otherwise it is Live if it has a live version, and Draft if not. | Figures: Rules, one per status, AI-eligible. Table: Key, Rule, Domain, Status, Decisions. | Live (Configuration › Business Rules) |
| 32 | **Limits by Status** (`chart-limit-status`) | Every limit in Configuration › Limits, by status | Live | Status rings of every limit (up to 4 largest statuses). | Figures: Limits, one per status. Table: Limit ID, Type, Name, Limit, Usage, Status. | Live (real limits) |
| 33 | **Workflow Runs by Status** (`chart-run-status`) | Business Process runs running, waiting, completed or stopped | Live | Rings for Running, Waiting, Completed and Stopped. | Figures: Runs, one per status. Table: Reference, Workflow, Event, Customer / Item, Amount, Where it is now, Status. | Live (Business Process runs) |

### 14.4 Lists (8)

All default to 2 columns (resizable 2–4). List cards show at most **five** rows. The expanded view shows them all.

| # | Card (type id) | Description (as shown) | Note | What the card shows | Expanded view | Data |
|---|---|---|---|---|---|---|
| 34 | **Exposure by Currency** (`chart-currency`) | Outstanding balance per currency | — | One bar split by currency (by NGN equivalent). Under it is a column per currency with "CCY · name", its share, and "amount · N deals". | Figures: share per currency. Table: Currency, Deals, Balance, NGN equivalent, Share. | Sample deals |
| 35 | **Recent Deals** (`table-recent`) | The latest deals booked | — | The 5 latest deals by trade date. Each row shows counterparty initials, the counterparty name, "ref · product", the start amount and the status. | Figures: Deals, Latest trade. Table: Deal Ref., Counterparty, Product, Start Amount, Balance, Trade Date, Status (all deals, newest first). | Sample deals |
| 36 | **Approval Queue** (`table-workflow`) | Items waiting for a decision | Live | The first 5 waiting items. Each row is marked as a deal or a batch and shows the reference, product, queue and "n days ago". | Same as Pending Approvals (#12). | Live (+ sample tasks) |
| 37 | **Top Counterparties** (`table-counterparties`) | Largest outstanding balances by counterparty | — | One bar of the top five counterparties' share of all balances (plus "Others"), then five rows showing name, share and amount (NGN). | Figures: Counterparties, Top five share, Total balance. Table: Counterparty, Deals, Balance (NGN), Share. | Sample deals |
| 38 | **Upcoming Maturities** (`list-maturing`) | Deals falling due in the next 30 days | Next 30 days | Rows with the date (day and month), counterparty, "ref · product", amount and "today" / "tomorrow" / "in N days". Dates are relative to today. | Figures: Maturing, Value (NGN equiv.). Table: Maturity, Deal Ref., Counterparty, Product, Amount. | Sample |
| 39 | **Limit Watch** (`list-limits`) | Credit limits closest to full | — | The **five most-used** live counterparty, group and country limits from Configuration › Limits. Each row shows the object name, % used, a usage bar and "₦used of ₦limit" (NGN). Rows are banded under 75%, 75% to under 90%, and 90% and over. | Same as Limit Utilisation (#17). | Live (real limits) |
| 40 | **Recent Batches** (`list-batches`) | The latest batch uploads and their status | Live | The first 5 batch uploads. Each row shows the reference, "product · sub-type · N deals", the status and "n days ago". | Figures as Batches in Workflow (#18). The table lists **all** batches. | Live |
| 41 | **Limit Alerts** (`list-limit-alerts`) | Open warnings, stops and breaches from Breach & Alerts | Live | Up to 5 **open** alerts (any status except Resolved), highest usage first. Each row shows the alert type, usage % (2 decimals), a usage bar and "alert id · limit id · status". Rows are banded below 80%, 80–100%, and over 100%. With none open the card shows "No open limit alerts". | Figures: Open, Escalated, one per alert type (open alerts). Table: Alert ID, Time, Limit, Object, Alert type, Usage, Escalated to, Status (all alerts, including resolved). | Live (Limits › Breach & Alerts) |

### 14.5 Markets (4)

All default to 2 columns (resizable 2–4).

| # | Card (type id) | Description (as shown) | Note | What the card shows | Expanded view | Data |
|---|---|---|---|---|---|---|
| 42 | **FX Rates** (`market-fx`) | Latest foreign exchange rates | Indicative | Six tiles (the first six pairs of the app's exchange-rate data). Each tile shows the pair, the rate, the change (or "Unchanged") and a small trend line. | Figures: the first three pairs and their rates. Table: Pair, Name, Last, Change. | Sample market data |
| 43 | **Money Market Rates** (`market-money`) | Policy rate, NIBOR and the CBN standing facilities | Indicative | Tiles for MPR, NIBOR O/N, NIBOR 1M, NIBOR 3M, SDF and SLF, each with its level and change in bps (or "Unchanged"). SDF and SLF come from the app's instrument rates. | Figures: the first four rates. Table: Rate, Level, Change. | Sample |
| 44 | **USD/NGN Trend** (`market-usdngn`) | The naira against the dollar over 30 days | Last 30 days | Today's rate and its 30-day % change (favourable when the rate falls), an area chart with the **High** and **Low** marked, and dates for the first day, the middle day and "Today". It ends on the app's reference rate of 1,627.50. | Figures: Today, 30-day high, 30-day low, Change. Table: Day, USD/NGN, Change. | Sample |
| 45 | **Yield Curve** (`market-bills`) | Treasury bill and bond yields by tenor | Indicative | A curve through treasury bill and FGN bond yields ordered by maturity. Each point is labelled with its rate, and the tenor axis is worked out from today to maturity (e.g. 2M … 9Y). | Figures: Shortest, Longest. Table: Instrument, Tenor, Yield, Change (bps). | Sample market data |

**Count check:** 10 + 10 + 13 + 8 + 4 = **45**, matching the Add Card counts and CHANGES.md ("45 cards now").

---

## 15. Viewing a dashboard (preview page)

**Route:** `/configuration/dashboards/:id`. Anyone can open it.

- **Header:**
  - back arrow to the list
  - title = the dashboard name
  - subtitle "**Owner <name> · created <date · time>**"
- **Read-only toolbar:**
  - assigned teams and users (two names + "+n", or "Not assigned")
  - card count
  - **Edit dashboard**, for Admin only (§12)
- **Body:** the card grid (§13) in view mode. Each card shows its title, its header note (e.g. "Live") and an **expand** button.
- **Interactions available:**
  - **Expand** any card (§16).
  - **Hover** details on charts: amounts on columns and segments, heatmap cells, key items that highlight their segment.
- **Not available:** dashboard filters, date-range pickers, a refresh button, per-card settings, printing or export of the whole dashboard. Cards marked *Live* update by themselves when their store changes elsewhere in the same session. Sample cards don't change.
- **Last viewed:** opening the page records the current time as the dashboard's Last viewed.
- **Unknown id:** the page shows "Dashboard not found" / "This dashboard doesn't exist".

---

## 16. The expanded card view

Every card has an **Expand** button in its header. It works on the preview, in the builder and on Home. The button opens one card in a large overlay:

- **Header:**
  - the card's name and description
  - its header note (if any)
  - "**Updated <time>**": the time the overlay was opened, not a data timestamp
  - a close (×) button
- **Overview:** the card's chart drawn large. Beside it are the **headline figures** listed for each card in §14.
- **Breakdown:**
  - A table of the numbers behind the card. The heading "Breakdown" shows the row count, or "N of M" while searching.
  - **Search** ("Search the breakdown…") filters rows by any cell's text, including status values.
  - **Export** downloads a CSV of the rows currently shown. The file is named after the card (e.g. `liquidity-coverage-ratio.csv`).
  - Numbers are right-aligned, and every percentage value has a small inline bar.
  - With no rows the table shows "Nothing to show". If a search matches nothing it shows Nothing matches "<text>".
- **Closing:** **Escape**, the × button, or a click outside the panel.

---

## 17. Home › Dashboard

**Route:** `/home?tab=dashboard` (`src/components/HomeDashboards.jsx`, inside `src/pages/HomePage.jsx`).

- The Home page has a **My Work | Dashboard** switch at the top right. Choosing Dashboard sets `?tab=dashboard`. Any other value shows My Work.
- Home › Dashboard is **read-only**. It has no Edit link: dashboards are changed only in Configuration › Dashboards.
- **What it shows depends on the active role** (avatar menu › Roles):

| Active role | Behaviour |
|---|---|
| **Any role except Admin** (a team) | Shows **one** dashboard: the first dashboard (in store order, newest created first) whose **assigned teams** include this role. The bar shows the dashboard name, "N cards" and a "**for <role>**" tag. |
| **Admin** | Can see **every** dashboard. The bar shows a **dashboard picker**: the current dashboard's name with a dropdown arrow. It opens a panel with a search box ("Search dashboards or teams…") and a list of all dashboards. Each entry shows the template icon, the name and "<teams (two + "+n")> · N cards", and the current one is ticked. Choosing one switches the view. **Escape** or a click outside closes the panel. If no dashboard matches the search, the panel shows No dashboards match "<text>". If only one dashboard exists, its name shows as a plain heading with no picker. |

- **Which dashboard Admin sees first:** the first in store order, which is the most recently created, or else *Executive Overview* among the samples. The picker choice is not remembered. Leaving Home and returning shows the first dashboard again.
- **Last viewed:** the dashboard shown on Home is marked as viewed each time it is shown.
- **No dashboard for the role:** the page shows "**No dashboard for <role> yet**". Admin would also get a **+ New Dashboard** button, but in practice this only appears for Admin when no dashboards exist at all.
- **Assigned users:** Home › Dashboard looks only at **team (role)** assignment. A dashboard assigned only to a user, with no team, never appears on Home for anyone except Admin. See §23.
- The cards behave exactly as on the preview (same layout, same expand).

---

## 18. Validation and messages

All quoted text is exact from the code.

| Where | Trigger | Message / behaviour |
|---|---|---|
| Builder: Create / Save changes | Name empty or only spaces | Name box flagged as invalid. **"Give the dashboard a name."** shown under the toolbar (also as the box's tooltip), and focus moves to the name. Clears as soon as you type. |
| Builder: Create / Save changes | No cards | The **Add Card** dialog opens (no text message). |
| Builder: Create / Save changes | No team and no user assigned | The **Assign dashboard** dialog opens (no text message). |
| Assign dialog: Save assignment | Nothing ticked on either tab | **"Choose at least one team or user."** The dialog stays open. The message clears on the next tick. |
| Assign dialog | Team already on another dashboard | Row disabled. Sub-text **"Has <dashboard name>"**. Tooltip **"This team already has a dashboard"**. |
| Add Card dialog | Card already on this dashboard | Tile disabled with the tag **"Added"** and the tooltip **"Already on this dashboard"**. |
| Add Card dialog | Nothing picked | **Add card** button disabled. |
| Canvas: × on a card | Remove | Dialog **"Remove card?"** with the text **"<card name> will be removed from this dashboard. You can add it again from Add card."** Buttons **Cancel** and **Remove card**. |
| Create succeeds | — | Success card titled **"Saved successfully"** with **"<name> was created and assigned to <A, B +n>."** Buttons **View Dashboard** and **Back to Dashboards**. |
| Save changes succeeds | — | Toast **"<name> was saved"**, then back to the preview. |
| Leaving the builder with changes | Back arrow, in-app link | Dialog **"Save or discard changes?"** with **"You have unsaved changes on this dashboard. Save them, or discard them and leave."** Buttons **Keep editing**, **Discard**, and **Create** (new) or **Save changes** (edit). The save button runs the full validation. |
| Leaving the builder with changes | Closing or reloading the tab | The browser's standard "leave site?" prompt. |
| List: Export | — | Toast **"Exported N dashboards"**. |
| Tooltips | Card controls | "Expand", "Remove card", "Drag to resize". Assigned area: "Assign". |

---

## 19. Empty states

| Where | Condition | Text |
|---|---|---|
| Dashboards list | No dashboards at all | **"No dashboards yet"** |
| Dashboards list | Search/filter matches nothing | **"No matching dashboards"**: "Try a different search term or clear the filters." |
| Template page and builder | Not acting as Admin | **"Only Admin can create dashboards"**: "Switch to the Admin role from your avatar menu to create or edit one." |
| Dashboard page | Unknown id | Title **"Dashboard not found"**, message **"This dashboard doesn't exist"** |
| Builder canvas | No cards | **"Add your first card"** with **+ Add card** |
| Preview / Home canvas | No cards | **"This dashboard has no cards"** (cannot normally happen, because a saved dashboard needs at least one card) |
| Add Card dialog | Search matches nothing | No cards match "<text>" |
| Assign dialog | Search matches nothing | **"No matches"** |
| Home › Dashboard | No dashboard for the active role | **"No dashboard for <role> yet"** (+ **New Dashboard** for Admin) |
| Home picker | Search matches nothing | No dashboards match "<text>" |
| Expanded view breakdown | No rows / search matches nothing | **"Nothing to show"** / Nothing matches "<text>" |
| Limit Alerts card | No open alerts | **"No open limit alerts"** |

---

## 20. Sample dashboards shipped with the app

The app starts with six dashboards (`src/data/dashboards.js`). Each holds its template's cards at default widths. The next new dashboard gets `DB-0007`.

| ID | Name | Template | Assigned teams | Assigned users | Owner |
|---|---|---|---|---|---|
| DB-0001 | Executive Overview | Management Overview (retired) | Admin, Treasury Head | the signed-in sample user (Pamela Ogochukwu) | Pamela Ogochukwu |
| DB-0002 | Treasury Team | Treasury Desk | Trader, Treasury Dealer | — | Sarah Ojomo |
| DB-0003 | Finance Team | Liquidity & Funding | Finance | — | Grace Williams |
| DB-0004 | Financial Reports | Management Overview (retired) | Report Viewer | — | Grace Williams |
| DB-0005 | Risk & Compliance | Risk & Limits | Risk Manager, Compliance Officer, Market Risk Analyst | — | Pamela Ogochukwu |
| DB-0006 | Back Office Operations | Approvals & Workflow | Back Office, Operations, Settlements | — | Sarah Ojomo |

None of the sample dashboards uses the Treasury Analytics or Market Watch template. Roles not listed (e.g. Sales-Person, Middle Office, Auditor) start with no dashboard. If you act as one of them, Home › Dashboard shows "No dashboard for <role> yet".

---

## 21. Rules and constraints

1. Only a user **acting as Admin** can create or edit dashboards. Every other role has read-only access to the list and previews.
2. A dashboard must have a **name** (1–60 characters after trimming), **at least one card**, and **at least one team or user**. The checks run in that order on Create and on Save changes.
3. Names are **not** required to be unique.
4. Each **card type at most once** per dashboard. 45 types are available.
5. **One dashboard per team (role)**, enforced in the Assign dialog. The **Admin** role is exempt. Users are not limited.
6. The **template is fixed** at creation and only affects display. The **owner, id and date created** are set by the system and can't be edited.
7. **Card widths:** key figures 1–4 columns, other cards 2–4. Defaults are 1 and 2. Displayed widths may grow so that every row fills 4 columns.
8. **Card order** is the order saved in the builder. New cards are added at the end.
9. Nothing is stored until **Create** or **Save changes**. Leaving with unsaved changes asks first, except **Cancel** in edit mode, which discards without asking.
10. **Home › Dashboard:** a team sees exactly one dashboard (the first assigned to its role). Admin sees all of them through a picker. Home is read-only.
11. **Last viewed** is updated whenever a dashboard is opened on its own page or shown on Home. It is a single value, not per user.
12. There is **no** delete, duplicate, default-dashboard flag, description, status, approval, filters, date ranges or refresh.

---

## 22. Current limitations

- **Front end only, data in memory:**
  - Dashboards, assignments and Last viewed times live in the browser's memory. They **reset to the six samples on page reload**.
  - Only the active-role choice is remembered across reloads, in browser storage.
  - There is **no API** yet.
- **Sample figures:**
  - Most cards show fixed or generated stand-in figures (§14 "Data" column), including every Treasury Analytics card and all market rates.
  - Key-figure trend pills and most small trend lines are illustrative.
  - Deal-based cards read the fixed sample deal list, so deals booked during the session don't appear in them.
- **Live cards** read other in-memory stores of the prototype: limits, limit alerts, batch uploads, settlement transfers, business rules, Business Process runs and approval items. They reflect changes made elsewhere in the same session, but also reset on reload.
- **Single "Last viewed"** shared by everyone. There is no per-user history.
- **Single owner name** stored as text, not a user reference.
- **Permissions** come only from the "acting as" role, not from Administration › Authority.
- **No audit trail, versioning or maker–checker** for dashboards, unlike most other configuration screens.
- **Reordering requires mouse drag and drop.** Only resizing has a keyboard alternative.

---

## 23. Points to confirm

These are gaps or inconsistencies found while checking the code against DESIGN.md and CHANGES.md. The code is described above as built.

1. **Users assigned to a dashboard don't see it on Home.** The Assign dialog has a Users tab, and DESIGN.md describes assigning to "teams and/or users", but Home › Dashboard only matches **teams (roles)**. A user-only assignment has no effect outside the list, chips and export.
2. **Unsettled Deals expanded view.** The card shows a fixed 12, but its breakdown table lists the **settlements due today** (7 rows), not the unsettled deals.
3. **Cancel in edit mode** discards changes without the "Save or discard changes?" prompt that the back arrow and links show.
4. **Breadcrumb for a retired or unknown template.** `/new/management` shows "Management Overview" in the breadcrumb, and an unknown id shows "Not found", while the page itself opens Start from scratch.
5. **DESIGN.md §18F.2 template table is out of date:**
   - **Risk & Limits** has 11 cards in code (it includes **Limit Alerts**). DESIGN lists 10 without it.
   - DESIGN still uses the old names "Net FX Position" and "Liquidity Gap". The code names are "FX Net Open Position (NOP)" and "Liquidity Gap Ladder".
6. **DESIGN.md §18F.4 card table** omits **Settlement Exceptions** and **Transfers by State**, although both are in code and counted in the 45. Its category list does give the correct counts.
7. **Older dated notes** give earlier totals: "32 cards", "37 cards" and "five treasury templates". There are now 45 cards and six templates offered. An earlier note names a card "Market Risk Limits by Status". In code it is **Limits by Status**.
8. **"Updated <time>"** in the expanded view is the time the overlay was opened, not when the data was refreshed.
9. **No delete or duplicate.** Neither DESIGN.md nor the code has a way to remove or copy a dashboard. Confirm whether these are wanted.
