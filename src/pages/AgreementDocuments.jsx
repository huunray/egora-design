import { useState } from 'react';
import { Download, Eye, MoreVertical, SearchX } from 'lucide-react';
import Panel from '../components/Panel.jsx';
import DataTable from '../components/DataTable.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Menu from '../components/Menu.jsx';
import DocumentDrawer, { downloadDocument } from '../components/DocumentDrawer.jsx';
import { formatDate } from '../utils/format.js';
import { findEntity } from '../data/legalEntities.js';
import { agreementDef } from '../data/products/collateral.js';
import './DealPages.css';

// Configuration › Collateral Management › an agreement › Documents (17 Dec 2026): the agreement's papers laid out as on
// a deal's Documents tab: a table (type with what it is, reference, version, requirement, dates, file and status, ⋯),
// and a row opens the slide-out with the document's information and a preview of the paper itself.
const WHAT = {
  'Signed contract': ['The agreement as signed by both parties', 'AGR', 'both'],
  Template: ['The standard wording every customer signs', 'TPL', 'us'],
  Annex: ['Eligible collateral, haircuts and limits schedule', 'ANX', 'both'],
  'Legal opinion': ['Counsel’s opinion that the agreement is enforceable', 'LOP', 'counsel'],
  'Approval memo': ['Internal approval to use the agreement', 'APM', 'us'],
  'Credit approval': ['Credit committee approval of the exposure', 'CRA', 'us'],
  'Board resolution': ['Counterparty board authority to enter the agreement', 'BRD', 'them'],
  'Authorised signatories': ['Who may sign and instruct under the agreement', 'ASL', 'them'],
  'Lien letter': ['Lien over the pledged securities', 'LNL', 'them'],
  'Pledge confirmation': ['Depository confirmation of the pledge', 'PLC', 'csd'],
  Other: ['Supporting document', 'DOC', 'us'],
};
const COUNSEL = 'Aluko & Oyebode, Barristers and Solicitors';
const CSD = 'Central Securities Clearing System Plc';
const day = (iso) => (iso ? formatDate(iso) : '—');
const nameOf = (id, fallback) => findEntity(id)?.fullName ?? fallback;

function mustHave(v, type) {
  if (type === 'Signed contract') return v.scope === 'Bank-specific';
  if (type === 'Template') return v.scope === 'Standard';
  if (type === 'Lien letter' || type === 'Pledge confirmation') return v.type === 'Central bank pledge';
  return type === 'Annex' || type === 'Legal opinion';
}

export function agreementDocuments(r) {
  const v = r.v;
  const us = nameOf(v.entity, 'Meristem Securities Limited');
  const them = v.cpty ? nameOf(v.cpty, v.cpty) : 'Every customer on the standard terms';
  const seq = r.id.replace(/\D/g, '').slice(-4);
  return (v.documents ?? []).map((d, i) => {
    const [what, code, from] = WHAT[d.type] ?? WHAT.Other;
    const attached = Boolean(d.file);
    const ref = `${code}-${(d.signed || '2025').slice(0, 4)}-${seq}${i}`;
    const issuer = { us, them: v.cpty ? them : us, counsel: COUNSEL, csd: CSD, both: us }[from];
    return {
      id: `${r.id}-doc${i}`,
      type: d.type,
      what,
      ref: attached ? ref : null,
      ver: d.ver || '1',
      requirement: mustHave(v, d.type) ? 'Mandatory' : 'Optional',
      issued: d.signed || null,
      expiry: d.expiry || null,
      file: d.file || null,
      status: attached ? 'Attached' : 'Not attached',
      issuer,
      source: from === 'us' || from === 'both' ? 'Uploaded in Egora' : from === 'csd' ? 'CSCS e-Portal' : 'Received by e-mail',
      size: attached ? `${(((seq * (i + 3)) % 1800) / 1000 + 0.2).toFixed(1)} MB` : '—',
      more: [
        ['Agreement', `${r.id} · ${v.name}`],
        ['Version', `v${d.ver || '1'}`],
        ['Expiry', day(d.expiry)],
      ],
      paper: attached
        ? {
            issuer: issuer.toUpperCase(),
            division: from === 'counsel' ? 'Banking and Finance Practice · Lagos' : from === 'csd' ? 'Trade Settlement and Depository Services' : from === 'them' ? 'Treasury and Markets Division' : 'Treasury Operations · 20A Gerrard Road, Ikoyi, Lagos',
            title: `${d.type} · ${v.name}`.toUpperCase(),
            related: r.id,
            relatedKind: 'agreement',
            partyA: ['COUNTERPARTY', them, 'Lagos, Nigeria'],
            partyB: ['OUR BANK', us, 'Ikoyi, Lagos, Nigeria'],
            heading: `${d.type} — ${v.name}`,
            terms: [
              ['Agreement', v.name],
              ['Agreement type', v.type],
              ['Scope', v.scope],
              ['Dated', d.signed || '—'],
              ['Valid until', d.expiry || v.review || '—'],
            ],
            text: `This document forms part of collateral agreement ${r.id} (${v.name}) between ${us} and ${v.cpty ? them : `every customer who signs the standard terms`}. It is kept as the record of what was agreed and is read with the agreement and its annex.`,
          }
        : null,
    };
  });
}

