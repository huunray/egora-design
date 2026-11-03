import { useEffect, useRef, useState } from 'react';
import { Check, Download, FileUp, Search, Users, Wallet } from 'lucide-react';
import Modal from './Modal.jsx';
import Tabs from './Tabs.jsx';
import Button from './Button.jsx';
import TextField from './TextField.jsx';
import TextAreaField from './TextAreaField.jsx';
import SelectField from './SelectField.jsx';
import Checkbox from './Checkbox.jsx';
import Callout from './Callout.jsx';
import StatusPill from './StatusPill.jsx';
import { useToast } from './Toast.jsx';
import { accountsStore } from '../data/accounts.js';
import { domainByName, activeValues } from '../data/domains.js';
import { CORE_CUSTOMERS, findCoreAccounts, findCoreCustomers, searchCoreAccounts } from '../data/coreBanking.js';
import { parseCsv } from '../utils/csv.js';
import './PullAccountModal.css';

const ALL_TYPES = '__all';
const LOAD_MS = 1000;
const PULL_MS = 3400;
const taken = (a) => Boolean(accountsStore.isNumberTaken(a.number));
const firstToken = (t) => String(t ?? '').split(/[\s,;]+/).filter(Boolean)[0] ?? '';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Shown while core banking is being searched: spinner, message and skeleton rows
function Loading({ text }) {
  return (
    <div className="pull-loading" role="status" aria-live="polite">
      <div className="pull-loading__head">
        <span className="pull-spinner" aria-hidden="true" />
        <span>
          <b>{text}</b>
          <small>Fetching from core banking…</small>
        </span>
      </div>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="pull-skeleton" style={{ width: `${96 - i * 7}%` }} aria-hidden="true" />
      ))}
    </div>
  );
}

// Shown while the chosen accounts are being written into Egora: progress ring, live count and step list
const STEPS = [
  ['Connecting to core banking', 0],
  ['Fetching account details', 0.28],
  ['Validating records', 0.58],
  ['Saving to Egora', 0.82],
];
const RING = 2 * Math.PI * 38;

function Pulling({ count, who }) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setP(Math.min(1, (Date.now() - start) / PULL_MS)), 60);
    return () => clearInterval(t);
  }, []);
  const active = STEPS.reduce((n, [, at], i) => (p >= at ? i : n), 0);
  const eased = 1 - (1 - p) ** 2;

  return (
    <div className="pull-work" role="status" aria-live="polite">
      <div className="pull-work__ring">
        <svg viewBox="0 0 88 88" width="132" height="132" aria-hidden="true">
          <circle cx="44" cy="44" r="38" className="pull-work__track" />
          <circle cx="44" cy="44" r="38" className="pull-work__arc" strokeDasharray={RING} strokeDashoffset={RING * (1 - eased)} />
        </svg>
        <span className="pull-work__pct">
          {Math.round(eased * 100)}
          <small>%</small>
        </span>
      </div>
      <h3>Pulling from core banking</h3>
      <p>
        {plural(count, 'account')} for <b>{who}</b>
      </p>
      <span className="pull-work__count">
        <b>{Math.min(count, Math.round(eased * count))}</b> of {count} accounts
      </span>
      <ol className="pull-work__steps">
        {STEPS.map(([label], i) => (
          <li key={label} className={i < active ? 'is-done' : i === active ? 'is-active' : undefined}>
            <span>{i < active ? <Check size={12} strokeWidth={3} /> : i === active ? <i /> : null}</span>
            {label}
          </li>
        ))}
      </ol>
      <small>Please keep this window open</small>
    </div>
  );
}

// A customer's accounts as a checklist (select all, per-account boxes, already-pulled rows locked)
function AccountChecklist({ customer, accounts, picked, onToggle, highlight }) {
  const pullable = accounts.map((a) => a.number);
  return (
    <div className="pull-group">
      <header>
        <Checkbox label={`Select all (${pullable.length})`} checked={pullable.length > 0 && pullable.every((n) => picked.has(n))} onChange={(e) => onToggle(pullable, e.target.checked)} />
        <span>
          <b>{customer.name}</b> · {customer.id} · {plural(accounts.length, 'account')} · {picked.size} selected
        </span>
      </header>
      <div className="pull-rows">
        <div className="pull-row pull-row--head">
          <span />
          <span>Number</span>
          <span>Name</span>
          <span>Type</span>
          <span>Ccy</span>
          <span>Branch</span>
          <span>Core Banking No.</span>
          <span>Status</span>
        </div>
        {accounts.map((a) => (
          <label key={a.number} className={`pull-row${highlight === a.number ? ' is-match' : ''}`}>
            <input type="checkbox" checked={picked.has(a.number)} onChange={(e) => onToggle([a.number], e.target.checked)} />
            <b className="num">{a.number}</b>
            <span>{a.name}</span>
            <span className="muted">{a.accountType}</span>
            <span className="code-link">{a.currency}</span>
            <span className="muted">{a.branch}</span>
            <span className="muted num">{a.coreBankingNo}</span>
            <StatusPill status={a.status} />
          </label>
        ))}
      </div>
    </div>
  );
}

