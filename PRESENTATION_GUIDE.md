# Egora: Presenter's Guide

Plain-English notes for presenting **Static Data**, **Configuration (Accounting and EOD Setup)**, **EOD Operations** and **Administration**. Each module gives you:

- what it is in one sentence
- why the bank needs it
- a bank example
- what every field on the screen means, why it matters and an example value
- a line or two you can say while presenting

Fields marked **\*** are required.

---

## 0. The big picture (say this first)

**Egora is a treasury management system.** The treasury desk of a bank (or a firm like Meristem) buys and sells money and securities: FX, treasury bills, bonds, money-market placements. Egora records those deals and makes sure every deal settles on the right date, at the right rate, into the right account, and is accounted for correctly.

For that to work, the system first needs to know the bank's "facts of life":

| Area | Plain meaning | Analogy |
|---|---|---|
| **Static Data** | The reference facts every deal depends on: accounts, countries, currencies, calendars, counterparties, books, pick-lists. | The bank's address book and rule book. |
| **Configuration › Accounting** | How every deal turns into debit and credit entries in the ledger. | The accountant's recipe book. |
| **Configuration › EOD Setup** | The list of jobs the system runs every night after the desk closes, in what order and when. | The night-shift checklist. |
| **Operation › EOD Operations** | The control room where you watch tonight's run, fix problems and close the month or year. | The night-shift control room. |
| **Administration** | Who can sign in, what each person can see and do, and the security rules. | The security desk. |

### Rules that apply almost everywhere (mention once, then point at them)

- **Maker-checker ("four eyes").** One person makes a change and a *different* person approves it. Until it's approved, the old version stays in force. You can never approve your own change. This is standard bank control: no single person can change sensitive data alone.
- **Statuses:**
  - **Pending approval**: waiting for the second person.
  - **Active**: approved and in use.
  - **Inactive**: switched off, but its history is kept.
  - **Rejected**: the approver said no and gave a reason. The maker can fix it and resubmit.
- **Recycle (not delete).** Deleting is called *Recycle*. Records that are still in use can't be recycled. The system offers to *Deactivate* them instead, so history is never broken.
- **Pull.** Some records don't need typing. Accounts and legal entities can be pulled from the bank's core banking system, and countries from the ISO reference list. Pulled records arrive ready to use.
- **Activity panel.** On every view page, the history icon after the action buttons (e.g. after Edit and Deactivate) opens the Activity panel:
  - It slides in from the right, pushes the page over and folds the sidebar.
  - It shows who did what and when (created, edited with old → new values, approved, rejected, followers, comments, emails).
  - The search icon filters the feed by person or text.
  - At the bottom, **Comment** (type @ to mention someone) and **Email** (From, To with people tags, Subject, message).
  - The × closes it and the page goes back to how it was.
  - This gives auditors the trail they need.
- **Edit in place.** On a record's page, *Edit* turns the details into a form right there, with no separate edit page.

### Signing in (two steps)

1. **Username (or email) and password.** These are checked against the bank's directory (Active Directory). This is single sign-on: staff use the same login they use for the bank's other applications, so there is no separate "SSO" button.
2. **Two-factor verification.** The bank sets the default method in Administration › Policies, and the **OTP | Authenticator** switch at the top right lets the user change it:
   - **OTP**: a 6-digit code is sent to the user's email, and they type it in.
   - **Authenticator**: the screen shows a number (e.g. 58). The user opens their authenticator app and selects that same number to approve.
   - Either way, the code or request is valid for a short time (30 seconds by default). A countdown shows the time left, and when it runs out the user must sign in again.

**Demo:** any username or email, any password and any 6 digits work. With Authenticator, the mock app approves by itself after about 6 seconds.

**Say this:** "Sign-in uses the bank's own directory, then a second factor. A stolen password alone isn't enough."

### Demo tips

- You're signed in as **Pamela Ogochukwu (Administrator)**. Anything Pamela creates shows "You can't approve your own change". That's correct behaviour, so present it as a feature.
- To **show an approval live**, use the records that were seeded as made by *other people* (cheat sheet in section 6).
- **Quick-fill on New forms:** press **Tab** on an empty field to fill a sample value. Press Tab twice quickly to fill the whole form.
- Reloading the page resets all demo data.

---

## 1. Static Data

**One sentence:** Static Data is the reference information that rarely changes but that every deal relies on.

**Why it matters:** if a currency's settlement days, a holiday or a counterparty's details are wrong, every deal that uses them is wrong. That's why most of it is maker-checker controlled.

### 1.1 Account (Account Definition)

**What it is:** the list of the bank's internal accounts that money moves through. Examples are operating cash, nostro accounts at other banks, FX position accounts, income, expense and suspense accounts.

**Why the bank needs it:** when a deal settles or is accounted for, the money has to land in a real account. Egora must know each account's number, currency, type and owner.

**Bank example:** *Nostro – Citibank New York*, number 1000200001, type *Due from Banks*, USD, owned by EGORA, Lagos Island Branch. A **nostro** is the bank's own account held at a foreign bank, used to pay and receive dollars.

**Fields when creating an account** (button **+**, or **Pull Account**):

- **Core Banking Acct. No.** \*
  - The account number exactly as it exists in the bank's core banking system (e.g. T24 or Finacle). It's what links Egora's record to the real account, so entries can be sent to the right place.
  - Rules: 6–20 digits, must be unique, and it can't be changed after creation.
  - *Example:* 1000200001.
- **Name** \*
  - The account's descriptive name, the one staff will recognise in lists and reports.
  - *Example:* "Nostro – Citibank New York" or "Operating Cash – USD".
- **Type** \*
  - What kind of account it is in accounting terms. It decides where the account sits in the balance sheet or income statement, and which accounting rules may use it.
  - Options come from the Domain Data list *accountType*: Asset, Liability, Equity, Income, Expense, Cash & Balances, Due from Banks, Settlement Account, Suspense, CCY Position Account, Retained Earnings and others.
  - *Example:* a nostro is *Due from Banks* (money another bank owes us). A temporary holding account is *Suspense*.
- **Interface Order** \*
  - How entries for this account are passed on to core banking.
  - *Aggregated* means many transactions are summed into one entry. *Single* means each transaction is sent on its own.
  - *Example:* a busy cash account is usually Aggregated so core banking isn't flooded. A nostro may be Single so each payment can be traced.
- **Parent Account**
  - Puts this account under another one to form a hierarchy, so balances can be viewed by group. Optional.
  - The system blocks loops: an account can't be its own parent or sit under one of its own children.
  - *Example:* "Operating Cash – GBP" sits under "Operating Cash – USD".
- **Parent Account Id**
  - Read-only. Filled in automatically with the parent's internal ID once you pick a parent.
  - *Example:* ACC00012301.
- **Last Closing Date**
  - The date the account's books were last closed (balances finalised). Useful for period-end control. Optional.
- **Legal Entity** \*
  - The company in the group that legally owns the account.
  - *Example:* EGORA or MERISTEM.
- **Currency** \*
  - The currency the account is held in. Deals in other currencies can't post into it unless it's a multicurrency account.
  - *Example:* USD for the Citibank nostro.
- **Branch** \*
  - The branch the account belongs to.
  - Options: Head Office – MWML, Lagos Island Branch, Abuja Branch, Port Harcourt Branch.
- **Effective Date** \*
  - The date from which the account can be used. It defaults to today. A future date lets you set up an account in advance.
- **Creation Date/Time**
  - Read-only. Stamped by the system when the account is submitted.
- **Status**
  - Read-only. A new account always starts as *Pending approval* and becomes *Active* once a second person approves it.
- **Account Options** (tick boxes):
  - **Multicurrency Account**: the account can hold balances in more than one currency.
  - **Default Charge Account**: the account fees and charges are taken from when no other account is specified.
  - **Portfolio Managed Account**: the account belongs to a managed (wealth-management) portfolio, so it's handled under portfolio rules.
- **Additional information**
  - Any extra facts as name/value pairs. Optional, but each row needs both a name and a value.
  - *Example:* GL Code = "100100 – Cash in Bank", Cost Centre = "TRS001 – Treasury", Region = "North America".

**Pull Account:** fetches accounts straight from core banking, so nobody retypes them and there are no typing mistakes.

- **Individual:** search by account number, name or customer ID. All of that customer's accounts are listed and you tick the ones to bring in.
- **Multiple:** paste many account numbers, or upload a CSV. Numbers that aren't found are listed as "Not found in core banking".
- Pulled accounts arrive **Active**. Re-pulling an account refreshes it.

**View screen:**

- account number, name, type, currency, branch and effective date at the top
- fact cards for currency, branch, created and last updated
- the full Basic Info, Additional information and activity
- buttons: **Edit**, **Deactivate** (needs a reason and an approval; the account stops being offered for new postings), and **Recycle** at the bottom

