import { currencyFlagCode, findCurrency, isoCurrency } from '../data/currencies.js';
import { findCountry } from '../data/countries.js';

/*
 * The flag an option shows (16 Dec 2026): any dropdown whose options are currencies or countries shows each one's flag.
 * The option's value (or a leading "USD — " / "NG — " in its label) is checked against the currency and country lists:
 * a currency shows its issuing country's flag (the euro the EU's), a country its own. Anything else has none.
 */
const codeOf = (o) => {
  const v = String(o?.value ?? '');
  if (/^[A-Z]{2,3}$/.test(v)) return v;
  const m = typeof o?.label === 'string' ? o.label.match(/^([A-Z]{2,3})\s*[—–-]\s/) : null;
  return m ? m[1] : null;
};

export function flagFor(o) {
  if (o?.flag !== undefined) return o.flag;
  const c = codeOf(o);
  if (!c) return null;
  if (c.length === 3) {
    const cur = findCurrency(c) ?? isoCurrency(c);
    return cur ? currencyFlagCode(cur) ?? null : null;
  }
  return findCountry(c) ? c : null;
}
