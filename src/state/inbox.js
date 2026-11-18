import { useSyncExternalStore } from 'react';
import { addActivityEntry } from './activityPanel.js';

/*
 * The Inbox (top bar, message icon; page /inbox): everything addressed to the signed-in user — mentions in a record's
 * comments, tasks assigned, approvals and rejections of their changes, messages. Each item links to the record it is
 * about; a mention also sits in that record's Activity, so opening it shows the comment in place.
 *   item: { id, kind, by, at, what (the record), where (module), text?, to (address), path? (record page for its
 *           Activity), read, cleared }
 * Mock data for the current page load until the notifications API exists.
 */

export const INBOX_KINDS = {
  mention: 'mentioned you in',
  assigned: 'assigned you',
  approved: 'approved your change to',
  rejected: 'sent back your change to',
  message: 'sent you a message on',
  comment: 'commented on',
};

const ago = (mins) => new Date(Date.now() - mins * 60e3).toISOString();
const SEED = [
  { id: 'in1', kind: 'mention', by: 'Ngozi Okafor', at: ago(18), what: 'LIM-000311 · Bank A Plc counterparty limit', where: 'Limits', text: '@Pamela Ogochukwu usage is at 91% after this morning’s placements. Can you confirm the extra NGN 3bn before noon?', to: '/configuration/limits/LIM-000311', path: '/configuration/limits/LIM-000311' },
  { id: 'in2', kind: 'assigned', by: 'Tunde Bakare', at: ago(52), what: 'Breach ALT-000071 · Country limit United Kingdom', where: 'Limit Monitoring', text: 'Please own the resolution and agree the action with Treasury.', to: '/configuration/limits/monitoring?limit=LIM-000330' },
  { id: 'in3', kind: 'mention', by: 'Femi Adewale', at: ago(95), what: 'FX deal validation · Draft v4', where: 'Business Rules', text: '@Pamela Ogochukwu the forward tenor moved to 540 days. "Forward 400 days" needs a new expectation.', to: '/configuration/business-rules/rules/fx.deal-validation?v=4&tab=tests', path: '/configuration/business-rules/rules/fx.deal-validation' },
  { id: 'in4', kind: 'approved', by: 'Omotoyosi Iodeyeyiwa', at: ago(140), what: 'LIM-000310 · Bank A Group limit', where: 'Limits', text: 'Version 2 is in force.', to: '/configuration/limits/LIM-000310' },
  { id: 'in5', kind: 'message', by: 'Philip Eze', at: ago(60 * 5), what: 'TRF-100231 · Settlement transfer', where: 'Settlement', text: 'The counterparty changed their USD correspondent. Can you check the SSI before we release?', to: '/configuration/settlement/transfers/TRF-100231' },
  { id: 'in6', kind: 'rejected', by: 'Omotoyosi Iodeyeyiwa', at: ago(60 * 22), what: 'LIM-000330 · Country limit United Kingdom', where: 'Limits', text: 'Attach the ALCO approval before raising the amount.', to: '/configuration/limits/LIM-000330', read: true },
  { id: 'in7', kind: 'mention', by: 'Grace Williams', at: ago(60 * 26), what: 'LIM-000345 · FX trading team limit', where: 'Limits', text: '@Pamela Ogochukwu Daniel moves to the London desk next month; his allocation may need to change.', to: '/configuration/limits/LIM-000345', path: '/configuration/limits/LIM-000345', read: true },
  { id: 'in8', kind: 'assigned', by: 'Ngozi Okafor', at: ago(60 * 30), what: 'LIM-000320 · Corporate C Plc issuer limit', where: 'Limits', text: 'Annual review is due on 01/12/2026.', to: '/configuration/limits/LIM-000320', read: true },
  { id: 'in9', kind: 'comment', by: 'Chinedu Okafor', at: ago(60 * 49), what: 'LIM-000340 · Chinedu Okafor dealer limit', where: 'Limits', text: 'Daily total reached 73% by 2pm; no action needed yet.', to: '/configuration/limits/LIM-000340', read: true },
  { id: 'in10', kind: 'message', by: 'Sarah Ojomo', at: ago(60 * 73), what: 'Tenor Codes', where: 'Domain Data', text: 'I added 4M for the Money Market desk. It is waiting for your approval.', to: '/static-data/domain-manager/domains-values?domain=tenorCode', read: true, cleared: true },
  { id: 'in11', kind: 'approved', by: 'Tunde Bakare', at: ago(60 * 98), what: 'LIM-000370 · TB_FX_TRADING trading book limit', where: 'Limits', to: '/configuration/limits/LIM-000370', read: true, cleared: true },
].map((x) => ({ read: false, cleared: false, ...x }));

