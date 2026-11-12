const LOCALES = { NGN: 'en-NG', USD: 'en-US' };

export const formatMoney = (amount, currency = 'NGN') =>
  new Intl.NumberFormat(LOCALES[currency], { style: 'currency', currency }).format(amount);

export const formatCompactMoney = (amount, currency = 'NGN') =>
  new Intl.NumberFormat(LOCALES[currency], {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(amount);

export const formatDate = (isoDate) =>
  new Date(`${isoDate}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

export const formatDateTime = (iso) => {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
  return `${date} · ${time}`;
};

export const formatBusinessDate = (date = new Date()) =>
  date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export const initials = (name) =>
  name
    .split(/[\s.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

// "01 Jan 2020" from an ISO date (yyyy-mm-dd)
export const formatDay = (isoDate) => formatBusinessDate(new Date(`${isoDate}T00:00:00`));

// a Date as YYYY-MM-DD on the user's own calendar (toISOString would give the UTC day, a day off near midnight)
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const todayIso = () => isoDay();

const DAY_MS = 24 * 60 * 60 * 1000;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Rough duration in the largest sensible unit: "3 days", "4 months", "2 years"
const span = (days) => {
  if (days < 31) return plural(days, 'day');
  const months = Math.floor(days / 30.4);
  return months < 12 ? plural(months, 'month') : plural(Math.floor(months / 12), 'year');
};

// "In effect for 6 years" / "Starts in 5 days" / "In effect from today"
export function effectiveNote(isoDate) {
  const days = Math.round((new Date(`${isoDate}T00:00:00`) - new Date().setHours(0, 0, 0, 0)) / DAY_MS);
  if (days > 0) return `Starts in ${span(days)}`;
  return days === 0 ? 'In effect from today' : `In effect for ${span(-days)}`;
}

// "Updated today" / "Updated 2 years ago"
export function timeAgo(iso) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS);
  return days <= 0 ? 'today' : `${span(days)} ago`;
}
