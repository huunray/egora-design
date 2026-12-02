// Calendars — demo data (CALENDARS.md §18): 21 calendars, their rules and holidays, cut-offs, places, periods, policies.
import { BUSINESS_DATE } from './config.js';
import { ruleDates } from './engine.js';

const L = 'Africa/Lagos';
const NY = 'America/New_York';
const cal = (code, name, kind, timezone, x = {}) => ({ id: `CAL-${code}`, code, name, kind, weekend: 'Sat–Sun', timezone, includes: [], version: 1, status: 'Active', loadedTo: '2028-12-31', shared: true, usedBy: [], ...x });
const calendars = [
  cal('NG', 'Nigeria (federal)', 'Jurisdiction', L, { version: 6, usedBy: ['Deals', 'Settlement', 'Processing Cycle'] }),
  cal('NG-LA', 'Lagos State', 'Jurisdiction', L, { version: 2, includes: ['NG'], usedBy: ['Branches'] }),
  cal('US', 'United States', 'Jurisdiction', NY, { version: 4, usedBy: ['USD settlement'] }),
  cal('GB', 'United Kingdom', 'Jurisdiction', 'Europe/London', { version: 3, usedBy: ['GBP settlement'] }),
  cal('USD', 'US dollar (Fedwire, New York)', 'Currency settlement', NY, { version: 3, includes: ['US'], usedBy: ['Deals', 'Settlement', 'Messaging'] }),
  cal('EUR', 'Euro (TARGET2)', 'Currency settlement', 'Europe/Berlin', { version: 3, usedBy: ['Deals', 'Settlement', 'Messaging'] }),
  cal('GBP', 'Pound sterling (London)', 'Currency settlement', 'Europe/London', { version: 2, includes: ['GB'], usedBy: ['Deals', 'Settlement'] }),
  cal('NGN', 'Naira (CBN RTGS)', 'Currency settlement', L, { version: 4, includes: ['NG'], usedBy: ['Deals', 'Settlement'] }),
  cal('CNY', 'Chinese yuan (CNAPS)', 'Currency settlement', 'Asia/Shanghai', { version: 2, loadedTo: '2026-12-31', usedBy: ['Deals'] }),
  cal('FMDQ', 'FMDQ (NGN rate fixings)', 'Market', L, { includes: ['NG'], usedBy: ['Accrual Engine'] }),
  cal('CBN-FX-WINDOW', 'CBN FX window', 'Market', L, { includes: ['NG'], usedBy: ['Deals'] }),
  cal('SWIFT-FIN', 'SWIFT FIN', 'Channel', L, { weekend: 'None', loadedTo: null, usedBy: ['Messaging'] }),
  cal('NIBSS-NEFT', 'NIBSS NEFT (sessions)', 'Channel', L, { includes: ['NG'], usedBy: ['Settlement'] }),
  cal('PTB', 'Premier Trust Bank (head office)', 'Bank / branch', L, { shared: false, hours: ['08:00', '17:00'], includes: ['NG'], usedBy: ['Processing Cycle'] }),
  cal('PTB-VI', 'Victoria Island branch', 'Bank / branch', L, { shared: false, hours: ['08:00', '16:00'], includes: ['NG', 'NG-LA', 'PTB'], version: 2, usedBy: ['Places of presentation'] }),
  cal('PTB-PH', 'Port Harcourt branch', 'Bank / branch', L, { shared: false, hours: ['08:00', '16:00'], includes: ['NG', 'PTB'], usedBy: ['Places of presentation'] }),
  cal('CITIUS33', 'Citibank N.A., New York', 'Counterparty', NY, { shared: false, includes: ['US'], usedBy: ['Places of presentation'] }),
  cal('DEUTDEFF', 'Deutsche Bank AG, Frankfurt', 'Counterparty', 'Europe/Berlin', { shared: false, includes: ['EUR'], usedBy: ['Places of presentation'] }),
  cal('USD+NGN', 'USD and NGN settlement', 'Joint', L, { constituents: ['USD', 'NGN'], usedBy: ['Deals', 'Settlement'] }),
  cal('EUR+NGN', 'EUR and NGN settlement', 'Joint', L, { constituents: ['EUR', 'NGN'], usedBy: ['Deals', 'Settlement'] }),
  cal('PTB-VI+USD', 'Victoria Island and USD', 'Joint', L, { shared: false, constituents: ['PTB-VI', 'USD'], usedBy: ['Deals'] }),
];

