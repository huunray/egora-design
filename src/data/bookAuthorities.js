import { createApprovalStore, seedActivity } from './approvalStore.js';
import { ADMIN_BASE, ADMIN_ROLE_ID } from './adminAccess.js';
import { liveRoles, roleName } from './systemRoles.js';
import { allTradingBooks, findBook } from './tradingBooks.js';

/*
 * Book Authority: which trading books each system role may use. One record per role
 * { roleId, books: [{ bookId, access }] }, access VIEW (see the book and its deals) or TRADE (view + book deals).
 * A role with no entry for a book can't see it. Every change is submitted for approval (maker-checker).
 */

export const BOOK_AUTHORITY_BASE = `${ADMIN_BASE}/book-authority`;
export const ACCESS_LABEL = { VIEW: 'View', TRADE: 'View + Trade' };

const books = allTradingBooks();
const active = books.filter((b) => b.status === 'Active');
const byName = (re) => active.filter((b) => re.test(b.name));
const view = (list) => list.map((b) => ({ bookId: b.id, access: 'VIEW' }));
const trade = (list) => list.map((b) => ({ bookId: b.id, access: 'TRADE' }));
// trade on `t`, view on the rest of `all`
const mix = (t, all = active) => [...trade(t), ...view(all.filter((b) => !t.includes(b)))];

const FX = byName(/FX|Frontier/);
const RATES = byName(/Rates|Bonds|Treasury Bills/);
const MM = byName(/Money Market|Deposits|Repo/);
const NG = byName(/^Nigeria/);

// role name → books
const GRANTS = {
  Admin: trade(books),
  'Treasury Head': view(active),
  Trader: mix([...RATES, ...FX], [...RATES, ...FX, ...MM]),
  'Treasury Dealer': trade([...FX, ...MM]),
  'Sales-Person': mix(byName(/FX Spot|Nigeria FX/), FX),
  'Back Office': view(active),
  'Middle Office': view(active),
  'Risk Manager': view(active),
  Auditor: view(books),
  'Compliance Officer': view(active),
  Settlements: view(active),
  Finance: view(active),
  'Credit Officer': view(byName(/Credit|Loans/)),
  'Product Controller': view(active),
  'Relationship Manager': view(NG),
  Approver: view(active),
  'Market Risk Analyst': view(active),
  'Read Only': view(active),
};

const SEED = liveRoles().map((role) => ({
  id: `BA-${role.id}`,
  roleId: role.id,
  books: GRANTS[role.name] ?? [],
  status: 'Active',
  pending: null,
  createdAt: role.createdAt,
  updatedAt: role.updatedAt,
  activity: seedActivity({ createdBy: 'Sarah Ojomo', createdAt: role.createdAt, approvedBy: 'Omotoyosi Iodeyeyiwa', approvedAt: role.createdAt.replace(/T\d\d/, 'T16') }),
}));

const bookName = (id) => findBook(id)?.name ?? id;
const accessText = (a) => (a ? ACCESS_LABEL[a] : '—');

// [{ field: book name, from, to }] for every book whose access differs
export function bookChanges(before = [], after = []) {
  const b = new Map(before.map((x) => [x.bookId, x.access]));
  const a = new Map(after.map((x) => [x.bookId, x.access]));
  return [...new Set([...b.keys(), ...a.keys()])].filter((k) => b.get(k) !== a.get(k)).map((k) => ({ field: bookName(k), from: accessText(b.get(k)), to: accessText(a.get(k)) }));
}

// a change another administrator submitted, so approvals can be tried
const traderIdx = SEED.findIndex((r) => r.roleId === 'SR-0003');
if (traderIdx >= 0) {
  const r = SEED[traderIdx];
  const next = [...r.books, ...trade(byName(/^(Hedging|Structured Products) Book/))];
  const changes = bookChanges(r.books, next);
  SEED[traderIdx] = {
    ...r,
    status: 'Pending approval',
    pending: { type: 'edit', by: 'Sarah Ojomo', at: '2026-10-24T11:20:00', values: { books: next }, changes, previousStatus: 'Active' },
    activity: [{ id: 'p1', action: 'Edited and submitted for approval', by: 'Sarah Ojomo', at: '2026-10-24T11:20:00', changes }, ...r.activity],
  };
}

export const bookAuthorityStore = createApprovalStore({
  seed: SEED,
  fields: { books: 'Books' },
  display: (_, v) => `${v.length} book${v.length === 1 ? '' : 's'}`,
  audit: { object: 'Book Authority', id: (r) => r.roleId, name: (r) => roleName(r.roleId) },
});

export const useBookAuthorities = bookAuthorityStore.use;
export const bookAuthorityFor = (roleId) => bookAuthorityStore.find((r) => r.roleId === roleId);
export const roleBooks = (roleId) => bookAuthorityFor(roleId)?.books ?? [];

/**
 * Submit a role's new book list for approval. A role saved after start-up has no record yet: one is created
 * empty first, so the change still reads as an edit. Returns the number of books changed.
 */
export function submitBookAuthority(roleId, next) {
  let rec = bookAuthorityFor(roleId);
  if (!rec) rec = bookAuthorityStore.insert({ roleId, books: [] }, {}, 'Created');
  const changes = bookChanges(rec.books, next);
  if (!changes.length) return 0;
  bookAuthorityStore.submitEdit(rec.id, { books: next });
  // record the change book by book instead of "12 books → 13 books"
  bookAuthorityStore.amend(rec.id, (r) => ({ ...r, pending: { ...r.pending, changes }, activity: [{ ...r.activity[0], changes }, ...r.activity.slice(1)] }));
  return changes.length;
}

export const bookAuthorityApproval = { approve: (id) => bookAuthorityStore.approve(id), reject: (id, reason) => bookAuthorityStore.reject(id, reason) };

// the access a set of roles has on a book: TRADE, VIEW or null (Admin always trades)
export function bookAccessFor(roleIds, bookId) {
  if (roleIds.includes(ADMIN_ROLE_ID)) return 'TRADE';
  const levels = roleIds.map((id) => roleBooks(id).find((b) => b.bookId === bookId)?.access);
  return levels.includes('TRADE') ? 'TRADE' : levels.includes('VIEW') ? 'VIEW' : null;
}
