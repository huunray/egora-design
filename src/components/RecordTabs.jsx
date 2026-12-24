import { useState } from 'react';
import { ArrowLeftRight, Calculator, CalendarDays, FileText, Gauge, Layers, ListChecks, Percent, RefreshCcw, ShieldCheck, Tag, Users } from 'lucide-react';
import AccordionCard from './AccordionCard.jsx';
import AccordionSection from './AccordionSection.jsx';
import KvTable from './KvTable.jsx';
import Panel from './Panel.jsx';
import Tabs from './Tabs.jsx';
import './RecordTabs.css';

/* A record's areas as tabs (no tab bar when there is only one); under each, its sections as cards that open and close (like the deal view page); a lone section is a plain open card. */

const LOOKS = [
  [/pricing|rate|interest|coupon$|margin|calculation|haircut|bands|tiers/i, Percent, 'blue'],
  [/settlement|confirmation|market$/i, ArrowLeftRight, 'amber'],
  [/accounting|posting|templates|tax/i, Calculator, 'green'],
  [/collateral|agreement|regulatory|security/i, ShieldCheck, 'green'],
  [/date|tenor|schedule|redemption/i, CalendarDays, 'amber'],
  [/rules|amount|lifecycle/i, ListChecks, 'purple'],
  [/document/i, FileText, 'blue'],
  [/beneficiar|sharing|party/i, Users, 'blue'],
  [/treatment/i, RefreshCcw, 'amber'],
  [/ndf/i, Gauge, 'blue'],
  [/instruments/i, Layers, 'purple'],
];
export const lookOf = (title) => LOOKS.find(([re]) => re.test(title)) ?? [null, Tag, 'purple'];

// rows: arrays of cell text
export function PlainTable({ columns, rows, onRow, numeric = [] }) {
  return (
    <div className="bp-rows__scroll">
      <table className="prd-table">
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th key={c} className={numeric.includes(i) ? 'is-num' : undefined}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={onRow ? 'is-clickable' : undefined} onClick={onRow ? () => onRow(i) : undefined}>
              {r.map((x, j) => (
                <td key={j} className={numeric.includes(j) ? 'is-num' : undefined}>
                  {x}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Section({ s, open, fixed = false }) {
  const [, icon, tone] = lookOf(s.title);
  // s.box: a plain box with no fold (a curve's FX forward fields and build checks side by side, 17 Dec 2026)
  if (s.box) return <div className="rt-box">{s.node}</div>;
  // s.bare: the node as it is, with its own card (a collateral agreement's Documents tab, 17 Dec 2026)
  if (s.bare) return s.node;
  if (s.columns)
    return (
      <AccordionCard icon={icon} tone={tone} title={s.title} meta={`${s.rows.length} ${s.rows.length === 1 ? 'row' : 'rows'}`} defaultOpen={open} fixed={fixed}>
        {s.rows.length ? <PlainTable columns={s.columns} rows={s.rows} onRow={s.onRow} /> : <p className="prd-none">None set.</p>}
      </AccordionCard>
    );
  if (s.node)
    return (
      <AccordionCard icon={icon} tone={tone} title={s.title} meta={s.meta} defaultOpen={open} fixed={fixed}>
        {s.node}
      </AccordionCard>
    );
  const meta = s.fields
    .map(([, x]) => x)
    .filter((x) => typeof x === 'string' && x !== '—' && x !== 'n/a' && x !== 'Not required')
    .slice(0, 2)
    .join(' · ');
  // s.as (the product view pages, 14 Dec 2026): 'table' draws the fields as a two-column label | value table,
  // 'tiles' as designed boxes; without it, the view pages' faint-box grid
  if (s.as === 'table') {
    const rows = s.fields.map(([label, value]) => [label, isEmpty(value) ? <span className="rt-none">Not set</span> : value]);
    // s.split (Yield Curves, 17 Dec 2026): a long table as two tables side by side, the first taking the odd one
    const half = Math.ceil(rows.length / 2);
    return (
      <AccordionCard icon={icon} tone={tone} title={s.title} meta={meta} defaultOpen={open} fixed={fixed}>
        <div className="acc-section">
          {s.split && rows.length > 4 ? (
            <div className="kvt-split">
              <KvTable rows={rows.slice(0, half)} />
              <KvTable rows={rows.slice(half)} />
            </div>
          ) : (
            <KvTable wide rows={rows} />
          )}
        </div>
      </AccordionCard>
    );
  }
  if (s.as === 'tiles')
    return (
      <AccordionCard icon={icon} tone={tone} title={s.title} meta={meta} defaultOpen={open} fixed={fixed}>
        <div className="acc-section">
          <Tiles fields={s.fields} />
        </div>
      </AccordionCard>
    );
  return <AccordionSection icon={icon} tone={tone} title={s.title} meta={meta} fields={s.fields} defaultOpen={open} fixed={fixed} />;
}

const isEmpty = (v) => v == null || v === '' || v === '—' || v === 'n/a';

// a section's fields as neutral boxes (no side line, no colour): grey label, dark value, lists as chips
function Tiles({ fields }) {
  return (
    <dl className="rt-tiles" style={fields.length <= 4 ? { '--rt-cols': fields.length } : undefined}>
      {fields.map(([label, value]) => {
        const list = typeof value === 'string' && value.includes(', ') ? value.split(', ') : null;
        return (
          <div key={label} className="rt-tile">
            <dt>{label}</dt>
            <dd>
              {isEmpty(value) ? (
                <span className="rt-none">Not set</span>
              ) : list ? (
                <span className="rt-chips">
                  {list.map((x) => (
                    <span key={x} className="rt-chip">
                      {x}
                    </span>
                  ))}
                </span>
              ) : (
                value
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** tabs: [{ id, label, count?, sections: [{ title, fields | columns+rows | node }] }] */
export default function RecordTabs({ label, tabs }) {
  const [tab, setTab] = useState(tabs[0].id);
  const now = tabs.find((t) => t.id === tab) ?? tabs[0];
  return (
    <>
      {tabs.length > 1 && (
        <Panel className="deal-tabs tabs-hug">
          <Tabs label={label} value={now.id} onChange={setTab} tabs={tabs.map((t) => ({ value: t.id, label: t.label, count: t.count }))} />
        </Panel>
      )}
      <div className="deal-accordions" key={now.id}>
        {now.sections.map((s, i) => (
          <Section key={s.title} s={s} open={i === 0} fixed={now.sections.length === 1} />
        ))}
        {!now.sections.length && <p className="prd-none">Nothing here yet.</p>}
      </div>
    </>
  );
}
