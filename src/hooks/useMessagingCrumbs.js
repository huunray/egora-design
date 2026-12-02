import { useLocation } from 'react-router-dom';
import { MESSAGING_BASE, MESSAGING_HOME, MESSAGING_START, messagingSectionAt } from '../config/messaging.js';
import { findGpiPayment, useGpiPayments } from '../data/messaging/gpi.js';
import { findIncoming, useIncoming } from '../data/messaging/incoming.js';
import { findOutgoing, useOutgoing } from '../data/messaging/outgoing.js';
import { findProductMap, useProductMaps } from '../data/messaging/productMap.js';
import { recordLabel, useFrameworkStores } from '../data/messaging/recordLabels.js';

/**
 * Breadcrumbs for Messaging pages (spec §2), e.g. Home › Messaging › Outgoing Messages ›
 * MT300 (EG26112486950). Returns null outside Messaging.
 */
export default function useMessagingCrumbs() {
  const { pathname } = useLocation();
  // record names follow the stores
  useGpiPayments();
  useIncoming();
  useOutgoing();
  useProductMaps();
  useFrameworkStores();
  if (!pathname.startsWith(MESSAGING_BASE)) return null;

  const home = { label: 'Home', to: '/home' };
  if (pathname === MESSAGING_HOME || pathname === MESSAGING_BASE) return [home, { label: 'Messaging' }];
  const trail = [home, { label: 'Messaging', to: MESSAGING_START }];
  const section = messagingSectionAt(pathname);
  if (!section) return [...trail, { label: 'Not found' }];
  const rest = pathname.slice(section.to.length + 1).split('/').filter(Boolean).map(decodeURIComponent);
  if (!rest.length) return [...trail, { label: section.label }];
  const list = { label: section.label, to: section.to };
  const msgLabel = (m) => (m ? `${m.messageType} (${m.reference})` : 'Not found');
  let record;
  if (section.seg === 'gpi-tracker') record = findGpiPayment(rest[0])?.ourReference ?? 'Not found';
  else if (section.seg === 'product-map') record = rest[0] === 'new' ? 'New Product Map' : findProductMap(rest[0]) ? 'Edit Product Map' : 'Not found';
  else if (section.seg === 'incoming') record = msgLabel(findIncoming(rest[0]));
  else if (['exceptions', 'setup', 'senders', 'templates', 'approvals'].includes(section.seg)) record = rest[0] === 'new' ? `New ${section.singular}` : recordLabel(section.seg, rest[0]);
  else if (rest[0] === 'new') record = 'New Outgoing Message';
  else {
    const m = findOutgoing(rest[0]);
    if (rest[1] === 'edit') return [...trail, list, { label: msgLabel(m), to: `${section.to}/${rest[0]}` }, { label: 'Edit' }];
    record = msgLabel(m);
  }
  return [...trail, list, { label: record }];
}