**Say this:** "Accounts are where the money actually lands. We can pull them from core banking in seconds instead of keying them in, and any manual change needs a second person's approval."

**Show these statuses:**

- *Operating Cash – EUR*: Pending approval
- *FX Position – NGN*: Rejected, reason "Details did not match the core banking record"
- *Nostro – Standard Chartered London*: Inactive

### 1.2 Country (Country Configuration)

**What it is:** the official list of countries (ISO codes like NG, US, GB). Each one has a time zone, a default currency, validity dates and an address format.

**Why the bank needs it:**

- The **time zone** decides cut-off times and when the trading day rolls over for entities in that country.
- The **default currency** links the country to its money.
- The **address format** controls how addresses print on SWIFT payment messages.

**Bank example:** *NG – Nigeria*, West Africa Time (Lagos), currency NGN, valid 2020 to 2099.

**Fields when creating a country:**

- **ISO Code** \*
  - The official 2-letter country code from the international ISO 3166 standard. Every system in the world recognises it, which is why it's the key used to link countries to entities, currencies and accounts.
  - Rules: exactly 2 letters, upper-cased automatically, unique, can't be changed later.
  - *Example:* NG for Nigeria, GB for the United Kingdom.
- **Name** \*
  - The official short name of the country.
  - *Example:* "Nigeria".
- **Time Zone** \*
  - The time zone of the country's main financial centre. It drives cut-off times and when the trading day rolls over for every legal entity based there.
  - Changing it on a country that already has entities shows a warning with how many entities are affected.
  - *Example:* (UTC+01:00) West Africa Time — Lagos.
- **Default Currency** \*
  - The country's main currency. It's used as the default when setting up entities and accounts in that country.
  - *Example:* NGN — Nigerian Naira.
- **Effective From** \*
  - The date the country record starts being valid. It defaults to today.
- **Effective To** \*
  - The date it stops being valid. It defaults to 31/12/2099 (effectively "no end") and must be after Effective From.
  - Deactivating a country sets this to today.
- **Address Format**
  - A template for how an address is printed on SWIFT payment messages, using placeholders like {Street}, {City}, {Postcode}, {Country}. Optional.
  - A live preview shows the result in capitals. A line longer than 35 characters turns red, because SWIFT cuts lines off at 35 characters and the address would be truncated.
  - *Example:* the US uses "{City}, {Postcode}" on one line.
- **Additional information**
  - Extra facts as name/value pairs. Optional.
  - *Example:* Region = West Africa, Sovereign rating = B-.

**Pull:** loads countries from the official ISO 3166 list. New ones arrive Active; existing ones just get their name refreshed. In the demo, the first pull adds Kenya, Ghana, Egypt and Hong Kong.

**View screen:**

- flag, region, local time, and how long the record has been in effect
- basic details
- linked currency (with its spot days and day count)
- SWIFT address preview using a sample address

A country that's still in use can't be recycled; the system suggests deactivating it instead.

**Say this:** "Countries matter more than they look. The time zone decides cut-offs for every entity in that country, and the address format decides how payments print on SWIFT."

**Demo:** *CN – China* is pending approval and can be approved live.

### 1.3 Currency Definition

**What it is:** the market conventions for each currency: how many days a deal takes to settle, how interest is counted, how many decimals, and its benchmark rate.

**Why the bank needs it:** every value date, interest figure and rounded amount on a deal comes from these settings. Getting them wrong means paying the wrong amount on the wrong day.

**Bank example:**

- **NGN**: settles T+2, interest counted ACT/365, 2 decimals, benchmark NIBOR 3M, Nigerian holiday calendar, settlement cut-off 15:00. Flagged as a *risk currency*.
- **USD**: ACT/360, SOFR 3M, flagged as the *reporting currency*.

**Fields when creating a currency** (pick the currency first and most fields fill themselves):

- **Currency** \*
  - Pick from the official ISO 4217 list of currencies not yet set up. Picking one fills in the ISO code, name, numeric code and decimals. Where known, it also suggests the benchmark rate, country, holiday calendar, time zone and financial centre.
  - *Example:* KES — Kenyan Shilling.
- **ISO Code**
  - Read-only. The 3-letter code, e.g. NGN, USD.
- **ISO Numeric Code** \*
  - The official 3-digit number for the currency. Some payment and reporting systems use numbers instead of letters.
  - Rules: exactly 3 digits, unique.
  - *Example:* 566 for NGN, 840 for USD.
- **Country** \*
  - The currency's home country. Only active countries can be picked, so the country must exist first.
  - *Example:* to create KES, Kenya must be set up (or pulled) first.
- **Spot Days** \*
  - How many business days after the trade a normal deal in this currency settles. It's how the system works out value dates.
  - Options: T+0, T+1, T+2, T+3. Default T+2.
  - *Example:* a USD/NGN deal done on Monday at T+2 settles on Wednesday (skipping holidays).
- **Rounding**
  - How amounts are rounded when they have more decimals than allowed: to the nearest, always up, or always down. Default Nearest.
- **Day Count** \*
  - The rule for counting days when calculating interest. It changes the interest amount.
  - **ACT/365**: actual days divided by 365. Used for NGN and GBP.
  - **ACT/360**: actual days divided by 360. Used for USD and EUR money markets, so it pays slightly more interest for the same rate.
  - **30/360**: every month counts as 30 days. Common for bonds.
- **Holiday**
  - The holiday calendar used to skip non-working days when calculating value dates. Optional.
  - *Example:* NGLAG for NGN.
- **External System Code**
  - The currency's code in other systems, so messages to those systems use the right code.
  - *Example:* T24-NGN.
- **Decimals** \*
  - How many decimal places amounts in this currency have. It must match the official ISO figure, or the system refuses it.
  - Range 0–4, default 2.
  - *Example:* NGN has 2 (kobo); JPY has 0.
- **Rate Decimals** \*
  - How many decimal places exchange and interest rates are shown and stored with.
  - Range 0–8, default 4.
  - *Example:* USD uses 5.
- **Ref. Index** \*
  - The benchmark interest rate for the currency. Floating-rate deals and valuations are priced against it.
  - Options include SOFR (USD), SONIA (GBP), €STR (EUR), NIBOR (NGN), JIBAR (ZAR).
  - Picking a retired benchmark (USD LIBOR, GBP LIBOR, EONIA) shows a warning naming its replacement.
- **Tenor** \*
  - Which period of the benchmark is used: 1M, 3M or 6M. Default 3M.
  - *Example:* NIBOR 3M is the 3-month Nigerian interbank rate.
- **Time Zone** \*
  - The time zone the cut-offs below are measured in.
- **Settlement Cut-off**
  - The latest time in the day a payment in this currency can still settle today. Deals entered after it are flagged.
  - *Example:* NGN 15:00.
- **Trading Cut-off**
  - The latest time a deal in this currency can be traded for today.
  - *Example:* NGN 14:00.
- **Currency Type** \*
  - **Major** (widely traded, like USD and EUR), **Minor**, or **Exotic** (less liquid, like NGN). This affects risk treatment.
- **Financial Center**
  - The main city where the currency is traded. If it doesn't match the time zone's city, the system shows a note.
  - *Example:* Lagos, New York.
- **Risk currency**
  - Switch on for restricted currencies or currencies traded as NDFs (non-deliverable forwards). These get extra risk monitoring.
- **Reporting currency**
  - Switch on for the currency the bank reports in. Usually USD for group reporting.
- **Active**
  - Whether the currency can be used. Switching it off makes the currency Inactive once approved.
- **Comment** and **Additional information**
  - Free notes and name/value facts.
  - *Example:* Peg = USD 1:1.

Changing spot days or day count on an existing currency shows a warning that it affects all *new* deals; existing deals are not changed.

**View screen:**

- identity, settlement conventions, precision (with a sample amount and rate), trading hours, classification

A currency still used by pairs, positions or entities can't be recycled.

**Say this:** "This is where we tell the system that a naira deal settles in two business days and counts interest on a 365-day year. Change it, and the system warns you that it affects every new deal."

**Demo:** *ZAR* has a pending edit (cut-off 15:00 → 14:00) to approve live.

### 1.4 Currency Pairs

**What it is:** how each pair of currencies is quoted and traded, e.g. USD/NGN. Each direction is its own record (USD/EUR and EUR/USD).

**Why the bank needs it:** FX deals are priced per pair. The pair says which currency is priced in which, how small a price move can be, and how far a dealer's rate may drift from the market before it's flagged.

**Bank example:** *USD/NGN* settles T+0, point value 0.01, quoted *Direct*, rate tolerance 1%.

**Fields when creating a pair:**

- **Base currency** \* and **Quote currency** \*
  - The quote reads "1 unit of Base costs X units of Quote". Both must be different and the pair must not already exist. They can't be changed after creation. The ⇄ button swaps them.
  - *Example:* USD/NGN means 1 US dollar priced in naira, e.g. 1 USD = 1,550 NGN.
