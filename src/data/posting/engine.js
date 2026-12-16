/*
 * Posting — the engine (spec §8.5) and every check (§7.2, §8.3, §8.5, §10.3). Pure functions over plain records.
 */
import { GROUPS, MAPPING, MAPPING_KEYS, NOSTRO_FX, NOSTRO_NGN, SUSPENSE, accountOf, fmtNum } from './reference.js';

const round2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

/* ---------- resolve one entry's account (§5.2) ---------- */
export function resolve(entry, ccy = 'NGN') {
  if (entry.res === 'NOSTRO') return { code: ccy === 'NGN' ? NOSTRO_NGN : NOSTRO_FX };
  if (entry.res === 'SUSPENSE') return { code: SUSPENSE };
  if (entry.res === 'PRODUCT_GL') return MAPPING[entry.acct] ? { code: MAPPING[entry.acct] } : { code: null, text: `(unmapped: ${entry.acct || '—'})` };
  if (entry.res === 'FIXED_GL') return accountOf(entry.acct) ? { code: entry.acct } : { code: null, text: '(no account chosen)' };
  return { code: null, text: '(unresolved)' };
}

/* ---------- generate(rule, event) → groups (§8.5) ---------- */
export function generate(entries, sample) {
  const groups = {};
  (entries ?? []).forEach((e, i) => {
    const amount = round2((Number(sample.amounts?.[e.amt]) || 0) * (Number(e.pct ?? 100) / 100));
    if (!amount) return;
    const r = resolve(e, sample.ccy);
    const g = (groups[e.g] ??= { g: e.g, lines: [] });
    g.lines.push({ i, dc: e.dc, res: e.res, code: r.code, text: r.text, amount, narr: (e.narr || '').replaceAll('{ref}', sample.ref || '') });
  });
  return GROUPS.filter((g) => groups[g]).map((g) => {
    const x = groups[g];
    const debit = round2(x.lines.filter((l) => l.dc === 'D').reduce((t, l) => t + l.amount, 0));
    const credit = round2(x.lines.filter((l) => l.dc === 'C').reduce((t, l) => t + l.amount, 0));
    return {
      ...x,
      debit,
      credit,
      balanced: Math.abs(debit - credit) < 0.005,
      unresolved: x.lines.some((l) => !l.code),
      closed: [...new Set(x.lines.filter((l) => l.code && accountOf(l.code)?.status !== 'Active').map((l) => l.code))],
    };
  });
}

// the groups a rule's entries use, in order
export const groupsUsed = (entries) => GROUPS.filter((g) => (entries ?? []).some((e) => e.g === g));

/* ---------- findings at simulation and before submission (§8.5) ---------- */
// otherActive: the active rule of the same event, when it is not this record (it is retired when this version is approved)
export function findings(rule, event, sample, otherActive = null) {
  const out = [];
  const add = (text, block = true) => out.push({ text, block });
  if (!String(rule.name ?? '').trim()) add('Rule needs a name.');
  const entries = rule.entries ?? [];
  if (!entries.some((e) => e.dc === 'D') || !entries.some((e) => e.dc === 'C')) add('Add at least one debit and one credit entry.');
  const carried = new Set((event?.amounts ?? []).map((a) => a.name));
  entries.forEach((e, i) => {
    if (e.amt && !carried.has(e.amt)) add(`Entry ${i + 1}: amount "${e.amt}" is not carried by ${event?.key ?? 'the event'}.`);
    if ((e.res === 'FIXED_GL' || e.res === 'PRODUCT_GL') && !e.acct) add(`Entry ${i + 1}: choose an account.`);
  });
  const groups = generate(entries, sample);
  groups.forEach((g) => {
    if (!g.balanced) add(`Group ${g.g} does not balance: debits ${fmtNum(g.debit)} vs credits ${fmtNum(g.credit)}.`);
    if (g.unresolved) add(`Group ${g.g} has an account that does not resolve.`);
    g.closed.forEach((code) => add(`Group ${g.g} posts to ${accountOf(code)?.name} (${code}), which is closed in the general ledger. (PST-006)`));
  });
  groupsUsed(entries).forEach((g) => {
    if (!rule.release?.groups?.[g]) add(`Group ${g} has no release configuration.`, false);
  });
  if (otherActive) add(`Another active rule ("${otherActive.name}") matches the same event. It will be retired when this version is approved.`, false);
  return { groups, list: out, blocking: out.some((f) => f.block) };
}

