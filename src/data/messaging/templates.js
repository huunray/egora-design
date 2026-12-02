/*
 * Template Library (BRD §7.3, DOC-09): template ID, version, product type, message type, language(s), format and an
 * active flag. English is mandatory. Any structural change makes a new version; a set-up keeps the version it was
 * saved with until a user re-points it (MSG-16). Legal signs off every version before production use (assumption A5).
 * Exports kept stable for Message Set-up: templatesStore, useTemplates, findTemplate, templatePath, templateLabel,
 * templatesFor, productGroupOf; item fields id, name, product, kind, format, version, languages, active.
 */
import { useSyncExternalStore } from 'react';
import { createStore, PEOPLE } from './common.js';
import { findProduct } from '../../config/dealProducts.js';

// [id, product type, message type, format, latest version, languages, active]
const SEED = [
  ['MT300_FXSWAP_NEAR_FAR', 'fx-swap', 'CONFIRM', 'SWIFT – Near leg', 3, ['EN'], true],
  ['MT300_FXSWAP_FAR', 'fx-swap', 'CONFIRM', 'SWIFT – Far leg', 3, ['EN'], true],
  ['MT300_FX', 'group:fx', 'CONFIRM', 'SWIFT', 4, ['EN'], true],
  ['FXTR014_FX', 'group:fx', 'CONFIRM', 'XML', 2, ['EN'], true],
  ['CONFIRM_FX', 'group:fx', 'CONFIRM', 'PDF', 3, ['EN', 'DE', 'ES'], true],
  ['CONFIRM_FX_HTML', 'group:fx', 'CONFIRM', 'HTML', 2, ['EN', 'FR'], true],
  ['MT320_MM', 'group:mm', 'CONFIRM', 'SWIFT', 2, ['EN'], true],
  ['CONFIRM_MM', 'group:mm', 'CONFIRM', 'PDF', 2, ['EN', 'FR'], true],
  ['SUPPLEMENT_ALL', 'ALL', 'SUPPLEMENT', 'PDF', 1, ['EN'], true],
  ['EXERCISE_NOTICE_OPT', 'fx-option', 'EXERCISE_NOTICE', 'PDF', 1, ['EN'], true],
  ['TICKET_ALL', 'ALL', 'TICKET', 'PDF', 2, ['EN'], true],
  ['TICKET_ALL_CSV', 'ALL', 'TICKET', 'CSV', 1, ['EN'], true],
  ['PACS008_PAYMENT', 'ALL', 'PAYMENTMSG', 'XML', 2, ['EN'], true],
  ['MT202_PAYMENT', 'ALL', 'PAYMENTMSG', 'SWIFT', 3, ['EN'], true],
  ['PAYMENT_INSTR_PDF', 'ALL', 'PAYMENTMSG', 'PDF', 1, ['EN'], true],
  ['MT210_RECEIPT', 'ALL', 'RECEIPTMSG', 'SWIFT', 1, ['EN'], true],
  ['RECEIPT_ADVICE_ALL', 'ALL', 'RECEIPT_ADVICE', 'HTML', 2, ['EN', 'FR'], true],
  ['PAYMENT_ADVICE_ALL', 'ALL', 'PAYMENT_ADVICE', 'HTML', 2, ['EN', 'FR'], true],
  ['SESE023_DELIVER', 'group:fi', 'SEC_DELIVERYMSG', 'XML', 1, ['EN'], true],
  ['MT543_DELIVER', 'group:fi', 'SEC_DELIVERYMSG', 'SWIFT', 2, ['EN'], true],
  ['MT541_RECEIVE', 'group:fi', 'SEC_RECEIPTMSG', 'SWIFT', 2, ['EN'], true],
  ['MT362_RATE_RESET', 'irs', 'RATE_RESET', 'SWIFT', 1, ['EN'], true],
  ['RATE_RESET_PDF', 'group:deriv', 'RATE_RESET', 'PDF', 1, ['EN'], true],
  ['PRICE_FIXING_PDF', 'group:deriv', 'PRICE_FIXING_ADVICE', 'PDF', 1, ['EN'], true],
  ['MT950_STATEMENT', 'ALL', 'ACCOUNT_STATEMENT', 'SWIFT', 2, ['EN'], true],
  ['CAMT053_STATEMENT', 'ALL', 'ACCOUNT_STATEMENT', 'XML', 1, ['EN'], true],
  ['STATEMENT_PDF', 'ALL', 'ACCOUNT_STATEMENT', 'PDF', 3, ['EN', 'FR', 'AR'], true],
  ['STATEMENT_TEXT', 'ALL', 'ACCOUNT_STATEMENT', 'TEXT', 1, ['EN'], true],
  ['MT503_MARGIN', 'group:fi', 'MC_STATEMENT', 'SWIFT', 1, ['EN'], true],
  ['MC_STATEMENT_PDF', 'ALL', 'MC_STATEMENT', 'PDF', 2, ['EN'], true],
  ['CONFIRM_FX_OLD', 'group:fx', 'CONFIRM', 'TEXT', 1, ['EN'], false],
];

