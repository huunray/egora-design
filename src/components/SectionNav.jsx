import { useEffect, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  BadgeCheck,
  BookOpen,
  Calculator,
  CalendarDays,
  CalendarRange,
  CircleCheck,
  Clock,
  Contact,
  FileText,
  GitCompare,
  HandCoins,
  History,
  Info,
  Landmark,
  Link2,
  MapPin,
  Merge,
  Network,
  Phone,
  Ruler,
  Scroll,
  ShieldAlert,
  Star,
  Tag,
  Tags,
  Type,
  Wallet,
} from 'lucide-react';
import Tabs from './Tabs.jsx';
import './SectionNav.css';

// Top of the page below the sticky top bar + this bar + a little air
const SCROLL_LINE = 136;

// A section's label is the only thing we know about it (it's either discovered from the page's own
// card titles, or named by the caller) — this maps that text to a minimal icon for the tab. Ordered
// most-specific first, since several labels share a word (e.g. "account") with different meanings.
const ICON_RULES = [
  [/check balance/i, CircleCheck],
  [/settle|settlement/i, HandCoins],
  [/ownership|accounting/i, Calculator],
  [/valuation|cut-off|trading hours/i, Clock],
  [/book details/i, BookOpen],
  [/attribute|additional information/i, Tags],
  [/contact/i, Contact],
  [/address/i, MapPin],
  [/communication/i, Phone],
  [/effective period/i, CalendarRange],
  [/linked/i, Link2],
  [/holiday|dates/i, CalendarDays],
  [/before and after/i, GitCompare],
  [/change details|audit/i, History],
  [/legal agreement/i, Scroll],
  [/rating/i, Star],
  [/ssi/i, Landmark],
  [/netting/i, Merge],
  [/relation/i, Network],
  [/registration/i, BadgeCheck],
  [/quotation/i, ArrowRightLeft],
  [/risk/i, ShieldAlert],
  [/classification/i, Tag],
  [/precision/i, Ruler],
  [/account/i, Wallet],
  [/^name$/i, Type],
  [/details/i, FileText],
];
const iconFor = (label) => (ICON_RULES.find(([re]) => re.test(label)) ?? [null, Info])[1];

/**
 * Sticky tab bar that only guides: clicking a tab scrolls to that section, and the active tab follows the scroll.
 * - On a details page it finds the page's section cards itself (the cards in the main column).
 * - On a form pass `items` ([{ id, label, count? }]) naming section elements by id, with variant="form".
 * Hidden when there is only one section.
 */
export default function SectionNav({ items: given, variant = 'page', label = 'Sections' }) {
  const ref = useRef(null);
  const [found, setFound] = useState([]);
  const [active, setActive] = useState(null);
  const items = given ?? found;
  const key = items.map((i) => i.id).join('|');

  // details pages: pick up every titled card in the main column (and full-width cards below it)
  useEffect(() => {
    if (given) return;
    const root = ref.current?.closest('.detail-body');
    if (!root) return;
    const cards = root.querySelectorAll(':scope > .panel, :scope > .detail-cols > .detail-cols__main > .panel');
    const next = [...cards]
      .map((el, i) => {
        const text = el.querySelector('.detail-section__head h2, .panel__title')?.textContent?.trim();
        if (!text) return null;
        el.id ||= `section-${i}`;
        el.classList.add('is-section');
        return { id: el.id, label: text };
      })
      .filter(Boolean);
    setFound((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  });

  // the active tab is the last section whose top has passed the line under the sticky bars
  useEffect(() => {
    if (!items.length) return undefined;
    const update = () => {
      let current = items[0].id;
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top - SCROLL_LINE <= 8) current = it.id;
      }
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom && window.scrollY > 0) current = items[items.length - 1].id;
      setActive(current);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const go = (id) => {
    setActive(id);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  if (items.length < 2) return <span ref={ref} hidden />;

  return (
    <nav ref={ref} className={`section-nav section-nav--${variant}`} aria-label={label}>
      <Tabs label={label} value={active} onChange={go} tabs={items.map((i) => ({ value: i.id, label: i.label, count: i.count, error: i.error, icon: iconFor(i.label) }))} />
    </nav>
  );
}
