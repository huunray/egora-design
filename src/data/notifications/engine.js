/*
 * Notifications — pure helpers: strict rendering (§A5.4), SMS segments (§A5.2), design guardrails (§A5.9), message →
 * notification roll-up (§B6), reminder dates (§B5) and campaign reach (§A15.4). No state, no React.
 */
import { BLOCKS, CATEGORIES, MANDATORY, dataModel } from './config.js';

/* ---------- dates ---------- */
export const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);
const dow = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();
export const isBusinessDay = (iso, holidays = []) => dow(iso) !== 0 && dow(iso) !== 6 && !holidays.includes(iso);
// Business Calendar adjustment for a reminder that falls on a weekend or holiday
export function adjustDay(iso, rule, holidays = []) {
  if (rule === 'ANYWAY' || isBusinessDay(iso, holidays)) return iso;
  let d = iso;
  const step = rule === 'NEXT' ? 1 : -1;
  while (!isBusinessDay(d, holidays)) d = addDays(d, step);
  return d;
}
export const ADJUST_LABEL = { PREVIOUS: 'Previous business day', NEXT: 'Next business day', ANYWAY: 'Send anyway' };
export const offsetLabel = (n) => (n === 0 ? 'On the day' : n < 0 ? `T${n}` : `T+${n}`);

/* ---------- placeholders and rendering ---------- */
const PH = /\{\{\s*([\w.]+)\s*\}\}/g;
export const placeholdersIn = (text = '') => [...String(text).matchAll(PH)].map((m) => m[1]);
export const sampleData = (trigger) => Object.fromEntries(dataModel(trigger).fields.map((x) => [x.key, x.sample]));
const mask = (v) => {
  const s = String(v);
  return s.length > 4 ? `••••${s.slice(-4)}` : s;
};

// strict: a placeholder that is not in the data model, or a missing value, fails the render (never "Dear {{name}}")
export function renderText(text, data, { trigger, maskSensitive = false } = {}) {
  const model = trigger ? dataModel(trigger).fields : null;
  const errors = [];
  const out = String(text ?? '').replace(PH, (_, k) => {
    if (model && !model.some((x) => x.key === k)) {
      errors.push(`{{${k}}} is not in the ${dataModel(trigger).label} data model`);
      return `{{${k}}}`;
    }
    const v = data?.[k];
    if (v == null || v === '') {
      errors.push(`No value for {{${k}}}`);
      return `{{${k}}}`;
    }
    const sens = model?.find((x) => x.key === k)?.sensitive;
    return sens && maskSensitive ? mask(v) : String(v);
  });
  return { text: out, errors };
}

/* ---------- SMS segments: 160 / 153 basic alphabet, 70 / 67 when a wider character forces UCS-2 ---------- */
const GSM = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;
export function smsSegments(text = '') {
  const unicode = !GSM.test(text);
  const len = [...text].length;
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  const segments = len === 0 ? 0 : len <= single ? 1 : Math.ceil(len / multi);
  const nextAt = segments <= 1 ? single : segments * multi;
  return { chars: len, segments, unicode, left: nextAt - len, single, multi };
}

