import {
  ATTACH_POINT, BLANK_RULE, CATEGORIES, PRODUCT_CLASSES, SERVICES, conditionsText, dataObjectFor, dataObjectsOf, expression, fieldsOf, findField, findRule,
  getRules, legalEntities, normalizeConditions, shownVersion, showDate, subCategoriesOf, tomorrowIso, todayIso, validateRule,
} from './rulesEngine.js';

/*
 * The rule assistant behind New rule › Advanced. It reads plain English, fills the same fields as the Basic
 * form and asks for whatever is still missing, one thing at a time. Skills shape it: a skill can set the
 * category it writes, add behaviour (waivers need an expiry, duplicate checks) or teach it the desk's own
 * words through a glossary ("prime client => Counterparty Type = Corporate").
 *
 * respond(session, text, skills) → { session, reply: { text, chips, notes } }
 * session = { draft, awaiting }
 */

export const newSession = () => ({ draft: { ...BLANK_RULE, effectiveFrom: tomorrowIso() }, awaiting: null });

/* ---------- small parsers ---------- */

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n) => String(n).padStart(2, '0');
// first date in the text, as YYYY-MM-DD
function findDate(t) {
  let m = t.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (m) return m[0];
  m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+(\d{4}))?/);
  if (m) {
    const y = m[3] ?? String(new Date().getFullYear() + (MONTHS.indexOf(m[2]) < new Date().getMonth() ? 1 : 0));
    return `${y}-${pad(MONTHS.indexOf(m[2]) + 1)}-${pad(m[1])}`;
  }
  if (/\btomorrow\b/.test(t)) return tomorrowIso();
  m = t.match(/\bend of (?:the )?year\b/);
  if (m) return `${new Date().getFullYear()}-12-31`;
  m = t.match(/\bend of next year\b/);
  if (m) return `${new Date().getFullYear() + 1}-12-31`;
  return null;
}
const SCALE = { k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, mio: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9 };
const toNumber = (n, unit) => Number(String(n).replace(/,/g, '')) * (SCALE[(unit ?? '').toLowerCase()] ?? 1);
const OP_WORDS = [
  [/(?:at least|minimum of|min(?:imum)?|not less than|>=|from)\s*$/, '>='],
  [/(?:at most|up to|maximum of|max(?:imum)?|not more than|<=)\s*$/, '<='],
  [/(?:over|above|more than|greater than|exceeds?|exceeding|bigger than|>)\s*$/, '>'],
  [/(?:under|below|less than|smaller than|<)\s*$/, '<'],
  [/(?:equal to|exactly|=|of)\s*$/, '='],
];
const NUM = String.raw`(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|m|mn|mio|million|bn|b|billion)?\b`;

/* ---------- conditions from text ---------- */

const negated = (t, idx) => /\b(not|except|excluding|other than|isn't|is not|non)\s*(?:the\s+|an?\s+|in\s+(?:the\s+)?)?$/.test(t.slice(Math.max(0, idx - 22), idx));

// list values the text names, for one list field: [{ value, neg }]
function listHits(t, patterns) {
  const out = [];
  patterns.forEach(([rx, value]) => {
    const m = rx.exec(t);
    if (m) out.push({ value, neg: negated(t, m.index) });
  });
  return out;
}
const listCondition = (field, hits) => {
  if (!hits.length) return null;
  const neg = hits.every((h) => h.neg);
  const values = [...new Set(hits.map((h) => h.value))];
  if (values.length > 1) return { field, operator: neg ? '≠' : 'in list', value: neg ? [values[0]] : values };
  return { field, operator: neg ? '≠' : '=', value: values };
};

function numberConditions(t, fields) {
  const has = (k) => fields.some((f) => f.key === k);
  const out = [];
  const between = new RegExp(String.raw`between\s+(?:usd|\$|ngn|₦)?\s*${NUM}\s+and\s+(?:usd|\$|ngn|₦)?\s*${NUM}`, 'g');
  const single = new RegExp(String.raw`(?:(?:usd|us\$|\$|ngn|₦)\s*)?${NUM}(?:\s*(days?|months?|years?|%|percent))?`, 'g');
  const fieldNear = (before, after) => {
    const ctx = `${before} ${after}`;
    if (/\b(days?|months?|years?|tenor|dated)\b/.test(after) || /\btenor\b/.test(before)) return has('tenor_days') ? 'tenor_days' : null;
    if (/face value|nominal/.test(before)) return has('face_value') ? 'face_value' : 'amount_usd';
    if (/\bprice\b/.test(before)) return has('clean_price') ? 'clean_price' : null;
    if (/\brate\b/.test(before) || /%|percent/.test(after)) return has('rate') ? 'rate' : null;
    if (/p&l|pnl|profit|gain|loss/.test(ctx)) return has('realised_pnl') ? 'realised_pnl' : null;
    return has('amount_usd') ? 'amount_usd' : null;
  };
  const used = [];
  let m;
  while ((m = between.exec(t))) {
    const before = t.slice(Math.max(0, m.index - 30), m.index);
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 12);
    const field = fieldNear(before, `${m[0]} ${after}`);
    if (field) out.push({ field, operator: 'between', value: [toNumber(m[1], m[2]), toNumber(m[3], m[4])] });
    used.push([m.index, m.index + m[0].length]);
  }
  while ((m = single.exec(t))) {
    const start = m.index;
    if (used.some(([a, b]) => start >= a && start < b)) continue;
    // skip dates (dd/mm/yyyy, yyyy-mm-dd), sequence numbers and codes like FM-0211
    const around = t.slice(Math.max(0, start - 1), start + m[0].length + 1);
    if (/[/-]\d|\d[/-]|[a-z]\d/.test(around) || /[a-z]-?$/.test(t.slice(Math.max(0, start - 3), start))) continue;
    // "1 dec 2026" is a date, not an amount
    if (/^\s*(st|nd|rd|th)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/.test(t.slice(start).replace(/^[^\d]*\d[\d,.]*/, ''))) continue;
    const before = t.slice(Math.max(0, start - 30), start);
    const op = OP_WORDS.find(([rx]) => rx.test(before))?.[1];
    if (!op) continue;
    const unit = m[3];
    let value = toNumber(m[1], m[2]);
    if (/^month/.test(unit ?? '')) value *= 30;
    if (/^year/.test(unit ?? '')) value *= 365;
    const after = `${unit ?? ''} ${t.slice(start + m[0].length, start + m[0].length + 12)}`;
    const field = fieldNear(before, after);
    if (field) out.push({ field, operator: op === 'from' ? '>=' : op, value: [value] });
  }
  return out;
}

