// Configuration › Products › Charges: fees, charges, commissions and taxes
import { Receipt } from 'lucide-react';
import { addBusinessDays, addDays, addMonths, daysBetween, rollDate, tenorDays } from '../dealMath.js';
import { CHARGES_BASE, configOf, createProductStore, f, fillPolicy, isBlank, isLive, lk, money, nextId, num, refStatus, round, seeded, show, today } from './core.js';
import { BUSINESS_DAYS, CP_TYPES, DAY_COUNTS, LK_CCY, LK_CPTY, LK_ENTITY, LK_TEMPLATE, TEMPLATES, calendarOf, cpShort, template, wholeError } from './refs.js';
import { fxStore, workday } from './fx.js';
import { mmStore } from './mm.js';
import { repoStore } from './repo.js';
import { debtProductStore } from './debt.js';

/* ---------- references ---------- */
const R = (id, name, o = {}) => ({ id, name, status: 'Active', ...o });
export const PARTIES = [
  R('CPTY_BROKER_A', 'Broker A', { role: 'Broker', residency: 'Resident', payee: 'Company', tin: 'Yes', vat: true }),
  R('CPTY_BROKER_B', 'Broker B', { role: 'Broker', residency: 'Resident', payee: 'Company', tin: 'No', vat: true }),
  R('AGENT_D', 'Agent D', { role: 'Introducer', residency: 'Resident', payee: 'Individual', tin: 'Yes', vat: false }),
  R('CUSTODIAN_01', 'Custodian 01', { role: 'Custodian', residency: 'Resident', payee: 'Company', tin: 'Yes', vat: true }),
  R('SETTLE_AGENT_01', 'Settlement agent 01', { role: 'Settlement agent', residency: 'Resident', payee: 'Company', tin: 'Yes', vat: true }),
  R('TAX_AUTH_01', 'Tax authority 01', { role: 'Tax authority', residency: 'Resident', payee: 'Government', tin: 'Yes', vat: false }),
  R('RM_SALES_01', 'Sales team 01', { role: 'Sales team', residency: 'Resident', payee: 'Internal', tin: 'Yes', vat: false }),
];
export const AGREEMENTS = [R('BRK-2026-0007', 'Brokerage agreement, Broker A', { party: 'CPTY_BROKER_A' }), R('AGT-2026-0003', 'Introducer agreement, Agent D', { party: 'AGENT_D' }), R('BRK-2025-0011', 'Brokerage agreement, Broker B', { party: 'CPTY_BROKER_B', status: 'Expired' })];
export const AUTHORITIES = [R('TAX_AUTH_01', 'Federal Inland Revenue Service'), R('TAX_AUTH_02', 'Lagos State Internal Revenue Service')];
const party = (id) => PARTIES.find((p) => p.id === id);
const LK_PARTY = lk('Counterparty', () => PARTIES, { columns: [{ key: 'id', header: 'Party' }, { key: 'name', header: 'Name' }, { key: 'role', header: 'Role' }] });
const LK_BENEFICIARY = PARTIES.filter((p) => ['Broker', 'Introducer', 'Sales team'].includes(p.role)).map((p) => ({ value: p.id, label: `${p.id} ${p.name}` }));
const LK_AGREE = lk('Agreement Reference', () => AGREEMENTS);
const LK_AUTH = lk('Tax Authority', () => AUTHORITIES);
// any product in Configuration › Products
export const allProducts = () => [...fxStore.getAll().map((r) => ['FX', r]), ...mmStore.getAll().map((r) => ['Money Market', r]), ...repoStore.getAll().map((r) => ['Repo', r]), ...debtProductStore.getAll().map((r) => ['Debt', r])].map(([family, r]) => ({ id: r.v.code, name: r.v.name, family, status: r.status }));
const LK_PRODUCT = lk('Products', allProducts, { columns: [{ key: 'id', header: 'Product' }, { key: 'name', header: 'Name' }, { key: 'family', header: 'Page' }], filters: [{ key: 'family', label: 'Page', get: (p) => p.family }] });
const LK_TAX = lk('Linked Taxes', () => chargeStore.getAll().filter((r) => r.v.ruleType === 'Tax').map((r) => ({ id: r.v.chargeType, name: r.v.name, status: r.status })));
const LK_CHARGE_TYPES = lk('Charge Types', () => [...new Map(chargeStore.getAll().filter((r) => r.v.ruleType !== 'Tax').map((r) => [r.v.chargeType, { id: r.v.chargeType, name: r.v.name, status: r.status }])).values()]);

const PREFIX = { Fee: 'FEE-', Charge: 'CHG-', Commission: 'COM-', Tax: 'TAX-' };
const START = { Fee: 301, Charge: 201, Commission: 101, Tax: 401 };
const TRIGGERS = { Fee: ['Deal booked', 'Deal settled', 'Coupon received', 'Every accrual period', 'Deal matured'], Charge: ['Deal booked', 'Deal settled', 'Payment sent', 'Deal cancelled', 'Deal ended early'], Commission: ['Deal booked', 'Deal settled', 'Deal matured'], Tax: ['With its parent charge'] };
const CALCS = ['Flat amount', 'Rate on base', 'Per unit', 'Slab', 'Volume band', 'Accrual', 'Percentage of another charge', 'Percentage of interest', 'Manual'];
const BASES = ['Principal', 'Nominal', 'Market value', 'Interest or coupon amount', 'Cash flow amount', 'Parent charge'];
// the bases each family of products publishes
const PUBLISHES = { FX: ['Principal', 'Cash flow amount', 'Parent charge'], 'Money Market': ['Principal', 'Interest or coupon amount', 'Cash flow amount', 'Parent charge'], Repo: ['Principal', 'Market value', 'Interest or coupon amount', 'Cash flow amount', 'Parent charge'], Debt: ['Nominal', 'Market value', 'Interest or coupon amount', 'Cash flow amount', 'Parent charge'] };
const tax = (v) => v.ruleType === 'Tax';
const com = (v) => v.ruleType === 'Commission';
const is = (...c) => (v) => c.includes(v.calc);
const banded = is('Slab', 'Volume band');
const naBut = (test, why) => (v) => (test(v) ? null : `n/a: ${why}`);

