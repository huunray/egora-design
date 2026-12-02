import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import Button from './Button.jsx';
import { BATCH_COLUMNS, amountText, blankRow, cellProblem, currencyText, rowProblems } from '../utils/batchFile.js';
import { Input } from './DatePicker.jsx';

/**
 * Deals in the File: the uploaded deals, editable in place before submitting. Problems in rows read from the file
 * show at once; in added rows after a Submit attempt (`showAll`).
 */
export default function BatchDealsEditor({ rows, setRows, showAll, onReupload }) {
  const edit = (k, key, value) => setRows((rs) => rs.map((r) => (r._k === k ? { ...r, [key]: value } : r)));
  const problems = rows.reduce((n, r) => n + (showAll || !r.added ? rowProblems(r) : 0), 0);
  const total = rows.reduce((t, r) => t + (Number(String(r.startAmount).replace(/,/g, '')) || 0), 0);

  return (
    <div className="batch-editor" data-no-autofill>
      <div className="batch-editor__bar">
        <span className="batch-editor__stats">
          <b>{rows.length}</b> deal{rows.length === 1 ? '' : 's'}
          <span className="batch-editor__dot" />
          Start amount <b>{total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b>
          {problems > 0 && (
            <>
              <span className="batch-editor__dot" />
              <span className="batch-editor__problems">
                {problems} cell{problems === 1 ? '' : 's'} to fix
              </span>
            </>
          )}
        </span>
        <span className="batch-editor__tools">
          <Button type="button" variant="outline" block={false} onClick={() => setRows((rs) => [...rs, blankRow({ added: true })])}>
            <Plus size={15} />
            Add row
          </Button>
          <Button type="button" variant="outline" block={false} onClick={onReupload}>
            <RotateCcw size={15} />
            Clear and re-upload
          </Button>
        </span>
      </div>

      <div className="table-wrap batch-editor__table">
        <table className="table">
          <thead>
            <tr>
              <th className="batch-editor__num">#</th>
              {BATCH_COLUMNS.map((c) => (
                <th key={c.key} className={c.type === 'amount' ? 'align-right' : undefined}>
                  {c.header}
                </th>
              ))}
              <th aria-label="Remove" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r._k}>
                <td className="batch-editor__num">{i + 1}</td>
                {BATCH_COLUMNS.map((c) => {
                  const problem = (showAll || !r.added) && cellProblem(c, r[c.key]);
                  return (
                    <td key={c.key}>
                      <Input
                        className={`batch-cell batch-cell--${c.type}${problem ? ' is-invalid' : ''}`}
                        type={c.type === 'date' ? 'date' : 'text'}
                        inputMode={c.type === 'amount' ? 'decimal' : undefined}
                        aria-label={`${c.header}, row ${i + 1}`}
                        aria-invalid={problem ? true : undefined}
                        title={problem || undefined}
                        value={r[c.key]}
                        onChange={(e) => edit(r._k, c.key, c.type === 'currency' ? currencyText(e.target.value) : e.target.value)}
                        onBlur={c.type === 'amount' ? (e) => edit(r._k, c.key, amountText(e.target.value)) : undefined}
                      />
                    </td>
                  );
                })}
                <td className="batch-editor__remove">
                  <button type="button" className="batch-file__remove" aria-label={`Remove row ${i + 1}`} title="Remove row" onClick={() => setRows((rs) => rs.filter((x) => x._k !== r._k))}>
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={BATCH_COLUMNS.length + 2} className="batch-editor__empty">
                  No deals. Add a row, or upload the file again.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
