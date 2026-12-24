import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Download, FileText, FileX2, Maximize2 } from 'lucide-react';
import Drawer from './Drawer.jsx';
import Modal from './Modal.jsx';
import Button from './Button.jsx';
import { formatDate } from '../utils/format.js';
import './DocumentDrawer.css';

// Operation › Deals › a deal › Documents › View (and a collateral agreement's Documents tab, 17 Dec 2026): one document in a slide-out from the right — its information in a
// box, then a preview of the document itself (expandable), and Download.
const day = (iso) => (iso ? formatDate(iso) : '—');

// the document as paper: letterhead, reference and date, a stamp, the title, the parties, the terms and a signature
export function DocPaper({ doc, large = false }) {
  const p = doc.paper;
  return (
    <article className={`doc-paper${large ? ' doc-paper--lg' : ''}`}>
      <header className="doc-paper__head">
        <div>
          <b>{p.issuer}</b>
          <span>{p.division}</span>
        </div>
        <div className="doc-paper__ref">
          <span>
            Ref: <b>{doc.ref}</b>
          </span>
          <span>Date: {day(doc.issued)}</span>
        </div>
        <span className="doc-paper__stamp" aria-hidden="true">
          <b>ORIGINAL</b>
          <small>RECEIVED · {day(doc.issued)}</small>
        </span>
      </header>
      <div className="doc-paper__title">
        <h4>{p.title}</h4>
        <span>
          Relating to {p.relatedKind ?? 'deal'} <b>{p.related}</b>
        </span>
      </div>
      <div className="doc-paper__parties">
        {[p.partyA, p.partyB].map(([role, name, place]) => (
          <div key={role}>
            <small>{role}</small>
            <b>{name}</b>
            <span>{place}</span>
          </div>
        ))}
      </div>
      <div className="doc-paper__box">
        <div className="doc-paper__box-head">
          <b>{p.heading}</b>
        </div>
        <dl>
          {p.terms.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{/^\d{4}-\d{2}-\d{2}$/.test(v) ? day(v) : v}</dd>
            </div>
          ))}
        </dl>
        <p>{p.text.replace(/\d{4}-\d{2}-\d{2}/g,(d) => day(d))}</p>
      </div>
      <footer className="doc-paper__foot">
        <span>Issued by {doc.issuer}</span>
        <span className="doc-paper__sign">
          <i aria-hidden="true">{doc.issuer.split(' ')[0]}</i>
          Authorised Signatory
        </span>
      </footer>
    </article>
  );
}

// saves the preview as a standalone page (the app has no PDF library)
export function downloadDocument(doc) {
  const css = [...document.styleSheets]
    .flatMap((s) => {
      try {
        return [...s.cssRules].map((r) => r.cssText).filter((r) => r.includes('doc-paper'));
      } catch {
        return [];
      }
    })
    .join('\n');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${doc.type} ${doc.ref ?? ''}</title><style>body{margin:32px;font-family:system-ui,sans-serif;background:#fff}${css}</style></head><body>${renderToStaticMarkup(<DocPaper doc={doc} />)}</body></html>`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = (doc.file ?? `${doc.type}.pdf`).replace(/\.pdf$/i, '.html');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function DocumentDrawer({ doc, onClose }) {
  const [big, setBig] = useState(false);
  const has = Boolean(doc?.paper && doc.status === 'Attached');
  const info = doc
    ? [
        ['Document Type', doc.type],
        ['Reference', doc.ref ?? '—'],
        ['Requirement', <span key="r" className={`doc-req${doc.requirement === 'Mandatory' ? ' is-must' : ''}`}>{doc.requirement}</span>],
        ['Issue Date', day(doc.issued)],
        ['Attachment Status', <span key="s" className={`doc-status${has || doc.link ? ' is-on' : ''}`}>{doc.status}</span>],
        ['File Name', doc.file ?? '—'],
        ['Issuing Party', doc.issuer],
        doc.service && ['Service', `${doc.service.name} · ${doc.service.code}`],
        ...(doc.more ?? []),
        ['Document Source', doc.source],
      ].filter(Boolean)
    : [];
  return (
    <>
      <Drawer
        open={Boolean(doc)}
        onClose={onClose}
        className="svc-drawer doc-drawer"
        title={
          doc && (
            <span className="doc-drawer__title">
              <span className="doc-drawer__ico" aria-hidden="true">
                <FileText size={18} strokeWidth={1.8} />
              </span>
              {doc.type}
            </span>
          )
        }
        subtitle={
          doc && (
            <>
              <span>{doc.ref ?? 'No reference'}</span>
              <span className={`doc-req${doc.requirement === 'Mandatory' ? ' is-must' : ''}`}>{doc.requirement}</span>
              <span className={`doc-status${has || doc.link ? ' is-on' : ''}`}>{doc.status}</span>
            </>
          )
        }
        footer={
          doc && (
            <div className="doc-drawer__foot">
              <Button variant="neutral" block={false} className="btn--sm" onClick={onClose}>
                Close
              </Button>
              <Button block={false} className="btn--sm" disabled={!has} onClick={() => downloadDocument(doc)}>
                <Download size={15} />
                Download
              </Button>
            </div>
          )
        }
      >
        {doc && (
          <div className="doc-view">
            <section>
              <h3 className="doc-view__label">Document Information</h3>
              <dl className="doc-info">
                {info.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section>
              <div className="doc-view__bar">
                <h3 className="doc-view__label">Document Preview</h3>
                {has && (
                  <span className="doc-view__meta">
                    File size: {doc.size}
                    <button type="button" className="doc-view__expand" onClick={() => setBig(true)}>
                      <Maximize2 size={14} strokeWidth={2} />
                      Expand
                    </button>
                  </span>
                )}
              </div>
              {has ? (
                <div className="doc-view__frame">
                  <DocPaper doc={doc} />
                </div>
              ) : doc.link ? (
                <div className="doc-view__empty">
                  <FileText size={26} strokeWidth={1.5} />
                  <b>Linked document</b>
                  <a className="cell-link" href={doc.link} target="_blank" rel="noreferrer">
                    {doc.link}
                  </a>
                </div>
              ) : (
                <div className="doc-view__empty">
                  <FileX2 size={26} strokeWidth={1.5} />
                  <b>No file attached</b>
                </div>
              )}
            </section>
          </div>
        )}
      </Drawer>
      {big && doc && (
        <Modal open size="xl" title={`${doc.type} · ${doc.ref}`} onClose={() => setBig(false)}>
          <div className="doc-view__big">
            <DocPaper doc={doc} large />
          </div>
        </Modal>
      )}
    </>
  );
}
