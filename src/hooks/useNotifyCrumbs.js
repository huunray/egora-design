import { useLocation } from 'react-router-dom';
import { notifySectionAt } from '../config/notifications.js';
import { NOTIFY_BASE } from '../data/notifications/config.js';
import { findApproval, findCampaign, findNonProduct, findTemplate, findType, useNotify } from '../data/notifications/store.js';

// Home › Notifications › <screen> › <record>. Returns null outside the module.
export default function useNotifyCrumbs() {
  const { pathname } = useLocation();
  useNotify();
  const section = notifySectionAt(pathname);
  if (!section) return null;
  const home = { label: 'Home', to: '/home' };
  const mod = { label: 'Notifications', to: `${NOTIFY_BASE}/overview` };
  const rest = pathname.slice(`${NOTIFY_BASE}/${section.seg}`.length + 1).split('/').filter(Boolean).map(decodeURIComponent);
  if (!rest.length) return [home, mod, { label: section.label }];
  const list = { label: section.label, to: section.to };
  const id = rest[0];
  if (section.seg === 'approvals') return [home, { label: 'My Work', to: '/home' }, { label: findApproval(id) ? `Request ${id}` : 'Not found' }];
  if (id === 'new') return [home, mod, list, { label: `New ${section.singular ?? ''}`.trim() }];
  const name =
    section.seg === 'templates' ? findTemplate(id)?.name : section.seg === 'types' ? findType(id)?.code : section.seg === 'branding' ? { email: 'Edit Email', print: 'Edit Print', sms: 'Edit SMS' }[id] : section.seg === 'campaigns' ? findCampaign(id)?.name : section.seg === 'non-product' ? findNonProduct(id)?.templateType : id;
  if (section.seg === 'campaigns' && rest[1] === 'edit') return [home, mod, list, { label: name ?? 'Not found', to: `${section.to}/${id}` }, { label: 'Edit' }];
  return [home, mod, list, { label: name ?? 'Not found' }];
}
