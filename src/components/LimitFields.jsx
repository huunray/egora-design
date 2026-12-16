import { useId, useRef, useState } from 'react';
import { CornerDownRight, Plus, Trash2, Users } from 'lucide-react';
import TextField from './TextField.jsx';
import SelectField from './SelectField.jsx';
import MultiSelectField from './MultiSelectField.jsx';
import LookupField from './LookupField.jsx';
import Checkbox from './Checkbox.jsx';
import IconButton from './IconButton.jsx';
import InfoTip from './InfoTip.jsx';
import { LIMIT_INFO } from '../data/limitInfo.js';
import { expandAcronyms } from '../utils/fieldText.js';
import {
  ON_EXPIRY,
  PANELS,
  autoName,
  defaultMembers,
  findLimitType,
  groupLimitFor,
  kindMembers,
  memberKindOf,
  membersOf,
  newMemberId,
  panelFields,
  panelKeyOf,
  refName,
  typeDefaults,
} from '../data/limits.js';

/*
 * The fields of one limit (SCR-02), shared by the New page and the view's in-place Edit: the general fields in pairs
 * (Limit Name beside Limit Type, Warning % beside the temporary excess, Expiry Date beside On Expiry), then the Limit Details panel of the
 * picked Limit Type (SCR-02A to SCR-02K), and for a Group type the Group Members tree. Control Type and Limit Level %
 * are not asked for: they come from the limit type.
 */

// form state: picking a type copies its defaults and shows its panel; the name follows the object until typed over
export function useLimitForm(initial) {
  const [form, setForm] = useState(initial);
  const set = (patch) =>
    setForm((f) => {
      let next = { ...f, ...patch };
      if ('name' in patch) next.nameAuto = false;
      if (patch.typeCode && patch.typeCode !== f.typeCode) next = { ...next, ...typeDefaults(patch.typeCode, next) };
      if ('allowExcess' in patch) next.maxExcessPct = patch.allowExcess ? f.maxExcessPct || '10.00' : '';
      if (('counterparty' in patch || 'entity' in patch || 'typeCode' in patch) && panelKeyOf(findLimitType(next.typeCode)) === 'counterparty') next.parentLimit = groupLimitFor(next.counterparty, next.entity)?.id ?? '';
      // a newly picked group (counterparty group, team, book group) brings its members in
      const kind = memberKindOf(panelKeyOf(findLimitType(next.typeCode)));
      if (kind && kind.groupKey in patch && patch[kind.groupKey] !== f[kind.groupKey]) next.members = defaultMembers(kind, patch[kind.groupKey]);
      if (next.nameAuto) next.name = autoName(next);
      return next;
    });
  return { form, set, setForm };
}

const withCommas = (v) => {
  if (v === '' || v == null) return '';
  const [whole, dec] = String(v).split('.');
  return `${Number(whole || 0).toLocaleString('en-US')}${dec != null ? `.${dec}` : ''}`;
};
const digitsOnly = (v) => v.replace(/[^\d]/g, '');
const decimal = (v) => v.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1');

// an either/or choice as plain radio buttons (a panel's Applies To)
function Choice({ label, required, options, value, onChange, disabled, info }) {
  const name = useId();
  return (
    <div className="field limit-choice" role="radiogroup" aria-label={label}>
      <span className="field__label">
        {expandAcronyms(label)}
        {required && <span className="field__req">*</span>}
        <InfoTip text={info} label={label} />
      </span>
      <div className="limit-radios">
        {options.map((o) => (
          <label key={o} className={`limit-radio${disabled ? ' is-disabled' : ''}`}>
            <input type="radio" name={name} value={o} checked={value === o} disabled={disabled} onChange={() => onChange(o)} />
            {o}
          </label>
        ))}
      </div>
    </div>
  );
}