export const chargeDef = {
  key: 'charge',
  base: CHARGES_BASE,
  title: 'Charges',
  one: 'Charge',
  icon: Receipt,
  flow: 'summary',
  retire: 'Retire',
  policyNew: ['rounding', 'frequency', 'anchor', 'lag', 'lagUnit', 'ccyRule', 'calendar', 'bdc', 'treatment', 'price', 'waiveFree', 'tolerance'],
  policy: {
    calc: 'Manual',
    rounding: 'Half-up',
    frequency: 'One-off',
    anchor: 'Trade date',
    lag: '0',
    lagUnit: 'Business days',
    ccyRule: 'Deal currency',
    calendar: 'Deal currency calendar',
    bdc: 'Modified Following',
    dayCount: 'ACT/365 Fixed',
    accrualStart: 'Deal start',
    accrualEnd: 'Maturity',
    treatment: 'Own transfer',
    price: 'Gross',
    nature: (v) => ({ Commission: 'Transaction cost', Fee: 'Service fee now', Charge: 'Service fee now', Tax: 'Tax pass-through' })[v.ruleType],
    payTiming: 'With deal settlement',
    waiveFree: '25',
    tolerance: '10',
  },
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Charge',
          fields: [
            f.sel('ruleType', 'Rule Type', ['Fee', 'Charge', 'Commission', 'Tax'], { req: true, disabled: (v) => v._approved, info: 'The kind of amount this definition raises: a fee or charge for a service, a commission paid to a broker or introducer, or a tax on another charge. It decides which trigger events, tabs and accounting nature the form offers. It is locked once the definition is approved, so a different kind needs a new definition.' }),
            f.text('chargeType', 'Charge Type', { req: true, info: 'The short code that names this charge across Egora, such as ARRANGEMENT or BROKERAGE. Deals, simulations, linked taxes and parent charges refer to it, and several definitions can share one code with different precedence. Use capital letters, digits and underscores only.' }),
            f.text('name', 'Charge Name', { req: true }),
            f.radio('direction', 'Direction', ['We receive', 'We pay'], { req: true }),
            f.sel('role', 'Party Role', (v) => (tax(v) ? ['Tax authority'] : ['Counterparty', 'Broker', 'Introducer', 'Custodian', 'Settlement agent']), { req: true }),
            f.sel('trigger', 'Trigger Event', (v) => TRIGGERS[v.ruleType], { req: true, info: 'The deal event that makes this charge fall due, such as the deal being booked, settled or matured. When that event happens on a deal of a listed product, the charge engine works out the amount and adds it to the deal. A tax has no event of its own: it is raised together with the charge it is linked to.' }),
            f.sel('mode', 'Application Mode', ['Automatic', 'Dealer’s choice'], { req: true }),
            f.looks('products', 'Products', LK_PRODUCT, { req: true, info: 'The products whose deals this charge applies to. Any FX, Money Market, Repo or Debt product set up in Configuration › Products can be chosen. Deals booked on a product that is not listed here never pick up this charge.' }),
            f.look('entity', 'Legal Entity', LK_ENTITY),
            f.look('ccy', 'Currency', LK_CCY),
            f.look('cpty', 'Counterparty', LK_PARTY),
            f.look('agreement', 'Agreement Reference', LK_AGREE, { info: 'The signed brokerage or introducer agreement behind special terms with a named counterparty. It must be given whenever a Counterparty is chosen, so agreed pricing always traces back to a contract. Only an active agreement can be used; an expired one blocks the definition.' }),
            f.num('precedence', 'Precedence', { req: true, info: 'Decides which definition wins when more than one of the same Charge Type matches a deal. The engine keeps the one with the lowest number, so give agreed or special pricing a lower number than the standard rate. Enter a whole number from 1 to 999; two definitions that match the same deals cannot share a number.' }),
            f.date('from', 'Effective From', { req: true }),
            f.date('to', 'Effective To'),
          ],
        },
      ],
    },
    {
      id: 'calculation',
      label: 'Calculation',
      when: (v) => !tax(v),
      sections: [
        {
          title: 'Calculation',
          fields: [
            f.sel('calc', 'Calculator', CALCS),
            f.sel('baseOn', 'Calculate On', BASES, { na: naBut(is('Rate on base', 'Slab', 'Volume band', 'Accrual'), 'not used by this calculator'), info: 'The deal amount the rate or bands are applied to, such as principal, nominal, market value or interest. The charge engine reads that amount from each deal to work out the charge. Every product listed must carry this amount; an FX product, for example, has no interest or coupon amount, so that choice is rejected.' }),
            f.num('rate', 'Rate', { na: naBut(is('Rate on base', 'Accrual', 'Percentage of another charge', 'Percentage of interest', 'Per unit'), 'not used by this calculator') }),
            f.sel('rateUnit', 'Rate Unit', ['% of base', 'bps of base'], { na: naBut(is('Rate on base', 'Accrual', 'Percentage of another charge', 'Percentage of interest'), 'not used by this calculator') }),
            f.num('flat', 'Flat Amount', { na: naBut(is('Flat amount'), 'not a flat amount') }),
            f.sel('dayCount', 'Day-count Basis', DAY_COUNTS, { na: naBut(is('Accrual'), 'not an accrual') }),
            f.looks('parents', 'Parent Charge Types', LK_CHARGE_TYPES, { na: naBut(is('Percentage of another charge'), 'no parent charge'), info: 'The other charges this one is worked out from when the calculator is Percentage of another charge. The engine first calculates those parent charges on the deal, then applies this rate to their total. A charge cannot point back to itself, directly or through its parents, as the calculation would never end.' }),
            f.num('min', 'Minimum'),
            f.num('max', 'Maximum', { info: 'The highest amount this charge can come to on one deal. If the calculated amount is above it, the engine cuts it down to this cap and shows that in the calculation. Leave it blank for no cap; when filled it must not be below the Minimum.' }),
            f.sel('rounding', 'Rounding', ['Half-up', 'Down', 'Up']),
          ],
        },
        { title: 'Bands', fields: [f.rows('bands', 'Bands', [{ type: 'num', key: 'from', label: 'From' }, { type: 'num', key: 'to', label: 'To' }, { type: 'num', key: 'rate', label: 'Rate (%)' }], { when: banded, info: 'The amount ranges and the rate for each, used by the Slab and Volume band calculators. The engine places the deal amount against these bands to work out the charge, for example 0.02% up to 100 million and a lower rate above. Each band must start where the one before ends, with no overlap or gap; leave the last To blank for no upper limit.' })] },
      ],
    },
    {
      id: 'dates',
      label: 'Dates',
      sections: [
        {
          title: 'Dates',
          fields: [
            f.sel('frequency', 'Frequency', ['One-off', 'Monthly', 'Quarterly', 'Yearly']),
            f.sel('ccyRule', 'Currency Rule', ['Deal currency', 'Fixed currency'], { info: 'The currency the charge is worked out and collected in: the deal’s own currency, or one fixed currency such as NGN. With a fixed currency the amount is converted and collected on its own. A charge included in the deal’s settlement must be in the deal currency, so a fixed currency is not allowed then.' }),
            f.look('fixedCcy', 'Fixed Currency', LK_CCY, { na: naBut((v) => v.ccyRule === 'Fixed currency', 'deal currency') }),
            f.sel('anchor', 'Anchor Date', ['Trade date', 'Start date', 'Settlement date', 'Maturity date']),
            f.num('lag', 'Lag', { info: 'How long after the Anchor Date the charge falls due for payment. Egora counts this many days in the Lag Unit, then moves the date off holidays using the business day convention and calendar. Enter 0 for the same day, up to 365.' }),
            f.sel('lagUnit', 'Lag Unit', ['Business days', 'Calendar days']),
            f.sel('bdc', 'Business Day Convention', BUSINESS_DAYS),
            f.sel('calendar', 'Calendar', ['Deal currency calendar', 'NGN calendar']),
            f.sel('accrualStart', 'Accrual Start', ['Deal start', 'Trade date'], { na: naBut((v) => v.frequency && v.frequency !== 'One-off', 'one-off') }),
            f.sel('accrualEnd', 'Accrual End', ['Maturity', 'Deal end'], { na: naBut((v) => v.frequency && v.frequency !== 'One-off', 'one-off') }),
          ],
        },
      ],
    },
    {
      id: 'treatment',
      label: 'Treatment and Accounting',
      sections: [
        {
          title: 'Treatment',
          fields: [
            f.sel('treatment', 'Settlement Treatment', ['Own transfer', 'Include in settlement', 'No cash']),
            f.sel('price', 'Price Treatment', ['Gross', 'Net'], { info: 'Gross shows the charge as a separate amount next to the deal; Net takes it into the deal amount that actually settles. It decides how the charge appears in settlement and on the customer’s advice. A charge included in the deal’s settlement must be Net; a tax is the only exception.' }),
            f.sel('nature', 'Accounting Nature', ['Transaction cost', 'Service fee now', 'Service fee over time', 'Tax pass-through']),
            f.look('actTemplate', 'Accounting Template', LK_TEMPLATE('charge'), { info: 'The accounting template that turns this charge into ledger entries, telling the posting engine which income, expense or tax accounts to debit and credit. Every amount this definition raises on a deal is posted with it. Only an active template can be used; an inactive one blocks the definition.' }),
            f.looks('taxes', 'Linked Taxes', LK_TAX, { na: (v) => (tax(v) ? 'n/a: a tax' : null) }),
            f.tick('waivable', 'Waivable'),
            f.num('waiveFree', 'Waive Without Approval (%)', { na: naBut((v) => v.waivable, 'not waivable') }),
            f.tick('override', 'Allow Override on Deal'),
            f.num('tolerance', 'Override Tolerance (%)', { na: naBut((v) => v.override, 'no override') }),
            f.tick('disclose', 'Disclose to Client'),
          ],
        },
      ],
    },
    {
      id: 'sharing',
      label: 'Commission Sharing',
      when: com,
      sections: [
        { title: 'Sharing', fields: [f.sel('payTiming', 'Payment Timing', ['With deal settlement', 'Monthly in arrears', 'At maturity']), f.tick('clawback', 'Clawback on Early End'), f.num('payoutLimit', 'Payout Approval Threshold')] },
        { title: 'Beneficiaries', fields: [f.rows('shares', 'Beneficiaries', [{ type: 'sel', key: 'who', label: 'Beneficiary', options: LK_BENEFICIARY }, { type: 'sel', key: 'paid', label: 'Paid As', options: ['Cash', 'Sales credit'] }, { type: 'num', key: 'share', label: 'Share %' }, { type: 'sel', key: 'tax', label: 'Tax', options: () => [{ value: '', label: 'None' }, 'WHT_COMM'] }], { info: 'Who receives this commission and the part each one gets, paid in cash or as sales credit, with any withholding tax on their share. When the commission is raised on a deal, Egora splits it across these rows. The shares must add up to exactly 100%.' })] },
      ],
    },
    {
      id: 'tax',
      label: 'Tax',
      when: tax,
      sections: [
        {
          title: 'Tax',
          fields: [
            f.sel('taxType', 'Tax Type', ['VAT', 'Withholding tax', 'Stamp duty']),
            f.look('authority', 'Tax Authority', LK_AUTH),
            f.text('legal', 'Legal Reference'),
            f.looks('taxed', 'Taxed Charge Types', LK_CHARGE_TYPES),
            f.sel('taxTreat', 'Tax Treatment', ['Add', 'Withhold']),
            f.sel('final', 'Final or Creditable', ['Final', 'Creditable']),
            f.sel('remit', 'Remittance Frequency', ['Monthly', 'Quarterly']),
            f.num('dueDay', 'Due Day', { info: 'The day of the month by which tax collected under this definition must be paid over to the tax authority. Egora uses it with the Remittance Frequency to set each remittance due date. Choose a day from 1 to 28 so that it exists in every month.' }),
            f.tick('creditNote', 'Credit Note'),
          ],
        },
        { title: 'Rates', fields: [f.rows('rates', 'Rate by Payee', [{ type: 'sel', key: 'residency', label: 'Residency', options: ['Resident', 'Non-resident'] }, { type: 'sel', key: 'payee', label: 'Payee Type', options: ['Any', 'Company', 'Individual'] }, { type: 'sel', key: 'tin', label: 'TIN', options: ['Any', 'Yes', 'No'] }, { type: 'num', key: 'rate', label: 'Rate %' }]), f.rows('exempt', 'Exemptions', [{ type: 'sel', key: 'payee', label: 'Payee Type', options: ['Government', 'Company', 'Individual', 'Internal'] }, { type: 'text', key: 'reason', label: 'Reason' }])] },
      ],
    },
  ],
  blank: () => fillPolicy(chargeDef, { ruleType: 'Fee', chargeType: '', name: '', direction: 'We receive', role: 'Counterparty', trigger: 'Deal booked', mode: 'Automatic', products: [], entity: '', ccy: '', cpty: '', agreement: '', precedence: '50', from: today(), to: '', calc: '', baseOn: '', rate: '', rateUnit: '', flat: '', dayCount: '', parents: [], bands: [], min: '', max: '', rounding: '', frequency: '', ccyRule: '', fixedCcy: '', anchor: '', lag: '', lagUnit: '', bdc: '', calendar: '', accrualStart: '', accrualEnd: '', treatment: '', price: '', nature: '', actTemplate: '', taxes: [], waivable: true, waiveFree: '', override: true, tolerance: '', disclose: false, payTiming: '', shares: [], clawback: false, payoutLimit: '', taxType: '', authority: '', legal: '', taxed: [], taxTreat: '', final: '', rates: [], exempt: [], remit: '', dueDay: '', creditNote: false }, chargeDef.policyNew),
  sample: () => ({ chargeType: 'ARRANGEMENT', name: 'Arrangement fee', products: ['MM_LND_TERM_CORP'], calc: 'Rate on base', baseOn: 'Principal', rate: '0.25', rateUnit: '% of base', min: '50,000.00', max: '5,000,000.00', actTemplate: 'ACT_CHG_01', taxes: ['VAT'], disclose: true }),
  onChange(key, val, v) {
    const p = {};
    if (key === 'ruleType') {
      p.trigger = TRIGGERS[val][0];
      p.nature = '';
      if (val === 'Tax') Object.assign(p, { role: 'Tax authority', calc: '', baseOn: '', rate: '', rateUnit: '', flat: '', parents: [], bands: [], min: '', max: '', taxes: [], shares: [] });
      else if (v.role === 'Tax authority') p.role = val === 'Commission' ? 'Broker' : 'Counterparty';
      if (val !== 'Commission') p.shares = [];
      else if (isBlank(v.shares)) Object.assign(p, { shares: [{ who: '', paid: 'Cash', share: '100', tax: '' }], payTiming: v.payTiming || 'With deal settlement', role: 'Broker', direction: 'We pay' });
    }
    if (key === 'calc' && ['Slab', 'Volume band'].includes(val) && isBlank(v.bands)) p.bands = [{ from: '0', to: '', rate: '' }];
    if (key === 'calc' && val === 'Percentage of interest') p.baseOn = '';
    if (key === 'cpty' && !val) p.agreement = '';
    return p;
  },
  validate(v, rec) {
    const e = {};
    if (v.chargeType && !/^[A-Z0-9_]+$/.test(v.chargeType)) e.chargeType = 'Charge Type must be capitals, digits or underscore (CHC-001)';
    const pr = num(v.precedence);
    if (v.precedence && (pr == null || pr < 1 || pr > 999 || !Number.isInteger(pr))) e.precedence = 'Precedence 1 to 999';
    else if (precedenceClash(v, rec?.id)) e.precedence = 'Same precedence and overlapping conditions (CHC-002)';
    if (v.to && v.from && v.to <= v.from) e.to = 'Effective To after Effective From (CHC-003)';
    if (v.trigger && !TRIGGERS[v.ruleType].includes(v.trigger)) e.trigger = 'Trigger event not allowed for this rule type (CHC-004)';
    if (!isBlank(v.min) && !isBlank(v.max) && num(v.max) < num(v.min)) e.max = 'Maximum is below minimum (CHC-005)';
    if (v.calc && banded(v)) {
      const b = [...(v.bands ?? [])].sort((x, y) => num(x.from) - num(y.from));
      if (!b.length || b.some((x) => isBlank(x.rate) || isBlank(x.from)) || b.some((x, i) => i && num(x.from) !== num(b[i - 1].to))) e.bands = 'Bands overlap or leave a gap (CHC-006)';
    }
    if ((v.parents ?? []).includes(v.chargeType) || (v.parents ?? []).some((p) => chargeStore.getAll().some((r) => r.v.chargeType === p && (r.v.parents ?? []).includes(v.chargeType)))) e.parents = 'Parent charges form a circular link (CHC-007)';
    if (v.treatment === 'Include in settlement' && v.ccyRule === 'Fixed currency') e.ccyRule = 'Included in settlement cannot use a fixed currency (CHC-008)';
    if (v.treatment === 'Include in settlement' && v.price !== 'Net' && !tax(v)) e.price = 'Included in settlement needs net price, except tax (CHC-009)';
    if (com(v)) {
      const total = round((v.shares ?? []).reduce((s, x) => s + (num(x.share) ?? 0), 0));
      if ((v.shares ?? []).some((x) => !x.who) || total !== 100) e.shares = 'Commission shares must total 100.00% (CHC-010)';
    }
    if (v.actTemplate && refStatus(TEMPLATES, v.actTemplate) !== 'Active') e.actTemplate = 'Template inactive (CHC-011)';
    if (v.cpty && !v.agreement) e.agreement = 'Agreement reference required for a named counterparty (CHC-015)';
    else if (v.agreement && refStatus(AGREEMENTS, v.agreement) !== 'Active') e.agreement = 'Agreement is not active';
    if (v.baseOn && !chargeDef.tabs[1].sections[0].fields[1].na(v)) {
      const bad = (v.products ?? []).find((code) => {
        const p = allProducts().find((x) => x.id === code);
        return p && !PUBLISHES[p.family].includes(v.baseOn);
      });
      if (bad) e.baseOn = `${bad} does not publish ${v.baseOn} (CHD-007)`;
    }
    e.lag = wholeError(v.lag, 0, 365, 'Lag 0 to 365');
    if (tax(v)) {
      e.dueDay = wholeError(v.dueDay, 1, 28, 'Due day 1 to 28');
      if ((v.rates ?? []).some((r) => num(r.rate) == null || num(r.rate) < 0 || num(r.rate) > 100)) e.rates = 'Rate 0 to 100 on every row';
    }
    return e;
  },
  list: {
    title: 'Charge Catalogue',
    search: (r) => `${r.id} ${r.v.chargeType} ${r.v.name}`,
    columns: [
      { header: 'Definition', get: (r) => r.id, strong: true },
      { header: 'Charge Type', get: (r) => r.v.chargeType, mono: true },
      { header: 'Name', get: (r) => r.v.name, wrap: true },
      { header: 'Rule Type', get: (r) => r.v.ruleType },
      { header: 'Direction', get: (r) => r.v.direction },
      { header: 'Trigger', get: (r) => r.v.trigger },
      { header: 'Products', get: (r) => (r.v.products.length > 1 ? `${r.v.products[0]} +${r.v.products.length - 1}` : r.v.products[0]), wrap: true },
      { header: 'Counterparty', get: (r) => r.v.cpty },
      { header: 'Precedence', get: (r) => r.v.precedence },
      { header: 'Version', get: (r) => `v${r.version}` },
    ],
    filters: [
      { key: 'ruleType', label: 'Rule Type', get: (r) => r.v.ruleType },
      { key: 'direction', label: 'Direction', get: (r) => r.v.direction },
    ],
  },
  hero: (r) => ({ tag: r.id, title: r.v.name, subtitle: `${r.v.ruleType} · ${r.v.chargeType} · ${r.v.direction}` }),
  facts: (r) => [['Products', r.v.products.length], ['Effective from', r.v.from, 'date'], ['Version', `v${r.version} · precedence ${r.v.precedence}`], ['Last updated', r.updatedAt, 'date']],
  retireMsg: (r) => `${r.id} will no longer apply to new deals.`,
  signs: (v) => [tax(v) ? 'Tax' : 'Finance'],
  engine: (v) => `${v.ruleType}${v.calc ? ` · ${v.calc}` : tax(v) ? '' : ' · Manual'}`,
  refs: (v) => [
    ...v.products.map((p) => ({ name: `Product ${p}`, status: allProducts().find((x) => x.id === p)?.status ?? 'Missing' })),
    ...(v.cpty ? [{ name: `Counterparty ${v.cpty}`, status: refStatus(PARTIES, v.cpty) }] : []),
    ...(v.agreement ? [{ name: `Agreement ${v.agreement}`, status: refStatus(AGREEMENTS, v.agreement) }] : []),
    ...(v.actTemplate ? [{ name: `Accounting template ${v.actTemplate}`, status: template(v.actTemplate)?.status ?? 'Missing' }] : []),
    ...(v.taxes ?? []).map((t) => ({ name: `Linked tax ${t}`, status: chargeStore.getAll().find((r) => r.v.chargeType === t && isLive(r)) ? 'Active' : 'Missing' })),
    ...(v.authority ? [{ name: `Tax authority ${v.authority}`, status: refStatus(AUTHORITIES, v.authority) }] : []),
  ],
  readiness: (v, rec) => [precedenceClash(v, rec.id) ? { text: 'Precedence clash: same type, precedence and conditions (CHC-002)', ok: false } : { text: 'No precedence clash', ok: true }],
  submitCode: 'CHC-012',
  task: { subject: 'Charge', from: (v) => (tax(v) ? 'Tax Officer' : 'Charge Administrator') },
};

