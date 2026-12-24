// Configuration › Products › Collateral Management: agreements, haircut schedules and bank policy
import { FileSignature, Percent } from 'lucide-react';
import { createProductStore, f, fillPolicy, isBlank, isLive, lk, nextId, num, seeded, tierClash, today } from './core.js';
import { LK_BANKS, LK_ENTITY, LK_TEAM, PRICE_SOURCES, bankEntities, cpByShort, cpShort, cpTypeOf } from './refs.js';

export const COLLATERAL_BASE = '/configuration/collateral-management'; // its own entry under Configuration since 3 Dec 2026
// type → scope, margin by default, swap, directions
export const AGREEMENT_TYPES = {
  'Interbank (NMRA)': ['Bank-specific', 'Yes', 'Optional', ['Pledged From', 'Pledged To']],
  'Interbank (GMRA)': ['Bank-specific', 'Yes', 'Optional', ['Pledged From', 'Pledged To']],
  'Central bank pledge': ['Bank-specific', 'No', 'Required', ['Pledged To']],
  'Institutional pledge': ['Bank-specific', 'No', 'Optional', ['Pledged From', 'Pledged To']],
  'Customer secured': ['Standard', 'Yes', 'Optional', ['Liened From', 'Liened To']],
  Lien: ['Standard', 'No', 'Optional', ['Liened From', 'Liened To']],
  Custody: ['Standard', 'No', 'Not used', ['Custody']],
};
const typesOf = (scope) => Object.entries(AGREEMENT_TYPES).filter(([, x]) => x[0] === scope).map(([k]) => k);
const meta = (v) => AGREEMENT_TYPES[v.type] ?? ['Bank-specific', 'No', 'Optional', []];
const bank = (v) => v.scope === 'Bank-specific';
const margin = (v) => (v.marginApplies || meta(v)[1]) === 'Yes';
const noMargin = (v) => (margin(v) ? null : 'n/a: no margin');
const swap = (v) => (v.swapRequired || (meta(v)[2] === 'Required' ? 'Yes' : 'No')) === 'Yes';
const swapNa = (v) => (meta(v)[2] === 'Not used' ? 'n/a: not used for custody' : swap(v) ? null : 'n/a: no swap required');
export const DOC_TYPES = ['Signed contract', 'Template', 'Annex', 'Legal opinion', 'Approval memo', 'Credit approval', 'Board resolution', 'Authorised signatories', 'Lien letter', 'Pledge confirmation', 'Other'];
export const daysTo = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${today()}T00:00:00`)) / 864e5);
export const hasContract = (v) => (v.documents ?? []).some((d) => d.type === 'Signed contract' && d.file);
export const agreementStatus = (r) => (r.status === 'Active' && r.v.review && r.v.review < today() ? 'Expired' : r.status);

/* ---------- haircut schedules ---------- */
export const INSTRUMENT_TYPES = ['NTB', 'CBN OMO bill', 'FGN bond', 'State government bond', 'Corporate bond', 'Central bank eligible list'];
export const haircutDef = {
  key: 'haircut',
  base: `${COLLATERAL_BASE}/schedules`,
  listTo: `${COLLATERAL_BASE}?tab=schedules`,
  title: 'Eligibility and Haircut',
  one: 'Haircut schedule',
  icon: Percent,
  flow: 'classic',
  retire: 'Retire',
  tabs: [
    {
      id: 'schedule',
      label: 'Schedule',
      sections: [
        { title: 'Schedule', fields: [f.text('name', 'Schedule Name', { req: true }), f.date('from', 'Effective From', { req: true, info: 'The date this version of the haircut schedule takes effect. Market Risk approves every change, and collateral valuations and margin calls use the new haircuts from this date onwards. It must be today or later.' }), f.sel('appliesTo', 'Haircut Applies To', ['Dirty market value', 'Clean market value'], { req: true })] },
        {
          title: 'Bands',
          fields: [
            f.rows(
              'bands',
              'Eligible Collateral and Haircuts',
              [
                { type: 'sel', key: 'type', label: 'Instrument Type', options: INSTRUMENT_TYPES },
                { type: 'num', key: 'from', label: 'Life From (years)' },
                { type: 'num', key: 'to', label: 'Life To (years)' },
                { type: 'num', key: 'haircut', label: 'Haircut %' },
                { type: 'num', key: 'share', label: 'Max Share %' },
                { type: 'sel', key: 'status', label: 'Status', options: ['Eligible', 'Not eligible'] },
              ],
              { req: true, min: 1, info: 'Which securities count as eligible collateral and the haircut taken off each, by instrument type and remaining life in years. Collateral valuation finds the band for each security, cuts its market value by the haircut and caps it at the max share of the portfolio. For each type the bands must run on without overlaps or gaps; a blank Life To means no upper limit.' }
            ),
          ],
        },
      ],
    },
  ],
  blank: () => ({ name: '', from: today(), appliesTo: 'Dirty market value', bands: [{ type: '', from: '0', to: '', haircut: '', share: '', status: 'Eligible' }] }),
  sample: () => ({ name: 'Secured lending: corporate bonds', bands: [{ type: 'FGN bond', from: '0', to: '5', haircut: '5.00', share: '100', status: 'Eligible' }, { type: 'FGN bond', from: '5', to: '', haircut: '8.00', share: '100', status: 'Eligible' }, { type: 'Corporate bond', from: '0', to: '', haircut: '20.00', share: '25', status: 'Eligible' }] }),
  onChange: () => ({}),
  validate(v, rec) {
    const e = {};
    if (v.name && haircutStore.getAll().some((r) => r.id !== rec?.id && r.v.name.trim().toLowerCase() === v.name.trim().toLowerCase())) e.name = 'A schedule with this name already exists';
    if (v.from && v.from < today() && v.from !== rec?.v.from) e.from = 'Effective From today or later';
    const b = v.bands ?? [];
    if (b.some((x) => !x.type || isBlank(x.haircut) || isBlank(x.from))) e.bands = 'Fill in every band';
    else if (b.some((x) => num(x.haircut) < 0 || num(x.haircut) > 100)) e.bands = 'Haircut 0 to 100';
    else if (tierClash(b, (x) => x.type)) e.bands = 'Haircut bands overlap or leave a gap (COL-005)';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${r.v.name}`,
    columns: [
      { header: 'Schedule', get: (r) => r.id, strong: true },
      { header: 'Name', get: (r) => r.v.name, wrap: true },
      { header: 'Version', get: (r) => `v${r.version}` },
      { header: 'Effective From', get: (r) => r.v.from, date: true },
      { header: 'Haircut Applies To', get: (r) => r.v.appliesTo },
      { header: 'Eligible', get: (r) => r.v.bands.filter((b) => b.status === 'Eligible').length },
      { header: 'Agreements', get: (r) => agreementsOn(r.id).length },
    ],
    filters: [],
    noStatusFilter: true,
  },
  hero: (r) => ({ tag: r.id, title: r.v.name, subtitle: `Applies to ${r.v.appliesTo.toLowerCase()}` }),
  facts: (r) => [['Bands', r.v.bands.length], ['Effective from', r.v.from, 'date'], ['Version', `v${r.version}`], ['Agreements', agreementsOn(r.id).length]],
  retireMsg: (r) => `${r.id} will no longer be used for new valuations.`,
  retireBlock: (r) => (r.id === 'HCS-000101' ? 'The bank policy’s schedule can’t be retired' : null),
  task: { subject: 'Haircut schedule', from: 'Market Risk' },
};
const band = (type, from, to, haircut, share = '100', status = 'Eligible') => ({ type, from, to, haircut, share, status });
export const haircutStore = createProductStore({
  seed: () => [
    seeded('HCS-000101', 'Active', { name: 'Interbank repo: FGN and CBN securities', from: '2026-01-05', appliesTo: 'Dirty market value', bands: [band('NTB', '0', '', '2.00'), band('CBN OMO bill', '0', '', '2.00'), band('FGN bond', '0', '5', '5.00'), band('FGN bond', '5', '', '8.00'), band('State government bond', '0', '', '15.00', '20'), band('Corporate bond', '0', '', '20.00', '10', 'Not eligible')] }, { version: 2 }),
    seeded('HCS-000102', 'Active', { name: 'Secured placements', from: '2026-01-05', appliesTo: 'Dirty market value', bands: [band('NTB', '0', '', '3.00'), band('FGN bond', '0', '', '8.00'), band('Corporate bond', '0', '', '20.00', '25')] }),
    seeded('HCS-000103', 'Active', { name: 'Central bank facility (margin ratio 1.05)', from: '2026-01-05', appliesTo: 'Clean market value', bands: [band('Central bank eligible list', '0', '', '5.00'), band('NTB', '0', '', '5.00'), band('FGN bond', '0', '', '5.00')] }),
  ],
  newId: (_v, all) => nextId('HCS-', 6, all, 101),
  def: () => haircutDef,
});
haircutDef.store = haircutStore;
export const LK_SCHEDULE = lk('Haircut Schedule', () => haircutStore.getAll().map((r) => ({ id: r.id, name: r.v.name, status: r.status })));
// the haircut of a security under a schedule → { haircut, eligible }
export function haircutFor(scheduleId, type, lifeYears) {
  const s = haircutStore.get(scheduleId);
  const b = s?.v.bands.find((x) => x.type === type && lifeYears >= (num(x.from) ?? 0) && (isBlank(x.to) || lifeYears < num(x.to)));
  return b ? { haircut: num(b.haircut), eligible: b.status === 'Eligible' } : { haircut: null, eligible: false };
}

