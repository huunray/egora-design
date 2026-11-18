import { NEXT_EFFECTIVE, setOutputs, outputValueDefault } from './brLogic.js';

/*
 * Configuration › Business Rules › Rule assistant (spec §5.4.1, right panel) — a browser stand-in for the agent runtime.
 * Reads one sentence against the rule's vocabulary and returns a draft decision (IR) plus what it understood and
 * what it did not. It never saves: the workspace puts the draft in the editor and the author presses Save decision.
 * → { decision, understood: string[], missed: string[] } | { decision: null, understood: [], missed: [...] }
 */

const PRODUCT_WORDS = [
  [/\bndfs?\b|non[- ]deliverable/, 'FX NDF'],
  [/\bswaps?\b/, 'FX Swap'],
  [/\bforwards?\b/, 'FX Forward'],
  [/\bspots?\b/, 'FX Spot'],
];
const CLASS_WORDS = [
  [/treasury bills?|t-?bills?/, 'Treasury Bills'],
  [/\bbonds?\b/, 'Bonds'],
  [/money market|placements?/, 'Money Market'],
];
const SEGMENT_WORDS = [
  [/\bbanks?\b/, 'Bank'],
  [/\bcorporates?\b/, 'Corporate'],
  [/\bfunds?\b/, 'Fund'],
  [/\bgovernments?\b/, 'Government'],
];
const MULT = { k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, bn: 1e9, billion: 1e9 };
const fmt = (n) => Number(n).toLocaleString('en-US');

function amountOf(text) {
  const m = text.match(/\b(above|over|more than|greater than|exceeding|at least|below|under|less than|at most)\s+(?:usd|ngn|\$|₦)?\s*([\d][\d,.]*)\s*(k|thousand|m|mn|million|bn|billion)?\b/);
  if (!m) return null;
  const n = Number(m[2].replace(/,/g, '')) * (MULT[m[3]] ?? 1);
  const op = { above: '>', over: '>', 'more than': '>', 'greater than': '>', exceeding: '>', 'at least': '>=', below: '<', under: '<', 'less than': '<', 'at most': '<=' }[m[1]];
  return { op, n, phrase: m[0] };
}

function tenorOf(text) {
  const m = text.match(/\b(longer than|more than|over|above|beyond|at least|shorter than|less than|under|within)\s+(\d+)\s*days?\b/);
  if (!m) return null;
  const op = { 'longer than': '>', 'more than': '>', over: '>', above: '>', beyond: '>', 'at least': '>=', 'shorter than': '<', 'less than': '<', under: '<', within: '<=' }[m[1]];
  return { op, n: Number(m[2]), phrase: m[0] };
}

const OP_WORDS = { '>': 'more than', '>=': 'at least', '<': 'less than', '<=': 'at most' };