export const LEGAL_APPROVER = 'Adaeze Nwosu';
export const isDocFormat = (format) => ['PDF', 'HTML', 'TEXT', 'CSV'].includes(format);
export const isCodeFormat = (format) => !isDocFormat(format);

// what each version changed (structural changes only — any of these makes a new version)
const CHANGE_NOTES = [
  'First issue.',
  'Structured postal addresses (town and country in their own fields, CBPR+).',
  'Confidentiality notice made configurable per jurisdiction; LEI added for both parties.',
  'Settlement instructions block split into ours and theirs; signatory title added.',
];
const DAY = 86400e3;
const isoDay = (daysBack) => new Date(Date.UTC(2026, 9, 29) - daysBack * DAY).toISOString().slice(0, 10);
const AUTHORS = [PEOPLE.setupAdmin, PEOPLE.maker, PEOPLE.setupAdmin, PEOPLE.it];

function seedVersions(latest, i) {
  return Array.from({ length: latest }, (_, k) => {
    const v = k + 1;
    const date = isoDay((latest - v) * 95 + (i % 5) * 7 + 3);
    return { v, date, note: CHANGE_NOTES[k] ?? 'Layout update.', author: AUTHORS[(k + i) % AUTHORS.length], legal: 'Approved', legalBy: LEGAL_APPROVER, legalAt: `${date}T15:${String(10 + ((i * 7 + v) % 49)).padStart(2, '0')}:00Z` };
  });
}

export const templatesStore = createStore(
  SEED.map(([id, product, kind, format, version, languages, active], i) => ({
    id,
    name: id,
    product,
    kind,
    format,
    version, // the latest version Legal approved (what new set-ups get)
    languages,
    active,
    versions: seedVersions(version, i),
  }))
);
export const useTemplates = () => useSyncExternalStore(templatesStore.subscribe, templatesStore.get);
export const findTemplate = (id) => templatesStore.get().find((t) => t.id === id) ?? null;
export const templatePath = (id) => `/messaging/templates/${id}`;
// "MT300_FXSWAP_NEAR_FAR · v3 · EN"
export const templateLabel = (t, lang) => (t ? `${t.name} · v${t.version}${lang ? ` · ${lang}` : ''}` : '—');
// the newest version (may still wait for Legal) and its Legal status
export const latestVersion = (t) => t.versions[t.versions.length - 1];
export const legalStatus = (t) => (latestVersion(t).legal === 'Approved' ? 'Approved' : 'Pending Legal');

// field 13: only active templates that fit the product (exactly, its group, or ALL), message type, format and language
export function templatesFor({ product, kind, format, language }, list = templatesStore.get()) {
  const group = product?.startsWith('group:') ? product : null;
  return list.filter(
    (t) =>
      t.active &&
      (!kind || t.kind === kind) &&
      (!format || t.format === format) &&
      (!language || t.languages.includes(language)) &&
      (!product || product === 'ALL' || t.product === 'ALL' || t.product === product || (group && t.product === group) || (!group && t.product.startsWith('group:') && productGroupOf(product) === t.product))
  );
}
// the deal category of a product id, as a group value ('group:fx')
export const productGroupOf = (product) => (findProduct(product) ? `group:${findProduct(product).category}` : null);

// ---------- actions ----------
const patch = (id, fn) => templatesStore.set((list) => list.map((t) => (t.id === id ? fn(t) : t)));
// New Version: a structural change, by the current user; it waits for Legal before production use
export function newVersion(id, note, by = PEOPLE.me) {
  patch(id, (t) => ({ ...t, versions: [...t.versions, { v: t.versions.length + 1, date: new Date().toISOString().slice(0, 10), note, author: by, legal: 'Pending', legalBy: null, legalAt: null }] }));
}
// Legal signs the newest version off: it becomes the version new set-ups get
export function approveLegal(id, by = LEGAL_APPROVER) {
  patch(id, (t) => {
    const last = latestVersion(t);
    return { ...t, version: last.v, versions: t.versions.map((x) => (x.v === last.v ? { ...x, legal: 'Approved', legalBy: by, legalAt: new Date().toISOString() } : x)) };
  });
}
export function setActive(id, active) {
  patch(id, (t) => ({ ...t, active }));
}

