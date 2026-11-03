// Placeholder data until the API is wired up.

export const CURRENT_USER = {
  firstName: 'Pamela',
  name: 'Pamela Ogochukwu',
  role: 'Administrator',
};

export const INSTITUTION = { name: 'Meristem', type: 'Securities' };

export const UNSETTLED_DEALS = 12;

export const TRANSACTION_VOLUME = { NGN: 9_478_350_000, USD: 5_826_000 };

// change: signed % move on the day
export const MARKET_RATES = [
  {
    group: 'Foreign exchange',
    items: [
      { id: 'usdngn', symbol: 'USD/NGN', name: 'US Dollar / Naira', last: '1,627.50', change: 0.8 },
      { id: 'eurngn', symbol: 'EUR/NGN', name: 'Euro / Naira', last: '1,764.20', change: -0.4 },
      { id: 'gbpngn', symbol: 'GBP/NGN', name: 'Pound / Naira', last: '2,073.85', change: 0.3 },
      { id: 'usdeur', symbol: 'USD/EUR', name: 'US Dollar / Euro', last: '1.0842', change: 0.2 },
      { id: 'eurgbp', symbol: 'EUR/GBP', name: 'Euro / Pound', last: '0.8511', change: 0.1 },
      { id: 'gbpeur', symbol: 'GBP/EUR', name: 'Pound / Euro', last: '0.8448', change: -0.1 },
    ],
  },
  {
    group: 'Global yields',
    items: [
      { id: 'ust10', symbol: '10Y UST', name: 'US Treasury 10-year', last: '4.19%', change: -0.02 },
      { id: 'ust30', symbol: '30Y UST', name: 'US Treasury 30-year', last: '4.38%', change: 0.03 },
    ],
  },
  {
    group: 'Digital assets',
    items: [{ id: 'btc', symbol: 'BTC', name: 'Bitcoin', last: '$67,210', change: 1.4 }],
  },
];

// change: basis-point move on the day
export const INSTRUMENT_RATES = [
  {
    group: 'Treasury Bills',
    items: [
      { id: 'ntb91', label: 'NTB 91-day', maturity: '2027-01-06', rate: '17.25%', change: 5 },
      { id: 'ntb182', label: 'NTB 182-day', maturity: '2027-04-07', rate: '18.10%', change: -3 },
      { id: 'ntb364', label: 'NTB 364-day', maturity: '2027-10-06', rate: '19.40%', change: 2 },
    ],
  },
  {
    group: 'FGN Bonds',
    items: [
      { id: 'fgn30', label: '10.00% FGN 2030', maturity: '2030-07-23', rate: '12.90%', change: 4 },
      { id: 'fgn35', label: '12.50% FGN 2035', maturity: '2035-03-27', rate: '9.00%', change: -6 },
      { id: 'fgn36', label: '12.40% FGN 2036', maturity: '2036-03-18', rate: '10.67%', change: 0 },
    ],
  },
  {
    group: 'Promissory Notes',
    items: [{ id: 'fgnpn17', label: 'FGNPN-17', maturity: '2027-06-30', rate: '9.00%', change: 0 }],
  },
  {
    group: 'CBN Standing Facilities',
    items: [
      { id: 'sdf', label: 'Standing Deposit Facility', maturity: null, rate: '26.75%', change: 0 },
      { id: 'slf', label: 'Standing Lending Facility', maturity: null, rate: '32.75%', change: 0 },
    ],
  },
];

const deal = (ref, counterparty, product, currency, start, balance, settlement, trade, status) => ({
  id: ref,
  ref,
  counterparty,
  product,
  currency,
  start,
  balance,
  settlement,
  trade,
  status,
});

