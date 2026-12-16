# Egora: Business Rules module

**Location in the app:** Configuration › Business Rules
**Base address:** `/configuration/business-rules`
**Describes:** current behaviour of the front end as built on 7 Dec 2026 (first written for 18 Nov 2026; see [What changed since 18 Nov](#what-changed-since-18-nov-2026))
**Audience:** business analysts, QA and developers who have not seen the app

---

### What changed since 18 Nov 2026

| Date | Change | Where |
|---|---|---|
| 1 Dec | **Tier 3 autopilot:** creating a Tier 3 rule lets the AI build v1 by itself and stop at Submit for approval | [8.10](#810-tier-3-autopilot) |
| 1 Dec | **New rule sample, fields and Product class follow the Calling module** | [6.3](#63-new-rule) |
| 1 Dec | **Rule assistant redesigned:** tier chip, three steps, idea chips, a live IF / THEN preview, **Use this decision** | [9.6](#96-right-column) |
| 7 Dec | **Basic information is a pop-up, not a tab.** A **Basic information** button at the top right of the rule reopens the New rule pop-up to edit the rule's details. (From 1 to 7 Dec it was a first *Basic Information* tab.) | [8.2](#82-header) |
| 7 Dec | **Create lands on Decisions** with the first decision open, ready to save | [16.1](#161-create-a-rule) |
| 7 Dec | **Adding a decision stays on Decisions.** Saving one decision and pressing Add decision again no longer jumps to another tab | [8.5](#85-tabs) |
| 7 Dec | **No user switch on the rule workspace.** The signed-in user is in the app's top bar; the switch stays on the other Business Rules pages | [4](#4-demo-users-and-permissions) |
| 7 Dec | The decision table's **Hit policy** box reads on one line; a label click opens the app's own dropdown, never the browser's | [11.3](#113-the-table) |
| 7 Dec | A two-page explainer, *Why a rule needs a decision table*, is in `docs/Why-a-Decision-Table.pdf` | [11.1](#111-no-table-yet) |

---

## Contents

1. [Overview](#1-overview)
2. [Pages, menu and addresses](#2-pages-menu-and-addresses)
3. [Concepts and glossary](#3-concepts-and-glossary)
4. [Demo users and permissions](#4-demo-users-and-permissions)
5. [Behaviour shared by every page](#5-behaviour-shared-by-every-page)
6. [Rules catalog](#6-rules-catalog)
7. [Rule summary and Decision view](#7-rule-summary-and-decision-view)
8. [Rule workspace](#8-rule-workspace)
9. [Decisions tab](#9-decisions-tab)
10. [The decision editor](#10-the-decision-editor)
11. [Decision table tab](#11-decision-table-tab)
12. [Tests & simulation tab](#12-tests--simulation-tab)
13. [Versions tab](#13-versions-tab)
14. [Monitoring tab](#14-monitoring-tab)
15. [How a rule works out its answer](#15-how-a-rule-works-out-its-answer)
16. [Flows, step by step](#16-flows-step-by-step)
17. [Use cases (and saved templates)](#17-use-cases-and-saved-templates)
18. [Approvals and the Review page](#18-approvals-and-the-review-page)
19. [Explain a result](#19-explain-a-result)
20. [Vocabulary](#20-vocabulary)
21. [AI governance](#21-ai-governance)
22. [Messages reference](#22-messages-reference)
23. [Statuses and states](#23-statuses-and-states)
24. [Rules and constraints](#24-rules-and-constraints)
25. [Current limitations](#25-current-limitations)
26. [Appendix: seeded rules](#26-appendix-seeded-rules)

---

## 1. Overview

Business Rules is where the bank writes, tests and approves the business logic that other Egora modules ask questions of. Each **rule** answers one question, such as "Is this FX deal valid?" or "Which accounts does this trade post to?". A rule is made of **decisions** (IF these conditions hold, THEN do these actions), optionally one **decision table** (a grid of similar decisions), and **tests** (sample deals with the answer they should get). Every change is made in a new **version** of the rule. A version is built step by step (decisions, then the decision table, then tests and simulation), submitted for approval, and only goes live once a second person (the approver) approves it: the person who made a change can never approve it (maker–checker). While a version is waiting for approval the whole rule is locked. Live versions can be rolled back. Around the rules sit five supporting pages: a library of ready-made **use cases**, the **approvals** list, **Explain a result** (why a deal got its answer), the **vocabulary** of business terms that decisions are written with, and **AI governance** (how far AI agents may act on a rule, with guardrails and a kill switch). Everything currently runs in the browser on sample data; there is no rules engine or API behind it yet (see [Current limitations](#25-current-limitations)).

---

## 2. Pages, menu and addresses

### 2.1 Menu

In the left menu, **Configuration › Business Rules** folds out into six entries. The Approvals entry carries a live count of approvals waiting.

| Menu entry | Page title | Address |
|---|---|---|
| Rules catalog | Business Rules | `/configuration/business-rules` |
| Templates (see note) | Use cases | `/configuration/business-rules/use-cases` |
| Approvals (with waiting count) | Approvals | `/configuration/business-rules/approvals` |
| Explain a result | Explain a result | `/configuration/business-rules/explain` |
| Vocabulary | Vocabulary | `/configuration/business-rules/vocabulary` |
| AI governance | AI governance | `/configuration/business-rules/ai-governance` |

Note: the second menu entry is labelled **Templates** in the menu, but the page it opens is titled **Use cases** (its breadcrumb also says Use cases). See [Open points](#254-open-points-and-inconsistencies-found).

### 2.2 All addresses

| Address | What opens |
|---|---|
| `/configuration/business-rules` | Rules catalog |
| `/configuration/business-rules/rules/:key` | Rule workspace for the rule with that key |
| `…/rules/:key?v=<n>&tab=<tab>&d=<decision id>&add=1&open=<row\|create\|test>` | Workspace on version *n*, a tab (`table`, `tests`, `versions`, `monitoring`; Decisions when omitted), a selected decision, a new prefilled decision (`add=1`), or a pop-up to open on arrival (`open`) |
| `…/rules/:key/summary` | Rule summary (read-only) |
| `…/rules/:key/decisions/:id` | Decision view (read-only); `?v=<n>` picks the version |
| `…/use-cases` | Use case library; `?tab=templates` opens Saved templates; `?rule=<key>` narrows the library to one rule |
| `…/templates` | Redirects to `…/use-cases?tab=templates` |
| `…/approvals` | Approvals list |
| `…/approvals/:id` | Review page for one approval |
| `…/explain` | Explain a result; `?q=<deal ref or result ID>` picks the result |
| `…/vocabulary` | Vocabulary |
| `…/ai-governance` | AI governance; `?tab=guardrails\|agents\|suggestions` picks a tab |
| `/configuration/rules/*` (old Rules Engine) | Redirects to the Rules catalog |

### 2.3 Breadcrumbs

Every page shows a trail starting **Home › Configuration › Business Rules**, then:

* a rule: `› {rule name}`; its summary: `› {rule name} › Summary`; a decision view: `› {rule name} › {decision name}`
* a section: `› Use cases`, `› Approvals`, `› Explain a result`, `› Vocabulary`, `› AI governance`
* a review: `› Approvals › {approval title}`
* an unknown rule, decision or approval shows `Not found`.

---

## 3. Concepts and glossary

| Term | Meaning |
|---|---|
| **Rule** | A named piece of business logic that answers one question for a calling module. Has a name, a key, a domain, a calling module, the question, its outputs, a default tier, a business owner and a list of versions. |
| **Rule key** | The rule's unique technical identifier, e.g. `fx.deal-validation`. Generated from the calling module and the rule name (see [6.3](#63-new-rule)); cannot be typed. Format: lower-case word, a dot, lower-case letters, digits and dashes. |
| **Domain (category)** | The business area a rule belongs to. The catalog groups rules by domain. Eleven values: Validation, Eligibility, Pricing & charges, Limits & exposure, Compliance & regulatory, Confirmation matching, Sanctions & AML, Exception classification, Derivation, Alerts, Anomaly & risk signals. |
| **Calling module** | The Egora module that asks the rule its question. Seventeen values: FX Deal Capture, Money Market Deal Capture, Static Data, Charges, Limits, Regulatory Reporting, Confirmations (SWIFT), Payments, EOD, Accounting, Notification, Repo & Collateral, Settlement, Workflow, Transaction Processing, General Ledger, Fixed Income Deal Capture. |
| **Output** | A named answer the rule gives, e.g. *Valid (Yes/No)*, *Haircut %*, *Debit account*. An output may have a fixed list of values. Outputs named *Reasons*, *Reason* or *Referral* are filled by their own actions and cannot be set directly. A rule with a *Valid* output is a **validation rule**: Valid is worked out automatically (see [15](#15-how-a-rule-works-out-its-answer)). |
| **Tier** | How much AI may be involved: **Tier 1** "Rules only"; **Tier 2** "AI-assisted: the agent proposes, a person decides"; **Tier 3** "AI within bounds". Tier 2 and 3 rules are called **AI-eligible**. Shown as T1 / T2 / T3. |
| **Version** | A numbered copy of a rule's decisions, decision table and tests (v1, v2 …). States: **Draft**, **Pending approval**, **Live**, **Retired**. A rejected or withdrawn version goes back to Draft. At most one Draft and one Live version exist at a time. |
| **Live version** | The version that answers deals. Shown as **Approved** (with "live from {date}") until its effective date arrives. |
| **Retired version** | A former live version, kept read-only so past results can still be explained. |
| **Decision** | One IF / THEN statement inside a version: a name, effective-from date, priority, description, a set of **conditions** and a set of **actions**. |
| **Condition** | One test on a vocabulary term, e.g. *Tenor (days) is more than 365*. A term, an operator and either a value or another term. |
| **Action** | What a decision does: **Set an output**, **Add a reason**, **Refer to an AI agent** or **Raise an exception**. Each action is on the **DO** branch (runs when the conditions hold) or the **ELSE** branch (runs when they do not). |
| **Reason code** | An upper-case code explaining an answer, e.g. `SWAP_LEG_ORDER`, with a **severity**: Error, Warning or Info. An Error reason makes a validation rule's answer *Not valid*. |
| **Exception** | An EOD-style exception raised by a decision: a class (BLOCKING, WARNING, INFO) and a type (Settlement failure, Missing confirmation, Rate tolerance breach, Static data mismatch, Late booking). |
| **Priority** | A whole number on each decision. Decisions are applied lowest number first (default 50). |
| **Decision table** | A grid inside a version where each row is one decision of the same shape: condition columns (terms), answer columns (outputs, Reason, Severity), a **hit policy** and a **default row** ("Otherwise"). At most one per version. |
| **Hit policy** | How a table picks its answer: **First** (the first matching row answers), **Unique** (at most one row may match; overlaps are errors), **Priority** (the most severe matching row answers), **Collect** (every matching row adds its answer; right for validation). |
| **Default row** | The table's "Otherwise" row; it answers when no other row matches. Created automatically and cannot be removed. |
| **Test** | A sample deal (inputs) plus the answer it should get (expected Valid or outputs, and expected reason codes). Tests are optional evidence and never block a submit. |
| **Coverage** | How many decisions and table rows (including the default row) are exercised by at least one test, e.g. "9 of 13". |
| **Simulation** | Replaying recent recorded deals through the version being built and through the live version, and listing those whose answer would change. |
| **Vocabulary term** | A business field that conditions can test, e.g. *Counterparty KYC status*. Each has a type (List, Number, Amount, Date), allowed values for lists, the system that supplies it, and a status (Active or Deprecated). 38 terms are seeded. |
| **Template** | A saved decision with some values turned into **blanks**; using it asks only for the blanks and creates a new decision. |
| **Use case** | A ready-made business scenario (decisions and/or table rows) that can be copied into a rule's draft or used to create a new rule. 70 are provided. |
| **Approval** | A request for a second person to approve a change. Kinds: Rule set version, Guardrail change, Autonomy change (and Live version change, which cannot currently be created; see [25](#25-current-limitations)). |
| **Agent** | An AI assistant a decision can refer cases to: Off-market rate reviewer, Counterparty eligibility advisor, Confirmation matching assistant, Payment screening assistant. |
| **Autonomy** | How far an agent may act on a rule: **Advise** (the agent proposes; a person decides every case), **Act with approval** (the agent acts, and a person approves before it takes effect), **Act within bounds** (the agent acts on its own inside the bounds; outside them a person decides). |
| **Guardrail** | A Compliance-approved limit on agents for a rule, with an effect: **Veto**, **Cap** or **Force approval**. |
| **Kill switch** | Drops agents back to Advise for 1–72 hours, for one agent, every agent on one rule, or all agents. |
| **Business date** | The demo's fixed "today": **12/11/2026**. New decisions and versions default to an effective date of **13/11/2026**. |

---

## 4. Demo users and permissions

The Business Rules pages (Rules catalog, Use cases, Approvals, Explain a result, Vocabulary, AI governance) have a small user switch at the top right (initials, first name, role). Choosing another person acts as them at once. It exists so one tester can play maker and checker.

**The rule workspace has no user switch (7 Dec 2026):** the signed-in user is shown in the app's top bar, and the top right of a rule holds the **Basic information** button instead. To act as the approver on a rule, press **Review as approver** in the *Sent for approval* pop-up after submitting (it opens the rule as Femi Adeyemi), or switch user on another Business Rules page and come back.

| Person | Role | Can |
|---|---|---|
| Pamela Ogochukwu | Rule author | Create rules; add, edit and remove decisions, table rows and tests; save and use templates; use use cases and AI suggestions; submit and withdraw versions; propose guardrails; request autonomy changes |
| Femi Adeyemi | Approver (business owner) | Everything a Rule author can, plus approve or reject version and autonomy changes, roll back, and use the kill switch |
| Ngozi Bello | Compliance | Read everything; propose guardrails; approve or reject guardrail changes; use the kill switch |
| Kemi Adebayo | Viewer | Read only |
| Chidi Eze | Engineering | Read only |

Rules that apply to every role:

* **Maker ≠ checker:** the person who submitted a change cannot approve or reject it ("You sent this change, so you can't approve it. Switch user at the top right to Femi Adeyemi.").
* A read-only role trying to change something gets "This needs Rule author."
* Only someone with the role an approval needs can decide it ("This needs Approver." / "This needs Compliance.").
* The page opens as Pamela Ogochukwu. The choice resets on reload.

---

## 5. Behaviour shared by every page

* **Alert bar.** Success, error and information messages appear in one dismissible bar at the top of the page (success, error or note). It stays across the navigation that an action itself causes (for example Create → the new rule's workspace) and clears when the user then moves to another page. Only one message is shown at a time.
* **Errors in pop-ups** appear in an error box at the top of that pop-up; the pop-up stays open.
* **One success pop-up.** Only *Submit for approval* uses a pop-up ("Sent for approval"); every other success uses the alert bar.
* **Prefilled forms.** Every create pop-up opens already filled with sensible sample values, so it can be submitted without typing.
* **Dates** show as dd/mm/yyyy; timestamps as dd/mm/yyyy hh:mm.
* **Activity panel.** Each rule keeps an activity log (see [8.8](#88-activity-log)).
* **Audit trail.** Rule changes are also written to the application's shared audit trail (object type "Business Rule"; kill switches as "Business Rules AI").

---

## 6. Rules catalog

`/configuration/business-rules`

### 6.1 Layout

* **Header:** title "Business Rules" with a count chip ("14 rules"); buttons **Start from a use case** and **+ New rule**; the user switch.
* **Four fact cards:**

| Card | Value |
|---|---|
| Rules | Number of rules |
| Waiting for approval | Approvals of any kind with status Waiting |
| Need attention | Rules whose health shows a failing test, an untested decision, a decision that never fired, or rising default-row hits |
| AI-eligible | Rules at Tier 2 or 3 |

* **Toolbar:** search ("Search by rule name or key…", matches name or key) and filters **Domain**, **Tier**, **Status** (each with *All*).
* **Table,** grouped by domain (a group row shows the domain and how many rules it holds). If nothing matches: "No matching rules — Try a different name or key, or clear the filters."

| Column | Content |
|---|---|
| Rule | Name and key; clicking opens the workspace |
| Module | Calling module |
| Tier | T1 / T2 / T3 |
| Decisions | Number of decisions in the in-progress version (else live), counting a decision table as one |
| Live version | "v{n}" with "since {date}" (or "from {date}" if not yet in force), or "Not live yet" |
| Status | The rule's place in the approval process (see below) |
| Evaluations (30d) | Number of times the rule was asked in the last 30 days (sample figure) |
| Health | Health chips (see below) |
| Owner | Business owner |
| ⋯ menu | **View rule**, **Add decision** (hidden while the rule is locked), **Rule summary** |

Clicking anywhere on a row opens the rule workspace.

### 6.2 Status column and Health chips

**Status** (also a filter):

| Status | When |
|---|---|
| Draft | Only a draft exists; the rule has never been live |
| In progress | The rule is live and a draft is open |
| Submitted for approval | A version is waiting and no approver has opened it yet |
| Pending approval | A version is waiting and an approver has opened it (in the workspace or on the Review page) |
| Approved | The live version's effective date is after the business date |
| Rejected | The draft was rejected. A **Reason** link next to the status shows "Rejected by {name} · {date time}" and the reason; hovering the status shows the same |
| Live | Live with nothing in progress |
| Live · awaiting approval | Listed in the filter only; cannot currently occur (see [25](#25-current-limitations)) |

**Health chips** (several may show; otherwise "Healthy"):

* "{n} failing test(s)" — tests in the in-progress version (else live) that fail
* "{n} untested decision(s)" — decisions and rows no test exercises
* "1 decision never fired" — sample monitoring flag
* "Default-row hits rising" — sample monitoring flag
* "Guardrail change waiting" — a guardrail change for this rule is waiting for Compliance

### 6.3 New rule

**+ New rule** opens the **New rule** pop-up, prefilled.

| Field | Type | Required | Rules / validation | Prefill / notes |
|---|---|---|---|---|
| Rule name | Text | Yes | Must not match another rule's name (case-insensitive): `A rule called "{name}" already exists.` | "Repo collateral eligibility" (with " (2)", " (3)" … if taken) |
| Rule key | Text, greyed out, cannot be typed | Yes | Generated (see below). Format check `Key format: domain.name, lower case.`; duplicate check `{key} already exists.` | Follows Rule name and Calling module as they change |
| Domain (category) | Dropdown, 11 domains | Yes | — | Eligibility |
| Calling module | Dropdown, 17 modules | Yes | Changing it regenerates the key | Repo & Collateral |
| The question it answers | Multi-line text | Yes | — | "Can this bond be accepted as repo collateral, and at what haircut?" |
| Outputs | Text | Yes | Comma-separated. A list of values goes in brackets separated by "/" (e.g. `Eligible (Yes/No), Haircut %, Reasons`). Must give at least one output | "Eligible (Yes/No), Haircut %, Reasons" |
| Default tier | Dropdown: "Tier 1 · Rules only", "Tier 2 · AI-assisted: the agent proposes, a person decides", "Tier 3 · AI within bounds" | Yes | When Tier 2 or 3 is picked a note shows: "AI-eligible rules start at Advise and can’t go live until Compliance approves a guardrail set." | Tier 1 |
| Business owner | Dropdown: Head of Treasury, Head of Treasury Ops, Financial Controller, Chief Risk Officer, Head of Compliance, Head of Operations | Yes | — | Head of Treasury |

Every empty required field gives "{label} is required." using the labels Rule name, Rule key, Domain, Calling module, The question it answers, Outputs, Default tier, Business owner (fields are checked in that order; the first failure is shown).

**How the Rule key is generated.** `{first word of the calling module, lower case}.{rule name in lower case, every run of characters other than letters and digits replaced by one dash, leading and trailing dashes removed}`. If that key already exists, "-2", then "-3" and so on is added.

* "Bond coupon check" in Repo & Collateral → `repo.bond-coupon-check`
* "Bond coupon check" in Money Market Deal Capture → `money.bond-coupon-check`
* A second "Bond coupon check" in Repo & Collateral → `repo.bond-coupon-check-2`
* A name with no letters or digits gives an empty key → "Rule key is required."

Note: the prefilled key on opening is `repo.collateral-eligibility`, which does not follow the pattern (the pattern would give `repo.repo-collateral-eligibility`); it switches to the generated form as soon as the name or module is changed.

**The sample follows the Calling module (1 Dec 2026).** Each of the 17 calling modules has its own sample name, domain, question and outputs (for example Charges → "Charge selection", outputs *Charge applies (Yes/No), Rate %, Reasons*). Changing the Calling module swaps them in, unless that text was already edited by hand. The module also decides which fields the builder offers in conditions (a Limits rule offers limit fields such as limit amount, exposure, headroom, breach kind; a Payments rule offers payment fields) and the values of *Product class* (Limits lists the limit types, Payments the payment types, EOD the batch jobs).

**Buttons:** Cancel · **Create**. On Create the rule opens straight on the **Decisions** tab (`?tab=decisions&add=1`) with its first decision open, ready to save. A **Tier 3** rule opens with `?auto=1` instead and the AI builds it ([8.10](#810-tier-3-autopilot)). See the flow in [16.1](#161-create-a-rule).

The same pop-up, titled **Basic information**, edits an existing rule's details ([8.2](#82-header)).

What the new rule gets automatically:

* **v1 as a Draft**, effective 13/11/2026, author = current user, no decisions, no table, no tests.
* **Terms for the rule** (the vocabulary offered first in the editor and used for test inputs): if any output name contains "eligible" or "haircut": Product class, Counterparty internal rating, Counterparty segment, Deal amount (USD eq.), Tenor (days); otherwise Product, Product class, Counterparty internal rating, Counterparty segment, Deal amount (USD eq.), Tenor (days), Counterparty KYC status.
* Evaluations (30d) = 0; AI-eligible if tier > 1.
* Activity: "Rule created".

### 6.4 Start from a use case

Opens the whole use case library in a large pop-up titled "Start from a use case" ("70 ready-made business scenarios"). It behaves like the library page ([17](#17-use-cases-and-saved-templates)), except the preview opens as a panel inside the pop-up. Choosing a use case closes the pop-up and opens the resulting draft.

---

## 7. Rule summary and Decision view

Both are read-only overview pages reached from the catalog row menu, the Rule summary's decision list, or links.

### 7.1 Rule summary (`…/rules/:key/summary`)

* **Header:** rule name; buttons **+ New decision** (opens the workspace with a new prefilled decision) and **Open decision workspace**.
* **Hero line:** tier, key, the question.
* **Fact cards:** Decisions (in the version the workspace opens on), Live version, Evaluations (30d), Tests ("passing/total" or —).
* **About this rule:** Key, Domain, Calling module, The question it answers, Outputs, Default tier, Business owner, Health.
* **Decisions in this rule** (with **+ Add decision**): S/N, Decision (name, description, expression), Product (the value of any Product or Product class condition, else —), Form (Decision / Template / Decision table), Effective, Status ("New in v{n}", "Edited in v{n}", "Off" for a disabled decision, "Live", or the version label), ⋯ View / Edit. Clicking a decision opens the Decision view; clicking the table row opens the workspace's Decision table tab. Empty: "No decisions yet — No decisions in this rule yet. Press + Add decision to add the first one."
* **Side panels:** **Versions** (every version, newest first, with its state label and either "Effective {date}" or "By {author}", plus its note; each opens the workspace on that version), **Where it’s used** (see [9.6](#96-right-column)), **Fields its decisions can use** (the rule's terms with type).

### 7.2 Decision view (`…/rules/:key/decisions/:id`)

* Opens the asked version (`?v=`), else the version the workspace opens on, else live, else any version that holds the decision.
* **Header:** decision name; **Edit decision** (not on a retired version; opens the rule's draft, creating it from live if needed, with this decision selected) and **View rule**.
* **Decision logic:** the decision editor in read-only form (fields, IF, THEN, In plain language) and the **Decision expression** (see [10.6](#106-in-plain-language-and-the-decision-expression)).
* **Details:** Rule, Version, Effective from, Priority, Form, Product. **Where it’s used** (for Posting rules: "Attached on {books}."). **History:** every version that holds the decision, with author and approver; each opens the decision in that version.

---

## 8. Rule workspace

`/configuration/business-rules/rules/:key`

The workspace is where a rule is built, tested, submitted, approved and rolled back. If the key is unknown: "Rule not found — Go back to the Rules catalog and pick another rule."

### 8.1 Which version opens

Without `?v=`, the workspace opens on the **in-progress** version (the draft, else the newest version pending approval), else the **live** version, else the newest version.

### 8.2 Header

* Back arrow to the catalog; rule name; tier pill (T1/T2/T3); a pill with the viewed version's state and number (e.g. "Draft v4").
* **Meta line:** rule key · "live v{n} since {date}" (or "live v{n} live from {date}", or "not live yet") · business owner · "called by {module}" · the question in quotes.
* **Activity** icon (opens the activity log, [8.8](#88-activity-log)) and a small **Basic information** button. There is no user switch here (see [4](#4-demo-users-and-permissions)).

**Basic information (pop-up, 7 Dec 2026).** The button reopens the New rule pop-up, titled *Basic information*, filled with the rule's details: Rule name, Rule key (greyed out; it never changes), Domain, Calling module, The question it answers, Outputs, Default tier, Business owner. Buttons **Cancel · Save**.

* **Save** checks the same way as New rule ("{label} is required.", `A rule called "{name}" already exists.`, "Outputs is required."), writes the details to the rule and closes. The header, the builder and every tab follow at once. Alert: "Basic information saved: {fields} updated." Activity and the audit trail record "Basic information changed" with the before and after values. Saving with nothing changed just closes.
* A new **Calling module** gives the rule that module's fields and Product class values; any field a decision already uses stays in the rule's vocabulary.
* Changing the module here does **not** swap in that module's sample text (unlike New rule).
* While the rule is locked (a version is with the approver), or for a read-only role, every field is greyed and the only button is **Close**.

### 8.3 Banners (under the header, when they apply)

| Banner | Shown to / when | Content |
|---|---|---|
| Waiting for your approval | The viewed version is pending and the current user has the role it needs and did not submit it | "v{n} is waiting for your approval"; "Submitted by {name} on {date time} · {source ref} · {k} decision change(s)"; buttons **Review changes**, **Reject**, **Approve** |
| Submitted for approval | The viewed version is pending, for anyone else | "Submitted for approval"; "Locked until it’s approved, rejected or withdrawn · {approver} is reviewing it" (once opened) or "waiting for Femi Adeyemi" |
| Rejected | The viewed draft carries a rejection | "Rejected by {name} on {date time}", the reason, and "Make the changes, then submit again." Stays until the version is resubmitted |
| Slim approval banner | An approver views another version of a rule that has a version waiting for them | "v{n} is waiting for your approval" + **Open v{n}** |
| Retired line | Viewing a retired version | "v{n} is retired · kept so past results can be explained · made by {author}, approved by {approver} · {note} · read-only" + **Back to the current version** |

### 8.4 Version boxes

A strip of three boxes, read left to right as *in progress → live → earlier*. Clicking a box views that version.

| Box | Content |
|---|---|
| **In progress** | Label "In progress" (draft) or "Pending approval". "v{n}" with "Draft", "Draft · rejected" or "Pending approval". Detail: for a pending version "By {author} · locked, waiting for Femi Adeyemi" (or "{name} is reviewing it"); for a rejected draft "Rejected by {name} · back with {author}"; for a draft of a rule never live "By {author} · {n} decisions"; otherwise "By {author} · {n} changes on live v{m}". Empty: "—" and "None · + Add decision asks where a change goes" (see [25.4](#254-open-points-and-inconsistencies-found)). |
| **Live** (or **Approved** before its effective date) | "v{n}", "rev {r}" if revised, "{n} decisions". Detail "Since {date}" or "Live from {date}", "· approved by {name}". Empty: "Nothing live yet". |
| **Earlier versions** | A **History** link (opens the Versions tab) and one chip per retired version (newest first), detail "retired, read-only"; empty: "None" / "Retired versions appear here". |

### 8.5 Tabs

**Decisions · Decision table · Tests & simulation · Versions · Monitoring.** A rule always opens on **Decisions**, and any address that names no tab shows Decisions, so saving a decision and pressing **Add decision** again stays on Decisions (7 Dec 2026). Basic information is not a tab; it is the header button's pop-up ([8.2](#82-header)). Beside the tabs a cue reads "Viewing v{n} · {state}" (for an approved version not yet in force: "Approved, live from {date}"). The first three tabs are the **build steps** of a draft; Versions and Monitoring are for looking only.

### 8.6 The action bar

A bar fixed to the bottom of the screen holds the rule's actions. What it shows depends on the version being viewed and the user.

| Situation | Note on the left | Buttons |
|---|---|---|
| Draft, author, **Decisions** tab, a decision open | "Draft v{n} · saves into v{n}." plus, when the version has tests, "Fires in {x} of {y} tests." (how many tests this decision, as currently edited, would fire for) | **Remove** (saved decisions only) · **Discard changes** (only when there are unsaved edits) · **Save as template** · **Save decision** · **Next** (saves any unsaved edits, then goes to Decision table) · **Submit for approval** |
| Draft, author, Decisions tab, nothing selected | "Draft v{n} · pick a decision or add one" | **Next** · **Submit for approval** |
| Draft, author, **Decision table** tab | "Draft v{n} · {n} decisions · step 2 of 3" | **Back** · **Next** · **Submit for approval** |
| Draft, author, **Tests & simulation** tab | "Draft v{n} · {n} decisions · step 3 of 3" | **Back** · **Run tests** · **Submit for approval** |
| Draft, author, Versions or Monitoring tab | "Draft v{n} · {n} decisions" | **Submit for approval** |
| Draft, read-only role | "Draft v{n} · read-only for {role}" | — |
| Pending approval, not the approver | "Locked while with the approver · v{n} can’t change until it is approved, rejected or withdrawn" | **Withdraw** (authors and approvers only) |
| Pending approval, the approver | No bar (the approval banner is used instead) | — |
| Live, a draft is open | "Live v{n} · draft v{m} is open with the next changes" | **Run tests** · **Open draft v{m}** |
| Live, another version is with the approver | "Live v{n} · v{m} is with the approver, so the rule is locked" | **Open v{m}** |
| Live, nothing in progress, author | "Live v{n} · a change starts a new version; v{n} keeps running until it is approved" | **Run tests** · **Add decision** |
| Live, read-only role / Retired | No bar | — |

**Submit for approval stays disabled** (tooltip "Go through Decision table and Tests & simulation first") until the user has opened the **Tests & simulation** tab for that version during the current visit. "{n} decisions" counts the decision table as one.

### 8.7 Locking and "a change to a live rule always starts a new version"

* **A live version is never changed in place.** Any change to a live rule (+ Add decision, Edit on a decision, a table row, a new table, a new test, a template, a use case, an AI suggestion, the rule assistant) goes into the rule's open **draft**, or, if there is none, a **new draft** v{n+1} is created as a copy of the live version's decisions, table and tests. The alert reads: "You are creating v{n+1}, a new version of this rule. Live v{n} keeps running until v{n+1} is approved." The live version keeps answering deals until the new version is approved. No question is asked.
* **Only one draft at a time.** If a draft is open, every change goes into it.
* **Locked while with the approver.** Once a version is submitted the whole rule is locked: no draft can be created and nothing can be added, edited or removed until the version is approved, rejected or withdrawn. Attempts give "v{n} is with the approver, so the rule is locked. You can change it again if it is rejected or withdrawn." The catalog's *Add decision* menu item is hidden while locked.
* **Retired and pending versions are read-only.** Editing a non-draft version directly gives "v{n} is {state}, so it can't change. Press + Add decision to change it."
* **Editing clears evidence.** Any change to a draft (decision, row, hit policy, table, test) clears its last test run and simulation, so they must be run again.

### 8.8 Activity log

The **Activity** icon opens a side panel listing everything done to the rule, newest first, each with who, when and a detail line. Entries include: Rule created · Version v{n} created ("A new draft from live v{m}") · Decision added / Decision edited / Decision removed · Decisions added from use case · Template saved · Decision table created · Table row added / edited / removed · Hit policy changed · Test added / Test edited · Tests run ("v{n}: {p} of {t} pass") · Submitted for approval · Opened for review · Approved · New live version / Went live · Rejected · changes requested (with the reason) · Withdrawn · Rolled back · Guardrail proposed / approved · Autonomy change sent for approval / approved / rejected.

### 8.9 Approving inside the workspace

The approver's banner offers:

* **Review changes:** a side drawer titled "Review changes · v{n}" (subtitle "{rule} · submitted by {name} on {date time}") showing a summary line "Live v{m} → Submitted v{n} · Goes live 13/11/2026" with counts of added, changed, removed and test changes; **What changed** (see [18.3](#183-what-changed-list)); the decision table name, hit policy and row count; **Evidence** (Sample deals, Decisions with a sample, Simulation, Source reference). Footer: **Reject** · **Approve**.
* **Reject:** a pop-up "Reject v{n}" with **Reason** (required, prefilled "Please add the Treasury Committee reference before this goes live.") · Cancel · Reject.
* **Approve:** approves at once (see [16.10](#1610-submit-and-approve-a-version)).

---

### 8.10 Tier 3 autopilot

*(1 Dec 2026.)* Creating a **Tier 3** rule opens it with `?auto=1`, and the AI builds v1 by itself, one step at a time, switching to the tab it is working on. A panel above the tabs lists the eight steps with a spinner, then a tick and a one-line result for each, and a progress bar:

1. Read the basic information
2. Draft the decisions (three)
3. Build the decision table (Product class plus the module's next list field, hit policy First, three rows and the default row)
4. Write a test for every decision and row
5. Run the tests
6. Simulate on past deals
7. Prepare version v1
8. Set up monitoring

At the end the panel turns green with chips (decisions, table rows, tests passing, v1 draft) and **Review it myself**, which closes the panel. **Submit for approval** is only in the bottom action bar, never in the panel. Each step uses the same actions a person would, so everything it makes can be changed by hand. A Tier 3 draft with nothing in it offers **Build it with AI** on the Decisions tab, and the Rule assistant offers **Allow T3 build**.

---

## 9. Decisions tab

Three columns: the decision list (left), the editor (centre), helper cards (right); status chips underneath.

### 9.1 Decision list (left)

* Heading "Decisions {n}". Each decision shows a small kind marker (plain decision, from a template, refers to an agent, new unsaved) and tags:

| Tag | Meaning |
|---|---|
| new | Not in the version this one is compared with (live, or the version it was built on) |
| edited | Exists there but differs (name, conditions, actions, priority, enabled or description) |
| unsaved | Has edits not yet saved |
| no test | No test fires this decision |
| agent | Has a *Refer to an AI agent* action |
| template | Created from a template |
| use case | Copied from a use case |
| pending | The version is pending approval |

* **+ Add decision ▾** (authors, when the rule is not locked and the version is not retired) opens a menu:
  * **New decision** — "Filled in and ready to save"
  * **From template: {name}** — one entry per template saved for this rule
  * **From a use case…** — "Ready-made business scenarios for this rule"; opens the library narrowed to this rule
  * **Decision-table row** — "A new row in "{table}"" (if the version has a table), or **Create a decision table** — "Write many similar decisions as rows"
* If the version has a table, a **Decision table** group shows it (name, row count, hit policy); clicking opens the Decision table tab.
* A lock note at the bottom when it applies: "Locked · with the approver until it is approved, rejected or withdrawn.", "Locked · v{n} is with the approver.", "Retired · read-only, kept for Explain.", or on a live version "Live version · a change goes into this version or a new one." (see [25.4](#254-open-points-and-inconsistencies-found)).

### 9.2 Centre: the editor

* The first decision is selected by default (or the one in `?d=`).
* On a draft, for an author: the editable [decision editor](#10-the-decision-editor); errors appear above the action bar.
* On any other version: the editor read-only, headed "Read-only · live v{n}" (or "with the approver", "draft", "retired version"), with an **Edit** button for authors when the rule is not locked and the version is not retired. Edit opens (or creates) the draft with the same decision selected.
* With no decision selected: "No decision selected." (or "This version's decisions are in the decision table "{name}".") and an **Add decision** button.

### 9.3 New decision prefill

A new decision opens filled in, unsaved, with a name unique in the version and effective 13/11/2026. The content depends on the rule:

* **FX deal validation-type rules** (Valid output, Validation domain, FX Deal Capture): the first free of "Large deal, D-rated counterparty", "Very large FX Spot deal", "Fund counterparty on FX Swap".
* **Rules with Eligible and a haircut output:** "Treasury Bills accepted at 2%", "Bonds accepted at 5%", "Money market placements not accepted".
* **Posting rules:** the next posting not yet present (BNDBANKAFSSELL, BNDBANKHTMSELL, BNDMATURITY, TBILLACCRUAL, FXFWDREVAL), skipping any whose conditions already exist.
* **Any other rule:** "D-rated counterparty review", "C-rated…", "B-rated…" (set the first output to its default, add reason RATING_{x}_REVIEW, Warning).

If every candidate name is taken, " (2)", " (3)" … is added.

### 9.4 Remove and discard

* **Remove** deletes the selected saved decision from the draft at once (no confirmation). Alert: `"{name}" removed from draft v{n}.`
* **Discard changes** throws away unsaved edits (or the unsaved new decision).

### 9.5 Save as template

Opens a pop-up "Save as template" for the decision currently in the editor (including unsaved edits).

| Field | Type | Required | Rules | Prefill |
|---|---|---|---|---|
| Template name | Text | Yes | Unique among templates: `"{name}" already exists.` | "{decision name} template" |
| Description | Multi-line text | Yes | — | The decision in plain language |
| Values that become blanks | Tick list of every condition value and action value (output value, reason code, severity, agent, exception type) | At least one: "Pick at least one value to become a blank." | — | Every condition value and every reason code ticked |

Buttons: Cancel · **Save template**. Alert: `Template "{name}" saved.`

### 9.6 Right column

* **Rule assistant** (authors only; hidden on retired versions and while the rule is locked; redesigned 1 Dec 2026):
  * A **tier chip**: "T1 · Suggestions", "T2 · AI proposes, you decide" or "T3 · AI builds".
  * Three small steps that light up as you go: **Describe → Check → Adjust and save** (Tier 3: **AI builds**).
  * A sentence box, prefilled with the first idea, and **three idea chips** made from the rule's own module fields; clicking a chip puts it in the box.
  * A **live preview** that follows the typing: the decision's name, IF chips and THEN chips, and an amber note for anything not understood.
  * **Use this decision** puts it in the editor (in the draft; a new draft is created from live if needed) with the note `"{name}" is in the editor. Change anything you like, then press Save decision.` The assistant never saves. After that the button reads **Put it in again**. **Clear** empties the box. A Tier 3 rule shows **Allow T3 build** instead.
  * It reads any field of the rule's module: "<field> above / below / at least … <number>", "<field> is <value>", and Yes/No fields by name (with "no" / "not" for No). Field names are matched before values, and a number right after a number field's name belongs to that field, not to the deal amount. Action words: block / reject / stop → set Valid (or the first output) to No and add an Error reason; refer → refer to an agent; anything else → a Warning reason.
* **Where it’s used:** for Posting rules, "Trading books attach these posting decisions in Static Data › Trading Book › Posting rules." and the books each decision is attached on (three, then **Show all**). For FX deal validation: "Checked by FX Deal Capture every time a deal is saved: errors block the save, warnings ask the dealer to confirm, and a referral makes the deal wait for the checker." Otherwise: "Called by {module}."
* **Vocabulary for this rule {n}:** the rule's terms with type and source (five, then **Show all {n}**), and an **All terms** link to the Vocabulary page.

### 9.7 Status chips (under the tab)

* Table: "No conflicts in the decision table" or "{n} issue(s) in the decision table" (from Check table, [11.4](#114-check-table)).
* Tests: "All {n} tests pass" or "{n} test(s) fail(s)"; "Every decision has a test" or "{n} decision(s) without a test".
* A "v{n}" marker when the version is not a draft.

---

## 10. The decision editor

Used editable in a draft, and read-only elsewhere (workspace, Decision view). Every change fills in a valid value straight away, so a decision can always be saved without typing.

### 10.1 Decision fields

| Field | Type | Required | Rules / validation | Default for a new decision |
|---|---|---|---|---|
| Decision name | Text | Yes | Unique within the version (case-insensitive): `"{name}" already exists in this version.` | See [9.3](#93-new-decision-prefill) |
| Effective from | Date | Yes | Today (12/11/2026) or later: "Effective date must be today or later." | 13/11/2026 |
| Priority | Whole number (digits only) | No | Lower runs first; blank is treated as 50 | 50 (prefills vary, e.g. 30, 40) |
| Description | Multi-line text | Yes | — | Filled by the prefill |

There is **no Owner field** (the activity log records who made and changed each decision). Decisions are always "enabled"; there is no switch to turn one off in the editor.

### 10.2 IF box (conditions)

Headed **If** with a count ("2 conditions").

* **The first row starts with IF** (fixed).
* **Every later row starts with an AND / OR dropdown.** **AND binds before OR**: the conditions are cut into groups at each OR, and the decision holds when every condition of **any one** group holds. So *A AND B OR C* means *(A and B) or C*; *A OR B AND C* means *A or (B and C)*.
* There is **no All/Any switch and no "Any-of group"** any more. Decisions saved before this change keep their groups and show them as "All of these" / "Any of these" blocks, with **Remove group** and their own **+ Condition**; a group cannot be emptied ("A group needs at least one condition, or remove it.").
* Conditions without their own AND/OR (older data) follow the decision's old mode: Any → OR, otherwise AND.

Each condition row:

| Cell | Type | Rules |
|---|---|---|
| Term | Dropdown of every active vocabulary term (a deprecated term stays visible only on a condition already using it) | Picking a term resets the operator and value to sensible defaults |
| Operator | Dropdown by term type: **List** is · is not · is one of; **Number / Amount** = · ≠ · more than · at least · less than · at most; **Date** is · is before · is on or before · is after · is on or after | — |
| Compare with | Dropdown **A value / Another term** — only for Number, Amount and Date terms, and only when another active term of the same type exists | "Another term" compares two fields, e.g. *Far-leg value date is on or before Near-leg value date* |
| Value | List term: dropdown of its values; "is one of": a tick list (at least one must stay ticked; shows two values then "+n"); Date: date picker; Number/Amount: text box that keeps only digits, ".", "," and "-" | Must be filled |
| × | Removes the condition | Disabled when it is the decision's only condition |

**+ Condition** adds a row joined with AND, using the next term the decision does not use yet (the rule's own terms first), with a default operator (Date: is on or before; Number/Amount: more than; List: is) and a default value (first list value; for "is one of", the first two values; dates 13/11/2026; amounts 1,000,000; tenor/days 365; rates/percentages 0.5; other numbers 1).

### 10.3 THEN box (actions)

Headed **Then** with a count ("2 actions").

* **The first action starts with a fixed DO** (no dropdown).
* **Every later action has an AND / ELSE dropdown:**
  * **AND** = also do this, on the same branch as the row above.
  * **ELSE** = start the "otherwise" branch: this action, and every action after it, runs **when the conditions do not hold**.
  * Once in the otherwise branch, later rows read AND (also do, otherwise). Choosing AND on the row where ELSE started moves that row back to the DO branch. Actions therefore always read DO, AND …, then ELSE, AND ….
* **At least one DO action is required** ("Add at least one DO action under Then."). If the first action is removed and the next was ELSE, it becomes DO.
* **+ Action** adds a row on the same branch as the last row: set the next output this decision does not set yet (with its default value), or, when every output is set, add reason REVIEW_NEEDED (Warning).
* **×** removes an action; disabled when it is the only one.

Action types and their cells:

| Action | Cells | Rules |
|---|---|---|
| **Set an output** | Output (the rule's outputs except Reasons/Reason/Referral) "to" value (dropdown if the output has a value list, else text) | Both filled |
| **Add a reason** | Reason code (text, forced to upper case; characters other than A–Z, 0–9 and _ become _) and Severity (Error / Warning / Info) | Code must match upper-case letters, digits and underscores, starting with a letter: "Reason codes must be upper case, e.g. SWAP_LEG_ORDER." |
| **Refer to an AI agent** | Agent: Off-market rate reviewer, Counterparty eligibility advisor, Confirmation matching assistant, Payment screening assistant | Filled |
| **Raise an exception** | Exception class (BLOCKING / WARNING / INFO) and type (Settlement failure, Missing confirmation, Rate tolerance breach, Static data mismatch, Late booking) | Both filled |

Changing an action's type replaces it with a filled-in action of the new type on the same branch.

### 10.4 Validation on Save decision

Checked in this order; the first failure is shown above the action bar and nothing is saved:

1. "Decision name, effective date and description are required."
2. "Effective date must be today or later."
3. "A group needs at least one condition, or remove it." (older decisions with groups)
4. "Complete every condition: field, operator and value." (also when a condition's term is not in the vocabulary, or there are no conditions)
5. "Add at least one action under Then."
6. "Complete every action under Then."
7. "Add at least one DO action under Then."
8. "Reason codes must be upper case, e.g. SWAP_LEG_ORDER."
9. `"{name}" already exists in this version.`
10. Posting rules only: "Another decision already has exactly these conditions. Change one, or edit that decision instead." (the order of conditions does not matter)

On success: `"{name}" saved in draft v{n}.`; activity "Decision added" or "Decision edited".

### 10.5 Read-only display

Read-only, the fields show as a fact list (Decision name, Effective from, Priority, Description) and each condition and action as plain tokens with its IF / AND / OR / DO / AND / ELSE word.

### 10.6 In plain language and the decision expression

* **In plain language** (under the editor, updates as you type): "If {conditions joined with the chosen and/or}, then {DO actions joined with "and"}; otherwise {ELSE actions}." Examples:
  * *If product is FX Swap and far-leg value date is on or before near-leg value date, then set Valid to No and add reason SWAP_LEG_ORDER (Error).*
  * *If counterparty segment is Fund and deal amount (USD eq.) is more than 3,000,000, then set Outcome to Override needed; otherwise add reason REVIEW_NEEDED (Warning).*
  * With no conditions: "Always, then …"; with no DO actions: "then do nothing".
* **Decision expression** (Decision view and Rule summary only): a compact technical form, e.g. `product = "FX Swap" AND farVd <= nearVd → Valid := "No"; REASON SWAP_LEG_ORDER (Error)`; ELSE actions follow `ELSE →`; no conditions shows `TRUE`.

### 10.7 Decisions and decision tables

A decision using **OR** between conditions, or any **ELSE** action, is **never converted** into a decision-table row (see [11.2](#112-create-decision-table)).

---

## 11. Decision table tab

### 11.1 No table yet

The tab explains: **What it is** "A grid where each row is one decision of the same shape, with a hit policy and a default row."; **When to use it** "When you have many decisions of the same shape, e.g. one per product or per KYC status."; **Do I attach it?** "No. It lives inside the rule" (Posting rules add ", and trading books attach rows by name"); an **Example row** for the rule. Button **Create decision table** in a draft, or on a live version for an author (this first creates the new draft). The table is optional; on a draft, **Next** in the action bar moves on to Tests & simulation without one. For a plain-language explanation of why and when to use a table, share `docs/Why-a-Decision-Table.pdf` (two pages, 7 Dec 2026). On a pending version: "v{n} is with the approver, so a table can be added once it is approved, rejected or withdrawn."

### 11.2 Create decision table

| Field | Type | Required | Rules | Prefill |
|---|---|---|---|---|
| Table name | Text | Yes | "Table name is required." | "Postings" (Posting rules), "Deal checks" (Validation domain), else "{rule} table" |
| Hit policy | Dropdown with explanations: First, Unique, Priority, Collect | Yes | — | Unique for Posting rules, else Collect |
| Condition columns | Multi-select of the rule's terms | Yes | "Condition columns is required." | FX deal validation: Product, Counterparty KYC status; Posting rules: Product class, Accounting category, Deal event, Trade direction; else the rule's first two list terms |
| Answer columns | Multi-select of the rule's settable outputs plus Reason and Severity (not for Posting rules) | Yes | "Answer columns is required." | All of them |
| Turn the {n} simple decision(s) into rows | Tick box, shown only when n > 0 | — | — | Ticked |

A decision is **simple** (convertible) when it is not from a template, has no groups, every condition uses "is" against a value on one of the chosen condition columns, no condition is joined with OR, no action is ELSE, and every action is *Set an output* on an answer column or *Add a reason* (with Reason chosen as a column). Converted decisions are removed from the decision list and become rows; the others stay.

Only one table per version: "This version already has a decision table." A default row **Otherwise** (all conditions "–") is always added; for validation-style outputs it answers Yes where the output has Yes/No, for Posting rules it posts to "Suspense – unmatched entries".

Alert: `Decision table "{name}" created in draft v{n} with {k} decisions turned into rows. A default row was added.` (the "with … rows" part only when rows were converted).

### 11.3 The table

* Heading: table name; a line with the hit policy explanation and "“–” means any value."
* **Hit policy** box at the top right, reading "Hit policy  {policy} ⌄" on one line: a dropdown on a draft (changing it saves at once: "Hit policy set to {policy}."), plain text elsewhere. Clicking the words "Hit policy" opens the same list.
* **Check table** button (any version) and **Add row** (draft, or live for an author, which first creates the draft).
* Columns: Row (number and name; the default row shows "Otherwise · default row"), one column per condition term ("–" = any), one per answer column, **Attached on** (Posting rules: the trading books), ⋯ menu (draft only): **Edit row**, **Remove row** (not on the default row; no confirmation).

### 11.4 Check table

Shows a results box (at most five lines, then "…and {n} more") and marks flagged rows. Checks:

| Level | Message |
|---|---|
| Error | "Gap: there is no default row, so some deals would get no answer." |
| Error | `Contradiction: rows "{a}" and "{b}" have the same conditions but different answers.` |
| Error (Unique) | `Overlap: rows "{a}" and "{b}" can both match, and the hit policy is Unique.` |
| Warning (First) | `Never fires: row "{b}" is fully covered by row "{a}" above it.` |
| Warning (First) | `Overlap: rows "{a}" and "{b}" both match some deals; only row "{a}" answers.` |
| Info (Collect, Priority) | "{n} pair(s) of rows can match together; with {policy} that is expected." |
| Info | "No gaps, contradictions or overlaps." |

Two rows "can both match" when, column by column, at least one is "–" or both have the same value.

### 11.5 Row pop-up

Title "New row" or `Edit row "{name}"`. Fields: **Row name** (required); one field per condition column (list term: dropdown with "– (any)" first; other terms: text) — not shown for the default row; one field per answer column (Severity: blank/Error/Warning/Info; outputs with values: dropdown with blank; account outputs: GL account dropdown; Reason: text forced to upper case; others: text). Buttons Cancel · **Save row**.

New-row prefill: for FX deal validation, "Forward with expiring KYC" (Product FX Forward, KYC Expiring → Valid No, FWD_KYC_EXPIRING, Error); otherwise the first unused value of the first condition column, with default outputs, Reason REVIEW_NEEDED, Severity Warning.

Validation: "Row name is required."; "Set at least one condition. A row with only dashes is the default row."; `"{name}" already exists in this version.`; "Another row already has exactly these conditions. Change one, or edit that row instead."; "Create a decision table first." New rows are inserted above the default row. Alerts: `Row "{name}" saved in draft v{n}.` / `Row "{name}" removed from draft v{n}.`

---

## 12. Tests & simulation tab

Tests are available on every rule. Rules other than FX deal validation start with one passing test per decision or table row (up to ten), plus a clean case when the version has a table. FX deal validation's draft v4 has 12 tests, one of which ("Forward 400 days") fails.

### 12.1 KPIs and notes

| Tile | Value | Sub-line |
|---|---|---|
| Tests passed | "{passed} / {total}" after a run, else "— / {total}" | "Last run {date time}" or "Not run yet" |
| Coverage | "{covered} of {items}" | "decisions and rows exercised" |
| State | "All pass", "{n} failing" or "Not run" | "Optional evidence · never blocks submit" |

If any decision or row (other than the default row) is exercised by no test: "Decisions no test exercises: {names}".

### 12.2 Buttons

* **Run tests** — on a draft, or on a live version while nothing is with the approver. Disabled with no tests.
* **Add test** — on a draft; on a live version for an author it first creates the new draft and opens the pop-up there.
* **Simulate on history** — draft only.

### 12.3 Tests table

Columns: #, **Test case**, **Inputs** (only the inputs that differ from the clean sample deal, e.g. "Product: FX Forward · Tenor (days): 400"; "Clean deal" if none), **Expected** (e.g. "Valid · TENOR_ABOVE_MAX", "Not valid · KYC_EXPIRED", or for other rules "Eligible Yes · Haircut % 2"), **Actual** (after a run), **Result**, ⋯ menu.

* **Result** states: Not run · Queued · Running · Passed · Failed. A **Failed** result is a button that opens the test's View panel.
* **Menu:** **View**; plus **Edit** on a draft. **Tests can no longer be removed.**

### 12.4 Run tests

1. The tab shows a progress line "Running tests · {i} of {n}" and each row moves **Queued → Running → Passed / Failed** in turn.
2. At the end the run is stored on the version, the KPIs update, and the alert reads "Tests run on v{n}: {passed} of {total} pass."
3. Refused when the decision table has no default row: "The decision table has no default row, so some deals would get no answer. Add one, then submit."

A test **passes** when the rule's answer matches every expectation: Valid (validation rules), each expected output value (other rules), and exactly the expected set of reason codes (order does not matter).

### 12.5 New / Edit test pop-up

Title "New test" or "Edit test". Buttons Cancel · **Save test**.

| Field | Type | Required | Rules | Prefill (new) |
|---|---|---|---|---|
| Test case | Text | Yes | "Test case is required."; unique in the version: `"{name}" already exists in this version.` | "Exercises {first decision or row no test exercises}", else "Clean case" ("Clean FX forward (90 days)" for FX deal validation) |
| One input per rule term | List: dropdown; Date: date; Number/Amount: text | — | Starts from the clean sample deal; only values that differ are stored | Values that make the chosen decision or row fire |
| Expected Valid | Dropdown Yes/No | Yes (validation rules) | — | What the version answers now |
| Expected {output} | One per settable output (dropdown with "— (not set)" for value lists and accounts; else text) | — (other rules) | — | What the version answers now |
| Expected reasons | Multi-select of every reason code the version can produce | — | — | What the version answers now |

Under the fields: "**The draft would answer:** {answer}" (updates as inputs change). Alert on save: `Test "{name}" saved in draft v{n}.`

### 12.6 View panel

**View** (or clicking a Failed result) opens a side panel titled with the test name; subtitle "Passes: the rule answers what the test expects" or "Fails: {n} thing(s) differ(s)".

* **Inputs** — as in the table.
* **Expected and actual** — one line per check (Valid, each expected output, Reasons) marked as matching or not; a mismatch shows "{expected} → {actual}". Values not set show "— (not set)"; no reasons shows "None". If the stored run is out of date: "Changed since the last run. Run again to update the table."
* **What to change** (failing tests only) — one numbered line per difference, each with **Open decision** when a decision is named (closes the panel and selects that decision on the Decisions tab). The lines take these forms:
  * `“{decision}” set {output} to {actual}, because {why}. To get {expected}, change that decision's {output}, or its conditions so it doesn't apply to this deal.`
  * `“{decision}” sets {output} to {expected}, but it didn't apply: {condition}, but it is {actual value}. Change that condition, or the test's inputs.`
  * `No decision sets {output} to {expected}. Add a decision that does, or expect {actual} in the test.`
  * `{CODE} was expected but “{decision}” didn't add it: {condition}, but it is {actual value}. Change that condition, or the test's inputs.` — e.g. *TENOR_ABOVE_MAX was expected but “Tenor maximum · FX Forward” didn't add it: tenor (days) is more than 540, but it is 400. Change that condition, or the test's inputs.*
  * `{CODE} was expected but no decision adds it. Add it to a decision, or take it off the test's expected reasons.`
  * `{CODE} was added by “{decision}”, because {why}, but the test doesn't expect it. Expect it in the test, or change that decision.`
  * `The rule answered {Valid / Not valid}. Expect that in the test, or change the decisions that decide it.`

  The decision named is the one that gave the wrong answer, or, when nothing gave the expected answer, the decision that could have given it and came closest to applying. Under the list: on a draft "**Fix this** opens the test with the fields to change marked; saving runs the tests again."; otherwise "Tests change only in a draft. Press + Add test to start one."
* **Why the rule answered this** — each decision or table row that fired with "because {terms and their values}", the default row with "no row of "{table}" matched", or "No decision applied to these inputs."
* **Footer:** Close · **Run again** · **Fix this** (draft and failing only).

### 12.7 Fix this

Opens the test's edit pop-up titled **Fix test**:

* At the top a note **Where the issue is** listing the same lines as *What to change*, and "Change the marked expectation to what the rule answers, or the marked input, then save. The line at the bottom shows what the rule would answer."
* Each **expected** field that differs is marked "The rule answers {actual}".
* Each **input** that a failing condition looks at is marked "A condition looks at this input".
* The button reads **Save and run tests**: it saves the test and immediately runs all tests again.

Nothing is changed automatically; the user decides whether to change the expectation or the input (or cancels and changes the decision instead).

### 12.8 Simulate on history

1. Press **Simulate on history** (draft only).
2. Recent recorded deals are replayed through the live version and the draft: for FX deal validation, 40 recorded deals from 13/10/2026 to 11/11/2026; for other rules, 30 generated deals built from the terms the rule reads.
3. The alert and a **Simulation on history** section show the summary: "Replayed {n} recorded results ({from} – {to}). {same} give the same answer; {differ} differ ({x} would now be blocked, {y} would now pass, {z} lose their warning, {w} gain a warning)."
4. A table lists every deal whose answer changes: Deal, Business date, **Live version said**, **Draft would say**.

A simulation is also run silently when a version is submitted (if the rule has a live version), so the approver sees it as evidence.

---

## 13. Versions tab

"Version history — Each deal is decided by the version in force on its business date, so older versions stay here for Explain."

| Column | Content |
|---|---|
| Version | "v{n}" ("· rev {r}" if revised) and its note (e.g. "Used for deals before 01/10/2026", "Rejected: …", "Built on v3 (now live)") |
| State | Draft / Pending approval / Live / Retired |
| Effective | Date (— for a draft) |
| Environment | Draft workspace / Awaiting approval / Production / Production (retired) |
| Author | Who created it |
| Approver | Who approved it |
| Source reference | e.g. TC-2026-22 |
| Actions | **View** (opens that version); **Roll back to** (retired versions, approver only) |

**Roll back to:** a pop-up "Roll back to v{n}" — "That version becomes live again immediately and the current live version retires." — with **Reason** (required, prefilled "Rolling back while the Treasury Committee reviews the latest change.") · Cancel · **Roll back**. See [16.13](#1613-roll-back).

---

## 14. Monitoring tab

Figures for the live version (else the in-progress one). All figures are sample data.

* **KPIs:** Evaluations (30 days); Clean deals (default row) %; Referred to an agent % (sub "{x}% overridden", or "No agent on this rule"); Speed p95 in ms (sub "Target under 5 ms").
* **How often each decision fired (30 days):** a bar per decision and table row. Any with zero: "Never fired in 30 days: {names} — noted for the quarterly review."
* **Version running in each service:** service, version, state ("In step", or e.g. "Behind · 4 min"); note "The engine alerts when services run different versions for more than 60 seconds."

---

## 15. How a rule works out its answer

This is how tests, simulation and the editor's "would answer" line evaluate a version against a deal's inputs:

1. **Decision table first** (if any). Rows match when every non-"–" cell equals the deal's value. Hit policy: *First* and *Unique* take the first matching row (in table order); *Priority* takes the matching row with the most severe Severity (Error > Warning > Info); *Collect* takes every matching row. If no row matches, the default row answers. Each chosen row sets its answer columns and adds its Reason with its Severity (Warning if blank).
2. **Then the decisions,** lowest priority number first. For each: if its conditions hold, its DO actions run; if not, its ELSE actions (if any) run. A condition on an empty input never holds.
3. Set actions overwrite earlier values for the same output (the last one wins). Reasons, referrals and exceptions accumulate.
4. **Validation rules** (with a *Valid* output): Valid is **No** if any action set Valid to No or any reason has severity Error; otherwise **Yes**.
5. The answer is summarised as e.g. "Valid", "Valid · TENOR_ABOVE_MAX (Warning)", "Not valid · SWAP_LEG_ORDER (Error)", or for other rules "Eligible Yes, Haircut % 2 · …".

Which version decides a deal: the live or retired version with the latest effective date on or before the deal's business date.

---

## 16. Flows, step by step

### 16.1 Create a rule

1. Rules catalog › **+ New rule**. The pop-up opens prefilled.
2. Change Rule name and/or Calling module; the greyed Rule key follows (e.g. "Bond coupon check" + Repo & Collateral → `repo.bond-coupon-check`; "-2" etc. if taken).
3. Set Domain, the question, Outputs, Default tier and Business owner.
4. Press **Create**. Errors show at the top of the pop-up.
5. The rule is created with **v1 Draft**, and the workspace opens straight on the **Decisions** tab with a new, prefilled, **unsaved** first decision. Alert: "{name} created with v1 as a draft. A first decision is ready in the editor: check it and press Save decision." (A **Tier 3** rule opens with the autopilot instead; see [8.10](#810-tier-3-autopilot).)
6. Check the decision and press **Save decision** (see 16.2). To add another, press **+ Add decision ▾ › New decision**; the page stays on Decisions. Then continue with 16.10.
7. To change the rule's name, question, outputs, tier, owner or calling module later, press **Basic information** at the top right, edit, and press **Save** ([8.2](#82-header)).

### 16.2 Write a decision

1. In a draft, press **+ Add decision ▾ › New decision** (or open an existing decision). A filled-in decision opens.
2. Set **Decision name**, **Effective from** (today or later), **Priority** and **Description**.
3. Under **If**, set the first condition's term, operator and value. Press **+ Condition** for more; choose **AND** or **OR** at the start of each (AND binds before OR).
4. Under **Then**, the first action is **DO**. Choose its type and values. Press **+ Action** for more; choose **AND** (also do) or **ELSE** (start the otherwise branch, run when the conditions don't hold). Keep at least one DO action.
5. Read the **In plain language** sentence to check the meaning.
6. Press **Save decision**. Fix any error shown above the bar. The decision gets the *new* or *edited* tag.
7. To leave without saving, press **Discard changes**. To delete a saved decision, press **Remove**.

### 16.3 Change a live rule

1. Open the rule; it shows its live version (if no draft or pending version exists).
2. Press **Add decision** in the action bar (or **Edit** on a decision, **Add row**, **Create decision table**, **Add test**, a template, a use case, a suggestion, or the assistant's **Put it in the editor**).
3. If the rule is locked (a version is with the approver), the change is refused with the lock message.
4. Otherwise, if a draft is open the change goes into it; if not, **draft v{n+1}** is created as a copy of live, with the alert "You are creating v{n+1}, a new version of this rule. Live v{n} keeps running until v{n+1} is approved."
5. The workspace switches to the draft and opens the editor, table pop-up or test pop-up as asked.
6. Live v{n} keeps answering deals unchanged until v{n+1} is approved.

### 16.4 Build a decision table

1. In a draft: Decisions › **+ Add decision ▾ › Create a decision table**, or the Decision table tab › **Create decision table**.
2. Fill Table name, Hit policy, Condition columns, Answer columns; keep or untick "Turn the {n} simple decisions into rows". Press **Create table**.
3. The table appears with converted rows and an **Otherwise** default row.
4. **Add row** for more rows; **Edit row** / **Remove row** from a row's menu; change the **Hit policy** in place.
5. Press **Check table** and resolve errors and warnings.

### 16.5 Add a test

1. Tests & simulation › **Add test** (on live this first creates the draft).
2. The pop-up opens with a test that exercises the first untested decision, with the version's current answer as expected.
3. Change the inputs and expectations; watch "The draft would answer".
4. Press **Save test**.

### 16.6 Run and fix a failing test

1. Tests & simulation › **Run tests** (or Run tests in the action bar). Rows go Queued → Running → Passed / Failed; the KPIs update.
2. Click a **Failed** result (or ⋯ › **View**). The View panel shows Inputs, Expected and actual, **What to change**, and Why the rule answered this.
3. Decide where the problem is:
   * **The decision is wrong:** press **Open decision** on the relevant line, correct the decision, **Save decision**, then return to Tests & simulation and **Run tests**.
   * **The test is wrong** (draft only): press **Fix this**. The "Fix test" pop-up opens with **Where the issue is**, the differing expectation marked "The rule answers …", and the inputs the failing condition looks at marked "A condition looks at this input". Change the expectation or the input, check "The draft would answer", and press **Save and run tests**. The tests run again.
4. Repeat until the State tile reads "All pass" (tests are evidence only; failing tests do not block submit).

Example with the seeded data: FX deal validation draft v4 raised the FX Forward tenor maximum from 365 to 540 days, so test "Forward 400 days" (expects TENOR_ABOVE_MAX) now fails. What to change: *TENOR_ABOVE_MAX was expected but “Tenor maximum · FX Forward” didn't add it: tenor (days) is more than 540, but it is 400.* Fix this marks Expected reasons ("The rule answers None") and the Product and Tenor inputs.

### 16.7 Simulate on history

1. In a draft, Tests & simulation › **Simulate on history**.
2. Read the summary and the list of deals whose answer would change (Live version said / Draft would say).

### 16.8 Save a decision as a template, and use a template

1. In a draft, open a decision and press **Save as template**. Name it, describe it, tick the values that become blanks, **Save template**.
2. To use it: Decisions › **+ Add decision ▾ › From template: {name}**, or Use cases › Saved templates › click the template (or ⋯ › **Use**).
3. The "New decision from template" pop-up asks for **Decision name** and one field per blank, with a live **Reads** line in plain language. Press **Create decision**.
4. The decision is created in the draft (a new draft is created from live if needed). Alert: `"{name}" was created from the template in draft v{n}.` The workspace opens on it.

### 16.9 Use a use case

See [17.4](#174-using-a-use-case).

### 16.10 Submit and approve a version

1. **Author** (e.g. Pamela) builds the draft: Decisions → **Next** → Decision table → **Next** → Tests & simulation (this enables Submit).
2. Press **Submit for approval**. On the Decisions tab, any unsaved edit is saved first.
3. Refused if the version has no decisions and no table ("Add at least one decision before submitting.") or a table without a default row.
4. On success: the version becomes **Pending approval**; an approval "{rule} · v{n} ({k} decision change(s))" is created with the changes against live and the evidence (tests "{passing} of {total}", decisions with a sample, the simulation summary, source reference); the rule is **locked**. A pop-up **Sent for approval** reads: "{rule} v{n} ({k} decision changes) is now pending approval. Femi Adeyemi (approver) reviews it; you can't approve your own change. The rule is locked until it is approved, rejected or withdrawn." Buttons: **Review as approver** (switches the user to Femi Adeyemi and reopens the version) · **Not now**.
5. The catalog status is **Submitted for approval**.
6. **Approver** (Femi) opens the rule (or Approvals › the item › Review). Opening it changes the status to **Pending approval** and logs "Opened for review".
7. The approver presses **Review changes** to see the diff and evidence, then **Approve** (or **Reject**, 16.11).
8. On approval: the previous live version becomes **Retired** (note "Used for deals before 13/11/2026"); any older version still pending is retired as replaced and its approval marked **Superseded**; the approved version becomes **Live** from **13/11/2026** (shown as *Approved* until then); approver and approval time are recorded; the rule unlocks. Alert: "{title} is approved by {name} and goes live on 13/11/2026. Deals before then keep the previous decisions."

### 16.11 Reject and resubmit

1. The approver presses **Reject** (banner, Review changes drawer or Review page), enters a **Reason** (required) and confirms.
2. The version goes back to **Draft** with the rejection (who, when, why) and the note "Rejected: {reason}". The approval is marked **Rejected**; the rule unlocks. Alert: "{title} was rejected by {name}. It is back with the author as a draft, with the reason."
3. The catalog shows **Rejected** with a **Reason** link; the workspace shows the rejected banner and the In progress box "Rejected by {name} · back with {author}".
4. The author makes the changes and submits again (16.10). The rejection banner clears on resubmission.

### 16.12 Withdraw

1. While a version is pending, an author or approver presses **Withdraw** in the action bar.
2. The version goes back to **Draft** (note "Withdrawn by {name}") and the approval is marked **Withdrawn**; the rule unlocks. Alert: "v{n} was withdrawn and is a draft again; you can change it now."

### 16.13 Roll back

1. As the approver, open the rule's **Versions** tab.
2. On a **Retired** version press **Roll back to**, give a **Reason** (required) and press **Roll back**.
3. Immediately (no second approval): the current live version becomes **Retired** (note "Rolled back to v{n} on 12/11/2026: {reason}"); the chosen version becomes **Live**, effective today (12/11/2026), approver = the current user, note "Rolled back: {reason}". Alert: "{rule} is back on v{n}; v{m} is retired."
4. Only retired versions can be rolled back to ("Only a retired version can be rolled back to."); only the Approver role may do it ("This needs Approver.").

### 16.14 Draft a decision with the rule assistant

1. In the Decisions tab's right column, type a sentence (or keep the prefill) and press **Draft it**.
2. Read the plain-language result and the Understood / Not understood lists.
3. Press **Put it in the editor** (a new draft is created from live if needed). The decision appears unsaved.
4. Check and adjust it, then **Save decision**. The assistant never saves.

---

## 17. Use cases (and saved templates)

`/configuration/business-rules/use-cases`

Header: "Use cases {70} ready-made"; on the Saved templates tab, **+ New template**. Two tabs: **Use case library** (70) and **Saved templates** (count).

### 17.1 Library

* **Categories** (left, each with a count): All use cases, then 15 categories — Deal Management (6), Accounting & Posting Rules (6), Transaction Processing (5), General Ledger (5), Approvals & Workflows (5), Settlement (5), Limits & Exposure (4), Compliance & Regulatory (4), Sanctions & AML (4), Confirmations & Matching (4), Pricing & Charges (4), Money Market & Fixed Income (5), EOD & Exceptions (5), Collateral & Repo (4), Alerts (4). Counts follow the search and filters.
* **Search** ("What do you want to do? e.g. hold payments, T-bill postings…") over title, summary, when-to-use text, category, target rule name and tags.
* **Filters:** **Complexity** (Simple 47 / Standard 19 / Advanced 4) and **Works on** (Adds to an existing rule — 41; Creates a new rule — 29).
* When reached from a rule (`?rule=`), a removable chip "Use cases for {rule}" narrows the list; if none: "No ready-made use case adds to this rule yet. Show every use case, or start a new decision in the rule."
* **Cards,** grouped by category (with a one-line blurb): what it contains ("{n} decisions and {m} table rows"), complexity, title, summary, up to three tags, and the target: "Adds to · {rule}" or "New rule · {name}" (with a lock marker if that rule is locked).

### 17.2 Preview

Clicking a card opens a side panel (title, category · complexity):

* Summary; **When to use it.**; tags.
* **Where it goes:**
  * New rule: "Creates a new rule" with its key, Rule, Question, Domain, Called by, Outputs, Owner; "The rule starts with v1 as a draft holding these decisions. You check them, then submit."
  * Existing rule: name, key, status, Question, Outputs, and a note on where it lands (see [25.4](#254-open-points-and-inconsistencies-found)) ending "Nothing is submitted until you press Submit for approval." If that rule is locked: "{lock message} You can still use this as the start of a **new rule**."
* **Decisions:** each with name, priority, description and plain-language sentence.
* **Decision table:** name, hit policy, "adds a default row if the rule has no table", and the rows.
* **Terms it reads:** each term with type and source.
* Footer: Cancel · **Use this use case** (or **Create as a new rule** when the target rule is locked).

### 17.3 Use case content rules

* A use case either targets an existing rule (by key) or carries the settings of a new rule (name, key, domain, module, question, outputs, tier, owner).
* Its decisions may include older "any of" groups.
* Three use cases carry a decision-table preset.

### 17.4 Using a use case

**Existing rule, not locked:**

1. Press **Use this use case**.
2. The decisions are copied into the rule's open draft, or a new draft from live (with the new-version alert). Each copy gets the rule's owner, effective 13/11/2026, a unique name (" (2)" etc.) and the **use case** tag. Any copy that would fail decision validation (e.g. a posting with the same conditions as an existing one) is skipped.
3. Table preset: if the draft has no table, the preset table is created with a default row and its rows; if it has one with matching columns, the rows are added above the default row (rows whose conditions already exist are skipped); if the columns don't fit, the table part is skipped.
4. The terms the use case reads are added to the rule's terms.
5. Alert: "{n decisions and/or m table rows} from "{title}" was/were added to draft v{n}. Check and change them, then Submit for approval." plus " {k} item(s) already in the rule was/were skipped." when relevant. The workspace opens on the first added decision (or the Decision table tab if only rows were added).
6. If nothing could be added: `Nothing was added from "{title}": everything in it is already in the rule.` or `…: its table doesn’t fit this rule’s decision table.`

**Use case that creates a new rule, or a locked target rule:**

1. Press **Use this use case** (or **Create as a new rule**).
2. The **New rule** pop-up opens titled "New rule from a use case" (or "Create as a new rule"), prefilled with the use case's rule settings (for a locked rule: named after the use case and shaped like the locked rule), name and key made unique. A line reads "From {title}: {contents} will be added to v1 as a draft."
3. Press **Create**: the rule is created with v1 Draft and the use case's content (as above).

Nothing is ever submitted automatically. Activity: "Decisions added from use case".

### 17.5 Saved templates tab

* Search ("Search templates…", over name, description and rule).
* Columns: **Template** (name and description), **For rule** (link), **Blanks you fill in**, **Used by** ("{n} decisions" in draft, pending and live versions of every rule), **Created**, ⋯ **Use** / **Delete**. Clicking a row opens Use. Empty: "No templates — Save a decision as a template from the rule workspace."
* **Delete** removes the template at once (no confirmation): `Template "{name}" deleted.` Decisions made from it are unaffected.
* **+ New template:** pop-up "New template" with **For rule** (dropdown, prefilled FX deal validation) · Cancel · **Open in the rule**. Opens that rule's draft (created from live if needed) with a new prefilled decision and the note "A filled-in decision is open in the editor. Shape it, then press Save as template."
* **Use:** pop-up "New decision from template" (subtitle "{template} · {rule}"): **Decision name** (required) and one required field per blank (list blanks: dropdown; number: numeric text; code: upper case), with a **Reads** line. Errors: "Decision name is required.", "{blank} is required.", and for the tenor template "{product} already has a tenor maximum." Button **Create decision**.

Seeded templates: **Tenor maximum by product** (FX deal validation; blanks Product, Max days, Reason, Severity), **Posting entry** (Posting rules; Product class, Accounting category, Deal event, Trade direction, Debit account, Credit account), **Big deal, low-rated counterparty** (FX deal validation; Rating, Amount above (USD), Reason, Severity).

---

## 18. Approvals and the Review page

### 18.1 Approvals list (`…/approvals`)

* Title "Approvals {n} waiting".
* Search ("Search by change, rule or person…") and filters **Kind** (Rule set version, Live version change, Guardrail change, Autonomy change) and **Status** (Waiting, Approved, Rejected, Withdrawn, Superseded).
* Columns: **Change** (title and submitted date time), **Kind**, **Rule**, **Submitted by**, **Needs approval from** (Approver or Compliance), **Status**, **Review** link. Waiting items first, then newest first; 10 per page. Clicking a row opens Review. Empty: "Nothing here — Changes sent for approval appear here."

### 18.2 Review page (`…/approvals/:id`)

* Header: approval title; **Reject** and **Approve** while the status is Waiting.
* Hero: status, kind, rule link (to the version), "sent by {name} on {date time} · needs {role}".
* A line explaining what the current user may do:
  * Decided: "This change is {status} by {name} on {date time}. Reason: {reason}"
  * Submitted by the current user: "You are {name} ({role}). You sent this change, so you can't approve it. Switch user at the top right to {Femi Adeyemi | Ngozi Bello}."
  * Has the needed role: "You are {name} ({role}). {submitter} sent this change; you can approve or reject it."
  * Otherwise: "You are {name} ({role}). This needs {role}."
* **What changed** (count), see 18.3. Empty: "No changes — This version has the same decisions as the one it replaces."
* **Evidence:** Sample deals ("{x of y} gave the expected answer" or "None set up (optional)"), Decisions with a sample, Simulation, Source reference.
* **The rule:** Rule, Live version, Evaluations (30d), Business owner.
* **Reject:** pop-up "Reject this change?" with **Reason** (required, prefilled) · Cancel · Reject.
* Opening a waiting version approval as the Approver marks it seen (status *Pending approval*).

### 18.3 What changed list

Each change is a card of kind **Added**, **Changed**, **Removed** or **Tests**, named after the decision (or "{table} · {row}", "{table} · hit policy", "{table} (decision table)"), with the logic in plain language: Added shows the new sentence, Removed the old one, Changed shows **Was** and **Now**. Tests shows "{n} tests added, {m} tests removed". Guardrail changes show "Guardrail · {effect}" and its text; autonomy changes show Was / Now levels.

### 18.4 Who approves what

| Kind | Created by | Approved by | On approval | On rejection |
|---|---|---|---|---|
| Rule set version | Submit for approval | Approver | Version goes live (16.10) | Version back to Draft with the reason |
| Guardrail change | + Guardrail | Compliance | Guardrail state Approved: "{title} is approved by {name}." | Guardrail state Rejected |
| Autonomy change | Autonomy table › Edit | Approver | New level and bounds apply now: "{title} is approved by {name} and applies now." | Request dropped; current level kept |

Common errors: "Approval not found.", "This change is already {status}.", the maker ≠ checker message, "This needs {role}.", "Reason is required."

---

## 19. Explain a result

`/configuration/business-rules/explain`

Shows why a recorded deal got its answer. Laid out as a list on the left and the explanation on the right.

* **Left:** a search box ("Deal reference or result ID") and the list of recorded results, each with the deal reference, the rule name and an outcome marker (hover shows the outcome, e.g. "Valid · 1 warning · referred"). Typing narrows the list (matches reference, result ID or rule name). Pressing Enter opens an exact match, or the only remaining result. "No results match." when empty.
* Opens on **FXS-2026-0412** by default. An unknown `?q=` shows "No result found for "{q}". — Pick a result on the left, or search by deal reference or result ID."
* **Right:**
  * Heading: deal reference · rule name (link to the rule at that version); meta: result ID, module, "Business date {date}", "Version v{n}", "{latency} ms"; the outcome.
  * **Inputs:** the input fields and values.
  * **What happened, in order:** numbered steps, each labelled **Decision**, **Table row** or **Default row** with its name and a sentence (e.g. *Decision "Large off-market rate" fired because rate deviation from mid (%) is 0.9 and deal amount (USD eq.) is 2,500,000 → add OFF_MARKET_RATE (Warning) and refer to the Off-market rate reviewer.*), then a final **Result** step (e.g. *… Decided by v3, in force on 12/11/2026.*).
  * **Agent run** (when an agent was involved): agent and version, **Proposal**, **Confidence** (0–1), **Guardrail** (passed or not, with text), **Autonomy applied**, **Final outcome**, **Rationale**, **Evidence** list.

Nine results are seeded (FX deal validation ×4, Posting rules, Money market deal validation, Settlement payment screening, FX confirmation matching, EOD exception classification).

---

## 20. Vocabulary

`/configuration/business-rules/vocabulary`

The read-only list of business terms decisions can use.

* Header: **Request a new term**.
* Search ("Search terms, values or source…") and a **Type** filter (List, Number, Amount, Date).
* Columns (sortable): **Term**, **Type**, **Allowed values** (first five, then "+n"; or "Any number / amount / date"), **Supplied by** (source system), **Used in** ("{n} decisions", counting decisions and table columns in non-retired versions), **Status** (Active / Deprecated), **Impact**. 16 per page. Clicking a row opens Impact.
* **Impact** pop-up ("Impact of "{term}""): the rules and versions that use the term, each with its decisions (and "{table} (decision table)"), and the note "Engineering can’t change or remove the term until these decisions are updated; publishing is blocked until then." If unused: "No decision uses this term yet, so Engineering can change or remove it."
* **Request a new term** pop-up (prefilled):

| Field | Type | Required | Prefill |
|---|---|---|---|
| Term | Text | Yes ("Term is required.") | Counterparty country risk |
| Type | Dropdown List / Number / Amount / Date | Yes | List |
| Allowed values | Text (shown for List only) | No | Low, Medium, High |
| Supplied by | Text | Yes ("Supplied by is required.") | Static Data › Country |
| Why it’s needed | Multi-line text | Yes ("Why it’s needed is required.") | FX deal validation needs to warn on deals with counterparties in high-risk countries. |

  **Send request** → alert `Your request for "{term}" was sent to Engineering.` The request is not stored and the term is not added.

Terms are maintained by Engineering, not on this page. A deprecated term cannot be picked for new conditions.

---

## 21. AI governance

`/configuration/business-rules/ai-governance`

Header button **Drop all agents to Advise** (opens the kill switch pop-up with scope All agents). When any kill switch is active, a banner "Kill switch active" lists each: "{scope} at Advise until {date time} · set by {name} · {reason}" with **Lift**.

Four tabs with counts:

### 21.1 Autonomy table

Columns: **Rule**, **When** (the situation, e.g. "Deviation between 0.5% and 3%"), **Agent status** (New / Golden set passed / Promoted, and the agent), **Autonomy** (shown as "Advise (kill switch)" while a kill switch covers it), **Bounds**, **State** ("Approved", or "Change pending → {level}"), **Edit** (disabled while a change is pending).

**Change autonomy** pop-up (subtitle "{rule} · {when} · now {level}"): choose one of Advise / Act with approval / Act within bounds (each with its explanation); **Bounds** (required for Act within bounds; prefill "Up to USD 1,000,000 and confidence at least 0.90"). Prefilled one level above the current. **Send for approval** creates an Autonomy change approval for the Approver; the current setting stays until approved. Alert: "The change to {level} is waiting for Femi Adeyemi. The current setting stays until it is approved." Errors: "A change to this row is already waiting for approval.", "Act within bounds needs bounds, e.g. an amount ceiling and a confidence floor.", "Pick a different level or bounds.", "This needs Rule author."

### 21.2 Guardrails

Columns: **Rule**, **Guardrail** (text), **Effect** (Veto / Cap / Force approval), **State** (Approved / Waiting for Compliance / Rejected). **+ Guardrail** opens **New guardrail**:

| Field | Type | Required | Prefill |
|---|---|---|---|
| Rule | Dropdown of AI-eligible rules | Yes ("Rule is required.") | Off-market rate review |
| Effect | Dropdown Veto / Cap / Force approval | Yes ("Effect is required.") | Veto |
| Guardrail | Multi-line text | Yes ("Guardrail is required.") | No agent may clear an off-market flag when the deal rate is more than 3% from mid. |

**Send to Compliance** adds it as "Waiting for Compliance" and creates a Guardrail change approval for Compliance. Alert: "The guardrail is waiting for Compliance (Ngozi Bello)." Rule authors, approvers and Compliance may propose.

### 21.3 Agents & kill switch

Columns: **Agent**, **Rules** (links), **Version**, **Status** (Active / Shadow), **Accepted** %, **Overridden** %, **Acting as** (or "Advise (kill switch)"), **Kill switch** (button, or "Active" + **Lift** when this agent has its own).

**Use the kill switch** pop-up:

| Field | Type | Required | Rules | Prefill |
|---|---|---|---|---|
| Scope | Dropdown: This agent / Every agent on this rule / All agents | Yes | — | This agent (All agents from the header button) |
| Agent | Dropdown (scope This agent) | Yes | "Agent is required." | The row's agent |
| Rule | Dropdown of AI-eligible rules (scope rule) | Yes | "Rule is required." | First AI-eligible rule |
| Hours | Number | Yes | "Hours must be a whole number from 1 to 72." | 24 |
| Reason | Multi-line text | Yes | "Give a reason. Every use of the kill switch is reported." | "Agent proposals are paused while a market disruption is reviewed." |

**Drop to Advise** takes effect immediately, without approval, and is written to the audit trail. Alert: "{Agent} is / Every agent on {rule} is / All agents are back at Advise for {n} hours." It expires on its own after the hours given, or can be lifted: "Kill switch lifted. Agents are back at their approved autonomy." Only the Approver and Compliance may set or lift it ("Only approvers or Compliance can use the kill switch.").

### 21.4 Suggested decisions

Cards proposed by agents from repeated corrections: title, rule link, **Proposed decision** (plain language), evidence line. Buttons:

* **Dismiss** — hidden for 90 days: "Suggestion dismissed until 10/02/2027."
* **Open as draft decision** — copies it into the rule's draft (new draft from live if needed; refused if locked), with a unique name, and opens it in the workspace. Alert: `"{name}" is now a decision in draft v{n}.` The suggestion disappears.

Empty: "No suggestions right now — Agents suggest decisions when they see the same correction made again and again."

---

## 22. Messages reference

### 22.1 Validation and refusal messages

| Where | Message |
|---|---|
| Any change by a read-only role | This needs Rule author. |
| Rule locked | v{n} is with the approver, so the rule is locked. You can change it again if it is rejected or withdrawn. |
| Editing a non-draft version | v{n} is {live / retired}, so it can't change. Press + Add decision to change it. |
| Not found | Rule not found. · Version not found. · Rule or version not found. · Approval not found. · Template not found. · Use case not found. · Suggestion not found. · Kill switch not found. · Row not found. |
| New rule | {Rule name / Rule key / Domain / Calling module / The question it answers / Outputs / Default tier / Business owner} is required. · Key format: domain.name, lower case. · {key} already exists. · A rule called "{name}" already exists. |
| Decision | Decision name, effective date and description are required. · Effective date must be today or later. · A group needs at least one condition, or remove it. · Complete every condition: field, operator and value. · Add at least one action under Then. · Complete every action under Then. · Add at least one DO action under Then. · Reason codes must be upper case, e.g. SWAP_LEG_ORDER. · "{name}" already exists in this version. · Another decision already has exactly these conditions. Change one, or edit that decision instead. (Posting rules) |
| Decision table | Table name is required. · Condition columns is required. · Answer columns is required. · This version already has a decision table. · Create a decision table first. · Row name is required. · Set at least one condition. A row with only dashes is the default row. · "{name}" already exists in this version. · Another row already has exactly these conditions. Change one, or edit that row instead. |
| Tests | Test case is required. · "{name}" already exists in this version. · The decision table has no default row, so some deals would get no answer. Add one, then submit. |
| Submit | Add at least one decision before submitting. · The decision table has no default row, so some deals would get no answer. Add one, then submit. · v{n} is {state}. |
| Approve / reject | This change is already {status}. · You sent this change, so you can't approve it. Switch user at the top right to {name}. · This needs {role}. · Reason is required. |
| Withdraw | v{n} is not pending approval. |
| Roll back | This needs Approver. · Reason is required. · Only a retired version can be rolled back to. |
| Templates | Template name is required. · Description is required. · Pick at least one value to become a blank. · "{name}" already exists. · Decision name is required. · {blank} is required. · {product} already has a tenor maximum. |
| Use cases | Nothing was added from "{title}": everything in it is already in the rule. · Nothing was added from "{title}": its table doesn’t fit this rule’s decision table. |
| Rule assistant | Describe the decision first, then press Draft it. |
| Vocabulary request | Term is required. · Supplied by is required. · Why it’s needed is required. |
| Autonomy | A change to this row is already waiting for approval. · Act within bounds needs bounds, e.g. an amount ceiling and a confidence floor. · Pick a different level or bounds. |
| Guardrail | Rule is required. · Effect is required. · Guardrail is required. |
| Kill switch | Only approvers or Compliance can use the kill switch. · Hours must be a whole number from 1 to 72. · Give a reason. Every use of the kill switch is reported. · Rule is required. · Agent is required. |

### 22.2 Confirmation and information messages

| Action | Message |
|---|---|
| Rule created | {name} created with v1 as a draft. A first decision is ready in the editor: check it and press Save decision. |
| New draft from live | You are creating v{n+1}, a new version of this rule. Live v{n} keeps running until v{n+1} is approved. |
| Decision saved / removed | "{name}" saved in draft v{n}. · "{name}" removed from draft v{n}. |
| Table | Decision table "{name}" created in draft v{n} with {k} decisions turned into rows. A default row was added. · Row "{name}" saved in draft v{n}. · Row "{name}" removed from draft v{n}. · Hit policy set to {policy}. |
| Tests | Test "{name}" saved in draft v{n}. · Tests run on v{n}: {p} of {t} pass. |
| Simulation | Replayed {n} recorded results ({from} – {to}). {s} give the same answer; {d} differ (…). |
| Submit (pop-up "Sent for approval") | {rule} v{n} ({k} decision changes) is now pending approval. Femi Adeyemi (approver) reviews it; you can't approve your own change. The rule is locked until it is approved, rejected or withdrawn. |
| Approved | {title} is approved by {name} and goes live on 13/11/2026. Deals before then keep the previous decisions. |
| Rejected | {title} was rejected by {name}. It is back with the author as a draft, with the reason. |
| Withdrawn | v{n} was withdrawn and is a draft again; you can change it now. |
| Rolled back | {rule} is back on v{n}; v{m} is retired. |
| Templates | Template "{name}" saved. · Template "{name}" deleted. · "{name}" was created from the template in draft v{n}. · A filled-in decision is open in the editor. Shape it, then press Save as template. |
| Use case | {contents} from "{title}" were added to draft v{n}. Check and change them, then Submit for approval. |
| Assistant | "{name}" is in the editor. Check it and press Save decision; the assistant never saves. |
| Vocabulary | Your request for "{term}" was sent to Engineering. |
| AI governance | The change to {level} is waiting for Femi Adeyemi. The current setting stays until it is approved. · The guardrail is waiting for Compliance (Ngozi Bello). · {scope} back at Advise for {n} hours. · Kill switch lifted. Agents are back at their approved autonomy. · "{name}" is now a decision in draft v{n}. · Suggestion dismissed until {date}. · {title} is approved by {name}. · {title} is approved by {name} and applies now. |

---

## 23. Statuses and states

### 23.1 Version states

| State | Meaning | Editable | Moves to |
|---|---|---|---|
| Draft | Being built (also a rejected or withdrawn version) | Yes, by authors, while the rule is not locked | Pending approval (submit) |
| Pending approval | Submitted; the rule is locked | No | Live (approve) · Draft (reject, withdraw) · Retired (replaced when a newer version is approved) |
| Live | Answers deals (shown as *Approved* before its effective date) | No | Retired (another version approved, or rollback) |
| Retired | Kept for Explain | No | Live (roll back to it) |

### 23.2 Rule status (catalog)

Draft · In progress · Submitted for approval · Pending approval · Approved · Rejected · Live (· Live · awaiting approval, not reachable). See [6.2](#62-status-column-and-health-chips).

### 23.3 Approval statuses

| Status | Meaning |
|---|---|
| Waiting | Not yet decided |
| Approved | Approved by the required role |
| Rejected | Rejected with a reason |
| Withdrawn | Withdrawn by an author before a decision |
| Superseded | An older pending version replaced when a newer version of the rule was approved |

### 23.4 Test result states

Not run · Queued · Running · Passed · Failed. A stored run is cleared whenever the draft changes.

### 23.5 Decision-list tags

new · edited · unsaved · no test · agent · template · use case · pending.

### 23.6 AI governance states

| Object | States |
|---|---|
| Autonomy row | Approved · Change pending → {level}; effective level shows "Advise (kill switch)" while covered |
| Guardrail | Waiting for Compliance · Approved · Rejected |
| Agent | Active · Shadow; agent readiness on the autonomy table: New · Golden set passed · Promoted |
| Kill switch | Active until its end time, or lifted |
| Suggestion | Visible · Dismissed (90 days) · Opened (removed) |

### 23.7 Vocabulary term status

Active · Deprecated.

---

## 24. Rules and constraints

1. Every rule has a unique key (generated, `{module word}.{name-with-dashes}`, made unique with -2, -3) and a unique name.
2. A rule has at most **one Draft** and **one Live** version at a time.
3. **A live version is never changed in place.** Every change goes into the draft; a new draft v{n+1} is copied from live when none exists.
4. **Submitting locks the rule.** No changes, no new draft, until approval, rejection or withdrawal.
5. **Maker ≠ checker.** The submitter cannot approve or reject. Versions and autonomy changes need the Approver; guardrails need Compliance.
6. **Submit for approval** needs at least one decision or a decision table, a default row in any table, and the user must have reached the Tests & simulation step for that version in the current visit. Tests and simulation are optional evidence and never block submit.
7. An approved version goes live from **13/11/2026** (the day after the demo business date); the previous live version retires. A rollback takes effect **today** (12/11/2026) and needs no second approval.
8. Decision names are unique within a version; reason codes are upper case; effective dates are today or later; every decision needs at least one condition and at least one DO action.
9. Posting rules: no two decisions may have exactly the same conditions; no two table rows may have the same condition cells (any rule).
10. Conditions: AND binds before OR. Actions: DO runs when the conditions hold, ELSE when they don't.
11. Decisions with OR or ELSE are never turned into table rows.
12. One decision table per version; its default row always exists and cannot be removed.
13. Decisions run in priority order (lowest first); the table runs before the decisions; for validation rules any Error reason makes the deal Not valid.
14. Tests cannot be removed; they can be edited only in a draft.
15. Any change to a draft clears its stored test run and simulation.
16. Templates and use cases go into the draft (or a new draft); nothing is submitted automatically.
17. Kill switches last 1–72 hours, take effect immediately, and can be used only by the Approver or Compliance.
18. Autonomy changes and guardrails do not apply until approved.

---

## 25. Current limitations

### 25.1 Front end only

* All data (14 rules, versions, approvals, templates, 38 vocabulary terms, AI governance, 9 Explain results) is **sample data held in the browser's memory**. **Every change is lost on page reload.** The demo user also resets to Pamela Ogochukwu.
* There is **no rules engine and no API**. Evaluation for tests, simulation and the editor is done in the browser. No other Egora module actually calls these rules yet.
* The business date is fixed at **12/11/2026**; new effective dates default to 13/11/2026.

### 25.2 Sample and simulated content

* **Explain a result** shows pre-written results; they are not produced by evaluating the rules, and new results are never added.
* **Monitoring** figures (evaluations, percentages, firing counts, p95, services) and **Evaluations (30d)** are sample or derived numbers.
* **Simulate on history** uses 40 recorded FX deals for FX deal validation and 30 generated deals for every other rule.
* The **rule assistant** is a simple keyword reader, not an AI model.
* **Request a new term** only shows a confirmation; nothing is stored or sent.
* Agents, their acceptance figures and suggestions are sample data.

### 25.3 Not built or not wired

* The per-decision **Effective from** date is stored and validated but not used when evaluating; only the version's effective date decides which version answers a deal.
* There is no field to enter a version's **Source reference** or its effective date; seeded versions carry one, new versions show "—".
* There is no way in the UI to **remove a decision table**, to **switch a decision off**, or to **remove a test**.
* The note "AI-eligible rules … can’t go live until Compliance approves a guardrail set" is shown on New rule but is **not enforced** at approval.
* **Rollback** is not blocked while a draft or a pending version exists.
* Business Rules approvals appear on the module's own **Approvals** page only, not on Home › My Work.
* The Trading Book's "Attach posting rule" still reads the older Rules Engine data, not the Posting rules here.
* The code still contains a "change the live version in place" path (approval kind **Live version change**, a *Live · awaiting approval* status, revision numbers, "Discard all changes"). Since 16 Nov 2026 nothing in the UI starts it, so these cannot occur; they remain only as filter options and dormant code.
* The **Submit for approval** step gate is remembered only for the current visit; reopening the rule requires visiting Tests & simulation again.
* Tests show **Edit** in a draft to read-only roles too; saving then fails with "This needs Rule author."
* Since the only Approver user can also author, a change submitted by Femi Adeyemi cannot be approved by anyone in the demo (it can be withdrawn).

### 25.4 Open points and inconsistencies found

These are places where wording on screen does not match current behaviour; they should be corrected or confirmed:

1. **Menu label:** the menu entry reads **Templates**; the page and breadcrumb read **Use cases**.
2. **Empty In progress box** says "None · + Add decision asks where a change goes"; Add decision no longer asks, it always starts a new version.
3. **Lock note on a live version** in the decision list says "Live version · a change goes into this version or a new one."; changes always go into a new version.
4. **Use case preview** for a live rule says "You choose where it goes: live v{n} itself (changed once approved) or …"; there is no choice, it always goes into the draft or a new version.
5. **New rule prefill key** `repo.collateral-eligibility` does not follow the generation pattern (`repo.repo-collateral-eligibility`) until the name or module is edited.
6. DESIGN.md says 13 rules are seeded and that the decision-tab bar has *Run tests*; the code seeds 14 rules and the Decisions-tab bar has *Next* instead (Run tests is on the Tests step and on live versions).

---

## 26. Appendix: seeded rules

| Rule | Key | Domain | Calling module | Tier | Versions | Catalog status |
|---|---|---|---|---|---|---|
| FX deal validation | `fx.deal-validation` | Validation | FX Deal Capture | T1 | v1, v2 retired · v3 live · v4 draft (decision table "Deal checks", 12 tests, one failing) | In progress |
| Posting rules | `acct.posting-rules` | Derivation | Accounting | T1 | v8 retired · v9 live (9 postings attached on trading books) | Live |
| Money market deal validation | `mm.deal-validation` | Validation | Money Market Deal Capture | T1 | v1 retired · v2 live | Live (one decision never fired) |
| Counterparty product eligibility | `cpty.product-eligibility` | Eligibility | Static Data | T2 | v2 retired · v3 live | Live |
| Brokerage & commission tariff | `chg.brokerage-tariff` | Pricing & charges | Charges | T1 | v5 live · v6 pending (opened by the approver) | Pending approval |
| Limit check outcome | `lim.check-outcome` | Limits & exposure | Limits | T1 | v3 live | Live (default-row hits rising) |
| FMDQ trade reporting | `reg.fmdq-reporting` | Compliance & regulatory | Regulatory Reporting | T1 | v1 live · v2 pending (not yet opened) | Submitted for approval |
| Net open position check | `lim.nop-check` | Limits & exposure | Limits | T1 | v2 live · v3 draft | In progress |
| FX confirmation matching (MT300) | `conf.fx-matching` | Confirmation matching | Confirmations (SWIFT) | T2 | v2 live | Live |
| Settlement payment screening | `aml.settlement-screening` | Sanctions & AML | Payments | T2 | v4 live | Live (guardrail change waiting) |
| EOD exception classification | `eod.exception-class` | Exception classification | EOD | T1 | v2 retired · v3 approved, live from 16/11/2026 | Approved |
| Limit utilisation alert | `alert.limit-utilisation` | Alerts | Notification | T1 | v1 live · v2 draft, rejected | Rejected |
| Collateral haircut by rating | `col.haircut-by-rating` | Eligibility | Repo & Collateral | T1 | v1 draft | Draft |
| Off-market rate review | `risk.off-market-review` | Anomaly & risk signals | FX Deal Capture | T3 | v2 live | Live |

Seeded approvals: 11 (two version approvals waiting, one guardrail change waiting for Compliance, the rest decided).
