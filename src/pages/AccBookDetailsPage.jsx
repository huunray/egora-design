// PARKED 21 Dec 2026: Accounting Books were redone in src/pages/AccBookPages.jsx. Not routed; kept in case the user wants it back.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookCopy, Landmark, Layers, Link2, Lock, Pencil, Plus, Scale, SearchX, Trash2, Unlink, Wallet } from 'lucide-react';
import RuleAttachModal from '../components/RuleAttachModal.jsx';
import { bookAttachments, findRule, latestVersion, readsOf, rulePath, ruleStatus, shownVersion, useRules } from '../data/rulesEngine.js';
import { attachRuleToBook, detachRuleFromBook } from '../data/bookRules.js';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import SearchField from '../components/SearchField.jsx';
import SelectField from '../components/SelectField.jsx';
import LookupField from '../components/LookupField.jsx';
import Modal from '../components/Modal.jsx';
import Callout from '../components/Callout.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import RecordHero from '../components/RecordHero.jsx';
import FactCards from '../components/FactCard.jsx';
import DetailSection from '../components/DetailSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import { toTimelineItems } from '../components/ActivityTimeline.jsx';
import RecordActivity from '../components/ActivityPanel.jsx';
import { useToast } from '../components/Toast.jsx';
import { AccApprovalBanner, AccStatus } from '../components/AccShared.jsx';
import {
  BOOK_NEW,
  BOOK_STATUS_NOTE,
  CLASSIFICATION_INFO,
  CLOSE_REASONS,
  approveBook,
  bookHasPostings,
  bookMappingsFor,
  bookPath,
  bookPostings,
  canConfigure,
  closeBook,
  dateTime,
  deleteBook,
  linkTradingBook,
  linkedTradingBooks,
  msg,
  openTradesFor,
  rejectBook,
  ruleDefinitionPath,
  tabPath,
  unlinkTradingBook,
  updateBook,
  useAccounting,
  validateBook,
} from '../data/accounting.js';
import { bookFields, formOf } from './AccBookFormPage.jsx';
import { useTradingBooks } from '../data/tradingBooks.js';
import '../components/RecordPicker.css';
import './CountryPages.css';
import './AccountingPages.css';
import './AccSetup.css';

const BACK = tabPath('books');
// activity changes may carry before/after (accounting store) or from/to
const timeline = (activity) => toTimelineItems(activity.map((a) => ({ ...a, changes: a.changes?.map((c) => ({ field: c.field, from: c.from ?? c.before, to: c.to ?? c.after })) })), dateTime);

