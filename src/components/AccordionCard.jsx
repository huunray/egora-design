import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import './AccordionCard.css';

/**
 * A card that opens and closes: the title (no icon tile since 14 Dec 2026; `icon`/`tone` are accepted and ignored), a short summary of what's inside (`meta`, shown
 * while closed too), optional header `actions` (they don't toggle), and a chevron. Click the header to toggle.
 */
// eslint-disable-next-line no-unused-vars
export default function AccordionCard({ icon, tone, title, meta, actions, defaultOpen = false, fixed = false, children, className = '' }) {
  const [state, setOpen] = useState(defaultOpen);
  const open = fixed || state; // fixed: the only card on its page stays open, no chevron
  const Head = fixed ? 'div' : 'button';
  const bodyId = useId();
  return (
    <section className={`acc-card${open ? ' is-open' : ''} ${className}`}>
      <header className="acc-card__head">
        <Head {...(fixed ? {} : { type: 'button', 'aria-expanded': open, 'aria-controls': bodyId, onClick: () => setOpen((o) => !o) })} className={`acc-card__toggle${fixed ? ' is-fixed' : ''}`}>
          <span className="acc-card__title">
            <b>{title}</b>
            {meta && <small>{meta}</small>}
          </span>
          {!fixed && <ChevronDown className="acc-card__chev" size={18} strokeWidth={1.8} />}
        </Head>
        {actions && <div className="acc-card__actions">{actions}</div>}
      </header>
      <div id={bodyId} className="acc-card__body" role="region" aria-label={title}>
        <div className="acc-card__inner">{children}</div>
      </div>
    </section>
  );
}
