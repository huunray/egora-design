// Notifications: its sidebar entries (NOTIFICATIONS.md, 30 Nov 2026). Set-up follows its real order: a type, its wording, the look.
// Approvals are not on the menu: they reach the checker through Home › My Work and open /notifications/approvals/:id.
import { CalendarClock, FileText, Gauge, LayoutTemplate, Megaphone, MessageSquarePlus, Palette, ScrollText, Tags } from 'lucide-react';
import { NOTIFY_BASE } from '../data/notifications/config.js';

export const NOTIFY_SECTIONS = [
  { seg: 'overview', label: 'Overview', icon: Gauge },
  { seg: 'log', label: 'Message Log', icon: ScrollText },
  { seg: 'adhoc', label: 'Adhoc Messages', icon: MessageSquarePlus, singular: 'Adhoc Message' },
  { seg: 'campaigns', label: 'Campaigns', icon: Megaphone, singular: 'Campaign' },
  { seg: 'schedules', label: 'Schedules and Reminders', icon: CalendarClock, singular: 'Schedule' },
  { seg: 'types', label: 'Types', icon: Tags, singular: 'Notification Type' },
  { seg: 'templates', label: 'Templates', icon: LayoutTemplate, singular: 'Template' },
  { seg: 'non-product', label: 'Non-Product Templates', icon: FileText, singular: 'Non-Product Template' },
  { seg: 'branding', label: 'Branding', icon: Palette },
].map((s) => ({ ...s, to: `${NOTIFY_BASE}/${s.seg}` }));

export const notifySectionAt = (pathname) => {
  if (!pathname.startsWith(`${NOTIFY_BASE}/`)) return null;
  const seg = pathname.slice(NOTIFY_BASE.length + 1).split('/')[0];
  return NOTIFY_SECTIONS.find((s) => s.seg === seg) ?? (seg === 'approvals' ? { seg, label: 'Approvals', to: '/home' } : null);
};