export function draftFromText(text, rule, vocabulary, takenNames = []) {
  const raw = String(text ?? '').trim();
  if (!raw) return { decision: null, understood: [], missed: [] };
  const lower = raw.toLowerCase();
  const has = (id) => vocabulary.some((t) => t.id === id);
  const missed = [];
  // "unless …" / "except …" clauses are not understood (the assistant can't express a negated sub-rule yet)
  const cut = lower.search(/\b(unless|except when|except if|except)\b/);
  const main = cut >= 0 ? lower.slice(0, cut) : lower;
  if (cut >= 0) missed.push(`"${raw.slice(cut).replace(/[.\s]+$/, '')}" — add it as its own decision, or as a condition in the editor`);

  const conds = [];
  const understood = [];
  const add = (c, line) => {
    conds.push(c);
    understood.push(line);
  };

  if (has('product')) {
    const hit = PRODUCT_WORDS.find(([rx]) => rx.test(main));
    if (hit) add({ term: 'product', op: '=', against: 'VALUE', value: hit[1] }, `Product is ${hit[1]}`);
  }
  if (has('productClass') && !conds.some((c) => c.term === 'product')) {
    const hit = CLASS_WORDS.find(([rx]) => rx.test(main));
    if (hit) add({ term: 'productClass', op: '=', against: 'VALUE', value: hit[1] }, `Product class is ${hit[1]}`);
  }
  const amt = amountOf(main);
  if (amt && has('amount')) add({ term: 'amount', op: amt.op, against: 'VALUE', value: amt.n }, `Deal amount (USD eq.) ${OP_WORDS[amt.op]} ${fmt(amt.n)}`);
  const ten = tenorOf(main);
  if (ten && has('tenor')) add({ term: 'tenor', op: ten.op, against: 'VALUE', value: ten.n }, `Tenor (days) ${OP_WORDS[ten.op]} ${ten.n}`);
  const rated = main.match(/\brated\s+([a-d](?:\s*(?:,|or|and|\/)\s*[a-d])*)\b/);
  if (rated && has('rating')) {
    const vals = [...new Set(rated[1].toUpperCase().match(/[A-D]/g))];
    if (vals.length > 1) add({ term: 'rating', op: 'in', against: 'VALUE', value: vals }, `Counterparty internal rating is one of ${vals.join(', ')}`);
    else add({ term: 'rating', op: '=', against: 'VALUE', value: vals[0] }, `Counterparty internal rating is ${vals[0]}`);
  }
  if (has('segment')) {
    const hit = SEGMENT_WORDS.find(([rx]) => rx.test(main.replace(/\bfunds?\s+transfer/, '')));
    if (hit && /counterpart|client|customer|with\s+(a|an)?\s*\w*\s*(bank|corporate|fund|government)/.test(main)) add({ term: 'segment', op: '=', against: 'VALUE', value: hit[1] }, `Counterparty segment is ${hit[1]}`);
  }
  if (has('kyc')) {
    if (/kyc\s+(is\s+)?expired|expired\s+kyc/.test(main)) add({ term: 'kyc', op: '=', against: 'VALUE', value: 'Expired' }, 'Counterparty KYC status is Expired');
    else if (/kyc\s+(is\s+)?expiring|expiring\s+kyc/.test(main)) add({ term: 'kyc', op: '=', against: 'VALUE', value: 'Expiring' }, 'Counterparty KYC status is Expiring');
  }
  if (has('ssi') && /no\s+(settlement instructions|ssi)|without\s+(settlement instructions|ssi)|ssi\s+missing/.test(main)) add({ term: 'ssi', op: '=', against: 'VALUE', value: 'No' }, 'Settlement instructions on file is No');
  if (has('vdBusinessDay') && /holiday|non[- ]business day|weekend/.test(main)) add({ term: 'vdBusinessDay', op: '=', against: 'VALUE', value: 'No' }, 'Value date is a business day is No');

  if (!conds.length) {
    missed.unshift('No condition I could link to this rule’s vocabulary (try a product, an amount, a rating or a KYC status)');
    return { decision: null, understood: [], missed };
  }

  // what to do
  const then = [];
  const outs = setOutputs(rule);
  const valid = outs.find((o) => o.name === 'Valid');
  const block = /\b(block|reject|stop|refuse|disallow|prevent|not allowed)\b/.test(main);
  const refer = /\b(refer|send .* to (an )?(ai|agent|reviewer))\b/.test(main);
  const warn = /\b(warn|flag|highlight|alert)\b/.test(main);
  const code = (() => {
    if (conds.some((c) => c.term === 'rating')) return conds.some((c) => c.term === 'amount') ? 'LARGE_DEAL_LOW_RATING' : 'LOW_RATED_COUNTERPARTY';
    if (conds.some((c) => c.term === 'amount')) return 'LARGE_DEAL';
    if (conds.some((c) => c.term === 'kyc')) return 'KYC_REVIEW';
    if (conds.some((c) => c.term === 'tenor')) return 'TENOR_REVIEW';
    return 'REVIEW_NEEDED';
  })();
  if (block) {
    if (valid) then.push({ type: 'SET', output: 'Valid', value: 'No' });
    else if (outs[0]) then.push({ type: 'SET', output: outs[0].name, value: outs[0].values?.includes('No') ? 'No' : outputValueDefault(outs[0]) });
    then.push({ type: 'REASON', code, severity: 'Error' });
    understood.push(`Block → ${valid ? 'set Valid to No and ' : ''}add reason ${code} (Error)`);
  } else if (refer) {
    then.push({ type: 'REFER', agent: 'Off-market rate reviewer' });
    understood.push('Refer to the Off-market rate reviewer');
  } else {
    then.push({ type: 'REASON', code, severity: 'Warning' });
    understood.push(`${warn ? 'Warn' : 'Flag'} → add reason ${code} (Warning)`);
    if (!warn) missed.push('No action word (block, warn, refer); I added a warning — change it under THEN if needed');
  }

  const base = raw.replace(/[.]+$/, '').split(/\b(?:unless|except)\b/i)[0].trim().replace(/[,;\s]+$/, '');
  // a short name from what was understood: "Block FX Forward above 5M, rated C or D"
  const short = (n) => (n >= 1e9 ? `${n / 1e9}bn` : n >= 1e6 ? `${n / 1e6}M` : n >= 1e3 ? `${n / 1e3}k` : String(n));
  const parts = conds.map((c) => {
    if (c.term === 'amount') return `${c.op.startsWith('>') ? 'above' : 'below'} ${short(c.value)}`;
    if (c.term === 'tenor') return `${c.op.startsWith('>') ? 'over' : 'under'} ${c.value} days`;
    if (c.term === 'rating') return `rated ${[].concat(c.value).join(' or ')}`;
    if (c.term === 'segment') return `${c.value} counterparty`;
    if (c.term === 'kyc') return `KYC ${String(c.value).toLowerCase()}`;
    if (c.term === 'ssi') return 'no SSI';
    if (c.term === 'vdBusinessDay') return 'holiday value date';
    return String(c.value);
  });
  const head = `${block ? 'Block ' : refer ? 'Refer ' : ''}${parts[0]}`;
  const stem = [[head, parts[1]].filter(Boolean).join(' '), ...parts.slice(2)].join(', ').replace(/^./, (x) => x.toUpperCase());
  const lowerTaken = new Set(takenNames.map((n) => n.trim().toLowerCase()));
  let name = stem;
  for (let i = 2; lowerTaken.has(name.toLowerCase()); i++) name = `${stem} (${i})`;

  return {
    decision: {
      id: '',
      name,
      description: base.charAt(0).toUpperCase() + base.slice(1) + '.',
      owner: rule.owner,
      priority: block ? 30 : 50,
      effective: NEXT_EFFECTIVE,
      enabled: true,
      when: { mode: 'ALL', conds, groups: [] },
      then,
    },
    understood,
    missed,
  };
}

export const ASSISTANT_PREFILL = 'Block FX forwards above USD 5 million with counterparties rated C or D, unless the limit check passes.';