// ---------- the template's source, per version (for Compare, MSG-34) ----------
const SOURCE = {
  SWIFT: [
    '{1:F01{{sender.bic}}0000000000}',
    '{2:I{{mt.type}}{{receiver.bic}}N}',
    '{4:',
    ':20:{{message.reference}}',
    ':22A:NEWT',
    ':94A:BILA',
    ':82A:{{sender.bic}}',
    ':87A:{{receiver.bic}}',
    ':30T:{{trade.tradeDate|yyyymmdd}}',
    ':30V:{{trade.valueDate|yyyymmdd}}',
    ':32B:{{trade.ccy}}{{trade.amount|swift}}',
    ':57A:{{receiver.agentBic}}',
    '-}',
  ],
  XML: [
    '<Document xmlns="urn:iso:std:iso:20022:tech:xsd:{{mx.type}}">',
    '  <GrpHdr>',
    '    <MsgId>{{message.reference}}</MsgId>',
    '    <CreDtTm>{{message.createdUtc}}</CreDtTm>',
    '  </GrpHdr>',
    '  <Dbtr><Nm>{{sender.legalName}}</Nm></Dbtr>',
    '  <Cdtr><Nm>{{receiver.legalName}}</Nm></Cdtr>',
    '  <Amt Ccy="{{trade.ccy}}">{{trade.amount|decimal}}</Amt>',
    '  <Dt>{{trade.valueDate}}</Dt>',
    '</Document>',
  ],
  DOC: [
    '[Header] {{sender.legalName}} · {{sender.address}}',
    '[Reference] {{message.reference}}  [Date] {{message.createdUtc}}',
    '[Title] {{kind.title|upper}}',
    '[To] {{receiver.legalName}} · {{receiver.address}}',
    '[Trade reference] {{trade.reference}}',
    '[Terms] {{#each terms}}{{label}}: {{value}}{{/each}}',
    '[Settlement] {{settlement.instructions}}',
    '[Notice] Standard confidentiality notice',
    '[Footer] Page {{page}} of {{pages}}',
    '[Signatory] {{signatory.name}}',
  ],
};
const DELTAS = {
  SWIFT: [
    (l) => l.map((x) => (x.startsWith(':82A:') ? ':82A:{{sender.bic}}  /{{sender.lei}}' : x)),
    (l) => [...l.slice(0, -1), ':72:/CONF/{{jurisdiction.confidentialityCode}}', '-}'],
    (l) => l.map((x) => (x.startsWith(':57A:') ? ':57A:{{receiver.agentBic}}  /{{receiver.account}}' : x)),
  ],
  XML: [
    (l) => l.map((x) => (x.includes('<Dbtr>') ? '  <Dbtr><Nm>{{sender.legalName}}</Nm><PstlAdr><TwnNm>{{sender.town}}</TwnNm><Ctry>{{sender.ctry}}</Ctry></PstlAdr></Dbtr>' : x)),
    (l) => [...l.slice(0, 4), '    <Lei>{{sender.lei}}</Lei>', ...l.slice(4)],
    (l) => l,
  ],
  DOC: [
    (l) => l.map((x) => (x.startsWith('[Header]') ? '[Header] {{sender.legalName}} · {{sender.street}}, {{sender.town}}, {{sender.country}}' : x)),
    (l) => l.map((x) => (x.startsWith('[Notice]') ? '[Notice] {{jurisdiction.confidentialityNotice}}' : x.startsWith('[To]') ? '[To] {{receiver.legalName}} · LEI {{receiver.lei}}' : x)),
    (l) => l.map((x) => (x.startsWith('[Settlement]') ? '[Settlement] Ours: {{ssi.ours}} · Theirs: {{ssi.theirs}}' : x.startsWith('[Signatory]') ? '[Signatory] {{signatory.name}}, {{signatory.title}}' : x)),
  ],
};
export function templateSource(t, v) {
  const fam = isDocFormat(t.format) ? 'DOC' : t.format === 'XML' ? 'XML' : 'SWIFT';
  let lines = SOURCE[fam];
  for (let k = 0; k < v - 1; k++) lines = (DELTAS[fam][k] ?? ((l) => l))(lines);
  return lines;
}
