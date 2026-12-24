import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { BookOpen, ArrowRight, BellRing, BookUser, Briefcase, Building2, CalendarRange, Clock3, CornerDownLeft, Database, FilePlus2, Gauge, Hourglass, Landmark, LayoutDashboard, ListChecks, MessagesSquare, Package, PanelsTopLeft, ScanEye, Search, SearchX, Wallet, Workflow, X } from 'lucide-react';
import { buildIndex, plain, recentItems, remember, search } from '../data/globalSearch.js';
import { useDashboards } from '../data/dashboards.js';
import { useTeams } from '../data/teams.js';
import { useTransfers } from '../data/settlement.js';
import { navigationFor } from '../config/navigation.js';
import './GlobalSearch.css';

// each group's icon and pastel
const LOOK = {
  page: [PanelsTopLeft, 0],
  create: [FilePlus2, 2],
  deal: [Briefcase, 1],
  entity: [Building2, 3],
  account: [Wallet, 5],
  product: [Package, 2],
  limit: [Gauge, 4],
  rule: [ListChecks, 2],
  process: [Workflow, 0],
  message: [MessagesSquare, 1],
  settlement: [Landmark, 3],
  accrual: [Hourglass, 5],
  notify: [BellRing, 4],
  static: [Database, 1],
  calendar: [CalendarRange, 2],
  people: [BookUser, 3],
  audit: [ScanEye, 0],
  accounting: [BookOpen, 4],
  dashboard: [LayoutDashboard, 5],
};
const SHOWN = 4; // per group until it is opened out

// the typed words stand out in a title
function Marked({ text, words }) {
  const flat = plain(text);
  if (!words.length || flat.length !== text.length) return text;
  const on = new Array(text.length).fill(false);
  words.forEach((w) => {
    for (let i = flat.indexOf(w); i >= 0; i = flat.indexOf(w, i + w.length)) on.fill(true, i, i + w.length);
  });
  const parts = [];
  for (let i = 0; i < text.length; ) {
    let j = i;
    while (j < text.length && on[j] === on[i]) j += 1;
    parts.push(on[i] ? <mark key={i}>{text.slice(i, j)}</mark> : text.slice(i, j));
    i = j;
  }
  return parts;
}

function Row({ x, words, active, onHover }) {
  const [Icon, tone] = LOOK[x.kind];
  return (
    <Link id={`gs-${x.id}`} to={x.to} role="option" aria-selected={active} tabIndex={-1} data-gs={x.id} className={`gs__row${active ? ' is-on' : ''}`} onMouseMove={onHover}>
      <span className={`gs__ico pastel-${tone}`}>
        <Icon size={16} strokeWidth={1.8} />
      </span>
      <span className="gs__text">
        <b>
          <Marked text={x.title} words={words} />
        </b>
        {x.sub && <small>{x.sub}</small>}
      </span>
      <CornerDownLeft size={14} className="gs__go" />
    </Link>
  );
}

