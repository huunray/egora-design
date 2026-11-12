import { downloadCsv, downloadExcel, parseCsv } from './csv.js';

/*
 * Batch deal files: the template's columns, reading a .csv or the template's .xls (an HTML table) in the browser
 * by header name, the editable rows and their cell checks, and the template download.
 */

export const ACCEPT = /\.(xls|xlsx|csv)$/i;
export const MAX_BYTES = 10 * 1024 * 1024;

export const sizeLabel = (bytes) => (bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

// wrong type, empty or too big
export function fileProblem(f) {
  if (!ACCEPT.test(f.name)) return 'Use an .xls, .xlsx or .csv file.';
  if (f.size === 0) return 'The file is empty.';
  if (f.size > MAX_BYTES) return 'The file is larger than 10 MB.';
  return null;
}

// the template's columns, in order; also the columns of the Deals in the File table
export const BATCH_COLUMNS = [
  { key: 'ref', header: 'Deal Reference', type: 'text' },
  { key: 'counterparty', header: 'Counterparty', type: 'text' },
  { key: 'product', header: 'Product', type: 'text' },
  { key: 'currency', header: 'Currency', type: 'currency' },
  { key: 'startAmount', header: 'Start Amount', type: 'amount' },
  { key: 'balanceAmount', header: 'Balance Amount', type: 'amount' },
  { key: 'settlementDate', header: 'Settlement Date', type: 'date' },
  { key: 'tradeDate', header: 'Trade Date', type: 'date' },
];

/* ---------- cell values ---------- */

const pad = (n) => String(n).padStart(2, '0');
const toNum = (v) => Number(String(v ?? '').replace(/,/g, ''));

// amounts read with thousands separators and two decimals
export const amountText = (v) => {
  const s = String(v ?? '').trim();
  const n = toNum(s);
  return s === '' || Number.isNaN(n) ? s : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
// currency: upper case, 3 letters at most
export const currencyText = (v) => String(v ?? '').replace(/[^a-z]/gi, '').toUpperCase().slice(0, 3);

// 2026-11-03, 03/11/2026 (day first) or anything Date can read → 2026-11-03; otherwise empty
export function isoDate(v) {
  const s = String(v ?? '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
  const d = s ? new Date(s) : null;
  return d && !Number.isNaN(d.getTime()) ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '';
}

export const cellValue = (col, v) => (col.type === 'amount' ? amountText(v) : col.type === 'date' ? isoDate(v) : col.type === 'currency' ? currencyText(v) : String(v ?? '').trim());

let rowSeq = 0;
export const blankRow = (extra) => ({ _k: ++rowSeq, ...Object.fromEntries(BATCH_COLUMNS.map((c) => [c.key, ''])), ...extra });
export const rowFromDeal = (d) => blankRow(Object.fromEntries(BATCH_COLUMNS.map((c) => [c.key, cellValue(c, d[c.key])])));

// what's wrong with a cell, if anything: every cell is required
export function cellProblem(col, v) {
  const s = String(v ?? '').trim();
  if (col.type === 'amount') {
    const n = toNum(s);
    return !s || Number.isNaN(n) || n <= 0 ? 'Enter an amount' : null;
  }
  if (col.type === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(s) ? null : 'Enter a date';
  if (col.type === 'currency') return /^[A-Za-z]{3}$/.test(s) ? null : 'Use a 3-letter code';
  return s ? null : 'Required';
}
export const rowProblems = (r) => BATCH_COLUMNS.filter((c) => cellProblem(c, r[c.key])).length;

// an editable row → a batch deal
export const rowDeal = (r) => ({
  ref: r.ref.trim(),
  counterparty: r.counterparty.trim(),
  product: r.product.trim(),
  currency: r.currency.trim().toUpperCase(),
  startAmount: toNum(r.startAmount),
  balanceAmount: toNum(r.balanceAmount),
  settlementDate: r.settlementDate,
  tradeDate: r.tradeDate,
});

/* ---------- reading the file ---------- */

// a .csv, or the template's .xls (an HTML table), as rows of text; null when the browser can't read it (.xlsx)
export async function readSheet(f) {
  if (/\.xlsx$/i.test(f.name)) return null;
  const text = await f.text();
  if (/\.csv$/i.test(f.name)) return parseCsv(text);
  if (!/<table/i.test(text)) return null;
  const doc = new DOMParser().parseFromString(text, 'text/html');
  return [...doc.querySelectorAll('tr')].map((tr) => [...tr.children].map((td) => td.textContent.trim()));
}

/**
 * Rows of text → editable rows. Columns are matched to the template by header name; a file with no header row is
 * read in the template's order. null when the file has a header row that isn't the template's.
 */
export function toRows(sheet) {
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z]/g, '');
  const rows = sheet.filter((r) => r.some((v) => String(v).trim()));
  const head = (rows[0] ?? []).map(norm);
  const at = BATCH_COLUMNS.map((c) => head.indexOf(norm(c.header)));
  const hasHeader = at.filter((i) => i >= 0).length >= 2;
  const textOnly = (rows[0] ?? []).every((v) => !String(v).trim() || (Number.isNaN(toNum(v)) && !isoDate(v)));
  if (!hasHeader && rows.length > 0 && textOnly) return null;
  const index = hasHeader ? at : BATCH_COLUMNS.map((_, i) => i);
  return (hasHeader ? rows.slice(1) : rows).map((r) => blankRow(Object.fromEntries(BATCH_COLUMNS.map((c, i) => [c.key, index[i] >= 0 ? cellValue(c, r[index[i]]) : '']))));
}

/* ---------- the template ---------- */

// "{Product}-batch-deals-template.xls / .csv": the columns plus one sample row
export function downloadTemplate(kind, { name, prefix, counterparty, today }) {
  const sample = [`${prefix}${today.slice(0, 4)}/0000001`, counterparty, name, 'NGN', 100000000, 98500000, today, today];
  const columns = BATCH_COLUMNS.map((c, i) => ({ header: c.header, value: (r) => r[i] }));
  const file = `${name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '')}-batch-deals-template`;
  if (kind === 'csv') downloadCsv(`${file}.csv`, columns, [sample]);
  else downloadExcel(`${file}.xls`, columns, [sample]);
}
