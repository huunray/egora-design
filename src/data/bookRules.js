import { attachRule, detachRule } from './rulesEngine.js';
import { noteBookChange } from './accounting.js';

/* Business rules attached to an Accounting Book (Rules Engine › Account Rule), logged on the book too. */

export function attachRuleToBook(bookId, { context, code }) {
  const r = attachRule({ code, targetType: 'ACCOUNTING_BOOK', targetId: bookId, context });
  if (r.ok) noteBookChange(bookId, 'Business rule attached', `${code} · ${context}`, { field: 'Attached rules', before: '—', after: `${code} (${context})` });
  return r;
}

export function detachRuleFromBook(attachmentId) {
  const r = detachRule(attachmentId);
  if (r.ok) {
    const a = r.attachment;
    noteBookChange(a.targetId, 'Business rule detached', `${a.code} · ${a.context}`, { field: 'Attached rules', before: `${a.code} (${a.context})`, after: '—' });
  }
  return r;
}