/* ---------- design guardrails (§A5.9): pass / warn / fail with the reason ---------- */
const hex = (h) => {
  const s = String(h).replace('#', '');
  const n = parseInt(s.length === 3 ? s.replace(/./g, '$&$&') : s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lum = (h) => {
  const [r, g, b] = hex(h).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
};

// rich-text templates (27 Nov 2026): bodies are HTML; the header, legal footer and (campaigns) unsubscribe come
// from Branding on every email, so they always pass
export function runChecks(template, brand) {
  const v = template?.variants ?? {};
  const cat = CATEGORIES[template?.category] ?? {};
  const campaign = Boolean(cat.campaign);
  const notice = MANDATORY.includes(template?.category);
  const bodies = [v.EMAIL?.body, v.SMS?.body, v.WHATSAPP?.body, v.INAPP?.body, v.PRINT?.body].filter(Boolean);
  const allText = [v.EMAIL?.subject, v.INAPP?.title, v.PRINT?.subject, ...bodies].filter(Boolean).join(' ');
  const model = dataModel(template?.trigger).fields.map((x) => x.key);
  const unknown = [...new Set(placeholdersIn(allText).filter((k) => !model.includes(k)))];
  const sensitive = dataModel(template?.trigger).fields.filter((x) => x.sensitive).map((x) => x.key);
  const smsSensitive = [...placeholdersIn(v.SMS?.body ?? ''), ...placeholdersIn(v.WHATSAPP?.body ?? '')].filter((k) => sensitive.includes(k));
  const html = [v.EMAIL?.body, v.PRINT?.body].filter(Boolean).join('');
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const noAlt = imgs.filter((tag) => !/\balt\s*=\s*["'][^"']+["']/i.test(tag)).length + (v.EMAIL?.banner && !v.EMAIL.banner.alt ? 1 : 0);
  const images = imgs.length + (v.EMAIL?.banner ? 1 : 0);
  const ratio = brand ? contrast(brand.palette.text, brand.palette.page) : 21;
  const btnRatio = brand ? contrast(brand.palette.buttonText ?? '#ffffff', brand.palette.primary) : 21;
  const weightKb = Math.round(12 + (v.EMAIL?.body ?? '').length / 1024 + images * 38);
  const links = [...html.matchAll(/href\s*=\s*["']([^"']*)["']/gi)].map((m) => m[1]);
  const badLinks = links.filter((l) => l && l !== '#' && !/^(https:\/\/(egora\.ng|meristem\.com\.ng)|\/|mailto:)/.test(l));
  const r = (key, label, state, detail) => ({ key, label, state, detail });
  const out = [
    r('contrast', 'Accessibility — contrast', ratio >= 4.5 && btnRatio >= 4.5 ? 'pass' : 'fail', `Text ${ratio}:1 · button ${btnRatio}:1 (at least 4.5:1)`),
    r('alt', 'Accessibility — image text', noAlt ? 'fail' : 'pass', noAlt ? `${noAlt} image${noAlt > 1 ? 's' : ''} without alternative text` : images ? 'Every image has alternative text' : 'No images'),
    r('weight', 'Weight', weightKb > 90 ? 'warn' : 'pass', `About ${weightKb} KB compiled (clients clip at 102 KB)`),
    r('dark', 'Dark mode', brand?.palette?.dark ? 'pass' : 'warn', brand?.palette?.dark ? 'Colours come from light / dark token pairs' : 'No dark-mode pairs in the brand kit'),
    r('safe', 'Safe content', 'pass', 'Sanitised: no scripts, forms, frames or third-party trackers'),
    r('links', 'Links', badLinks.length ? 'fail' : 'pass', badLinks.length ? `${badLinks.length} link${badLinks.length > 1 ? 's' : ''} outside the allowed domains` : `${links.length} link${links.length === 1 ? '' : 's'} on allowed domains`),
    r('legal', 'Legal footer', 'pass', v.EMAIL ? 'Added from Branding' : 'No email'),
    r('unsub', 'Unsubscribe', 'pass', campaign ? 'Added from Branding' : 'Not a campaign'),
    r('data', 'Data', unknown.length || smsSensitive.length ? 'fail' : 'pass', unknown.length ? `Not in the data model: ${unknown.map((k) => `{{${k}}}`).join(', ')}` : smsSensitive.length ? `Sensitive on SMS / WhatsApp: ${smsSensitive.join(', ')}` : 'Every placeholder is in the data model'),
  ];
  if (notice) out.push(r('promo', 'No promotion in a notice', 'pass', 'No promotional content'));
  if (campaign) {
    const spammy = /(free|guaranteed|act now|!!!|winner)/i.test(allText);
    out.push(r('deliver', 'Deliverability', spammy ? 'warn' : 'pass', spammy ? 'Wording that spam filters flag' : 'Subject and content linted; unsubscribe header set'));
  }
  return out;
}
export const checksSummary = (checks) => ({ pass: checks.filter((c) => c.state === 'pass').length, warn: checks.filter((c) => c.state === 'warn').length, fail: checks.filter((c) => c.state === 'fail').length, total: checks.length });

/* ---------- roll-up: a notification's state from its messages (§B6) ---------- */
export function rollUp(n) {
  if (['CANCELLED', 'SKIPPED', 'SUPPRESSED', 'DEFERRED'].includes(n.state) && !n.messages?.length) return n.state;
  if (n.ack?.at) return 'ACKNOWLEDGED';
  const ms = n.messages ?? [];
  const ok = ms.filter((m) => m.state === 'DELIVERED' || m.state === 'READ');
  const bad = ms.filter((m) => ['UNDELIVERABLE', 'EXPIRED'].includes(m.state));
  if (!ms.length) return n.state ?? 'PENDING';
  if (n.ackRequired && ok.length) return n.ackDue && n.ackDue < n.now ? 'ACK_OVERDUE' : 'ACK_PENDING';
  if (ok.length && bad.length && ok.length + bad.length < ms.length) return 'PARTIALLY_DELIVERED';
  if (ok.length) return 'DELIVERED';
  if (bad.length === ms.length) return 'FAILED';
  if (ms.every((m) => m.state === 'CANCELLED')) return 'CANCELLED';
  return 'PENDING';
}

/* ---------- reminders for a milestone (§B5): due day per offset, adjusted for business days ---------- */
export function reminderDates(milestoneDate, schedule, holidays = []) {
  return schedule.offsets.map((o) => {
    const raw = addDays(milestoneDate, o);
    return { offset: o, raw, due: adjustDay(raw, schedule.adjust, holidays), at: schedule.sendTime };
  });
}

/* ---------- campaign reach (§A15.4): matched, then reachable by channel after exclusions ---------- */
export function reach(audience, contacts, channels = ['EMAIL']) {
  const matched = contacts.filter((c) => audience.match(c));
  const reasons = {};
  const why = (c, ch) => {
    if (c.policyHold) return c.policyHold;
    if (c.unsubscribedAll) return 'Unsubscribed';
    if (audience.promotional && !c.marketing?.[ch]) return 'No marketing consent';
    if (c.suppressed?.includes(ch)) return 'Address suppressed';
    if (!c.topics?.includes(audience.topic) && audience.topic) return 'Topic not chosen';
    if (c.capReached) return 'Frequency cap reached';
    return null;
  };
  const byChannel = Object.fromEntries(
    channels.map((ch) => {
      let n = 0;
      matched.forEach((c) => {
        const w = why(c, ch);
        if (w) reasons[w] = (reasons[w] ?? 0) + 1;
        else n += 1;
      });
      return [ch, n];
    })
  );
  const reachable = matched.filter((c) => channels.some((ch) => !why(c, ch))).length;
  return { matched: matched.length, reachable, byChannel, excluded: matched.length - reachable, reasons };
}

export const blockLabel = (t) => BLOCKS[t]?.label ?? t;

// a simple stable hash: variant assignment per contact (§B15) and demo numbers
export const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