function precedenceClash(v, id) {
  const hit = (a, b) => isBlank(a) || isBlank(b) || a === b;
  return chargeStore.getAll().some((r) => r.id !== id && ['Active', 'Pending approval'].includes(r.status) && r.v.chargeType === v.chargeType && String(r.v.precedence) === String(v.precedence) && r.v.products.some((p) => (v.products ?? []).includes(p)) && hit(r.v.cpty, v.cpty) && hit(r.v.ccy, v.ccy) && hit(r.v.entity, v.entity) && (!r.v.to || r.v.to >= v.from) && (!v.to || v.to >= r.v.from));
}

/* ---------- simulation: the engine's steps with every live definition ---------- */
const d8 = (iso) => show({ type: 'date', key: 'x' }, {}, iso);
const maturityOf = (d) => (d.start && d.tenor ? rollDate(addDays(d.start, tenorDays(d.tenor))) : '');
const interestOf = (d) => round(((num(d.principal) ?? 0) * ((num(d.rate) ?? 0) / 100) * (d.start && d.tenor ? daysBetween(d.start, maturityOf(d)) : 0)) / 365);
const monthEnd = (iso) => {
  const x = new Date(`${iso.slice(0, 7)}-01T12:00:00`);
  x.setMonth(x.getMonth() + 1);
  x.setDate(0);
  while ([0, 6].includes(x.getDay())) x.setDate(x.getDate() - 1);
  return x.toISOString().slice(0, 10);
};
const roundBy = (v, n) => (v.rounding === 'Down' ? Math.floor(n * 100) / 100 : v.rounding === 'Up' ? Math.ceil(n * 100) / 100 : round(n));
function amountOf(v, d, done) {
  const principal = num(d.principal) ?? 0;
  const interest = interestOf(d);
  const days = d.start && d.tenor ? daysBetween(d.start, maturityOf(d)) : 0;
  const base = v.baseOn === 'Interest or coupon amount' ? interest : v.baseOn === 'Parent charge' ? 0 : principal;
  const unit = v.rateUnit === 'bps of base' ? 10000 : 100;
  const r = num(v.rate) ?? 0;
  let n = 0;
  let how = '';
  if (v.calc === 'Flat amount') [n, how] = [num(v.flat) ?? 0, 'Flat amount'];
  else if (v.calc === 'Rate on base') [n, how] = [(base * r) / unit, `${money(base)} × ${r}${unit === 100 ? '%' : ' bps'}`];
  else if (v.calc === 'Percentage of interest') [n, how] = [(interest * r) / unit, `Interest ${money(interest)} × ${r}${unit === 100 ? '%' : ' bps'}`];
  else if (v.calc === 'Percentage of another charge') {
    const p = done.filter((x) => v.parents.includes(x.type)).reduce((s, x) => s + x.amount, 0);
    [n, how] = [(p * r) / unit, `${v.parents.join(', ')} ${money(p)} × ${r}%`];
  } else if (v.calc === 'Per unit') [n, how] = [(base / 1000) * r, `${money(base / 1000)} units × ${r}`];
  else if (v.calc === 'Accrual') {
    const dpb = v.dayCount === 'ACT/360' || v.dayCount === '30/360' ? 360 : 365;
    // one accrual month: the deal's own days when it is a month or less, otherwise its first month
    const span = v.frequency === 'Monthly' ? (tenorDays(d.tenor) <= 31 ? tenorDays(d.tenor) : daysBetween(d.start, addMonths(d.start, 1))) : days;
    [n, how] = [((base * r) / unit) * (span / dpb), `${money(base)} × ${r}% × ${span} ÷ ${dpb}`];
  } else if (v.calc === 'Slab') {
    const parts = v.bands.map((b) => {
      const lo = num(b.from) ?? 0;
      const hi = isBlank(b.to) ? Infinity : num(b.to);
      return base > lo ? ((Math.min(base, hi) - lo) * num(b.rate)) / 100 : 0;
    });
    [n, how] = [parts.reduce((a, b) => a + b, 0), parts.filter((x) => x).map((x) => money(x)).join(' + ')];
  } else if (v.calc === 'Volume band') {
    const b = v.bands.find((x) => base >= (num(x.from) ?? 0) && (isBlank(x.to) || base < num(x.to)));
    [n, how] = [(base * (num(b?.rate) ?? 0)) / 100, `${money(base)} × ${b?.rate ?? 0}%`];
  } else return { n: null, how: 'The dealer keys the amount' };
  if (!isBlank(v.min) && n < num(v.min)) [n, how] = [num(v.min), `${how}, raised to the minimum`];
  if (!isBlank(v.max) && n > num(v.max)) [n, how] = [num(v.max), `${how}, cut to the maximum`];
  return { n: roundBy(v, n), how };
}
function dateOf(v, d) {
  const anchor = { 'Trade date': d.tradeDate, 'Start date': d.start, 'Settlement date': d.start, 'Maturity date': maturityOf(d) }[v.anchor || 'Trade date'];
  const lag = num(v.lag) ?? 0;
  if (!anchor) return '';
  return v.lagUnit === 'Calendar days' ? rollDate(addDays(anchor, lag)) : addBusinessDays(anchor, lag);
}
const payeeRate = (t, p) => {
  if (!p || (t.exempt ?? []).some((x) => x.payee === p.payee)) return 0;
  const fit = (r) => r.residency === p.residency && (r.payee === 'Any' || r.payee === p.payee) && (r.tin === 'Any' || r.tin === p.tin);
  return num(t.rates.find(fit)?.rate) ?? 0;
};
const dueDate = (t, iso) => `${addMonths(`${iso.slice(0, 7)}-01`, 1).slice(0, 8)}${String(t.dueDay || 21).padStart(2, '0')}`;
const famOf = (code) => allProducts().find((p) => p.id === code)?.family;
chargeDef.sim = {
  sections: [
    { title: 'Sample deal', fields: [f.look('product', 'Product', null, { req: true, lookupName: 'product' }), f.look('ccy', 'Currency', LK_CCY, { req: true }), f.num('principal', 'Principal', { req: true }), f.num('rate', 'Rate (%)'), f.ro('interest', 'Interest', (d) => money(interestOf(d))), f.num('coupon', 'Coupon Rate (%)')] },
    { title: 'Dates and parties', fields: [f.date('tradeDate', 'Trade Date', { req: true }), f.date('start', 'Start Date', { req: true }), f.sel('tenor', 'Tenor', ['1 day', '7 days', '30 days', '31 days', '60 days', '90 days', '180 days', '365 days'], { req: true }), f.look('broker', 'Broker', null, { lookupName: 'broker' }), f.look('introducer', 'Introducer', null, { lookupName: 'introducer' })] },
  ],
  lookups: { product: LK_PRODUCT, broker: lk('Broker', () => PARTIES.filter((p) => p.role === 'Broker')), introducer: lk('Introducer', () => PARTIES.filter((p) => p.role === 'Introducer')) },
  sample(v) {
    const product = v.products[0] ?? 'MM_PLC_FIXED_INTERBANK';
    const debt = famOf(product) === 'Debt';
    return { product, ccy: 'NGN', principal: debt ? '80,000,000.00' : '500,000,000.00', tradeDate: '2026-11-04', start: '2026-11-04', tenor: debt ? '31 days' : '90 days', rate: debt ? '' : '18.50', coupon: debt ? '15.45' : '', broker: v.role === 'Broker' ? v.cpty || 'CPTY_BROKER_B' : '', introducer: v.role === 'Introducer' ? v.cpty || 'AGENT_D' : '' };
  },
  describe: (d) => `${d.product} ${d.ccy} ${d.principal}${d.rate ? ` at ${d.rate}%` : ''} for ${d.tenor}${d.broker ? ` via ${cpShort(d.broker)}` : ''}`,
  run(v, d, rec) {
    const checks = [];
    const c = (stage, ok, text, code, advice, warn) => checks.push({ stage, result: ok ? 'pass' : warn ? 'warn' : 'fail', text, code, advice });
    // every live definition, the one tested with its saved settings
    const defs = chargeStore.getAll().filter((r) => isLive(r) || r.id === rec.id).map((r) => ({ id: r.id, v: r.id === rec.id ? v : r.v }));
    const roleParty = (x) => ({ Broker: d.broker, Introducer: d.introducer })[x.role];
    const matches = (x) => {
      if (tax(x) || !x.products.includes(d.product) || x.from > d.tradeDate || (x.to && x.to < d.tradeDate) || (x.ccy && x.ccy !== d.ccy)) return false;
      if (['Deal cancelled', 'Deal ended early'].includes(x.trigger) && x !== v) return false;
      if (['Broker', 'Introducer'].includes(x.role) && !roleParty(x)) return false;
      return !x.cpty || x.cpty === roleParty(x);
    };
    c('Product', v.products.includes(d.product) || tax(v), v.products.includes(d.product) || tax(v) ? 'The product is on the definition' : `${d.product} is not on the definition`, null, 'Pick one of the definition’s products.');
    c('Product', v.from <= d.tradeDate, v.from <= d.tradeDate ? 'The definition is effective on the trade date' : 'The definition is not effective on the trade date', null, 'Use a trade date on or after Effective From.');
    const mine = tax(v) ? true : matches(v);
    c('Deal event', mine, mine ? (tax(v) ? 'A tax fires with its parent charge' : 'The definition matches the deal') : 'The definition does not match this deal', 'CHC-004', 'Give the sample deal the broker, introducer or currency this definition needs.');
    const byType = new Map();
    defs.filter((x) => matches(x.v)).forEach((x) => byType.set(x.v.chargeType, [...(byType.get(x.v.chargeType) ?? []), x]));
    const kept = [];
    byType.forEach((list, type) => {
      const best = Math.min(...list.map((x) => num(x.v.precedence)));
      const top = list.filter((x) => num(x.v.precedence) === best);
      const tested = list.some((x) => x.id === rec.id);
      if (tested && top.length > 1) c('Deal event', false, `Precedence tie on ${type}: ${top.map((x) => x.id).join(' and ')}`, 'CHD-001', 'Give the two definitions different precedence numbers.');
      else if (tested) c('Deal event', top[0].id === rec.id, top[0].id === rec.id ? `One ${type} kept, by precedence` : `${top[0].id} wins on precedence`, 'CHD-001', 'Give this definition a lower precedence number than the one that wins, or test a deal only it matches.');
      if (top.length === 1) kept.push(top[0]);
    });
    const taxOf = (t) => defs.find((x) => tax(x.v) && x.v.chargeType === t)?.v;
    const done = [];
    const payables = [];
    kept.sort((a, b) => (a.v.calc === 'Percentage of another charge') - (b.v.calc === 'Percentage of another charge')).forEach((x) => {
      const { n, how } = amountOf(x.v, d, done);
      const when = x.v.frequency && x.v.frequency !== 'One-off' ? maturityOf(d) : dateOf(x.v, d);
      const p = party(roleParty(x.v)) ?? { Custodian: party('CUSTODIAN_01'), 'Settlement agent': party('SETTLE_AGENT_01') }[x.v.role];
      let net = n;
      const lines = [];
      if (n != null && !com(x.v)) done.push({ type: x.v.chargeType, amount: n });
      if (n != null) {
        (x.v.taxes ?? []).forEach((t) => {
          const tv = taxOf(t);
          if (!tv) return;
          if (tv.taxTreat === 'Add' && (p?.vat ?? true)) {
            const r = num(tv.rates[0]?.rate) ?? 0;
            const a = round((n * r) / 100);
            net = round(net + a);
            lines.push(`+ ${t} ${money(a)}`);
            payables.push([t, money(a), d8(dueDate(tv, when)), `${money(n)} × ${r}%`]);
          } else if (tv.taxTreat === 'Withhold') {
            const r = payeeRate(tv, p);
            const a = round((n * r) / 100);
            if (a) {
              net = round(net - a);
              lines.push(`− ${t} ${money(a)}`);
              payables.push([t, money(a), d8(dueDate(tv, when)), `${money(n)} × ${r}% (${p?.payee ?? 'payee'}${p?.tin === 'No' ? ', no TIN' : ''})`]);
            }
          }
        });
        if (com(x.v) && x.v.shares.length && x.v.shares.some((s) => s.paid === 'Sales credit' || s.tax)) {
          x.v.shares.forEach((s) => {
            const gross = round((n * num(s.share)) / 100);
            const r = s.tax ? payeeRate(taxOf(s.tax) ?? { rates: [] }, party(s.who)) : 0;
            const w = round((gross * r) / 100);
            const on = x.v.payTiming === 'Monthly in arrears' ? monthEnd(d.tradeDate) : when;
            if (w) payables.push([s.tax, money(w), d8(dueDate(taxOf(s.tax), on)), `${money(gross)} × ${r}% (${party(s.who)?.payee})`]);
            done.push({ id: x.id, name: `${x.v.name}: ${s.who}`, type: x.v.chargeType, amount: 0, gross: money(gross), net: money(round(gross - w)), when: d8(on), how: `${money(n)} × ${s.share}%${w ? `, less ${s.tax} ${money(w)}` : ''}, paid as ${s.paid.toLowerCase()}` });
          });
          return;
        }
      }
      done.push({ id: x.id, name: x.v.name, type: x.v.chargeType, amount: com(x.v) ? (n ?? 0) : 0, gross: money(n), net: x.v.treatment === 'No cash' ? `${money(net)} (no cash)` : money(net), when: d8(when), how: [how, ...lines].filter(Boolean).join(' ') });
    });
    const rows = done.filter((x) => x.id).map((x) => [x.id, x.name, x.gross, x.net, x.when, x.how]);
    const got = rows.some((r) => r[0] === rec.id) || tax(v);
    c('Amount', got, got ? 'The amount is worked out' : 'No amount was worked out for this definition', null, 'Test a deal this definition matches.');
    const cal = calendarOf(d.ccy);
    c('Dates', Boolean(cal), cal ? 'The charge date falls on the currency’s calendar' : `No holiday calendar for ${d.ccy}`, null, 'Set up and activate a holiday calendar for that currency in Static Data › Holiday Calendars.');
    const noTax = (v.taxes ?? []).filter((t) => !taxOf(t));
    c('Tax', !noTax.length, noTax.length ? `Linked tax not live: ${noTax.join(', ')}` : 'The linked taxes are live', 'CHD-002', 'Activate the linked tax.');
    const t = template(v.actTemplate);
    c('Accounting', !t || t.status === 'Active', t && t.status !== 'Active' ? 'Accounting template is inactive' : 'Accounting template is active', 'CHC-011', 'Pick an active template.');
    return { checks, previews: [{ title: 'Charges on this deal', columns: ['Definition', 'Charge', 'Amount', 'Paid or received', 'Date', 'How'], rows }, { title: 'Tax payables', columns: ['Tax', 'Amount', 'Due', 'How'], rows: payables }] };
  },
};

