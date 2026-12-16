/*
 * Every chip in Egora reads in sentence case ("Pending approval", "Open"), never in capitals (14 Dec 2026).
 * A label written all in capitals (a raw code such as PENDING or RATE_SOURCE_DOWN) is turned into words here;
 * acronyms (GL, FX, EOD, SWIFT, ACK…) and words with digits (T1, MT103) keep their capitals. Anything else is left as is.
 */
const KEEP = new Set(['ACK', 'NAK', 'GL', 'FX', 'EOD', 'SOD', 'KYC', 'SSI', 'SSIS', 'SWIFT', 'ISO', 'API', 'ID', 'OK', 'MM', 'NDF', 'IRS', 'CBN', 'DMO', 'SDF', 'SLF', 'OMO', 'NTB', 'FGN', 'USD', 'NGN', 'EUR', 'GBP', 'JPY', 'CHF', 'ZAR', 'GHS', 'KES', 'SMS', 'PPA', 'MDG', 'BRD', 'GPI', 'UETR', 'IBAN', 'BIC', 'PDF', 'CSV', 'IFRS', 'GAAP', 'PNL', 'P&L', 'VAT', 'WHT', 'TB', 'AI', 'UTC', 'WAT', 'NIBOR', 'NIBOR:1M', 'SOFR', 'LIBOR']);

export function chipCase(text) {
  if (typeof text !== 'string' || /[a-z]/.test(text) || !/[A-Z]{2}/.test(text)) return text;
  const words = text.replace(/_/g, ' ').trim().split(/\s+/);
  return words
    .map((w, i) => {
      if (KEEP.has(w) || /\d/.test(w)) return w;
      const low = w.toLowerCase();
      return i === 0 ? low.charAt(0).toUpperCase() + low.slice(1) : low;
    })
    .join(' ');
}

// the same for chip children: only plain strings change
export const chipText = (c) => (typeof c === 'string' ? chipCase(c) : Array.isArray(c) ? c.map(chipText) : c);