function dateConditions(t, fields) {
  const out = [];
  const keys = { 'trade date': 'trade_date', 'settlement date': 'settlement_date', 'value date': 'value_date', 'maturity date': 'maturity_date' };
  const has = (k) => fields.some((f) => f.key === k);
  const rel = /(trade|settlement|value|maturity) date (?:is |falls )?(after|later than|before|earlier than|on or after|on or before|same as|equal to|on)\s+(?:the\s+)?(trade|settlement|value|maturity) date/;
  const m = t.match(rel);
  if (m && has(keys[`${m[1]} date`]) && has(keys[`${m[3]} date`])) {
    const op = { after: '>', 'later than': '>', before: '<', 'earlier than': '<', 'on or after': '>=', 'on or before': '<=', 'same as': '=', 'equal to': '=', on: '=' }[m[2]];
    out.push({ field: keys[`${m[1]} date`], operator: op, compareAgainst: 'SAME_DATA_FIELD', secondaryField: keys[`${m[3]} date`], value: [] });
    return out;
  }
  const abs = /(trade|settlement|value|maturity) date (?:is |falls )?(after|before|on or after|on or before|from|since|until|on)\s+/g;
  let a;
  while ((a = abs.exec(t))) {
    const d = findDate(t.slice(a.index + a[0].length, a.index + a[0].length + 20));
    const key = keys[`${a[1]} date`];
    if (!d || !has(key)) continue;
    const op = { after: '>', before: '<', 'on or after': '>=', 'on or before': '<=', from: '>=', since: '>=', until: '<=', on: '=' }[a[2]];
    out.push({ field: key, operator: op, value: [d] });
  }
  return out;
}

// every condition the text describes, for the fields of the data object (or of the product class)
function conditionsFrom(t, original, fields, glossary) {
  const has = (k) => fields.some((f) => f.key === k);
  const out = [];
  const consumed = [];
  // the desk's own words first (custom skills)
  glossary.forEach((g) => {
    const i = t.indexOf(g.phrase);
    if (i >= 0 && has(g.field)) {
      out.push({ field: g.field, operator: negated(t, i) && g.operator === '=' ? '≠' : g.operator, value: g.value });
      consumed.push(g.field);
    }
  });
  const add = (c) => c && has(c.field) && !consumed.includes(c.field) && out.push(c);
  add(listCondition('bank_portfolio', listHits(t, [[/\bafs\b|available[- ]for[- ]sale/, 'AFS'], [/\bhtm\b|held[- ]to[- ]maturity/, 'HTM'], [/\bhft\b|held[- ]for[- ]trad(?:e|ing)|trading portfolio/, 'HFT']])));
  add(listCondition('trade_direction', listHits(t, [[/\b(buy|buys|bought|buying|purchases?d?|purchasing)\b/, 'Buy'], [/\b(sell|sells|sold|selling|sales?)\b/, 'Sell']])));
  const cpty = findField('counterparty').values;
  add(listCondition('counterparty', cpty.map((c) => [new RegExp(String.raw`\b${c.toLowerCase().replace(/_/g, '[_ ]')}\b`), c]).flatMap(([rx, v]) => listHits(t, [[rx, v]]))));
  add(listCondition('counterparty_type', listHits(t, [[/\bcentral banks?\b|\bcbn\b(?! *=)/, 'Central Bank'], [/\bcorporates?\b|\bcorporate (?:clients?|counterpart)/, 'Corporate'], [/\bindividuals?\b|\bretail\b/, 'Individual'], [/\bfunds?\b|\basset managers?\b/, 'Fund'], [/\b(?:other )?banks\b|\binterbank\b|\bbank counterpart/, 'Bank']])));
  const pair = original.match(/\b([A-Z]{3})\/([A-Z]{3})\b/);
  if (pair) add({ field: 'currency_pair', operator: '=', value: [pair[0]] });
  if (!pair) {
    // a currency named on its own (not the unit of an amount, as in "usd 5m" or "5 million usd")
    const ccys = findField('currency').values.filter((c) => {
      const lc = c.toLowerCase();
      return new RegExp(String.raw`\b${lc}\b`).test(t) && !new RegExp(String.raw`\b${lc}\s*\d`).test(t) && !new RegExp(String.raw`\d\s*(?:k|m|mn|mio|million|bn|b|billion)?\s*${lc}\b`).test(t);
    });
    if (ccys.length) add({ field: has('currency') ? 'currency' : 'buy_currency', operator: ccys.length > 1 ? 'in list' : '=', value: ccys });
  }
  numberConditions(t, fields).forEach(add);
  if (has('realised_pnl') && !out.some((c) => c.field === 'realised_pnl')) {
    if (/\b(profit|gain)s?\b|\bat a profit\b/.test(t)) add({ field: 'realised_pnl', operator: '>', value: [0] });
    else if (/\bloss(es)?\b|\bat a loss\b/.test(t)) add({ field: 'realised_pnl', operator: '<', value: [0] });
  }
  dateConditions(t, fields).forEach(add);
  return out.map((c) => ({ compareAgainst: 'VALUE', secondaryField: null, ...c, fieldType: findField(c.field).type }));
}

