/*
 * Configuration › Cash Flow (EGORA-BRD-CF-001 v2.0, configuration parts only). Nothing here is set up: the engine derives
 * every schedule from the product, issue and deal (no templates, mappings or column designers, FR-CF-04). This file holds
 * the fixed layouts, the common columns and rules, the prerequisites, and which layout each product gets.
 */
import { CAL_BASE } from './calendars/config.js';
import { MDG_BASE } from '../config/marketRisk.js';

const PRODUCTS = '/configuration/products';

/* ---------- Part 2: the five layouts (SCR-01 to SCR-05) ---------- */
export const CF_LAYOUTS = [
  {
    id: 'bond',
    code: 'SCR-01',
    name: 'Bond',
    usedBy: 'Fixed and floating coupon bonds',
    built: "Dates come from the issue's schedule of dates; amounts are this deal's holding x rate x day count fraction. The settlement row carries the clean price and the accrued interest bought.",
    rows: 'Settlement, Coupon per remaining date, Maturity',
    formula: 'Coupon = Nominal held x Rate x Year fraction; Settlement = -(Nominal x Clean / 100) - accrued. Floating: Rate = min(Cap, max(Floor, Index + Spread)) per period',
    columns: [
      ['Cashflow Version', 'Version on screen and its state: Draft (preview), Live, Superseded', 'Readers use only the Live version'],
      ['Built From', 'Issue version and the holding used, e.g. Issue DI-0001847 v1.0 x 2,000,000.00', 'Proves which issue terms were used'],
      ['Face / Principal O/S', 'Nominal held on this deal at the period start; falls after a sale', 'Coupon amount; position reports'],
      ['Settlement row', 'Principal = -(Nominal x Clean / 100); Interest = -accrued bought', 'Settlement amount; accrued interest bought posting'],
      ['Coupon rows', 'Nominal x Rate / frequency for a full period (30E/360: 2,000,000 x 6.375% x 180/360 = 63,750.00)', 'Coupon receipts; accruals'],
      ['Maturity row', 'Last coupon + redemption', 'Redemption settlement; position closes'],
    ],
    example: 'Buy USD 2,000,000.00 of CORP_A 6.375% 2037 at 101.250: settlement -2,025,000.00 principal and -30,812.50 accrued (87 days); 17 coupons of 63,750.00; total interest 1,052,937.50; 18 flows.',
  },
  {
    id: 'discount',
    code: 'SCR-02',
    name: 'Discount',
    usedBy: 'Treasury bills, zero-coupon bonds, commercial paper and promissory notes',
    built: 'One settlement row at the price paid and one maturity row at face. The discount is shown on the maturity row as income earned.',
    rows: 'Settlement, Maturity',
    formula: 'Settlement = -(Face x Price / 100); Maturity = Face x Redemption / 100; Discount = Maturity - price paid',
    columns: [
      ['Face', 'Nominal held', 'Position; redemption amount'],
      ['Discount Rate % / Price', 'Deal rate and the price it gives: 100 x (1 - Rate x Days / 365) = 91.273973', 'Settlement amount'],
      ['Principal', 'Settlement = -(Face x Price / 100) = -4,563,698,650.00; repaid on the maturity row', 'Settlement; cost of the holding'],
      ['Discount', 'Face less price paid = 436,301,350.00', 'Accreted daily by the Accruals Engine'],
    ],
    example: 'NGN 5,000,000,000.00 treasury bill at 17.50%, 182 days: -4,563,698,650.00 and +5,000,000,000.00; discount 436,301,350.00.',
  },
  {
    id: 'mm',
    code: 'SCR-03',
    name: 'Money market',
    usedBy: 'Placements, takings and loans, fixed or floating, bullet or amortising; call deals; discounted deposits; secured placements',
    built: 'Interest = opening principal x rate x days / basis for each period; floating rows stay Projected until fixed.',
    rows: 'Placement or Drawdown, Interest per period (or Instalments), Maturity',
    formula: 'Interest = Opening principal x Rate x Days / Basis; amortising: principal per instalment schedule, interest on opening principal',
    columns: [
      ['Cashflow Version', 'As SCR-01', 'Readers use only the Live version'],
      ['Generated', 'Event, time and engine version that built the version', 'Audit evidence'],
      ['Show', 'All rows, Interest, Principal, Next 12 months', 'View only'],
      ['Inputs Used', 'Product version, calendars, index', 'Rebuild and check'],
      ['Opening Principal', 'Principal outstanding at the period start; reduces after each instalment', 'Interest amount; exposure'],
      ['Interest', 'Opening principal x Rate x Days / 365. Row 2: 1,200,000,000 x 21.50% x 92 / 365 = 65,030,136.99', 'Accruals; interest settlement'],
    ],
    variants: [
      ['Fixed bullet deposit', 'Placement, one Interest row at maturity, Maturity', 'NGN 800,000,000.00, 90 days, 18.50%: interest 36,493,150.68'],
      ['Call placement', 'Placement and one open Interest row to the next interest date; a call notice replaces it with a Maturity row', 'NGN 200,000,000.00 at 17.00% from 05/11/2026: open row to 05/12/2026, paid 07/12/2026, 2,794,520.55, Projected'],
      ['Discounted deposit', 'One Maturity row at face; proceeds and discount shown as deal fields', 'NGN 500,000,000.00 face, 91 days, 18.00%: discount 22,438,356.16; proceeds 477,561,643.84'],
      ['Secured placement', 'As fixed, plus non-cash Securities rows (as SCR-04)', 'Collateral moves follow Collateral Management'],
    ],
    example: 'Loan NGN 1,200,000,000.00, 12 months, 3M benchmark + 1.50%, quarterly instalments: 5 rows; total interest 158,772,739.72.',
  },
  {
    id: 'repo',
    code: 'SCR-04',
    name: 'Repo',
    usedBy: 'Repo and reverse repo, term or open',
    built: 'A cash leg (start and end) and a securities leg (receipt or delivery and its return). An open repo keeps its Repo End row open to the next interest date until called.',
    rows: 'Repo Start, Repo End, Securities out and back',
    formula: 'End cash = Start cash x (1 + Rate x Days / Basis)',
    columns: [
      ['Leg', 'Cash or Securities', 'Settlement routes cash and securities separately'],
      ['ISIN / Ccy', 'Security on securities rows; currency on cash rows', 'Custody and cash settlement'],
      ['Nominal (securities)', 'Nominal received or delivered; no cash amount', 'Collateral position, not cash position'],
      ['Repo Interest', '1,000,000,000 x 19.00% x 28 / 365 = 14,575,342.47 on the Repo End row', 'Accruals; repo income or expense'],
    ],
    example: 'Reverse repo NGN 1,000,000,000.00 at 19.00%, 28 days: end cash 1,014,575,342.47; securities rows carry nominal only.',
  },
  {
    id: 'fx',
    code: 'SCR-05',
    name: 'FX delivery',
    usedBy: 'FX spot, forward and swap',
    built: 'One delivery row per currency per leg; counter amount = base amount x rate (forward rate = spot + points). A swap shows four rows and the net by currency.',
    rows: 'Two deliveries (spot, forward); four deliveries (swap)',
    formula: 'Counter = Base x Rate; forward rate = spot + points; swap: each leg as spot or forward, net by currency',
    columns: [
      ['Leg', 'Near or Far; spot and forward deals have one leg', 'Settlement per value date'],
      ['Ccy, Amount', 'Currency delivered or received and its amount', 'Nostro and currency position'],
      ['Rate', 'Deal rate for the leg', 'Revaluation and P&L'],
      ['Net by Currency', 'Sum per currency across legs: USD 0.00, NGN +120,000,000.00', 'Swap points result; liquidity by currency'],
    ],
    example: 'Swap USD 2,000,000.00 at 1,500.0000 near and 1,560.0000 far: 4 rows; net USD 0.00, NGN +120,000,000.00.',
  },
];
export const cfLayout = (id) => CF_LAYOUTS.find((l) => l.id === id) ?? null;

