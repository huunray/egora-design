/*
 * Configuration › Business Rules: pure helpers for one decision (When / If / Then).
 * Used by the decision editor, the workspace, the read-only views and the store. No React, no store access:
 * the vocabulary (terms) and the rule are always passed in.
 *
 * Exports
 *   BUSINESS_DATE, NEXT_EFFECTIVE         demo business date (12/11/2026) and the effective-date prefill (13/11/2026)
 *   OPERATORS_BY_TYPE, opLabel(op, type)  operators per term type, and the words for one
 *   AGENTS, EXCEPTION_TYPES, EXC_CLASSES, SEVERITIES, ACTION_TYPES
 *   termOf(vocabulary, id), outputOf(rule, name), isComparable(term)
 *   defaultValueFor(term, op?), defaultOpFor(term), newCondition(term, vocabulary?), nextUnusedTerm(decision, vocabulary, ruleTerms?)
 *   newGroup(decision, vocabulary, ruleTerms?), newAction(type, rule, decision), defaultActionFor(rule, decision)
 *   setOutputs(rule), outputValueDefault(output)
 *   blankDecision(rule, vocabulary, extras?)
 *   plainLanguage(decision, rule, vocabulary), expressionOf(decision, vocabulary)
 *   conditionKey(decision), validateDecision(decision, rule, version, vocabulary)  → first error message or null
 */

export const BUSINESS_DATE = '2026-11-12';
export const NEXT_EFFECTIVE = '2026-11-13';

export const OPERATORS_BY_TYPE = {
  list: [
    { op: '=', label: 'is' },
    { op: '!=', label: 'is not' },
    { op: 'in', label: 'is one of' },
  ],
  number: [
    { op: '=', label: '=' },
    { op: '!=', label: '≠' },
    { op: '>', label: 'more than' },
    { op: '>=', label: 'at least' },
    { op: '<', label: 'less than' },
    { op: '<=', label: 'at most' },
  ],
  date: [
    { op: '=', label: 'is' },
    { op: '<', label: 'is before' },
    { op: '<=', label: 'is on or before' },
    { op: '>', label: 'is after' },
    { op: '>=', label: 'is on or after' },
  ],
};
OPERATORS_BY_TYPE.amount = OPERATORS_BY_TYPE.number;

const opsOf = (type) => OPERATORS_BY_TYPE[type] ?? OPERATORS_BY_TYPE.list;
export const opLabel = (op, type) => opsOf(type).find((o) => o.op === op)?.label ?? op;
// the words used inside a sentence ("is more than", "is at least" …)
const SENTENCE_OPS = { '=': 'is', '!=': 'is not', '>': 'is more than', '>=': 'is at least', '<': 'is less than', '<=': 'is at most' };
const sentenceOp = (op, type) => (type === 'date' || type === 'list' ? opLabel(op, type) : SENTENCE_OPS[op] ?? op);

export const SEVERITIES = ['Error', 'Warning', 'Info'];
export const EXC_CLASSES = ['BLOCKING', 'WARNING', 'INFO'];
export const AGENTS = ['Off-market rate reviewer', 'Counterparty eligibility advisor', 'Confirmation matching assistant', 'Payment screening assistant'];
export const EXCEPTION_TYPES = ['Settlement failure', 'Missing confirmation', 'Rate tolerance breach', 'Static data mismatch', 'Late booking'];
export const ACTION_TYPES = [
  { type: 'SET', label: 'Set an output' },
  { type: 'REASON', label: 'Add a reason' },
  { type: 'REFER', label: 'Refer to an AI agent' },
  { type: 'EXC', label: 'Raise an exception' },
];

/* ---------- terms and outputs ---------- */

export const termOf = (vocabulary, id) => (vocabulary ?? []).find((t) => t.id === id);
export const isComparable = (term) => ['number', 'amount', 'date'].includes(term?.type);
export const outputOf = (rule, name) => (rule?.outputs ?? []).find((o) => o.name === name);
// outputs a SET action can write ("Reasons" and "Referral" are filled by their own actions)
export const setOutputs = (rule) => (rule?.outputs ?? []).filter((o) => !/^reasons?$|^referral$/i.test(o.name));
export const outputValueDefault = (output) => {
  if (!output) return '';
  if (output.values?.length) return output.values.includes('No') ? 'No' : output.values[0];
  return /%/.test(output.name) ? '2' : /account/i.test(output.name) ? 'Suspense – unmatched entries' : 'Review';
};