// "Allow temporary excess" is the tick in the label; the box under it takes the maximum % once ticked
function ExcessField({ form, set, err, allowed }) {
  const id = useId();
  const error = err('maxExcessPct');
  return (
    <div className={`field limit-excess${error ? ' field--error' : ''}`} title={allowed ? undefined : 'This limit type does not allow temporary excess'}>
      <div className="field__label limit-excess__label">
        <Checkbox label="Allow temporary excess, max %" checked={Boolean(form.allowExcess)} disabled={!allowed} onChange={(e) => set({ allowExcess: e.target.checked })} />
        {form.allowExcess && <span className="field__req">*</span>}
        <InfoTip text={LIMIT_INFO.maxExcessPct} label="Temporary excess" />
      </div>
      <div className="field__control">
        <input id={id} className="field__input" aria-label="Max Excess %" inputMode="decimal" disabled={!form.allowExcess} value={form.maxExcessPct ?? ''} aria-invalid={error ? true : undefined} onChange={(e) => set({ maxExcessPct: decimal(e.target.value) })} />
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

// one field of a panel
function Field({ x, form, set, err }) {
  const required = x.required || x.requiredWhen?.(form);
  const common = { label: x.label, required, error: err(x.key), info: LIMIT_INFO[x.key] };
  const v = form[x.key];
  switch (x.type) {
    case 'read':
      return <TextField label={x.label} value={x.value(form)} readOnly tabIndex={-1} />;
    case 'lookup': {
      let filter;
      if (x.parentPanel === 'group') {
        // a counterparty limit's parent can only be its own group's limit; without one the field is off
        const own = groupLimitFor(form.counterparty, form.entity);
        if (!own) return <LookupField {...common} lookup={x.lookup} value="" placeholder="None" disabled onChange={() => {}} />;
        filter = (l) => l.id === own.id;
      } else if (x.parentPanel) filter = (l) => panelKeyOf(findLimitType(l.typeCode)) === x.parentPanel;
      return <LookupField {...common} lookup={x.lookup} value={v || ''} filter={filter} onChange={(id) => set({ [x.key]: id ?? '' })} />;
    }
    case 'select':
      return <SelectField {...common} value={v ?? ''} options={x.options()} onChange={(e) => set({ [x.key]: e.target.value })} />;
    case 'multi':
      return <MultiSelectField {...common} value={v ?? []} options={x.options()} placeholder={x.empty ?? 'Select…'} onChange={(list) => set({ [x.key]: list })} />;
    case 'money':
      return <TextField {...common} inputMode="decimal" value={withCommas(v)} onChange={(e) => set({ [x.key]: decimal(e.target.value) })} />;
    case 'days':
      return <TextField {...common} inputMode="numeric" value={v ?? ''} onChange={(e) => set({ [x.key]: digitsOnly(e.target.value) })} />;
    case 'pct':
      return <TextField {...common} inputMode="decimal" value={v ?? ''} onChange={(e) => set({ [x.key]: decimal(e.target.value) })} />;
    case 'check':
      return (
        <div className="field limit-check">
          <Checkbox label={x.label} checked={Boolean(v)} onChange={(e) => set({ [x.key]: e.target.checked })} />
        </div>
      );
    case 'radio':
      return <Choice label={x.label} info={LIMIT_INFO[x.key]} required={required} options={x.options()} value={v} onChange={(val) => set({ [x.key]: val })} />;
    default:
      return null;
  }
}

// the members as rows in tree order, each with its depth (a member whose parent is gone sits at the top)
export function memberRows(members) {
  const ids = new Set(members.map((m) => m.id));
  const out = [];
  const walk = (parent, depth) =>
    members
      .filter((m) => (parent ? m.parent === parent : !m.parent || !ids.has(m.parent)))
      .forEach((m) => {
        out.push({ m, depth });
        walk(m.id, depth + 1);
      });
  walk(null, 0);
  return out;
}

// Group Members: what the group type groups (counterparties, the traders or dealers of the team, the books of the book
// group), each with an optional allocation; any member can take children
function GroupMembers({ form, set, err, kind }) {
  // an empty list opens with one blank member; it is kept only once something is picked or typed
  const first = useRef(null);
  first.current ??= { id: newMemberId(), ref: '', amount: '', parent: null };
  const saved = membersOf(form);
  const members = saved.length ? saved : [first.current];
  const update = (list) => set({ members: list });
  const add = (parent = null) => update([...members, { id: newMemberId(), ref: '', amount: '', parent }]);
  const below = (id) => members.filter((m) => m.parent === id).flatMap((m) => [m.id, ...below(m.id)]);
  const remove = (id) => {
    const drop = new Set([id, ...below(id)]);
    const left = members.filter((m) => !drop.has(m.id));
    if (!left.length) first.current = null;
    update(saved.length ? left : []);
  };
  const patch = (id, p) => update(members.map((m) => (m.id === id ? { ...m, ...p } : m)));
  const rows = memberRows(members);
  const ccy = form.currency || 'NGN';
  const pool = kind.inGroup ? new Set(kindMembers(kind, form[kind.groupKey])) : null;
  const cls = `limit-members${kind.allocation ? '' : ' limit-members--plain'}`;

  return (
    <div className={`form-section__full ${cls}`}>
      <div className="rows-head">
        <button type="button" className="rows-add" onClick={() => add()}>
          <Plus size={13} />
          Add member
        </button>
      </div>
      {rows.length > 0 ? (
        <ul className="limit-members__list">
          <li className="limit-members__head" aria-hidden="true">
            <span>{kind.label}</span>
            {kind.allocation && <span>Allocation ({ccy})</span>}
            <span />
          </li>
          {rows.map(({ m, depth }) => {
            const taken = new Set(members.filter((o) => o.id !== m.id && o.ref).map((o) => o.ref));
            return (
              <li key={m.id} className="limit-member" style={{ '--depth': depth }}>
                <div className="limit-member__who">
                  {depth > 0 && <CornerDownRight size={14} className="limit-member__branch" aria-hidden="true" />}
                  <LookupField label={kind.label} lookup={kind.lookup} value={m.ref} filter={(c) => !taken.has(c.id) && (!pool || pool.has(c.id))} error={err(`member:${m.id}`)} onChange={(id) => patch(m.id, { ref: id ?? '' })} />
                </div>
                {kind.allocation && <TextField label="Allocation" inputMode="decimal" placeholder="Optional" value={withCommas(m.amount)} onChange={(e) => patch(m.id, { amount: decimal(e.target.value) })} />}
                <div className="limit-member__actions">
                  <button type="button" className="limit-member__child" onClick={() => add(m.id)} title={`Add a member under ${refName(m.ref) || 'this member'}`}>
                    <Plus size={13} />
                    Child
                  </button>
                  <IconButton label={`Remove ${refName(m.ref) || 'member'}`} className="limit-member__remove" onClick={() => remove(m.id)}>
                    <Trash2 size={14} />
                  </IconButton>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="limit-members__empty">
          <Users size={16} />
          No members yet.
        </p>
      )}
    </div>
  );
}

/**
 * The groups of fields, each { key, title, fields } — the page wraps each in a FormSection (New) or a DetailSection
 * (Edit). `editing` = an existing limit: its Limit Type can't change (LMT-038).
 */
export function limitFieldGroups({ form, set, err, editing = false }) {
  const type = findLimitType(form.typeCode);
  const excessAllowed = type?.excess === 'Allowed' && type?.category !== 'Regulatory';
  const panelKey = panelKeyOf(type);
  const panel = PANELS[panelKey];
  const F = (x) => <Field key={x.key} x={x} form={form} set={set} err={err} />;

  // read in pairs: Name | Type, Warning | Excess, Effective | Review, Expiry | On Expiry. Legal Entity and Limit Owner
  // are not asked for (17 Nov 2026): a new limit keeps the defaults (LE_001, RISK_01) and the view still shows them
  const general = [
    <TextField key="name" info={LIMIT_INFO.name} label="Limit Name" required maxLength={80} value={form.name} error={err('name')} onChange={(e) => set({ name: e.target.value })} />,
    editing ? (
      <TextField key="typeCode" label="Limit Type" required value={type ? type.name : form.typeCode} readOnly tabIndex={-1} />
    ) : (
      <LookupField key="typeCode" info={LIMIT_INFO.typeCode} label="Limit Type" required lookup="limitType" value={form.typeCode} error={err('typeCode')} onChange={(code) => code && set({ typeCode: code })} />
    ),
    <TextField key="effectiveDate" info={LIMIT_INFO.effectiveDate} label="Effective Date" required type="date" value={form.effectiveDate} error={err('effectiveDate')} onChange={(e) => set({ effectiveDate: e.target.value })} />,
    <TextField key="expiryDate" info={LIMIT_INFO.expiryDate} label="Expiry Date" required type="date" value={form.expiryDate} error={err('expiryDate')} onChange={(e) => set({ expiryDate: e.target.value })} />,
    <SelectField key="onExpiry" info={LIMIT_INFO.onExpiry} label="On Expiry" required value={form.onExpiry} error={err('onExpiry')} options={ON_EXPIRY} onChange={(e) => set({ onExpiry: e.target.value })} />,
    <TextField key="warningPct" info={LIMIT_INFO.warningPct} label="Warning %" required inputMode="decimal" value={form.warningPct} error={err('warningPct')} onChange={(e) => set({ warningPct: decimal(e.target.value) })} />,
    <ExcessField key="excess" form={form} set={set} err={err} allowed={excessAllowed} />,
    <TextField key="reviewDate" info={LIMIT_INFO.reviewDate} label="Next Review Date" required type="date" value={form.reviewDate} error={err('reviewDate')} onChange={(e) => set({ reviewDate: e.target.value })} />,
  ];

  return [
    { key: 'general', title: 'General', fields: general },
    ...(panel ? [{ key: 'details', title: `Limit Details: ${panel.label}`, fields: panelFields(panel, form).filter((x) => x.type !== 'members').map(F) }] : []),
    ...(memberKindOf(panelKey) ? [{ key: 'members', title: 'Group Members', fields: [<GroupMembers key="members" form={form} set={set} err={err} kind={memberKindOf(panelKey)} />] }] : []),
  ];
}
