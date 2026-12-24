import { Fragment, useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Building2, CalendarDays, CheckCircle2, Coins, Globe, Package, Plus, Search, Users, Wallet, X } from 'lucide-react';
import FilterSelect, { ALL } from './FilterSelect.jsx';
import Button from './Button.jsx';
import EmptyState from './EmptyState.jsx';
import { LOOKUPS } from '../data/lookups.jsx';
import './LookupField.css';
import InfoTip from './InfoTip.jsx';
import Flag from './Flag.jsx';
import { expandAcronyms } from '../utils/fieldText.js';
import { currencyFlagCode, findCurrency } from '../data/currencies.js';
import { findCountry } from '../data/countries.js';

// the flags a lookup gives a record (currencies, currency pairs), overlapped like the Pairs table
// a lookup with no flags of its own shows one when its records carry a currency or a country (accounts, entities…)
const isCurrency = (c) => Boolean(findCurrency(c) && currencyFlagCode(findCurrency(c)));
// rate indices named without their currency
const INDEX_CCY = { SOFR: 'USD', SONIA: 'GBP', EURIBOR: 'EUR', ESTR: 'EUR', TONA: 'JPY', SARON: 'CHF', CORRA: 'CAD', NIBOR: 'NGN', NITTY: 'NGN' };
// 17 Dec 2026: a record whose own code is market data shows its flags too: a currency (NGN), a pair (USD/NGN or USDNGN,
// both flags), an index or curve named after its currency (NGN.NIBOR, NGN.GOVT.YIELD) or a known index (SOFR → USD),
// and a security's ISIN (NG… → Nigeria)
const codeFlags = (code) => {
  if (typeof code !== 'string') return [];
  const id = code.trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(id) && isCurrency(id)) return [id];
  const pair = id.match(/^([A-Z]{3})\/?([A-Z]{3})$/);
  if (pair && isCurrency(pair[1]) && isCurrency(pair[2])) return [pair[1], pair[2]];
  const lead = id.match(/^([A-Z]{3})\./);
  if (lead && isCurrency(lead[1])) return [lead[1]];
  if (INDEX_CCY[id]) return [INDEX_CCY[id]];
  const isin = id.match(/^([A-Z]{2})[A-Z0-9]{9}\d$/);
  if (isin && findCountry(isin[1])) return [isin[1]];
  return [];
};
const autoFlags = (r) => {
  const c = typeof r?.currency === 'string' ? r.currency : null;
  if (c && /^[A-Z]{3}$/.test(c) && currencyFlagCode(findCurrency(c) ?? { code: c })) return [c];
  const k = [r?.iso2, r?.country, r?.countryOfResidence].find((x) => typeof x === 'string' && /^[A-Z]{2}$/.test(x));
  if (k) return [k];
  return codeFlags(r?.code ?? r?.id);
};
// a two-letter code is a country's own; a three-letter one is a currency, shown by its issuing country
const flagOf = (c) => (c.length === 2 ? c : currencyFlagCode(findCurrency(c) ?? { code: c }));
const Flags = ({ codes }) =>
  codes?.length ? (
    <span className="lookup__flags" aria-hidden="true">
      {codes.map((c) => (
        <Flag key={c} code={flagOf(c)} size={24} />
      ))}
    </span>
  ) : null;

/**
 * Reference field used instead of a dropdown: a read-only input with a "+" that opens a lookup pop-up
 * (and "×" to clear once filled). `lookup` names a definition in data/lookups.jsx.
 * - single: value is an id; clicking a record in the pop-up picks it and closes the pop-up.
 * - multiple: value is an array of ids, shown as chips; `canRemove(id)` may return a reason a chip can't go.
 * `filter(record)` narrows what the pop-up offers.
 * - editable: the field can also be typed into (the value is the text); the "+" still picks from the pop-up.
 * - info: a small ⓘ beside the label whose tooltip explains the field.
 */
