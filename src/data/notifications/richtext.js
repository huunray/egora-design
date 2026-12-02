/*
 * Notifications — rich text (27 Nov 2026). Every message body is HTML written in the rich text editor; placeholders
 * stay as {{key}} text inside it. Pure string helpers (no DOM), so seeds, checks and previews share them.
 */

export const PH = /\{\{\s*([\w.]+)\s*\}\}/g;
export const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const unesc = (s) =>
  String(s ?? '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

// plain text (one paragraph per line, blank line between paragraphs) → editor HTML
export const textToHtml = (text = '') =>
  String(text)
    .split(/\n{2,}/)
    .filter((p) => p.trim())
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

// editor HTML → plain text: SMS bodies, character counts, search and the version compare
export function htmlToText(html = '') {
  return unesc(
    String(html)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<\/(p|div|h[1-6]|li|tr|blockquote)>/gi, '\n')
      .replace(/<\/t[hd]>/gi, ' ')
      .replace(/<hr[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
export const isBlank = (html) => !htmlToText(html).trim();

// only what the editor can make survives: no scripts, frames, forms, event handlers or javascript: links
export const sanitizeHtml = (html = '') =>
  String(html)
    .replace(/<(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta)[\s\S]*?(<\/\1>|\/?>)/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');

/**
 * Fill the {{placeholders}} in a body with values (escaped). missing: how an unknown or empty one shows —
 * the raw {{key}} in a red mark, so a preview never hides a gap. mask(key) → true masks a sensitive value.
 */
export function fillHtml(html = '', data = {}, { mask } = {}) {
  return sanitizeHtml(html).replace(PH, (_, k) => {
    const v = data?.[k];
    if (v == null || v === '') return `<mark class="ntf-miss">{{${esc(k)}}}</mark>`;
    const s = String(v);
    return esc(mask?.(k) && s.length > 4 ? `••••${s.slice(-4)}` : s);
  });
}
export function fillText(text = '', data = {}, { mask } = {}) {
  return String(text).replace(PH, (m, k) => {
    const v = data?.[k];
    if (v == null || v === '') return m;
    const s = String(v);
    return mask?.(k) && s.length > 4 ? `••••${s.slice(-4)}` : s;
  });
}

/* ---------- seed conversion: the old block designs and plain texts become rich text ---------- */
const P = (t) => textToHtml(t);
export function blocksToHtml(blocks = []) {
  let banner = null;
  const out = [];
  blocks.forEach((b) => {
    switch (b.type) {
      case 'image':
        if (!banner && b.src) banner = { src: b.src, alt: b.alt ?? '' };
        break;
      case 'hero':
        if (!banner && b.src) banner = { src: b.src, alt: b.alt ?? '' };
        if (b.headline) out.push(`<h2>${esc(b.headline)}</h2>`);
        if (b.text) out.push(P(b.text));
        break;
      case 'heading':
        out.push(`<h2>${esc(b.text)}</h2>`);
        break;
      case 'text':
      case 'conditional':
        out.push(P(b.text ?? ''));
        break;
      case 'button':
        out.push(`<p><a href="${esc(b.link ?? '#')}">${esc(b.label)}</a></p>`);
        break;
      case 'details':
        out.push(`<table><tbody>${(b.rows ?? []).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`);
        break;
      case 'table':
        out.push(`<table><thead><tr>${(b.columns ?? []).map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${(b.rows ?? []).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
        break;
      case 'callout':
        out.push(`<blockquote>${esc(b.text)}</blockquote>`);
        break;
      case 'timeline':
        out.push(`<p>${(b.steps ?? []).map((s, i) => (i === b.at ? `<b>${esc(s)}</b>` : esc(s))).join(' → ')}</p>`);
        break;
      case 'columns':
        (b.cols ?? []).forEach((c) => out.push(P(c)));
        break;
      case 'divider':
        out.push('<hr>');
        break;
      case 'signature':
        out.push(`<p>Regards,<br>${esc(b.text ?? '').replace(/\n/g, '<br>')}</p>`);
        break;
      default:
        // header, legal and unsubscribe come from Branding on every email
        break;
    }
  });
  return { html: out.join(''), banner };
}

// WhatsApp's numbered {{1}} placeholders and *bold* marks → named placeholders in rich text
const waToHtml = (v) =>
  String(v.body ?? '')
    .replace(/\{\{(\d+)\}\}/g, (_, n) => (v.map?.[n] ? `{{${v.map[n]}}}` : `{{${n}}}`))
    .split(/\n{2,}/)
    .map((p) => `<p>${esc(p).replace(/\*([^*]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</p>`)
    .join('');

/** One template's channel contents in the rich-text shape: EMAIL { subject, body, banner }, SMS { body },
 *  WHATSAPP { body, buttons }, INAPP (Pop-up) { title, body, action }, PRINT { delivery, subject, body }. */
export function toRichVariants(variants = {}, print) {
  const out = {};
  const e = variants.EMAIL;
  if (e) {
    if (e.blocks) {
      const { html, banner } = blocksToHtml(e.blocks);
      out.EMAIL = { subject: e.subject ?? '', body: html, banner };
    } else out.EMAIL = e;
  }
  if (variants.SMS) out.SMS = variants.SMS.body != null ? variants.SMS : { body: P(variants.SMS.text ?? '') };
  if (variants.WHATSAPP) out.WHATSAPP = variants.WHATSAPP.map || !/<p>/.test(variants.WHATSAPP.body ?? '') ? { body: waToHtml(variants.WHATSAPP), buttons: variants.WHATSAPP.buttons ?? [] } : variants.WHATSAPP;
  const pop = variants.INAPP ?? variants.WEB;
  if (pop) out.INAPP = { title: pop.title ?? '', body: /<p>/.test(pop.body ?? '') ? pop.body : P(pop.body ?? ''), action: pop.action };
  if (variants.PRINT) out.PRINT = variants.PRINT;
  else if (print && out.EMAIL) out.PRINT = { delivery: print, subject: out.EMAIL.subject, body: out.EMAIL.body };
  return out;
}