/* ---------- seeds ---------- */
const ALL_MM = ['MM_PLC_FIXED_INTERBANK', 'MM_TKG_FIXED_CORP', 'MM_PLC_SECURED_INST', 'MM_TKG_SECURED_INST'];
const S = (id, status, o, more) => {
  const v = fillPolicy(chargeDef, { ...chargeDef.blank(), from: '2026-01-05', direction: 'We pay', actTemplate: o.ruleType === 'Tax' ? 'ACT_TAX_01' : o.ruleType === 'Commission' ? 'ACT_COM_01' : 'ACT_CHG_01', nature: '', trigger: TRIGGERS[o.ruleType][0], ...o });
  return seeded(id, status, v, { signs: [o.ruleType === 'Tax' ? 'Tax' : 'Finance'], ...more });
};
export const chargeStore = createProductStore({
  seed: () => [
    S('COM-000101', 'Active', { ruleType: 'Commission', chargeType: 'BROKERAGE', name: 'Brokerage, standard slab', role: 'Broker', products: ALL_MM, precedence: '50', calc: 'Slab', baseOn: 'Principal', bands: [{ from: '0', to: '100000000', rate: '0.02' }, { from: '100000000', to: '', rate: '0.0125' }], lag: '5', taxes: ['VAT', 'WHT_COMM'], shares: [{ who: 'CPTY_BROKER_B', paid: 'Cash', share: '100', tax: '' }] }),
    S('COM-000102', 'Active', { ruleType: 'Commission', chargeType: 'BROKERAGE', name: 'Brokerage, agreed (Broker A)', role: 'Broker', products: ALL_MM, cpty: 'CPTY_BROKER_A', agreement: 'BRK-2026-0007', precedence: '10', calc: 'Percentage of interest', rate: '0.30', rateUnit: '% of base', lag: '5', taxes: ['VAT', 'WHT_COMM'], shares: [{ who: 'CPTY_BROKER_A', paid: 'Cash', share: '100', tax: '' }] }, { version: 2 }),
    S('COM-000103', 'Active', { ruleType: 'Commission', chargeType: 'INTRODUCER', name: 'Introducer commission', role: 'Introducer', products: ALL_MM, cpty: 'AGENT_D', agreement: 'AGT-2026-0003', calc: 'Rate on base', baseOn: 'Principal', rate: '0.04', rateUnit: '% of base', payTiming: 'Monthly in arrears', shares: [{ who: 'AGENT_D', paid: 'Cash', share: '70', tax: 'WHT_COMM' }, { who: 'RM_SALES_01', paid: 'Sales credit', share: '30', tax: '' }] }),
    S('CHG-000201', 'Active', { ruleType: 'Charge', chargeType: 'TRANSFER', name: 'Funds transfer charge', direction: 'We receive', role: 'Counterparty', trigger: 'Payment sent', products: ALL_MM, calc: 'Flat amount', flat: '1,000.00' }),
    S('FEE-000301', 'Active', { ruleType: 'Fee', chargeType: 'CUSTODY', name: 'Custody fee', direction: 'We receive', role: 'Custodian', trigger: 'Every accrual period', products: ['DI_BOND', 'DI_TBILL'], calc: 'Accrual', baseOn: 'Nominal', rate: '0.04', rateUnit: '% of base', frequency: 'Monthly', treatment: 'No cash' }),
    S('FEE-000302', 'Active', { ruleType: 'Fee', chargeType: 'COUPON_COLLECT', name: 'Coupon collection charge', direction: 'We receive', role: 'Custodian', trigger: 'Coupon received', products: ['DI_BOND'], calc: 'Flat amount', flat: '2,500.00' }),
    S('TAX-000401', 'Active', { ruleType: 'Tax', chargeType: 'VAT', name: 'VAT on charges', role: 'Tax authority', products: ALL_MM, taxType: 'VAT', authority: 'TAX_AUTH_01', legal: 'Finance Act 2020', taxed: ['BROKERAGE', 'TRANSFER', 'CUSTODY'], taxTreat: 'Add', final: 'Creditable', rates: [{ residency: 'Resident', payee: 'Any', tin: 'Any', rate: '7.5' }], remit: 'Monthly', dueDay: '21' }),
    S('TAX-000402', 'Active', { ruleType: 'Tax', chargeType: 'WHT_COMM', name: 'WHT on commissions', role: 'Tax authority', products: ALL_MM, taxType: 'Withholding tax', authority: 'TAX_AUTH_01', legal: 'Companies Income Tax Act', taxed: ['BROKERAGE', 'INTRODUCER'], taxTreat: 'Withhold', final: 'Creditable', rates: [{ residency: 'Resident', payee: 'Company', tin: 'Yes', rate: '5' }, { residency: 'Resident', payee: 'Company', tin: 'No', rate: '10' }, { residency: 'Resident', payee: 'Individual', tin: 'Any', rate: '10' }, { residency: 'Non-resident', payee: 'Any', tin: 'Any', rate: '10' }], exempt: [{ payee: 'Government', reason: 'Exempt by law' }], remit: 'Monthly', dueDay: '21', creditNote: true }),
    S('CHG-000202', 'Pending approval', { ruleType: 'Charge', chargeType: 'CANCELLATION', name: 'Deal cancellation charge', direction: 'We receive', role: 'Counterparty', trigger: 'Deal cancelled', products: ALL_MM, calc: 'Flat amount', flat: '50,000.00' }),
    S('CHG-000203', 'Draft', { ruleType: 'Charge', chargeType: 'EARLY_BREAK', name: 'Early termination charge', direction: 'We receive', role: 'Counterparty', trigger: 'Deal ended early', products: ALL_MM, calc: 'Rate on base', baseOn: 'Principal', rate: '0.10', rateUnit: '% of base' }),
  ],
  newId: (v, all) => nextId(PREFIX[v.ruleType], 6, all, START[v.ruleType]),
  def: () => chargeDef,
});
chargeDef.store = chargeStore;
export { CP_TYPES, LK_CPTY, configOf, workday };