/* ---------- which layout a product gets (derived from its type and subtype, never chosen) ---------- */
const MM_VARIANT = { MM_CALL: 'call', MM_SECURED: 'secured' };
export function layoutOfProduct(family, v = {}) {
  if (family === 'fx') return { id: 'fx', note: [['Swap', 'NDS'].includes(v.engine) ? 'near and far legs' : '', v.nonInterest ? 'Profit labels' : ''].filter(Boolean).join(', ') };
  if (family === 'repo') return { id: 'repo', note: v.maturity === 'Open' ? 'open' : '' };
  if (family === 'mm') return { id: 'mm', note: [MM_VARIANT[v.type], (v.regime && v.regime !== 'Conventional') || ['MM_MUDARABAH', 'MM_WAKALAH', 'MM_CMURABAHA'].includes(v.type) ? 'Profit labels' : ''].filter(Boolean).join(', ') };
  if (family === 'debtProduct') {
    if (v.type && v.type !== 'Bond') return { id: 'discount', note: '' };
    const c = v.coupons ?? [];
    const coupon = c.includes('Fixed') || c.includes('Floating');
    const zero = c.includes('Zero coupon');
    if (coupon && zero) return { id: 'bond', note: 'Discount for zero-coupon issues', also: 'discount' };
    return { id: zero ? 'discount' : 'bond', note: '' };
  }
  return null;
}
export const layoutText = (family, v) => {
  const l = layoutOfProduct(family, v);
  const d = l && cfLayout(l.id);
  return d ? `${d.name}${l.note ? ` (${l.note})` : ''}` : '—';
};
// the read-only field each product shows right after its Product Subtype (FR-CF-04)
export const cashflowLayoutField = (family, shape = (v) => v) => ({ type: 'ro', key: 'cfLayout', label: 'Cash Flow Layout', value: (v) => layoutText(family, shape(v ?? {})), shape });