- **Spot days** \*
  - Settlement days for deals in this pair. It can differ from the individual currencies. Default 2.
  - *Example:* USD/NGN is T+0 (same day).
- **Point value** \*
  - The smallest price step for the pair, often called a "pip". It's used to measure and display price movements. Default 0.0001.
  - *Example:* USD/NGN uses 0.01; EUR/USD uses 0.0001.
- **Rate type** \*
  - **Direct**: the rate is quoted as units of quote currency per one base unit. **Indirect**: the other way round. It decides how the rate is applied when converting amounts. Default Direct.
- **Basis point** \*
  - The unit used to express small differences between rates, e.g. a dealer's margin. Default 1.
- **Rate reduction tolerance (%)** \* and **Rate increase tolerance (%)** \*
  - How far below or above the market rate a deal may be booked before the system flags it. It's a control against off-market or mistaken deals. Default 0.5% each.
  - *Example:* with 1%, a USD/NGN deal booked more than 1% away from the market rate gets flagged for review.
- **Amount tolerance round-up** \* and **round-down** \*
  - The small difference allowed on converted amounts because of rounding. Default 0.01 each.
- **Effective date**
  - When the pair starts being valid. Optional.
- **Additional information**
  - Name/value facts. Optional.
  - *Example:* Source = Reuters.

**View screen:** shows "USD / EUR — 1 US Dollar priced in Euro", a sample conversion, quoting, tolerances, linked currencies and activity.

**Say this:** "Tolerances are a control. If a dealer books a rate too far from the market, the system catches it."

**Demo:** *GBP/EUR* has a pending edit.

### 1.5 Holiday Calendar

**What it is:** each financial centre's working calendar: weekends, yearly public holidays and one-off exceptions.

**Why the bank needs it:** settlement dates must fall on working days. If a deal would settle on a Lagos holiday, it moves to the next working day. Currencies, legal entities and trading books all point to a calendar.

**Bank example:** *NGLAG – Nigeria Holiday Calendar*:

- weekend Saturday and Sunday
- every-year holidays: New Year, Labour Day, Independence (1 Oct), Christmas, Boxing Day
- one-off dates such as Good Friday

**Fields when creating a calendar:**

- **ISO Code** \*
  - The financial-centre code (country + city), picked from a list of 20. Picking one pre-fills the name and currency. Centres already in use are marked "in use". It can't be changed later.
  - *Example:* NGLAG = Nigeria (Lagos), USNYC = United States (New York).
- **Name** \*
  - The calendar's name.
  - *Example:* "Nigeria Holiday Calendar".
- **Currency**
  - The currency the calendar mainly applies to. Optional.
  - *Example:* NGN.
- **Version**
  - Read-only. Starts at 1 and goes up automatically with every approved change. It tells you which calendar was in force when a deal settled.
  - *Example:* USNYC is on version 4.
- **Description**
  - Free text describing the calendar.
- **Non-Business Days** \*
  - The weekly days off. Saturday and Sunday are ticked by default. Unticked days are normal business days.
  - If you untick all of them, the system asks you to confirm. That's only valid for markets that run every day, such as 24/7 markets.
- **Generic Dates** (recurring holidays)
  - Holidays that fall on the same date every year. Each has a **Day**, **Month**, **Name**, and an optional **From Year / To Year** (blank means every year).
  - **Set Range** lets you pick a holiday from a catalogue and generate it across up to 30 years at once.
  - *Example:* Christmas Day, 25 December, every year.
- **Specific Dates** (one-off dates)
  - A single **Date** with a **Name / Comment**. Use these for holidays that move each year (like Easter or Eid) or are announced late.
  - Tick **Working day** to *open* a date that would normally be closed, e.g. a weekend make-up working day.
  - *Example:* Good Friday 29/03/2024, closed.

**How the system decides:** a specific date always wins. Otherwise, a day is closed if it's a weekend day or a generic holiday.

**View screen:** basic details, the generic and specific date tables, **Used by** (legal entities and trading books), and activity. A calendar still used by an active entity or book can't be recycled.

**Say this:** "Calendars are why a payment never lands on a public holiday. Every approved change creates a new version, so we always know which calendar a deal was settled against."

**Demo:**

- *INMUM (India)* has a pending edit that adds Children's Day.
- Avoid *Democracy Day 12/06/2024* on NGLAG: it's seeded as a working day.

### 1.6 Legal Entity (with Additional Information and Contact)

**What it is:** every organisation the bank deals with: its own booking companies, counterparty banks, brokers, custodians, issuers and funds.

**Why the bank needs it:** every deal is *with* someone and *booked by* someone. Settlement instructions, credit limits and reports all hang off the legal entity.

**Bank example:**

