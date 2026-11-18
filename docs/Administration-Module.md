# Egora — Administration Module

Functional description of the Administration module of the Egora treasury management web application, as currently built (front end, React + Vite). Written for business analysts, QA engineers and developers who have not seen the application.

Status of this document: describes the behaviour of the code on 18 Nov 2026. Where the code is unclear or differs from the design notes, this is called out explicitly rather than guessed.

---

## Contents

1. [Overview](#1-overview)
2. [Key terms](#2-key-terms)
3. [Menu and routes](#3-menu-and-routes)
4. [How changes are saved: staging and approval](#4-how-changes-are-saved-staging-and-approval)
5. [Who can do what (access switches)](#5-who-can-do-what-access-switches)
6. [Patterns shared by every screen](#6-patterns-shared-by-every-screen)
7. [Authority](#7-authority)
8. [Roles](#8-roles)
9. [Users](#9-users)
10. [Teams](#10-teams)
11. [Person profile panel](#11-person-profile-panel)
12. [Security Policy and two-step sign-in](#12-security-policy-and-two-step-sign-in)
13. [Audits](#13-audits)
14. [Book Authority and Workflow Authority (hidden pages)](#14-book-authority-and-workflow-authority-hidden-pages)
15. [Statuses and messages](#15-statuses-and-messages)
16. [Business rules and constraints](#16-business-rules-and-constraints)
17. [Current limitations](#17-current-limitations)
18. [Points to confirm (unclear or inconsistent)](#18-points-to-confirm-unclear-or-inconsistent)

---

## 1. Overview

Administration controls **who can use Egora and what they are allowed to do**. In it an administrator:

- browses the central, read-only catalogue of **authorities** (the pages and functions a role can be given access to);
- creates and maintains **roles**, decides which authorities (with which privileges) and which trading books each role has;
- creates and maintains **users**, gives them roles, activates, deactivates, blocks, unblocks and retires them;
- groups users into **teams** with an `@alias`;
- sets the application-wide **Security Policy** (sign-in limits, password rules, two-factor sign-in);
- reviews the **audit log** of approved changes made anywhere in Egora.

Changes to roles, role authorities, users and the security policy follow a two-step save: each form only *stages* a change, then the administrator submits all staged changes together for approval by a second administrator (maker–checker). Some areas (trading-book access, teams) behave differently; this is described per screen.

---

## 2. Key terms

| Term | Meaning in Egora |
|---|---|
| **Authority** | One entry in the central catalogue of things a role can be given access to — usually a menu page (for example `sidebar.deal`, "Deal") or a Static Data table (for example `staticdata.tradingbooks`). Identified by a **code**. Read-only: authorities cannot be created, edited or deleted in the app. |
| **Operational privilege** | What a role may do on an authority. There are 13: `VIEW, CREATE, MODIFY, APPROVE, OPEN, DELETE, UPLOAD, UPDATE, PROCESS, DOWNLOAD, ACTIVATE, DEACTIVATE, START`. A role holds an authority together with one or more privileges on it. |
| **System role** (role) | A named group of authorities and trading books. Users hold one or more roles. Identified internally by an id such as `SR-0001`; users and grants refer to that id, so renaming a role keeps every link. |
| **Built-in Admin role** | Role `SR-0001` "Admin". Always present; cannot be renamed or recycled. |
| **User** | A person who can sign in to Egora. Identified internally by an id such as `USR-0001` and by a unique **username**. |
| **Team** | A named group of users with an `@alias` (for example `@trading-team`), intended for mentioning or assigning a whole group at once. |
| **Staging / staged change** | A change saved locally but **not yet submitted**. It has no effect. Staged changes are listed in the *staged changes bar* until they are submitted ("Save all") or discarded. |
| **Maker–checker / four-eyes** | A control where the person who makes a change (the maker) cannot be the person who approves it (the checker). A second administrator must approve. |
| **Pending approval** | A change that has been submitted and is waiting for a second administrator. The record keeps its old values until approval. |
| **Approval banner** | The notice shown at the top of a record's view page while a change is pending (with Approve / Reject) or after it was rejected (with the reason). |
| **Version** | A counter on each role, user, role-authority set and policy record. It moves on with every approved change and is used to detect conflicting edits. |
| **Recycle** | The app's word for removing a role or user. The record is **retired**, not deleted: it disappears from lists but is kept for audit. For teams, Recycle actually removes the team (see §10). |
| **Retired** | The state of a recycled role or user. A retired user cannot sign in, and their username can never be reused. |
| **Blocked** | A user state in which sign-in is refused until an administrator resets the account. Set automatically (too many failed sign-ins, dormancy) or by hand. |
| **Dormancy** | No sign-in for longer than the allowed number of days; a dormant account is blocked at its next sign-in attempt. |
| **Proxy user** | Another user who may act for a user between two dates. Stored on the user record (see §9.4). |
| **Processing organisation** | A legal entity with the "Processing Org" role that the user works for. Stored on the user record (see §9.4). |
| **Trading book** | A book that deals are booked into (maintained in Static Data). Roles are given access to books with *View* or *View + Trade*. |
| **Audit row** | One row in the audit log: one field of one object changed by one user at one time (UTC). |

---

## 3. Menu and routes

The Administration entry in the left-hand menu contains, in this order:

| Menu label | Route | Page title | Nature |
|---|---|---|---|
| Authority | `/administration/authorities` | Authority | Read-only catalogue |
| Roles | `/administration/system-roles` | System Roles | Maintained, staged + approval |
| Users | `/administration/users` | System Users | Maintained, staged + approval |
| Teams | `/administration/teams` | Teams | Maintained, applied immediately (new) |
| Security Policy | `/administration/policies` | Security Policy | Single record, staged + approval |
| Audits | `/administration/manage-audit-trail` | Manage Audit | Read-only log |

Full route list:

| Route | Shows |
|---|---|
| `/administration` | Redirects to Roles |
| `/administration/authorities` · `/:code` | Authority list · authority view |
| `/administration/system-roles` | Roles list |
| `/administration/system-roles/new` | Create System Role form |
| `/administration/system-roles/:id` | Role view |
| `/administration/system-roles/:id/edit` | Role view, opened directly in edit mode |
| `/administration/system-roles/:id/configure` | Role view, opened directly in Configure › Authority |
| `/administration/system-roles/:id/books` | Role view, opened directly in Configure › Books |
| `/administration/system-role-authorities…` | Old addresses; redirect to Roles or to the matching role |
| `/administration/users` | Users list |
| `/administration/users/new` | Add User form |
| `/administration/users/:id` | User view (`?reset=1` opens the Reset User Account dialog for a blocked user) |
| `/administration/users/:id/edit` | User view, opened directly in edit mode |
| `/administration/teams` | Teams list (`?new=1` opens the New Team pop-up) |
| `/administration/teams/:id` | Team view (`?edit=1` opens it in edit mode) |
| `/administration/policies` | Security Policy form |
| `/administration/manage-audit-trail` · `/:id` | Audit list · audit record view |
| `/administration/book-authority` · `/:id` · `/:id/configure` | Book Authority (hidden from the menu, see §14) |
| `/administration/workflow-authority` · `/:id` · `/:id/configure` | Workflow Authority (hidden from the menu, see §14) |
| `/login` · `/login/verify` | Two-step sign-in (governed by the Security Policy, see §12.6) |
| Any other `/administration/...` address | In-app "Page not found" screen (the user stays signed in) |

**Hidden pages.** *Book Authority* and *Workflow Authority* are still routed and working but are not in the menu and nothing links to them. Trading-book access for a role is now set from **Roles › (role) › Configure › Books**, which edits the same data as Book Authority.

---

## 4. How changes are saved: staging and approval

This section applies to **roles, role authorities, users and the security policy**. Exceptions are listed in §4.6.

### 4.1 The flow

1. The administrator makes a change on a form (create, edit, configure, activate, block, recycle, …) and confirms it with the form's own button (Save / Submit / the dialog's confirm button).
2. The change is **staged**. Nothing takes effect. A toast confirms it (for example *"Changes to “Trader” staged"*).
3. The **staged changes bar** appears at the top of every Administration page that shows it (Roles, Users, Authority, Security Policy, Audits, and their view pages). It lists every staged change.
4. The administrator presses **Save all for approval** in the bar.
5. All staged changes are validated together and conflict-checked. If anything fails, **nothing** is saved and the problems are listed in the bar under *"Nothing was saved."*
6. If everything passes, every change is **submitted for approval** at once. Toast: *"N change(s) submitted for approval"*. The bar empties. The affected records now show **Pending approval**.
7. A **different administrator** opens the record and uses **Approve** or **Reject** in the approval banner. Reject requires a reason.
8. On approval the change takes effect, the record's version moves on, an entry is added to the record's activity, and the field changes are written to the **audit log** (§13).

### 4.2 The staged changes bar

Shown only when at least one change is staged.

| Element | Behaviour |
|---|---|
| Title | *"N staged change(s) — not saved yet"* with the line *"Nothing takes effect until you save all and a second administrator approves."* |
| List | One line per staged change, with an **Undo** button that drops just that change. |
| Discard all | Asks *"Discard all staged changes?"* — *"The N staged change(s) will be thrown away. Nothing has been saved yet."* — confirm button *Discard all*. Toast: *"Staged changes discarded"*. |
| Save all for approval | Runs validation, conflict check and submission (§4.3). |
| Errors | Shown under the list, headed *"Nothing was saved."* |

Line labels used in the list:

| Change | Label |
|---|---|
| New role | `Create role “Name”` or `Create role “Name” (copy of “Source”)` |
| Role edit | `Edit role “Name”` |
| Role recycle | `Recycle role “Name”` |
| Role authorities | `Configure authority for “Name”` |
| New user | `Add user username` |
| User edit / activate / deactivate / block / recycle | `Edit user …`, `Activate user …`, `Deactivate user …`, `Block user …`, `Recycle user …` |
| User reset | `Reset user account username` (with ` (new password)` when the password is also reset) |
| Security Policy | `Change the policies` |

Rules of staging:

- There is **at most one staged change per record**. Staging again on the same record merges the new values into the existing staged change (for example, two edits of the same user become one).
- A new record that exists only as a staged create has a temporary id (`STG-1`, `STG-2`, …) and can be opened and edited like a saved one; editing it updates the staged create. Recycling it simply removes it from the staged list.
- Undoing a staged new role also removes the authorities staged with it (as happens with Save as New).
- After Save all, a page that was showing a staged record automatically follows it to its new saved id.

### 4.3 What "Save all" does

1. **Validates** every staged change against the current data (see messages below).
2. **Conflict-checks** each change against the record it was based on: each staged change remembers the record's version at staging time. If the record has since been changed by someone else, or is already waiting for approval, the change is refused.
3. **Applies all or none**, in the fixed order *roles → users → role authorities → policies*, so that a copied role exists before its authorities are written.
4. Submits each change for approval (four-eyes switched on). If four-eyes were switched off (§5), the changes would take effect immediately instead and the toast would read *"N change(s) saved"*.

Save all error messages (each prefixed by the change's label where shown):

| Situation | Message |
|---|---|
| Recycling the Admin role | `The built-in Admin role can’t be recycled.` |
| Recycling a role users still hold | `“Role” can’t be recycled while users hold it (user1, user2). Move them first in Users.` |
| Role name or comment invalid | `<label>: <name or comment message>` (messages in §8.2) |
| New user's username clashes (including retired usernames) | `<label>: the username is taken.` |
| Email clashes with another user or another staged user | `<label>: another user already has this email address.` |
| A chosen role was recycled meanwhile | `<label>: one of the roles no longer exists.` |
| IP missing while "Enforce IP address by user" is on | `<label>: an IP address is required (Enforce IP address by user is on).` |
| Role for staged authorities no longer exists | `<label>: the role no longer exists.` |
| Policy values invalid | `Policies: <first validation message>` |
| Record deleted meanwhile | `<label>: the record no longer exists.` |
| Conflict | `“Name” was changed by another administrator after you started editing it. Your changes were not saved. Reload and try again.` (for users the username is used; for the policy: `The policies were changed by another administrator after you started editing them. …`) |

### 4.4 Approving and rejecting (approval banner)

The banner appears on the record's view page (and on the Security Policy page).

| Situation | Banner title | Content and buttons |
|---|---|---|
| New record pending | `New <subject> pending approval` | *"Submitted by X on <date time>. It can’t be used until a second user approves it."* |
| Edit pending | `Changes pending approval` (or a specific label, e.g. `Authority changes pending approval`, `Book changes pending approval`) | Submitted by / on, plus the list of changed fields as *Field: old → new*. |
| Recycle pending | `Recycle pending approval` | Submitted by / on, plus an explanatory note (for roles: *"The role will be recycled: retired and kept for audit, and hidden from the roles list."*; for users: *"Once approved, the user is recycled: they can no longer sign in and won’t appear in user lists."*). |
| Viewer is the maker | — | Instead of buttons: *"You can’t approve your own change"* and *"Waiting for another user to approve."* |
| Viewer is not the maker | — | **Reject** and **Approve** buttons. |
| Rejected | `Rejected` | *"X rejected this on <date time>: “reason”"*, with **Edit and resubmit** when editing is allowed. |

- **Reject** opens a dialog *"Reject <what> for <name>?"* — *"Tell the maker why, so they can fix it and resubmit."* — with a required **Reason**; the Reject button stays disabled until a reason is typed.
- Toasts: approve → *"“Name” approved"*, *"Changes to “Name” approved"*, or *"“Name” recycled"*; reject → *"<What> for “Name” rejected"*.
- Effect of rejection: a rejected **new** record gets status *Rejected* (it can be edited and resubmitted; resubmitting puts it back to Pending approval as a new record). A rejected **edit or recycle** returns the record to the status it had before.
- Approvals for Administration records are done **from the record's banner**. They do not appear in Home › My Work in the current build.

### 4.5 Leaving Administration with staged changes

While anything is staged:

- Clicking a link that leads **outside** Administration opens *"Save your staged changes?"* — *"You have N staged change(s) in Administration that haven’t been saved."* — with **Cancel**, **Discard** (discard all, then go) and **Save all for approval** (run Save all, then go; if Save all fails, the errors are listed in the dialog and the user stays).
- Closing or reloading the browser tab triggers the browser's own "leave site?" warning.
- Moving between Administration pages is free; the staged list is kept.

### 4.6 What does not use staging

| Area | How it saves |
|---|---|
| Roles › Configure › **Books** | Save sends the change **straight for approval** (no staged bar). Approved from the *Book changes* banner on the role. |
| Book Authority / Workflow Authority (hidden pages) | *Submit for approval* sends straight for approval. |
| **Teams** | Every change (create, edit, add/remove member, recycle) takes effect **immediately**, with no staging, no approval and no audit row. |

---

## 5. Who can do what (access switches)

Access in the current build is controlled by global switches in `src/data/adminAccess.js`. They are **client-side conveniences, not security**; the server must repeat every check.

| Switch | Current value | Effect |
|---|---|---|
| `CAN_VIEW_AUTHORITIES` | on | Allows Administration to open at all. When off, every Administration page shows *"You don’t have access"* — *"Ask an administrator to give one of your roles access to this page."* |
| `CAN_MODIFY_AUTHORITIES` | on | Allows create / edit / configure / recycle / stage on roles, users and policy. When off, those buttons are disabled with the tooltip *"You don’t have permission to change Administration records."*; the Create System Role page shows *"Read-only"*; the policy form is read-only. (Teams do not check this switch.) |
| `CAN_VIEW_AUDIT_TRAIL` | on | Allows Audits to open. When off, Audits shows the "You don’t have access" lock. |
| `FOUR_EYES_ENABLED` | on | Save all submits for approval. When off, Save all applies changes immediately. |
| `ENFORCE_SIDEBAR_AUTHORITIES` | off | When on, the menu would show only pages the signed-in user's roles hold authority for. |

Other fixed rules on who can do what:

- **The maker cannot approve their own change** (compared by the submitter's name).
- **An administrator cannot change their own system roles** (the roles field is locked on their own user record, with the note *"You can’t change your own authority settings. Another administrator has to change your system roles."*).
- **An administrator cannot deactivate, block or recycle their own account**: *"You can’t do this to your own account."*
- **At least one active user must keep the Admin role**: the last active Admin cannot be deactivated, blocked or recycled — *"At least one active user must keep the Admin role."*
- The signed-in administrator in the prototype is the sample user *pamela.ogochukwu* (Pamela Ogochukwu, Admin role).
- Role privileges (the authorities and privileges described in §8) are **not yet used to gate** buttons or pages elsewhere in the app; helper functions exist for that but nothing calls them.

---

## 6. Patterns shared by every screen

**List pages** have: a page header with the main action button; the staged changes bar (where relevant); a toolbar with a search box, filter drop-downs and a Clear control; a count line (*"N roles"* or *"N of M roles"* when filtered); a paged, sortable table; a row actions menu (⋮) as the last column. Clicking a row opens the record's view page. Empty tables show an explanatory empty state (for example *"No matching roles — Try a different name, or clear the filters."*).

**View pages** use a list-and-record layout: a searchable list of all records of that kind **on the left** (clicking one switches record without going back), and the selected record **on the right**. The right side runs, top to bottom: banners (approval, staged, blocked, …) → a header card (id/tag, name, subtitle, status) → summary figures → section cards with the record's fields → a **Recycle** section at the bottom. A **"+"** next to the page title opens the create form in place.

**Edit happens in place.** Pressing **Edit** on a view page swaps the record's sections for the form on the same page; the header buttons become **Cancel | Save**. There is no separate edit page (the `/edit` addresses simply open the view page already in edit mode).

**Activity panel.** View pages have an Activity button in the header that opens a side panel listing who did what and when (created, submitted, approved, rejected, edited with old → new values). The panel has a search box and lets the reader post a **comment** (with @mentions of people) or send an **email** about the record. On most records the panel also shows a few generated sample comments/emails so the feed looks realistic (sample data). Author names in the panel open the person profile panel (§11).

**Create forms** (Create System Role, Add User) have a layout toggle (one column or two columns) and a footer with **Cancel**, **Save as draft** and **Submit**. *Save as draft* and *Submit* stay disabled until the form is valid. *Save as draft* keeps the typed values in memory and re-opens them the next time the same form is opened (*"Draft saved. It opens again the next time you come back to this form."*, then *"Draft restored"*). As a testing convenience, a create form opened at its `/new` address is pre-filled with sample values after a moment, and pressing **Tab** once fills any empty field.

**Unsaved changes.** Leaving a form with edits asks to **Keep editing**, **Discard**, or save (button label varies per form). Cancel on a dirty in-place edit asks *"Discard changes?"*.

**Dates** in tables and summary cards are shown as dd/mm/yyyy; activity times as date and time; audit times as `YYYY-MM-DD HH:MM:SS` UTC.

---

## 7. Authority

**Purpose.** The central, read-only catalogue of authorities that roles can be given. The same list feeds *Roles › Configure › Authority*, so the two can never disagree. There is no create, edit or delete.

### 7.1 How the catalogue is built

Built automatically when the app loads, in this order:

1. A fixed **reference list** with exact codes and spellings (kept for compatibility): `sidebar.generalservice`, `sidebar.workflow`, `sidebar.deal`, `sidebar.marketrisk`, `sidebar.dashboard`, `sidebar.auxilliaryservice`, `sidebar.message`, `sidebar.utility`, `sidebar.report`, `sidebar.analytic`, `generalservice.reference.reference` (Reference Number Scheme), `generalservice.rate.marginrate`, `generalservice.rate.indexrate`, `generalservice.rate.exchangerate`, `sidebar.updates`, `sidebar.resources`, `sidebar.feedback`, `sidebar.community`, `sidebar.events`, `sidebar.partners`, `sidebar.jobs`, `sidebar.subscriptions`, `sidebar.notifications`, `sidebar.integrations`.
2. **Every other page in the menu**, coded `sidebar.<page name without spaces>` (for example Teams becomes `sidebar.teams`). A menu entry with its own sub-pages (for example Products, Business Rules, Configuration › Limits) counts as **one** authority. Two pages keep historic codes: Authority = `sidebar.authorities`, Security Policy = `sidebar.policies`.
3. **Every Static Data table**, coded `staticdata.<table>` (for example `staticdata.tradingbooks`).

Consequences: adding a page to the menu adds an authority automatically; the total therefore changes as the app grows. Each authority has a **Module** (`Sidebar`, `generalservice` or `Static Data`), a **Description** that is simply its name in lower case (the reference spelling is kept, e.g. "auxilliary service"), and offers all **13 privileges**.

### 7.2 Authority list

| Item | Detail |
|---|---|
| Header | "Authority" — *View and manage system authorities across Egora modules.* |
| Search | Code, name, description or module (*"Search code, name, description or module…"*) |
| Filters | **Module** (All, Sidebar, generalservice, Static Data); **Authority Name** (All + every name) |
| Columns | S/N · Code (link) · Name · Description · Module · ⋮ |
| Row actions | View |
| Paging | 12 per page, sortable; default order is the catalogue order |
| Empty states | *"No authorities found"* / *"No matching authorities — Try a different code, name or module, or clear the filters."* |

### 7.3 Authority view

- Left: searchable list of authorities (name + code).
- Header card: code (tag), name, description.
- Summary figures: **Module**, **Operational privileges** (13).
- **Authority Information**: Code, Name, Description, Module.
- **Operational Privileges (13)**: the list of privileges offered.
- **System Roles (N)**: the live roles holding this authority under their **approved** configuration — System Role (link), Users (count), Privileges Given (*"All privileges"* when all 13). Empty: *"No role holds this authority — Give it to a role from that role’s Configure › Authority."*
- Activity panel: no change history of its own (the catalogue has none); comments and emails can be posted.
- No Created / Last updated figures (the catalogue carries no dates yet).
- Unknown code: *"Authority not found — There’s no authority with this code. Go back to the list to pick another."*

---

## 8. Roles

**Purpose.** Maintain system roles: their name and comment, the authorities (with privileges) they hold, and the trading books they may use.

Sample data: 22 roles (Admin, Treasury Head, Trader, Treasury Dealer, Sales-Person, Back Office, Middle Office, Risk Manager, Auditor, Compliance Officer, Operations, Settlements, Finance, Static Data Maintainer, Report Viewer, Credit Officer, IT Support, Product Controller, Relationship Manager, Approver, Market Risk Analyst, Read Only). One of them (Report Viewer) has a comment change pending approval by another administrator, so approval can be tried.

### 8.1 Roles list (`/administration/system-roles`)

| Item | Detail |
|---|---|
| Header | "System Roles", button **Create System Role** |
| Staged bar | Shown above the table |
| Search | Role name |
| Filter | **Status**: All, Active, Staged, Staged for removal, Pending approval, Rejected |
| Columns | Role Name (link; Admin carries a *Built-in* tag) · Users (count of live users holding it) · Authorities (count of approved authorities) · Last Updated · Created Date · Status · ⋮ |
| Rows shown | Saved, non-recycled roles plus staged new roles |
| Paging | 10 per page, sortable |
| Row actions | View Details · Edit · Configure Authority · Configure Books · Save as New · Recycle |

Each row action is disabled, with the reason as a tooltip, when it is not allowed:

| Action | Disabled when (message) |
|---|---|
| Edit | No modify access; role pending approval (*"A change is waiting for approval"*); role staged for recycle (*"Staged for recycle — undo it in the staged changes bar first."*) |
| Configure Authority | As Edit, plus: role not saved yet (*"Save the role first, then configure it."*); its authorities pending approval |
| Configure Books | No modify access; role not saved yet; a book change pending (*"A book change for this role is waiting for approval."*); role staged for recycle |
| Save as New | No modify access; role not saved yet (*"Save this role first, then copy it."*) |
| Recycle | No modify access; built-in Admin (*"The built-in Admin role can’t be recycled."*); not saved yet (*"Not saved yet — use Undo in the staged changes bar instead."*); already staged (*"Already staged for recycle."*); pending approval |

### 8.2 Create System Role (`/administration/system-roles/new`)

Steps:

1. Roles → **Create System Role** (or "+" beside the title on a role's view page).
2. Enter **Name** and optionally **Comment**.
3. Press **Submit** (enabled only when valid). The role is staged with *Assign = No*. Toast: *"“Name” staged — save all to submit it for approval"*. The page returns to the list, where the role appears with status *Staged*.
4. **Save all for approval** in the staged bar → status *Pending approval*.
5. A second administrator approves on the role's view page → *Active*.
6. Authorities and books are configured **after** the role is saved (§8.5, §8.6).

Fields (section "Role Information"):

| Field | Type | Required | Rules / validation | Notes |
|---|---|---|---|---|
| Name | Text | Yes | 3–50 characters after trimming; letters, digits, spaces, hyphens, underscores only; unique among live roles **and** staged roles, case-insensitive | Messages: *"Enter a role name."*, *"Use 3 to 50 characters."*, *"Use letters, numbers, spaces, hyphens and underscores only."*, *"A role named “X” already exists."* |
| Comment | Multi-line text | No | Up to 255 characters; a counter shows `n/255` | Message: *"Keep the comment to 255 characters or fewer."* |

Not on the form: **Assign** (a stored Yes/No flag; new roles get No, copies keep the source's value). Its business meaning is not defined in the code and nothing else uses it (see §18).

Errors show once a field has been left (blur) or after a submit attempt. Cancel with edits asks *"Discard changes?"* — *"This new role hasn’t been staged yet. Save it, or discard it and leave."*

### 8.3 Role view (`/administration/system-roles/:id`)

Layout: roles list on the left (name, "N users", "· Staged" for staged roles), the role on the right.

Header buttons: **Edit** and **Configure ▾** (menu with **Authority** and **Books**, each disabled with its own reason; the whole button is disabled when both are blocked).

Banners (shown when relevant):

| Banner | When |
|---|---|
| Approval banner for the role | Role change pending or rejected |
| Approval banner "Authority changes" | Role's authority set pending or rejected |
| Approval banner "Book changes" | Role's book access pending or rejected |
| *Staged — not saved yet* | The role is a staged new role (*"This new role exists only in your staged changes. Save all to submit it for approval; it can be configured once it’s saved."*, prefixed with *"A copy of “X”."* for copies) |
| *Staged — not saved yet* | An edit is staged; lists *Field: old → new* |
| *Authorities staged* | Authority configuration staged: *"N added · N changed · N removed — not saved yet. Save all to submit them for approval."* (for a staged copy: *"N authorities copied from “X” are staged with this role."*) |
| *Staged for removal* | Recycle staged: *"This role will be recycled once you save all and a second administrator approves. Undo it in the staged changes bar to keep it."* |

Body:

| Part | Content |
|---|---|
| Header card | Role id (tag), name, "System role" or "Built-in system role", status |
| Summary figures | Users · Authorities · Created · Last updated |
| Role Information | Name · Assign (Yes/No) · Comment · Authority Information ("N authorities assigned") |
| Assigned Authorities | Approved authorities only: Authority Code (link to the authority) · Authority Name · Category (module) · Operational Privileges. Empty: *"No authorities configured"* |
| Activated Trading Books | Books the role may use (approved): Book ID (link) · Book Name · Currency. Empty: *"No trading books — Users with only this role can’t see any trading book."* |
| Users | Names of users holding the role, each linking to the user. Empty: *"No users hold this role."* Membership is changed from Users, not here. |
| Activity (panel) | Role history plus authority changes and book changes made after set-up (prefixed "Authorities — …" / "Trading books — …") |
| Recycle this role | *"Retires the role and keeps it for audit. Like any change, it’s staged and needs approval."* — button **Recycle role** |

A recycled role opened by its address shows *"Role recycled — “X” was recycled. It’s kept for audit but no longer listed."*; an unknown id shows *"Role not found"*.

### 8.4 Edit role (in place)

1. Role view → **Edit** (or row menu Edit).
2. Name and Comment become editable (same rules as §8.2). The built-in Admin role's name is read-only (*"The built-in Admin role can’t be renamed."*).
3. **Save**:
   - no change → toast *"No changes to stage"*;
   - values changed back to the saved ones while an edit was staged → the staged edit is removed (*"Back to the saved values — the staged edit was removed"*);
   - otherwise the edit is staged (*"Changes to “Name” staged"*).
4. Save all for approval → second administrator approves.

**Cancel** with edits asks *"Discard changes?"* — *"Your edits to this role haven’t been staged. They’ll be thrown away."*

### 8.5 Configure › Authority (in place)

Purpose: decide which authorities the role holds and with which privileges.

Layout: the role's header card stays at the top; below it a table of **every authority in the catalogue**.

| Item | Detail |
|---|---|
| Search | Code or name |
| Filters | **Category** (Sidebar, generalservice, Static Data); **Access** (Enabled / Disabled); **Configuration** (Configured / Unconfigured) |
| Count line | *"N authorities · N enabled"* |
| Columns | Authority Code · Authority Name · Category · **Access** (on/off switch) · **Configuration** ("N privileges" button, or "Not configured") |
| Paging | 25 per page |

Steps:

1. Role view → **Configure ▾ › Authority**. The table starts from the staged configuration if one exists, otherwise from the approved one.
2. Switch an authority **on** → the **Operational Privileges** dialog opens (title, authority name and code). It lists **ALL** plus the 13 privileges as checkboxes. **Save** is disabled until at least one is ticked (*"Tick at least one privilege"*). **Cancel** leaves the switch off — nothing is assigned.
3. To change privileges on an enabled authority, press its **N privileges** button; the same dialog opens with the current ticks.
4. Switch an authority **off** to remove it and all its privileges (switching it on again starts from nothing).
5. While there are unsaved edits a notice reads *"Not staged yet — N added · N changed · N removed"* — *"Save to stage this configuration, or Cancel to drop it."*
6. Header **Save** stages the whole new list of grants:
   - nothing changed → *"No changes to stage"*;
   - changed back to the approved list while a change was staged → staged change removed (*"Back to the saved authorities — the staged change was removed"*);
   - otherwise → *"Authorities for “Name” staged"*.
7. Save all for approval → a second administrator approves from the *Authority changes* banner. On approval one audit row is written per authority changed (object type *Role Authorities*, field = authority code, old/new = the privilege lists).

Cancel with edits: *"Your authority changes haven’t been staged. They’ll be thrown away."*

Hidden data kept untouched: some sample roles carry "wildcard" grants (all pages / any page) and deal "function" permissions. These are not shown anywhere and are never changed by this screen; Save as New copies them.

### 8.6 Configure › Books (in place)

Purpose: decide which trading books the role may use. It edits the same record as the hidden Book Authority page (§14.1).

| Item | Detail |
|---|---|
| Heading | "Configure Trading Books" |
| Search | Book ID or name |
| Filter | **Access**: On / Off |
| Count line | *"N books · N on"* |
| Columns | Book ID · Book Name · Currency · **Activate** (switch with On/Off) |
| Paging | 25 per page |

Rules:

- A book the role already has keeps its existing access level (*View* or *View + Trade*).
- A book newly switched on gets **View + Trade**.
- Switching a book off removes it.
- While there are unsaved edits: *"Not saved yet — N books changed"*.

Steps: Role view → **Configure ▾ › Books** → switch books → header **Save**. This is **not staged**: it goes **straight for approval** (*"Book access for “Name” submitted for approval"*, or *"No changes to submit"*). A second administrator approves from the *Book changes* banner. Approved changes are audited (object type *Book Authority*, one row per book).

Cancel with edits: *"Your book changes haven’t been submitted. They’ll be thrown away."* A user whose roles have no books cannot see any trading book; a role created in the app starts with no books.

### 8.7 Save as New (copy a role)

1. Row menu → **Save as New**.
2. Dialog *"Save “X” as new"* — *"The copy gets this role’s comment, Assign setting and authorities. Users are never copied."*
3. Enter **New role name** (required; same rules as Name but up to **60** characters).
4. **Save** → a new role is staged together with a staged copy of the source's authorities. Toast: *"“New” staged as a copy of “X”"*.
5. Save all for approval → approval. (Trading books are not copied.)

### 8.8 Recycle a role

1. Row menu **Recycle** or the **Recycle role** button at the bottom of the view.
2. If users hold the role, a dialog *"Can’t recycle “X”"* explains *"N users hold this role. Move them to another role first in Users, then recycle it."*, lists the users (links) and offers **Open Users** / **Close**.
3. Otherwise confirm *"Recycle “X”?"* — *"The role will be retired and kept for audit. This is staged — it takes effect once you save all and a second administrator approves."*
4. Toast *"Recycling “X” staged"*; status *Staged for removal*.
5. Save all (re-checks that no user holds it) → *Pending approval* → approval → the role is retired and disappears from lists.

### 8.9 Role statuses

| Status | Meaning |
|---|---|
| Active | Saved and approved; usable. |
| Staged | New role or edit/authority change staged, not yet submitted. |
| Staged for removal | Recycle staged, not yet submitted. |
| Pending approval | Submitted change (to the role or its authority set) waiting for a second administrator. |
| Rejected | A submitted new role was rejected; can be edited and resubmitted. |
| Retired | Recycled; hidden from lists, kept for audit. |

Only live roles that are not *Rejected* and not a pending *new* role can be picked on a user. A role whose edit is pending can still be picked.

---

## 9. Users

**Purpose.** Maintain the people who can sign in: their personal and login details, their roles, their account state, and settings such as the sign-in IP.

Sample data: 48 users; one new user (Grace Williams) is pending approval by another administrator; two users are Inactive; two users have a proxy set.

### 9.1 Users list (`/administration/users`)

| Item | Detail |
|---|---|
| Header | "System Users" with the total count; button **New User** |
| Staged bar | Shown above the table |
| Search | Username, full name or email |
| Filters | **System role** (live roles); **Status** (Active, Inactive, Blocked, Staged, Staged for retirement, Pending approval, Rejected); **Branch** |
| Columns | S/N · Username (link to the user) · Full Name (opens the person profile panel, §11) · Email Address · Role (first role, then "+N"; all roles in the tooltip) · Created Date · Status · ⋮ |
| Rows shown | Saved non-retired users plus staged new users, with staged edits shown over the saved values; inactive users are shown dimmed |
| Paging | 10 per page, sortable |

Row actions (each disabled with a reason when not allowed):

| Action | Disabled when |
|---|---|
| View Details | Never |
| Edit User | No modify access; user retired (*"This user has been recycled."*); change pending (*"A change is waiting for approval"*); retirement staged (*"This user is staged for retirement. Undo it in the staged changes first."*) |
| Activate / Deactivate | As Edit; for Deactivate also own account or last active Admin |
| Save as New | No modify access |
| Block User (active users) / Reset User Account (blocked users) | Block: as Edit, plus *"Only an active user can be blocked (this one is inactive)."*, own account, last active Admin. Reset: as Edit. |
| Recycle User | No modify access; retired; pending; already staged (*"Already staged for retirement."*); own account; last active Admin |

### 9.2 Add User (`/administration/users/new`)

Steps:

1. Users → **New User** (or "+" beside the title on a user's view page).
2. Fill in the three sections (below). New users start with the default processing organisation and the password defaults of the Security Policy.
3. **Submit** (enabled only when valid) → the user is staged (*"username staged — use Save all to submit it for approval"*) and appears in the list as *Staged*.
4. **Save all for approval** → *Pending approval*. The user cannot sign in yet (*"This account is waiting for approval."*).
5. A second administrator approves on the user's view page → *Active*. The password the administrator typed becomes the user's password, and the password-reset clock starts.

Leaving with edits: *"You have unsaved changes on this page. Submit them (the new user is staged), or discard them and leave."*

**Personal Info**

| Field | Type | Required | Rules / validation | Notes |
|---|---|---|---|---|
| Picture | Image upload | No | PNG, JPG or WebP; 2 MB or less. Messages: *"Use a PNG, JPG or WebP image."*, *"Use an image of 2 MB or less."* | Buttons *Upload picture* / *Change picture* and *Remove*. Until a picture is set, initials are shown. Stored with the user and staged with the other changes; shown in change lists as "New picture" / "No picture". Displayed on the user view and in the person profile panel. |
| First Name | Text | Yes | Max 50 characters. *"Enter the first name."*, *"Keep it to 50 characters or fewer."* | |
| Last Name | Text | Yes | Max 50. *"Enter the last name."*, *"Keep it to 50 characters or fewer."* | |
| Email | Email | Yes | Valid format; unique among users (including staged), case-insensitive. *"Enter the email address."*, *"Enter a valid email address."*, *"Another user already has this email address."* | |
| Mobile | Country code + number | No | Code from +234, +1, +44, +27, +233, +254, +971, +65, +49, +33 (default +234). Number: digits only, 6–14 digits. *"Use 6 to 14 digits."* | Non-digits are stripped while typing. |
| Branch | Lookup (single) | No | Pick from the branch list (Head Office - MWML, Lagos Island Branch, Abuja Branch, Port Harcourt Branch) | |
| Workspace ID | Text | Yes (new only) | 2–30 characters: letters, digits, hyphens, underscores; starts with a letter or digit. *"Enter the workspace ID."*, *"Use 2–30 letters, digits, hyphens or underscores, starting with a letter or digit."* | Read-only after creation. |
| Address | Multi-line text | No | Max 255. *"Keep the address to 255 characters or fewer."* | |

**Login Info**

| Field | Type | Required | Rules / validation | Notes |
|---|---|---|---|---|
| Username | Text | Yes (new only) | 3–30 characters: letters, digits, dots, hyphens, underscores; starts with a letter or digit; stored in lower case; unique, and never reusable (retired usernames count). *"Enter a username."*, *"Use 3–30 letters, digits, dots, hyphens or underscores."*, *"This username is taken (usernames are never reused)."* | Read-only after creation. |
| Create Password | Password | Yes (new only) | Must meet the Security Policy password rules. *"Create a password."* or *"The password needs <list of unmet rules>."* (e.g. "at least 12 characters, 1 capital letter") | Never displayed afterwards; stored only as a hash. |
| System Role | Lookup (multiple) | Yes | At least one; each must still exist. *"Choose at least one system role."*, *"One of the roles no longer exists."* | Locked on the administrator's own record. |

When a **Trader** or **Sales-Person** role is chosen, a notice reads *"Register this user in Domain Data — Trader and Sales-Person users must also have their username (x) registered in Domain Data before they can capture deals. That isn’t done automatically yet."*

**System Info**

| Field | Type | Required | Rules / validation | Notes |
|---|---|---|---|---|
| IP Address | Text | Only when the policy *Enforce IP address by user* is on | Valid IPv4 or IPv6. *"Enter the IP address this user signs in from."* (when required and empty), *"Enter a valid IPv4 or IPv6 address."* | The address the user must sign in from (when the policy is on). |
| Host Name | Text | No | Valid host name: letters, digits and hyphens, separated by dots. *"Enter a valid host name (letters, digits and hyphens, separated by dots)."* | |

Password rules (from the Security Policy, defaults in brackets): minimum length (12), minimum digits (1), capitals (1), lower-case letters (1), special characters (1), optional limit on runs like "abc"/"321"/"aaa" (off), optional limit on how often one character may appear (off). Unmet rules are listed in the message, e.g. *"no run like “abc” or “aaa” longer than 3"*, *"no character more than 2 times"*.

### 9.3 Settings stored on a user but not on the form

These are part of the user record but are **not shown or editable** on the Add/Edit form or the view page in the current build. They are kept unchanged when a user is edited, set to defaults for new users, and copied by Save as New.

| Setting | Stored as | Default for a new user | Used for |
|---|---|---|---|
| Processing Organization | List of legal entities with the "Processing Org" role | The default organisation (MERISTEM) | Stored only |
| Proxy User | Another user plus a from–to date range | None | Stored only; rules exist (below) |
| Dormancy (Days) | Number, or empty = use the policy | Empty (policy's *Max. Inactivity*) | Sign-in dormancy check (§9.9) |
| Password Reset Frequency (Days) | Number | Policy *Expiration (Days)* (90) | Stored; the next reset date can be calculated but is not enforced at sign-in |
| Enforce Password Reset | Yes/No | Policy *Enforce Password Reset* (Yes) | Stored only |

Proxy rules defined in the code (for whenever proxies become editable): the policy must allow proxy users (*"Proxy users are switched off in the Security Policy."*); a user can't be their own proxy (*"A user can’t be their own proxy."*); the proxy must be an active user (*"The proxy must be an active user."*); both dates are required (*"Enter the dates the proxy starts and ends."*); the end can't be before the start (*"The end date can’t be before the start date."*); the period may last at most *Max. Proxy Duration* days (*"A proxy can last at most N days (Max. Proxy Duration policy)."*). When *Allow Proxy Users* is off, existing proxies are kept and cannot be changed.

### 9.4 User view (`/administration/users/:id`)

Layout: users list on the left (full name, username; searchable), the user on the right.

Header buttons (not shown for a retired user): **Edit**, **Activate** or **Deactivate**, and a **⋯** menu with **Block User** (or **Reset User Account** when blocked) and **Save as New**. While editing: **Cancel | Save**.

Banners:

| Banner | When / text |
|---|---|
| *Staged — not saved yet* | Staged new user: *"This new user exists only in your staged changes. Use Save all for approval to submit it, or Undo it in the staged changes."* |
| *Staged changes — not saved yet* | A change is staged: shows its label and *"Nothing takes effect until you save all and a second administrator approves."* |
| *Staged for retirement* | Recycle staged: *"Once saved and approved, username can no longer sign in and won’t appear in user lists. Undo it in the staged changes to keep the user."* |
| *Retired* | *"This user has been recycled: they can’t sign in and aren’t listed any more. Their history is kept for audit, and the username can’t be reused."* |
| *Inactive* | *"username has been deactivated and can’t sign in until the account is activated again."* with an **Activate** button |
| *Blocked* | The block reason and date, then *"username can’t sign in until an administrator resets the account."* with a **Reset User Account** button |
| Approval banner | Pending or rejected change (§4.4) |

Body:

| Part | Content |
|---|---|
| Header card | Picture (if any), username (tag), full name (opens the person profile panel), role names, status |
| Summary figures | System roles (first + "+N") · Authorities (number of distinct authorities the roles give) · Created · Last updated |
| Personal Info | First Name · Last Name · Email · Mobile · Branch · Workspace ID · Address |
| Login Info | Username · Password (dots only, with *"Hashed — never displayed"*, *"Temporary — must be changed at next sign-in"*, or *"Set when the user is approved"* when no password exists yet) · System Roles · Account Status · Failed Sign-ins · Last Login (or "Never") |
| Authorities | From the user's roles' **approved** authorities: Role · Authority Code · Authority Name · Category · Operational Privileges. Empty: *"No authorities — This user’s roles don’t hold any approved authorities yet."* |
| System Info | IP Address · Host Name |
| Activity (panel) | See below |
| Recycle this user | *"They can no longer sign in and won’t appear in user lists. Their history is kept for audit."* — **Recycle user** |

**Activity.** The user's Activity panel lists **what that person did across the system** together with the history of their own user record (created, submitted, approved, edited with changes), newest first. It shows **50 entries at a time**, with a **"Load 50 more"** button for the next 50. The cross-system entries (approvals, edits, views, sign-ins, sign-outs on limits, rules, settlements, domain data, teams) are **generated sample data** in the current build. Generated sample comments are not added to this feed.

A recycled user can still be opened by address (read-only with the Retired banner). An unknown id shows *"User not found — It may have been recycled, or a staged user was undone. Pick another user from the list."*

### 9.5 Edit user (in place)

1. User view → **Edit** (or row menu Edit User).
2. The same three sections appear as a form, prefilled from the record (the password is never loaded). Username and Workspace ID are read-only; there is no password field. On your own record, System Role is locked.
3. **Save** → validated with the rules of §9.2; if nothing changed, *"No changes to stage"*; otherwise staged (*"Changes to username staged"*).
4. Save all for approval → second administrator approves.

Leaving with edits: *"You have unsaved changes to this user. Save them (they’re staged), or discard them and leave."*

### 9.6 Activate / Deactivate

1. Header button or row menu.
2. Confirm *"Deactivate username?"* — *"username won’t be able to sign in until the account is activated again. The change is staged — Save all submits it for approval."* (or the Activate equivalent: *"… will be able to sign in again …"*).
3. Toast *"Deactivation of username staged"* / *"Activation of username staged"*.
4. Save all → approval → state becomes Inactive / Active.

Deactivating is refused for your own account and for the last active Admin.

### 9.7 Block User (by hand)

1. ⋯ menu or row menu → **Block User** (active users only).
2. Dialog *"Block username?"* — *"The user can’t sign in until an administrator resets the account. The block is staged — Save all submits it for approval."*
3. **Reason** is required (max 255): *"Enter the reason for blocking this user."*
4. **Block user** → staged (*"Block of username staged"*) → Save all → approval → state *Blocked* with the reason and time.

Refused for your own account, the last active Admin, and users who are not Active.

### 9.8 Reset User Account (unblock)

1. Available only for a **Blocked** user: row menu, ⋯ menu, the Blocked banner, or the address `?reset=1`.
2. Dialog *"Reset username’s account?"* — *"The account is unblocked, the failed sign-in count goes back to 0 and the dormancy timer restarts. The reset is staged — Save all submits it for approval."* It shows the block reason and date.
3. Checkbox **Also reset the password** (ticked by default). Ticked: *"A one-time temporary password is generated on approval and shown once. The user must change it at their next sign-in."* Unticked: *"The user keeps their current password."*
4. **Reset account** → staged (*"Account reset staged for username"*).
5. Save all → approval. On approval the account becomes Active, failed sign-ins = 0, the last-login time is set to now (restarting the dormancy timer).
6. If the password was reset, the approving administrator sees a dialog **"Temporary password for username"** — *"Shown once — it can’t be displayed again. Give it to the user securely; they must change it at their next sign-in."* — with the password, a **Copy** button (*"Temporary password copied"*), and **I’ve noted it**. This dialog can only be closed with its button. The generated password always satisfies the Security Policy rules (at least 12 characters).

### 9.9 How a user becomes Blocked, and sign-in refusals

The sign-in check refuses, in this order:

| # | Condition | Message shown under the username |
|---|---|---|
| 1 | Username/email unknown | (no refusal at step 1 in the prototype; the real service would say *"Incorrect username or password."*) |
| 2 | User retired | *"This account has been retired."* |
| 3 | New user not yet approved | *"This account is waiting for approval."* |
| 4 | User Inactive | *"This account is inactive. Contact an administrator."* |
| 5 | Dormant: Active, has signed in before, and no sign-in for longer than the user's own Dormancy (Days) or else the policy *Max. Inactivity (Days)* (0 = no limit) | Account is **blocked on the spot** with reason *"No sign-in for more than N days"*; message *"Your account is blocked. Contact an administrator to reset it."* |
| 6 | User Blocked | *"Your account is blocked. Contact an administrator to reset it."* (the attempt is counted as a failed sign-in) |
| 7 | IP mismatch: policy *Enforce IP address by user* on, the user has an IP, and the request comes from another IP | *"You can only sign in from the IP address set on your account. Contact an administrator."* |

Failed passwords: each failure adds 1 to the user's failed sign-ins; when the count reaches the policy *Max. Failed Logins* (0 = never), an Active account is blocked with reason *"N failed sign-ins"*. A successful sign-in resets the counter and records the last login. Automatic blocks are written to the audit log as **System** changes (Status Active → Blocked). Note: the prototype cannot check passwords, so failed-password counting is defined but not triggered from the sign-in page.

### 9.10 Save as New (copy a user)

1. Row menu or ⋯ menu → **Save as New**.
2. Dialog *"Save username as a new user"* — *"The new user gets the same system roles, organisations, proxies, branch and settings. The password is not copied: a one-time temporary password is generated when the new user is approved."*
3. Fields: **Username**, **First Name**, **Last Name**, **Email** (all required, same rules as §9.2) and **IP Address** (only when the IP policy is on; starts with the source's IP).
4. **Save as New** → staged (*"newname staged as a copy of username"*) and the new staged user opens.
5. Copied: system roles, branch, workspace ID, mobile code, processing organisations, proxies, dormancy and password-reset settings. Not copied: password, mobile number, address, host name, picture.
6. Save all → approval. The approver sees the one-time temporary password dialog (§9.8); the user must change it at first sign-in.

### 9.11 Recycle User

1. Row menu **Recycle User** or **Recycle user** at the bottom of the view.
2. Confirm *"Recycle username?"* — *"The user is recycled, not permanently removed: they can no longer sign in and won’t appear in user lists, but their history is kept for audit and the username can’t be reused."*
3. Staged (*"Recycling of username staged"*; for a staged new user the user is simply removed: *"username removed from the staged changes"*).
4. Save all → approval → retired.

Refused for your own account and the last active Admin.

### 9.12 User statuses

The status column combines staging/approval state with the account state:

| Status | Meaning |
|---|---|
| Active | Approved and can sign in (subject to the sign-in checks). |
| Inactive | Deactivated; cannot sign in until activated. |
| Blocked | Cannot sign in until an administrator resets the account (automatic or manual block). |
| Staged | New user or a change (edit, activate, deactivate, block, reset) staged, not yet submitted. |
| Staged for retirement | Recycle staged, not yet submitted. |
| Pending approval | A submitted change waiting for a second administrator. |
| Rejected | A submitted new user was rejected; can be edited and resubmitted. |
| Retired | Recycled; hidden from lists, cannot sign in, username reserved forever. |

---

## 10. Teams

**Purpose.** Named groups of system users with an `@alias`, intended for mentioning or assigning a whole team at once. Members are existing users.

Sample data: 8 teams (Trading Team, Dealers, Risk Office, Settlement Operations, Compliance, Treasury Management, ALCO, Business Rules Authors).

**Important difference from Roles and Users:** every Teams change takes effect **immediately**. There is no staging, no approval, no version check, no audit row, and no permission check. Changes are recorded only in the team's own Activity.

### 10.1 Team record

| Property | Notes |
|---|---|
| Id | `TEAM-001`, `TEAM-002`, … (internal) |
| Team Name | Required, unique (case-insensitive), max 60 |
| Alias | Derived from the name: `@` + the name in lower case with every run of non-letters/digits replaced by a hyphen, and leading/trailing hyphens removed. "Trading Team" → `@trading-team`. Changes automatically when the name changes. |
| Description | Optional, max 200 |
| Members | List of users |
| Created / Created By | Date and the administrator who created it |
| Activity | Created, edited (with old → new), member added, member removed |

### 10.2 Teams list (`/administration/teams`)

| Item | Detail |
|---|---|
| Header | "Teams" with the total count; button **New Team** |
| Search | Team name, alias, description or member name (*"Search team, alias or member…"*) |
| Filters | None |
| Columns | S/N · **Team** (name, with the description underneath) · **Members** · **Alias** · **Created** (date) · ⋮ |
| Paging | 10 per page, sortable (Members sorts by member count) |
| Row actions | View · Edit (opens the view in edit mode) · Recycle |
| Empty state | *"No teams match — Try a different word, or clear the search."* |

**Members cell.** Shows the first three members as initials avatars (full name on hover), then **+N** for the rest (their names in the tooltip), then an **add-member** button:

- **Remove from the cell:** hovering an avatar shows a small × that removes that person at once (*"Name removed from Team"*).
- **Add from the cell:** the add-member button opens a searchable list (*"Search people…"*) of users who are not Inactive and not already on the team, sorted by name. Clicking a person adds them at once (*"Name added to Team"*); the list stays open for more. Empty list texts: *"No one matches."* / *"Everyone is already on this team."* Escape or a click outside closes it.

### 10.3 New Team (pop-up)

Steps:

1. **New Team** (or "+" beside the title on a team's view page; address `?new=1`).
2. The pop-up **"New team"** opens **already filled with sample values** (name "Liquidity Desk", a description, and the first three users) so it can be submitted straight away.
3. Edit the fields; the alias it will get is shown live under the name (*"Alias @…"* while the name is empty).
4. **Create team** → validated; on success the team is created immediately and appears in the list (*"Name created"*). **Cancel** closes without creating.

| Field | Type | Required | Rules / validation | Notes |
|---|---|---|---|---|
| Team Name | Text | Yes | Max 60; unique among teams (case-insensitive). *"Enter a team name."*, *"Use 60 characters or fewer."*, *"A team with this name already exists."* | Errors appear after the first Create attempt. |
| Description | Multi-line text | No | Max 200 (input limit) | |
| Members | Multi-select with search | No | Users who are not Inactive | Duplicates are ignored. |

### 10.4 Team view (`/administration/teams/:id`)

Layout: teams list on the left (name; alias · N members; searchable by name or alias), the team on the right.

| Part | Content |
|---|---|
| Header | Title "Teams" with "+" (New Team); button **Edit** (while editing: **Cancel** / **Save**) |
| Header card | Alias (tag), team name, description |
| Overview strip | **Alias** · **Members** (count) · **Created** (date) · **Created By** (name, opens the person profile panel). Hidden while editing. |
| Overview form (edit mode only) | Team Name, live alias preview, Description |
| Members (N) | Table: **Name** (initials + name; the name opens the person profile panel) · **Email Address** · **Role** (first role + "+N") · × remove. Section header has **Add member** with the same add-member picker as the list. Empty: *"No members yet — Use Add member to bring people into this team."* 10 per page. |
| Activity (panel) | Team history, newest first |
| Recycle this team | *"The people stay as users. This can’t be undone."* — **Recycle** (hidden while editing) |

Unknown id: *"Team not found — It may have been recycled. Go back to Teams to pick another."*

### 10.5 Edit a team (in place)

1. **Edit** in the header, or row menu **Edit** (`?edit=1`).
2. The overview strip is replaced by the form (Team Name, Description). The alias preview follows the name.
3. **Save** → validated as in §10.3 (the team's own current name is allowed); saved immediately (*"Name saved"*). An activity entry *"Edited the team"* lists the changed fields (Team Name, Description). If nothing changed, nothing is logged.
4. **Cancel** drops the edits without asking.

Members are not edited through this form; they are added and removed directly in the Members table or the list's Members cell, each taking effect at once and logged (*"Added a member"* / *"Removed a member"* with the person's name).

### 10.6 Recycle a team

1. Row menu **Recycle** or the button at the bottom of the view.
2. Confirm *"Recycle Name?"* — *"Name (@alias) will be removed. Its N member(s) stay as users."*
3. The team is **removed immediately and permanently** (*"Name recycled"*); from the view page the app returns to the list. Unlike roles and users, a recycled team is not kept.

---

## 11. Person profile panel

**Purpose.** An app-wide side panel showing who a person is and what they do. It opens from the right and pushes the page over.

**Where it opens** — clicking a person's name in:

- the Users list (Full Name column);
- the user view header (the full name in the header card);
- a team's Members table (member names) and the team's *Created By*;
- the Activity panel (the author of any entry);
- the Inbox (senders).

Opening the Activity panel closes the profile panel and vice versa. **Escape** or the close button closes it. Opening another name replaces the content.

**Header:** picture (or initials), name, roles (first role + "+N", or "Egora user" when the name does not match a live user), email (as a mail link), and the **aliases of the teams** the person belongs to (each opens that team). When the name matches a user, an **Open user record** button opens their user view. (The match is by full name.)

**Tabs:**

| Tab | Content |
|---|---|
| **Activity** | Everything the person did, newest first: action, the record it was on, module and time (for example "Approved LIM-000311 · Bank A Plc counterparty limit — Limits"). Shows **50 at a time** with **Load 50 more** (about 180 entries per person). Clicking an entry opens that record; sign-in / sign-out entries are not clickable. |
| **Tasks** | Count of open tasks on the tab. A **Next up** card (the soonest open task, with due text, module and who assigned it), then all tasks with their due state: *Overdue · N days*, *Due today*, *Due tomorrow*, *Due in N days*, or *Done*. Clicking a task opens the related record. |
| **Comments** | What the person wrote: the record it was on, the comment text, module and time. Clicking opens the record. |
| **Calendar** | Until connected: *"Connect a calendar — See <first name>’s meetings and what’s coming up this week."* with **Connect Google Calendar** and **Connect Microsoft Outlook** (shows *Connecting…* briefly). Once connected: *"Connected to <provider>"* with **Disconnect**, then the next working days' meetings (time range, title, place). |

**Data source:** Activity, Tasks, Comments and the Calendar agenda are **generated sample data**, produced the same way for the same name every time. Calendar "connection" is simulated (no real Google or Microsoft sign-in), is per person, and lasts only for the current page load.

---

## 12. Security Policy and two-step sign-in

**Purpose.** One application-wide record holding the sign-in, two-factor, cookie and password settings. Only the **approved** values are ever used by the rest of the app; staged or pending values have no effect.

### 12.1 Page (`/administration/policies`)

- Header "Security Policy" — *Sign-in, two-factor, cookie and password rules for the whole application.* — with the layout toggle.
- Staged changes bar and the policy's approval banner.
- Three sections: **Basic Details**, **Password Rules**, **Two-Factor Verification**.
- Footer note: *"Version N · Fields marked * are required"*; buttons **Cancel** and **Submit**.
- While a change is **pending approval** the whole form is read-only and the note reads *"Locked while a change is waiting for approval · Version N"*. Without modify access the note shows the no-permission message.
- When a policy change is staged, the form shows the staged values with the notice *"Staged — not saved yet — These are your staged values. They take effect only after Save all for approval, once a second administrator approves them."*

### 12.2 Basic Details

| Field | Type | Required | Default | Range / rule | Effect |
|---|---|---|---|---|---|
| Max. Inactivity (Days) | Whole number | Yes | 90 | 0–3650 | Days without sign-in before an account is blocked as dormant; 0 = no limit; a user's own Dormancy (Days) overrides it. **Enforced** at sign-in. |
| Max. Failed Logins (Attempts) | Whole number | Yes | 5 | 0–100 | Failed sign-ins before blocking; 0 = never. **Enforced** (counting logic). |
| Max. Proxy Duration (Days) | Whole number | Yes | 30 | 1–365 | Longest proxy period. Used by the proxy rules (proxies are not editable yet, §9.3). |
| Save Login | Switch | — | Off | — | Stored only (sign-in service must enforce). |
| Alert login from new device | Switch | — | On | — | Stored only. |
| Allow SID in request | Switch | — | Off | — | Stored only (web server must enforce). |
| Enforce IP address by user | Switch | — | Off | — | On: IP Address becomes required on users, and sign-in is limited to that IP (§9.9). |
| Use secure cookies | Switch | — | On | — | Stored only. |
| Force SSL | Switch | — | On | — | Stored only. |
| Content Security Policy | Multi-line text | No | `default-src 'self' 'unsafe-inline' 'unsafe-eval' 'unsafe-hashes' blob: data: http` | Max 2000 characters | Stored only. |

*Allow Proxy Users* (default On) is also part of the record but is **not shown** on the page; its value is carried through unchanged.

### 12.3 Password Rules

| Field | Type | Required | Default | Range / rule | Effect |
|---|---|---|---|---|---|
| Size | Whole number | Yes | 12 | 8–128 | Minimum password length |
| Numeric Chars | Whole number | Yes | 1 | 0–128 | Minimum digits |
| Upper Case Chars | Whole number | Yes | 1 | 0–128 | Minimum capitals |
| Special Chars | Whole number | Yes | 1 | 0–128 | Minimum non-alphanumeric characters |
| Lower Case Chars | Whole number | Yes | 1 | 0–128 | Minimum lower-case letters |
| Max. Sequence Size | Whole number | Yes | 0 | 0–128, not 1 | Longest allowed run like "abc", "321" or "aaa"; 0 = no limit |
| Max. Occurrences | Whole number | Yes | 0 | 0–128 | Most times any one character may appear; 0 = no limit |
| Expiration (Days) | Whole number | Yes | 90 | 0–3650 | Default password-reset frequency for new users |
| Enforce Password History (Password) | Whole number | Yes | 5 | 0–24 | Stored; **not checked** in the current build |
| Enforce Password Reset | Switch | — | On | — | Default "Enforce Password Reset" for new users |

These rules are applied whenever a password is created (Add User) and when a temporary password is generated.

### 12.4 Two-Factor Verification

| Field | Type | Required | Default | Range / rule | Effect |
|---|---|---|---|---|---|
| Two-Factor Method | Drop-down | Yes | OTP (code sent to email) | *OTP (code sent to email)* or *Authenticator (number matching)* | The method sign-in step 2 opens on |
| OTP Validity (Seconds) | Whole number | Yes | 30 | 15–300 | How long a code or approval request stays valid |

### 12.5 Validation, flow and messages

Validation messages (shown under the field):

- *"Enter a whole number."*
- *"Use a number from MIN to MAX."*
- Max. Sequence Size = 1: *"Use 0 (no limit) or 2 or more."*
- The four character minimums add up to more than Size: *"The character minimums add up to N, more than the size."*
- *"Choose a two-factor method."*
- Content Security Policy too long: *"Keep it to 2000 characters or fewer."*

Steps:

1. Edit values → **Submit**. (Submit stays disabled while any value is invalid.)
2. Outcomes: no change → *"No changes to save"* (or *"No new changes — the staged values are unchanged"*); edited back to the approved values while a change was staged → staged change removed (*"Staged policy change removed — the values match the saved policies"*); otherwise staged (*"Policy changes staged — Save all to submit them for approval"*).
3. **Save all for approval** → the form locks; banner *"Changes pending approval"* with the changed fields.
4. A second administrator approves → the new values take effect, the version moves on, and *Policy* rows are written to the audit log. Rejected → the reason is shown and the old values stay in force.

**Cancel** (only acts when there are edits) asks *"Discard your edits?"* — *"The form goes back to the saved policies. Your edits are lost."* (or *"…goes back to your staged values…"*), confirm *Discard edits*. Leaving the page with edits: *"Discard your policy edits?"*.

### 12.6 Two-step sign-in (governed by the policy)

**Step 1 — `/login`.** Fields **Username** (username or email) and **Password**, a *Remember me* checkbox, and **Sign in to Egora** (enabled when both are filled). If the username/email matches a user, the account checks of §9.9 run first; a refusal shows its message under Username and a *LOGIN FAILED* process record is kept. Otherwise the user continues to step 2. (The password itself is not checked in the prototype.)

**Step 2 — `/login/verify`.** Opening this address directly without step 1 returns to `/login`. It opens on the policy's Two-Factor Method; an **OTP | Authenticator** switch offers the other one. Each method has its own countdown of *OTP Validity* seconds, started the first time that method is shown and kept when switching back and forth.

| Method | Behaviour |
|---|---|
| OTP | *Enter verification code* — *"We sent a 6-digit code to xx***@domain"* (the user's email, masked). Six boxes; **Verify code** enabled when all six digits are typed; *"Code expires in m:ss"*. |
| Authenticator | *Approve sign-in* — a two-digit number to select in the authenticator app, *"Waiting for approval"*, *"Request expires in m:ss"*. In the prototype the app "approves" after about 6 seconds: *"Approved — signing you in"*. |

When the countdown ends: *"Code expired"* / *"Request expired"* with **Sign in again**. A successful verification records a *LOGIN* process record, resets the failed-sign-in counter, records the last login and opens Home. **Back to sign in** returns to step 1. The prototype accepts any 6-digit code.

---

## 13. Audits

**Purpose.** A read-only log of **approved** changes made anywhere in Egora, one row per field changed. All times are UTC. There is no create, edit or delete.

### 13.1 What is recorded

- Every approved **create** → one row with Field Name *"Record created"* and empty old/new values.
- Every approved **edit** → one row per field changed, with old and new values.
- Every approved **deactivation / recycle** → rows for the fields it changes (for example *Recycled: No → Yes*).
- **Automatic (System)** changes, such as a user being blocked for dormancy or failed sign-ins.
- Object types from Administration: **Role**, **Role Authorities** (field = authority code, values = privilege lists), **User** (name = username), **Policy** (name = "Application policies"), **Book Authority**, **Workflow Authority**. Other modules that use the shared approval mechanism add their own object types automatically (Static Data objects, Accounting, Business Process, Limits, …).
- **Not recorded:** staged changes, submissions, rejections, Teams changes.
- **Secrets are masked:** any field whose name looks like a password, token, secret, PIN, API/private key, credential or OTP is stored as `********`, so a password change shows as a change but never the value.
- **Process records** (LOGIN, LOGIN FAILED, LOGOUT with username, time and IP when known) are kept separately but have **no screen** at present.
- The log starts with **70 generated sample rows**.

### 13.2 Audit list (`/administration/manage-audit-trail`)

| Item | Detail |
|---|---|
| Header | "Manage Audit" — *Review the changes made in Egora. Records here are read-only.* |
| Search | Object, id, name, field, user or value |
| Filters | **Object** (ALL + every object type present in the log); **User Name** (free text, matches part of a name, case-insensitive; e.g. "Sarah"); **Date** range (UTC days; the end date counts for the whole day) |
| Count line | *"N records · Times shown in UTC"* |
| Columns | Id (link, e.g. `AUD-000001`) · Object Name · Name (with the object's id underneath) · Field Name · User · Old Value · New Value · Date/Time (`YYYY-MM-DD HH:MM:SS`) · ⋮ |
| Sort / paging | Every column sortable; default Date/Time newest first; 12 per page |
| Row actions | **View**; **Export** — downloads a CSV of that object's whole change history (*"Exported the history of <Object> <id> — N change(s)"*) |
| Empty states | *"No audit records found."* / *"No records match your search or selected date range."* |

CSV columns: Id, Object Name, Id Value, Name, Field Name, User, Old Value, New Value, Date/Time (UTC). File name: `audit-<object-type>-<id>.csv`.

### 13.3 Audit record view (`/administration/manage-audit-trail/:id`)

- Left: searchable list of all audit rows, newest first (object · name; field · user · time).
- Header button **Export history** (same CSV as above).
- Header card: the object's id value (tag), name, object type.
- Summary figures: Object name · Field name · User · Date/Time (UTC) · Old value · New value.
- **Change Information**: Id · Object Name · Id Value · Name · Field Name · Change (*Record created* / *Updated by a user* / *Automatic (system)*) · Old Value · New Value (an empty value is shown as "Empty") · User · Created · Last updated (both equal the change time, because an audit row is never edited).
- **Activity** (in the page): every change to the **same object**, newest first, filterable **All · Created · Updated · System** with counts; grouped by UTC day; each entry shows who, the field, the time (`HH:MM:SS UTC`), a one-line summary and old → new. The row being viewed is marked **"This change"**; others have a **View** link. When neither value was captured the entry says *"<Field> changed — the old and new values were not captured"*.
- Unknown id: *"Audit record not found — There’s no audit record with this id. Go back to Manage Audit to pick another."*

---

## 14. Book Authority and Workflow Authority (hidden pages)

Both pages are reachable only by typing their address; they are **not in the menu** and nothing links to them. Each holds one record per live role. Changes are **submitted straight for approval** (no staged bar) and approved from the record's banner by a second administrator; approved changes are audited. Neither record is yet used to restrict anything elsewhere in the app.

### 14.1 Book Authority (`/administration/book-authority`)

Which trading books each role may use, with access **View** (see the book and its deals) or **View + Trade** (also book deals into it). The built-in Admin role always has Trade on every book. This is the same data edited by Roles › Configure › Books.

- **List:** search by role or book name; filter Status (Active, Pending approval). Columns: Role Name · Books (count) · Trading Books (names) · Last Updated · Status · ⋮ (View, Configure Books — disabled while a change is pending).
- **View:** roles list on the left; approval banner; header card (role id, role name, "Trading book access for this system role", status); figures Books · View + Trade · View only · Last updated; **Trading Books (N)** table: Book ID · Book Name · Legal Entity · Currency · Book Status · Access; Activity panel.
- **Configure Books** (in place): a notice (*"Tick the books this role can use"* or *"Not submitted yet: N books changed"* — *"View lets users see a book and its deals. Trade also lets them book deals in it. Changes need a second administrator’s approval."*); search by book ID, name or legal entity; filter Access (Granted / Not granted); count *"N of M books · N with Trade"*; a **View** and a **Trade** checkbox per book, plus header checkboxes that tick every book shown. Trade implies View; unticking Trade leaves View. **Submit for approval** → *"Book access for “Role” submitted for approval"* or *"No changes to submit"*.

### 14.2 Workflow Authority (`/administration/workflow-authority`)

Which workflow actions each role may perform. Approving is always four-eyes: *"nobody can approve or reject an item they started, whatever their roles allow."*

| Workflow | Module | Actions offered |
|---|---|---|
| Deal Capture | Operation | Initiate, Amend, Approve, Reject, Cancel |
| Static Data Changes | Static Data | Initiate, Amend, Approve, Reject |
| Administration Changes | Administration | Initiate, Approve, Reject |
| Accounting Configuration | Accounting | Initiate, Amend, Approve, Reject |
| Manual Postings & Reversals | Accounting | Initiate, Approve, Reject |
| EOD Rerun | EOD | Initiate, Approve, Reject |
| EOD Waiver | EOD | Initiate, Approve, Reject |

- **List:** search by role name; filters Workflow and Status (Active, Pending approval). Columns: Role Name · Workflows · Actions · Can Approve (workflow names) · Last Updated · Status · ⋮ (View, Configure Workflows).
- **View:** figures Workflows ("n of 7") · Actions · Can approve · Last updated; **Workflow Actions** grid (workflow × action; "—" where an action is not part of that workflow); Activity panel.
- **Configure Workflows** (in place): a checkbox per allowed action; ticking a workflow's name gives it every action. **Submit for approval** → *"Workflow actions for “Role” submitted for approval"* or *"No changes to submit"*.

---

## 15. Statuses and messages

### 15.1 Statuses

| Status | Applies to | Meaning |
|---|---|---|
| Active | Roles, users, policy, book/workflow records | Approved and in force |
| Inactive | Users | Deactivated; cannot sign in |
| Blocked | Users | Sign-in refused until an administrator resets the account |
| Staged | Roles, users | A new record or change saved locally, not yet submitted |
| Staged for removal | Roles | Recycle staged |
| Staged for retirement | Users | Recycle staged |
| Pending approval | Roles, role authorities, users, policy, book/workflow records | Submitted; waiting for a second administrator |
| Rejected | Roles, users (new records) | Submission rejected; can be edited and resubmitted |
| Retired | Roles, users | Recycled; hidden from lists, kept for audit |

Teams have no status.

### 15.2 Frequently seen messages

| Message | Where / why |
|---|---|
| *A change is waiting for approval* | An action is disabled because the record has a pending change |
| *You don’t have permission to change Administration records.* | No modify access |
| *You don’t have access* — *Ask an administrator to give one of your roles access to this page.* | No view access |
| *You can’t approve your own change* | Maker viewing their own pending change |
| *You can’t do this to your own account.* | Deactivate / block / recycle own account |
| *At least one active user must keep the Admin role.* | Last active Admin |
| *You can’t change your own authority settings. Another administrator has to change your system roles.* | Editing own user |
| *The built-in Admin role can’t be recycled.* / *…can’t be renamed.* | Admin role |
| *Save the role first, then configure it.* | Configuring a staged (unsaved) role |
| *Staged for recycle — undo it in the staged changes bar first.* | Role staged for recycle |
| *This user is staged for retirement. Undo it in the staged changes first.* | User staged for recycle |
| *No changes to stage* / *No changes to submit* / *No changes to save* | Save pressed with nothing changed |
| *N change(s) submitted for approval* | Save all succeeded |
| *Nothing was saved.* + list | Save all failed validation or conflict check (§4.3) |
| *“X” was changed by another administrator after you started editing it. Your changes were not saved. Reload and try again.* | Conflict at Save all |
| *Your account is blocked. Contact an administrator to reset it.* | Sign-in of a blocked or dormant account |

Field-level validation messages are listed with each form: roles §8.2, users §9.2–9.3, teams §10.3, policy §12.5.

---

## 16. Business rules and constraints

**Saving and approval**

1. Role, role-authority, user and policy changes are staged first and take effect only after **Save all for approval** and approval by a **different** administrator.
2. Save all is **all or nothing**: one invalid or conflicting change stops every change.
3. Changes are applied in the order roles → users → role authorities → policies.
4. One staged change per record; further changes merge into it.
5. A change is refused at Save all if the record was changed by someone else since staging or is already pending approval.
6. A record with a pending change cannot be edited, configured or recycled until it is approved or rejected.
7. Reject always needs a reason.
8. Book access (Roles › Configure › Books, Book Authority) and Workflow Authority go straight for approval; Teams apply immediately without approval.
9. Only approved values are used anywhere (policy, authorities, books).

**Roles**

10. Role names: 3–50 characters (60 for copies), letters/digits/spaces/hyphens/underscores, unique ignoring case (including staged roles).
11. The built-in Admin role cannot be renamed or recycled.
12. A role cannot be recycled while any live user holds it.
13. A role must be saved (approved create submitted) before its authorities or books can be configured.
14. An authority is enabled only with at least one privilege; disabling it removes its privileges.
15. Save as New copies comment, Assign and authorities (including hidden wildcard and function grants), never users or books.
16. Roles are referenced by id, so renaming never breaks links.

**Users**

17. Usernames are unique forever (retired usernames can't be reused); emails unique among users.
18. Username and Workspace ID cannot be changed after creation.
19. Passwords must satisfy the Security Policy; they are never displayed or copied.
20. At least one system role per user; an administrator cannot change their own roles.
21. No one can deactivate, block or recycle their own account; the last active Admin cannot be deactivated, blocked or recycled.
22. Only Active users can be blocked by hand (with a reason); only Blocked users can be reset.
23. A reset with "Also reset the password", and every approved copy (Save as New), produces a one-time temporary password shown once to the approver; the user must change it at next sign-in.
24. IP Address is required only when *Enforce IP address by user* is on.
25. Sign-in is refused for retired, unapproved, inactive, dormant, blocked or wrong-IP accounts (§9.9). Dormant accounts are blocked automatically; failed sign-ins block at the policy limit.
26. Pictures: PNG, JPG or WebP, at most 2 MB.

**Teams**

27. Team names are required, at most 60 characters and unique ignoring case. The alias is derived from the name and is not separately checked for uniqueness.
28. Only users who are not Inactive can be added to a team; a person can be on a team once.
29. Recycling a team deletes it; its members remain users.

**Security Policy**

30. All numeric settings are whole numbers within their ranges; the character minimums cannot exceed Size; Max. Sequence Size cannot be 1.
31. The policy form is locked while a change is pending approval.

**Audit**

32. Only approved changes are audited, one row per field, in UTC, with secret fields masked; audit rows are never edited.

---

## 17. Current limitations

- **Front-end only, mock data.** All data (roles, users, teams, authorities, policy, audit log, staged changes, drafts) is held in the browser's memory and **resets on reload**. There is no backend API yet; sample data is generated at start-up (22 roles, 48 users, 8 teams, 70 audit rows, policy defaults).
- **No real security.** Access switches are global constants, not per user. Role privileges and book/workflow access are **not enforced** anywhere in the app yet; the menu is not filtered by authority.
- **Sign-in is simulated.** Passwords are not checked (any password continues to step 2); the client IP is not available, so the IP rule cannot trigger; any 6-digit OTP is accepted; the authenticator approval is simulated. Failed-password counting is defined but not triggered from the sign-in page. Password history and password expiry are stored but not enforced. *Save Login*, new-device alert, SID in request, secure cookies, Force SSL and the Content Security Policy are stored only.
- **Approvals** are done from each record's banner (not from Home › My Work). In the prototype the signed-in administrator cannot approve their own submissions, so only the sample changes submitted "by another administrator" can be approved directly.
- **Person profile:** Activity, Tasks, Comments and the Calendar agenda are generated **sample data**; the calendar connection (Google Calendar / Microsoft Outlook) is simulated and lasts only for the page load. The cross-system part of a user's Activity on the user view is the same sample data.
- **Activity panels** on most records include a few generated sample comments and emails; posted comments/emails are kept only for the page load.
- **User settings not editable:** processing organisations, proxies, dormancy override and password-reset settings exist on each user but have no screen.
- **Teams** have no approval, audit or permission check; the alias is not yet used for @mentions elsewhere in the app.
- **Hidden pages:** Book Authority and Workflow Authority are reachable only by address.
- **Process audit** (sign-in / sign-out records) is kept in memory but has no screen.
- **Authority catalogue** has no created/updated dates.
- **Create forms** open pre-filled with sample values (and Tab quick-fill) as a testing convenience.

---

## 18. Points to confirm (unclear or inconsistent)

1. **Role "Assign" flag** — shown on the role view (Yes/No) and copied by Save as New, but its business meaning is not defined in the code and nothing uses it.
2. **Proxy / organisation / dormancy / password-reset settings** — stored and validated in code (proxy rules, *Max. Proxy Duration*), but no screen lets an administrator set them, so those rules are currently unreachable.
3. **Policy validation display** — the Submit button stays disabled while any value is invalid, and field messages appear only after a submit attempt; in practice the messages may not be seen. Worth confirming the intended behaviour.
4. **Team alias uniqueness** — two different names can produce the same alias (e.g. "Trading Team" and "Trading-Team"); not prevented.
5. **Teams outside the Administration controls** — no staging, approval, audit or permission check, and Recycle permanently deletes, unlike every other Administration area. Confirm this is intended.
6. **Person matching by name** — the profile panel finds the user by full name; two users with the same full name would be ambiguous.
