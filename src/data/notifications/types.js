/*
 * Notifications › Types (27 Nov 2026): each notification the bank sends — its code, product, what it is about,
 * who gets it, its priority, the advices attached and how it is sent. The wording lives in Templates (a template's
 * code is its type's code). Every change goes to Home › My Work for approval and applies once approved.
 * Pure data and state functions, wired into state.js like the rest of the module.
 */
import { DEAL_PRODUCTS } from '../../config/dealProducts.js';

/* ---------- products: the deal products by reference prefix, then the modules that raise notices of their own ---------- */
const MODULES = [
  { code: 'SET', name: 'Settlement', objects: ['Settlement', 'Payment'] },
  { code: 'LIM', name: 'Limits', objects: ['Limit', 'Breach'] },
  { code: 'ACR', name: 'Accrual Engine', objects: ['Accrual run', 'Accrual component'] },
  { code: 'MSG', name: 'Messaging', objects: ['SWIFT message'] },
  { code: 'WRK', name: 'Business Process', objects: ['Task', 'Approval request'] },
  { code: 'SEC', name: 'Sign-in', objects: ['User session', 'Device'] },
  { code: 'SVC', name: 'Service', objects: ['Service window'] },
  { code: 'MKT', name: 'Campaigns', objects: ['Campaign'] },
];
const DEAL_OBJECTS = ['Deal', 'Confirmation', 'Settlement', 'Maturity', 'Rollover', 'Coupon', 'Auction'];
export const TYPE_PRODUCTS = [...DEAL_PRODUCTS.map((p) => ({ code: p.prefix, name: p.name, objects: DEAL_OBJECTS })), ...MODULES];
export const findProduct = (code) => TYPE_PRODUCTS.find((p) => p.code === code) ?? null;
export const productName = (code) => findProduct(code)?.name ?? code;
export const objectsFor = (code) => findProduct(code)?.objects ?? [];

/* ---------- advices: the documents attached — a PDF with the email, printed with the letter ---------- */
const deal = (p, name) => [
  { code: `${p}CONF`, product: p, name: `${name} - Confirmation`, description: 'Deal confirmed' },
  { code: `${p}MAT`, product: p, name: `${name} - Maturity`, description: 'Deal matured and repaid' },
];
export const ADVICES = [
  ...DEAL_PRODUCTS.flatMap((p) => deal(p.prefix, p.name)),
  { code: 'MMPROLL', product: 'MMP', name: 'Deposit / Placement - Rollover', description: 'Placement rolled over on new terms' },
  { code: 'MMPWHT', product: 'MMP', name: 'Deposit / Placement - Withholding tax certificate', description: 'Tax deducted on interest' },
  { code: 'BNDCPN', product: 'BND', name: 'Bonds - Coupon payment', description: 'Coupon paid on the holding' },
  { code: 'FXSSET', product: 'FXS', name: 'Spot - Settlement', description: 'Both legs settled' },
  { code: 'SETADV', product: 'SET', name: 'Settlement - Debit / credit advice', description: 'Account debited or credited' },
  { code: 'SETPAY', product: 'SET', name: 'Settlement - Payment confirmation', description: 'Payment released with its reference' },
  { code: 'LIMRPT', product: 'LIM', name: 'Limits - Utilisation report', description: 'Limit, usage and headroom' },
  { code: 'ACRSTMT', product: 'ACR', name: 'Accrual Engine - Accrual statement', description: 'Daily accruals to date' },
];
export const advicesFor = (product) => ADVICES.filter((a) => a.product === product);
export const findAdvice = (code) => ADVICES.find((a) => a.code === code) ?? null;

/* ---------- who, how urgent, and how it is sent ---------- */
export const RECIPIENTS = { COUNTERPARTY: 'Counterparty', DEALER: 'Dealer' };
export const TYPE_PRIORITIES = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
export const TYPE_STATUS = { ACTIVE: 'Active', INACTIVE: 'Inactive' };
export const CONFIRM = [
  { value: 0, label: 'No' },
  { value: 24, label: 'Within 24 hours' },
  { value: 48, label: 'Within 48 hours' },
];
export const IF_NOT = ['Dealer', 'Treasury supervisor'];
export const DEDUPE = ['5 minutes', '1 hour', '1 day'];
export const QUIET = { HOLD: 'Hold until 7:00 AM', ANY: 'Urgent: send at any time' };
// a type nobody has set up is sent by email only
const plan = (together, fallback = [], extra = {}) => ({ together, fallback, confirm: 0, ifNot: '', dedupe: '1 hour', quiet: 'HOLD', ...extra });
export const DEFAULT_PLAN = plan(['EMAIL']);

