# Product & Domain Data review — changes to make

**Meeting:** Call with Daniel Aigbe, 3 Dec 2026 (≈55 min)
**People:** Mr. Emma (Emmanuel Nkenwokeneme), Henry Osakare, Daniel Aigbe
**Screens:** Static Data › Domain Data; Configuration › Products › All Products › New Product (Foreign Exchange, then Repurchase)
**Source:** the Teams transcript (rough; many lines are garbled) plus the screen share from 29:15. Items marked **Check** were not clear enough to build without confirming.

---

## The rule behind most of these

Same as 1 Dec: the product screen should only hold what is truly *about the product*. Anything another part of Egora owns — global/system parameters, the Rules Engine, the posting engine, the SWIFT engine, currency calendars, the cash flow set-up — comes off the product.

New this time: **some settings are bank-wide, not per product.** Mr. Emma's "hierarchy" (system → country → region → … like Nigeria → state → area → street): what is set at a higher level applies below it. Whether the bank is conventional or non-interest, and which message standard it uses (ISO 20022 or MT), are **global parameters**, set once for the bank.

---

## 1. Domain Data (Static Data) — redesign, modelled on Optimus pick lists

Mr. Emma: "I think they have a good idea, but they did not do it well." Keep Domain Data, **modify it** to work like the **pick list** in Optimus (he had it opened in Optimus during the call).

| Point | What to do |
|---|---|
| Every value has a **code (key)** | The system generates a key when a value is created. The **code is what's saved** in the database and used to link the value wherever it's used ("we don't save text like this"). |
| Value fields | **Code**, **Name** (the display value) and **Description**. That's all a value needs. |
| Extra columns / entities | Remove what isn't needed ("all these entities, we don't need them"). |
| **Controlled** flag | Remove — "I don't think it makes sense". **Check** with Mr. Emma before dropping it entirely. |
| **Active** | Keep an Active / Inactive state. A new value must be **activated** before use (check and balance; can go through workflow approval). |
| **Dependent values** | A value can depend on a value in another domain. Example he built: **Product Category** (Foreign Exchange, Money Market, …) and **Product Type** under it (FX → Spot, Forward, …; Money Market → its own types). Picking a category shows only its types. |
| Limits | The limits domains don't belong in Domain Data (limits have their own module now). |
| Example domain | Account Type: savings, fixed, current… — the bank defines all the possible values. |

**Check:** the exact Optimus pick-list layout (list, value form, dependency picker). Daniel to look at Optimus › Pick List and match it.

## 2. Product form — General

| Field | Action | Notes |
|---|---|---|
| Product Type (Foreign Exchange, Repurchase…) | **Rename → Category** | First field. Options from the new **Product Category** domain. |
| Product Subtype (Spot…) | **Rename → Product Type** | Second field. Options from the **Product Type** domain, filtered by the Category picked. |
| Product Code, Product Name | **Keep** | Next after Category and Type. The product code is also what licences are generated against. |
| Cash Flow Layout | **Remove** | Cash flow is defined in its own set-up, which points at products. |
| Non-Interest Window | **Remove** | Not a product setting: the bank's regime is a **global parameter**. If the bank is non-interest, every product follows automatically. |
| Banking Regime (Repo) | **Remove** | Same reason. |
| Directions | **Check** | Mr. Emma questioned it ("why put down one direction…"); asked to rearrange the General fields. |
| Field order | **Change** | Category → Product Type → Product Code → Product Name, then the rest. "We'll come back and adjust" as the system is built. |

Needed elsewhere: a **Global Parameters** (system / control parameters) screen, where the bank's regime and similar bank-wide settings live. Not there yet ("I have not added it… it will be global parameter").

## 3. Pricing and Margin

| Field | Action | Notes |
|---|---|---|
| Rate Source, Reference Rate Side, Margin Method, Rate Rounding | **Keep** | |
| Margin Tiers | **Remove** | "Take it off with this rule" — the Rules Engine handles margins. **Check** (on 1 Dec it was "make optional"). |

## 4. Trading Rules

