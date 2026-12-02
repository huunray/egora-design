// Prints a record tab by tab (the same content as its record tabs), with an optional checklist ahead of it.
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const MARK = { done: '✓', open: '!', fail: '✕', na: '–' };

/** → false when the browser blocked the window. blocks: [{ title, items }] printed first (readiness, references). */
export function printOverview({ title, subtitle, status, tabs, blocks = [] }) {
  const w = window.open('', '_blank');
  if (!w) return false;
  const section = (s) =>
    s.columns
      ? `<h3>${esc(s.title)}</h3>${s.rows.length ? `<table><tr>${s.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>${s.rows.map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table>` : '<p>None set.</p>'}`
      : s.fields
        ? `<h3>${esc(s.title)}</h3><dl>${s.fields.map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(typeof x === 'object' ? '' : x)}</dd></div>`).join('')}</dl>`
        : '';
  w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>
body{margin:32px;font-family:'Euclid Circular A',Arial,sans-serif;color:#1b1b1f;font-size:12px}h1{margin:0;font-size:20px}p.sub{margin:4px 0 18px;color:#57575f}h2{margin:22px 0 8px;padding-bottom:5px;border-bottom:2px solid #7547ad;font-size:15px;color:#643a93}h3{margin:14px 0 6px;font-size:12.5px}dl{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:0}dl div{padding:6px 9px;border:1px solid #e6e2ee;border-radius:6px;break-inside:avoid}dt{color:#57575f;font-size:10.5px}dd{margin:1px 0 0;font-weight:600}table{width:100%;border-collapse:collapse}th,td{padding:5px 8px;border:1px solid #e6e2ee;text-align:left}th{background:#f3f2f6}ul{margin:0;padding:0;list-style:none}li{padding:3px 0}</style>
<h1>${esc(title)}</h1><p class="sub">${esc([subtitle, status].filter(Boolean).join(' · '))}</p>
${blocks.map((b) => `<h2>${esc(b.title)}</h2>${b.items ? `<ul>${b.items.map((x) => `<li>${MARK[x.state] ?? ''} ${esc(x.text)}</li>`).join('')}</ul>` : section({ ...b, title: '' })}`).join('')}
${tabs.map((t) => `<h2>${esc(t.label)}</h2>${t.sections.map(section).join('')}`).join('')}`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
  return true;
}