// "Send by Email and WhatsApp. If they all fail, try SMS. The counterparty must confirm within 24 hours, or it goes to the dealer."
export function planSentence(p, label = (c) => c) {
  if (!p?.together?.length) return 'Tick at least one way to send it.';
  const list = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).map(label).join(', ')} and ${label(xs.at(-1))}` : label(xs[0]));
  let out = `Send by ${list(p.together)}.`;
  if (p.fallback?.length) out += ` If ${p.together.length > 1 ? 'they all fail' : 'it fails'}, try ${p.fallback.map(label).join(', then ')}.`;
  if (p.confirm) out += ` The counterparty must confirm within ${p.confirm} hours${p.ifNot ? `, or it goes to the ${p.ifNot.toLowerCase()}` : ''}.`;
  return out;
}

/* ---------- seed: one type per template code, plus three with wording still to write ---------- */
// [code, description, product, object, recipient, priority, adhoc, advices, plan, status?]
const ROWS = [
  ['DEALCONF', 'Deal confirmation advice', 'MMP', 'Confirmation', 'COUNTERPARTY', 'MEDIUM', true, ['MMPCONF'], plan(['EMAIL'], ['PRINT'])],
  ['STLADVICE', 'Settlement advice (debit / credit)', 'SET', 'Settlement', 'COUNTERPARTY', 'HIGH', true, ['SETADV', 'SETPAY'], plan(['EMAIL', 'SMS'], ['PRINT'], { confirm: 24, ifNot: 'Dealer', dedupe: '5 minutes', quiet: 'ANY' })],
  ['MMMATREM', 'Placement maturity reminder', 'MMP', 'Maturity', 'COUNTERPARTY', 'MEDIUM', false, ['MMPMAT'], plan(['EMAIL'], ['WHATSAPP', 'SMS'])],
  ['MMROLLREQ', 'Rollover instruction request', 'MMP', 'Rollover', 'COUNTERPARTY', 'HIGH', false, ['MMPROLL'], plan(['EMAIL', 'WHATSAPP'], ['SMS'], { confirm: 48, ifNot: 'Dealer' })],
  ['FXVALREM', 'FX value-date reminder', 'FXS', 'Settlement', 'COUNTERPARTY', 'MEDIUM', false, ['FXSCONF'], plan(['EMAIL', 'INAPP'])],
  ['BNDCOUPON', 'Coupon payment notice', 'BND', 'Coupon', 'COUNTERPARTY', 'LOW', true, ['BNDCPN'], plan(['EMAIL'])],
  ['LIMBREACH', 'Limit breach alert', 'LIM', 'Breach', 'DEALER', 'HIGH', false, ['LIMRPT'], plan(['EMAIL', 'SMS', 'INAPP'], [], { confirm: 24, ifNot: 'Treasury supervisor' })],
  ['TASKASSIGN', 'Task waiting for you', 'WRK', 'Task', 'DEALER', 'MEDIUM', false, [], plan(['INAPP'], ['EMAIL'], { quiet: 'HOLD' })],
  ['ACRINCOMP', 'Accrual run incomplete', 'ACR', 'Accrual run', 'DEALER', 'HIGH', false, ['ACRSTMT'], plan(['EMAIL', 'INAPP'], [], { confirm: 24, ifNot: 'Treasury supervisor' })],
  ['SWIFTNACK', 'SWIFT message rejected (NACK)', 'MSG', 'SWIFT message', 'DEALER', 'HIGH', false, [], plan(['EMAIL', 'INAPP'])],
  ['NEWDEVICE', 'Sign-in from a new device', 'SEC', 'Device', 'DEALER', 'HIGH', false, [], plan(['EMAIL', 'SMS'], [], { dedupe: '5 minutes' })],
  ['WHTNOTICE', 'Withholding tax deduction notice', 'MMP', 'Deal', 'COUNTERPARTY', 'MEDIUM', true, ['MMPWHT'], plan(['EMAIL', 'PRINT'])],
  ['CPMATFINAL', 'Promissory note final maturity notice', 'PMN', 'Maturity', 'COUNTERPARTY', 'HIGH', false, ['PMNMAT'], plan(['EMAIL'], ['SMS'], { confirm: 24, ifNot: 'Dealer' })],
  ['MAINTNOTICE', 'Planned maintenance notice', 'SVC', 'Service window', 'COUNTERPARTY', 'LOW', true, [], plan(['EMAIL', 'INAPP'], [], { quiet: 'HOLD' })],
  ['TBILLAUCT', 'T-Bill auction invitation', 'ZCB', 'Auction', 'COUNTERPARTY', 'LOW', true, [], plan(['EMAIL', 'WHATSAPP'], [], { quiet: 'HOLD', dedupe: '1 day' })],
  ['CUTOFFCHG', 'New settlement cut-off times', 'SET', 'Payment', 'COUNTERPARTY', 'LOW', true, [], plan(['EMAIL'], ['SMS'], { quiet: 'HOLD' })],
  ['CPSURVEY', 'Annual counterparty survey', 'MKT', 'Campaign', 'COUNTERPARTY', 'LOW', true, [], plan(['EMAIL'], [], { quiet: 'HOLD', dedupe: '1 day' }), 'INACTIVE'],
  ['FXSETADV', 'FX settlement advice', 'FXS', 'Settlement', 'COUNTERPARTY', 'MEDIUM', true, ['FXSCONF', 'FXSSET'], plan(['EMAIL'], ['PRINT'])],
  ['RPREPUR', 'Repo repurchase reminder', 'RP', 'Maturity', 'COUNTERPARTY', 'MEDIUM', false, ['RPMAT'], plan(['EMAIL'], ['SMS'])],
  ['LNDREPAY', 'Loan repayment due', 'LND', 'Maturity', 'COUNTERPARTY', 'HIGH', false, ['LNDMAT'], plan(['EMAIL', 'SMS'], [], { confirm: 48, ifNot: 'Dealer' })],
];
const back = (today, n) => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};
export const typesSeed = (today) =>
  ROWS.map(([code, description, product, object, recipient, priority, adhoc, advices, p, status = 'ACTIVE'], i) => ({
    code,
    description,
    product,
    object,
    recipient,
    priority,
    adhoc,
    advices,
    plan: p,
    status,
    effective: back(today, 60 + ((i * 13) % 90)),
    createdBy: i % 3 ? 'Sarah Ojomo' : 'Pamela Ogochukwu',
    createdAt: `${back(today, 120 + i * 3)}T09:${String(10 + i).padStart(2, '0')}:00.000Z`,
    pending: null,
  }));

/* ---------- state: every change is a request; it applies on approval ---------- */
const clone = (x) => structuredClone(x);
const nowIso = () => new Date().toISOString();
const refuse = (state, error) => ({ state, result: { error } });
const log = (s, action, detail) => s.activity.unshift({ id: `NL-${s.activity.length + 1}`, at: nowIso(), by: s.user, action, detail });
const CHANGE = { NEW: 'new', EDIT: 'changes', PLAN: 'how it is sent', STATUS: 'status' };

export function validateType(f, all = [], editing = null) {
  const e = {};
  const code = String(f.code ?? '').trim();
  if (!code) e.code = 'Enter a code.';
  else if (!/^[A-Z0-9]{3,14}$/.test(code)) e.code = 'Use 3 to 14 capital letters or digits, e.g. FORMADE.';
  else if (!editing && all.some((t) => t.code === code)) e.code = 'Another notification type uses this code.';
  if (!String(f.description ?? '').trim()) e.description = 'Enter a description.';
  if (!f.product) e.product = 'Choose the product.';
  if (!f.object) e.object = 'Choose the primary object.';
  if (!f.effective) e.effective = 'Enter the effective date.';
  return e;
}

function request(s, t, change, patch) {
  const id = `NA-T${t.code.slice(0, 6)}${String(s.approvals.length + 1).padStart(2, '0')}`;
  t.pending = { change, patch, approvalId: id, by: s.user, at: nowIso() };
  s.approvals.unshift({ id, kind: 'TYPE', subjectId: t.code, summary: `${t.code} · ${t.description} — ${CHANGE[change]}`, requestedBy: s.user, requestedAt: nowIso(), status: 'PENDING', needs: 'Second person' });
  return id;
}

export function createType(state, spec) {
  const s = clone(state);
  const errors = validateType(spec, s.types);
  if (Object.keys(errors).length) return refuse(state, Object.values(errors)[0]);
  const t = { ...clone(spec), code: spec.code.trim(), description: spec.description.trim(), plan: spec.plan ?? plan(['EMAIL']), createdBy: s.user, createdAt: nowIso(), isNew: true, pending: null };
  s.types.unshift(t);
  request(s, t, 'NEW', {});
  log(s, 'Submitted a notification type', `${t.code} · ${t.description}`);
  return { state: s, result: { ok: true, code: t.code } };
}

// EDIT (the details), PLAN (how it is sent) or STATUS (activate / deactivate): waits in My Work until approved
export function changeType(state, code, change, patch) {
  const s = clone(state);
  const t = s.types.find((x) => x.code === code);
  if (!t) return refuse(state, 'Notification type not found.');
  if (t.pending) return refuse(state, 'A change to this type is already waiting for approval.');
  if (change === 'EDIT') {
    const errors = validateType({ ...t, ...patch }, s.types, code);
    if (Object.keys(errors).length) return refuse(state, Object.values(errors)[0]);
  }
  if (change === 'PLAN' && !patch.plan?.together?.length) return refuse(state, 'Tick at least one way to send it.');
  request(s, t, change, clone(patch));
  log(s, 'Submitted a notification type change', `${t.code} · ${CHANGE[change]}`);
  return { state: s, result: { ok: true } };
}

// called from decide() in state.js
export function decideType(s, a, approve, note) {
  const i = s.types.findIndex((x) => x.code === a.subjectId);
  if (i < 0) return;
  const t = s.types[i];
  if (approve) {
    Object.assign(t, t.pending?.patch ?? {}, { isNew: false, pending: null, approvedBy: s.user, approvedAt: nowIso() });
  } else if (t.isNew) {
    s.types.splice(i, 1);
  } else {
    Object.assign(t, { pending: null, rejected: note });
  }
}