- **MERISTEM**, Meristem Securities Limited: a Bank, in Nigeria, with roles *Processing Org* (the firm's own booking entity) and *Dealer*.
- **GLOBEX**: a US counterparty that sits under *GLOBEX GROUP* in the hierarchy.

**Fields when creating a legal entity:**

- **Short Name** \*
  - The short code used to identify the entity everywhere in Egora: on deals, books, reports. Keep it short and recognisable.
  - Rules: unique (ignoring capitals), max 32 characters. Renaming it later shows a warning, because outside systems that use the code must be updated by hand.
  - *Example:* GLOBEX, MERISTEM.
- **Full Name**
  - The entity's registered legal name, as on its incorporation documents.
  - *Example:* "Globex Corporation".
- **Parent**
  - The company this entity belongs to, which builds the group family tree. Children inherit settlement instructions and settings from the parent unless overridden. The system blocks loops.
  - *Example:* GLOBEX's parent is GLOBEX GROUP.
- **Country / Nationality**
  - Where the entity is based or registered. It links the entity to that country's time zone.
  - *Example:* NG – Nigeria.
- **Holiday**
  - The entity's working calendar, used for its settlement dates.
  - *Example:* NGLAG.
- **Classification** \*
  - What kind of organisation it is. It drives regulatory treatment and reporting. Options come from Domain Data.
  - *Examples:* BANK (financial institution), CORP (corporate), IND (individual), 0001 (Central Bank of Nigeria), MF01 (mutual fund), NFI (non-bank financial institution).
- **Role(s)** \*
  - What the entity does in its dealings with the bank. One entity can have many roles. At least one is required.
  - *Examples:* **Counterparty** (trades with us), **Broker** (arranges deals), **Agent / Custodian** (holds securities or cash for us), **Issuer** (issues bonds or bills), **Processing Org** (our own booking entity, which owns trading books).
  - A role can't be removed while it's in use, e.g. "it owns 12 trading books".
- **Comment**
  - A free note, max 255 characters.
  - *Example:* "Strategic counterparty — annual credit review in March."
- **Status**
  - Read-only. A new entity starts as *Pending* (onboarding / compliance review: trade entry is allowed with a warning). It's later *Enabled* (fully usable) or *Disabled* (no new trades, history kept).
- **Unique ID**
  - The entity's own identifier, generated on first save, a number, e.g. 100001. It's the first column in the list, before the name.
- **Audit fields** (Entered Date/Time, User)
  - Filled in by the system.

**Pull Legal Entity:**

- Fetches a counterparty from core banking, searching by name, code, SWIFT BIC, RC number or BVN.
- It arrives Enabled with role Counterparty. Its ID numbers become Additional Information, and its email, phone and address become a Default contact automatically.
- Core banking status carries over: *Dormant* becomes Disabled; *Pending KYC* becomes Pending.

**View screen:**

- basic info, starting with the Unique ID
- **hierarchy tree** (parents above, children below)
- **Additional information**: one box per attribute, four to a row (name on top, value underneath), like every other record's
- **Contacts**
- **Account**: the entity's accounts from Static Data › Account, showing Account Number, Account Name, Currency, Type and Status.
- activity

Buttons:

- **Edit**: changes the basic info and the additional information in place. New attributes are added here, with **+ Add attribute**.
- **Enable / Disable** (needs approval)
- **Anonymize**: wipes personal data under data-protection law (GDPR / NDPR). It needs a 6-digit code and can't be undone.

An entity that still has trades, books, accounts or child entities can't be recycled.

#### Additional Information (an entity's official numbers)

**What it is:** the identifiers and reference values held for each entity. They feed settlement and regulatory reporting.

**On the legal entity page** it's just **Attribute** and **Value**, the same as on Account or Country. You add, change or remove pairs with **Edit**, and they save straight away (no approval). *Example:* BIC_CODE = GLOBUS33XXX, TAX_ID = TX-100000.

**In the standalone Static Data › Additional Information table**, the same records also carry a role and a processing organisation (new pairs added from the entity page apply to ALL). Its fields:

- **Legal Entity** \*
  - The entity the value belongs to. Locked if you opened the form from the entity.
- **Role** \*
  - Which of the entity's roles the value applies to, or **ALL**.
  - *Example:* a SWIFT code used only when the entity acts as Dealer.
- **Processing Organization** \*
  - Which of our own entities uses this value, or **ALL**.
  - *Example:* MERISTEM.
- **ID**
  - Read-only. Generated automatically, e.g. A00000123.
- **Attribute Group**
  - Optional grouping: Identification, Tax, Regulatory or Operational.
- **Type** \*
  - What kind of identifier it is. If the type you need doesn't exist, you can define a new one from the form.
  - *Common types:*
    - **BIC_CODE / SWIFT_CODE**: the bank's address on the SWIFT payment network (8 or 11 characters).
    - **LEI**: the 20-character global Legal Entity Identifier used in regulatory reporting; the system checks its checksum.
    - **TAX_ID**: tax identification number.
    - **REGISTRATION_NO**: company registration (RC) number.
    - **BVN**: Bank Verification Number, for individuals.
    - **CSCS_ACCOUNT_NO**: the account at Nigeria's securities depository.
    - **ROUTING_NO**: bank routing number.
- **Value** \*
  - The actual number or code. The system checks it against the type's format (e.g. a BIC must be 8 or 11 characters).
  - *Example:* BIC_CODE = GLOBUS33XXX.

These save immediately (no approval) and are logged on the entity.

#### Contact (who to call at each entity)

**What it is:** the people or teams to reach at each entity, by purpose and product.

**Fields:**

- **Legal Entity** \*
  - Who the contact belongs to.
- **Product** \*
  - Which business the contact handles: ALL, FX, Money Market, Bonds, Repo, Derivatives or Securities Lending.
- **Contact Type** \*
  - What you'd call them for: Payment, Settlement, Confirmation, Default, Legal, Operations, Credit or Compliance.
  - *Example:* call the *Settlement* contact when a payment fails.
- **Static Data Filter**
  - Optional narrower scope: cross-border, domestic NGN, high-value or FX desk.
- **Contact ID**
  - Read-only, generated, e.g. C001234.
- **First Name, Last Name, Title**
  - At least one name is required. A team can go in Last Name only.
  - *Example:* John Smith, Treasury Manager.
- **Address, City, State, Zip Code, Country**
  - Postal address.
- **Phone, E-Mail**
  - Phone must be in international format; email must be valid.
- **Comment**
  - Free note.
  - *Example:* "Primary payment contact for FX settlements."
- **Effective From / Effective To**
  - The period the contact is valid. Blank To means open-ended. The status is worked out from these: the contact is *Active* only while today falls inside the period.

**Say this:** "Legal entities are everyone we trade with, plus ourselves. We can pull them from core banking, see the whole group hierarchy, and hold all their official IDs and contacts in one place."

**Demo:**

- *PAYSTACK* is a pending new entity you can approve.
- *MERISTEM* can't be recycled: it has 8,420 trades and 12 books.

### 1.7 Trading Book

**What it is:** a "folder" that every deal is booked into. Each book belongs to one of the bank's entities and has an accounting treatment, a base currency and a daily cut-off.

**Why the bank needs it:** books are how treasury organises its business (FX desk, T-bills, bonds…). They're also how profit and loss, risk and accounting are measured.

**Bank example:** *TBK000109 Nigeria Treasury Bills Book*:

- Investment – Securities, accounting type *OCI*, owned by MERISTEM
- NGN, Lagos time, cut-off 17:00, Nigerian calendar, *Held to Maturity*

**Fields when creating a trading book:**

- **Book ID**
  - Read-only. Generated on first save, e.g. TBK000126.
- **Name** \*
  - The book's name. Must be unique.
  - *Example:* "Nigeria Treasury Bills Book".
- **Business Activity** \*
  - What the book is used for. It groups books for management reporting.
  - Options: Trading – Rates, FX, Money Market, Credit, Equities, Commodities, Derivatives; Hedging; Investment – Securities; Banking – Loans.
- **Book Type** \*
  - How deals in the book are valued for accounting. It decides whether market price moves hit profit.
  - **Mark to Market / FVTPL**: revalued at market price daily, and gains or losses go straight to profit and loss. Typical for trading books.
  - **OCI**: revalued at market price, but gains go to a reserve in equity (Other Comprehensive Income), not profit. Typical for investments that may be sold.
  - **Amortised Cost**: held to maturity at cost, with no market revaluation. Typical for loans and held-to-maturity bills.
  - **GAAP**: valued under the local accounting standard.
- **Accounting Book** \*
  - The ledger this book's deals post into (see Configuration › Accounting).
  - *Example:* ACB-011 "Nigeria Treasury Book – Local GAAP".
- **Legal Entity** \*
  - Which of the bank's own entities owns the book. Only enabled Processing Orgs can be picked.
  - *Example:* MERISTEM, MERISTEM-WM, EGORA.
- **Parent Book**
  - Groups books in a hierarchy for reporting. Loops are blocked.
- **Status** \*
  - Active (default) or Inactive. Inactive books disappear from deal capture but keep their history.
- **Description**
  - An internal note. It isn't shown on deal tickets or external reports.
- **Base Currency** \*
  - The currency the book's profit and loss is measured in.
  - *Example:* NGN for the T-bills book, USD for a global rates book.
- **Time Zone** \* and **End of Day** \*
  - When the book's trading day ends. Deals after this time fall into the next day. Valuations are taken at this time.
  - *Example:* Africa/Lagos, 17:00.
- **Holiday Calendars** \*
  - One or more working calendars used for the book's value dates.
  - *Example:* NGLAG; or GBLON + USNYC for a book trading both markets.
- **Product Category** and **Product Sub Category**
  - What products the book holds, e.g. Fixed Income, Spot / Forward / Swap / Option.
- **Bank Portfolio**
  - The regulatory portfolio class: Held for Trade, Held to Maturity, Available for Sale or Fair Value Option.
- **Profit Sharing Type** and **Profit Sharing**
  - Whether a share of profit is passed on as a fixed Amount or a Percentage, and how much. Default Amount, 0.
- **Effective Date**
  - When the book's settings start. Defaults to today.
- **Additional attributes**
  - Free name/value rows.

**Rule:** changing a book's currency, time zone or end-of-day after it has deals shows "Change valuation settings?", because profit and loss and risk figures could change.

**Say this:** "Every deal lives in exactly one book. The book decides who owns the deal, how it's valued and when its day ends."

### 1.8 Domain Data

**What it is:** the controlled pick-lists behind every dropdown in Egora, e.g. account types, legal entity types, contact types and bond statuses. There are about 65 lists.

**Why the bank needs it:** if anyone could add "Liabilty" (misspelt) to a list, reports and accounting would break. Domain Data keeps the lists clean and governed.

**Types of list:**

- **Controlled**: every change needs a second approver. Used for lists that drive accounting, settlement or regulatory logic.
- **Standard**: changes apply immediately.
- **System**: reserved by the system, read-only.

**Domains & Values (the main workspace):**

- Pick a list on the left and see its values on the right.
- **Adding a value:**
  - **Value** \*: the new entry. If the list has a length rule, a live counter shows how many characters are left. Duplicates are refused.
  - **Comment**: what the value means, so others use it correctly.
  - *Example:* bond status PENDING, comment "Default — amend the bond on import, no task raised".
- **Deprecate** a value: it's no longer offered on new records but stays on old ones.
- A value that's in use can't be recycled; the system offers to deprecate it instead.

**Domain Registry (registering a new list):**

- **Domain name** \*: the list's technical name. Letters and digits, unique, and it can't be changed later. *Example:* contactType.
- **Description** \*: what the list drives, e.g. "Purpose of a contact at a legal entity".
- **Controlled**: switch on if changes should need a second approver. Once on, it can't be turned off.
- **Initial values**: optional starting values, one per line.

**Constraints (length rules):**

- **Domain** \*: which list the rule applies to.
- **Minimum length** \* and **Maximum length** \*: the allowed number of characters for values.
- The screen warns about existing values that break the new rule.
- *Example:* bond status must be 1–8 characters.

**Import / Export:**

- Bulk-load values from a CSV (columns Domain, Value, Comment). Every row is checked exactly like manual entry. You see which rows succeeded, which failed, and which went for approval, and you can download the failed rows.
- Export one, several or all lists to CSV or Excel, with or without deprecated values.

**Audit:**

- Every change, with before and after values, user and approver.
- This is also **where pending changes to controlled lists are approved or rejected**.

**Bank example:** the *accountType* list (Asset, Liability, Due from Banks, Suspense…) is what feeds the Type field on the Account form.

**Say this:** "Domain Data is the dictionary. It means everyone picks from the same approved list, and sensitive lists can't change without a second approver."

**Demo:** on the Audit page, the *Bond.subtype* constraint change from 2–30 to 2–25 (by J. Doe) can be approved live.

---

## 2. Configuration › Accounting

**One sentence:** Accounting tells Egora how to turn every treasury deal into correct double-entry postings (debits and credits) in the ledger, automatically.

**The recipe analogy:**

- **Book** = which set of accounts (the ledger, under one accounting standard).
- **Event** = *when* something must be posted (a deal is booked, interest accrues, a revaluation runs, a payment is made).
- **Rule** = *what* to post: which account to debit and which to credit.

**Setup order:** Accounting Book → Accounting Event → Rule Definition → Rule Mapping (the debit/credit lines) → Book Mapping.

Every save needs a different person to approve it (code ACC-010).

### 2.1 Accounting Books

**What it is:** a ledger "container" with one accounting standard (IFRS 9, US GAAP or Local GAAP) and one classification that decides how instruments are measured.

**Why it matters:** the same deal may need to be reported two ways, e.g. IFRS 9 for the group and Local GAAP for the Central Bank. Each view is its own accounting book. Trading books link to accounting books.

**Example:** *ACB-010 Loans_AMC*: Loans Book, Amortised Cost, IFRS 9, USD.

**Fields when creating a book:**

- **Name** \*
  - The book's short name. Letters, digits and underscores only, max 100 characters, unique.
  - *Example:* Bond_OCI, Loans_AMC.
- **Book ID**
  - Read-only. Assigned on first save, e.g. ACB-016.
- **Description**
  - A plain description, max 255 characters.
  - *Example:* "Loans Book – Amortized Cost".
- **Functional Currency** \*
  - The currency the book keeps its accounts in. Postings in other currencies are converted into it.
  - Options: USD, EUR, GBP, NGN.
- **Processing Organisation** \*
  - The bank entity that owns the book.
  - *Example:* EGORA, MERISTEM.
- **Classification** \*
  - How the instruments in this book are measured under IFRS 9. It decides whether market value changes hit profit, equity, or nothing.
  - **AmortizedCost** (HTM / AMC): held to collect cash flows; no market revaluation. *Loans, held-to-maturity bills.*
  - **AmortizedValue** (AFS / FVOCI / OCI): revalued, but gains go to equity (OCI). *Bonds that may be sold.*
  - **Trading**: held for trading; revalued with gains in profit.
  - **FairValue** (FVTPL): revalued at fair value with gains in profit and loss.
  - Changing the classification of a book that already has postings needs a supervisor override (ACC-003).
- **GAAP** \*
  - The accounting standard the book reports under: IFRS 9, US GAAP or Local GAAP.
- **Status** \*
  - **Active**: accepts postings (default).
  - **Suspended**: temporarily no new postings.
  - **Closed**: permanently read-only. You close a book with the *Close book* action, not this field.

**View screen:**

- book details, with a plain explanation of how it's measured and where gains and losses go
- **Linked trading books**: link or unlink. Amortised-cost and OCI books accept only Fixed Income or Money Market trading books.
- **Book mappings**: which rules post into this book
- activity

A book with postings can't be recycled. You **close** it instead: the system first checks there are no open trades, then you pick a reason (business discontinued, book merged, regulatory change, migrated, created in error).

### 2.2 Accounting Events

**What it is:** the moments in a deal's life that should create a posting.

**Example:** *Accrual (All products)*: fired by daily valuation, reversed and re-posted each time, run in the EOD batch.

**Fields when creating an event:**

- **Event Type** \*
  - Which moment in the deal's life this is. Options come from Domain Data:
  - **Nominal**: the principal when the deal is booked. **Accrual**: interest building up day by day. **MTM**: revaluation at market price. **Interest** and **Payment**: cash flows. **Fee**. **Amortisation**. **FX_Revaluation**. **Impairment**: expected credit loss. **Maturity**. **Realised_PnL**. **Hedge_Adj**.
- **Product** \*
  - Which product the event applies to: ALL, or one product (Bond, FX, FX Forward, FX Swap, Loan, Money Market, Equity, Derivative…). A product-specific event beats the ALL one, so you can treat one product differently.
- **Description**
  - What the event means, max 255 characters.
  - *Example:* "Accrual of income or expense over time based on contractual terms."
- **Event Category** \*
  - What kind of posting it creates:
  - **INVENTORY**: affects profit and loss, follows closing periods and supports reversals. *Accruals, MTM.*
  - **BALANCE**: balance-sheet information only. *Nominal.*
  - **OFF**: off balance sheet (e.g. commitments, guarantees).
  - **PHYSICAL**: transfer of stock or securities.
  - **REALIZED**: realised profit and loss.
- **Event Property** \*
  - Special handling. Usually **NONE**. Others include **NET** (net amounts together), **PAYMENT**, **BOOK_ZERO**, **BOOK_CANCEL**, **STOCK**.
- **Fee Event**
  - Tick if the event posts a fee. The event type must then be a fee name such as FEE or Brokerage_Fee.
- **Retroactivity** \*
  - What happens if a deal is changed after the fact (e.g. a back-dated amendment):
  - **Full**: reverse everything and rebook.
  - **Current**: nothing dated before today is touched.
  - **Closing Period**: changes before the last closed period are ignored, so closed months stay closed.
  - **None**, **Account Closing Date**, **Entered Date**.
  - **DATE**: from a cut-over date you enter.
- **Booking Method**
  - How a changed figure is posted:
  - **Incremental**: post only the difference (e.g. yesterday's MTM was 100, today 120, post +20).
  - **Reversal**: reverse the old figure and post the new one in full (reverse 100, post 120).
  - **N/A**: not applicable. INVENTORY events must use Incremental or Reversal.
- **Prompt** \*
  - When the posting happens: **EOD (batch)**, during the nightly run, or **REAL_TIME**, the moment the trigger fires.
- **Trigger Events** \*
  - Which system happenings fire this event. At least one is required.
  - Options: trade creation, trade valuation, position valuation, payment, trade termination, settlement, FX revaluation, impairment, maturity.
  - INVENTORY events must include a valuation trigger.

**Say this:** "An event is the *when*. Interest accrues every night, so the Accrual event fires during the EOD batch."

### 2.3 Accounting Rules

**What it is:** the *what*: which accounts are debited and credited when an event fires, for which book and product. A rule has three parts, each on its own tab.

#### Part 1: Rule Definition (the header)

- **Rule Name** \*
  - A clear name, max 100 characters, unique.
  - *Example:* "MTM & Accrual Posting Rule".
- **Rule ID**
  - Read-only. Generated on save, e.g. BR000126.
- **Processing Org** \*
  - Which bank entity the rule applies to, or ALL.
- **Currency** \*
  - **Trade Currency** (post in whatever currency the deal is in) or a fixed currency. It limits which accounts the posting lines can use.
- **Holiday** \*
  - The calendar used to decide posting and reversal dates.
  - *Example:* GBLON (London).
- **Reversal Rule** \*
  - When temporary postings (like accruals or MTM) are automatically reversed, so the next figure can replace them:
  - **None**: never reversed.
  - **Next Day** / **Next Business Day**: typical for daily accruals.
  - **Next Inventory Date**: reversed at the next closing, typical for month-end valuations.
  - **End of Adjustment Period**: reversed after a set number of days.
- **Adjust Days**
  - Only for "End of Adjustment Period": how many days (1–31) before reversal. Default 7.

A new rule starts as **Draft**. *Submit for approval* is allowed only once every INVENTORY event has both + and − lines and at least one book mapping exists.

#### Part 2: Rule Mapping (the posting lines)

Each line says "for this event and direction, debit this account and credit that one".

- **Rule** \*: which rule the line belongs to.
- **Event** \*: which event fires it (only active, approved events).
- **Polarity** \*
  - **+ (Positive)**: the figure went up, e.g. a gain or interest earned.
  - **− (Negative)**: the figure went down, e.g. a loss.
  - Each needs its own line because the accounts swap sides.
- **Debit leg: Account Type** \* and **Account** \*
  - First pick the type (Asset, Liability, Income, Expense, Suspense…), then the account. Only active accounts of that type and matching currency are offered.
- **Credit leg: Account Type** \* and **Account** \*
  - The same, for the credit side.
- **Rules:** debit and credit must be different accounts (ACC-007 "Rule is unbalanced"), and the same event + polarity can't appear twice in one rule.

#### Part 3: Book Mapping (where the rule applies)

- **Book Mapping Name** \*
  - A unique name.
  - *Example:* "Loans Book - Loan Rule Mapping".
- **Rule** \*: the rule being applied.
- **Accounting Book** \*: which ledger the postings go into (only approved, open books).
- **Product Type** \*: ALL or one product.
- **Static Data Filter**
  - Optional narrower scope, so the rule applies only to some deals.
  - *Example:* SDF_LOAN_USD (USD loans only).
- **Priority** \*
  - A number 1–99 (default 50) used to choose between rules when more than one could apply.
- **Rule:** two rules can't claim the same book + product + filter for the same event.

**Worked example: BR000123 "MTM & Accrual Posting Rule"**

| Event | +/− | Debit | Credit |
|---|---|---|---|
| Accrual | + | Accrued Interest Expense – USD | Accrued Interest Payable – USD |
| Accrual | − | Accrued Interest Payable – USD | Accrued Interest Expense – USD |
| MTM | + | MTM Reserve – USD | MTM Gain – USD |
| MTM | − | MTM Gain – USD | MTM Reserve – USD |

It applies to the Loans book (Loan product) and the Derivatives book.

Say this in plain words: "A USD 1 million loan at 6% earns about USD 164 of interest a day. Every night this rule posts it, and the next day it reverses and reposts the updated figure."

**Status flow:** Draft → Pending approval → Active (or Rejected) → Archived.

- Editing a live rule sends it back to Draft, but the approved version keeps working until the change is approved.
- Archived rules stop firing but keep their history.

### 2.4 Audit Trail

**What it is:** a permanent log of every accounting setup change. Records can't be edited or deleted, and they're kept for 7 years.

**Each row shows:**

- **Time (UTC)**: when the change happened.
- **Entity, ID, Name**: what was changed, e.g. Accounting Rule BR000123.
- **Action**: Create, Update, Approve, Reject…
- **Changed fields**: each field with its value before and after.
- **User** and **IP**: who made the change and from which machine.

Filter by entity, user, action and date. Export to CSV or PDF.

**Say this:** "For auditors: every change to how we account is recorded and can never be altered."

### How Accounting fits together (one breath)

1. A deal sits in a **trading book**, which is linked to an **accounting book**.
2. Something happens to the deal, e.g. tonight's valuation. That fires an **event**.
3. The system finds the **rule** whose **book mapping** matches the book and product.
4. The rule's **mapping line** for that event (+ or −) gives the debit and credit accounts. A balanced entry is posted, and reversed later if the rule says so.
5. Every piece of setup was approved by a second person and is in the **Audit Trail**.

---

## 3. Configuration › EOD Setup

**One sentence:** EOD Setup defines the night-shift jobs the system runs after the trading day closes: which jobs, in what order, at what time, and with what safety checks.

**Why the bank needs it:** every night the bank must:

- stop accepting the day's trades (cutoff)
- check the reference data
- calculate interest (accruals)
- revalue positions at market rates
- post everything to the general ledger
- roll positions to the next day
- reconcile, and produce reports

If it isn't done correctly and on time, the next business day can't open on correct balances.

**Vocabulary:**

- **Pipeline**: the full night run. **EOD** runs every business day, **EOM** at month-end and **EOY** at year-end.
- **Stage**: a step in the pipeline, e.g. "Accrual Processing".
- **Processor**: an actual job inside a stage, e.g. "Sanctions Screening".
- **Dependency**: "this stage waits for that one".
- **Publish**: make a new setup live. Until then, tonight's run uses the last published version.

### 3.1 Pipeline

**EOD v12.4** has 9 stages:

1. Trade & Position Cutoff
2. Static & Reference Data Validation
3. Accrual Processing
4. Valuation & Revaluation
5. General Ledger Posting
6. Position Roll-Forward
7. Milestone Processing
8. Subledger vs GL Reconciliation
9. Reporting & Completeness Confirmation

**On screen:**

- Pick EOD, EOM or EOY.
- See the publication status ("Published 19 Oct 2026 by Femi Adewale", or "Unpublished changes — tonight's run uses the last version" with Publish / Discard).
- Fact cards show stages, processors, dependencies and readiness.
- Switch between a **List** and a **Flow diagram**.

**Fields and settings:**

- **Add Stage / Edit stage details:**
  - **Stage Name** \*: a clear business-facing name, e.g. "Accrual Processing".
  - **Stage Description**: what the stage does.
  - **Operational status**: Active (included in the run) or Deactivated (skipped).
- **Stage execution mode:**
  - **Linear**: the stage's processors run one after another, in step order. Use when each job needs the previous one's result.
  - **Parallel**: they all run at the same time. Faster, when jobs don't depend on each other.
- **Processor settings in a stage:**
  - **Processor** \*: which job (only Active processors).
  - **Execution order**: its step number in the stage.
  - **Retries**: how many times to retry automatically if it fails (0–5, default 2). Handles brief glitches like a network blip.
  - **If it fails**: **Stop the stage** (default; halts and alerts operations) or **Flag it and continue** (records a warning and carries on). Use Stop for anything that would corrupt the books.
- **Dependencies:**
  - **Must finish first**: tick the earlier stages this one waits for.
  - **When can it start**: **Only if all succeed** (recommended) or **Also if some finish with warnings** (faster, but may run on data that needs review).
  - *Example:* stage 03 waits for 01 + 02 "only if all succeed". Stage 08 waits for 05 + 07 with *strict zero defect*.
  - The system blocks moves that would break the order, e.g. putting a stage above one it waits for.
- **Publish:** checks that every stage has processors and there are no order conflicts, then bumps the version (12.4 → 12.5).

**Say this:** "Stages 1 and 2 start together. Accruals only start when both succeed. Nothing we change here affects tonight's run until it's published."

### 3.2 Processors

**What it is:** the catalogue of reusable jobs. Each one comes from a Java package (.jar), or is written as a Python script in the built-in editor. The same processor can be used in several stages.

**Uploading a JAR:**

- **Java Archive (.jar)** \*: the package file, max 50 MB.
- **Release notes**: what changed in this version.
- The package is security-scanned: valid file, signature verified, no restricted libraries. The jobs found inside are listed as New, Changed or Unchanged, and you can set each one's **Display name** and **Description**.

**Writing Python** (four steps):

1. **Details**: **Name** \* and **Description**.
2. **What it can do:**
   - **Read data only** (default) or **Read and update records**.
   - Posting to the ledger or calling outside systems is *always off*, for safety.
   - **Timeout**: the longest it may run (1–60 minutes, default 10).
3. **Code**: written in the editor, with a live checker for common mistakes.
4. **Test execution**: run on **sample data** or a **masked copy of yesterday's data**. You can save only after a passing test.

**Submitting and approving:**

- **Reason for submission** \*: why the processor is needed. Required for the IT audit trail.
- The approver sees the details, the scan or test result and the code, then approves or rejects (rejecting needs a reason).
- The person who added a processor can't approve it.

**Rules:**

- **Status flow:** Draft → Pending approval → Active (or Inactive).
- Only **Active** processors can be put into stages.
- A processor that's used in a stage can't be deactivated or deleted.
- Editing a live processor creates a new draft version, and the old one keeps running until the new one is approved.

**Demo:** *P07 Export Document Validation* is pending approval (submitted by Femi Adewale) and can be approved live.

### 3.3 Schedules

**What it is:** when each pipeline starts by itself. Each pipeline has at most one schedule. A pipeline with no schedule is "Manual only" and is started from EOD Operations.

**Fields:**

- **Pipeline** \*
  - Which pipeline the schedule is for. Only published pipelines can be scheduled. Locked when editing.
- **Run frequency**
  - Read-only: every business day (EOD), last business day of the month (EOM), last business day of the year (EOY).
- **Start time** \*
  - When the run starts.
  - EOD: 18:00–21:00 WAT in 30-minute steps.
  - EOM and EOY can also start "after today's EOD completes", so they never overlap.
- **Estimated cycle time** \*
  - How long the run is expected to take (15 min to 3 hours). Together with the start time, it sets the deadline.
  - A **timing analysis** uses past run times and warns if the deadline is likely to be missed or the buffer is tight.
- **Notify before start**
  - Switch on to warn people before the run starts.
  - **How long before**: 15, 30 or 60 minutes.
  - **Who** \*: Trade Operations, EOD owner, System Administrator, Branch Operations, Compliance.
  - **How** \*: In-app, Email.

**Suspend automatic start:** pause a schedule for up to 7 days with a **Suspend until** date and a **Reason**. It resumes by itself afterwards.

**Seed schedules:**

- **EOD · Standard:** every business day at **19:00 WAT**, 30-minute cycle, notifies Trade Operations and the EOD owner 30 minutes before, in-app and by email.
- **EOM · Month-end:** starts after today's EOD completes, 90 minutes.
- **EOY:** no schedule ("Manual only").

### 3.4 Pre-run checks

**What it is:** safety gates that run before stage 1.

- **Blocking**: if it fails, the run can't start until it's fixed.
- **Warning**: the run can start, but someone has to give a reason.
- Some checks are **Always on** and can't be switched off.

**The checks and what they protect against:**

- **Pipeline published**: the night run uses an approved, published setup.
- **Business date correct**: the system isn't about to close the wrong day.
- **Connected systems reachable**: core banking and SWIFT are online, otherwise postings and payments would fail. Tick which systems to check.
- **Previous EOD completed**: yesterday is finished before today starts.
- **Pending transactions**: stop or warn if more than a set number of deals (e.g. 20) are still pending, because they'd roll into tomorrow. Warning for EOD and EOM; blocking for EOY.
- **Daily FX fixing rates loaded**: without today's rates, revaluation would be wrong.
- **Today's EOD completed** (EOM), **Month-end rates loaded** (EOM, EOY), **December month-end completed** (EOY), **Finance sign-off received** (EOY).

**Rules:**

- Every change takes effect immediately and is recorded in history.
- Relaxing a check (switching it off, removing a system, raising a limit) needs a **Reason for Change**, because it's an operational override.

**Before EOD starts (session policy):**

- **Warn signed-in users**: how many minutes before the start (default 10), with an editable broadcast message, e.g. "EOD starts at 19:00. Save your work; you'll be signed out."
- **Sign out users when EOD starts**: so nobody changes data mid-run.
- **Block sign-ins and transactions until EOD completes**, except chosen groups (EOD team, administrators, compliance).

### 3.5 Configuration history

A permanent log of every EOD setup change. Records can't be edited.

**Each row shows:**

- **Date**
- **Changed by** (with their role)
- **Pipeline**: EOD, EOM, EOY or shared
- **Area**: stage, processor, dependency, schedule, pre-run check, or a release
- **Change**: before and after
- **Reason**
- **Approved by** and **Version**

**Say this:** "Every change to the night run is traceable: who changed it, why, and which version went live."

---

## 4. Operation › EOD Operations

**One sentence:** the control room for tonight's end-of-day run. You start it, watch it live, fix failures without rerunning everything, and later close the month or year.

**Demo bar (top):**

- **Scenario**: Normal / Warning (24 pending deals) / Blocker (missing FX rate) / Old checks
- **Rerun needs approval** switch
- **Reset run**

**Keep "Rerun needs approval" OFF** during your demo. You're the only user, so nobody could approve the rerun. If it gets stuck, press **Reset run**.

### 4.1 Live Operation (the main demo story)

**The four cards at the top:**

- **Schedule**: start and deadline (19:00 → 19:30), business date, and whether the previous day completed.
- **Forecast**: projected finish time and the headroom before the deadline, or "SLA at risk".
- **Progress**: how many of the 9 stages are done, running, waiting or need attention.
- **Deal scope**: how many deals are in tonight's run (1,000 across 4 books), exceptions, and any isolated book.

**The story:**

1. **Before the run:**
   - Click **Run checks now**. The pre-run checklist turns green (passed), amber (warning) or red (blocked).
   - Switch the scenario to *Blocker* to show that a missing FX rate stops the run, with a fix link.
2. **Start EOD run.**
   - If there are warnings, you must type a **Reason**, and it's recorded as an override in the audit log.
   - Users are signed out and the run is locked against double processing.
3. **Watch it:**
   - A timeline bar for each stage, with the deadline line and a "Now" line.
   - Click any stage to see its impact, metrics (duration, throughput, retries), dependencies and logs.
4. **The incident (always happens):**
   - Stage 03 Accrual Processing finds **5 FX deals in Book X failed**, because the "EUR/USD fixing missing" (no closing rate).
   - The other 3 books are fine.
   - Stages 04–09 wait.
5. **Fix and rerun only the 5 deals:** see 4.2. The run then resumes automatically.
6. **Completion Report:** 1,000 eligible, 995 straight-through, 0 variance, 100% coverage, broken down by product. You can export a completeness certificate.

**Say this:** "One rate was missing, and five deals failed. Instead of rerunning the whole night, we fix the rate and rerun just those five. The other 995 deals are untouched, and the run finishes on time."

### 4.2 Exception & Recovery

**What it is:** the queue of failed deals.

**Each exception shows:**

- **Exception ID**, date and age, and a "Blocking EOD" tag if it's holding up the run
- **Stage / Processor**: where it failed
- **Affected scope**: which book and how many deals
- **Issue**: what went wrong
- **Severity**: Critical / High / Medium / Low
- **Status** and **Owner**

**The flow:**

1. **Investigate**: you take ownership and the status becomes *Under Investigation*.
2. **Investigation notes** \*: write what was wrong and what you did, e.g. "Corrected EUR/USD 17:00 fixing loaded". Then **Record correction**.
3. The system validates the fix and marks it **Ready for Rerun**.
4. **Rerun N deals**: the confirmation shows exactly what will be rerun (5 deals in Book X, EUR 4.28 m), what won't be touched (995 completed deals), and what happens next (stages 04–09 continue). **What's been done** \* is required.

**Inside an exception:**

- the logs, with an **Explain these logs** helper (labelled "AI-generated · check before acting")
- the affected deals: reference, counterparty, notional, maturity, reason
- the lineage: original run → fix → replacement run

**Rule:** a rerun requester can never approve their own rerun.

### 4.3 Period Close (EOM / EOY)

**What it is:** closing the month or year once every day or month is processed.

**Steps:**

1. **EOD completion**: tonight's EOD must have finished.
2. **Prerequisites**: a grid of the last 30 business days (EOM) or the 12 months (EOY). Each must be Completed (or Waived).
3. **Adjustments**: EOM interest true-ups and amortisation; for year-end, tax provisions, FX translation and balance-sheet roll-forward.
4. **GL posting**: the adjustments are posted to the general ledger.
5. **Reconciliation**: each book's subledger balance is compared with the GL control balance. The variance must be 0.
6. **Sign-off** by the Financial Controller (CFO for year-end). It **locks the books** and records a digital fingerprint, so nothing can be changed afterwards.

**Open exception?** You can **Resolve** it, **View** it, or **Request a waiver**:

- **Waiver Reason** \*: why the close should go ahead with the issue still open.
- An authorised approver records the waiver.

**Demo:**

- EOM works after tonight's EOD completes.
- EOY can't be completed in November: December is "not due yet". That's correct behaviour.

### 4.4 History & Audit

- **Execution History:** every past run with business date, run type, status, duration, how it recovered (straight-through, scoped retry, waiver) and who ran it. You can replay its timeline.
- **Audit History:** a write-once ledger of executions, recoveries, approvals, overrides and sign-offs, with who did it, why, and cryptographic proof. It can never be edited.
- **Example:** a past run where 3 naira placements failed on a stale NIBOR rate and were fixed with a scoped retry.

### 4.5 System Diagnostics (IT & Support)

The technical console for IT:

- worker threads, latency, queue backlog
- gateways (Core Banking, SWIFT)
- the jobs table
- full logs
- the last 30 runs per stage, showing spikes

---

## 5. Administration

**One sentence:** who can sign in, what each person can see and do, and the security rules. All of it is under four-eyes control.

**How changes work here:**

1. Saving an admin change only **stages** it. A purple bar shows "N staged changes".
2. Press **Save all for approval** to submit them together, as a batch. Either all go through or none do.
3. A second administrator approves.
4. Nothing is deleted. Users and roles are **recycled**, i.e. retired and kept for audit.

### 5.1 Roles

**What it is:** a job function, e.g. Treasury Dealer, Back Office or Auditor. People get their permissions through roles, so you manage permissions once per role instead of once per person.

**Fields:**

- **Name** \*
  - The role's name. 3–50 characters, unique.
  - *Example:* "Senior Dealer".
- **Comment**
  - What the role is for, max 255 characters.
  - *Example:* "Dealers on the FX and money-market desks."
- **Configure Authorities**
  - The list of 51 permission areas (pages and functions). Switch on **Access** for each area the role needs, then tick the **Operational Privileges**, i.e. what the role may do there:
  - VIEW, CREATE, MODIFY, APPROVE, OPEN, DELETE, UPLOAD, UPDATE, PROCESS, DOWNLOAD, ACTIVATE, DEACTIVATE, START (or ALL).
  - *Example:* a dealer may VIEW and CREATE deals, but not APPROVE them.
- **Assign**
  - Adds the role to chosen users, on top of their existing roles.
- **Save as New**
  - Copies a role (comment, settings and authorities, but not its users) under a new name. Useful for a similar role.

**Example: Treasury Dealer:**

- 3 users
- may VIEW dashboards, VIEW / CREATE / MODIFY / UPDATE deals, VIEW market risk, VIEW / DOWNLOAD reports

**Rules:**

- The built-in Admin role can't be renamed or recycled.
- A role that users still hold can't be recycled.

### 5.2 Users

**What it is:** the people who sign in.

**Personal info:**

- **First Name** \* and **Last Name** \*: max 50 characters each.
- **Email** \*: must be unique. Used for notifications.
- **Mobile**: with country dial code (default +234).
- **Branch**: the user's branch, e.g. Head Office.
- **Workspace ID** \*: the user's workspace identifier. Can't be changed later.
- **Address**: max 255 characters.

**Login info:**

- **Username** \*: what the user signs in with. 3–30 characters, can't be changed, and can never be reused, even after the user leaves (so the audit trail stays clear).
- **Create Password** \*: must meet the password policy (see 5.6).
- **System Role** \*: one or more roles, which decide what the user can do.

**System info:**

- **IP Address**: the machine address the user must sign in from. Required only if the policy "Enforce IP address by user" is on.
- **Host Name**: the computer name.

**Security & access:**

- **Processing Organization** \*: which of the bank's entities the user works for. Defaults to MERISTEM.
- **Dormancy (Days)**: how many days of inactivity before the account is locked (blank uses the policy default of 90).
- **Password Reset Frequency (Days)** \*: how often the user must change their password (default 90).
- **Password Reset Date**: read-only, the next reset date.
- **Enforce Password Reset**: forces a password change at the next sign-in (on by default).
- **Proxy User**: another active user who may act on this user's behalf, e.g. while they're on leave.
- **Proxy Valid From / To**: the period the proxy is allowed. Required if a proxy is set, and no longer than the policy maximum (30 days).

**Actions:**

- **Activate / Deactivate**.
- **Block User**: stops the user signing in. Needs a **Reason**.
- **Reset User Account**: unblocks, clears failed sign-ins and restarts the dormancy timer. It can also issue a one-time temporary password, shown once after approval.
- **Save as New**: copies roles and settings to a new user (not the password).
- **Recycle**.

**Rules:**

- You can't deactivate, block or recycle yourself.
- At least one active Admin must remain.

### 5.3 Authorities

A **read-only catalogue** of the 51 permission points: pages and functions such as "Deal" or "Trading Book".

Each entry shows:

- **Code** and **Name**, e.g. `sidebar.deal` "Deal"
- **Description** and **Module**
- **System Roles**: which roles hold it, and with which privileges

Authorities are granted through Roles, not here.

### 5.4 Book Authority

**What it is:** which **trading books** each role may use.

- **View**: see the book and its deals.
- **View + Trade**: also book deals into it. Ticking Trade includes View.
- A role with no entry for a book can't see that book at all.

**Example:** dealers may trade only in the FX and money-market books. Admin always trades in every book.

**Say this:** "This stops a bond trader from booking into the FX desk's book."

### 5.5 Workflow Authority

**What it is:** which approval actions each role may take in each workflow.

**Actions:**

- **Initiate**: start a change or request
- **Amend**: change it before approval
- **Approve** / **Reject**: the checker's decision
- **Cancel**: withdraw it

**Workflows covered:**

- Deal Capture
- Static Data Changes
- Administration Changes
- Accounting Configuration
- Manual Postings & Reversals
- EOD Rerun
- EOD Waiver

**Example:** the Approver role may Approve and Reject on all 7 workflows; Operations may Initiate EOD reruns and waivers; Finance may Approve or Reject EOD reruns.

**Rule:** "Nobody can approve an item they started."

### 5.6 Policies

The bank-wide security rules (current values in brackets).

**Sign-in rules:**

- **Max. Inactivity (Days)** \* [90]: accounts unused for this long are locked.
- **Max. Failed Logins (Attempts)** \* [5]: wrong passwords allowed before the account is blocked.
- **Max. Proxy Duration (Days)** \* [30]: the longest a proxy may act for someone.
- **Save Login** [off]: whether the browser may remember the login.
- **Alert login from new device** [on]: notify the user when they sign in from a new device.
- **Allow SID in request** [off]: a technical session setting; keep off for security.
- **Enforce IP address by user** [off]: users may only sign in from their registered IP address.
- **Use secure cookies** [on] and **Force SSL** [on]: encrypted connections only.
- **Content Security Policy**: a technical rule that stops the browser loading untrusted content.

**Password rules:**

- **Size** \* [12]: minimum length.
- **Numeric / Upper Case / Lower Case / Special Chars** [1 each]: minimum of each kind of character.
- **Max. Sequence Size** [0]: limits runs like "1234" or "abcd".
- **Max. Occurrences** [0]: limits how often one character repeats.
- **Expiration (Days)** [90]: how often passwords must change.
- **Enforce Password History** [5]: the last 5 passwords can't be reused.
- **Enforce Password Reset** [on]: new users must change their password on first sign-in.

**Two-factor verification:**

- **Two-Factor Method** \* [OTP]: the second sign-in step users get by default after username / email and password.
  - **OTP (code sent to email)**: the user types the 6-digit code emailed to them.
  - **Authenticator (number matching)**: the user selects the number shown on screen in their authenticator app.
- **OTP Validity (Seconds)** \* [30]: how long a code or approval request stays valid (15–300 seconds). After that, the user must sign in again.

Changes go for approval, and the form locks while one is pending.

### 5.7 Audits

A read-only log of every admin change, one row per field changed. Passwords are always masked.

**Each row shows:**

- **Id**: the audit record number, e.g. AUD-000001
- **Name** and **Object Name**: what was changed, e.g. Role SR-0004
- **Field Name**: which field
- **User**: who changed it
- **Old Value** and **New Value**
- **Date/Time** (UTC)

You can export an object's whole history.

**Example:** the role "FX Dealer" was renamed "Treasury Dealer" by Sarah Ojomo, and a user was automatically blocked after 5 failed logins.

**Not built yet:** Administration › Applications, and Configuration › Products, Processes and Limits. They show "on the way" pages.

---

## 6. Live-approval cheat sheet

These were made by other people, so you can approve them as Pamela:

| Module | Record | What's pending |
|---|---|---|
| Country | CN – China | New country |
| Currency | ZAR | Settlement cut-off 15:00 → 14:00 |
| Currency Pairs | GBP/EUR | Basis point 1 → 3 |
| Holiday Calendar | INMUM (India) | Adds Children's Day (becomes v4) |
| Legal Entity | PAYSTACK | New entity |
| Domain Data › Audit | Bond.subtype constraint | Length 2–30 → 2–25 |
| Accounting Books | ACB-015 Deriv_USGAAP | New book |
| Accounting Rules | BR000124 Bond Amortisation Rule | Rule activation |
| EOD Setup › Processors | P07 Export Document Validation | New processor |
| Admin › Roles | SR-0015 Report Viewer | Comment change |
| Admin › Users | grace.williams | New user |
| Admin › Book Authority | Trader | Adds Hedging and Structured Products books |
| Admin › Workflow Authority | Finance | Manual Postings: Initiate → Initiate, Approve, Reject |

---

## 7. Mini glossary

| Term | Plain meaning |
|---|---|
| **Treasury** | The bank's desk that manages its cash, FX and investments. |
| **Counterparty** | The other side of a deal. |
| **Nostro** | The bank's own account held at another bank, usually in a foreign currency. |
| **Settlement / value date** | The day money or securities actually change hands. |
| **T+2 (spot days)** | Settles two business days after the trade date. |
| **Day count (ACT/365, ACT/360, 30/360)** | The rule for counting days when calculating interest. |
| **Benchmark / reference rate (NIBOR, SOFR, SONIA)** | Published market interest rates that deals are priced against. |
| **Cut-off** | The latest time in the day a deal or payment can be processed for today. |
| **SWIFT / BIC** | The global bank payment network, and a bank's address on it. |
| **LEI** | A global ID for legal entities, used in regulatory reporting. |
| **BVN / RC number / CSCS** | Bank Verification Number (individuals) / company registration number / Nigeria's securities depository account. |
| **GL (General Ledger)** | The bank's main accounting record. |
| **Subledger** | A detailed ledger (e.g. per book) that must agree with the GL. |
| **Reconciliation** | Checking that two records agree, e.g. subledger against GL. |
| **Debit / Credit** | The two sides of every accounting entry. They must always balance. |
| **Accrual** | Recording interest earned or owed day by day, before it's paid. |
| **MTM (mark to market)** | Revaluing a position at today's market price. |
| **IFRS 9 / GAAP** | Accounting standards. IFRS 9 is international; Local GAAP is the local regulator's version. |
| **Amortised cost / FVTPL / OCI** | Ways of valuing investments: hold to maturity at cost / at market value with gains in profit / at market value with gains in an equity reserve. |
| **NDF** | Non-deliverable forward: an FX deal settled in a different currency because the currency itself is restricted. |
| **EOD / EOM / EOY** | End of day / month / year processing. |
| **SLA** | The deadline the run must finish by (e.g. 19:30). |
| **Maker-checker / four eyes** | One person makes a change, a different person approves it. |
| **Scoped rerun** | Re-processing only the failed deals, not the whole night. |
| **Waiver** | An approved decision to proceed despite an open issue. |
