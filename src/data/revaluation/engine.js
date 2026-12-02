// Configuration › Market Risks › Revaluation: the rules (EGORA-BRD-REV-001 v0.3, sections 6, 9.1 and 9.6).
// Pure: no store, no React. Amounts are in the legal entity's base currency (NGN) unless a field says otherwise.

export const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const BOOKS = ['IFRS', 'Regulatory', 'Management'];

// one end-of-day run does every kind of revaluation (Table 25)
export const TYPES = [
  { key: 'sec', label: 'Securities: price revaluation', per: 'Position (ISIN + trading book)' },
  { key: 'fx', label: 'FX forwards and swaps: mark to market', per: 'Deal' },
  { key: 'mm', label: 'Money market and repo: fair value', per: 'Deal' },
  { key: 'fxr', label: 'FX revaluation of currency balances', per: 'Deal or position in foreign currency' },
];

// Table 16
export const ST = {
  valued: 'Valued',
  last: 'Flagged: last value kept',
  prev: 'Flagged: previous curve',
  rejected: 'Posting rejected',
  accepted: 'Accepted',
};
export const FLAGGED = [ST.last, ST.prev];

/** Table 8: what an accounting book does with the fair value difference, by measurement. */
export function bookRule(book, measurement) {
  if (book === 'Management') return { rule: 'Fair value change to management P&L', to: 'Management P&L' };
  const ifrs = measurement === 'AC' ? { rule: 'Disclosure only', to: null } : measurement === 'FVOCI' ? { rule: 'Fair value change to the OCI reserve', to: 'OCI' } : { rule: 'Fair value change to P&L', to: 'P&L' };
  return book === 'Regulatory' ? { rule: 'As IFRS', to: ifrs.to } : ifrs;
}

/** RV-04: Level 1 from the security's own market price, Level 2 from curves, Level 3 from a manually entered price. */
export const levelOf = (source, manualLevel = 'Level 3') => (source === 'price' ? 1 : source === 'manual' ? (manualLevel === 'Level 2' ? 2 : 3) : 2);

/** RV-02: fair value minus carrying amount (reverse and re-post: the full adjustment each run). */
export const adjustment = (fv, carrying) => r2(fv - carrying);

/** RV-03: foreign balance x (closing rate - the deal rate) under reverse and re-post; the daily movement uses the last revaluation rate. */
export const fxGain = (foreign, closing, from) => r2(foreign * (closing - from));

/**
 * The REVAL and FXREVAL lines of one snapshot, one per accounting book (Table 30). FX forwards and swaps are FVTPL in
 * every book and never translated (9.8). `amount` is what is posted; an AC book in IFRS keeps the difference for
 * disclosure only.
 */
export function postingLines(item, snap) {
  const meas = item.kind === 'fx' ? 'FVTPL' : item.measurement;
  const diff = r2(snap.fvBase - snap.carryingBase);
  const lines = BOOKS.map((book) => {
    const { rule, to } = bookRule(book, meas);
    return { book, measurement: meas, event: 'REVAL', rule, to, amount: to ? diff : 0, disclosure: to ? null : diff };
  });
  if (snap.fxGain != null) BOOKS.forEach((book) => lines.push({ book, measurement: meas, event: 'FXREVAL', rule: 'FX revaluation to P&L (IAS 21)', to: book === 'Management' ? 'Management P&L' : 'P&L', amount: snap.fxGain, disclosure: null }));
  return lines;
}

/** Run Summary (FR-RV-06): per revaluation type, counts and what was posted today to IFRS P&L, IFRS OCI and management P&L. */
export function summarise(rows) {
  const out = Object.fromEntries(TYPES.map((t) => [t.key, { ...t, items: 0, valued: 0, flagged: 0, postings: 0, ifrsPl: 0, ifrsOci: 0, mgmtPl: 0, rejected: 0 }]));
  rows.forEach(({ item, snap, status }) => {
    const add = (key) => {
      const s = out[key];
      s.items += 1;
      if (FLAGGED.includes(status) || (status === ST.accepted && snap.flagged)) s.flagged += 1;
      else if (status !== ST.rejected) s.valued += 1;
      if (status === ST.rejected) s.rejected += 1;
    };
    add(item.kind);
    if (snap.fxGain != null) add('fxr');
    if (status === ST.rejected) return;
    snap.lines.forEach((l) => {
      if (!l.to) return;
      const s = out[l.event === 'FXREVAL' ? 'fxr' : item.kind];
      s.postings += 1;
      if (l.book === 'IFRS' && l.to === 'P&L') s.ifrsPl += l.amount;
      if (l.book === 'IFRS' && l.to === 'OCI') s.ifrsOci += l.amount;
      if (l.book === 'Management') s.mgmtPl += l.amount;
    });
  });
  return TYPES.map((t) => {
    const s = out[t.key];
    return { ...s, ifrsPl: r2(s.ifrsPl), ifrsOci: r2(s.ifrsOci), mgmtPl: r2(s.mgmtPl), status: s.flagged ? `Done, ${s.flagged} flagged` : s.rejected ? `Done, ${s.rejected} rejected` : 'Done' };
  });
}

/** 9.2 step 5: each buy deal's share, pro-rata to the nominal it holds; any rounding remainder goes to the largest holding. */
export function shareOut(total, deals) {
  const held = deals.reduce((n, d) => n + d.nominal, 0) || 1;
  const parts = deals.map((d) => r2((total * d.nominal) / held));
  const rest = r2(total - parts.reduce((n, p) => n + p, 0));
  if (rest && deals.length) {
    const big = deals.reduce((b, d, i) => (d.nominal > deals[b].nominal ? i : b), 0);
    parts[big] = r2(parts[big] + rest);
  }
  return parts;
}