let rn = 0;
const rule = (calendar, name, gen, observance = 'None', x = {}) => {
  rn += 1;
  return { id: `R${String(rn).padStart(3, '0')}`, calendar, name, gen, observance, from: 2000, version: 1, ...x };
};
const fx = (d, m) => ({ type: 'fixed', d, m });
const nth = (n, wd, m) => ({ type: 'nth', n, wd, m });
const es = (off) => ({ type: 'easter', off });
const lu = (event) => ({ type: 'lunar', event });
const MON = 'Next Monday';
const FED = 'Sunday to Monday';
const mkt = { cls: 'Market' };
const bank = { cls: 'Bank' };
const rules = [
  rule('NG', 'New Year’s Day', fx(1, 1), MON),
  rule('NG', 'Good Friday', es(-2)),
  rule('NG', 'Easter Monday', es(1)),
  rule('NG', 'Workers’ Day', fx(1, 5), MON),
  rule('NG', 'Democracy Day', fx(29, 5), MON, { to: 2018 }),
  rule('NG', 'Democracy Day', fx(12, 6), MON, { from: 2019 }),
  rule('NG', 'Independence Day', fx(1, 10), MON),
  rule('NG', 'Christmas Day', fx(25, 12), MON),
  rule('NG', 'Boxing Day', fx(26, 12), MON),
  rule('NG', 'Eid-el-Fitr', lu('Eid-el-Fitr')),
  rule('NG', 'Eid-el-Kabir', lu('Eid-el-Kabir')),
  rule('NG', 'Eid-el-Maulud', lu('Eid-el-Maulud')),
  rule('US', 'New Year’s Day', fx(1, 1), FED),
  rule('US', 'Martin Luther King Jr. Day', nth(3, 1, 1)),
  rule('US', 'Presidents’ Day', nth(3, 1, 2)),
  rule('US', 'Memorial Day', nth(-1, 1, 5)),
  rule('US', 'Juneteenth', fx(19, 6), FED, { from: 2022 }),
  rule('US', 'Independence Day', fx(4, 7), FED),
  rule('US', 'Labor Day', nth(1, 1, 9)),
  rule('US', 'Columbus Day', nth(2, 1, 10)),
  rule('US', 'Veterans Day', fx(11, 11), FED),
  rule('US', 'Thanksgiving Day', nth(4, 4, 11)),
  rule('US', 'Christmas Day', fx(25, 12), FED),
  rule('EUR', 'New Year’s Day', fx(1, 1), 'None', mkt),
  rule('EUR', 'Good Friday', es(-2), 'None', mkt),
  rule('EUR', 'Easter Monday', es(1), 'None', mkt),
  rule('EUR', 'Labour Day', fx(1, 5), 'None', mkt),
  rule('EUR', 'Christmas Day', fx(25, 12), 'None', mkt),
  rule('EUR', 'Christmas Holiday', fx(26, 12), 'None', mkt),
  rule('GB', 'New Year’s Day', fx(1, 1), MON, bank),
  rule('GB', 'Good Friday', es(-2), 'None', bank),
  rule('GB', 'Easter Monday', es(1), 'None', bank),
  rule('GB', 'Early May Bank Holiday', nth(1, 1, 5), 'None', bank),
  rule('GB', 'Spring Bank Holiday', nth(-1, 1, 5), 'None', bank),
  rule('GB', 'Summer Bank Holiday', nth(-1, 1, 8), 'None', bank),
  rule('GB', 'Christmas Day', fx(25, 12), MON, bank),
  rule('GB', 'Boxing Day', fx(26, 12), MON, bank),
  rule('PTB', 'Christmas Eve', fx(24, 12), 'None', { halfDay: true, cls: 'Bank' }),
];