export default function LookupField({ label, tag, required, error, lookup, value, onChange, multiple = false, filter, canRemove, placeholder, addLabel = 'Add', disabled = false, info, editable = false }) {
  // a name in data/lookups.jsx, or a definition given as it is
  const cfg = typeof lookup === 'string' ? LOOKUPS[lookup] : lookup;
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [blocked, setBlocked] = useState('');

  const ids = multiple ? (value ?? []) : value ? [value] : [];
  const text = multiple ? (ids.length ? `${ids.length} selected` : '') : value ? cfg.label(cfg.get(value)) || value : '';

  const remove = (id) => {
    const reason = canRemove?.(id);
    if (reason) return setBlocked(`Can’t remove ${id} — ${reason}.`);
    setBlocked('');
    onChange(ids.filter((x) => x !== id));
  };

  const shownError = blocked || error;

  return (
    <div className={`field lookup-field${shownError ? ' field--error' : ''}`}>
      <label className="field__label" htmlFor={inputId}>
        {expandAcronyms(label)}
        {tag && <span className="field__tag">{tag}</span>}
        {required && <span className="field__req">*</span>}
        {info && (
          <InfoTip text={info} label={label} className="lookup-field__info" />
        )}
      </label>
      <div className="field__control lookup-field__control">
        <input
          id={inputId}
          className="field__input"
          readOnly={!editable}
          value={editable ? (value ?? '') : text}
          onChange={editable ? (e) => onChange(e.target.value) : undefined}
          placeholder={placeholder ?? (multiple ? 'Select roles' : 'Select')}
          disabled={disabled}
          aria-invalid={shownError ? true : undefined}
          onClick={() => !disabled && !editable && setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !editable) {
              e.preventDefault();
              !disabled && setOpen(true);
            }
          }}
        />
        {!multiple && !editable && value && !disabled && (
          <button type="button" className="lookup-field__clear" aria-label={`Clear ${label}`} onClick={() => onChange('')}>
            <X size={14} />
          </button>
        )}
        <button type="button" className="lookup-field__plus" aria-label={`Select ${label}`} disabled={disabled} onClick={() => setOpen(true)}>
          <Plus size={16} />
        </button>
      </div>

      {multiple && ids.length > 0 && (
        <ul className="lookup-chips">
          {/* one line: two chips, or the first one and "+N more", which opens the pop-up */}
          {(ids.length > 2 ? ids.slice(0, 1) : ids).map((id) => (
            <li key={id} className="lookup-chip">
              {cfg.label(cfg.get(id)) || id}
              {!disabled && (
                <button type="button" aria-label={`Remove ${id}`} onClick={() => remove(id)}>
                  <X size={12} />
                </button>
              )}
            </li>
          ))}
          {ids.length > 2 && (
            <li>
              <button type="button" className="lookup-chips__more" onClick={() => !disabled && setOpen(true)}>
                +{ids.length - 1} more
              </button>
            </li>
          )}
        </ul>
      )}

      {shownError && <p className="field__error">{shownError}</p>}

      {open && (
        <LookupDialog
          cfg={cfg}
          multiple={multiple}
          selected={ids}
          filter={filter}
          addLabel={addLabel}
          canRemove={canRemove}
          onClose={() => setOpen(false)}
          onPick={(picked) => {
            setBlocked('');
            onChange(multiple ? picked : (picked[0] ?? ''));
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

// the pop-up's icon tile follows what is being picked
const ICONS = [
  [/countr/i, Globe],
  [/currenc|pair/i, Coins],
  [/calendar|holiday/i, CalendarDays],
  [/book|ledger/i, BookOpen],
  [/user|role|dealer|trader|team|proxy/i, Users],
  [/account/i, Wallet],
  [/product|charge|definition/i, Package],
];
const iconFor = (title = '') => ICONS.find(([re]) => re.test(title))?.[1] ?? Building2;

const plain = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : null);

/* One record as a card line: the name in bold, its code in a small grey chip beside it, the other columns as a
   muted "a · b · c" line underneath (15 Dec 2026, from the Customer Lookup reference). */
function describeRow(cfg, r) {
  const label = cfg.label(r);
  const cols = cfg.columns ?? [];
  const first = cols[0];
  const firstVal = first ? plain(r[first.key]) : null;
  let chip = null;
  let rest = cols;
  if (firstVal && firstVal !== label) {
    chip = firstVal;
    rest = cols.slice(1);
  } else {
    const id = plain(cfg.id(r));
    if (id && id !== label && id.length <= 18) chip = id;
  }
  let meta;
  if (cfg.describe) meta = [cfg.describe(r)];
  else {
    meta = rest
      .map((c) => {
        const raw = plain(r[c.key]);
        if (raw !== null) return raw === label || raw === chip || raw.trim() === '' ? null : raw;
        const shown = c.render ? c.render(r) : null;
        return shown === '' || shown === undefined ? null : shown;
      })
      .filter((x) => x !== null && x !== false);
    if (!meta.length && r.description && r.description !== label) meta = [r.description];
  }
  return { label, chip, meta };
}

function LookupDialog({ cfg, multiple, selected, filter, addLabel, canRemove, onClose, onPick }) {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({});
  const [picked, setPicked] = useState(selected);
  const [message, setMessage] = useState('');
  const titleId = useId();
  const Icon = cfg.icon ?? iconFor(cfg.title);

  const all = useMemo(() => cfg.items().filter((r) => !filter || filter(r)), [cfg, filter]);

  // Esc closes just this pop-up, even when it was opened from inside a dialog
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((r) => (!q || cfg.searchText(r).toLowerCase().includes(q)) && (cfg.filters ?? []).every((f) => !filters[f.key] || filters[f.key] === ALL || f.get(r) === filters[f.key]));
  }, [all, cfg, query, filters]);

  const toggle = (id) => {
    setMessage('');
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const confirmMulti = () => {
    // roles that were already on the record can't be dropped while something relies on them
    for (const id of selected.filter((s) => !picked.includes(s))) {
      const reason = canRemove?.(id);
      if (reason) return setMessage(`Can’t remove ${id} — ${reason}.`);
    }
    onPick(picked);
  };

  const withLogos = rows.some((r) => (cfg.logo ? cfg.logo(r) : r.logo));
  const flagsOf = (r) => (cfg.flags ? cfg.flags(r) : autoFlags(r));
  // in a list where records have flags, one without (an international ISIN…) gets a globe in the same slot
  const withFlags = !withLogos && rows.some((r) => flagsOf(r).length > 0);

  return createPortal(
    <div className="lookup" role="presentation">
      <div className="lookup__scrim" onClick={onClose} />
      <div className="lookup__sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="lookup__head">
          <span className="lookup__icon" aria-hidden="true">
            <Icon size={20} />
          </span>
          <div className="lookup__titles">
            <h2 id={titleId}>{cfg.title}</h2>
            <p>{cfg.note ?? (multiple ? 'Tick one or more records' : 'Click a record to select it')}</p>
          </div>
          <button type="button" className="lookup__close" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <div className="lookup__tools">
          <label className="lookup__search">
            <Search size={16} />
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={cfg.searchPlaceholder} aria-label="Search" />
          </label>
          {(cfg.filters ?? []).map((f) => (
            <FilterSelect
              key={f.key}
              label={f.label}
              value={filters[f.key] ?? ALL}
              options={[...new Set(all.map(f.get))].filter(Boolean).sort()}
              onChange={(v) => setFilters((s) => ({ ...s, [f.key]: v }))}
            />
          ))}
        </div>

        <div className="lookup__body">
          {rows.length === 0 ? (
            <EmptyState icon={Search} title="Nothing matches" description="Try a different search or clear the filters." />
          ) : (
            <ul className="lookup__list">
              {rows.map((r) => {
                const id = cfg.id(r);
                const on = multiple ? picked.includes(id) : picked[0] === id;
                const { label, chip, meta } = describeRow(cfg, r);
                // a provider's logo leads its line; in a list that has logos, one without gets its initial in the same tile
                const logo = cfg.logo ? cfg.logo(r) : r.logo;
                const inner = (
                  <>
                    {multiple && <input type="checkbox" checked={on} onChange={() => toggle(id)} />}
                    {withLogos ? (
                      <span className="lookup__logo" aria-hidden="true">
                        {logo ? <img src={logo} alt="" /> : <b>{String(label).charAt(0)}</b>}
                      </span>
                    ) : (
                      (() => {
                        const codes = flagsOf(r);
                        if (codes.length || !withFlags) return <Flags codes={codes} />;
                        return (
                          <span className="lookup__flags lookup__flags--none" aria-hidden="true">
                            <Globe size={14} />
                          </span>
                        );
                      })()
                    )}
                    <span className="lookup__option-text">
                      <span className="lookup__option-top">
                        <b>{label}</b>
                        {chip && <span className="lookup__code">{chip}</span>}
                      </span>
                      {meta.length > 0 && (
                        <small>
                          {meta.map((m, i) => (
                            <Fragment key={i}>
                              {i > 0 && <span className="lookup__dot"> · </span>}
                              {m}
                            </Fragment>
                          ))}
                        </small>
                      )}
                    </span>
                    {!multiple && on && <CheckCircle2 className="lookup__tick" size={20} aria-hidden="true" />}
                  </>
                );
                return (
                  <li key={id}>
                    {multiple ? (
                      <label className={`lookup__option${on ? ' is-on' : ''}`}>{inner}</label>
                    ) : (
                      <button type="button" className={`lookup__option${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => onPick([id])}>
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <footer className="lookup__foot">
          <span className="lookup__count">{multiple ? `Selected (${picked.length})` : `${rows.length} record${rows.length === 1 ? '' : 's'}`}</span>
          {message && <span className="lookup__message">{message}</span>}
          <div className="lookup__buttons">
            {multiple ? (
              <>
                <Button type="button" variant="neutral" block={false} onClick={onClose}>
                  Cancel
                </Button>
                <Button type="button" block={false} disabled={picked.length === 0 && selected.length === 0} onClick={confirmMulti}>
                  {addLabel}
                </Button>
              </>
            ) : (
              <Button type="button" variant="neutral" block={false} onClick={onClose}>
                Close
              </Button>
            )}
          </div>
        </footer>
      </div>
    </div>,
    document.body
  );
}

export { ALL };
