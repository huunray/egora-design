/*
 * Posting › Post an event (22 Dec 2026): what the posting engine does with one event, book by book.
 * The trading book gives the accounting books (accountingBooksOf); in each one the engine checks the book is active,
 * whether the event posts in its classification, picks the most specific posting rule, resolves each account role
 * to a GL account and builds the journal. A customer-account settlement that the account cannot fund stops the
 * event in every book (CB-01). Used by the Post an event form (live) and by the event log's record.
 */
import { CLASSES, COND_FIELDS, accEventsSnapshot, findAccEvent, glName, roleByName, roleGl, ruleProductsOf } from '../accEvents.js';
import { accountingBooksOf } from '../accounting.js';
import { allTradingBooks } from '../tradingBooks.js';
import { fmtNum } from './reference.js';

export const COUNTERPARTY_TYPES = COND_FIELDS.find((f) => f.key === 'cptyType')?.values ?? ['Bank', 'Corporate', 'Government', 'Central Bank'];
export const DIRECTIONS = ['Asset', 'Liability'];
export const SETTLES = [
  { value: 'nostro', label: 'Nostro' },
  { value: 'customer', label: 'Customer account' },
];

// customer accounts in core banking (mock): the cash leg posts here when the deal settles through one
export const CUSTOMER_ACCOUNTS = [
  { no: '0345678912', name: 'Adeola Stores Ltd', balance: 150000 },
  { no: '0112233445', name: 'Lekki Gardens Ltd', balance: 1250000000 },
  { no: '2003456781', name: 'Okafor Holdings Plc', balance: 80000000 },
  { no: '1029384756', name: 'Zenith Logistics Ltd', balance: 425000000 },
  { no: '3344556677', name: 'Bello & Sons Farms', balance: 2500000 },
];
export const customerAccount = (no) => CUSTOMER_ACCOUNTS.find((a) => a.no === no) ?? null;
export const customerLabel = (a) => (a ? `${a.no} · ${a.name}` : '—');

// the amount field each event asks for, and the value a new form opens with
const FIELDS = {
  'Nominal.principal': ['Principal', 500000000],
  'Accrual.interest': ['Interest for the period', 438356.16],
  'Amortization.amortization': ['Amortization for the period', 400000],
  'InterestSettled.interest': ['Interest received', 438356.16],
  'Maturity.principal': ['Principal repaid', 500000000],
  'MTM.fair_value_change': ['Fair value change', 4600000],
  'FXReval.fx_result': ['Revaluation result', -1250000],
  'Realized.gain': ['Gain on disposal', 2500000],
  'Realized.oci_reserve': ['OCI reserve', 1200000], // short, so it sits on one line in the row (22 Dec 2026)
  'Impairment.ecl': ['Expected credit loss', 250000],
  'Fee.fee': ['Fee amount', 150000],
  'WHT.wht': ['Tax withheld', 43835.62],
};
export const amountField = (eventKey, name) => FIELDS[`${eventKey}.${name}`]?.[0] ?? findAccEvent(eventKey)?.amounts.find((a) => a.name === name)?.meaning ?? name;
export const sampleAmounts = (eventKey) => Object.fromEntries((findAccEvent(eventKey)?.amounts ?? []).map((a) => [a.name, String(FIELDS[`${eventKey}.${a.name}`]?.[1] ?? 100000)]));

const CLASS_WORDS = { Trading: 'A trading book', FairValue: 'A fair value book', AmortizedValue: 'An amortized value book', AmortizedCost: 'An amortized cost book' };
const tbOf = (id) => (allTradingBooks() ?? []).find((t) => t.id === id) ?? null;

// does the event meet the rule's conditions
const meets = (rule, facts) =>
  rule.conditions.every((c) => {
    const v = facts[c.field];
    return c.test === 'is not' ? v !== c.value : v === c.value;
  });

// the most specific active rule: one naming the trading book, then the accounting book, then one with conditions, then all books
function pickRule(eventKey, products, book, tb, facts) {
  const fits = accEventsSnapshot().rules.filter(
    (r) => r.status === 'Active' && r.event === eventKey && products.includes(r.product) && (r.books === 'all' || r.books === book.id) && (!r.tradingBook || r.tradingBook === tb.id) && meets(r, facts)
  );
  const score = (r) => (r.tradingBook ? 8 : 0) + (r.books !== 'all' ? 4 : 0) + (r.conditions.length ? 2 : 0);
  return fits.sort((a, b) => score(b) - score(a))[0] ?? null;
}

/**
 * v: { tradingBook, event, deal, amounts: { name: string|number }, cptyType, direction, settles, account }
 * → { tb, books: [{ book, result, checks: [{ ok, text }], lines: [{ side, code, gl, amount }], rule, detail }], journals, exceptions, stop }
 * result: 'Journal built' | 'Held for approval' | 'Not applicable' | 'Exception' | 'Skipped'
 */