/* ---------- older items (mock): 89 more over the last six weeks, so the list reads like real use ---------- */
const PEOPLE = ['Ngozi Okafor', 'Tunde Bakare', 'Adaeze Nwosu', 'Femi Adewale', 'Omotoyosi Iodeyeyiwa', 'Philip Eze', 'Sarah Ojomo', 'Grace Williams', 'Chinedu Okafor', 'Kemi Adeyemi'];
const LIMITS = [
  ['LIM-000305', 'Bank US NA counterparty limit'],
  ['LIM-000310', 'Bank A Group limit'],
  ['LIM-000311', 'Bank A Plc counterparty limit'],
  ['LIM-000313', 'Bank A Securities counterparty limit'],
  ['LIM-000314', 'Bank E Group limit'],
  ['LIM-000315', 'Bank A settlement limit'],
  ['LIM-000320', 'Corporate C Plc issuer limit'],
  ['LIM-000330', 'Country limit United Kingdom'],
  ['LIM-000340', 'Chinedu Okafor dealer limit'],
  ['LIM-000345', 'FX trading team limit'],
  ['LIM-000350', 'Money market product limit'],
  ['LIM-000360', 'Bank A tenor limit'],
  ['LIM-000370', 'FX trading book limit'],
  ['LIM-000390', 'FX desk stop-loss limit'],
];
const PLACES = [
  ...LIMITS.map(([id, name]) => ({ what: `${id} · ${name}`, where: 'Limits', to: `/configuration/limits/${id}`, path: `/configuration/limits/${id}` })),
  ...['LIM-000311', 'LIM-000330', 'LIM-000370'].map((id) => ({ what: `Usage of ${id}`, where: 'Limit Monitoring', to: `/configuration/limits/monitoring?limit=${id}` })),
  { what: 'FX deal validation', where: 'Business Rules', to: '/configuration/business-rules/rules/fx.deal-validation', path: '/configuration/business-rules/rules/fx.deal-validation' },
  { what: 'Counterparty product eligibility', where: 'Business Rules', to: '/configuration/business-rules/rules/cpty.product-eligibility', path: '/configuration/business-rules/rules/cpty.product-eligibility' },
  ...['TRF-100231', 'TRF-100232', 'TRF-100236'].map((id) => ({ what: `${id} · Settlement transfer`, where: 'Settlement', to: `/configuration/settlement/transfers/${id}` })),
  { what: 'Tenor Codes', where: 'Domain Data', to: '/static-data/domain-manager/domains-values?domain=tenorCode' },
  { what: 'Limit Types', where: 'Domain Data', to: '/static-data/domain-manager/domains-values?domain=limitType' },
];
const TEXTS = {
  mention: ['@Pamela Ogochukwu can you take a look before the ALCO pack goes out?', '@Pamela Ogochukwu the figures here don’t match the morning report.', '@Pamela Ogochukwu please confirm the effective date with Treasury.', '@Pamela Ogochukwu flagging this for your sign-off.', '@Pamela Ogochukwu we need your view on the new allocation.'],
  assigned: ['Please review and come back by Friday.', 'Own the follow-up with the counterparty.', 'Check the numbers against the source documents.', 'Annual review is due this month.'],
  approved: ['Approved as submitted.', 'Approved. The new version is in force.', 'Looks good, approved.'],
  rejected: ['Attach the committee approval first.', 'The effective date is in the past; please correct it.', 'Amount doesn’t match the mandate.'],
  message: ['Shared the latest on this; please take a look when you can.', 'Can we discuss this at the 3pm stand-up?', 'The counterparty called about this one this morning.', 'Sending the updated file shortly.'],
  comment: ['Checked against the source documents; all good from my side.', 'Updated after the call with the counterparty.', 'No action needed yet; watching it.'],
};
const KINDS = ['mention', 'mention', 'assigned', 'approved', 'message', 'comment', 'rejected', 'mention', 'approved', 'message'];
const pick = (list, n) => list[n % list.length];
const OLDER = Array.from({ length: 89 }, (_, i) => {
  const kind = pick(KINDS, i * 7 + 3);
  const place = pick(PLACES, i * 5 + 2);
  return {
    id: `in-o${i + 1}`,
    kind,
    by: pick(PEOPLE, i * 3 + 1),
    // from two days back to about six weeks back, a few hours apart
    at: ago(60 * 50 + i * 60 * 11 + ((i * 37) % 300)),
    what: place.what,
    where: place.where,
    text: pick(TEXTS[kind], i),
    to: place.to,
    path: kind === 'mention' ? place.path : undefined,
    read: i % 9 !== 0,
    cleared: i % 7 === 4,
  };
});

let items = [...SEED, ...OLDER];
// a mention also sits in its record's Activity, as the comment it came from
for (const x of items) if (x.kind === 'mention' && x.path) addActivityEntry(x.path, { id: `inbox-${x.id}`, kind: 'comment', by: x.by, at: x.at, text: x.text });

const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const patch = (ids, p) => {
  const set = new Set([].concat(ids));
  items = items.map((x) => (set.has(x.id) ? { ...x, ...p } : x));
  emit();
};

export const useInbox = () => useSyncExternalStore(subscribe, () => items);
export const useInboxUnread = () => useSyncExternalStore(subscribe, () => items.filter((x) => !x.read && !x.cleared).length);
export const markRead = (ids, read = true) => patch(ids, { read });
export const clearItems = (ids) => patch(ids, { cleared: true, read: true });
export const restoreItems = (ids) => patch(ids, { cleared: false });
let seq = 0;
export function addInboxItem(item) {
  items = [{ id: `in-u${++seq}`, at: new Date().toISOString(), read: false, cleared: false, ...item }, ...items];
  emit();
}