/* ---------- 8.1 common columns and rules (fixed in Egora, not settings) ---------- */
export const CF_COLUMNS = [
  ['#', 'Row order: payment date, then leg', 'Reference in versions and differences'],
  ['Flow Type', 'Settlement, Coupon, Interest (or Profit), Instalment, Principal, Maturity, Placement, Drawdown, Repo Start, Repo End, Securities Receipt or Return, FX Delivery, Tax, Fee', 'Accounting picks the posting rule by flow type'],
  ['Accrual Start / End, Days', 'Interest period and its days by the day count', 'Accruals Engine accrues daily over this period'],
  ['Payment Date', 'Adjusted date the cash moves; moved dates show +Nd or -Nd', 'Settlement instructs on this date; liquidity ladder bucket'],
  ['Rate %', 'Fixed rate, or index + spread once fixed', 'Accruals; P&L explain'],
  ['Principal, Interest, Total', "Components rounded to the currency's minor unit, half-up; Total is the sum of rounded components", 'Settlement amount; postings'],
  ['Status', 'Projected, Fixed, Settled, Overridden, Cancelled', 'Projected rows are not settled or posted as final'],
  ['Totals row', 'Count of flows and sums of each amount column', 'Tie-out check (FR-CF-05)'],
];
export const CF_RULES = [
  ['Dates', "Start = trade date + the product's settlement cycle; periods built backward from maturity unless the issue gives a first or last odd date; a roll day of 29 to 31 in a shorter month means month-end"],
  ['Business days', 'Payment dates move by the convention on the combined calendars; accrual dates stay unadjusted unless the issue or product says Adjusted'],
  ['Rounding', "Rates to 8 decimals, prices to the product's price decimals, cash to the currency's minor unit per component"],
  ['Tie-out', 'Principal rows add up to the deal amount; for discount instruments, maturity less price paid equals the discount. A failure blocks Save (CFE-004)'],
  ['Fixings', 'Official fixing wins; otherwise the forward curve and status Projected. A fixing still missing on its date holds the row and alerts Back Office (CFE-002)'],
  ['Tax and fees', 'Shown as separate Tax and Fee rows from the Charges engine result'],
  ['Non-interest deals', 'Interest rows are labelled Profit and the rate column Profit Rate %; the arithmetic is the same'],
];

/* ---------- Part 1: prerequisites (each owned elsewhere; none is set up for cash flows) ---------- */
export const CF_PREREQS = [
  ['Product definitions', 'Products', `${PRODUCTS}/all`, 'Product type and family (which layout), settlement cycle per currency, price decimals, quote type, discount basis, allowed lifecycle events, whether coupons or instalments are allowed'],
  ['Issue definitions', 'Debt Instruments', '/configuration/debt-instruments', "Coupon rate or index, frequency, day count, calendars, roll day, the schedule of dates, ex and record dates, redemption. Dates come from the issue; amounts from the deal's holding"],
  ['Calendars, day counts, business-day conventions', 'Calendars', CAL_BASE, 'Holidays for every currency and market on the deal; ACT/365F, ACT/360, ACT/ACT (ICMA), 30E/360; Following, Modified following, Preceding'],
  ['Rate indices, fixings and forward curves', 'Market Data Governance', MDG_BASE, 'Official fixings for floating rows; forward curve for Projected rows until the fixing arrives'],
  ['FX rates', 'Market Data Governance', MDG_BASE, 'Spot and forward points for FX counter amounts and for showing foreign-currency rows in base currency'],
  ['Charges codes', 'Charges', '/configuration/charges', 'Withholding tax on interest and coupons, and fees, as amounts. The schedule never holds a tax rate'],
  ['Trading books and holdings', 'Trading Books', '/static-data/trading-books/trading-books', 'The nominal still held on each buy deal after sales, which drives bond and bill amounts'],
  ['Counterparties and SSIs', 'Settlement › SSI', '/configuration/settlement?tab=ssi', 'Shown on the row for settlement; not used to compute amounts'],
];
export const CF_PREREQ_RULES = [
  ['FR-CF-01', 'A schedule is not built while a prerequisite it needs is missing; the dealer sees CFE-001 naming the missing item.'],
  ['FR-CF-02', "Calendars must be loaded to the deal's last date; otherwise CFE-003."],
  ['FR-CF-03', 'Each version records the versions of the prerequisites used, so the schedule can be rebuilt and checked.'],
];
