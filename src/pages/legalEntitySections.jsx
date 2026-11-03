import { CheckCircle2, XCircle } from 'lucide-react';
import { ISO_CURRENCIES } from '../data/currencies.js';
import { LOOKUPS } from '../data/lookups.jsx';
import { gleifLookup, isValidLei } from '../data/legalEntities.js';
import { ddmmyyyy } from '../data/holidayCalendars.js';
import { todayIso } from '../utils/format.js';

/*
 * The sub-tables on a legal entity's page. Each section has a form (`fields`) and a table (`columns`).
 * Field types: text · email · date · textarea · select · lookup · checkbox · auto (read-only, filled in).
 * Every reference field is a lookup (see data/lookups.jsx). `approval` sections need a second approver.
 */

const lk = (name) => (id) => {
  if (!id) return '—';
  const cfg = LOOKUPS[name];
  return cfg.label(cfg.get(id)) || id;
};
const entityName = lk('entity');
const dash = (v) => v || '—';
const date = (v) => (v ? ddmmyyyy(v) : '—');
const yes = (v) => (v ? 'Yes' : 'No');
const CURRENCIES = ISO_CURRENCIES.map((c) => c.code);

// "01/03/2026 → 31/12/2026" style range, open-ended when there is no end date
const range = (from, to) => `${date(from)} → ${to ? ddmmyyyy(to) : 'open'}`;

function leiInfo(lei) {
  const value = (lei ?? '').trim().toUpperCase();
  if (!value) return null;
  const checksum = isValidLei(value);
  return { checksum, registered: checksum ? gleifLookup(value) : undefined };
}

const daysUntil = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(`${todayIso()}T00:00:00`)) / 86400000);

