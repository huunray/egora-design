# Egora: Deals module (deal processes)

**Location in the app:** Operation › Deals
**Base address:** `/operation/my-deals`
**Describes:** the front end as built on 3 Dec 2026. The code is the source of truth; `DESIGN.md` §18C is the rebuild spec.
**Source specifications:**
- **Money Market:** EGORA-SCR-MMP-004 v1.4
- **Repo:** EGORA-SCR-RPO-002 v1.2
- **FX:** EGORA-SCR-FXD-001 v1.2
- **Debt Instruments:** EGORA-SCR-DI-004S v4.1

The message codes below (MMD-0xx, RPD-0xx, FXD-0xx) come from these specifications.

**Audience:** product and engineering people who will rebuild or extend deal processing.

---

## Contents

1. [Purpose and scope](#1-purpose-and-scope)
2. [Menu, pages and addresses](#2-menu-pages-and-addresses)
3. [Concepts](#3-concepts)
4. [The deal lifecycle at a glance](#4-the-deal-lifecycle-at-a-glance)
5. [Flow 1: starting a deal](#5-flow-1-starting-a-deal)
6. [Flow 2: capturing and submitting a single deal](#6-flow-2-capturing-and-submitting-a-single-deal)
7. [Flow 3: approval workflow](#7-flow-3-approval-workflow)
8. [Flow 4: batch deals](#8-flow-4-batch-deals)
9. [Flow 5: after the deal is live (Manage service)](#9-flow-5-after-the-deal-is-live-manage-service)
10. [What each status allows](#10-what-each-status-allows)
11. [The four deal families](#11-the-four-deal-families)
12. [Shared deal tabs: collateral, charges, cash flows, messages](#12-shared-deal-tabs-collateral-charges-cash-flows-messages)
13. [The deal view page](#13-the-deal-view-page)
14. [Validation and message codes](#14-validation-and-message-codes)
15. [Integration with other modules](#15-integration-with-other-modules)
16. [Mocked data and known limitations](#16-mocked-data-and-known-limitations)
17. [File map](#17-file-map)

---

## 1. Purpose and scope

A **deal** is one treasury transaction with one counterparty. Examples:
- a money market placement;
- a repo;
- an FX spot, forward or swap;
- the purchase or sale of a bond, treasury bill or promissory note.

The Deals module covers:

* **Capture:** a dealer books the deal on a deal screen. The screen depends on the product's family.
* **Approval:** the deal moves through a chain of approval queues (maker-checker). It becomes live (Activated) after the last approval.
* **Batches:** many deals of one product can be uploaded from a file and approved together.
* **Servicing:** after a deal is live, it can be amended, adjusted, cancelled or reversed, part or fully liquidated, revalued and confirmed.
* **The deal record:** a deal page with its terms, service history, messages, cash flows, settlement, revaluation, balance and documents.

**Not in this module:**
- **Product set-up** is in Configuration › Products.
- **Cash flow rules** are in Configuration › Cash Flow.
- **Limits** are in Configuration › Limits. Its Check Transaction page previews the limit check a deal would get.
- **Settlement operations** are in Configuration › Settlement.
- **Revaluation runs** are in Configuration › Market Risks › Revaluation.

Each of these is linked from the deal where relevant (§15).

Everything runs in the browser on sample data. There is no deal API yet.

---

## 2. Menu, pages and addresses

**Sidebar › Operation › Deals.** The Deals entry also owns the batch addresses.

| Address | Screen |
|---|---|
| `/operation/my-deals` | Deals list (single deals only) |
| `/operation/my-deals/new?product=…&template=…` | New Deal: the capture screen for the chosen product and sub-product |
| `/operation/my-deals/new?duplicate=REF` | New Deal, filled from another deal |
| `/operation/my-deals/:ref` | The deal view page (also called the service page) |
| `/operation/my-deals/:ref/edit` | Edit deal. `?amend=1` opens Amend mode |
| `/operation/my-deals/:ref/service` | Redirects to the deal view page |
| `/workflow/deals/:ref` | The approver's review page for a deal in the workflow |
| `/operation/batch-deals/new` | Upload Batch Deal |
| `/operation/batch-deals` | Redirects to Business Process › Workflow History, Mode = Batch |
| `/business-process/workflow-history/batched/:ref` | Batch view page |
| `/workflow/batch-deals/:ref` | The approver's review page for a batch |

References contain a `/` (for example `MM2026/0000014`), so addresses URL-encode them.

**Breadcrumbs:**
- Home › Operation › Deals › New (or the reference) › Edit
- Review pages: Home › Workflow › reference

---

## 3. Concepts

### 3.1 Category, product, sub-product

The **New Deal** picker has three levels:

| Category | Products |
|---|---|
| Foreign Exchange | Spot, Outright Forwards, Swap, Non Deliverables Forwards, Non Deliverables Swap |
| Fixed Income | Zero Coupon Bonds, Bonds, Promissory Notes, Collateral Management |
| Money Market | Deposit / Placement / Taking, Lending, Call Account Trade, Call Deposit, Repurchase Agreement |
| Derivatives | Forward Rate Agreement, Interest Rate Swap, Cross Currency Swap, Total Return Swap, Currency Options, Future, Contract for Difference |
| Funds & Fees | Funds, Fee, Portfolio, Optimal, Exchange Traded Funds |
| Equity | Equity |

That is 27 products. The **sub-product** is the product set-up the deal uses, for example "Interbank placement", "Classic reverse repo (term)", "USD/NGN" or "FGN APR 2029". The deal screen opens with the sub-product's facts already filled in.

### 3.2 Deal family

The product decides which screen is used (`familyOf(productId)` returns `mm | repo | fx | debt | legacy`):

| Family | Products | Screen |
|---|---|---|
| **Money Market** (`mm`) | Deposit / Placement / Taking, Lending, Call Account Trade, Call Deposit | Its own tabs (§11.1) |
| **Repo** (`repo`) | Repurchase Agreement | Its own tabs (§11.2) |
| **FX** (`fx`) | The five FX products | Its own tabs (§11.3) |
| **Debt Instruments** (`debt`) | Zero Coupon Bonds (T-bills), Bonds, Promissory Notes | Its own tabs (§11.4) |
| **Legacy** | Collateral Management, the 7 derivatives, Funds & Fees, Equity | The shared Treasury Bill form (§11.5), until their own screens are specified |

### 3.3 Deal statuses

The app stores one of seven statuses. The family screens show friendlier names:

| Stored status | Family screens show | Meaning |
|---|---|---|
| Submitted | Pending Approval | Waiting in an approval queue |
| Pending | Pending Approval | An approver has pended it (held) in its queue, with a reason |
| Rejected | Returned | Sent back to the dealer with a reason |
| Activated | Live | Fully approved. It appears on the Deals list as a live deal |
| Matured | Matured | Reached maturity |
| Liquidated | Closed | Fully paid back early |
| Inactive | Cancelled | Deactivated or reversed |

A brand-new deal shows **New** until it is submitted.

### 3.4 Queues

Every deal starts in **FO Input**. The rest of the path depends on the category (`DEAL_QUEUES` in `config/dealProducts.js`):

| Category | Queue path |
|---|---|
| Fixed Income | FO Input › CIO Approve › BO Authorizer › Internal Control › Management Sign-off |
| FX | FO Input › Middle Office Auth. › BO Input › BO Authorizer › Settlement Desk |
| Money Market (incl. Repo) | FO Input › BO Authorizer › Internal Control › Settlement Desk |
| Derivatives | FO Input › Middle Office Auth. › Risk Review › BO Authorizer › Internal Control › Management Sign-off |
| Funds & Fees, Equity | FO Input › BO Authorizer › Internal Control › Management Sign-off |
| **Batches** (all products) | FO Input › BO Authorizer › Internal Control › Management Sign-off |

### 3.5 Version

An approved deal is **version 1**. An amendment creates **version 2**, which shows each field's version 1 and version 2 values, and goes through approval again. The cash flow schedule carries the same version: V1 on approval, and V2 (draft) during an amendment.

### 3.6 Queue history and activity

Every action is recorded in two places:
- **Queue history:** submitted, approved, pended, rejected, resubmitted, and requested cancellations, each with user, time and reason.
- **Activity:** the deal's own timeline, including adjustments, liquidations, revaluations and confirmations. It opens from the activity icon in the page header.

---

## 4. The deal lifecycle at a glance

```
            ┌──────────── New Deal ▾ ────────────┐
            │                                    │
      Single Deal                           Batch Deal
            │                                    │
   product picker (Category ›            upload file (product +
   Product › Sub-product)                sub-type), fix cells
            │                                    │
   capture on the family screen                  │
   (opens filled; checks on Submit)              │
            │                                    │
         Submit ─────────► FO Input ◄─────── Submit
                              │
                 ┌────────────┼──────────────┐
              Approve       Pend          Reject
                 │       (stays in        (back to the
            next queue    queue with      dealer: Returned;
                 │        a reason)       edit and resubmit
                 ▼                        from FO Input)
        … last queue approves
                 │
             ACTIVATED (Live)  ← batch: every deal in the file
                 │                 is added as a single Activated deal
     ┌───────┬───┴────┬─────────┬───────────┬──────────┐
   Amend   Adjust   Cancel   Liquidate   Revaluate   Confirm
 (v2, back  (notes,  (request  (part: stays  (gain/loss  (counter-
  to FO     refs; no  for       Activated;    to Service  party
  Input)    approval) approval) full: Closed) History)    confirmation)
                 │
             maturity → Matured
```

---

## 5. Flow 1: starting a deal

1. The dealer clicks **New Deal ▾**. The button is on the Deals page and on the Home dashboard. Its menu has two tiles:
   * **Single Deal:** "One deal, captured on the deal form". Opens the product picker.
   * **Batch Deal:** "Many deals of one product, uploaded from a file". Opens the batch upload page (§8).
2. **The product picker** is a three-column pop-up:
   1. **Category**, with an icon and a count of its products.
   2. **Product**.
   3. **Sub-product**. For the four families this is the list of product set-ups. For the others it is built from existing data: currency pairs, instruments, standard terms, reference rates, and so on.

   The footer shows the chosen path, for example *Money Market › Deposit / Placement / Taking › Interbank placement*.
3. Choosing a sub-product opens `/operation/my-deals/new?product=…&template=…`.
4. **Duplicate Deal** (a row's ⋯ menu on the Deals list) opens New Deal with another deal's terms copied:
   * **Not copied:** the reference, documents and history.
   * **Dates** start again from today.
   * A callout says *Duplicated from {ref}*.

---

## 6. Flow 2: capturing and submitting a single deal

### 6.1 The capture page

* **Header:**
  - back arrow;
  - the preview reference (for example `MM2026/0000015`);
  - a **queue badge** (*FO Input Queue*);
  - the path *Category › Product › Sub-product*;
  - the layout icon (two columns, or stacked);
  - **Change product**, which reopens the picker over the form.
* **Left: Deal Setup menu.** The family's tabs, each with a counter of its required fields (for example Deal Terms 9/12). A tab that does not apply is greyed out, with a tooltip. For example:
  - Collateral on an unsecured money market deal: "Collateral applies to secured products (MM_SECURED) only."
  - Swap Legs on a spot deal: "Swap legs apply to FX swaps only."
* **Key terms strip.** Every tab after the first starts with a lavender band: reference · product code · direction and counterparty · amount and rate · dates · maturity or repurchase amount.
* **Opens filled.** Every new deal opens with the specification's example values, so it can be submitted straight away. Tab once fills the sample on the legacy form.
* **Dates** roll to business days (modified following; weekends only in the prototype).
* **Footer:**
  - **Cancel** asks before discarding changes.
  - **Save as draft** keeps the entries in this browser. They come back when the same New Deal address is opened again.
  - **Back / Next** move between tabs.
  - **Submit** is enabled only on the last tab. In Amend mode it reads **Save Amendment**; when editing a returned deal, **Save Changes**.

### 6.2 Checks on Submit

1. Submit runs every check of the family (§14).
2. If anything fails:
   - the problem fields turn red;
   - "N fields need attention" appears;
   - the page switches to the first tab with a problem and focuses the field.
3. **FX only: save with warnings.** Some checks are warnings, not errors:
   - rate deviation from the market above 0.50% (FXD-020);
   - margin above the tier (FXD-005);
   - net open position at or above 90% of the desk limit (FXD-021).

   These open a pop-up listing each check and its result. It needs an **Override Reason**, then **Save with Reason** (or Back to Deal). The warnings and the reason stay on the deal, and the approver sees them.
4. **Legacy form only: review page.** If every check passes, a read-only review replaces the form (*Review before you submit*), with **Back to editing** or **Submit**. The family screens have no review page: one Submit runs the checks and sends the deal.

### 6.3 What Submit does

* The deal is saved with status **Submitted** in **FO Input**, and **version 1** is recorded.
* The queue history and the activity record the submission.
* The **Deal Saved** pop-up shows:
  - "Deal {ref} saved", with "Version 1, saved by {dealer} at {time}. Sent to the FO Input queue.";
  - the reference with **Copy**, the status (Pending Approval), and the workflow step ("waiting at FO Input");
  - **What next?** tiles: Copy Reference · New Deal · View Workflow;
  - the note "You cannot approve your own deal…";
  - **Close** (to the deal page) and **Open Master Page**.

---

## 7. Flow 3: approval workflow

### 7.1 Where approvers work

**Home › Workflow card, Deal tab.**
- A **Mode** filter switches between **Single** deals and **Batch** uploads.
- Only items in the workflow appear: Submitted, Pending or Rejected.
- Columns: product, previous → current queue, originating user, submitted time, status.
- A row opens `/workflow/deals/:ref` (or `/workflow/batch-deals/:ref`).

### 7.2 The review page

The same deal screen, read-only.

* **Banner:** the status and queue (for example *Submitted · BO Authorizer Queue*), and what approving does.
* **Flags for the approver** (a warning callout) lists:
  - waived fees;
  - messages changed from the product set-up, with their reasons;
  - FX warnings and the override reason.
* **Decision bar:** **Cancel** and **Pend** on the left, **Reject** and **Approve** on the right.

### 7.3 The decisions

| Decision | Asks for | Effect |
|---|---|---|
| **Approve** | A confirmation only | Moves to the next queue ("It will move to the {next} Queue. This can't be undone."). In the **last queue**: "This is the last approval: it will be activated and leave the workflow." The deal becomes **Activated** and appears on the Deals list as live |
| **Pend** | **Reason** (required) | Status **Pending**. It stays in the same queue until approved or rejected. The reason shows in the banner and the queue history |
| **Reject** | **Reason** (required) | Status **Rejected** (Returned). It goes back to the person who submitted it. "This can't be undone." |

**Four-eyes rule.** Approve is blocked for the person who created or last changed the deal: "You cannot approve your own change. (MMC-009)".

**Approver view of the dealer.** The approver always sees the dealer as the deal's creator, never "System".

### 7.4 A returned deal

1. The dealer opens the Rejected deal.
2. They edit it and choose **Save Changes**.
3. It is **resubmitted from FO Input**, and the queue history records *Resubmitted*.

---

## 8. Flow 4: batch deals

A **batch** is one uploaded file of deals for one **product and sub-type**. It is approved as a whole. Once fully approved, its deals become ordinary single, Activated deals.

### 8.1 Upload (`/operation/batch-deals/new`)

1. **Pick the product:** Deal type* and Deal sub-type*.
2. **Download the template** if needed: Excel (.xls) or CSV, named `{Product}-batch-deals-template`. Its columns are:
   - Deal Reference, Counterparty, Product, Currency;
   - Start Amount, Balance Amount;
   - Settlement Date, Trade Date.
3. **Upload the file:** click or drag and drop a **.xls, .xlsx or .csv** file, up to 10 MB.
   - A progress bar runs to 100%. Submit stays off while the file uploads.
   - Columns are matched **by header name**. A file that does not match is refused: *"This file doesn't match the deal template."*
   - A `.xlsx` file cannot be read in the browser, so it is filled with sample rows.
4. **Fix the deals in place.** The **Deals in the File** table is editable:
   - a summary bar: N deals · start amount · n cells to fix;
   - every cell is required; currency must be a 3-letter code; amounts above zero; dates through a date picker;
   - **Add row**, a remove button on each row, and **Clear and re-upload**.
5. **Submit.** The batch is saved as **Submitted** in **FO Input**. The pop-up reads: *"{n} deals in {ref} were submitted for approval."* with View Batch · Copy Reference · Back.

### 8.2 Following a batch

* Batches are **not** rows of the Deals list. They live in **Business Process › Workflow History** with **Mode = Batch**.
  - Status tabs: **Waiting** (Submitted or Pending), **Completed** (Activated), **Stopped** (Rejected).
  - "Where It Is Now" shows the queue, or *Activated in Deals*.
* The **batch view page** (`/business-process/workflow-history/batched/:ref`) shows:
  - an *In the workflow* banner;
  - the hero, then fact cards (deals, start amount, balance amount);
  - Batch Info, then the Deals table;
  - every decision in the Activity panel.

### 8.3 Approving a batch (`/workflow/batch-deals/:ref`)

* **Layout:** the banner, then the hero, then the **Deals table** first (so the approver sees it without scrolling), then Batch Info.
* **Decisions:** the same decision bar as a single deal. Approve needs a confirmation; Pend and Reject need a reason.
* **Last approval:**
  1. The batch is **Activated**.
  2. **Every deal in it is added to the Deals list as a single, Activated deal.** Deals already on file are left alone.
  3. The page lands on Workflow History (Mode = Batch).
* A batch that is not in the workflow shows *"{ref} isn't in the workflow."*

---

## 9. Flow 5: after the deal is live (Manage service)

Services start from **Manage service ▾**, at the top right of the **Service History** panel on the deal page. Each item is greyed out, with its reason as a tooltip, when the deal's status does not allow it.

### 9.1 Amend: change financial terms (re-approval)

1. **Manage service › Amend** opens the deal screen in **Amend mode** (`/edit?amend=1`).
2. A callout reads: "Only the product's amendable fields are open. Saving creates version 2…". The open fields by family:

   | Family | Amendable fields |
   |---|---|
   | Money Market | maturity instruction, SSIs, settlement and confirmation method, notes |
   | Repo | maturity instruction, cash and securities SSIs, confirmation |
   | FX | SSIs, settlement and confirmation method, compliance fields |
   | Debt | dealing method, custodian, counterparty SSI, confirmation |

   On the legacy form, Amend opens every term. Tables stay view-only.
3. Every tab starts with **Version 1 (approved) → Version 2 (this amendment)**:
   - a table of Field · Version 1 · Version 2;
   - **Reason*** (Counterparty request, Booked in error, Settlement instructions changed, Price terms corrected, Customer request);
   - **Comment** (up to 250 characters).
4. The Cash Flow tab becomes **Proposed Cash Flow Schedule**:
   - a Change column: New / Changed / Removed / Unchanged, with old values struck through;
   - the label "V2 (draft) compared with V1".
5. **Save Amendment** raises the version and sends the deal to **FO Input**. The reason is recorded in the queue history. The approval then runs as in §7.

### 9.2 Adjust: non-financial details (no approval)

**Manage service › Adjust** opens the *Adjust Deal* dialog, filled with the current values:
- Deal Reference (read-only);
- **External Reference** and **Deal Notes**;
- **Reason** (Reference corrected, Notes updated, Counterparty request, Operational correction);
- **Comment**.

**Save Adjustment** changes the deal in place and logs *Adjusted*, with each old → new value and the reason. There is **no re-approval**. Adjust is not offered on closed deals.

### 9.3 Cancel: cancellation or reversal request

**Manage service › Cancel** opens the *Cancel Deal* dialog.
* **Shown read-only:** the deal reference and the **Cancellation Type**. The type depends on the start date:
  - **Cancel:** before the start date, so there is no cash effect.
  - **Reversal:** after the start date; payments, entries and accruals are reversed.
* **Entered:** **Reason*** (Booked in error, Duplicate deal, Counterparty withdrew, Wrong trading book) and **Comment**.
* **Submit for Approval** records *Cancel requested* (or *Reversal requested*) in the queue history and activity.

> As built, the request is recorded but its approval step is not modelled; the deal's status does not change. The Deals list's **Deactivate** (§9.8) is the direct way to make a deal Inactive.

### 9.4 Liquidate: early repayment, part or full

**Manage service › Liquidate** (Activated deals only) opens the *Liquidate Deal* dialog with a **Part / Full** switch:

| Mode | Fields | Effect |
|---|---|---|
| **Part** | Amount to Liquidate (must be above zero and below the balance; *Balance After* is shown), Reason (Counterparty request, Liquidity need, Limit reduction, Portfolio rebalancing), Comment | The balance drops. The deal **stays Activated**. A liquidation row is added and the activity logs *Part liquidated* with the old → new balance |
| **Full** | Reason, Comment | The whole balance is liquidated today. The status becomes **Liquidated** (Closed) and the balance 0 |

The same Liquidate action is on the deal page's **Settlement › Liquidation** section.

### 9.5 Revaluate: mark to market

**Manage service › Revaluate** (live deals only) opens the *Revaluate Deal* dialog:
- **Market Rate:** NGN per USD for FX, or % p.a. otherwise;
- **Reason** (Market rate moved, Month-end revaluation, Risk request, Price correction);
- **Comment**.

The dialog shows the gain or loss against the booked rate. Saving adds a **Revaluation** entry to Service History and logs the rate change and the result.

The end-of-day revaluation itself is separate: it runs in Market Risks › Revaluation and appears on the deal's **Revaluation** tab.

### 9.6 Confirm: the counterparty's confirmation

**Manage service › Confirm** is offered until the deal is confirmed. It records the counterparty's confirmation:
- **Method:** SWIFT (with the message type), E-mail, Recorded phone line or Signed confirmation;
- **their reference**, the person confirmed with, and a comment.

The deal is marked confirmed, and a **Deal Confirmation** entry joins Service History.

### 9.7 Reverse (built in the data layer, not on the menu)

The deal store has a **reverse** action (`dealsStore.reverse`, guarded by `reverseBlock`). It is allowed on Activated or Liquidated deals:
* **Liquidated deal:** the last liquidation is undone. The balance comes back and the status returns to **Activated** (*Liquidation reversed*).
* **Activated deal:** the deal is deactivated as reversed. The status becomes **Inactive**.

> As built, no button calls it yet: Manage service lists Amend, Adjust, Cancel, Liquidate, Revaluate and Confirm. A reversal after the start date is requested through **Cancel** (Cancellation Type *Reversal*, §9.3).

### 9.8 From the Deals list (row ⋯ menu)

* **View Details.**
* **Duplicate Deal** (§5). Needs a product with a deal form.
* **Deactivate:** allowed only for deals in the workflow or Activated. The status becomes **Inactive**.

On the deal page, deals still in the workflow can also be **recycled** (deleted) from the card at the bottom.

### 9.9 Maturity and routine services

A live deal's **Service History** builds up the routine services of its kind. There are ten per deal in the sample, plus one per liquidation:
* **Every deal:** New Deal Booking, Deal Confirmation, Settlement Instruction Update.
* **Money market:** Settlement, Interest Accrual, Rate Revaluation, Deal Amendment, Liquidation Quote, Withholding Tax Remittance, Maturity Repayment.
* **FX:** Nostro Funding, Pay Leg Settlement, Receive Leg Settlement, Customer Advice, Revaluation, Position Transfer, Deal Amendment.
* **Securities and bonds:** DVP Settlement, Custody Lodgement, Discount or Coupon Accrual, Mark-to-Market Revaluation, Deal Amendment, Coupon Payment or Liquidation Quote, Redemption.

Each service has a status:
- **Completed** once its day has passed;
- **In progress** on its day;
- **Pending** before its day.

A deal still in approval has only its booking started. At maturity the deal is **Matured**.

---

## 10. What each status allows

| Status | Edit | Amend | Adjust | Cancel / Deactivate | Liquidate | Delete (recycle) |
|---|---|---|---|---|---|---|
| Submitted / Pending | Fully | Yes | Yes | Yes | No | Yes |
| Rejected | Fully, then resubmit from FO Input | Yes | Yes | Yes | No | Yes |
| Activated | Limited: Common Reference, Deal Notes, Charge and Settlement Account | Yes (v2, re-approval) | Yes | Yes | **Yes** | No |
| Liquidated | No | Yes* | No | No | No | No |
| Matured / Inactive | No | Yes* | No | No | No | No |

\* Amend is offered whenever the product has a deal form. Its approval decides whether the change stands.

Revaluate and Confirm need a live deal; Confirm can be done once.

---

## 11. The four deal families

### 11.1 Money Market (MMP-004)

**Tabs:** Deal Terms · Maturity and Settlement · Cash Flow Schedule · Collateral (secured products only) · Messages.

* **Deal Terms:**
  - **Deal:** reference, status, product code (for example MM_PLC_FIXED_INTERBANK), direction from the product (Placement or Taking), Counterparty*, Entity / Desk.
  - **Dates and amount:** Trade Date*, Start Date*, Currency* (call products allow only their own currency), Principal*, Tenor* (7–365 days), Maturity Date (start + tenor, rolled). Call deals have no tenor or maturity.
  - **Interest:** Rate (%)* to 4 decimals, Day Count ACT/365 Fixed, Interest Payment* (at maturity, monthly or quarterly).
  - **Calculated:** Gross Interest = principal × rate × days ÷ 365; WHT 10% (CBN facilities are exempt); Net Interest = gross − WHT.
* **Maturity and Settlement:**
  - Maturity Instruction*: repay principal and interest, roll principal, or roll principal and interest.
  - Maturity Amount = principal + net interest.
  - Settlement Method: Gross RTGS, net or book transfer.
  - **Bank Pays** and **Bank Receives**: the SSIs in the deal currency.
  - Settlement message: pacs.009 / MT202 for banks, pacs.008 / MT103 for customers.
  - Confirmation: MT320 for banks, e-mail for customers.
  - Then Charges and Tax (§12.2).
* **Worked example:** NGN 500,000,000.00 at 18.50% for 90 days gives gross interest 22,808,219.18, WHT 2,280,821.92, net 20,527,397.26, and a maturity amount of 520,527,397.26.

### 11.2 Repo (RPO-002)

**Tabs:** Deal Terms · Maturity and Settlement · Cash Flow Schedule · Collateral (always required) · Messages.

* **Deal Terms:**
  - Type / Direction (for example "Classic, term / Reverse repo").
  - Counterparty*: needs a **master agreement** on file. Banks and the central bank have GMRA 2011; corporates have none, which gives RPD-018.
  - Currency*, Cash Amount*, Tenor* and Maturity (none for open repos), Repo Rate (%)*.
  - Repo Interest = cash × rate × days ÷ 365.
  - **Repurchase Amount:** the forward price on a buy/sell-back; "On notice" when open.
* **Maturity and Settlement:**
  - Maturity Instruction*: repurchase and return collateral, roll cash and interest, or roll cash only.
  - DVP settlement, Custodian*.
  - Our Cash SSI*, Counterparty Cash SSI*, Our Securities Account*, Counterparty Securities SSI*.
  - Messages pacs.009 (cash) and sese.023 (securities). Confirmation MT320.
* **Cash flows:**
  - cash at start;
  - securities in or out (nominal only);
  - any coupon inside the term, with the manufactured coupon passed back;
  - the repurchase cash and the securities returned.
* **Collateral** must cover the cash after haircut before the deal can be saved (RPD-005).
* **Worked example:** NGN 1,000,000,000.00 at 19.00% for 30 days gives repo interest 15,616,438.36 and a repurchase amount of 1,015,616,438.36.

### 11.3 FX (FXD-001)

**Tabs:** Deal Terms · Settlement and Compliance · Cash Flow Schedule · Swap Legs (swaps only) · Messages.

* **Deal Terms:**
  - **Deal:** product (FX_SPOT_CORP, FX_FWD_CORP, FX_SWAP_IB, FX_NDF_IB, FX_NDS_IB), Deal Type, Counterparty*, Dealer (the logged-in user), Trade Date and Time*, Channel (Voice, Platform or Branch), Broker.
  - **Amount and dates:** Currency Pair*, Bank Direction* (for example "Bank sells USD / buys NGN"), Deal Amount*, Amount Entered In* (base or quote), Tenor* (Spot only on spot deals; 1W…1Y or Broken on forwards), Spot Date (trade + 2 business days), Value Date*.
  - **Pricing:** Spot Rate*, Forward Points (from the curve, editable), Dealer Rate = spot + points, Margin*, Customer Rate = dealer ± margin, Counter Amount, Margin Income, Deviation vs Market.
* **Settlement and Compliance:**
  - Bank Pays and Bank Receives SSIs per currency, method (gross or net), message by counterparty type.
  - Confirmation: MT300, e-mail or portal.
  - **Customer Deal Compliance** (customers only): Purpose*, Regulatory Document Ref*, Customer Account* (FXD-022).
* **Swap Legs:**
  - Far Tenor*, Near Rate*, Swap Points*, Far Rate = near + points, Even amounts.
  - The **Legs** and **Net by Currency** tables.
* **Cash flows:** two rows per leg, one per currency; a swap has four.
* **Worked examples:**
  - Forward: USD 1,000,000.00 at spot 1,520.00 + 120.00 points + 5.00 margin gives a customer rate of 1,645.00, NGN 1,645,000,000.00, and margin income of NGN 5,000,000.00.
  - Swap: USD 2,000,000.00 at 1,500.0000 near and 1,560.0000 far nets to USD 0.00 and NGN +120,000,000.00.

### 11.4 Debt Instruments (DI-004S)

**Tabs:** Main · Settlement and Charges · Cash Flow Schedule · External Documents · Implied Terms · Messages.

* **Main:**
  - **Deal:** Instrument* (ISIN and name; ⓘ opens the instrument's details), Direction* (Buy or Sell), Counterparty*, Trading Book*, Trade Date*.
  - **Settlement Date (T+n)*:** bonds default to T+2, bills to T+0.
  - **Bond:** Nominal*, Quote Entry* (clean price or yield), Dirty Price, Accrued Days and Interest, Principal = nominal × clean ÷ 100, Settlement Amount = principal + accrued.
  - **T-bill:** Type* (upfront, primary auction or secondary), Face Value, discount rate or yield, Price = 100 × (1 − rate × days ÷ 365), Discounted Nominal.
* **Selling** adds:
  - the **Profit / Loss** (green or red pill);
  - **Holding to Relieve**: the cost method is the book's weighted average cost; a tranche table; tiles for *Cost relieved* and *of which OCI recycled*.
* **Price Check** (header button): compares the deal with the market quote (source MD_FEED_01), giving NPV, market value, modified duration and DV01. "Quote is not available" when there is no quote. It changes nothing on the deal.
* **Settlement and Charges:**
  - dealing method, custodian, DVP, SSIs, depository;
  - sese.023 receive or deliver;
  - charges, including WHT on corporate coupons and on bill discounts; government bonds are exempt;
  - Currency Reporting (USD and NGN equivalents).
* **Implied Terms** (view only):
  - discount or premium and its amortisation;
  - daily amounts;
  - unearned, account and trade profit;
  - EIR.
* **Worked example (bond buy):** USD 2,000,000.00 at 101.25 gives accrued interest 30,812.50, settlement 2,055,812.50, dirty price 102.790625 and yield 6.1862%.

### 11.5 Legacy products (Treasury Bill form)

Collateral Management, the 7 derivatives, Funds & Fees and Equity use one shared form until their own screens are specified.

**Deal Setup areas:** Deal Terms · Implied Terms · Security Information · Auxiliary Service · Deal Records.

* **Deal Terms:**
  - Counterparty*, Direction* (Buy or Sell), Trade and Settlement Date*, Face Value*, Discount Rate*.
  - Price = 100 × (1 − rate × t), Discounted Nominal.
  - Deal Notes*, Trading Book*, Investment Type*.
* **Deal Records:**
  - Deal Liquidation, Cashflow (Charge and Settlement Account), External Document, Documents, Charges.
  - A **Client Instruction** document is required on the Treasury Bill form.
* A **review page** runs before submit (§6.2).

---

## 12. Shared deal tabs: collateral, charges, cash flows, messages

### 12.1 Collateral (secured Money Market, Repo)

Required cover is shown first. There are two modes:

| Mode | When | How |
|---|---|---|
| **Record** | Placement or reverse repo: the counterparty's securities | Add rows (ISIN, nominal). The price, haircut, value after haircut and eligibility are filled in |
| **Holdings** | Taking or repo: the bank's own securities | Choose from **Bank's Unencumbered Holdings (eligible only)**. **+ Add** takes the nominal needed. Auto-allocate is available on Money Market only |

Value after haircut = nominal × price ÷ 100 × (1 − haircut). The **coverage line** shows:
- required cover;
- pledged after haircut;
- excess or shortfall;
- a Covered / Not covered pill.

Not covered blocks Submit (MMD-019, RPD-005).

### 12.2 Charges and Tax (every family)

The charges come from the family's charge set-up. Columns: Code · Type (Fee / Tax) · Basis · Amount · Ccy · **Waive**.
- A waived fee shows struck through, then 0.00.
- Tax is "Not waivable".
- **Charges Payable** sums what is due.

The approver sees every waiver.

### 12.3 Cash Flow Schedule (every family)

A read-only grid, built from the deal terms. The dealer never types on it.
- **Columns:** Value Date · Flow · Direction (Bank pays / Bank receives / Tax) · Ccy · Amount · SSI · Status (Projected).
- **Under it:** net cash at start and at maturity, and the version: V1 on approval, V2 (draft) during an amendment.

Configuration › Cash Flow describes the layouts this follows.

### 12.4 Messages (every family)

"Messages for this Deal":
- **Columns:** # · Event · Message · Channel (SWIFT or e-mail) · Recipient · Generated (for example "On approval", "Start date", "Maturity − 2 days") · **Send** (tick) · Reason · **View**.
- **The list follows the counterparty type:**
  - banks get MT320, MT300, MT518 and pacs.009;
  - customers get e-mail confirmations and pacs.008.
- **Changes:** switching a message away from its set-up marks the row **Changed** and needs a **Reason** before saving (MMD-031, RPD-031, FXD-031).
- **View** opens the message slide-out:
  - the route (us → counterparty BIC);
  - for SWIFT, *In plain language* beside *What will be sent*;
  - for e-mail, the mail view.

---

## 13. The deal view page

`/operation/my-deals/:ref`, with the deal list on the left.

* **Hero:** reference, counterparty, product, status, and the trade, settlement and currency facts.
* **Fact cards:** Start Amount, Balance Amount, Trade Date, Settlement Date.
* A workflow callout shows while the deal is still in the queues.
* **Tabs** (one segmented track):

| Tab | Shows |
|---|---|
| **Summary** | Fold-out sections: **Deal Summary** first (open), then the deal's groups (Pricing, Interest, Swap Terms, Implied Terms, Collateral, Maturity, Currency Reporting, Auxiliary) and the posting |
| **Service History** | Every service on the deal (§9.9) and **Manage service ▾**. A row opens the service's details: amounts, parties, payment route, SSIs, terms, documents, settlement statement, charges and currency valuation |
| **Messaging** | SWIFT messages and e-mails, oldest first, including pacs.008 / pacs.009 on the settlement date. The eye button opens the message |
| **Cashflow** | The terms (accounts, dates, tenor, rate, day count) above the schedule, with a running net |
| **Settlement** | Fold-out sections: Settlement instruction (open), Settlement legs, Charges, **Liquidation** (with the Liquidate button) |
| **Revaluation** | The deal's end-of-day valuation snapshots (fair value, level, carrying amount, PV01, journal, history). `?tab=Revaluation` opens it |
| **Balance** | Booked, settled, accruals, liquidations and the current balance |
| **Documents** | The documents the product requires and what is on file. View opens the document slide-out |

A deal still in approval shows nothing as posted, sent or settled: everything is Pending or Projected.

---

## 14. Validation and message codes

| Code | Rule | Family |
|---|---|---|
| MMD-002 / RPD-002 | Tenor is outside the product's range | MM, Repo |
| MMD-003 / RPD-003 | Amount is outside the product's limits for the currency (1m–50bn) | MM, Repo |
| MMD-005 / RPD-021 | Rate is outside the product's rate band | MM, Repo |
| MMD-007 / RPD-007 | No SSI (or securities account) for this counterparty and currency | MM, Repo |
| MMD-014 / RPD-014 | Maturity instruction is required | MM, Repo |
| MMD-016 | Counterparty type not allowed for the product (interbank: banks; corporate and call deposit: corporates and individuals; CBN: the central bank) | MM |
| RPD-018 | No master agreement on file for this counterparty | Repo |
| MMD-019 / RPD-005 | Collateral after haircut is below the cover required | MM secured, Repo |
| MMD-020 / RPD-004 | Security not eligible on the product's eligibility and haircut schedule | MM secured, Repo |
| MMD-021 / RPD-022 | Nominal is more than the unencumbered holding | MM secured, Repo |
| MMD-031 / RPD-031 / FXD-031 | A message changed from its set-up needs a reason | All |
| FXD-002 | Tenor not allowed on this product (spot only on spot deals; no SPOT on forwards) | FX |
| FXD-003 | Amount is outside the product's limits | FX |
| FXD-005 (warning) | Margin above the tier | FX |
| FXD-007 | No SSI for this counterparty and currency | FX |
| FXD-020 (warning) | Rate deviates more than 0.50% from the market | FX |
| FXD-021 (warning) | Net open position at or above 90% of the desk limit | FX |
| FXD-022 | Customer compliance details are required | FX |
| MMC-009 | You cannot approve your own change | All approvals |
| — | Settlement date can't be before the trade date, or on or after maturity | Debt, legacy |

When a product from Configuration › Products is linked, its own bands and limits replace the fixed ones above (`PRODUCT_LINK.rules`).

---

## 15. Integration with other modules

| Module | How deals use it |
|---|---|
| **Configuration › Products** | The deal screens read the live products of each family through the registries in `config/dealProducts.js`, filled by `data/products/link.js`: rate bands, tenors, amounts, SSIs, charges and message set-ups |
| **Configuration › Cash Flow** | The layouts the Cash Flow Schedule follows (no templates) |
| **Configuration › Limits** | Check Transaction previews the limit check a deal would get. The deal screen does not call it yet |
| **Market Risks › Revaluation** | The end-of-day run values live deals. The deal's Revaluation tab shows the result |
| **Messaging (Incoming / Outgoing)** | Messages raised by deals, and matching incoming confirmations, refer to the deal reference |
| **Home** | The **My Deals** card is the Deals table. The **Workflow** card is where approvers pick up deals and batches |
| **Business Process** | Workflow History holds batches (Mode = Batch). Process runs can reference deals |
| **Global search** | Deals are indexed by reference and counterparty |
| **Static Data** | Counterparties (legal entities of type IND, BANK or CORP, Enabled), accounts, currencies, trading books |

---

## 16. Mocked data and known limitations

* All stores (deals, batches) are in memory. Uploads are read in the browser (CSV and the template's .xls); `.xlsx` is not parsed. Document uploads are mock.
* Dates roll on weekends only; there is no holiday calendar in the deal screens yet.
* **Cancel** records a request for approval, but the approval step of a cancellation is not modelled.
* The limit check is not called from the deal screen; Check Transaction is a preview.
* Permissions (`CAN_MANAGE_DEALS`, `CAN_MANAGE_BATCHES`) are always on.
* The FX reporting rate is a fixed sample (dashboard rate 1,627.50).
* The legacy products still share the Treasury Bill form.
* The deal screens' Cash Flow Schedule still shows a *Cash Flow Template* fact. Products no longer have templates since 3 Dec 2026, so this should become the layout.

---

## 17. File map

| What | File |
|---|---|
| Categories, products, sub-products, queues, permissions | `src/config/dealProducts.js` |
| Families, tabs, product set-ups, SSIs, securities, holdings, reasons | `src/config/dealFamilies.js` |
| Every field of every family tab | `src/config/dealFamilyFields.js` |
| Figures, cash flows, collateral cover, charges, messages, checks, sample values | `src/data/dealMath.js` |
| Deal store: create, save, approve, pend, reject, adjust, liquidate, revaluate, confirm, reverse (no button yet), batch activation | `src/data/deals.js` |
| Sample tab data for the deal page | `src/data/dealTabs.js` |
| Capture page (all families and legacy) | `src/pages/DealFormPage.jsx` |
| Family tabs and dialogs | `src/components/DealFamilyTabs.jsx`, `src/components/DealFamilyDialogs.jsx` |
| Legacy form sections | `src/components/DealSections.jsx` |
| Deal view page | `src/pages/DealDetailsPage.jsx` |
| Deals list | `src/pages/DealsListPage.jsx`, `src/components/MyDealsTable.jsx` |
| New Deal menu and picker | `src/components/NewDealMenu.jsx`, `src/components/DealProductPicker.jsx` |
| Batch upload and view | `src/pages/BatchDealFormPage.jsx`, `src/pages/BatchDealDetailsPage.jsx` |
| Approval decision bar | `src/components/WorkflowDecision.jsx` |