/* ---------- agreements ---------- */
export const agreementDef = {
  key: 'agreement',
  base: `${COLLATERAL_BASE}/agreements`,
  listTo: COLLATERAL_BASE,
  title: 'Agreements',
  one: 'Collateral agreement',
  icon: FileSignature,
  flow: 'classic',
  retire: 'Retire',
  statusOf: agreementStatus,
  policyNew: ['marginMethod', 'threshold', 'minTransfer', 'deadline', 'marginForm', 'schedule', 'priceSource', 'substitution', 'reuse', 'team', 'swapNotice', 'swapBuffer'],
  policy: {
    marginApplies: (v) => meta(v)[1],
    marginMethod: 'Haircut (% of market value)',
    threshold: '2.00',
    minTransfer: '10,000,000.00',
    deadline: '10:00 next business day',
    marginForm: 'Securities only',
    cashInterest: 'None',
    schedule: 'HCS-000101',
    priceSource: 'FMDQ_LIST',
    substitution: 'With consent',
    reuse: 'Not permitted',
    team: 'TEAM-009',
    swapRequired: (v) => (meta(v)[2] === 'Required' ? 'Yes' : 'No'),
    swapNotice: '10',
    swapBuffer: '2',
  },
  tabs: [
    {
      id: 'general',
      label: 'General',
      sections: [
        {
          title: 'Agreement',
          fields: [
            f.text('name', 'Agreement Name', { req: true }),
            f.radio('scope', 'Agreement Scope', ['Bank-specific', 'Standard'], { req: true }),
            f.sel('type', 'Agreement Type', (v) => typesOf(v.scope), { req: true }),
            f.look('cpty', 'Counterparty', LK_BANKS, { req: bank, na: (v) => (bank(v) ? null : 'n/a: standard agreement'), info: 'The bank or central bank this bank-specific agreement is signed with. Repos and secured deals with that counterparty use this agreement’s margin terms and haircuts, and are refused when it has none active. Only one active agreement of each type is allowed per bank; standard agreements cover all customers and have no counterparty.' }),
            f.look('entity', 'Legal Entity', LK_ENTITY, { req: true }),
            f.multi('directions', 'Allowed Directions', (v) => meta(v)[3], { req: true }),
            f.date('signed', 'Signed Date', { req: bank }),
            f.date('review', 'Review Date', { req: true }),
            f.sel('netting', 'Netting Opinion', ['Held', 'Not held'], { na: (v) => (bank(v) ? null : 'n/a: standard agreement') }),
            f.ro('version', 'Version', (v) => `v${v._version ?? 1}`),
          ],
        },
        {
          title: 'Documents',
          fields: [
            f.rows('documents', 'Documents', [{ type: 'sel', key: 'type', label: 'Type', options: DOC_TYPES }, { type: 'text', key: 'file', label: 'File' }, { type: 'text', key: 'ver', label: 'Version' }, { type: 'date', key: 'signed', label: 'Signed Date' }, { type: 'date', key: 'expiry', label: 'Expiry' }], { info: 'The legal papers behind the agreement, such as the signed contract, legal opinion or lien letter, with their versions and dates. They are kept as the record of what was agreed. A bank-specific agreement cannot be approved, or used on deals, until a signed contract is attached.' }),
          ],
        },
      ],
    },
    {
      id: 'margin',
      label: 'Margin Terms',
      sections: [
        {
          title: 'Margin Terms',
          fields: [
            f.sel('marginApplies', 'Margin Applies', ['Yes', 'No']),
            f.sel('marginMethod', 'Margin Method', ['Haircut (% of market value)', 'Margin ratio'], { na: noMargin }),
            f.num('threshold', 'Margin Threshold %', { na: noMargin }),
            f.num('minTransfer', 'Min. Transfer (NGN)', { na: noMargin }),
            f.sel('deadline', 'Margin Deadline', ['10:00 next business day', '12:00 next business day', 'Same day 16:00'], { na: noMargin }),
            f.sel('marginForm', 'Margin Form', ['Securities only', 'Cash or securities'], { na: noMargin }),
            f.sel('cashInterest', 'Cash Margin Interest', ['None', 'Overnight rate', 'Agreed rate'], { na: (v) => noMargin(v) ?? (v.marginForm === 'Cash or securities' ? null : 'n/a: securities only') }),
          ],
        },
      ],
    },
    {
      id: 'rules',
      label: 'Collateral Rules',
      sections: [
        {
          title: 'Collateral Rules',
          fields: [
            f.look('schedule', 'Eligibility and Haircut', LK_SCHEDULE),
            f.look('priceSource', 'Price Source', lk('Price Source', () => PRICE_SOURCES)),
            f.sel('substitution', 'Substitution', ['With consent', 'Free', 'Not allowed']),
            f.sel('reuse', 'Re-use of Collateral', ['Not permitted', 'Permitted']),
            f.look('team', 'Notify Team', LK_TEAM),
            f.sel('swapRequired', 'Swap Required', ['Yes', 'No'], { na: (v) => (meta(v)[2] === 'Not used' ? 'n/a: not used for custody' : null) }),
            f.num('swapNotice', 'Swap Notice (days)', { na: swapNa, info: 'How many business days’ notice must be given before pledged collateral is swapped for other securities, for example when it nears maturity. Collateral monitoring raises the swap this far ahead so the notify team can act. Left blank, 10 business days apply.' }),
            f.num('swapBuffer', 'Swap-by Buffer (days)', { na: swapNa, info: 'How many business days before the due date the replacement collateral must actually be in place. It sets the swap-by date inside the notice period, leaving time to settle the new securities. It must be fewer days than the swap notice; left blank, 2 business days apply.' }),
          ],
        },
      ],
    },
  ],
  blank: () => fillPolicy(agreementDef, { name: '', scope: 'Bank-specific', type: 'Interbank (NMRA)', cpty: '', entity: '', directions: ['Pledged From', 'Pledged To'], signed: '', review: '', netting: '', documents: [], marginApplies: '', marginMethod: '', threshold: '', minTransfer: '', deadline: '', marginForm: '', cashInterest: '', schedule: '', priceSource: '', substitution: '', reuse: '', team: '', swapRequired: '', swapNotice: '', swapBuffer: '' }, agreementDef.policyNew),
  sample: () => ({ name: 'DB-FRA Interbank (GMRA)', type: 'Interbank (GMRA)', cpty: cpByShort('DB-FRA'), entity: bankEntities()[0]?.id ?? '', signed: '2026-11-02', review: '2027-11-02', netting: 'Held', documents: [{ type: 'Signed contract', file: 'GMRA-DB-FRA.pdf', ver: '1', signed: '2026-11-02', expiry: '' }] }),
  onChange(key, val, v) {
    const p = {};
    if (key === 'scope') {
      const t = typesOf(val)[0];
      Object.assign(p, { type: t, directions: AGREEMENT_TYPES[t][3], marginApplies: '', swapRequired: '', ...(val === 'Standard' ? { cpty: '', netting: '' } : {}) });
    }
    if (key === 'type') Object.assign(p, { directions: AGREEMENT_TYPES[val][3], marginApplies: '', swapRequired: '' });
    if (key === 'marginForm' && val !== 'Cash or securities') p.cashInterest = '';
    return p && v ? p : {};
  },
  validate(v, rec, { draft } = {}) {
    const e = {};
    if (meta(v)[0] !== v.scope) e.type = `${v.type} is a ${meta(v)[0].toLowerCase()} agreement`;
    if (bank(v) && v.cpty && !['Financial Institution', 'Central Bank'].includes(cpTypeOf(v.cpty))) e.cpty = 'Choose a bank counterparty (COL-035)';
    else if (bank(v) && v.cpty && agreementStore.getAll().some((r) => r.id !== rec?.id && isLive(r) && r.v.cpty === v.cpty && r.v.type === v.type)) e.cpty = 'An active agreement of this type already exists for this bank (COL-004)';
    if (v.signed && v.signed > today()) e.signed = 'Signed date cannot be in the future';
    if (v.review && v.signed && v.review <= v.signed) e.review = 'Review date must be after the signed date';
    if (!isBlank(v.threshold) && (num(v.threshold) == null || num(v.threshold) < 0 || num(v.threshold) > 100)) e.threshold = 'Threshold 0 to 100';
    if (!isBlank(v.swapBuffer) && num(v.swapBuffer) >= (num(v.swapNotice) ?? 10)) e.swapBuffer = 'Swap buffer must be fewer days than the notice lead time';
    if (v.schedule && haircutStore.get(v.schedule)?.status !== 'Active') e.schedule = 'Choose an active haircut schedule';
    if (!draft && bank(v) && !hasContract(v)) e.documents = 'Attach the signed document before approval (COL-034)';
    return e;
  },
  list: {
    search: (r) => `${r.id} ${r.v.name} ${cpShort(r.v.cpty)}`,
    columns: [
      { header: 'Agreement', get: (r) => r.id, strong: true },
      { header: 'Name', get: (r) => r.v.name, wrap: true },
      { header: 'Scope', get: (r) => r.v.scope },
      { header: 'Type', get: (r) => r.v.type },
      { header: 'Counterparty', get: (r) => (r.v.cpty ? cpShort(r.v.cpty) : '') },
      { header: 'Directions', get: (r) => r.v.directions.join(', '), wrap: true },
      { header: 'Margin', get: (r) => (margin(r.v) ? 'Yes' : 'No') },
      { header: 'Review date', get: (r) => r.v.review, date: true },
    ],
    filters: [
      { key: 'scope', label: 'Scope', get: (r) => r.v.scope },
      { key: 'type', label: 'Type', get: (r) => r.v.type },
    ],
  },
  hero: (r) => ({ tag: r.id, title: r.v.name, subtitle: `${r.v.type} · ${r.v.scope}` }),
  facts: (r) => [['Counterparty', r.v.cpty ? cpShort(r.v.cpty) : 'All customers'], ['Margin', margin(r.v) ? 'Yes' : 'No'], ['Review date', r.v.review, 'date'], ['Last updated', r.updatedAt, 'date']],
  retireMsg: (r) => `${r.id} will no longer be available for new records or deals.`,
  task: { subject: 'Collateral agreement', from: 'Treasury Ops' },
};
// the papers each seeded agreement keeps on file (17 Dec 2026): a standard one its template, annex, legal opinion and
// approval memo; a bank-specific one the signed contract and annex, legal opinion, credit approval, the counterparty's
// board resolution and signatory list (a central bank pledge adds the lien letter and pledge confirmation)
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const paper = (type, file, signed, expiry = '', ver = '1') => ({ type, file, ver, signed, expiry });
function seedDocs(status, o) {
  const n = slug(o.name);
  if (o.scope === 'Standard')
    return [
      paper('Template', `${n}_template.pdf`, '2025-03-03', '', '2'),
      paper('Annex', `${n}_annex_eligible_collateral.pdf`, '2025-03-03', '', '2'),
      paper('Legal opinion', `${n}_legal_opinion.pdf`, '2025-02-20', '2027-02-20'),
      paper('Approval memo', `${n}_approval_memo.pdf`, '2025-02-27'),
    ];
  const signed = o.signed ?? '2025-06-12';
  const pending = status === 'Pending approval';
  return [
    paper('Signed contract', `${n}_signed_agreement.pdf`, signed),
    paper('Annex', `${n}_annex_eligible_collateral.pdf`, signed),
    ...(o.type === 'Central bank pledge' ? [paper('Lien letter', `${n}_lien_letter.pdf`, signed), paper('Pledge confirmation', `${n}_cscs_pledge_confirmation.pdf`, '2025-06-13')] : []),
    paper('Legal opinion', pending ? '' : `${n}_legal_opinion.pdf`, pending ? '' : '2025-05-22', pending ? '' : '2027-05-22'),
    paper('Credit approval', `${n}_credit_approval.pdf`, '2025-05-29'),
    paper('Board resolution', `${n}_board_resolution.pdf`, '2025-04-28'),
    paper('Authorised signatories', `${n}_authorised_signatories.pdf`, '2025-06-02', '2027-06-30'),
  ];
}
const A = (id, status, o) => seeded(id, status, fillPolicy(agreementDef, { ...agreementDef.blank(), entity: bankEntities()[0]?.id ?? '', signed: o.scope === 'Standard' ? '' : '2025-06-12', review: '2027-06-30', netting: o.scope === 'Standard' ? '' : 'Held', documents: o.scope === 'Standard' ? [{ type: 'Template', file: `${o.name}.pdf`, ver: '1', signed: '', expiry: '' }] : [{ type: 'Signed contract', file: `${o.name}.pdf`, ver: '1', signed: '2025-06-12', expiry: '' }], directions: AGREEMENT_TYPES[o.type][3], documents: seedDocs(status, o), marginApplies: '', swapRequired: '', ...o }));
export const agreementStore = createProductStore({
  seed: () => [
    A('COL-AGR-000300', 'Active', { name: 'CBN Pledge Facility', scope: 'Bank-specific', type: 'Central bank pledge', cpty: cpByShort('CBN'), schedule: 'HCS-000103' }),
    A('COL-AGR-000318', 'Active', { name: 'ZENITH Interbank (NMRA)', scope: 'Bank-specific', type: 'Interbank (NMRA)', cpty: cpByShort('ZENITH') }),
    A('COL-AGR-000355', 'Active', { name: 'ACCESS Interbank (NMRA)', scope: 'Bank-specific', type: 'Interbank (NMRA)', cpty: cpByShort('ACCESS') }),
    A('COL-AGR-000377', 'Active', { name: 'CITI-NY Interbank (NMRA)', scope: 'Bank-specific', type: 'Interbank (NMRA)', cpty: cpByShort('CITI-NY') }),
    A('COL-AGR-000430', 'Active', { name: 'SCB-LON Interbank (GMRA)', scope: 'Bank-specific', type: 'Interbank (GMRA)', cpty: cpByShort('SCB-LON'), review: '2026-12-18' }),
    A('COL-AGR-000402', 'Active', { name: 'Customer Secured Standard', scope: 'Standard', type: 'Customer secured', schedule: 'HCS-000102' }),
    A('COL-AGR-000410', 'Active', { name: 'Customer Lien Standard', scope: 'Standard', type: 'Lien', schedule: 'HCS-000102' }),
    A('COL-AGR-000420', 'Active', { name: 'Custody Standard', scope: 'Standard', type: 'Custody' }),
    A('COL-AGR-000441', 'Pending approval', { name: 'JPM Institutional pledge', scope: 'Bank-specific', type: 'Institutional pledge', cpty: cpByShort('JPM') }),
  ],
  newId: (_v, all) => nextId('COL-AGR-', 6, all, 300),
  def: () => agreementDef,
});
agreementDef.store = agreementStore;
export const LK_AGREEMENT = (scope) => lk('Collateral Agreement', () => agreementStore.getAll().filter((r) => !scope || r.v.scope === scope).map((r) => ({ id: r.id, name: r.v.name, type: r.v.type, status: agreementStatus(r) })), { columns: [{ key: 'id', header: 'Agreement' }, { key: 'name', header: 'Name' }, { key: 'type', header: 'Type' }, { key: 'status', header: 'Status' }] });
export const agreementsOn = (schedule) => agreementStore.getAll().filter((r) => (r.v.schedule || 'HCS-000101') === schedule).map((r) => ({ ...r, how: r.v.schedule ? 'On the agreement' : 'Through bank policy' }));
// the agreement a secured deal or repo uses: the bank's own signed one, or the standard one for everyone else
export function agreementForDeal(cpty, standardId) {
  if (['Financial Institution', 'Central Bank'].includes(cpTypeOf(cpty))) {
    const own = agreementStore.getAll().find((r) => r.v.cpty === cpty && r.v.scope === 'Bank-specific' && isLive(r) && agreementStatus(r) !== 'Expired');
    if (!own) return { ok: false, why: `${cpShort(cpty)} has no active agreement` };
    if (!hasContract(own.v)) return { ok: false, why: `${own.id} has no signed contract` };
    return { ok: true, id: own.id, v: own.v, schedule: own.v.schedule || 'HCS-000101' };
  }
  const std = agreementStore.get(standardId || 'COL-AGR-000402');
  if (!std || !isLive(std)) return { ok: false, why: 'The standard agreement is inactive' };
  return { ok: true, id: std.id, v: std.v, schedule: std.v.schedule || 'HCS-000101' };
}