/* ---------- the other slots ---------- */

const CLASS_WORDS = [
  [/\beurobonds?\b/, 'Bonds', 'EBD [Eurobond]'], [/\bcorporate bonds?\b/, 'Bonds', 'CBD [Corporate Bond]'], [/\b(federal|fgn) bonds?\b/, 'Bonds', 'FBD [Federal Bond]'],
  [/\bstate bonds?\b/, 'Bonds', 'SBD [State Bond]'], [/\bsukuk\b/, 'Bonds', 'SBS 010 [Sukuk Bonds]'], [/\bmunicipal bonds?\b/, 'Bonds', 'MBD [Municipal Bond]'],
  [/\bforeign bonds?\b/, 'Bonds', 'FGBD [Foreign Bond]'], [/\bbonds?\b|\bfixed income\b/, 'Bonds', 'BND [Bonds]'],
  [/\bndfs?\b|non[- ]deliverable/, 'Forex Forward', 'NDF [Non-Deliverable Forward]'], [/\b(fx |forex )?forwards?\b/, 'Forex Forward', 'FXF [FX Forward]'],
  [/\b(fx|forex) swaps?\b/, 'Forex Swap', 'FXW [FX Swap]'], [/\bcross[- ]currency swaps?\b/, 'Cross Currency Swap', ''], [/\b(fx|currency) options?\b/, 'Currency Options', ''],
  [/\b(fx|forex) spot\b|\bspot\b|\bfx\b|\bforex\b|foreign exchange/, 'Forex Spot', 'FXS [FX Spot]'],
  [/\bfixed deposits?\b/, 'Call Deposits', 'FDP [Fixed Deposit]'], [/\bcall deposits?\b|\bdeposits?\b|\bplacements?\b/, 'Call Deposits', 'CDP [Call Deposit]'], [/\bcall accounts?\b/, 'Call Account', ''],
  [/\bborrowing\b|\blending\b|\binterbank (loan|placement)/, 'Borrowing & Lending', ''], [/\betfs?\b|exchange traded funds?/, 'Exchange Traded Funds', ''],
  [/\bequit(y|ies)\b|\bshares?\b|\bstocks?\b/, 'Equity', ''], [/\bfras?\b|forward rate agreements?/, 'Forward Rate Agreement', ''], [/\bfutures?\b/, 'Futures', ''], [/\bcfds?\b|contracts? for difference/, 'Contract For Difference', ''],
];
const SERVICE_WORDS = [[/\bdematerial/, 'Dematerialize'], [/\bamend(ed|ment|ments|s)?\b|\bmodif(y|ied|ication)/, 'Amend'], [/\bcancel(led|lation|s)?\b/, 'Cancel'], [/\bmatur(ity|es|ing)\b|\bcoupon (date|payment)s?\b|\bmilestones?\b/, 'Milestone'], [/\bmaster\b|\bstatic data\b/, 'Master'], [/\bcreat(e|ed|ion)\b|\bnew (deal|trade)s?\b|\bbook(ed|ing)\b|\bcapture[d]?\b/, 'Create']];
const CATEGORY_WORDS = [
  [/\bcash ?flows?\b/, 'Cashflow'], [/\b(fees?|charges?|commissions?|brokerage)\b/, 'Charges'], [/\b(swift|mt\d{3}|financial messages?|confirmation messages?)\b/, 'Financial Message'],
  [/\b(block|reject|validat(e|ion)|prevent|stop|flag)\b/, 'Validation'], [/\b(post(s|ing|ed)?|accounting|ledger|gl|account rule|journal)\b/, 'Account Rule'],
  [/\bsettle(ment)?(?! date)\b|\bssis?\b|\bnostro\b/, 'Settlement'], [/\b(notify|notifications?|alerts?|emails?)\b/, 'Notifications'], [/\badvices?\b/, 'Advices'],
  [/\bdocuments?\b/, 'Documents'], [/\bproduct milestones?\b/, 'Product Milestone'], [/\b(workflow|process flow|routing)\b/, 'Process Flow'], [/\bprocess events?\b/, 'Process Event'],
];
const RELAX_WORDS = /\b(waive[rsd]?|waiving|exempt(ion|ed)?|discount(ed)?|lower(ed)? (rate|fee|charge|commission)|reduced|concession(al)?|relax(es|ed)?|wider tolerance)\b/;

