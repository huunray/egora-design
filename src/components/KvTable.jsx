import './KvTable.css';
import { chipText } from '../utils/chipCase.js';

/**
 * A record's facts as a two-column table: label on the left, value on the right.
 * groups: [{ title?, rows: [[label, value], …] }] (rows may hold false to skip one), or rows for a single untitled group.
 * wide: on a wide panel the label column keeps a fixed width instead of 40%.
 */
export default function KvTable({ groups, rows, wide = false, className = '' }) {
  const list = groups ?? [{ rows }];
  return (
    <table className={['kvt', wide && 'kvt--wide', className].filter(Boolean).join(' ')}>
      {list.map((g, i) => (
        <tbody key={g.title ?? i}>
          {g.title && (
            <tr className="kvt__group">
              <th colSpan={2} scope="colgroup">
                {g.title}
              </th>
            </tr>
          )}
          {g.rows.filter(Boolean).map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

// a code shown in a value cell
export const KvCode = ({ children }) => <code className="kvt__code">{children}</code>;

// a short status-like value: amber, or red with tone="hard"
export const KvTag = ({ tone, children }) => <span className={tone ? `kvt__tag is-${tone}` : 'kvt__tag'}>{chipText(children)}</span>;

// a list value as soft chips; `code` sets them bold, like a code
export const KvChips = ({ items = [], code = false }) =>
  items.length ? (
    <span className="kvt__chips">
      {items.map((x) => (
        <span key={x} className={code ? 'kvt__chip is-code' : 'kvt__chip'}>
          {x}
        </span>
      ))}
    </span>
  ) : (
    '—'
  );