export const DEALS = [
  deal('SDF2026/0000057', 'Central Bank of Nigeria', 'SDF Placement', 'NGN', 2500000000, 2500000000, '2026-10-08', '2026-10-07', 'Activated'),
  deal('FXS2026/0000219', 'Access Bank Plc', 'FX Spot', 'USD', 2400000, 2400000, '2026-10-09', '2026-10-07', 'Pending'),
  deal('IBC2026/0000154', 'Fidelity Bank', 'Interbank Call', 'NGN', 2000000000, 2000000000, '2026-10-08', '2026-10-07', 'Pending'),
  deal('FGN2026/0001034', 'Debt Management Office', 'FGN Bond', 'NGN', 1200000000, 1200000000, '2026-10-10', '2026-10-06', 'Activated'),
  deal('MILP2026/0000388', 'Adeola Odeku', 'Treasury Bill', 'NGN', 200000, 200000, '2026-10-17', '2026-10-06', 'Activated'),
  deal('SWP2026/0000434', 'Folorunso Isaac', 'Swap', 'USD', 1000, 1000, '2026-10-16', '2026-10-06', 'Activated'),
  deal('RP2026/0005736', 'Folorunso Isaac', 'Repo Agreement', 'NGN', 250000, 250000, '2026-10-16', '2026-10-05', 'Activated'),
  deal('MFD2026/0000234', 'Folorunso Isaac', 'Mutual Fund', 'NGN', 1000000, 1000000, '2026-10-15', '2026-10-05', 'Liquidated'),
  deal('MILP2026/0000432', 'Folorunso Isaac', 'Bond', 'USD', 1000, 1000, '2026-10-14', '2026-10-04', 'Activated'),
  deal('RED2026/0000421', 'Folorunso Isaac', 'Swap', 'NGN', 239000, 239000, '2026-10-04', '2026-10-03', 'Matured'),
  deal('RYH2026/0000342', 'Maduka Ugo', 'Bond', 'NGN', 300000, 300000, '2026-10-14', '2026-10-03', 'Activated'),
  deal('YUE2026/0000434', 'Folorunso Isaac', 'Bond', 'NGN', 1400, 1400, '2026-10-13', '2026-10-03', 'Activated'),
  deal('MILP2026/0000433', "Liam O'Sullivan", 'Swap', 'NGN', 350000, 600000, '2026-10-13', '2026-10-03', 'Activated'),
  deal('FXF2026/0000093', 'First Bank of Nigeria', 'FX Forward', 'USD', 1100000, 1100000, '2026-11-03', '2026-10-03', 'Activated'),
  deal('NTB2026/0000781', 'Stanbic IBTC', 'Treasury Bill', 'NGN', 850000000, 0, '2026-10-03', '2026-07-04', 'Matured'),
  deal('MMP2026/0000412', 'GTBank', 'Money Market Placement', 'NGN', 3100000000, 3100000000, '2026-10-09', '2026-10-02', 'Activated'),
  deal('CPP2026/0000118', 'Zenith Bank Plc', 'Commercial Paper', 'NGN', 5000000, 5000000, '2026-10-20', '2026-10-02', 'Pending'),
  deal('CPP2026/0000121', 'Dangote Cement Plc', 'Commercial Paper', 'NGN', 600000000, 600000000, '2027-01-15', '2026-10-01', 'Activated'),
  deal('RP2026/0005802', 'United Bank for Africa', 'Repo Agreement', 'NGN', 750000000, 0, '2026-10-01', '2026-09-24', 'Matured'),
  deal('FD2026/0000310', 'Adeola Odeku', 'Fixed Deposit', 'NGN', 45000000, 45000000, '2026-12-30', '2026-09-30', 'Activated'),
  deal('NTB2026/0000799', 'Maduka Ugo', 'Treasury Bill', 'NGN', 120000000, 0, '2026-09-29', '2026-06-30', 'Matured'),
  deal('SWP2026/0000460', 'Ecobank Nigeria', 'Swap', 'USD', 500000, 0, '2026-09-26', '2026-09-19', 'Liquidated'),
  deal('FGN2026/0001041', "Liam O'Sullivan", 'FGN Bond', 'NGN', 90000000, 90000000, '2034-03-18', '2026-09-18', 'Activated'),
  deal('MFD2026/0000251', 'Folorunso Isaac', 'Mutual Fund', 'NGN', 15000000, 15000000, '2026-12-15', '2026-09-15', 'Activated'),
];

const task = (category, ref, type, from, to, user, submitted, status) => ({
  id: `${category}-${ref}`,
  category,
  ref,
  type,
  from,
  to,
  user,
  submitted,
  status,
});

export const WORKFLOW_TASKS = [
  task('settlement', 'STL2026/001204', 'NTB maturity', 'Settlement Desk', 'BO Authorizer', 'System', '2026-10-07T07:55:00', 'Pending'),
  task('settlement', 'STL2026/001203', 'FX spot settlement', 'Settlement Desk', 'BO Authorizer', 'Sarah Ojomo', '2026-10-06T17:40:00', 'Submitted'),
  task('settlement', 'STL2026/001202', 'Repo unwind', 'BO Authorizer', 'Internal Control', 'System', '2026-10-06T13:26:00', 'Approved'),
  task('settlement', 'STL2026/001201', 'Coupon receipt', 'Settlement Desk', 'BO Authorizer', 'System', '2026-10-06T10:05:00', 'Settled'),
  task('settlement', 'STL2026/001200', 'CP redemption', 'BO Authorizer', 'Internal Control', 'Pamela Ogochukwu', '2026-10-05T16:18:00', 'In review'),
];