const prefixOf = (pc) => ({ Bonds: 'BND', 'Forex Spot': 'FXS', 'Forex Forward': 'FXF', 'Forex Swap': 'FXW', 'Call Deposits': 'CDP', 'Call Account': 'CAC', Equity: 'EQT' }[pc] ?? pc.replace(/[^A-Z]/g, '').slice(0, 3));
const SHORT = { bank_portfolio: (v) => v, trade_direction: (v) => v.toUpperCase(), counterparty: (v) => v.replace(/_/g, '').slice(0, 8), counterparty_type: (v) => v.replace(/\s/g, '').slice(0, 4).toUpperCase(), realised_pnl: (_, op) => (op === '>' ? 'PROFIT' : 'LOSS'), tenor_days: (_, op) => (op.startsWith('>') ? 'LONGTENOR' : 'SHORTTENOR'), amount_usd: (_, op) => (op.startsWith('>') ? 'LARGE' : 'SMALL') };
// a code like BNDAFSBUY and a description like "Bond AFS Buy", from what the rule checks
function suggestNames(d) {
  const parts = d.conditions.filter((c) => SHORT[c.field] && c.operator !== '≠').slice(0, 3);
  const raw = `${prefixOf(d.productClass)}${parts.map((c) => SHORT[c.field](String(c.value?.[0] ?? ''), c.operator)).join('')}`.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 28);
  let code = raw || prefixOf(d.productClass);
  for (let n = 2; findRule(code); n++) code = `${raw.slice(0, 26)}${n}`;
  const noun = { Bonds: 'Bond', 'Forex Spot': 'FX Spot', 'Forex Forward': 'FX Forward', 'Forex Swap': 'FX Swap' }[d.productClass] ?? d.productClass;
  const words = d.conditions.filter((c) => c.operator !== '≠').slice(0, 3).map((c) => (c.field === 'realised_pnl' ? (c.operator === '>' ? 'Profit' : 'Loss') : c.compareAgainst === 'VALUE' && c.operator !== 'between' && c.value?.length === 1 && findField(c.field).type === 'List' ? c.value[0] : expression(c)));
  return { code, description: [noun, ...words].join(' ').slice(0, 100) };
}

/* ---------- the conversation ---------- */

const ASK = {
  productClass: { text: 'Which product is this for?', chips: ['Bonds', 'Forex Spot', 'Forex Forward', 'Call Deposits', 'Equity'] },
  category: (skills) => ({ text: 'What kind of rule is it? That decides where it can be attached.', chips: [...new Set([...skills.filter((s) => s.on && s.category).map((s) => s.category), 'Account Rule', 'Charges', 'Validation', 'Settlement', 'Cashflow'])].slice(0, 6) }),
  conditions: (d) => ({ text: `What should the rule check? Describe it in your own words, e.g. ${d.productClass === 'Bonds' ? '“AFS portfolio, bought”' : '“amount over 1 million”'}.`, chips: d.productClass === 'Bonds' ? ['AFS portfolio, bought', 'HTM portfolio', 'sold at a loss'] : ['amount over 1 million', 'corporate counterparties', 'tenor over 90 days'] }),
  legalEntity: () => ({ text: 'Which legal entity does it belong to?', chips: legalEntities() }),
  reason: { text: 'What is the reason or authority behind it? The approver sees this, e.g. “Finance memo FM-0211 of 22/10/2026”.', chips: [] },
  expires: { text: 'This relaxes a control, so it needs an expiry date (RUL-007). When should it stop?', chips: [`31/12/${new Date().getFullYear()}`, `30/06/${new Date().getFullYear() + 1}`] },
  effectiveFrom: { text: 'Effective From must be after today (RUL-003). When should it start?', chips: ['tomorrow', `01/${pad(new Date().getMonth() + 2 > 12 ? 1 : new Date().getMonth() + 2)}/${new Date().getMonth() + 2 > 12 ? new Date().getFullYear() + 1 : new Date().getFullYear()}`] },
};
const READY_CHIPS = ['Submit for approval', 'Open in form', 'Add another condition'];

// the first thing still missing, in the order the assistant asks for it
export function nextMissing(d) {
  if (!d.productClass) return 'productClass';
  if (!d.category) return 'category';
  if (!d.conditions.length) return 'conditions';
  if (!d.legalEntity) return 'legalEntity';
  if (d.relaxes && !d.expires) return 'expires';
  if (!d.effectiveFrom || d.effectiveFrom <= todayIso()) return 'effectiveFrom';
  return null;
}
const askFor = (slot, d, skills) => {
  const a = ASK[slot];
  return typeof a === 'function' ? a(slot === 'category' ? skills : d) : a;
};

// is another rule already checking the same thing? (Control checks skill)
function duplicateOf(d) {
  const mine = conditionsText(d.conditions);
  if (!mine) return null;
  return getRules().rules.find((r) => {
    const v = shownVersion(r).data;
    return r.code !== d.code && v.productClass === d.productClass && v.category === d.category && conditionsText(v.conditions) === mine;
  });
}