const useSet = () => {
  const [set, setSet] = useState(() => new Set());
  const toggle = (nums, on) =>
    setSet((s) => {
      const n = new Set(s);
      nums.forEach((x) => (on ? n.add(x) : n.delete(x)));
      return n;
    });
  return [set, setSet, toggle];
};

/**
 * "Pull Account" from core banking. The mode (Individual / Multiple) is chosen from the Pull Account dropdown.
 * Individual → By account (search a number, see its customer's accounts) or By customer detail (account type + customer ID).
 * Multiple → paste account numbers (comma separated or one per line) or upload a CSV of them, and pull those accounts at once.
 * Nothing is searched until Search is clicked (Enter works too); results appear after a short loading state.
 * In the ID / number fields, Tab fills in the best match (or a sample) and searches straight away.
 */
export default function PullAccountModal({ initialMode = 'individual', onClose }) {
  const toast = useToast();
  const mode = initialMode;
  const [tab, setTab] = useState('account');
  const types = (domainByName('accountType') ? activeValues(domainByName('accountType')) : []).map((v) => v.value);
  const typeOptions = [{ value: ALL_TYPES, label: 'All account types' }, ...types];

  const [working, setWorking] = useState(null); // { count, who } while accounts are being pulled

  // one search runs at a time: show the loader, then hand the result over
  const [loading, setLoading] = useState(null); // 'account' | 'customer' | 'multiple' | null
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const load = (key, fn) => {
    clearTimeout(timer.current);
    setLoading(key);
    timer.current = setTimeout(() => {
      fn();
      setLoading(null);
    }, LOAD_MS);
  };

  /* ---- individual · by account ---- */
  const [query, setQuery] = useState('');
  const [byAccount, setByAccount] = useState(null); // { q, hit }
  const [pickA, setPickA, toggleA] = useSet();
  const searchAccount = (q = query) => {
    if (!q.trim() || loading) return;
    setByAccount(null);
    load('account', () => {
      const hit = searchCoreAccounts(q)[0] ?? null;
      setByAccount({ q, hit });
      setPickA(new Set(hit ? [hit.account.number] : []));
    });
  };
  const accountTab = (e) => {
    if (e.key !== 'Tab' || e.shiftKey || loading) return;
    const cand = query.trim() ? (searchCoreAccounts(query)[0]?.account.number ?? query) : CORE_CUSTOMERS[0].accounts[0].number;
    if (cand === byAccount?.q) return;
    setQuery(cand);
    searchAccount(cand);
  };

  /* ---- individual · by customer detail ---- */
  const [type, setType] = useState(ALL_TYPES);
  const [custId, setCustId] = useState('');
  const [byCustomer, setByCustomer] = useState(null); // { q, group }
  const [pickC, setPickC, toggleC] = useSet();
  const searchCustomer = (text = custId, t = type) => {
    const token = firstToken(text);
    if (!token || loading) return;
    setByCustomer(null);
    load('customer', () => {
      const group = findCoreCustomers(token, t === ALL_TYPES ? '' : t).groups[0] ?? null;
      setByCustomer({ q: token, group });
      setPickC(new Set(group ? group.accounts.map((a) => a.number) : []));
    });
  };
  const customerTab = (e) => {
    if (e.key !== 'Tab' || e.shiftKey || loading) return;
    const token = firstToken(custId).toLowerCase();
    const id = token ? (CORE_CUSTOMERS.find((c) => c.id.toLowerCase().includes(token))?.id ?? custId) : CORE_CUSTOMERS[0].id;
    if (id === byCustomer?.q) return;
    setCustId(id);
    searchCustomer(id);
  };

  /* ---- multiple: account numbers ---- */
  const [list, setList] = useState('');
  const [multi, setMulti] = useState(null); // { hits, missing }
  const [pickM, setPickM, toggleM] = useSet(); // account numbers
  const fileRef = useRef(null);
  const searchMulti = (text = list) => {
    if (!text.trim() || loading) return;
    setMulti(null);
    load('multiple', () => {
      const r = findCoreAccounts(text);
      setMulti(r);
      setPickM(new Set(r.hits.map((h) => h.account.number)));
    });
  };
  // every cell that looks like an account number counts, so a header row or extra columns don't matter
  const loadFile = (file) => {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) return toast('Please upload a .csv file');
    const reader = new FileReader();
    reader.onload = () => {
      const numbers = parseCsv(String(reader.result))
        .flat()
        .map((v) => String(v ?? '').trim())
        .filter((v) => /^\d{6,}$/.test(v));
      if (!numbers.length) return toast('No account numbers found in that file');
      const text = [...new Set(numbers)].join(', ');
      setList(text);
      searchMulti(text);
    };
    reader.readAsText(file);
  };
  const sample = () => {
    const text = CORE_CUSTOMERS.slice(0, 5)
      .flatMap((c) => c.accounts.slice(0, 2).map((acct) => acct.number))
      .join(', ');
    setList(text);
    searchMulti(text);
  };
  const multiRows = multi?.hits ?? [];
  const pickedHits = multiRows.filter((h) => pickM.has(h.account.number));
  const pickedCustomers = new Set(pickedHits.map((h) => h.customer.id)).size;

  /* ---- pulling: progress screen first, then the accounts are written and a toast confirms ---- */
  const runPull = (count, who, action) => {
    setWorking({ count, who });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const { n } = action();
      toast(`${plural(n, 'account')} from ${who} added to Account.`, { title: n === 1 ? 'Account pulled' : 'Accounts pulled' });
      onClose();
    }, PULL_MS);
  };
  // pulls the accounts and counts how many were refreshed rather than added
  const pullAll = (customer, accounts, tally) =>
    accounts.forEach((a) => {
      tally.n += 1;
      if (accountsStore.pull({ customer, account: a }).refreshed) tally.refreshed += 1;
    });
  const pullByAccount = () => {
    const { customer } = byAccount.hit;
    runPull(pickA.size, customer.name, () => {
      const t = { n: 0, refreshed: 0 };
      pullAll(customer, customer.accounts.filter((a) => pickA.has(a.number)), t);
      return t;
    });
  };
  const pullByCustomer = () => {
    const { customer, accounts } = byCustomer.group;
    runPull(pickC.size, customer.name, () => {
      const t = { n: 0, refreshed: 0 };
      pullAll(customer, accounts.filter((a) => pickC.has(a.number)), t);
      return t;
    });
  };
  const pullMulti = () => {
    runPull(pickedHits.length, plural(pickedCustomers, 'customer'), () => {
      const t = { n: 0, refreshed: 0 };
      pickedHits.forEach((h) => pullAll(h.customer, [h.account], t));
      return t;
    });
  };

  const cancel = (
    <Button variant="neutral" block={false} onClick={onClose}>
      Cancel
    </Button>
  );
  const hit = byAccount?.hit;
  let footer;
  if (mode === 'multiple') {
    footer = (
      <>
        {cancel}
        <Button block={false} disabled={pickedHits.length === 0} onClick={pullMulti}>
          {pickedHits.length ? `Pull ${plural(pickedHits.length, 'account')}` : 'Pull accounts'}
        </Button>
      </>
    );
  } else if (tab === 'account') {
    footer = (
      <>
        {cancel}
        <Button block={false} disabled={!hit || pickA.size === 0} onClick={pullByAccount}>
          {hit ? `Pull for ${hit.customer.name} (${pickA.size})` : 'Pull'}
        </Button>
      </>
    );
  } else {
    footer = (
      <>
        {cancel}
        <Button block={false} disabled={!byCustomer?.group || pickC.size === 0} onClick={pullByCustomer}>
          {byCustomer?.group ? `Pull for ${byCustomer.group.customer.name} (${pickC.size})` : 'Pull'}
        </Button>
      </>
    );
  }

  const searching = (key) => loading === key;

  return (
    <Modal open onClose={working ? () => {} : onClose} size="xl" title={mode === 'multiple' ? 'Pull Account — Multiple' : 'Pull Account — Individual'} description="Bring accounts in from core banking." actions={working ? null : footer}>
      {working && <Pulling count={working.count} who={working.who} />}
      <div className="pull-top" hidden={Boolean(working)}>
        {mode === 'individual' ? (
          <div className="pull-tabs">
            <Tabs
              label="Pull by"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'account', label: 'By account', icon: Wallet },
                { value: 'customer', label: 'By customer detail', icon: Users },
              ]}
            />
          </div>
        ) : (
          <span className="pull-top__label">Several accounts at once</span>
        )}
      </div>

      {!working && mode === 'individual' && tab === 'account' && (
        <div className="pull-body">
          <div className="pull-fields pull-fields--two" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), searchAccount())}>
            <TextField label="Account number" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={accountTab} placeholder="Type an account number, name or customer ID — Tab fills the best match" autoFocus />
            <Button block={false} variant="neutral" onClick={() => searchAccount()} disabled={!query.trim() || Boolean(loading)}>
              <Search size={15} />
              {searching('account') ? 'Searching…' : 'Search'}
            </Button>
          </div>
          {searching('account') && <Loading text={`Searching for “${query.trim()}”`} />}
          {byAccount && !hit && <p className="pull-empty">No account in core banking matches “{byAccount.q}”.</p>}
          {hit && (
            <>
              <section className="pull-match">
                <span className="pull-match__tile">
                  <Wallet size={20} strokeWidth={1.6} />
                </span>
                <div className="pull-match__main">
                  <b>{hit.account.name}</b>
                  <small>
                    <span className="num">{hit.account.number}</span> · {hit.customer.name} ({hit.customer.id})
                  </small>
                </div>
                <ul className="pull-match__chips">
                  <li className="is-type">{hit.account.accountType}</li>
                  <li>{hit.account.currency}</li>
                  <li>{hit.account.branch}</li>
                </ul>
                <StatusPill status={hit.account.status} />
              </section>
              <AccountChecklist customer={hit.customer} accounts={hit.customer.accounts} picked={pickA} onToggle={toggleA} highlight={hit.account.number} />
            </>
          )}
        </div>
      )}

      {!working && mode === 'individual' && tab === 'customer' && (
        <div className="pull-body">
          <div className="pull-fields" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), searchCustomer())}>
            <SelectField label="Account type" value={type} onChange={(e) => (setType(e.target.value), byCustomer && searchCustomer(custId, e.target.value))} options={typeOptions} />
            <TextField label="Customer ID" value={custId} onChange={(e) => setCustId(e.target.value)} onKeyDown={customerTab} placeholder="e.g. CUS0001001 — Tab fills in a customer" autoFocus />
            <Button block={false} variant="neutral" onClick={() => searchCustomer()} disabled={!custId.trim() || Boolean(loading)}>
              <Search size={15} />
              {searching('customer') ? 'Searching…' : 'Search'}
            </Button>
          </div>
          {searching('customer') && <Loading text={`Loading accounts for ${firstToken(custId)}`} />}
          {byCustomer && !byCustomer.group && <p className="pull-empty">No customer in core banking matches “{byCustomer.q}”.</p>}
          {byCustomer?.group && <AccountChecklist customer={byCustomer.group.customer} accounts={byCustomer.group.accounts} picked={pickC} onToggle={toggleC} />}
        </div>
      )}

      {!working && mode === 'multiple' && (
        <div className="pull-body">
          <div className="pull-multi">
            <TextAreaField label="Account numbers" rows={4} value={list} onChange={(e) => setList(e.target.value)} placeholder={'Paste account numbers — separated by commas, or one per line\n0000451001, 0000452001, 0000453001'} />
            <div className="pull-multi__side">
              <div className="pull-multi__buttons">
                <Button block={false} variant="neutral" onClick={() => fileRef.current?.click()} disabled={Boolean(loading)}>
                  <FileUp size={15} />
                  Upload CSV
                </Button>
                <Button block={false} variant="soft" onClick={sample} disabled={Boolean(loading)}>
                  Try sample
                </Button>
                <Button block={false} onClick={() => searchMulti()} disabled={!list.trim() || Boolean(loading)}>
                  <Search size={15} />
                  {searching('multiple') ? 'Searching…' : 'Search'}
                </Button>
              </div>
              <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => (loadFile(e.target.files[0]), (e.target.value = ''))} />
            </div>
          </div>

          {searching('multiple') && <Loading text="Looking up accounts" />}
          {multi && multi.missing.length > 0 && <Callout tone="warning">Not found in core banking: {multi.missing.join(', ')}.</Callout>}
          {multi && multiRows.length === 0 && <p className="pull-empty">No accounts found.</p>}
          {multiRows.length > 0 && (
            <div className="pull-group">
              <header>
                <Checkbox label={`Select all (${multiRows.length})`} checked={multiRows.every((h) => pickM.has(h.account.number))} onChange={(e) => toggleM(multiRows.map((h) => h.account.number), e.target.checked)} />
                <span>
                  {plural(multiRows.length, 'account')} found · <b>{pickM.size} selected</b>
                </span>
              </header>
              <div className="pull-rows">
                <div className="pull-row pull-row--head">
                  <span />
                  <span>Number</span>
                  <span>Name</span>
                  <span>Customer</span>
                  <span>Ccy</span>
                  <span>Branch</span>
                  <span>Type</span>
                  <span>Status</span>
                </div>
                {multiRows.map(({ customer, account: acct }) => (
                  <label key={acct.number} className="pull-row">
                    <input type="checkbox" checked={pickM.has(acct.number)} onChange={(e) => toggleM([acct.number], e.target.checked)} />
                    <b className="num">{acct.number}</b>
                    <span>{acct.name}</span>
                    <span className="muted" title={customer.id}>
                      {customer.name}
                    </span>
                    <span className="code-link">{acct.currency}</span>
                    <span className="muted">{acct.branch}</span>
                    <span className="muted">{acct.accountType}</span>
                    <StatusPill status={acct.status} />
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