export function defaultOpFor(term) {
  if (term?.type === 'date') return '<=';
  if (term?.type === 'number' || term?.type === 'amount') return '>';
  return '=';
}

// a real value for a term (never blank), so a new or changed condition is always complete
export function defaultValueFor(term, op) {
  if (!term) return '';
  if (term.type === 'list') {
    const vals = term.values ?? [];
    if (op === 'in') return vals.slice(0, Math.min(2, vals.length));
    return vals[0] ?? '';
  }
  if (term.type === 'date') return NEXT_EFFECTIVE;
  if (term.type === 'amount') return '1000000';
  const l = `${term.id} ${term.label}`.toLowerCase();
  if (/tenor|days/.test(l)) return '365';
  if (/%|deviation|rate/.test(l)) return '0.5';
  return '1';
}

export function newCondition(term) {
  const op = defaultOpFor(term);
  return { term: term?.id ?? '', op, against: 'VALUE', value: defaultValueFor(term, op) };
}

const condsOf = (decision) => [...(decision?.when?.conds ?? []), ...(decision?.when?.groups ?? []).flatMap((g) => g.conds ?? [])];

/* ---------- joins: each condition after the first is AND or OR (17 Nov 2026) ----------
 * A condition's own `join` wins; older decisions without one follow the decision's mode (ANY → OR, else AND).
 * AND binds before OR: "A AND B OR C" is (A and B) or C. Actions are DO (the conditions hold) or ELSE (they don't). */
export const condJoin = (when, i) => (i === 0 ? 'IF' : when?.conds?.[i]?.join ?? (when?.mode === 'ANY' ? 'OR' : 'AND'));
// the conditions cut at each OR: the decision holds when every condition of any one chain holds
export function chainsOf(when) {
  const chains = [];
  (when?.conds ?? []).forEach((c, i) => {
    if (i === 0 || condJoin(when, i) === 'OR') chains.push([c]);
    else chains[chains.length - 1].push(c);
  });
  return chains;
}
export const isElse = (a) => a?.branch === 'ELSE';

// the next active term the decision doesn't use yet (the rule's own terms first)
export function nextUnusedTerm(decision, vocabulary, ruleTerms) {
  const used = new Set(condsOf(decision).map((c) => c.term));
  const active = (vocabulary ?? []).filter((t) => t.status !== 'Deprecated');
  const preferred = ruleTerms?.length ? ruleTerms.map((id) => termOf(active, id)).filter(Boolean) : [];
  return [...preferred, ...active].find((t) => !used.has(t.id)) ?? active[0];
}

export function newGroup(decision, vocabulary, ruleTerms) {
  const a = nextUnusedTerm(decision, vocabulary, ruleTerms);
  const withA = { ...decision, when: { ...decision.when, conds: [...(decision.when?.conds ?? []), newCondition(a)] } };
  const b = nextUnusedTerm(withA, vocabulary, ruleTerms);
  return { mode: 'ANY', conds: [newCondition(a), newCondition(b)] };
}

// the next output the decision doesn't set yet, else a review reason
export function defaultActionFor(rule, decision) {
  const set = new Set((decision?.then ?? []).filter((a) => a.type === 'SET').map((a) => a.output));
  const out = setOutputs(rule).find((o) => !set.has(o.name));
  if (out) return { type: 'SET', output: out.name, value: outputValueDefault(out) };
  return { type: 'REASON', code: 'REVIEW_NEEDED', severity: 'Warning' };
}

export function newAction(type, rule, decision) {
  if (type === 'SET') {
    const a = defaultActionFor(rule, decision);
    if (a.type === 'SET') return a;
    const out = setOutputs(rule)[0];
    return { type: 'SET', output: out?.name ?? '', value: outputValueDefault(out) };
  }
  if (type === 'REFER') return { type: 'REFER', agent: AGENTS[0] };
  if (type === 'EXC') return { type: 'EXC', excClass: 'BLOCKING', excType: EXCEPTION_TYPES[0] };
  return { type: 'REASON', code: 'REVIEW_NEEDED', severity: 'Warning' };
}

let seq = 0;
export function blankDecision(rule, vocabulary, extras = {}) {
  const base = { when: { mode: 'ALL', conds: [], groups: [] }, then: [] };
  const term = nextUnusedTerm(base, vocabulary);
  const d = {
    id: `D${Date.now().toString(36)}${(seq++).toString(36)}`,
    name: 'New decision',
    description: 'Describe what this decision checks.',
    owner: rule?.owner ?? '',
    priority: 50,
    effective: NEXT_EFFECTIVE,
    enabled: true,
    when: { mode: 'ALL', conds: term ? [newCondition(term)] : [], groups: [] },
    then: [],
    ...extras,
  };
  if (!extras.then) d.then = [defaultActionFor(rule, d)];
  return d;
}