function AgreementDocuments({ r }) {
  const [doc, setDoc] = useState(null);
  const rows = agreementDocuments(r);
  return (
    <>
      <Panel className="deal-tab-table" title="Documents" count={rows.length}>
        <DataTable
          compact
          pageSize={20}
          rows={rows}
          onRowClick={setDoc}
          empty={<EmptyState icon={SearchX} title="No documents" />}
          columns={[
            { key: 'type', header: 'Document Type', wrap: true, render: (x) => (<span className="doc-type"><b>{x.type}</b><small title={x.what}>{x.what}</small></span>) },
            { key: 'ref', header: 'Reference', render: (x) => x.ref ?? <span className="muted">—</span> },
            { key: 'ver', header: 'Version', render: (x) => `v${x.ver}` },
            { key: 'requirement', header: 'Requirement', render: (x) => <span className={`doc-req${x.requirement === 'Mandatory' ? ' is-must' : ''}`}>{x.requirement}</span> },
            { key: 'issued', header: 'Signed Date', sortValue: (x) => x.issued ?? '', render: (x) => (x.issued ? formatDate(x.issued) : <span className="muted">—</span>) },
            { key: 'expiry', header: 'Expiry', sortValue: (x) => x.expiry ?? '', render: (x) => (x.expiry ? formatDate(x.expiry) : <span className="muted">—</span>) },
            {
              key: 'file',
              header: 'File / Status',
              wrap: true,
              render: (x) => (
                <span className={`doc-file${x.file ? '' : ' is-none'}`}>
                  <span title={x.file ?? undefined}>{x.file ?? 'No file attached'}</span>
                  <span className={`doc-status${x.status === 'Attached' ? ' is-on' : ''}`}>{x.status}</span>
                </span>
              ),
            },
            {
              key: 'actions',
              header: 'Action',
              width: 60,
              align: 'right',
              render: (x) => (
                <span onClick={(e) => e.stopPropagation()}>
                  <Menu
                    label={`Actions for ${x.type}`}
                    triggerClassName="row-action"
                    trigger={<MoreVertical size={16} />}
                    items={[
                      { label: 'View', icon: Eye, onClick: () => setDoc(x) },
                      { label: 'Download', icon: Download, disabled: !x.paper, disabledReason: 'No file attached', onClick: () => downloadDocument(x) },
                    ]}
                  />
                </span>
              ),
            },
          ]}
        />
      </Panel>
      <DocumentDrawer doc={doc} onClose={() => setDoc(null)} />
    </>
  );
}

// the view: Documents leaves the General tab and becomes its own tab, last (the form is unchanged)
agreementDef.viewTabs = (r, tabs) => {
  const rest = tabs.map((t) => ({ ...t, sections: t.sections.filter((s) => s.title !== 'Documents') }));
  return [...rest, { id: 'documents', label: 'Documents', count: (r.v.documents ?? []).length, sections: [{ title: 'Documents', bare: true, node: <AgreementDocuments r={r} /> }] }];
};
