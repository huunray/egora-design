import { useId } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MoreVertical } from 'lucide-react';
import Button from './Button.jsx';
import Drawer from './Drawer.jsx';
import Flag from './Flag.jsx';
import KvTable from './KvTable.jsx';
import FormLayout from './FormLayout.jsx';
import Menu from './Menu.jsx';
import PageHeader from './PageHeader.jsx';
import SegmentedControl from './SegmentedControl.jsx';
import StatusPill from './StatusPill.jsx';
import { useWideLayout } from './LayoutToggle.jsx';
import { useToast } from './Toast.jsx';
import { STATUS_TONE, CLASS_TONE, fDay, fStamp } from '../data/calendars/config.js';
import { submit } from '../data/calendars/store.js';
import { dow } from '../data/calendars/engine.js';
import '../pages/FoCalendars.css';
import { chipCase } from '../utils/chipCase.js';

/* Calendars (Configuration): the pieces its screens share. */

export const CalStatus = ({ status }) => <StatusPill tone={STATUS_TONE[status] ?? 'slate'} label={status} />;
const TZ_FLAG = { 'Africa/Lagos': 'NG', 'America/New_York': 'US', 'Europe/London': 'GB', 'Europe/Berlin': 'DE', 'Europe/Paris': 'FR', 'Europe/Zurich': 'CH', 'Asia/Shanghai': 'CN', 'Asia/Tokyo': 'JP', 'Africa/Accra': 'GH', 'Africa/Johannesburg': 'ZA', 'Asia/Dubai': 'AE', 'Asia/Kolkata': 'IN', 'Africa/Nairobi': 'KE', 'Africa/Cairo': 'EG', 'Asia/Singapore': 'SG' };
const flagOf = (c) => (!c ? null : c.kind === 'Jurisdiction' || c.kind === 'Currency settlement' ? c.code.slice(0, 2) : TZ_FLAG[c.timezone] ?? null);
// a calendar's flag: its country or currency, else where it is; a joint calendar shows its first two parts
export function CalFlag({ cal, all = [], size = 22 }) {
  const codes = cal?.kind === 'Joint' ? cal.constituents.slice(0, 2).map((x) => flagOf(all.find((k) => k.code === x))) : [flagOf(cal)];
  return (
    <span className={`fcl-flag${codes.length > 1 ? ' is-pair' : ''}`}>
      {codes.map((x, i) => (
        <Flag key={i} code={x ?? ''} size={size} />
      ))}
    </span>
  );
}
export const ClassTag = ({ cls }) => <span className={`fcl-class fcl-class--${CLASS_TONE[cls]}`}>{chipCase(cls)}</span>;
export const Waiting = ({ label = 'Waiting' }) => <StatusPill tone="amber" label={label} />;
export const Two = ({ main, sub, mono }) => (
  <span className="fcl-two">
    <b className={mono ? 'fcl-mono' : undefined}>{main}</b>
    {sub && <small>{sub}</small>}
  </span>
);
export const sn = { key: 'sn', header: 'S/N', width: 56, render: (_r, i) => <span className="muted num">{i + 1}</span> };
// the ⋯ menu at the end of a row
export const rowMenu = (labelOf, itemsOf) => ({
  key: 'actions',
  header: <span className="sr-only">Actions</span>,
  width: 36,
  align: 'right',
  render: (r) => (
    <span onClick={(e) => e.stopPropagation()}>
      <Menu label={`Actions for ${labelOf(r)}`} triggerClassName="row-action" trigger={<MoreVertical size={16} />} items={itemsOf(r).filter(Boolean)} />
    </span>
  ),
});

// open a page and remember where from, so Cancel and Back return there
export function useGo() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  return (to) => navigate(to, { state: { from: pathname + search } });
}

// a segmented choice with its label above it, like every other field
export function Choice({ label, required, ...props }) {
  return (
    <div className="field fcl-choice">
      <span className="field__label">
        {label}
        {required && <span className="field__req">*</span>}
      </span>
      <SegmentedControl label={label} {...props} />
    </div>
  );
}