/* ---------- the Entries step's helpers (§8.3.1) ---------- */
const lastGroup = (entries) => groupsUsed(entries).slice(-1)[0] ?? 'A';
const amountLabel = (event, name) => (event?.amounts ?? []).find((a) => a.name === name)?.label ?? name;
export const defaultPair = (event, g = 'A') => {
  const amt = event?.amounts?.[0]?.name ?? '';
  const narr = `{ref} ${amountLabel(event, amt).toLowerCase()}`;
  return [
    { g, dc: 'D', res: 'NOSTRO', acct: '', amt, pct: 100, narr },
    { g, dc: 'C', res: 'PRODUCT_GL', acct: MAPPING_KEYS[0], amt, pct: 100, narr },
  ];
};
export const addPair = (entries, event) => [...entries, ...defaultPair(event, lastGroup(entries))];

// per named amount, the debit % less the credit %: a group whose nets are all zero balances whatever the amounts
const nets = (entries, g) => {
  const n = {};
  entries.filter((e) => e.g === g).forEach((e) => (n[e.amt] = (n[e.amt] ?? 0) + (e.dc === 'D' ? 1 : -1) * Number(e.pct ?? 100)));
  return n;
};
const balancing = (entries, g, event) => {
  const add = [];
  Object.entries(nets(entries, g)).forEach(([amt, net]) => {
    if (Math.abs(net) < 1e-9) return;
    const dc = net > 0 ? 'C' : 'D';
    const like = entries.find((e) => e.g === g && e.amt === amt && e.dc === dc);
    add.push({
      g,
      dc,
      res: like?.res ?? (dc === 'D' ? 'NOSTRO' : 'PRODUCT_GL'),
      acct: like?.acct ?? (dc === 'D' ? '' : MAPPING_KEYS[0]),
      amt,
      pct: Math.abs(net),
      narr: like?.narr ?? `{ref} ${amountLabel(event, amt).toLowerCase()}`,
    });
  });
  return add;
};
export const isBalancedGroup = (entries, g) => Object.values(nets(entries, g)).every((n) => Math.abs(n) < 1e-9) && entries.some((e) => e.g === g && e.dc === 'D') && entries.some((e) => e.g === g && e.dc === 'C');
// Balance it for me: the entries each unbalanced group needs
export const balanceAll = (entries, event) => groupsUsed(entries).reduce((acc, g) => [...acc, ...balancing(acc, g, event)], entries);
// + Single entry: a group missing a side gets exactly the missing entry; a balanced group gets an entry with its matching credit
export function addSingle(entries, event) {
  const g = lastGroup(entries);
  if (!entries.length) return defaultPair(event, 'A');
  if (isBalancedGroup(entries, g)) return [...entries, ...defaultPair(event, g)];
  return [...entries, ...balancing(entries, g, event)];
}

// the same two buttons inside one transaction group of the Entries canvas
export const addPairTo = (entries, event, g) => [...entries, ...defaultPair(event, g)];
// + Single entry adds exactly one entry (the user's call, 14 Dec 2026, over spec §8.3.1): the one that balances an
// out-of-balance group, or a plain debit on a balanced or empty group (Balance it for me then offers its credit)
export function addSingleTo(entries, event, g) {
  const fix = entries.some((e) => e.g === g) && !isBalancedGroup(entries, g) ? balancing(entries, g, event)[0] : null;
  return [...entries, fix ?? defaultPair(event, g)[0]];
}