| Field | Action | Notes |
|---|---|---|
| Minimum / Maximum Tenor, Broken Dates Allowed | **Check** | He wanted them together on one screen/section; not removed. |
| Amount Rules per Currency | **Remove** | "You already set up the rules in the rules engine." |

## 5. Settlement and Confirmation

| Field | Action | Notes |
|---|---|---|
| Settlement Methods | **Keep** | |
| SSI Selection | **Change** | Ask **whose** SSI to use: **Counterparty** or **Dealer**. Default: Counterparty. Remove the "Bank policy: …" option. |
| Bank policy wording | **Remove** | Defaults come from the global parameters; the user leaves a field at its default or picks another option. |
| Confirmation Method | **Change** | Options from **Domain Data** (MT300, ISO 20022 fxtr.014, Email), not a fixed list. |
| Payment Message | **Keep** | |
| Settle on Holiday (Repo) | **Remove** | The currency's calendar decides it. |
| Matching Mode, Chase After, If Unconfirmed (Repo) | **Remove** | The SWIFT engine / follow-ups handle them (as on FX). |
| Securities Messages (Repo) | **Remove — Check** | The global parameter (ISO 20022 vs MT) decides which messages are generated. |

## 6. Accounting

| Field | Action | Notes |
|---|---|---|
| Accounting Template | **Remove** | In posting you pick the product and define everything there. |
| Accounting Books (Repo), Event to Posting Rule Mapping | **Remove** | Posting engine. |
| Revaluation Method (and Frequency/Curve) | **Remove** | "Remove it." |
| Profit Centre | **Remove — Check** | "You don't need it… you cause problem." |

## 7. Lifecycle

| Field | Action | Notes |
|---|---|---|
| Liquidation Methods, Minimum Liquidation | **Keep** | |
| Maximum Extensions | **Check** | "They want to confirm." |
| Amendable Fields, Change After Confirm | **Keep** | "We just want to configure it." |

## 8. Repurchase (Repo) — extra

| Field | Action | Notes |
|---|---|---|
| Cash Flow Layout, Banking Regime | **Remove** | As FX. |
| Currencies | **Keep** | |
| Rate › Spread / Rate Bands per Currency | **Remove — Check** | Rate bands are rules ("this guy is already managing it" — Rules Engine). |
| Collateral tab | **Keep** | |
| Tenor › Rate Reset Frequency | **Remove** | |
| Settlement / Accounting | As sections 5 and 6 | |

---

## Action items

**Daniel**
1. **List the changes first** (this note) and share them.
2. **Domain Data:** rework it on the Optimus pick-list idea (code/key, name, description, active, dependent values; drop the extras), and add the Product Category → Product Type domains.
3. **Domain Data — rename "Metadata":** the item form copies Optimus's "Metadata" label with Key / Value columns. That's developer wording Mr. Emma won't accept, and Key / Value clash with the domain Key and the item Value. Rename the section to **Sub-values** (or **Types**, if it only ever holds product types), its columns to **Code** and **Display text**, and the items-table column to **Sub-values**. Labels only; how it works stays the same. **Check** the word with Mr. Emma.
4. **Products:** apply sections 2–8 to the All Products form (FX and Repo, then the others).
5. **User guide:** start one; check that every page (front office and back office, every process) is in the design.

**Later (reminder)**
- **Limit Type in Domain Data:** Mr. Emma said limits don't belong in Domain Data. Moving limit types out isn't Daniel's task; raise it with whoever owns Limits.

**Mr. Emma**
- Works on the Rules Engine and its documentation, once the list is in.
- Global parameters (bank regime, message standard) to be defined.

## Open questions
- Exactly which Domain Data columns stay (is **Controlled** gone?).
- Margin Tiers: removed (3 Dec) or optional (1 Dec)?
- Directions, tenors, Maximum Extensions, Profit Centre — see the Check rows.
- Where Global Parameters lives in the menu.
- The word for an item's sub-values in Domain Data (Sub-values, Types…), replacing Optimus's "Metadata".