/* ---------- plain language and expression ---------- */

const numFmt = (v) => {
  const n = Number(String(v).replace(/,/g, ''));
  return String(v).trim() !== '' && Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: 6 }) : String(v);
};
const dateFmt = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : v ?? '');
// "Far-leg value date" → "far-leg value date"; "KYC status" stays
const lowerFirst = (s = '') => (s.length > 1 && s[1] === s[1].toUpperCase() && /[A-Z]/.test(s[1]) ? s : s.charAt(0).toLowerCase() + s.slice(1));
const listWords = (xs, joiner = 'or') => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${joiner} ${xs[xs.length - 1]}`);

function valueWords(term, v) {
  if (Array.isArray(v)) return listWords(v.map((x) => valueWords(term, x)));
  if (term?.type === 'date') return dateFmt(v);
  if (term?.type === 'number' || term?.type === 'amount') return numFmt(v);
  return String(v ?? '');
}

export function condWords(c, vocabulary) {
  const t = termOf(vocabulary, c.term);
  const name = lowerFirst(t?.label ?? c.term ?? '…');
  const op = sentenceOp(c.op, t?.type ?? 'list');
  if (c.against === 'TERM') return `${name} ${op} ${lowerFirst(termOf(vocabulary, c.term2)?.label ?? c.term2 ?? '…')}`;
  return `${name} ${op} ${valueWords(t, c.value)}`;
}

function actionWords(a) {
  if (a.type === 'SET') return `set ${a.output || '…'} to ${a.value || '…'}`;
  if (a.type === 'REASON') return `add reason ${a.code || '…'} (${a.severity || 'Warning'})`;
  if (a.type === 'REFER') return `refer to the ${a.agent || '…'}`;
  if (a.type === 'EXC') return `raise a ${a.excClass || 'BLOCKING'} exception (${a.excType || '…'})`;
  return '';
}

// "If product is FX Swap and far-leg value date is on or before near-leg value date, then set Valid to No and add reason SWAP_LEG_ORDER (Error)."
export function plainLanguage(decision, rule, vocabulary) {
  if (!decision) return '';
  const when = decision.when ?? { mode: 'ALL', conds: [], groups: [] };
  const join = when.mode === 'ANY' ? 'or' : 'and';
  let text = (when.conds ?? []).map((c, i) => `${i ? ` ${condJoin(when, i).toLowerCase()} ` : ''}${condWords(c, vocabulary)}`).join('');
  for (const g of when.groups ?? []) {
    const inner = (g.conds ?? []).map((c) => condWords(c, vocabulary));
    if (!inner.length) continue;
    const words = inner.length === 1 ? inner[0] : `${g.mode === 'ALL' ? 'all of' : 'either'} ${inner.join(g.mode === 'ALL' ? ' and ' : ' or ')}`;
    text = text ? `${text} ${join} ${words}` : words;
  }
  const ifPart = text ? `If ${text}` : 'Always';
  const acts = (decision.then ?? []).filter((a) => !isElse(a)).map(actionWords).filter(Boolean);
  const otherwise = (decision.then ?? []).filter(isElse).map(actionWords).filter(Boolean);
  const thenPart = acts.length ? `then ${listWords(acts, 'and')}` : 'then do nothing';
  return `${ifPart}, ${thenPart}${otherwise.length ? `; otherwise ${listWords(otherwise, 'and')}` : ''}.`;
}

const exprValue = (term, v) => {
  if (Array.isArray(v)) return `(${v.map((x) => exprValue(term, x)).join(', ')})`;
  if (term?.type === 'number' || term?.type === 'amount') return String(v ?? '').replace(/,/g, '') || '?';
  return `"${v ?? ''}"`;
};
const EXPR_OPS = { '=': '=', '!=': '!=', in: 'IN', '>': '>', '>=': '>=', '<': '<', '<=': '<=' };

function condExpr(c, vocabulary) {
  const t = termOf(vocabulary, c.term);
  const rhs = c.against === 'TERM' ? c.term2 || '?' : exprValue(t, c.value);
  return `${c.term || '?'} ${EXPR_OPS[c.op] ?? c.op} ${rhs}`;
}

// product = "FX Swap" AND farVd <= nearVd → Valid := "No"; REASON SWAP_LEG_ORDER (Error)
export function expressionOf(decision, vocabulary) {
  if (!decision) return '';
  const when = decision.when ?? { mode: 'ALL', conds: [], groups: [] };
  const J = when.mode === 'ANY' ? ' OR ' : ' AND ';
  const parts = [];
  const top = (when.conds ?? []).map((c, i) => `${i ? ` ${condJoin(when, i)} ` : ''}${condExpr(c, vocabulary)}`).join('');
  if (top) parts.push(top);
  for (const g of when.groups ?? []) {
    const inner = (g.conds ?? []).map((c) => condExpr(c, vocabulary));
    if (inner.length) parts.push(`(${inner.join(g.mode === 'ALL' ? ' AND ' : ' OR ')})`);
  }
  const actText = (a) => {
    if (a.type === 'SET') return `${a.output} := "${a.value}"`;
    if (a.type === 'REASON') return `REASON ${a.code} (${a.severity})`;
    if (a.type === 'REFER') return `REFER "${a.agent}"`;
    if (a.type === 'EXC') return `EXCEPTION ${a.excClass} "${a.excType}"`;
    return '';
  };
  const acts = (decision.then ?? []).filter((a) => !isElse(a)).map(actText);
  const otherwise = (decision.then ?? []).filter(isElse).map(actText);
  return `${parts.length ? parts.join(J) : 'TRUE'} → ${acts.join('; ') || '∅'}${otherwise.length ? ` ELSE → ${otherwise.join('; ')}` : ''}`;
}

/* ---------- validation (spec §5.4.1, §11) ---------- */

const filled = (v) => (Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== '');
const condComplete = (c) => filled(c.term) && filled(c.op) && (c.against === 'TERM' ? filled(c.term2) : filled(c.value));
const actionComplete = (a) =>
  a.type === 'SET' ? filled(a.output) && filled(a.value) : a.type === 'REASON' ? filled(a.code) && filled(a.severity) : a.type === 'REFER' ? filled(a.agent) : a.type === 'EXC' ? filled(a.excClass) && filled(a.excType) : false;

// one string per condition set, order-free (used to keep posting decisions unique)
export function conditionKey(decision) {
  const one = (c) => `${c.term}|${c.op}|${c.against}|${c.against === 'TERM' ? c.term2 : [].concat(c.value).join(',')}`;
  const top = chainsOf(decision?.when).map((ch) => ch.map(one).sort().join('+'));
  const groups = (decision?.when?.groups ?? []).map((g) => `(${g.mode}:${(g.conds ?? []).map(one).sort().join('&')})`).sort();
  return `${decision?.when?.mode}#${[...top, ...groups].join('&')}`;
}