/* ---------- rule defaults (§8.3.2) ---------- */
export const defaultGroupRelease = () => ({ mode: 'ASYNC', wait: 30, retries: 3, funds: 'None', after: '' });
export const defaultRelease = () => ({ groups: { A: { mode: 'SYNC', wait: 30, retries: 0, funds: 'Enquiry', after: '' } }, order: 'Sequential', onFail: 'Stop and hold', cutoff: 'Queue' });
export const defaultNotify = () => ({ posted: ['Dealer (originating user)'], rejected: ['Originating user', 'Finance operations queue'], unknown: ['Finance operations queue'], held: ['Releaser role'] });
export const ruleIdFor = (key, taken) => {
  const base = `RULE-${key.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`;
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
};
export function newRuleDraft(event, today) {
  return {
    id: '',
    name: event ? `${event.label}` : '',
    source: 'Policy',
    event: event?.key ?? '',
    version: '1.0',
    state: 'DRAFT',
    effective: today,
    entries: event?.suggest ? event.suggest.map((e) => ({ pct: 100, acct: '', ...e })) : defaultPair(event, 'A'),
    release: defaultRelease(),
    dup: { action: 'Hold', window: 10 },
    notify: defaultNotify(),
    simulation: null,
    log: [],
  };
}
// every group used has a release setting (a new group defaults to ASYNC)
export const ensureRelease = (rule) => {
  const groups = { ...(rule.release?.groups ?? {}) };
  groupsUsed(rule.entries).forEach((g) => (groups[g] ??= defaultGroupRelease()));
  return { ...rule, release: { ...rule.release, groups } };
};
export const releaseText = (rule) =>
  groupsUsed(rule.entries)
    .map((g) => `${g}: ${rule.release?.groups?.[g]?.mode ?? '—'}`)
    .join(' · ');
export const entriesText = (rule) => {
  const n = groupsUsed(rule.entries).length;
  return `${rule.entries.length} in ${n} group${n === 1 ? '' : 's'}`;
};
// the step-gate checks of the Entries step
export function entriesProblems(entries, event, sample) {
  const out = [];
  entries.forEach((e, i) => {
    if ((e.res === 'FIXED_GL' || e.res === 'PRODUCT_GL') && !e.acct) out.push(`Entry ${i + 1}: choose an account.`);
  });
  generate(entries, sample).forEach((g) => {
    if (!g.balanced) out.push(`Group ${g.g} does not balance: debits ${fmtNum(g.debit)} vs credits ${fmtNum(g.credit)}.`);
    if (g.unresolved) out.push(`Group ${g.g} has an account that does not resolve.`);
    g.closed.forEach((code) => out.push(`Group ${g.g} posts to ${accountOf(code)?.name} (${code}), which is closed in the general ledger. (PST-006)`));
  });
  if (!entries.some((e) => e.dc === 'D') || !entries.some((e) => e.dc === 'C')) out.push('Add at least one debit and one credit entry.');
  return out;
}