export function respond(session, input, skills) {
  const original = input.trim();
  const t = original.toLowerCase();
  const on = skills.filter((s) => s.on);
  const has = (id) => on.some((s) => s.id === id);
  const glossary = on.flatMap((s) => s.glossary ?? []);
  let d = { ...session.draft, conditions: [...session.draft.conditions] };
  const heard = [];
  const notes = [];

  if (/^(start over|reset|clear( all)?|new rule)\b/.test(t)) {
    const s = newSession();
    return { session: s, reply: { text: 'Cleared. Tell me what the new rule should catch.', chips: ASK.productClass.chips } };
  }

  // remove conditions: "remove the last condition", "drop the portfolio condition", "remove all conditions"
  if (/\b(remove|delete|drop|take out)\b/.test(t) && d.conditions.length) {
    let removed = [];
    if (/\ball\b/.test(t)) removed = d.conditions;
    else if (/\blast\b/.test(t)) removed = d.conditions.slice(-1);
    else removed = d.conditions.filter((c) => t.includes(findField(c.field).label.toLowerCase().replace(/ \(.*\)/, '')) || (c.field === 'bank_portfolio' && /portfolio/.test(t)) || (c.field === 'trade_direction' && /direction|buy|sell/.test(t)) || (c.field === 'realised_pnl' && /p&l|profit|loss/.test(t)) || (c.field === 'amount_usd' && /amount/.test(t)) || (c.field === 'tenor_days' && /tenor/.test(t)));
    if (removed.length) {
      d.conditions = normalizeConditions(d.conditions.filter((c) => !removed.includes(c)));
      heard.push(`removed ${removed.map(expression).join(', ')}`);
      return finish(session, d, heard, notes, skills, has);
    }
  }

  // answering the question asked last
  const awaiting = session.awaiting;
  if (awaiting === 'reason' && !/\b(reason|memo|because)\b/.test(t) && original.length > 3) {
    d.reason = original.slice(0, 200);
    heard.push('noted the reason');
    return finish(session, d, heard, notes, skills, has);
  }
  if (awaiting === 'code' && /^[a-z0-9_ ]{3,30}$/i.test(original)) {
    d.code = original.toUpperCase().replace(/\s+/g, '_');
    heard.push(`code ${d.code}`);
    return finish(session, d, heard, notes, skills, has);
  }

  // product class (and its sub-category)
  const cls = PRODUCT_CLASSES.find((c) => c.toLowerCase() === t) ? [null, PRODUCT_CLASSES.find((c) => c.toLowerCase() === t), ''] : CLASS_WORDS.find(([rx]) => rx.test(t));
  if (cls && (cls[1] !== d.productClass || (cls[2] && cls[2] !== d.subCategory))) {
    if (cls[1] !== d.productClass) {
      d.productClass = cls[1];
      d.subProduct = '';
      d.dataObject = '';
    }
    const subs = subCategoriesOf(cls[1]);
    d.subCategory = subs.includes(cls[2]) ? cls[2] : subs.find((x) => x.startsWith('BND')) ?? subs[0] ?? '';
    heard.push(`${d.productClass}${d.subCategory ? ` › ${d.subCategory}` : ''}`);
  }
  // service
  const svc = SERVICE_WORDS.find(([rx]) => rx.test(t));
  if (svc && svc[1] !== d.service) {
    d.service = svc[1];
    heard.push(`on ${d.service}`);
  }
  if (d.productClass && !d.service) {
    d.service = 'Create';
    heard.push('on Create');
  }
  if (d.productClass) {
    const dobj = dataObjectFor(d.productClass, d.service) || d.dataObject;
    if (dobj && dobj !== d.dataObject) d.dataObject = dobj;
  }
  // category: the words first, then the skills that are on
  const exact = CATEGORIES.find((c) => c.toLowerCase() === t);
  const cat = exact ?? CATEGORY_WORDS.find(([rx]) => rx.test(t))?.[1];
  if (cat && cat !== d.category) {
    d.category = cat;
    heard.push(`a${/^[AEIOU]/.test(cat) ? 'n' : ''} ${cat} rule`);
  } else if (!d.category && d.productClass) {
    const fromSkills = [...new Set(on.filter((s) => s.category).map((s) => s.category))];
    if (fromSkills.length === 1) {
      d.category = fromSkills[0];
      notes.push(`Using ${d.category}, from the ${on.find((s) => s.category === d.category).name} skill.`);
    }
  }
  // legal entity
  const ent = legalEntities().find((e) => new RegExp(String.raw`\b${e.toLowerCase()}\b`).test(t));
  if (ent && ent !== d.legalEntity) {
    d.legalEntity = ent;
    heard.push(`for ${ent}`);
  }
  // dates: expiry and start
  const until = t.match(/\b(until|till|expir(?:es|ing|y)?(?: on)?|ends?(?: on)?|valid to|to)\s+(.{0,24})/);
  const untilDate = until && findDate(until[2]);
  if (untilDate) {
    d.expires = untilDate;
    heard.push(`expires ${showDate(untilDate)}`);
  } else if (awaiting === 'expires' && findDate(t)) {
    d.expires = findDate(t);
    heard.push(`expires ${showDate(d.expires)}`);
  }
  const from = t.match(/\b(from|starting|starts?(?: on)?|effective(?: from)?|begin(?:ning|s)?(?: on)?)\s+(.{0,24})/);
  const fromDate = (from && findDate(from[2])) || (awaiting === 'effectiveFrom' && findDate(t));
  if (fromDate && fromDate !== d.effectiveFrom && !(untilDate && fromDate === untilDate)) {
    d.effectiveFrom = fromDate;
    heard.push(`starts ${showDate(fromDate)}`);
  }
  // relaxes a control (waivers, discounts…)
  if (RELAX_WORDS.test(t) && !d.relaxes) {
    d.relaxes = true;
    heard.push('relaxes a control');
  }
  // reason / authority written out
  const reason = original.match(/\b(?:reason|authority|because)\s*[:\-–]?\s*(.+)$/i) ?? original.match(/((?:finance |board |alco |risk )?(?:memo|minute|circular|policy)\s+[A-Z0-9][\w/-]*.*)$/i);
  if (reason && reason[1].trim().length > 3) {
    d.reason = reason[1].trim().slice(0, 200);
    heard.push('noted the reason');
  }
  // code and description, when named
  const code = original.match(/\b(?:code|call it|name it|named)\s+([A-Za-z0-9_]{3,30})\b/i);
  if (code) {
    d.code = code[1].toUpperCase();
    heard.push(`code ${d.code}`);
  }
  const desc = original.match(/\bdescri(?:be it as|ption)\s*[:\-–]?\s*["“]?([^"”]+)["”]?/i);
  if (desc) {
    d.description = desc[1].trim().slice(0, 100);
    heard.push('noted the description');
  }

  // conditions: one per field (a new value replaces the old one); "or" joins the new ones with OR
  const fields = d.dataObject ? fieldsOf(d.dataObject) : [];
  if (fields.length) {
    const found = conditionsFrom(t, original, fields, glossary);
    if (found.length) {
      const useOr = /\b(either|or)\b/.test(t) && found.length > 1 && !/\bor more\b|\bor less\b/.test(t);
      const kept = d.conditions.filter((c) => !found.some((f) => f.field === c.field));
      const replaced = d.conditions.length - kept.length;
      d.conditions = normalizeConditions([...kept, ...found.map((c, i) => ({ ...c, join: useOr && i > 0 ? 'OR' : 'AND' }))]);
      heard.push(`${replaced ? 'updated' : 'added'} ${found.map(expression).join(useOr ? ' OR ' : ' AND ')}`);
    }
  } else if (!d.productClass && /\b(afs|htm|hft|buy|sell|amount|counterparty|tenor)\b/.test(t)) {
    notes.push('I need the product first, so I know which fields the rule can use.');
  }
  // a different product class may drop conditions its data object doesn't have
  if (d.dataObject) {
    const okKeys = fieldsOf(d.dataObject).map((f) => f.key);
    const dropped = d.conditions.filter((c) => !okKeys.includes(c.field));
    if (dropped.length) {
      d.conditions = normalizeConditions(d.conditions.filter((c) => okKeys.includes(c.field)));
      notes.push(`Dropped ${dropped.map(expression).join(', ')}: ${d.dataObject} has no such field.`);
    }
  }
  return finish(session, d, heard, notes, skills, has);
}

function finish(session, d, heard, givenNotes, skills, has) {
  let notes = givenNotes;
  if (heard.some((h) => h.startsWith('code '))) d.autoCode = false;
  if (heard.includes('noted the description')) d.autoDescription = false;
  nameIt(d);

  if (has('sk-chg') && d.category === 'Charges' && d.relaxes && !d.expires) notes.push('Charges and waivers: a lower charge relaxes a control, so it needs an expiry date.');
  if (has('sk-guard')) {
    const dup = duplicateOf(d);
    if (dup) notes.push(`Control checks: ${dup.code} (${shownVersion(dup).data.description}) already checks exactly this.`);
  }

  // say each note once per conversation
  const noted = session.noted ?? [];
  notes = notes.filter((n) => !noted.includes(n));
  const missing = nextMissing(d);
  const lead = heard.length ? `Got it: ${heard.join(', ')}.` : '';
  let text;
  let chips;
  if (!heard.length && !notes.length) {
    const a = missing ? askFor(missing, d, skills) : null;
    text = `I couldn’t find anything new in that. ${a ? a.text : 'Try naming a product, a portfolio, a direction or an amount.'}`;
    chips = a?.chips ?? READY_CHIPS;
  } else if (missing) {
    const a = askFor(missing, d, skills);
    text = [lead, a.text].filter(Boolean).join(' ');
    chips = a.chips;
  } else {
    const errors = validateRule(d);
    const left = Object.values(errors);
    if (left.length) {
      text = [lead, left[0]].filter(Boolean).join(' ');
      chips = READY_CHIPS;
    } else {
      const where = ATTACH_POINT[d.category];
      text = [lead, `The rule is ready: ${d.code}, starting ${showDate(d.effectiveFrom)}. Check the preview on the right, then submit it for approval${where ? `. Once approved it can be attached in ${where}` : ''}.`].filter(Boolean).join(' ');
      chips = READY_CHIPS;
    }
  }
  return { session: { ...session, draft: d, awaiting: missing, noted: [...noted, ...notes] }, reply: { text, chips, notes, heard } };
}

// names follow what the rule checks until the user sets them
function nameIt(d) {
  if (!d.productClass || !d.conditions.length) return d;
  const s = suggestNames(d);
  if (!d.code || d.autoCode !== false) {
    d.code = s.code;
    d.autoCode = true;
  }
  if (!d.description || d.autoDescription !== false) {
    d.description = s.description;
    d.autoDescription = true;
  }
  return d;
}

/* ---------- the guided conversation (New rule › Advanced) ----------
 * The agent asks one thing at a time, in this order, offering the choices as buttons; anything typed is
 * also read by respond(), so "only for EGORA" works at any step. Steps that don't apply are skipped.
 */

const STEPS = ['explain', 'product', 'subCategory', 'service', 'dataObject', 'category', 'conditions', 'legalEntity', 'effectiveFrom', 'relaxes', 'expires', 'naming', 'extra', 'done'];
const applies = (step, d) => (step === 'subCategory' ? subCategoriesOf(d.productClass).length > 0 : step === 'expires' ? Boolean(d.relaxes) : true);
const after = (step, d) => {
  let i = STEPS.indexOf(step) + 1;
  while (i < STEPS.length && !applies(STEPS[i], d)) i++;
  return STEPS[i] ?? 'done';
};
// where to go back to for a missing field
export const STEP_FOR = { productClass: 'product', service: 'service', category: 'category', dataObject: 'dataObject', code: 'naming', description: 'naming', legalEntity: 'legalEntity', effectiveFrom: 'effectiveFrom', expires: 'expires', conditions: 'conditions' };
export const EXAMPLES = ['Bonds in the AFS portfolio that are bought, for MERISTEM', 'Waive FX spot commission for CPTY_CORP_B over 1 million until 31/12/2026', 'Block FX forwards with a tenor over 365 days'];

export const startGuide = () => ({ ...newSession(), step: 'explain' });

const firstOf = (picked, list) => (picked ? [picked, ...list.filter((x) => x !== picked)] : list);
const nextMonth = () => {
  const n = new Date();
  const d = new Date(n.getFullYear(), n.getMonth() + 1, 1);
  return `01/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};
const fromChip = (s) => (s === 'Tomorrow' ? tomorrowIso() : findDate(s.toLowerCase()));
const DONE_WORDS = /^(no|nope|none|carry on|continue|next|skip|done|that'?s (all|it)|no,? that'?s all|nothing( else)?|all good)\b/i;

// the question for a step: { text, chips, picked } — `picked` is the choice already made (shown ticked)
export function ask(step, d, skills) {
  const on = skills.filter((s) => s.on);
  switch (step) {
    case 'explain':
      return { text: 'Hi! Explain the rule in your own words: what should it catch?', chips: EXAMPLES, wide: true };
    case 'product':
      return { text: d.productClass ? `From what you said, it’s for ${d.productClass}. Keep that, or pick another product.` : 'Which product is the rule for?', chips: firstOf(d.productClass, PRODUCT_CLASSES), picked: d.productClass };
    case 'subCategory':
      return { text: `Which ${d.productClass} sub-category?`, chips: [...firstOf(d.subCategory, subCategoriesOf(d.productClass)), 'Any sub-category'], picked: d.subCategory };
    case 'service':
      return { text: 'At which step of the deal should it be checked?', chips: firstOf(d.service, SERVICES), picked: d.service };
    case 'dataObject':
      return { text: `Which data object should it read? It decides the fields the conditions can use.${d.dataObject ? ` ${d.dataObject} matches ${d.service || 'the service'}.` : ''}`, chips: firstOf(d.dataObject, dataObjectsOf(d.productClass)), picked: d.dataObject };
    case 'category': {
      const fromSkills = on.filter((s) => s.category).map((s) => s.category);
      return { text: 'What kind of rule is it? That decides where it can be attached.', chips: firstOf(d.category, [...new Set([...fromSkills, ...CATEGORIES])]), picked: d.category };
    }
    case 'conditions':
      return d.conditions.length
        ? { text: `So far it checks: ${conditionsText(d.conditions)}. Add another condition, or carry on?`, chips: ['Carry on', ...(d.productClass === 'Bonds' ? ['sold at a profit', 'face value over 10 million'] : ['amount over 1 million', 'tenor over 90 days']), 'corporate counterparties'] }
        : { text: 'What should it check? Describe a condition, e.g. “AFS portfolio, bought” or “amount over 1 million”.', chips: d.productClass === 'Bonds' ? ['AFS portfolio, bought', 'HTM portfolio', 'sold at a loss'] : ['amount over 1 million', 'corporate counterparties', 'tenor over 90 days'] };
    case 'legalEntity':
      return { text: 'Which legal entity does it belong to?', chips: firstOf(d.legalEntity, legalEntities()), picked: d.legalEntity };
    case 'effectiveFrom':
      return { text: `When should it start? It has to be after today${d.effectiveFrom ? ` (now ${showDate(d.effectiveFrom)})` : ''}.`, chips: ['Tomorrow', nextMonth()] };
    case 'relaxes':
      return { text: d.relaxes ? 'This looks like it relaxes a control (a waiver, discount or wider tolerance). Is that right?' : 'Does it relax a control, like a waiver, a discount or a wider tolerance?', chips: d.relaxes ? ['Yes', 'No'] : ['No', 'Yes'] };
    case 'expires':
      return { text: `It relaxes a control, so it needs an expiry date. When should it stop?${d.expires ? ` (now ${showDate(d.expires)})` : ''}`, chips: [`31/12/${new Date().getFullYear()}`, `30/06/${new Date().getFullYear() + 1}`] };
    case 'naming':
      return { text: `I’ll name it ${d.code || '…'}: “${d.description || '…'}”. Keep that, or type a new code or description.`, chips: ['Keep it'] };
    case 'extra':
      return { text: 'Anything else to add? Another condition, a reason for the approver, or a different date.', chips: ['No, that’s all'] };
    default: {
      const where = ATTACH_POINT[d.category];
      return { text: `All set. Check the preview on the right, then submit it for approval.${where ? ` Once approved it can be attached in ${where}.` : ''}`, chips: ['Submit for approval'] };
    }
  }
}

// change the product class with its cascades (sub-category, data object, conditions on fields it lacks)
function setProduct(d, pc) {
  if (pc === d.productClass) return;
  const subs = subCategoriesOf(pc);
  d.productClass = pc;
  d.subProduct = '';
  d.subCategory = subs.find((x) => x.startsWith('BND')) ?? '';
  d.service = d.service || 'Create';
  d.dataObject = dataObjectFor(pc, d.service);
  setObject(d, d.dataObject);
}
function setObject(d, dobj) {
  d.dataObject = dobj;
  const keys = fieldsOf(dobj).map((f) => f.key);
  d.conditions = normalizeConditions(d.conditions.filter((c) => keys.includes(c.field)));
}
const pick = (list, s) => list.find((x) => x.toLowerCase() === s) ?? list.find((x) => x.toLowerCase().startsWith(s)) ?? (s.length > 2 ? list.find((x) => x.toLowerCase().includes(s)) : undefined);

/**
 * One answer in the guided conversation → { session, reply: { text, chips, picked, notes } }.
 * session.step is the question being answered.
 */
export function guide(session, input, skills) {
  const said = input.trim();
  const t = said.toLowerCase();
  const step = session.step;
  let d = { ...session.draft, conditions: [...session.draft.conditions] };
  let ack = '';
  let stay = false;
  let notes = [];
  // free text read for everything it mentions (and, at the explain step, for the whole rule)
  const parse = (awaiting = null, text = said) => {
    const r = respond({ ...session, draft: d, awaiting }, text, skills);
    notes = [...notes, ...r.reply.notes];
    d = r.session.draft;
    session = { ...session, noted: r.session.noted };
    return r.reply.heard;
  };
  // once the product is known, read the explanation again for conditions it couldn't place before
  const reread = () => {
    if (!d.explanation || d.conditions.length) return '';
    const before = d.conditions.length;
    parse(null, d.explanation);
    return d.conditions.length > before ? ` From your explanation: ${conditionsText(d.conditions)}.` : '';
  };

  switch (step) {
    case 'explain': {
      const heard = parse();
      d.explanation = said;
      ack = heard.length ? `Thanks. I picked up: ${heard.join(', ')}.` : 'Thanks.';
      break;
    }
    case 'product': {
      const pc = pick(PRODUCT_CLASSES, t);
      if (pc) setProduct(d, pc);
      else if (!parse().length || !d.productClass) {
        ack = 'I don’t know that product.';
        stay = true;
        break;
      }
      ack = `${d.productClass} it is.${reread()}`;
      break;
    }
    case 'subCategory': {
      if (/^any\b/.test(t)) {
        d.subCategory = '';
        ack = 'Any sub-category.';
      } else {
        const sub = pick(subCategoriesOf(d.productClass), t);
        if (sub) {
          d.subCategory = sub;
          ack = `${sub}.`;
        } else {
          ack = 'That isn’t one of its sub-categories.';
          stay = true;
        }
      }
      break;
    }
    case 'service': {
      const svc = pick(SERVICES, t);
      if (svc) {
        d.service = svc;
        const dobj = dataObjectFor(d.productClass, svc);
        if (dobj) setObject(d, dobj);
        ack = `Checked on ${svc}.`;
      } else {
        ack = `Choose one of: ${SERVICES.join(', ')}.`;
        stay = true;
      }
      break;
    }
    case 'dataObject': {
      const dobj = pick(dataObjectsOf(d.productClass), t);
      if (dobj) {
        setObject(d, dobj);
        ack = `It reads ${dobj}.`;
      } else {
        ack = 'That isn’t one of its data objects.';
        stay = true;
      }
      break;
    }
    case 'category': {
      const cat = pick(CATEGORIES, t);
      if (cat) {
        d.category = cat;
        ack = `A${/^[AEIOU]/.test(cat) ? 'n' : ''} ${cat}${/rule$/i.test(cat) ? '' : ' rule'}.`;
      } else {
        ack = 'That isn’t a category I know.';
        stay = true;
      }
      break;
    }
    case 'conditions': {
      if (DONE_WORDS.test(t)) {
        if (!d.conditions.length) {
          ack = 'It needs at least one condition.';
          stay = true;
        }
      } else {
        const heard = parse();
        ack = heard.length ? `Got it: ${heard.join(', ')}.` : 'I couldn’t turn that into a condition. Try “amount over 1 million” or “HTM portfolio”.';
        stay = true;
      }
      break;
    }
    case 'legalEntity': {
      const ent = pick(legalEntities(), t);
      if (ent) {
        d.legalEntity = ent;
        ack = `For ${ent}.`;
      } else {
        ack = 'That isn’t one of the legal entities.';
        stay = true;
      }
      break;
    }
    case 'effectiveFrom': {
      const date = fromChip(said);
      if (!date) {
        ack = 'I need a date, e.g. 01/12/2026.';
        stay = true;
      } else if (date <= todayIso()) {
        ack = 'It has to start after today (RUL-003).';
        stay = true;
      } else {
        d.effectiveFrom = date;
        ack = `Starts ${showDate(date)}.`;
      }
      break;
    }
    case 'relaxes': {
      d.relaxes = /^(y|yes|yeah|it does|correct|right)\b/i.test(t);
      if (!d.relaxes) d.expires = d.expires || '';
      ack = d.relaxes ? 'Noted: it relaxes a control.' : 'It doesn’t relax a control.';
      break;
    }
    case 'expires': {
      const date = fromChip(said);
      if (!date || date <= (d.effectiveFrom || todayIso())) {
        ack = date ? 'It has to expire after it starts.' : 'I need a date, e.g. 31/12/2026.';
        stay = true;
      } else {
        d.expires = date;
        ack = `Expires ${showDate(date)}.`;
      }
      break;
    }
    case 'naming': {
      if (!/^keep\b/i.test(t)) {
        if (/^[A-Za-z0-9_]{3,30}$/.test(said) && said === said.toUpperCase()) {
          d.code = said;
          d.autoCode = false;
          ack = `Code ${said}.`;
        } else {
          d.description = said.slice(0, 100);
          d.autoDescription = false;
          ack = 'Description updated.';
        }
        stay = true;
      }
      break;
    }
    case 'extra': {
      if (!DONE_WORDS.test(t)) {
        const heard = parse('extra');
        if (!heard.length && said.length > 3) {
          d.reason = said.slice(0, 200);
          ack = 'Noted as the reason for the approver.';
        } else ack = heard.length ? `Got it: ${heard.join(', ')}.` : '';
        stay = true;
      }
      break;
    }
    default: {
      const heard = parse();
      ack = heard.length ? `Got it: ${heard.join(', ')}.` : '';
      stay = true;
    }
  }

  nameIt(d);
  const next = stay ? step : after(step, d);
  const q = ask(next, d, skills);
  const text = [ack, q.text].filter(Boolean).join(' ');
  return { session: { ...session, draft: d, step: next }, reply: { ...q, text, notes } };
}

// jump to the question for the first thing missing (Submit with gaps)
export function jumpTo(session, field, skills) {
  const step = STEP_FOR[field] ?? 'extra';
  return { session: { ...session, step }, reply: ask(step, session.draft, skills) };
}