function holidaysSeed() {
  const out = [];
  const id = () => `H${String(out.length + 1).padStart(4, '0')}`;
  [...new Set(rules.map((r) => r.calendar))].forEach((c) =>
    [2026, 2027, 2028].forEach((y) =>
      ruleDates(rules.filter((r) => r.calendar === c), y).forEach((d) => {
        const past = d.date <= BUSINESS_DATE;
        out.push({ id: id(), calendar: c, date: d.date, name: d.name, status: past ? 'Confirmed' : d.status, cls: d.cls, halfDay: d.halfDay, ruleId: d.ruleId, source: d.status !== 'Provisional' ? 'Holiday rule' : past ? 'Federal Ministry of Interior press release' : 'Lunar estimate', declaredAt: '2025-11-17T10:00', version: 1 });
      })
    )
  );
  const add = (calendar, date, name, x = {}) => out.push({ id: id(), calendar, date, name, status: 'Confirmed', cls: 'Public', source: 'Licensed feed, November 2025', declaredAt: '2025-11-20T09:30', version: 1, ...x });
  add('CNY', '2026-01-01', 'New Year’s Day');
  add('CNY', '2026-02-17', 'Spring Festival');
  add('CNY', '2026-02-18', 'Spring Festival');
  add('CNY', '2026-02-19', 'Spring Festival');
  add('CNY', '2026-04-06', 'Qingming Festival (observed)');
  add('CNY', '2026-05-01', 'Labour Day');
  add('CNY', '2026-10-01', 'National Day');
  add('CNY', '2026-10-02', 'National Day holiday');
  add('NG-LA', '2020-10-21', 'Lagos curfew', { cls: 'Force majeure', source: 'Lagos State Government announcement, 20 Oct 2020', declaredAt: '2020-10-20T16:00' });
  add('NG-LA', '2026-11-19', 'Lagos State public holiday', { id: 'H-LAGOS', status: 'Provisional', cls: 'Declared', source: 'Lagos State draft circular', declaredAt: '2026-11-09T15:20' });
  return out;
}

const VALUE = 'After this, the value date moves to the next business day';
const cut = (id, name, scope, appliesTo, time, { from = '2024-01-01', end, timezone = L, effect = VALUE, setBy = 'Treasury', version = 1, ...x } = {}) => ({ id, name, scope, appliesTo, timezone, times: [{ from, time, end }], effect, setBy, version, ...x });
const ops = { setBy: 'Operations' };
const cutoffs = [
  cut('CUT-USD', 'USD payments', 'Currency', 'USD', '15:00', { version: 3, override: { date: '2026-12-24', time: '12:00', reason: 'Christmas Eve early close' } }),
  cut('CUT-USD-YE', 'USD payments (year-end)', 'Currency', 'USD', '13:00', { from: '2026-12-15', effectiveTo: '2027-01-05' }),
  cut('CUT-EUR', 'EUR payments', 'Currency', 'EUR', '14:00', { version: 2 }),
  cut('CUT-NGN', 'NGN (CBN RTGS)', 'Currency', 'NGN', '16:00'),
  cut('CUT-CITI', 'Citibank New York', 'Channel', 'CITIUS33', '17:00', { timezone: NY, override: { date: '2026-11-25', time: '14:00', reason: 'Day before Thanksgiving' }, effect: 'After this, Citibank values the payment on its next business day' }),
  cut('CUT-MT103', 'SWIFT MT103 outbound', 'Channel', 'SWIFT-FIN', '15:30', { ...ops, effect: 'After this, the message is sent on the next business day' }),
  cut('CUT-NEFT', 'NIBSS NEFT session 3', 'Channel', 'NIBSS-NEFT', '14:00', { ...ops, effect: 'After this, the payment goes in the next session' }),
  cut('CUT-LC', 'LC application (same day)', 'Customer', 'LC', '13:00', { ...ops, effect: 'After this, the application is handled on the next business day' }),
  cut('CUT-CBN', 'CBN FX window', 'Market window', 'CBN-FX-WINDOW', '10:00', { end: '15:00', effect: 'FX with the CBN is possible only inside the window' }),
  cut('CUT-EOD', 'EOD start', 'Operational', 'EOD', '19:00', { ...ops, override: { date: '2026-12-24', time: '14:00', reason: 'Christmas Eve early close' }, effect: 'End of Day starts; new work is held or dated forward' }),
];

