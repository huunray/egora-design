/*
 * The areas of a deal after Deal Terms (see config/dealProducts.js for the form itself): Implied Terms, Security
 * Information, Auxiliary Service with its Currency Reporting, and Deal Records. These are the same for every product.
 */

// The left "Deal Setup" menu, in order
export const DEAL_AREAS = [
  { id: 'terms', label: 'Deal Terms' },
  { id: 'implied', label: 'Implied Terms' },
  { id: 'security', label: 'Security Information' },
  { id: 'auxiliary', label: 'Auxiliary Service' },
  { id: 'records', label: 'Deal Records' },
];

// Read-only, calculated amounts (currency NGN by default) and the profit / loss types they give
export const IMPLIED_TERMS = [
  { key: 'discountAmount', label: 'Discount Amount' },
  { key: 'discountAmortized', label: 'Discount Amortized' },
  { key: 'discountAmortizedAdjustment', label: 'Discount Amortized Adjustment' },
  { key: 'dailyDiscount', label: 'Daily Discount' },
  { key: 'unearnedBuyProfitType', label: 'Unearned Buy Profit/Loss Type', plType: true },
  { key: 'unearnedBuyIncome', label: 'Unearned Buy Income' },
  { key: 'accountProfitType', label: 'Account Profit/Loss Type', plType: true },
  { key: 'accountProfit', label: 'Account Profit' },
  { key: 'tradeProfitType', label: 'Trade Profit/Loss Type', plType: true },
  { key: 'tradeProfit', label: 'Trade Profit' },
];
// the implied amounts (the rest are profit / loss types)
export const IMPLIED_AMOUNTS = ['discountAmount', 'discountAmortized', 'discountAmortizedAdjustment', 'dailyDiscount', 'unearnedBuyIncome', 'accountProfit', 'tradeProfit'];

export const DAY_COUNT_BASES = ['Actual/Actual', 'ACT/360', 'ACT/365', '30/360'];

// locked: filled from the sub-product and locked once it has a value; calc: worked out from other fields
export const SECURITY_FIELDS = [
  { key: 'bondIssuer', label: 'Bond Issuer', type: 'text', locked: true },
  { key: 'issue', label: 'Issue', type: 'text', locked: true },
  { key: 'issueDate', label: 'Issue Date', type: 'date', locked: true },
  { key: 'maturityDate', label: 'Maturity Date', type: 'date', locked: true },
  { key: 'daysToMaturity', label: 'Days To Maturity', type: 'calc' },
  { key: 'securityRate', label: 'Discount Rate', type: 'calc' },
  { key: 'dayCountBasis', label: 'Day Count Basis', type: 'select', options: DAY_COUNT_BASES },
];

export const CONFIRMATION_OPTIONS = ['Yes', 'No'];
export const DELIVERY_TYPES = ['Deliver Against Payment Confirmation', 'Receive Against Payment Confirmation'];
export const DEALING_METHODS = ['Phone', 'Broker'];
export const PORTFOLIOS = ['Held for Trade', 'Held to Maturity', 'Available for Sale', 'Fair Value Option'];
export const CUSTODIANS = ['Central Securities Clearing System (CSCS)', 'CBN Scripless Securities Settlement System (S4)', 'FMDQ Depository', 'Stanbic IBTC Custody', 'Citi Custody Nigeria'];

export const AUXILIARY_FIELDS = [
  { key: 'dealStatus', label: 'Deal Status', type: 'readonly' },
  { key: 'dealer', label: 'Dealer', type: 'readonly' },
  { key: 'counterpartyReference', label: 'Counterparty Reference', type: 'text' },
  { key: 'confirmationRequired', label: 'Confirmation Required', type: 'select', options: CONFIRMATION_OPTIONS },
  { key: 'deliveryType', label: 'Delivery Type', type: 'select', options: DELIVERY_TYPES },
  { key: 'dealingMethod', label: 'Dealing Method', type: 'select', options: DEALING_METHODS },
  { key: 'custodian', label: 'Custodian', type: 'select', options: CUSTODIANS },
  { key: 'custodianCommission', label: 'Custodian Commission', type: 'amount', ccyKey: 'custodianCommissionCcy' },
  { key: 'portfolio', label: 'Portfolio', type: 'select', options: PORTFOLIOS },
];

// The dashboard's USD/NGN rate (Home › market rates)
export const USD_NGN_RATE = 1627.5;

// Currency Reporting: each an amount beside the rate used (NGN and USD deals only)
export const CURRENCY_REPORTING = [
  { key: 'baseFcy', label: 'Base FCY Equivalent – USD' },
  { key: 'localCcy', label: 'Local CCY Equivalent – NGN' },
];

// Deal Records: always stacked, each with its own title
export const DEAL_RECORD_SECTIONS = [
  { id: 'liquidation', label: 'Deal Liquidation' },
  { id: 'cashflow', label: 'Cashflow' },
  { id: 'external', label: 'External Document' },
  { id: 'documents', label: 'Documents' },
  { id: 'charges', label: 'Charges' },
];