export const SECTIONS = [
  {
    key: 'agreements',
    title: 'Legal Agreement',
    description: 'Master agreements in place with this entity.',
    noun: 'agreement',
    fields: [
      { key: 'agreementType', label: 'Agreement Type', type: 'select', options: ['ISDA', 'CSA', 'GMRA', 'GMSLA'], required: true },
      { key: 'effectiveDate', label: 'Effective Date', type: 'date', required: true },
      { key: 'terminationDate', label: 'Termination Date', type: 'date' },
      { key: 'netting', label: 'Netting Election', type: 'select', options: ['Yes', 'No'] },
      { key: 'collateral', label: 'Collateral Terms', type: 'text', placeholder: 'e.g. CSA — daily margining' },
      { key: 'calcAgent', label: 'Calculation Agent', type: 'lookup', lookup: 'calcAgent' },
    ],
    validate: (v) => ({ ...(v.terminationDate && v.effectiveDate && v.terminationDate < v.effectiveDate ? { terminationDate: 'Termination must be after the effective date.' } : {}) }),
    columns: () => [
      { key: 'agreementType', header: 'Agreement', render: (r) => <b>{r.agreementType}</b> },
      { key: 'effectiveDate', header: 'Effective', render: (r) => date(r.effectiveDate) },
      { key: 'terminationDate', header: 'Termination', render: (r) => date(r.terminationDate) },
      { key: 'netting', header: 'Netting', render: (r) => dash(r.netting) },
      { key: 'collateral', header: 'Collateral terms', wrap: true, render: (r) => dash(r.collateral) },
      { key: 'calcAgent', header: 'Calculation agent', headerWrap: true, render: (r) => lk('calcAgent')(r.calcAgent) },
    ],
    label: (r) => r.agreementType,
  },
  {
    key: 'rating',
    title: 'Rating',
    description: 'External agency ratings and the internal credit score.',
    noun: 'rating',
    fields: [
      { key: 'agency', label: 'Agency', type: 'select', options: ['Moody’s', 'S&P', 'Fitch'], required: true },
      { key: 'rating', label: 'Rating', type: 'text', required: true, placeholder: 'e.g. A2' },
      { key: 'outlook', label: 'Outlook', type: 'select', options: ['Positive', 'Stable', 'Negative'] },
      { key: 'effectiveDate', label: 'Effective Date', type: 'date', required: true },
      { key: 'internalScore', label: 'Internal Score', type: 'text', placeholder: '0–100' },
    ],
    validate: (v) => ({ ...(v.internalScore && !(Number(v.internalScore) >= 0 && Number(v.internalScore) <= 100) ? { internalScore: 'Enter a score from 0 to 100.' } : {}) }),
    columns: () => [
      { key: 'agency', header: 'Agency', render: (r) => <b>{r.agency}</b> },
      { key: 'rating', header: 'Rating', render: (r) => r.rating },
      { key: 'outlook', header: 'Outlook', render: (r) => dash(r.outlook) },
      { key: 'effectiveDate', header: 'Effective', render: (r) => date(r.effectiveDate) },
      { key: 'internalScore', header: 'Internal score', headerWrap: true, align: 'right', render: (r) => <span className="num">{dash(r.internalScore)}</span> },
    ],
    label: (r) => `${r.agency} ${r.rating}`,
  },
  {
    key: 'ssis',
    title: 'SSIs',
    description: 'Standing settlement instructions. Children inherit their parent’s unless they override them.',
    noun: 'SSI',
    approval: true,
    fields: [
      { key: 'currency', label: 'Currency', type: 'select', options: CURRENCIES, required: true },
      { key: 'market', label: 'Market', type: 'text', required: true, placeholder: 'e.g. New York' },
      { key: 'correspondent', label: 'Correspondent / Nostro Bank', type: 'lookup', lookup: 'agent', required: true, hint: 'Entities with the Agent role only.' },
      { key: 'routing', label: 'BIC / IBAN / ABA', type: 'text', required: true },
      { key: 'accountNumber', label: 'Account Number', type: 'text', required: true },
      { key: 'effectiveFrom', label: 'Effective From', type: 'date', required: true },
      { key: 'effectiveTo', label: 'Effective To', type: 'date' },
    ],
    validate: (v) => ({ ...(v.effectiveTo && v.effectiveFrom && v.effectiveTo < v.effectiveFrom ? { effectiveTo: 'Must be after the start date.' } : {}) }),
    columns: () => [
      { key: 'ccy', header: 'Currency · Market', headerWrap: true, wrap: true, render: (r) => <><b>{r.currency}</b> · {r.market}</> },
      { key: 'correspondent', header: 'Correspondent / Nostro', headerWrap: true, wrap: true, render: (r) => lk('agent')(r.correspondent) },
      { key: 'routing', header: 'BIC / IBAN / ABA', headerWrap: true, wrap: true, render: (r) => <span className="num">{r.routing}</span> },
      { key: 'accountNumber', header: 'Account', wrap: true, render: (r) => <span className="num">{r.accountNumber}</span> },
      { key: 'range', header: 'Effective range', headerWrap: true, wrap: true, render: (r) => range(r.effectiveFrom, r.effectiveTo) },
    ],
    label: (r) => `${r.currency} · ${r.market}`,
  },
  {
    key: 'netting',
    title: 'Netting',
    description: 'Netting agreements and the sets they cover.',
    noun: 'netting record',
    fields: [
      { key: 'reference', label: 'Netting Agreement Reference', type: 'text', required: true },
      { key: 'nettingType', label: 'Netting Type', type: 'select', options: ['Payment', 'Close-out', 'Cross-product'], required: true },
      { key: 'nettingSetId', label: 'Netting Set ID', type: 'text' },
      { key: 'products', label: 'Eligible Products', type: 'text', placeholder: 'e.g. FX, Money Market' },
    ],
    columns: () => [
      { key: 'reference', header: 'Reference', render: (r) => <b>{r.reference}</b> },
      { key: 'nettingType', header: 'Type', render: (r) => r.nettingType },
      { key: 'nettingSetId', header: 'Netting set', render: (r) => dash(r.nettingSetId) },
      { key: 'products', header: 'Eligible products', wrap: true, render: (r) => dash(r.products) },
    ],
    label: (r) => r.reference,
  },
  {
    key: 'accounts',
    title: 'Account',
    description: 'Cash and securities accounts held for this entity.',
    noun: 'account',
    approval: true,
    fields: [
      { key: 'currency', label: 'Currency', type: 'select', options: CURRENCIES, required: true },
      { key: 'market', label: 'Market', type: 'text', placeholder: 'e.g. New York' },
      { key: 'accountNumber', label: 'Account Number', type: 'text', required: true },
      { key: 'custodian', label: 'Custodian / Agent', type: 'lookup', lookup: 'agent' },
      { key: 'accountType', label: 'Account Type', type: 'select', options: ['Cash', 'Securities'], required: true },
    ],
    columns: () => [
      { key: 'currency', header: 'Currency', render: (r) => <b>{r.currency}</b> },
      { key: 'market', header: 'Market', render: (r) => dash(r.market) },
      { key: 'accountNumber', header: 'Account number', headerWrap: true, render: (r) => <span className="num">{r.accountNumber}</span> },
      { key: 'custodian', header: 'Custodian / Agent', headerWrap: true, wrap: true, render: (r) => lk('agent')(r.custodian) },
      { key: 'accountType', header: 'Type', render: (r) => r.accountType },
    ],
    label: (r) => `${r.currency} ${r.accountType} ${r.accountNumber}`,
  },
  {
    key: 'relations',
    title: 'Relation',
    description: 'Other entities this one is related to.',
    noun: 'relation',
    fields: [
      { key: 'relatedEntity', label: 'Related Entity', type: 'lookup', lookup: 'entity', required: true, filter: (item, { entity }) => item.id !== entity.id },
      { key: 'relationshipType', label: 'Relationship Type', type: 'select', options: ['Guarantor', 'Affiliate', 'Broker-of-Record'], required: true },
      { key: 'effectiveDate', label: 'Effective Date', type: 'date', required: true },
    ],
    columns: () => [
      { key: 'relatedEntity', header: 'Related entity', wrap: true, render: (r) => <b>{entityName(r.relatedEntity)}</b> },
      { key: 'relationshipType', header: 'Relationship', render: (r) => r.relationshipType },
      { key: 'effectiveDate', header: 'Effective', render: (r) => date(r.effectiveDate) },
    ],
    label: (r) => entityName(r.relatedEntity),
  },
  {
    key: 'registration',
    title: 'Registration',
    description: 'LEI, tax and regulatory classification, KYC and sanctions screening.',
    noun: 'registration',
    fields: [
      { key: 'lei', label: 'LEI', type: 'text', required: true, placeholder: '20 characters, e.g. 5493001KJTIIGC8Y1R20', wide: true },
      { key: 'leiExpiry', label: 'LEI Renewal / Expiry Date', type: 'date', required: true },
      { key: 'taxId', label: 'Tax ID / VAT', type: 'text' },
      { key: 'giin', label: 'GIIN (FATCA)', type: 'text' },
      { key: 'crs', label: 'CRS Classification', type: 'select', options: ['Reportable', 'Active NFE', 'Passive NFE', 'Not applicable'] },
      { key: 'emir', label: 'EMIR Classification', type: 'select', options: ['FC', 'NFC'] },
      { key: 'kyc', label: 'KYC / AML Status', type: 'select', options: ['Verified', 'In review', 'Expired', 'Not started'] },
      { key: 'lastReview', label: 'Last Review Date', type: 'date' },
      { key: 'sanctions', label: 'Sanctions screening flag', type: 'checkbox', checkLabel: 'A screening hit is under review' },
    ],
    validate: (v) => {
      const info = leiInfo(v.lei);
      return info && !info.checksum ? { lei: 'Not a valid LEI — it must be 20 characters and pass the ISO 17442 checksum.' } : {};
    },
    // live feedback under the form: checksum + registry check + renewal
    extra: (v) => {
      const info = leiInfo(v.lei);
      if (!info) return null;
      return (
        <ul className="lei-checks">
          <li className={info.checksum ? 'is-ok' : 'is-bad'}>
            {info.checksum ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
            {info.checksum ? 'ISO 17442 checksum is valid' : 'Fails the ISO 17442 checksum'}
          </li>
          {info.checksum && (
            <li className={info.registered ? 'is-ok' : 'is-warn'}>
              {info.registered ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
              {info.registered ? `GLEIF registry: ${info.registered}` : 'Not found in the GLEIF registry — check the number'}
            </li>
          )}
        </ul>
      );
    },
    columns: () => [
      { key: 'lei', header: 'LEI', headerWrap: true, wrap: true, render: (r) => <b className="num lei">{r.lei || '—'}</b> },
      {
        key: 'leiExpiry',
        header: 'LEI renewal',
        headerWrap: true,
        render: (r) => {
          const d = r.leiExpiry ? daysUntil(r.leiExpiry) : null;
          return (
            <span className="lei-renewal">
              {date(r.leiExpiry)}
              {d !== null && d < 0 && <small className="is-bad">Expired</small>}
              {d !== null && d >= 0 && d <= 60 && <small className="is-warn">Renew in {d} days</small>}
            </span>
          );
        },
      },
      { key: 'taxId', header: 'Tax ID', render: (r) => dash(r.taxId) },
      { key: 'emir', header: 'EMIR', render: (r) => dash(r.emir) },
      { key: 'kyc', header: 'KYC / AML', headerWrap: true, render: (r) => dash(r.kyc) },
      { key: 'lastReview', header: 'Last review', headerWrap: true, render: (r) => date(r.lastReview) },
      { key: 'sanctions', header: 'Sanctions', render: (r) => (r.sanctions ? <span className="err-text">Flagged</span> : yes(false)) },
    ],
    label: (r) => r.lei || 'registration',
  },
];

export const emptyValues = (section, entity) => Object.fromEntries(section.fields.map((f) => [f.key, f.type === 'checkbox' ? false : f.type === 'auto' ? entity.shortName : '']));