const places = [
  { place: 'PTB', name: 'Premier Trust Bank, head office', calendar: 'PTB', note: '' },
  { place: 'PTB-VI', name: 'Victoria Island branch', calendar: 'PTB-VI', note: 'Counter 8:00 AM – 4:00 PM' },
  { place: 'PTB-PH', name: 'Port Harcourt branch', calendar: 'PTB-PH', note: '' },
  { place: 'CITIUS33', name: 'Citibank N.A., New York', calendar: 'CITIUS33', note: 'Nominated bank for USD LCs' },
  { place: 'DEUTDEFF', name: 'Deutsche Bank AG, Frankfurt', calendar: 'DEUTDEFF', note: 'Nominated bank for EUR LCs' },
];

const per = (id, kind, label, start, end, status, lockedAt) => ({ id, kind, label, start, end, status, ...(lockedAt ? { lockedBy: 'Ngozi Okafor', lockedAt } : {}) });
const periods = [
  per('D-1110', 'Day', '10 Nov 2026', '2026-11-10', '2026-11-10', 'Open'),
  per('D-1109', 'Day', '09 Nov 2026', '2026-11-09', '2026-11-09', 'Closed'),
  per('M-11', 'Month', 'November 2026', '2026-11-01', '2026-11-30', 'Open'),
  per('M-10', 'Month', 'October 2026', '2026-10-01', '2026-10-31', 'Closed'),
  per('M-09', 'Month', 'September 2026', '2026-09-01', '2026-09-30', 'Locked', '2026-10-09T16:40'),
  per('Q-4', 'Quarter', 'Q4 2026', '2026-10-01', '2026-12-31', 'Open'),
  per('Q-3', 'Quarter', 'Q3 2026', '2026-07-01', '2026-09-30', 'Locked', '2026-10-12T11:05'),
  per('Y-26', 'Financial year', 'FY 2026', '2026-01-01', '2026-12-31', 'Open'),
  per('Y-25', 'Financial year', 'FY 2025', '2025-01-01', '2025-12-31', 'Locked', '2026-01-29T17:30'),
];
const roll = (from, to, rolledAt, note = '') => ({ from, to, runId: `EOD-${from}-01`, rolledAt, note });
const rolls = [
  roll('2026-11-09', '2026-11-10', '2026-11-10T01:42', 'a blocking exception held the gate until 01:05 AM'),
  roll('2026-11-08', '2026-11-09', '2026-11-08T22:14'),
  roll('2026-11-07', '2026-11-08', '2026-11-07T22:10'),
  roll('2026-11-06', '2026-11-07', '2026-11-06T22:21'),
  roll('2026-11-05', '2026-11-06', '2026-11-05T22:18'),
];
const pol = (id, k, ...options) => ({ id, k, v: options[0], options, note: '' });
const policies = [
  pol('P1', 'Non-business days at EOD', 'Run daily', 'Skip to the next business day'),
  pol('P2', 'Holiday sources', 'Feed for G10 and Asia; circulars for Nigeria and West Africa', 'Circulars only', 'Feed for every calendar'),
  pol('P3', 'CBN window ending on a non-business day', 'No change (none)', 'Move to the following business day'),
  pol('P4', 'Who approves holiday declarations', 'Head of Operations or deputy; retroactive also Finance', 'Head of Operations only', 'Head of Operations and Finance for every declaration'),
  pol('P5', 'Holidays loaded ahead', '18 months minimum; 24 for long-tenor calendars', '18 for every calendar', '24 for every calendar'),
];

