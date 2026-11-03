# Egora: Data Table Style Guide

How every list table in Egora looks, measures and behaves (Accounts, Countries, Currencies, Legal Entities, Trading Books, Accounting, EOD, Administration…). There is **one** table style across the app. Every list uses the same `DataTable` component, inside the same `Panel`, with the same toolbar above and the same pagination below. Don't create variants.

Source files: `src/components/DataTable.jsx` / `.css`, `TableToolbar`, `SearchField`, `FilterSelect`, `Pagination`, `StatusPill`, `ColumnPicker`, `Panel`, `EmptyState`, plus `.code-link` and `.cell-link` in `src/styles/global.css`.

---

## 1. The picture

Imagine a clean white card resting on a very light grey page. The card has softly rounded corners and no border or shadow; the contrast with the page is enough.

- **Toolbar.** Across the top of the card is a slim toolbar: a search box that stretches to fill the space, a row of small "Label: Value ▾" filter buttons, and a square export button pushed to the far right.
- **Header row.** Directly under the toolbar is a pale lavender-grey band. Short, bold, dark labels sit in it, each followed by a faint up/down arrow that says "you can sort by me". The band has a hairline above it and a slightly heavier line below it, which anchors it.
- **Rows.** Below are calm, airy rows, 48px tall, separated by whisper-thin lines. Every value sits on one line. Reference numbers are in brand purple, currency codes are in small outlined chips, and statuses are soft coloured pills with a dot.
- **Hover.** Hovering a row washes it in the faintest violet tint, and the whole row is clickable.
- **Pinned columns.** The first column and the ⋮ menu column stay pinned: when the table scrolls sideways, they stay put, with a hairline marking the edge.
- **Footer.** Under the last row is a footer strip: "Showing **1–10** of **110**" on the left; on the right, a rows-per-page selector and small square page buttons, the current page filled solid purple.

Quiet, flat and dense, but never cramped. The colour comes only from meaning: purple for "this is a link or the active thing", green, amber, red or blue for status.

```
╭──────────────────────────────────────────────────────────────────────────────╮
│  🔍 Search core banking no., name…      [Type: All ▾] [Ccy: All ▾] [Status ▾]  ⤓ │  ← toolbar (12px 16px)
├──────┬──────────────┬──────────────────────────┬────────┬─────────────┬──────┤
│ S/N  │ Core Banking ↕│ Name ↕                   │ Ccy ↕  │ Status ↕    │  ⊕   │  ← header band
│      │ Acct. No.    │                          │        │             │      │    (bold 12px, 2px line under)
├──────┼──────────────┼──────────────────────────┼────────┼─────────────┼──────┤
│ 1    │ 1000100001   │ Operating Cash – USD     │ [USD]  │ ● Active    │  ⋮   │  ← 48px rows
│ 2    │ 1000100002   │ Operating Cash – GBP     │ [GBP]  │ ● Active    │  ⋮   │
│ 3    │ 1000100003   │ Operating Cash – EUR     │ [EUR]  │ ● Pending…  │  ⋮   │
├──────┴──────────────┴──────────────────────────┴────────┴─────────────┴──────┤
│  Showing 1–10 of 110                          [10 ▾]  ‹  1  2  …  11  ›      │  ← pagination
╰──────────────────────────────────────────────────────────────────────────────╯
   ↑ pinned                                                              pinned ↑
```

---

## 2. The container (Panel)