// SCR-01 Accounting Book view: the same list-left, details-right screen as the other records
export default function AccBookDetailsPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { books, role } = useAccounting();
  useTradingBooks();
  useRules();
  const admin = canConfigure(role);
  const [q, setQ] = useState('');
  const [dialog, setDialog] = useState(null);
  const [linkError, setLinkError] = useState('');
  // Edit happens right here: the details box turns into the New book fields, with Save / Cancel in the header
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(null);
  const [touched, setTouched] = useState({});
  const [tried, setTried] = useState(false);
  const book = books.find((b) => b.id === id);
  const startEdit = () => {
    setV(formOf(book));
    setTouched({});
    setTried(false);
    setEditing(true);
  };

  useEffect(() => {
    setLinkError('');
    setEditing(false);
    if (params.get('close') === '1' && book) {
      setDialog({ type: 'close', step: 1, reason: '' });
      setParams({}, { replace: true });
    }
    if (params.get('edit') === '1' && book) {
      startEdit();
      setParams({}, { replace: true });
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return books.filter((b) => !s || `${b.id} ${b.name} ${b.description}`.toLowerCase().includes(s));
  }, [books, q]);

  if (!book) {
    return (
      <div className="acc-page country-page">
        <PageHeader backTo={BACK} title="Accounting Book" />
        <Panel>
          <EmptyState icon={SearchX} title="Accounting book not found" description="It may have been deleted. Go back to the list to pick another." />
        </Panel>
      </div>
    );
  }

  const info = CLASSIFICATION_INFO[book.classification];
  const links = linkedTradingBooks(book.id);
  const mappings = bookMappingsFor(book.id);
  const posted = bookPostings(book.id).filter((p) => p.status !== 'FAILED').length;
  const rejected = book.approval === 'Rejected' ? book.activity.find((a) => a.action === 'Rejected') : null;
  const closed = book.status === 'Closed';
  const close = () => setDialog(null);

  const askDelete = () => {
    if (bookHasPostings(book.id)) {
      toast(msg('ACC-004'), { tone: 'warning' });
      return setDialog({ type: 'blocked' });
    }
    setDialog({ type: 'delete' });
  };
  const link = (tid) => {
    if (!tid) return;
    const r = linkTradingBook(book.id, tid);
    if (!r.ok) return setLinkError(r.error);
    setLinkError('');
    toast('Trading book linked. Its trades now post to this book too.');
  };
  const open = openTradesFor(book.id);
  const attached = bookAttachments(book.id);
  const editErrors = editing ? validateBook(v, book.id) : {};
  const editErr = (k) => ((touched[k] || tried) && editErrors[k]) || undefined;
  const editFields = editing && bookFields({ v, set: (k) => (e) => setV((s) => ({ ...s, [k]: e?.target ? e.target.value : e })), blur: (k) => () => setTouched((t) => ({ ...t, [k]: true })), err: editErr, book });
  const saveEdit = () => {
    setTried(true);
    if (Object.keys(editErrors).length) return;
    if (JSON.stringify(v) === JSON.stringify(formOf(book))) {
      toast('No changes to save.');
      return setEditing(false);
    }
    const r = updateBook(book.id, v);
    if (!r.ok) return toast(r.error, { tone: 'warning' });
    toast('Saved successfully · sent for approval');
    setEditing(false);
  };

  return (
    <div className="acc-page country-page">
      <PageHeader
        backTo={BACK}
        title={
          <span className="page-header__title-combo">
            Accounting Book
            {admin && (
              <IconButton label="New accounting book" variant="ghost" className="page-header__title-add" onClick={() => navigate(BOOK_NEW)}>
                <Plus size={16} />
              </IconButton>
            )}
          </span>
        }
        actions={
          <div className="country-actions">
            {admin && editing && (
              <>
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Button block={false} className="btn--sm" onClick={saveEdit}>
                  Save
                </Button>
              </>
            )}
            {admin && !editing && (
              <>
              <Button block={false} className="btn--sm" disabled={book.pending?.type === 'edit' || closed} title={book.pending?.type === 'edit' ? 'A change is waiting for approval.' : undefined} onClick={startEdit}>
                <Pencil size={14} />
                Edit
              </Button>
              {!closed && book.approval === 'Approved' && (
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => setDialog({ type: 'close', step: 1, reason: '' })}>
                  <Lock size={14} />
                  Close book
                </Button>
              )}
            </>
            )}
          </div>
        }
      />

      <div className="country-split">
        <aside className="country-mini" aria-label="Accounting books">
          <div className="country-mini__search">
            <SearchField value={q} onChange={setQ} placeholder="Search books…" className="picker__search" />
          </div>
          <ul className="country-mini__list">
            {list.map((b) => {
              const current = b.id === book.id;
              return (
                <li key={b.id}>
                  <button type="button" className={`picker__item${current ? ' is-current' : ''}`} aria-current={current ? 'true' : undefined} onClick={() => navigate(bookPath(b.id))}>
                    <span className="picker__title country-mini__name">
                      <span className="country-mini__name-text">{b.name}</span>
                    </span>
                    <span className="picker__subtitle">
                      {b.id} · {b.gaap} · {b.classification}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="country-mini__none">No books match “{q}”.</li>}
          </ul>
        </aside>

        <div className="country-main" key={book.id}>
          {editing ? (
            <DetailSection title="Edit accounting book">
              <div className="country-edit">
                {editFields.details}
                {editFields.classification}
                {editFields.status}
              </div>
            </DetailSection>
          ) : (
          <>
          <RecordHero visual={<BookCopy size={26} strokeWidth={1.7} />} tag={book.id} title={book.name} subtitle={book.description || undefined} status={book.approval && book.approval !== 'Approved' ? book.approval : book.status} />
          <FactCards
            facts={[
              { label: 'Classification', value: book.classification, icon: Layers, tone: 'purple' },
              { label: 'Financial Standard', value: book.gaap, icon: Scale, tone: 'blue' },
              { label: 'Functional currency', value: book.currency, icon: Wallet, tone: 'green' },
              { label: 'Postings', value: posted.toLocaleString('en-US'), icon: Landmark, tone: 'amber' },
            ]}
          />

          <AccApprovalBanner
            subject="accounting book"
            name={book.name}
            pending={book.pending}
            rejected={rejected}
            note={book.pending?.override ? `${msg('ACC-003')}` : undefined}
            onApprove={() => approveBook(book.id)}
            onReject={(r) => rejectBook(book.id, r)}
          />
          {book.status !== 'Active' && (
            <Callout tone={closed ? 'info' : 'warning'} title={closed ? 'Closed · read-only' : 'Suspended'}>
              {closed ? `This book rejects new postings and is kept for reporting.${book.closeReason ? ` Reason code: ${book.closeReason}.` : ''}` : 'This book rejects new postings until it is made Active again.'}
            </Callout>
          )}

          <DetailSection
            title="Accounting Book Details"
            fields={[
              ['Name', book.name],
              ['Book ID', book.id],
              ['Description', book.description || '—', { wide: true }],
              ['Classification', info ? `${book.classification} (${info.aka})` : book.classification],
              ['Financial Standard', book.gaap],
              ['Measurement', info?.measurement ?? '—'],
              ['Gains and losses go to', info?.gains ?? '—'],
              ['Functional Currency', book.currency],
              ['Status', <AccStatus key="s" status={book.status} approval={book.approval} />],
              ['Status means', BOOK_STATUS_NOTE[book.status]],
              ['Created', `${dateTime(book.createdAt)} · ${book.createdBy}`],
              ['Last updated', dateTime(book.updatedAt)],
            ]}
          />

          <DetailSection
            title="Linked trading books"
          >
            {links.length ? (
              <table className="attr-table acc-bk-table">
                <thead>
                  <tr>
                    <th>Trading book</th>
                    <th>Product category</th>
                    <th>Base ccy</th>
                    <th>Deals</th>
                    <th>Link</th>
                    {admin && <th aria-label="Actions" />}
                  </tr>
                </thead>
                <tbody>
                  {links.map((t) => {
                    const primary = t.ledgerBookId === book.id;
                    return (
                      <tr key={t.id}>
                        <td>
                          <b>{t.name}</b>
                          <small className="acc-bk-sub">{t.id}</small>
                        </td>
                        <td>{t.productCategory}</td>
                        <td>{t.baseCurrency}</td>
                        <td className="acc-num">{t.usage.deals.toLocaleString('en-US')}</td>
                        <td>{primary ? <span className="acc-bk-tag">Own accounting book</span> : <span className="acc-bk-tag is-extra">Also posts here</span>}</td>
                        {admin && (
                          <td className="acc-bk-cell-end">
                            {!primary && (
                              <IconButton
                                label={`Unlink ${t.name}`}
                                variant="ghost"
                                onClick={() => {
                                  unlinkTradingBook(book.id, t.id);
                                  toast(`${t.name} unlinked.`);
                                }}
                              >
                                <Unlink size={15} />
                              </IconButton>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p className="muted-note">No trading book is linked yet. No posting can happen until one is.</p>
            )}
            {admin && !closed && (
              <div className="acc-bk-link">
                <LookupField label="Link trading book" lookup="tradingBook" value="" onChange={link} filter={(t) => !links.some((x) => x.id === t.id)} error={linkError || undefined} placeholder="Select a trading book" />
              </div>
            )}
          </DetailSection>

          <DetailSection
            title="Attached rules"
            actions={
              admin &&
              !closed && (
                <Button block={false} variant="neutral" className="btn--sm" onClick={() => setDialog({ type: 'attach' })}>
                  <Link2 size={14} />
                  Attach rule
                </Button>
              )
            }
          >
            {attached.length ? (
              <table className="attr-table acc-bk-table book-rules">
                <thead>
                  <tr>
                    <th>Accounting event</th>
                    <th>Rule</th>
                    <th>Reads</th>
                    <th>Version</th>
                    <th>Status</th>
                    {admin && <th aria-label="Actions" />}
                  </tr>
                </thead>
                <tbody>
                  {attached.map((a) => {
                    const r = findRule(a.code);
                    const d = r && shownVersion(r).data;
                    return (
                      <tr key={a.id}>
                        <td>{a.context}</td>
                        <td>
                          <Link to={rulePath(a.code)} className="acc-bk-a">
                            {a.code}
                          </Link>
                          <small className="acc-bk-sub">{d?.description ?? 'Recycled'}</small>
                        </td>
                        <td className="book-rules__reads">{d ? readsOf({ conditions: d.conditions }) : '—'}</td>
                        <td>{r ? `v${latestVersion(r).no}` : '—'}</td>
                        <td>{r ? <StatusPill status={ruleStatus(r)} /> : '—'}</td>
                        {admin && (
                          <td className="acc-bk-cell-end">
                            <IconButton
                              label={`Detach ${a.code}`}
                              variant="ghost"
                              onClick={() => {
                                const res = detachRuleFromBook(a.id);
                                toast(res.ok ? `${a.code} detached from ${a.context}.` : res.error, res.ok ? undefined : { tone: 'warning' });
                              }}
                            >
                              <Unlink size={15} />
                            </IconButton>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p className="muted-note">No business rule is attached yet.</p>
            )}
          </DetailSection>

          <DetailSection title="Book mappings">
            {mappings.length ? (
              <table className="attr-table acc-bk-table">
                <thead>
                  <tr>
                    <th>Book mapping</th>
                    <th>Rule</th>
                    <th>Product</th>
                    <th>SDF</th>
                    <th>Priority</th>
                    <th>Rule status</th>
                  </tr>
                </thead>
                <tbody>
                  {mappings.map((m) => (
                    <tr key={`${m.rule.id}-${m.id}`}>
                      <td>{m.name}</td>
                      <td>
                        <Link to={ruleDefinitionPath(m.rule.id)} className="acc-bk-a">
                          {m.rule.id} · {m.rule.name}
                        </Link>
                      </td>
                      <td>{m.product}</td>
                      <td>{m.sdf || '—'}</td>
                      <td className="acc-num">{m.priority}</td>
                      <td>
                        <StatusPill status={m.rule.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted-note">No accounting rule is mapped to this book yet.</p>
            )}
          </DetailSection>

          <RecordActivity items={timeline(book.activity)} />

          {admin && (
            <section className="country-danger">
              <div>
                <b>Recycle this book</b>
                <small>Recycles the book. This can’t be undone.</small>
              </div>
              <Button block={false} variant="neutral" className="btn--sm btn--sm-danger" onClick={askDelete}>
                <Trash2 size={14} />
                Recycle book
              </Button>
            </section>
          )}
          </>
          )}
        </div>
      </div>

      {dialog?.type === 'close' && (
        <Modal
          open
          onClose={close}
          icon={Lock}
          tone="warning"
          size="md"
          title={`Close ${book.name}?`}
          description={dialog.step === 1 ? 'Step 1 of 2 · The system checks that no open trades remain.' : 'Step 2 of 2 · Confirm with a reason code. The book becomes read-only and takes no postings.'}
          actions={
            <>
              <Button variant="neutral" block={false} onClick={close}>
                Cancel
              </Button>
              {dialog.step === 1 ? (
                <Button block={false} disabled={open.length > 0} onClick={() => setDialog({ ...dialog, step: 2 })}>
                  Continue
                </Button>
              ) : (
                <Button
                  block={false}
                  disabled={!dialog.reason}
                  onClick={() => {
                    const r = closeBook(book.id, dialog.reason);
                    toast(r.ok ? `${book.name} closed.` : r.error, r.ok ? undefined : { tone: 'warning' });
                    close();
                  }}
                >
                  Close book
                </Button>
              )}
            </>
          }
        >
          {dialog.step === 1 ? (
            open.length ? (
              <Callout tone="danger" title="Open trades remain">
                {open.map((t) => `${t.name} (${t.usage.deals.toLocaleString('en-US')} deals)`).join(', ')}. Close or move these trades first.
              </Callout>
            ) : (
              <Callout tone="success" title="No open trades remain">
                {links.length ? `Checked ${links.length} linked trading book${links.length === 1 ? '' : 's'}.` : 'No trading book is linked to this book.'}
              </Callout>
            )
          ) : (
            <SelectField label="Reason code" required value={dialog.reason} placeholder="Select a reason code" options={CLOSE_REASONS} onChange={(e) => setDialog({ ...dialog, reason: e.target.value })} />
          )}
        </Modal>
      )}
      {dialog?.type === 'attach' && (
        <RuleAttachModal
          productCategories={links.map((t) => t.productCategory)}
          onClose={close}
          onAttach={(a) => {
            const r = attachRuleToBook(book.id, a);
            if (r.ok) toast(`${a.code} attached for ${a.context}.`);
            return r;
          }}
        />
      )}
      <ConfirmDialog
        open={dialog?.type === 'delete'}
        title={`Recycle ${book.name}?`}
        message="The book has no postings, so it can be removed. This can’t be undone."
        confirmLabel="Recycle book"
        onCancel={close}
        onConfirm={() => {
          const r = deleteBook(book.id);
          close();
          if (!r.ok) return toast(r.error, { tone: 'warning' });
          toast(`${book.name} recycled.`);
          navigate(BACK);
        }}
      />
      <ConfirmDialog
        open={dialog?.type === 'blocked'}
        tone="primary"
        title={`${book.name} can’t be recycled`}
        message={closed ? `${msg('ACC-004')} The book is already closed and read-only.` : `${msg('ACC-004')} Closing makes the book read-only: it keeps its postings and takes no new ones.`}
        confirmLabel={closed ? 'OK' : 'Close book instead'}
        onCancel={close}
        onConfirm={() => (closed ? close() : setDialog({ type: 'close', step: 1, reason: '' }))}
      />
    </div>
  );
}