/** The search pop-up of the top bar: type, then pick a page or a record to go to it. */
export default function GlobalSearch({ onClose }) {
  const teams = useTeams();
  const dashboards = useDashboards();
  const transfers = useTransfers();
  const index = useMemo(() => buildIndex({ teams, dashboards, transfers }), [teams, dashboards, transfers]);
  const [q, setQ] = useState('');
  const [only, setOnly] = useState(null); // one group, from its chip
  const [open, setOpen] = useState({}); // groups showing all their results
  const [at, setAt] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const words = useMemo(() => plain(q).trim().split(/\s+/).filter(Boolean), [q]);
  const all = useMemo(() => search(index, q), [index, q]);
  const total = all.reduce((n, g) => n + g.items.length, 0);
  const groups = (only && all.some((g) => g.kind === only) ? all.filter((g) => g.kind === only) : all).map((g) => ({ ...g, shown: open[g.kind] || only === g.kind ? g.items.slice(0, 60) : g.items.slice(0, SHOWN) }));
  // before typing: what was opened lately, and the modules
  const recent = recentItems();
  const modules = useMemo(() => navigationFor().map((g) => ({ id: g.id, label: g.label, icon: g.icon, to: g.to ?? g.children[0].children?.[0].to ?? g.children[0].to })), []);
  const rows = q.trim() ? groups.flatMap((g) => g.shown) : recent;
  const current = rows[Math.min(at, rows.length - 1)];

  const byId = useRef(new Map());
  byId.current = new Map([...index, ...recent].map((x) => [x.id, x]));
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const before = document.activeElement;
    inputRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    // a picked row closes the pop-up. Heard first of all, so it also closes when a form asks about unsaved changes
    const onClick = (e) => {
      const a = e.target.closest?.('[data-gs]');
      if (!a) return;
      const x = byId.current.get(a.dataset.gs);
      if (x) remember(x);
      setTimeout(() => closeRef.current(), 0);
    };
    window.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('click', onClick, true);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    listRef.current?.querySelector('.gs__row.is-on')?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const type = (v) => {
    setQ(v);
    setAt(0);
    setOpen({});
    setOnly(null);
    if (listRef.current) listRef.current.scrollTop = 0;
  };
  const onKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (rows.length) setAt((Math.min(at, rows.length - 1) + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      // a click on the row, so a form with unsaved changes still gets to ask
      if (current) document.getElementById(`gs-${current.id}`)?.click();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    } else if (e.key === 'Tab') e.preventDefault();
  };
  let n = -1;
  const row = (x) => {
    n += 1;
    const i = n;
    return <Row key={x.id} x={x} words={words} active={x === current} onHover={() => i !== at && setAt(i)} />;
  };

  return createPortal(
    <div className="gs" onKeyDown={onKey}>
      <div className="gs__scrim" onClick={onClose} />
      <section className="gs__card" role="dialog" aria-modal="true" aria-label="Search Egora">
        <header className="gs__head">
          <Search size={20} strokeWidth={2} />
          <input ref={inputRef} type="text" role="combobox" aria-expanded={rows.length > 0} aria-controls="gs-list" aria-activedescendant={current ? `gs-${current.id}` : undefined} autoComplete="off" spellCheck={false} placeholder="Search Egora" aria-label="Search Egora" value={q} onChange={(e) => type(e.target.value)} />
          {q && (
            <button type="button" className="gs__clear" aria-label="Clear" onClick={() => (type(''), inputRef.current?.focus())}>
              <X size={15} />
            </button>
          )}
          <kbd>Esc</kbd>
        </header>

        {all.length > 1 && (
          <div className="gs__chips" role="group" aria-label="Show">
            <button type="button" aria-pressed={!only} className={only ? undefined : 'is-on'} onClick={() => (setOnly(null), setAt(0), inputRef.current?.focus())}>
              All <em>{total}</em>
            </button>
            {all.map((g) => (
              <button key={g.kind} type="button" aria-pressed={only === g.kind} className={only === g.kind ? 'is-on' : undefined} onClick={() => (setOnly(g.kind), setAt(0), inputRef.current?.focus())}>
                {g.label} <em>{g.items.length}</em>
              </button>
            ))}
          </div>
        )}

        <div ref={listRef} className="gs__body" id="gs-list" role="listbox" aria-label="Results">
          {!q.trim() ? (
            <>
              {recent.length > 0 && (
                <div className="gs__group">
                  <h3>
                    <Clock3 size={13} /> Recent
                  </h3>
                  {recent.map(row)}
                </div>
              )}
              <div className="gs__group">
                <h3>Go to</h3>
                <div className="gs__tiles">
                  {modules.map((m, i) => {
                    const Icon = m.icon;
                    return (
                      <Link key={m.id} to={m.to} data-gs={`module-${m.id}`} className="gs__tile" tabIndex={-1}>
                        <span className={`gs__ico pastel-${i % 6}`}>
                          <Icon size={17} strokeWidth={1.8} />
                        </span>
                        {m.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </>
          ) : groups.length ? (
            groups.map((g) => (
              <div key={g.kind} className="gs__group">
                <h3>{g.label}</h3>
                {g.shown.map(row)}
                {g.shown.length < g.items.length && !open[g.kind] && only !== g.kind && (
                  <button type="button" className="gs__more" onClick={() => (setOpen({ ...open, [g.kind]: true }), inputRef.current?.focus())}>
                    {`Show all ${g.items.length}`}
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            ))
          ) : (
            <div className="gs__none">
              <span>
                <SearchX size={24} strokeWidth={1.6} />
              </span>
              <b>{`Nothing found for “${q.trim()}”`}</b>
            </div>
          )}
        </div>

        <footer className="gs__foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> Move
          </span>
          <span>
            <kbd>↵</kbd> Open
          </span>
          <span>
            <kbd>Esc</kbd> Close
          </span>
          {q.trim() && <em>{total === 1 ? '1 result' : `${total} results`}</em>}
        </footer>
      </section>
    </div>,
    document.body
  );
}