// several calendars to tick. single: exactly one can be on (picking another replaces it), read as radio buttons
export function TickList({ label, required, options, value, onChange, error, single = false }) {
  const id = useId();
  return (
    <div className={`field form-section__full${error ? ' field--error' : ''}`} role={single ? 'radiogroup' : 'group'} aria-labelledby={id}>
      <span id={id} className="field__label">
        {label}
        {required && <span className="field__req">*</span>}
      </span>
      <div className="fcl-ticks">
        {options.map((o) => {
          const on = value.includes(o.code);
          return (
            <button key={o.code} type="button" role={single ? 'radio' : 'checkbox'} aria-checked={on} title={o.name} className={`fcl-tick${on ? ' is-on' : ''}`} onClick={() => onChange(single ? [o.code] : on ? value.filter((x) => x !== o.code) : [...value, o.code])}>
              {o.code}
            </button>
          );
        })}
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

// facts that cannot be changed on a form
export const Summary = ({ rows }) => (
  <dl className="fcl-summary form-section__full">
    {rows.map(([k, v]) => (
      <div key={k}>
        <dt>{k}</dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
);

/**
 * Every Calendars form: back arrow, title, the two-column form, Cancel and Submit for Approval.
 * Cancel and Back return to where the form was opened from; `after` is where submitting goes.
 * `build()` returns the request to submit, or null while the form has errors.
 */
export function CalForm({ title, fallback, after, build, onSubmit, submitLabel = 'Submit for Approval', disabled = false, children }) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { wide, toggle } = useWideLayout();
  const back = state?.from ?? fallback;
  const send = (e) => {
    e.preventDefault();
    if (disabled) return;
    if (onSubmit) {
      onSubmit(back);
      return;
    }
    const spec = build();
    if (!spec) return;
    const res = submit(spec);
    if (res.error) toast(res.error, { tone: 'warning' });
    else {
      toast(`${res.reference} submitted. The approval is in Home › My Work.`);
      navigate(after ?? back);
    }
  };
  return (
    <div className="fcl-page" data-no-autofill>
      <PageHeader backTo={back} title={title} actions={toggle} />
      <FormLayout
        wide={wide}
        onSubmit={send}
        note={
          <>
            Fields marked <span className="field__req">*</span> are required
          </>
        }
        actions={
          <>
            <Button type="button" variant="outline" block={false} onClick={() => navigate(back)}>
              Cancel
            </Button>
            <Button type="submit" block={false} disabled={disabled}>
              {submitLabel}
            </Button>
          </>
        }
      >
        {children}
      </FormLayout>
    </div>
  );
}

/* ---------- the View panel, from the right ---------- */
export function DateTile({ date, note }) {
  const d = fDay(date);
  return (
    <div className="fcl-date">
      <span className="fcl-date__tile" aria-hidden="true">
        <small>{d.slice(3, 6)}</small>
        <b>{d.slice(0, 2)}</b>
      </span>
      <span className="fcl-two">
        <b>{`${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dow(date)]}, ${d}`}</b>
        {note && <small>{note}</small>}
      </span>
    </div>
  );
}
// facts: [[label, value]] as one table, or groups: [{ title, rows }] for a grouped one (KvTable)
export function ViewPanel({ title, subtitle, onClose, tags, hero, note, facts, groups, changes, footer }) {
  return (
    <Drawer open onClose={onClose} title={title} subtitle={subtitle} className="fcl-drawer" footer={footer}>
      <div className="fcl-view">
        {tags && <div className="fcl-tags">{tags}</div>}
        {hero}
        {note && <p className="fcl-note">{note}</p>}
        <KvTable groups={(groups ?? [{ rows: facts }]).map((g) => ({ ...g, rows: g.rows.filter(Boolean).map(([k, v]) => [k, v || '—']) }))} />
        {changes && (
          <section className="fcl-hist">
            <h3>Change History</h3>
            {changes.length ? (
              <ol>
                {changes.map((c) => (
                  <li key={c.id}>
                    <div>
                      <b>{c.what}</b>
                      <CalStatus status={c.status} />
                    </div>
                    <small>
                      {c.id} · {fStamp(c.at)} · {c.requestedBy}
                    </small>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted">No changes recorded.</p>
            )}
          </section>
        )}
      </div>
    </Drawer>
  );
}
export const changesFor = (s, target, codes = []) => s.changes.filter((c) => c.target === target || (codes.length && c.calendars.some((x) => codes.includes(x))));

/* ---------- the Impact Preview ---------- */
export function ImpactList({ items, empty, emptyTone }) {
  if (!items.length) return <p className={`fcl-empty${emptyTone ? ` is-${emptyTone}` : ''}`}>{empty}</p>;
  return (
    <ul className="fcl-impact">
      {items.map((o) => (
        <li key={o.id}>
          <div className="fcl-impact__top">
            <b>{o.kind}</b>
            <span className="fcl-mono">{o.reference}</span>
            {o.processed && <StatusPill tone="red" label="Already processed" />}
          </div>
          <small>{[o.party, o.amount, o.rules, o.calendar].filter(Boolean).join(' · ')}</small>
          <p>
            {o.to && <strong>{`→ ${fDay(o.to)} `}</strong>}
            {o.becomes}
          </p>
        </li>
      ))}
    </ul>
  );
}
