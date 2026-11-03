/*
 * Password rules from Policies, checked whenever a password is set, and a generator for one-time temporary
 * passwords that satisfy them. Passwords are never stored or shown in clear: the prototype keeps an opaque
 * stand-in hash. TODO(backend): real hashing and comparison on the server; password history check.
 */

const DIGITS = '23456789';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const SPECIAL = '!@#$%^&*?-_+=';

// the longest run like "abc", "321" or "aaa"
function longestSequence(pw) {
  let best = pw.length ? 1 : 0;
  let up = 1;
  let down = 1;
  let same = 1;
  for (let i = 1; i < pw.length; i += 1) {
    const d = pw.charCodeAt(i) - pw.charCodeAt(i - 1);
    up = d === 1 ? up + 1 : 1;
    down = d === -1 ? down + 1 : 1;
    same = d === 0 ? same + 1 : 1;
    best = Math.max(best, up, down, same);
  }
  return best;
}

const mostOccurrences = (pw) => Math.max(0, ...Object.values([...pw].reduce((m, c) => ({ ...m, [c]: (m[c] ?? 0) + 1 }), {})));

// → list of unmet rules (empty when the password is acceptable)
export function passwordProblems(pw, p) {
  const out = [];
  const count = (re) => (pw.match(re) ?? []).length;
  if (pw.length < p.pwSize) out.push(`at least ${p.pwSize} characters`);
  if (count(/\d/g) < p.pwNumeric) out.push(`${p.pwNumeric} number${p.pwNumeric === 1 ? '' : 's'}`);
  if (count(/[A-Z]/g) < p.pwUpper) out.push(`${p.pwUpper} capital letter${p.pwUpper === 1 ? '' : 's'}`);
  if (count(/[a-z]/g) < p.pwLower) out.push(`${p.pwLower} lower-case letter${p.pwLower === 1 ? '' : 's'}`);
  if (count(/[^A-Za-z0-9]/g) < p.pwSpecial) out.push(`${p.pwSpecial} special character${p.pwSpecial === 1 ? '' : 's'}`);
  if (p.pwMaxSequence > 0 && longestSequence(pw) > p.pwMaxSequence) out.push(`no run like “abc” or “aaa” longer than ${p.pwMaxSequence}`);
  if (p.pwMaxOccurrences > 0 && mostOccurrences(pw) > p.pwMaxOccurrences) out.push(`no character more than ${p.pwMaxOccurrences} time${p.pwMaxOccurrences === 1 ? '' : 's'}`);
  return out;
}

export const describePasswordRules = (p) => {
  const parts = [`${p.pwSize}+ characters`];
  if (p.pwNumeric) parts.push(`${p.pwNumeric} number`);
  if (p.pwUpper) parts.push(`${p.pwUpper} capital`);
  if (p.pwLower) parts.push(`${p.pwLower} lower-case`);
  if (p.pwSpecial) parts.push(`${p.pwSpecial} special`);
  return parts.join(' · ');
};

const pick = (set) => set[Math.floor(Math.random() * set.length)];

// A one-time temporary password that satisfies the rules (retries until it does)
export function generateTempPassword(p) {
  const length = Math.max(p.pwSize, p.pwNumeric + p.pwUpper + p.pwLower + p.pwSpecial, 12);
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const chars = [
      ...Array.from({ length: p.pwNumeric }, () => pick(DIGITS)),
      ...Array.from({ length: p.pwUpper }, () => pick(UPPER)),
      ...Array.from({ length: p.pwLower }, () => pick(LOWER)),
      ...Array.from({ length: p.pwSpecial }, () => pick(SPECIAL)),
    ];
    const all = DIGITS + UPPER + LOWER + SPECIAL;
    while (chars.length < length) chars.push(pick(all));
    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    const pw = chars.join('');
    if (passwordProblems(pw, p).length === 0) return pw;
  }
  throw new Error('Could not generate a password that meets the policy');
}

// Opaque stand-in for a server-side hash — never reversible, never displayed
export const hashPassword = (pw) => `h$${btoa(unescape(encodeURIComponent(pw))).split('').reverse().join('').slice(0, 24)}`;