const ob = (kind, reference, party, date, calendar, x = {}) => ({ id: reference, kind, reference, party, date, calendar, ...x });
const UCP = { rules: 'UCP 600' };
const obligations = [
  ob('LC expiry', 'LC-2026-0418', 'Lafarge Africa Plc', '2026-11-19', 'PTB-VI', { ...UCP, amount: 'USD 2,400,000.00' }),
  ob('Collection', 'COL-2026-0127', 'Guinness Nigeria Plc', '2026-11-19', 'PTB-VI', { rules: 'URC 522', amount: 'USD 310,000.00' }),
  ob('LC expiry', 'LC-2026-0391', 'Dangote Cement Plc', '2026-11-10', 'PTB-VI', { ...UCP, amount: 'USD 5,100,000.00', processed: true }),
  ob('Loan instalment', 'LN-2025-0083', 'Nigerian Breweries Plc', '2026-11-10', 'USD+NGN', { convention: 'Following', amount: 'USD 750,000.00', processed: true }),
  ob('Rate fixing', 'FIX-2026-1110', 'NIBOR 3M', '2026-11-10', 'FMDQ', { convention: 'Preceding', processed: true }),
  ob('LC expiry', 'LC-2026-0377', 'BUA Foods Plc', '2026-11-11', 'CITIUS33', { ...UCP, amount: 'USD 1,050,000.00' }),
  ob('Loan instalment', 'LN-2025-0091', 'Seplat Energy Plc', '2026-12-28', 'USD+NGN', { convention: 'Following', amount: 'USD 1,200,000.00' }),
  ob('Standby expiry', 'SB-2026-0032', 'Julius Berger Nigeria Plc', '2026-12-28', 'PTB-VI', { rules: 'ISP98', amount: 'USD 900,000.00' }),
  ob('Scheduled run', 'EOD-2026-12-25', 'End of Day', '2026-12-25', 'PTB'),
  ob('Usance maturity', 'UB-2026-0209', 'Unilever Nigeria Plc', '2027-03-10', 'PTB-VI+USD', { convention: 'Modified following', amount: 'USD 640,000.00' }),
  ob('Repatriation due', 'RPT-2026-0077', 'Olam Nigeria Ltd', '2027-03-10', 'NG', { amount: 'USD 420,000.00' }),
  ob('Guarantee expiry', 'GT-2026-0058', 'Arbico Plc', '2027-03-10', 'PTB', { rules: 'URDG 758', amount: 'NGN 85,000,000.00' }),
  ob('LC expiry', 'LC-2027-0016', 'Flour Mills of Nigeria Plc', '2027-05-17', 'PTB-VI', { ...UCP, amount: 'EUR 1,750,000.00' }),
  ob('Standby expiry', 'SB-2026-0041', 'Oando Plc', '2027-08-20', 'PTB-VI', { rules: 'ISP98', amount: 'USD 2,000,000.00' }),
  ob('LC expiry', 'LC-2027-0102', 'PZ Cussons Nigeria Plc', '2027-08-20', 'PTB-VI', { ...UCP, amount: 'GBP 380,000.00' }),
];

