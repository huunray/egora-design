// Configuration Summary: what must be done before a product can be submitted
import { configOf, day, signedOff, simPassed, stampsOf } from './core.js';

// → [{ id, state, text, sign? }]; `sign` names the function whose sign-off is still open
export function readinessOf(def, rec) {
  const v = configOf(rec);
  const st = stampsOf(rec);
  const refs = def.refs(v);
  const bad = refs.filter((r) => r.status !== 'Active');
  const sim = simPassed(rec);
  return [
    ...(bad.length ? bad.map((r) => ({ id: r.name, state: 'fail', text: `${r.name}: ${String(r.status).toLowerCase()}` })) : [{ id: 'refs', state: 'done', text: 'All reference records active' }]),
    { id: 'sim', state: sim ? 'done' : 'open', text: sim ? `Simulation run and passed: ${day(st.sim.at)}, by ${st.sim.by}` : 'Simulation not yet run and passed for this configuration' },
    ...def.signs(v).map((fn) => (signedOff(rec, fn) ? { id: `sign-${fn}`, state: 'done', text: `${fn} sign-off: ${st.signoffs[fn].by}` } : { id: `sign-${fn}`, state: 'open', text: `${fn} sign-off pending`, sign: fn })),
    ...(def.readiness?.(v, rec) ?? []).map((x) => ({ id: x.text, state: x.ok ? 'done' : 'fail', text: x.text })),
  ];
}
// why Submit is disabled, or null
export function submitBlock(def, rec) {
  if (rec.pending) return 'A change is waiting for approval';
  if (rec.status === 'Inactive') return 'The product is inactive';
  if (rec.status === 'Active' && !rec.change) return 'There are no changes to submit';
  const open = readinessOf(def, rec).filter((x) => x.state !== 'done');
  return open.length ? `${open[0].text}${open.length > 1 ? `, and ${open.length - 1} more` : ''} (${def.submitCode})` : null;
}