export function validateDecision(decision, rule, version, vocabulary) {
  const d = decision ?? {};
  if (![d.name, d.effective, d.description].every(filled)) return 'Decision name, effective date and description are required.';
  if (d.effective < BUSINESS_DATE) return 'Effective date must be today or later.';
  const when = d.when ?? { conds: [], groups: [] };
  if ((when.groups ?? []).some((g) => !(g.conds ?? []).length)) return 'A group needs at least one condition, or remove it.';
  const conds = condsOf(d);
  if (!conds.length || !conds.every(condComplete)) return 'Complete every condition: field, operator and value.';
  if (vocabulary?.length && conds.some((c) => !termOf(vocabulary, c.term))) return 'Complete every condition: field, operator and value.';
  if (!(d.then ?? []).length) return 'Add at least one action under Then.';
  if (!d.then.every(actionComplete)) return 'Complete every action under Then.';
  if (d.then.every(isElse)) return 'Add at least one DO action under Then.';
  if (d.then.some((a) => a.type === 'REASON' && !/^[A-Z][A-Z0-9_]*$/.test(a.code))) return 'Reason codes must be upper case, e.g. SWAP_LEG_ORDER.';
  const others = (version?.decisions ?? []).filter((x) => x.id !== d.id);
  const name = d.name.trim().toLowerCase();
  if (others.some((x) => (x.name ?? '').trim().toLowerCase() === name)) return `"${d.name.trim()}" already exists in this version.`;
  if (rule?.key === 'acct.posting-rules') {
    const key = conditionKey(d);
    if (others.some((x) => conditionKey(x) === key)) return 'Another decision already has exactly these conditions. Change one, or edit that decision instead.';
  }
  return null;
}