// the licensed feed's November 2026 release
const f = (calendar, date, name) => ({ calendar, date, name, cls: 'Public' });
export const FEED = {
  id: 'FEED-2026-11',
  label: 'November 2026',
  loads: { CNY: '2028-12-31' },
  rows: [
    f('US', '2026-11-26', 'Thanksgiving Day'),
    f('GB', '2026-12-25', 'Christmas Day'),
    f('EUR', '2026-12-25', 'Christmas Day'),
    f('CNY', '2027-01-01', 'New Year’s Day'),
    f('CNY', '2027-02-08', 'Spring Festival'),
    f('CNY', '2027-04-05', 'Qingming Festival'),
    f('CNY', '2027-05-03', 'Labour Day holiday'),
    f('CNY', '2027-10-01', 'National Day'),
    f('CNY', '2028-01-26', 'Spring Festival'),
    f('CNY', '2028-04-04', 'Qingming Festival'),
    f('CNY', '2028-05-01', 'Labour Day'),
    f('CNY', '2028-10-02', 'National Day holiday'),
  ],
};

const ch = (id, at, codes, what, before, after, approver, reason, x = {}) => ({ id, at, calendars: codes, what, before, after, requestedBy: 'Adaeze Nwosu', approver, reason, status: 'Approved', ...x });
const changes = [
  ch('CAL-CHG-0411', '2026-11-09T15:24', ['NG-LA'], 'Confirm Lagos State public holiday, 19 Nov 2026', 'Provisional', 'Confirmed', '', 'Final Lagos circular received', { impactRef: 'IMP-2026-11-10-001', status: 'Waiting for approval', target: 'hol:H-LAGOS' }),
  ch('CAL-CHG-0410', '2026-11-09T09:05', ['USD'], 'One-day override for USD payments, 24 Dec 2026', '3:00 PM', '12:00 PM', 'Femi Adewale', 'Christmas Eve early close', { target: 'cut:CUT-USD' }),
  ch('CAL-CHG-0409', '2026-11-05T11:40', ['CITIUS33'], 'One-day override for Citibank New York, 25 Nov 2026', '5:00 PM', '2:00 PM', 'Femi Adewale', 'Day before Thanksgiving', { target: 'cut:CUT-CITI' }),
  ch('CAL-CHG-0408', '2026-10-12T11:05', [], 'Lock Q3 2026', 'Closed', 'Locked', 'Ngozi Okafor', 'Period-end review is complete', { target: 'per:Q-3' }),
  ch('CAL-CHG-0407', '2026-08-21T10:12', ['NG'], 'Confirm Eid-el-Maulud, 25 Aug 2026', 'Provisional', 'Confirmed', 'Femi Adewale', 'Federal Ministry of Interior press release', { impactRef: 'IMP-2026-08-21-001' }),
];

export const seedState = (user) => ({
  user,
  businessDate: BUSINESS_DATE,
  snapshot: { version: '2026.11.09-2', publishedAt: '2026-11-09T09:05' },
  calendars,
  rules,
  holidays: holidaysSeed(),
  cutoffs,
  places,
  periods,
  rolls,
  policies,
  obligations,
  changes,
  impacts: 1, // IMP-…-001 is the Lagos request's
  requests: [
    {
      reference: 'CAL-CHG-0411',
      kind: 'confirm',
      label: 'Confirm Lagos State public holiday, 19 Nov 2026',
      calendars: ['NG-LA'],
      target: 'hol:H-LAGOS',
      queue: 'Calendar approval queue',
      requestedBy: 'Adaeze Nwosu',
      at: '2026-11-09T15:24',
      reason: 'Final Lagos circular received',
      impactRef: 'IMP-2026-11-10-001',
      status: 'Waiting for approval',
      lines: [
        ['Holiday', 'Lagos State public holiday'],
        ['Calendar', 'NG-LA'],
        ['Date', '19 Nov 2026'],
        ['Status', 'Confirmed', 'Provisional'],
        ['Source', 'Lagos State Government circular, 9 Nov 2026', 'Lagos State draft circular'],
      ],
      impact: { codes: ['NG-LA'], date: '2026-11-19', cls: 'Declared' },
      data: { id: 'H-LAGOS', date: '2026-11-19', name: 'Lagos State public holiday', source: 'Lagos State Government circular, 9 Nov 2026' },
    },
  ],
});