| Property | Value |
|---|---|
| Background | `var(--surface)` (white; navy in dark mode) |
| Corner radius | **14px** |
| Border / shadow | none. The card stands out against the page canvas (`--bg-canvas`, #f7f8fa). |
| Overflow | hidden, so the header band and rows are clipped by the rounded corners |
| Optional head | `panel__head`: title 16px / 700, a purple count chip (e.g. "24 deals"), actions on the right; padding 20px 24px (14px 20px in Version 1.1, 12px 16px in Version 2) |

Most list pages skip the panel head: the page header holds the title and the "+" / "Pull" buttons, and the card starts straight with the toolbar.

---

## 3. The toolbar (above every table)

One row, wrapping on narrow screens. Padding **12px 16px**, gap **6px**. Every control is **34px tall** with an **8px radius**, so the row reads as one even strip.

**Search box (`SearchField`)**

- **Size:** grows to fill the space (`flex: 1 1 260px`), max **420px**.
- **Look:** 1px `--line` border on `--surface`, a magnifier icon in `--ink-3`.
- **Text:** 12.5px; the placeholder is in `--ink-3` and says what's searchable, e.g. "Search by ISO code or name…".
- **Focus:** the border turns `--purple-500` and gets a soft 3px `--purple-100` halo.
- **Clearing:** a small × appears when there's text.

**Filters (`FilterSelect`)**

- **Shape:** read like a sentence, **"Label: Value ▾"**. The label is muted (`--ink-3`), the value is medium-weight `--ink`, and a 14px chevron follows.
- **Size:** 12.5px text, padding 0 8px 0 9px, 1px `--line` border, 8px radius.
- **Hover:** the border darkens slightly. **Open:** purple border, a 3px halo, and the chevron turns upside down.
- **Active (a filter is narrowing results):** the button gets a soft tint, `--purple-50` background with a `--purple-200` border, and the value turns `--purple-700`. You can see at a glance which filters are on.
- **The list:** a floating card (10px radius, `--line` border, soft shadow, max 280px tall). Options are 13.5px with an 8px 10px pad and a `--purple-50` hover; the selected option is bold purple.

**Clear**

- A plain text button "× Clear" (12.5px, `--ink-3`). It appears only when the search or any filter is active, and resets them all at once.

**Export and actions** (pushed to the right with `margin-left: auto`)

- **Export:** a **34×34 outlined icon button** with a download icon. It exports the *filtered* rows.
- **Other buttons** sharing the row shrink to match: 34px tall, 12.5px text.

---

## 4. The header row

| Property | Value |
|---|---|
| Background | `var(--surface-3)`: pale lavender-grey **#f3f2f6** (light) / **#1c2a40** (dark) |
| Lines | **1px** `--line` on top, **2px** `--line` underneath. The heavier bottom line separates the header from the data. |
| Text | **12px, weight 700**, `--ink` (near-black), left-aligned, no capitals transformation |
| Padding | **10px** (16px on the first and last column) |
| Wrapping | one line by default. Long headers marked `headerWrap` may break onto **two lines** (e.g. "Core Banking / Acct. No.", "Legal / Entity") to keep columns narrow. |

**Sortable headers**

- Each sortable header is a button: the label, then a **13px arrow icon** with a 5px gap.
- **Idle:** the arrow is ↕ (`ArrowUpDown`) at **45% opacity**, a gentle hint.
- **Hover:** the label turns `--purple-700`.
- **Sorted:** the label stays purple, the icon becomes a solid ↑ (ascending) or ↓ (descending) at full opacity, and the column header carries `aria-sort`.
- **Click order:** ascending → descending → off (back to the original order).
- Sorting and paging work across the **whole dataset**, not just the visible page.

---

## 5. Body rows and cells

| Property | Value |
|---|---|
| Font | **13px**, `--ink` |
| Row height | **48px** minimum, content vertically centred |
| Cell padding | **9px 10px**; first column **16px** left, last column **16px** right |
| Row divider | **1px** `--line-2`: a very light **#e9e7ee** (light) / **#2c3a53** (dark). The last row has no divider; the card edge or the pagination line closes it. |
| Wrapping | **none**. Every value stays on one line. Columns marked `wrap` (long names) are capped at **420px** and cut off with an ellipsis "…". |
| Alignment | text left; numbers and amounts **right** (`align: 'right'`); icons or ticks **centre** |
| Width | columns size themselves to their content. If the table is wider than the card, it **scrolls sideways** (thin scrollbar). |

### Row states

- **Hover:** the whole row tints to `--surface-2`, **#faf8fd** (barely-there violet) / **#172337** in dark.
- **Clickable:** the cursor becomes a pointer and clicking anywhere on the row opens the record. Links and the ⋮ menu inside the row stop the click, so they do their own thing.
- **Muted** (`row-muted`): all text drops to `--ink-3`. Used for inactive records, e.g. inactive trading books, so they recede without disappearing.
- **Staged** (`row-staged`): a faint tint plus a **3px purple bar** on the left edge (`inset 3px 0 0 --purple-500`). Used in Administration for changes saved but not yet submitted.

### Pinned columns

- The **first column** (usually S/N or the record ID) is pinned to the left. The **actions column** (⋮) is pinned to the right.
- When the table scrolls sideways, the middle columns slide *underneath* them.
- Pinned cells have a solid `--surface` background (`--surface-3` in the header) and a **1px hairline** on their inner edge (`inset ±1px 0 0 --line`). That hairline is the vertical line you see after S/N and before ⋮.
- They also follow the row-hover tint.

---

## 6. What goes in a cell (content conventions)

Use these consistently. They're what make every table feel like the same product.

| Content | How it looks | Example |
|---|---|---|
| **S/N** | muted `--ink-3`, tabular digits, 56px column | `1`, `2`, `3` |
| **Reference / ID** (the record's key) | `.ref`: weight 500, **`--purple-700`**, tabular digits. Reads as "click me". | **1000100001**, TBK000125 |
| **Name** | plain `--ink`, ellipsis if very long | Operating Cash – USD |
| **Codes** (currency, ISO, calendar) | `.code-link` chip: 2px 7px padding, **1px #e6e1ef border, 6px radius**, white fill, **12.5px / 600**, letter-spacing 0.02em, `--purple-700` text. Hover: `--purple-200` border, `--purple-50` fill. | `[USD]` `[NGN]` |
| **Country** | a small flag, then the name | 🇳🇬 Nigeria |
| **Two-line value** | the main value in bold `--ink`, with a muted sub-line under it | **UTC+01:00** / West Africa Time |
| **Dates** | muted `--ink-3`, `01 Jan 2020` or `dd/mm/yyyy` | 01 Jan 2020 |
| **Amounts / numbers** | right-aligned, tabular digits, currency symbol in front | ₦2,500,000,000.00 |
| **Status** | `StatusPill` (see below) | ● Active |
| **People / "created by"** | muted `--ink-3` | Sarah Ojomo |
| **Actions** | ⋮ menu button, last column | ⋮ |

### Status pills

- **Shape:** a rounded capsule (radius 999px), **3px 10px** padding, **12.5px / 500**, a **6px dot** in the text colour, then the word.
- **Colour:** a soft tinted background with darker text in the same hue. No borders.

| Tone | Light (bg / text) | Used for |
|---|---|---|
| Green | #e7f6ee / #157a43 | Active, Activated, Settled, Enabled, Published, Configured, Passed, Completed, Reconciled |
| Amber | #fff4e0 / #a35f00 | Pending, Pending approval, In review, Needs attention, Suspended, Unpublished changes |
| Red | #fdecec / #c62828 | Rejected, Failed, Blocked, Error, Break, Staged for removal |
| Blue | #e8f0fe / #2457c5 | Matured, Submitted |
| Purple | #efe6fa / #643a93 | Approved, Staged, New, Unsaved |
| Slate | #f1f1f4 / #38383f | Inactive, Deprecated, Disabled, Draft, Retired, Dormant |

In dark mode the same tones become deep tinted fills with bright text (e.g. green #123a29 / #4ade80, amber #3d2b0e / #fbbf24).

### Row action menu (⋮)

- **Button:** a **30×30** icon button with a 16px vertical-dots icon in `--ink-3`.
- **Hover or open:** `--purple-50` background, `--purple-700` icon.
- **Menu:** a floating card (10px radius, `--line` border, shadow). Items are 13.5px with a 15px icon; destructive items (Recycle, Deactivate) are red.

### Column picker (⊕)

- In the actions column header sits a **26×26** outlined "+" button with a `--purple-600` icon.
- It opens a small card titled **COLUMNS** (11px, uppercase, spaced) with a checkbox per column, to show or hide columns.
- The key columns (S/N and the reference) can't be hidden.

---

## 7. Pagination (under the table)

| Property | Value |
|---|---|
| Layout | "Showing **1–10** of **110**" on the left; on the right, the rows-per-page selector and the page buttons |
| Strip | **1px** `--line` on top, padding **14px 24px**, 13px `--ink-3` text, numbers bold `--ink` |
| Rows per page | a `FilterSelect` (32px tall) with **10 / 20 / 30 / 50 / 100** |
| Page buttons | **32×32**, 1px `--line` border, **7px radius**, `--surface` fill, 13px `--ink-2`, 4px gap |
| Hover | `--purple-200` border, `--purple-700` text |
| Current page | **solid `--purple-600` fill**, white text (dark text in dark mode, where the purple is a bright lavender) |
| Prev / Next | ‹ › chevrons. At the first or last page they fade to 40% and can't be clicked. |
| Long ranges | **1 … 4 5 6 … 20**: first, last, and the pages around the current one, with a muted "…" |
| When shown | only when there are more rows than the smallest page size (10), so short tables end cleanly |

---

## 8. Empty and special states

- **No rows / no matches:** one full-width cell holding an `EmptyState`, centred:
  - a **48px rounded icon tile** (`--purple-50` fill, `--purple-600` icon)
  - a title (16px / 600)
  - a short line in `--ink-3` (13.5px, max 340px wide)
  - an optional button
  - The row doesn't tint on hover.
- **Totals footer** (`totals`): summary rows under the data, with `--surface-3` background, a 1px `--line` on top, and **weight 600**. Used for sums on numeric tables.
- **Compact tables** (`compact`), for very wide tables with many numeric columns: 12.5px body, 11.5px header, side padding 7px (14px / 12px on the outer columns), and a tighter gap beside the sort icons.

---

## 9. Version differences

The look is the same in every version; only the density changes.

| | Version 1 (default) / 1.1 | Version 2 (compact) |
|---|---|---|
| Header cells | 10px pad, 12px | 7px 10px pad, **11.5px** |
| Body rows | **48px**, 9px 10px pad, 13px | **38px**, 5px 10px pad, **12.5px** |
| Toolbar | 12px 16px, 34px controls | 10px 14px, **30–32px** controls, search max 320px |
| Pagination | 14px 24px, 32px buttons | 8px 16px, **28px** buttons |
| Page list | Version 1: 1 … 4 5 6 … 20 | every page number |

---

## 10. Colour tokens at a glance

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--bg-canvas` | #f7f8fa | #0d1526 | the page behind the card |
| `--surface` | #ffffff | #131d30 | card, cells, pinned cells, inputs |
| `--surface-2` | #faf8fd (row hover) | #172337 | row hover, staged rows |
| `--surface-3` | #f3f2f6 | #1c2a40 | header band, totals footer |
| `--line` | #dcdae2 | #27344b | header lines, control borders, pinned-column hairline, pagination line |
| `--line-2` | #e9e7ee | #2c3a53 | row dividers |
| `--ink` | #1b1b1f | #e8ecf3 | cell and header text |
| `--ink-2` | #38383f | #bcc5d4 | page-button numbers |
| `--ink-3` | #57575f | #8794aa | S/N, dates, filter labels, placeholders, icons |
| `--purple-700` | #643a93 | #c3b1f7 | references, active sort, active filter value, hovers |
| `--purple-600` | #7547ad | #a689ee | current page fill, column-picker icon |
| `--purple-50` / `-100` / `-200` | #faf7fe / #efe6fa / #d9c8ee | #1d2443 / #262c54 / #3d4378 | hover fills, focus halo, active-filter border |

**Rule:** never hard-code a colour in table CSS. Use these tokens, so the table works in both light and dark themes.

---

## 11. Do and don't

**Do**

- Keep every value on one line; let the table scroll sideways if needed.
- Put the record's own reference in the first data column, in purple, so it reads as the link.
- Right-align numbers and use tabular digits, so columns of figures line up.
- Use a status pill for status, a chip for codes, and muted text for dates and "created by".
- Keep the first column and the ⋮ column pinned.
- Let the whole row open the record.

**Don't**

- Don't add vertical grid lines between columns. Only the pinned-column hairlines exist.
- Don't zebra-stripe rows. The hover tint and thin dividers are enough.
- Don't add borders or shadows to the card.
- Don't put helper text under the table or toolbar.
- Don't invent a second table style, colour or density for one screen.
- Don't wrap cell text onto several lines. Truncate with "…" instead (headers may wrap to two lines).