/* ---------- bank policy (view only) ---------- */
export const COLLATERAL_POLICY = {
  version: 1,
  approved: '2026-10-20',
  rows: [
    ['Valuation runs', 'End of day 18:30', 'Optional intraday 13:30'],
    ['Price basis / max price age', 'Dirty / 1 business day', 'Older prices count as stale (COL-013)'],
    ['Missing price action', 'Hold record, raise exception', 'Or use last approved price within max age'],
    ['Margin terms when blank', 'Threshold 2.00%; minimum transfer 10,000,000.00; deadline 10:00 next business day; securities only', 'Used when Margin Terms fields are blank'],
    ['Collateral rules when blank', 'Schedule HCS-000101; FMDQ prices; substitution with consent; re-use not permitted', 'Used when Collateral Rules fields are blank'],
    ['Concentration', 'Per counterparty, above 10,000,000,000.00', 'Smaller portfolios not tested (COL-007)'],
    ['Call face rounding / call approval', '1,000,000 / above 500,000,000.00', 'Suggested face; second approver (COL-022)'],
    ['Unmet call action', 'Margin Default and notify Repo', 'Or escalate only (COL-009)'],
    ['Return of excess', 'On request only', 'Or propose automatically (COL-019)'],
    ['Deal collateral maturity buffer', '5 business days', 'Must not mature within this of deal maturity (COL-016)'],
    ['Swap rule when blank', 'Notice lead time 10 business days; swap-by buffer 2 business days', 'COL-025, COL-026'],
    ['Notify team', 'Treasury Ops: Collateral Desk', 'Default team on records and agreements'],
    ['Dispute escalation', '24 hours', 'COL-012'],
    ['Notification channels', 'Email, SWIFT MT', 'Offered on margin calls'],
  ],
};