export function simulate(v) {
  const tb = tbOf(v.tradingBook);
  const ev = findAccEvent(v.event);
  if (!tb || !ev) return { tb, books: [], journals: 0, exceptions: 0, stop: null };
  const products = ruleProductsOf(tb);
  const facts = { direction: v.direction, cptyType: v.cptyType, currency: 'NGN', local: 'Yes' };
  const amount = (name) => Number(v.amounts?.[name] ?? 0) || 0;
  const acct = v.settles === 'customer' ? customerAccount(v.account) : null;
  let customerDebit = 0;

  const books = accountingBooksOf(tb.id).map((book) => {
    const checks = [];
    if (book.status !== 'Active') {
      checks.push({ ok: false, text: `Book is ${String(book.status).toLowerCase()}. Nothing is posted in it.` });
      return { book, result: 'Skipped', checks, lines: [], rule: null, detail: `Book is ${String(book.status).toLowerCase()}; nothing posted.` };
    }
    checks.push({ ok: true, text: 'Book is active.' });
    const t = ev.treatment[book.classification];
    if (!t?.posted) {
      const why = `${CLASS_WORDS[book.classification] ?? 'This book'} does not post ${ev.name.toLowerCase()}: ${String(t?.where ?? 'not set').toLowerCase()}.`;
      checks.push({ ok: null, text: `${why} Recorded as not applicable; no journal and no exception.` });
      return { book, result: 'Not applicable', checks, lines: [], rule: null, detail: why };
    }
    checks.push({ ok: true, text: `${ev.name} applies to ${book.classification}. Goes to: ${t.where}.` });
    const rule = pickRule(ev.key, products, book, tb, facts);
    if (!rule) {
      const text = `No active posting rule for ${ev.name.toLowerCase()} on ${products.join(' or ').toLowerCase() || 'this product'} in this book. (BK-09)`;
      checks.push({ ok: false, text });
      return { book, result: 'Exception', checks, lines: [], rule: null, detail: text, code: 'BK-09' };
    }
    checks.push({ ok: true, text: `Rule ${rule.id}: ${rule.tradingBook ? 'names this trading book' : rule.books === 'all' ? 'for all accounting books' : 'names this book'}${rule.conditions.length ? ', its conditions are met' : ''}.` });
    const negative = rule.entries.some((x) => amount(x.amount) < 0);
    if (negative) checks.push({ ok: true, text: rule.negative === 'swap' ? 'The amount is negative, so debit and credit are swapped.' : 'The amount is negative, so it posts with a minus sign.' });
    const product = products.find((p) => p === rule.product) ?? rule.product;
    const lines = [];
    let missing = '';
    rule.entries.forEach((x) => {
      const raw = amount(x.amount);
      if (!raw) return;
      const swap = raw < 0 && rule.negative === 'swap';
      const side = swap ? (x.side === 'Dr' ? 'Cr' : 'Dr') : x.side;
      const value = swap ? Math.abs(raw) : raw;
      const role = roleByName(x.role);
      let code = roleGl(role, product, book.classification);
      let gl;
      if (code === null) {
        code = acct ? role.gl?.customer : role.gl?.nostro;
        gl = acct ? `${glName(code)} (${customerLabel(acct)})` : glName(code);
        if (acct && side === 'Dr') customerDebit = Math.max(customerDebit, value);
      } else gl = glName(code);
      if (!code) missing = missing || x.role;
      lines.push({ side, code: code || '—', gl: code ? gl : `${x.role}: not mapped`, amount: value });
    });
    if (missing) {
      const text = `Account role ${missing} has no GL account for ${product.toLowerCase()} in ${book.classification}. (BK-08)`;
      checks.push({ ok: false, text });
      return { book, result: 'Exception', checks, lines, rule, detail: text, code: 'BK-08' };
    }
    const held = rule.release === 'hold';
    const total = lines.filter((l) => l.side === 'Dr').reduce((s, l) => s + l.amount, 0);
    if (held) checks.push({ ok: true, text: 'The rule holds each journal for approval before it goes to the general ledger.' });
    return { book, result: held ? 'Held for approval' : 'Journal built', checks, lines, rule, detail: `${lines.length} lines · NGN ${fmtNum(total)} · ${rule.id}` };
  });

  // the customer account must fund a debit before anything posts (core banking, CB-01)
  let stop = null;
  if (acct && customerDebit > acct.balance) {
    stop = { code: 'CB-01', text: `Insufficient funds in ${customerLabel(acct)}: balance NGN ${fmtNum(acct.balance)}, debit NGN ${fmtNum(customerDebit)}. Nothing was posted in any book. (CB-01)` };
    books.forEach((b) => {
      if (b.result === 'Journal built' || b.result === 'Held for approval') {
        b.result = 'Exception';
        b.code = 'CB-01';
        b.detail = stop.text;
        b.checks.push({ ok: false, text: stop.text });
      }
    });
  }
  const journals = books.filter((b) => b.result === 'Journal built' || b.result === 'Held for approval').length;
  const exceptions = books.filter((b) => b.result === 'Exception').length;
  return { tb, books, journals, exceptions, stop };
}

// the event's overall status from its books
export const statusOf = (sim) => (sim.exceptions ? 'Exception' : sim.books.some((b) => b.result === 'Held for approval') ? 'Pending approval' : 'Posted');
export const RESULT_TONE = { 'Journal built': 'green', 'Held for approval': 'amber', 'Not applicable': 'slate', Exception: 'red', Skipped: 'slate' };
export { CLASSES };