/* ---------- posting event checks (§7.2) ---------- */
// the accounting attributes an event carries beside its amounts
export const EVENT_ATTRS = ['eventType', 'description', 'category', 'property', 'retroactivity', 'bookingMethod', 'prompt', 'fee', 'triggers', 'services'];
export const attrsPick = (v) => ({ eventType: v.eventType, description: String(v.description ?? '').trim(), category: v.category, property: v.property, retroactivity: v.retroactivity, bookingMethod: v.bookingMethod || 'N/A', prompt: v.prompt, fee: Boolean(v.fee), triggers: [...(v.triggers ?? [])], services: [...(v.services ?? [])] });
export function validateEvent(v, { events, rules, editing }) {
  const e = {};
  if (!editing && String(v.label ?? '').trim()) {
    if (!/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/.test(v.key ?? '')) e.key = 'Event key: lower-case words joined by dots, for example bond.maturity.';
    else if (events.some((x) => x.key === v.key)) e.key = `An event with the key ${v.key} already exists.`;
  }
  if (!String(v.label ?? '').trim()) e.label = 'Give the event a name.';
  if (!v.product) e.product = 'Choose the product.';
  if (!(v.services ?? []).length) e.services = 'Pick at least one service.';
  if (!v.module) e.module = 'Choose the module.';
  if (!v.eventType) e.eventType = 'Choose the event type.';
  if (!v.category) e.category = 'Choose the event category.';
  if (!v.property) e.property = 'Choose the event property.';
  if (!v.retroactivity) e.retroactivity = 'Choose the retroactivity.';
  if (v.category === 'INVENTORY' && !v.bookingMethod) e.bookingMethod = 'An inventory event needs a booking method.';
  if (!v.prompt) e.prompt = 'Choose when the event is prompted.';
  if (!(v.triggers ?? []).length) e.triggers = 'Pick at least one trigger event.';
  const amounts = v.amounts ?? [];
  if (!amounts.length) e.amounts = 'An event must carry at least one named amount.';
  amounts.forEach((a, i) => {
    if (!/^[a-z][A-Za-z0-9]*$/.test(a.name ?? '')) e[`amt${i}.name`] = `Amount name "${a.name ?? ''}": one word starting with a small letter, for example faceValue.`;
    if (!String(a.label ?? '').trim()) e[`amt${i}.label`] = `Give the amount ${a.name || i + 1} a label.`;
    if (!(Number(a.sample) > 0)) e[`amt${i}.sample`] = `Give ${a.name || `amount ${i + 1}`} a sample value above zero, so rules can be simulated.`;
  });
  const names = amounts.map((a) => a.name).filter(Boolean);
  if (new Set(names).size !== names.length) e.amounts = 'Two amounts have the same name.';
  if (editing) {
    const before = events.find((x) => x.key === v.key);
    (before?.amounts ?? []).forEach((a) => {
      if (names.includes(a.name)) return;
      const user = rules.find((r) => r.state !== 'RETIRED' && r.event === v.key && r.entries.some((x) => x.amt === a.name));
      if (user) e.amounts = `The amount ${a.name} is used by the rule ${user.id}, so it cannot be removed.`;
    });
    const attrs = (x) => EVENT_ATTRS.map((k) => JSON.stringify(x[k] ?? null)).join('|');
    const same = before && attrs(before) === attrs(v) && JSON.stringify({ label: before.label, module: before.module, product: before.product, amounts: before.amounts, ref: before.ref }) === JSON.stringify({ label: v.label, module: v.module, product: v.product, amounts: amounts.map((a) => ({ name: a.name, label: a.label, sample: Number(a.sample) })), ref: v.ref });
    if (same && !Object.keys(e).length) e.form = 'Nothing has changed.';
  }
  return e;
}

/* ---------- manual journal checks (§10.3) ---------- */
export function validateManual(v, today) {
  const e = {};
  if (!v.date) e.date = 'Value date is required.';
  else if (v.date < `${today.slice(0, 7)}-01`) e.date = 'Value date is in a closed accounting period. (PST-008)';
  if (!String(v.narrative ?? '').trim() || !String(v.ref ?? '').trim()) e.reason = 'Reason is required: give the narrative and a reference. (PST-009)';
  const lines = v.lines ?? [];
  if (!lines.some((l) => l.side === 'Debit') || !lines.some((l) => l.side === 'Credit')) e.lines = 'A journal needs at least one debit line and one credit line. (PST-002)';
  else if (lines.some((l) => !(Number(l.amount) > 0))) e.lines = 'Every line needs an amount above zero.';
  else {
    const d = round2(lines.filter((l) => l.side === 'Debit').reduce((t, l) => t + Number(l.amount), 0));
    const c = round2(lines.filter((l) => l.side === 'Credit').reduce((t, l) => t + Number(l.amount), 0));
    if (Math.abs(d - c) >= 0.005) e.lines = `Debits and credits are not equal: difference ${fmtNum(Math.abs(d - c))}. (PST-001)`;
  }
  const closed = lines.find((l) => l.account && accountOf(l.account)?.status !== 'Active');
  if (closed) e.account = `GL account ${closed.account} is closed in the general ledger. (PST-006)`;
  lines.forEach((l, i) => {
    if (!l.account) e[`line${i}`] = 'Choose an account.';
  });
  return e;
}

export const debitTotal = (lines) => round2((lines ?? []).filter((l) => l.side === 'Debit').reduce((t, l) => t + Number(l.amount || 0), 0));
export const creditTotal = (lines) => round2((lines ?? []).filter((l) => l.side === 'Credit').reduce((t, l) => t + Number(l.amount || 0), 0));
export { round2 };
