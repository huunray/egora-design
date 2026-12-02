import { AlertTriangle, BadgeCheck, BatteryFull, BellRing, Camera, CheckCheck, CheckCircle2, ChevronLeft, FileText, HandHelping, Info, MessageCircle, Music2, Phone, Play, Signal, Truck, Wifi, XCircle, Zap } from 'lucide-react';
import StatusPill from './StatusPill.jsx';
import { CATEGORIES, CHANNELS, MESSAGE_STATES, NOTIFICATION_STATES, PRIORITIES, TEMPLATE_STATES, CAMPAIGN_STATES, dataModel } from '../data/notifications/config.js';
import { esc, fillHtml, fillText, htmlToText, isBlank, sanitizeHtml } from '../data/notifications/richtext.js';
import { renderText, sampleData, smsSegments } from '../data/notifications/engine.js';
import './NotifyShared.css';

/*
 * Shared pieces of the Notifications pages: channel chips, the status pills, the checks list and the message preview
 * (an email in the brand kit, an SMS thread, a WhatsApp chat, a pop-up alert and a printed letter — all from rich text),
 * on desktop or mobile, light or dark, images on or off.
 */

export const CH_PASTEL = { EMAIL: 0, SMS: 1, WHATSAPP: 2, INAPP: 3, WEB: 4, PRINT: 5, WEBHOOK: 5 };

export function ChannelChip({ channel, state, small = false, muted = false }) {
  const c = CHANNELS[channel];
  if (!c) return null;
  const Icon = c.icon;
  return (
    <span className={`ntf-ch pastel-${CH_PASTEL[channel]}${small ? ' ntf-ch--sm' : ''}${muted ? ' is-muted' : ''}${state ? ` is-${state.toLowerCase()}` : ''}`} title={state ? `${c.label} — ${MESSAGE_STATES[state]?.label ?? state}` : c.label}>
      <Icon size={small ? 12 : 13} strokeWidth={1.9} />
      {!small && <span>{c.label}</span>}
    </span>
  );
}
export const ChannelChips = ({ channels = [], small = true }) => (
  <span className="ntf-chs">
    {channels.map((ch) => (
      <ChannelChip key={ch} channel={ch} small={small} />
    ))}
  </span>
);

export const CategoryPill = ({ category }) => <StatusPill tone={CATEGORIES[category]?.tone ?? 'slate'} label={CATEGORIES[category]?.label ?? category} />;
export const PriorityPill = ({ priority }) => <StatusPill tone={PRIORITIES[priority]?.tone ?? 'slate'} label={PRIORITIES[priority]?.label ?? priority} />;
export const TemplateStatePill = ({ state }) => <StatusPill tone={TEMPLATE_STATES[state]?.tone ?? 'slate'} label={TEMPLATE_STATES[state]?.label ?? state} />;
export const NotifyStatePill = ({ state }) => <StatusPill tone={NOTIFICATION_STATES[state]?.tone ?? 'slate'} label={NOTIFICATION_STATES[state]?.label ?? state} />;
export const MessageStatePill = ({ state }) => <StatusPill tone={MESSAGE_STATES[state]?.tone ?? 'slate'} label={MESSAGE_STATES[state]?.label ?? state} />;
export const CampaignStatePill = ({ state }) => <StatusPill tone={CAMPAIGN_STATES[state]?.tone ?? 'slate'} label={CAMPAIGN_STATES[state]?.label ?? state} />;

// a text with {{placeholders}} shown as chips (editor) — never typed free-hand
export function PlaceholderText({ text = '' }) {
  const parts = String(text).split(/(\{\{\s*[\w.]+\s*\}\})/g);
  return (
    <span className="ntf-ph-text">
      {parts.map((p, i) => (/^\{\{/.test(p) ? <span key={i} className="ntf-ph">{p.replace(/[{}\s]/g, '')}</span> : <span key={i}>{p}</span>))}
    </span>
  );
}

// design checks (§A5.9) as a compact list: pass green, warn amber, fail red
export function ChecksList({ checks }) {
  return (
    <ul className="ntf-checks">
      {checks.map((c) => (
        <li key={c.key} className={`is-${c.state}`}>
          {c.state === 'pass' ? <CheckCircle2 size={15} strokeWidth={2} /> : c.state === 'warn' ? <AlertTriangle size={15} strokeWidth={2} /> : <XCircle size={15} strokeWidth={2} />}
          <span>
            <b>{c.label}</b>
            <small>{c.detail}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- message preview ---------- */
const R = (text, data, trigger, maskSensitive) => renderText(text, data, { trigger, maskSensitive }).text;
const lines = (t) => String(t).split('\n').map((l, i) => (l ? <p key={i}>{l}</p> : <br key={i} />));

// a picture drawn in the brand colours (a banner of the city and a rising market line) stands in for an uploaded image
function EmailPicture({ alt, tall = false }) {
  return (
    <svg className={`ntf-em__pic${tall ? ' is-tall' : ''}`} viewBox="0 0 600 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label={alt}>
      <defs>
        <linearGradient id="ntf-sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--em-primary, #1f5c3a)' }} />
          <stop offset="1" style={{ stopColor: 'color-mix(in srgb, var(--em-primary, #1f5c3a) 55%, var(--em-accent, #c9a227))' }} />
        </linearGradient>
      </defs>
      <rect width="600" height="200" fill="url(#ntf-sky)" />
      <circle cx="470" cy="62" r="34" style={{ fill: 'var(--em-accent, #c9a227)' }} opacity="0.85" />
      <path d="M0 150 L70 120 L140 132 L210 96 L280 110 L350 70 L420 84 L490 44 L600 30" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="3" />
      <g fill="#0d1f16" opacity="0.55">
        <rect x="20" y="128" width="40" height="72" />
        <rect x="66" y="104" width="30" height="96" />
        <rect x="102" y="140" width="46" height="60" />
        <rect x="154" y="88" width="26" height="112" />
        <rect x="186" y="118" width="54" height="82" />
        <rect x="246" y="76" width="34" height="124" />
        <rect x="286" y="132" width="40" height="68" />
        <rect x="332" y="100" width="28" height="100" />
        <rect x="366" y="146" width="60" height="54" />
        <rect x="432" y="112" width="36" height="88" />
        <rect x="474" y="136" width="48" height="64" />
        <rect x="528" y="96" width="30" height="104" />
        <rect x="562" y="126" width="38" height="74" />
      </g>
    </svg>
  );
}

function EmailBlock({ b, data, trigger, brand, imagesOff }) {
  const r = (t) => R(t, data, trigger, false);
  switch (b.type) {
    case 'header':
      return (
        <div className="ntf-em__header">
          <span className="ntf-em__logo">
            <span>M</span>
            {brand?.name ?? 'Meristem Securities'}
          </span>
        </div>
      );
    case 'hero':
      return (
        <div className="ntf-em__hero">
          {imagesOff ? <div className="ntf-em__noimg">[{b.alt || 'image'}]</div> : b.src ? <img className="ntf-em__photo is-hero" src={b.src} alt={b.alt} /> : <EmailPicture alt={b.alt} tall />}
          <h2>{r(b.headline)}</h2>
          <p>{r(b.text)}</p>
        </div>
      );
    case 'heading':
      return <h3 className="ntf-em__h">{r(b.text)}</h3>;
    case 'text':
      return <div className="ntf-em__text">{lines(r(b.text))}</div>;
    case 'button':
      return (
        <div className="ntf-em__btnrow">
          <span className="ntf-em__btn">{r(b.label)}</span>
        </div>
      );
    case 'image':
      if (imagesOff) return <div className="ntf-em__noimg ntf-em__noimg--banner">[{b.alt || 'image'}]</div>;
      return b.src ? <img className="ntf-em__photo" src={b.src} alt={b.alt} /> : <EmailPicture alt={b.alt} />;
    case 'details':
      return (
        <table className="ntf-em__details">
          <tbody>
            {(b.rows ?? []).map(([k, v]) => (
              <tr key={k}>
                <th>{k}</th>
                <td>{r(v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    case 'table':
      return (
        <table className="ntf-em__table">
          <thead>
            <tr>
              {(b.columns ?? []).map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(b.rows ?? []).map((row, i) => (
              <tr key={i}>
                {row.map((c, j) => (
                  <td key={j}>{r(c)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case 'callout':
      return (
        <div className={`ntf-em__callout is-${b.tone ?? 'info'}`}>
          {b.tone === 'danger' || b.tone === 'warning' ? <AlertTriangle size={15} /> : b.tone === 'action' ? <Zap size={15} /> : <Info size={15} />}
          <span>{r(b.text)}</span>
        </div>
      );
    case 'timeline':
      return (
        <ol className="ntf-em__steps">
          {(b.steps ?? []).map((s, i) => (
            <li key={s} className={i < (b.at ?? 0) ? 'is-done' : i === b.at ? 'is-now' : ''}>
              <i />
              {s}
            </li>
          ))}
        </ol>
      );
    case 'columns':
      return <div className="ntf-em__cols">{(b.cols ?? ['', '']).map((c, i) => <div key={i}>{r(c)}</div>)}</div>;
    case 'divider':
      return <hr className="ntf-em__hr" />;
    case 'conditional':
      return <div className="ntf-em__text ntf-em__cond">{lines(r(b.text ?? ''))}</div>;
    case 'signature':
      return <div className="ntf-em__sig">{lines(b.text ?? 'Treasury Operations')}</div>;
    case 'legal':
      return (
        <div className="ntf-em__legal">
          <p>{brand?.footer?.address}</p>
          <p>{brand?.footer?.regulator}</p>
          <p>{brand?.legal?.confidentiality}</p>
        </div>
      );
    case 'unsubscribe':
      return (
        <div className="ntf-em__unsub">
          {brand?.legal?.unsubscribe} <u>Unsubscribe</u> · <u>Preferences</u>
        </div>
      );
    default:
      return null;
  }
}

/* ---------- rich-text previews (27 Nov 2026): every body is HTML with {{placeholders}} filled from the data ---------- */
const sensitiveOf = (trigger) => {
  const keys = new Set(dataModel(trigger).fields.filter((f) => f.sensitive).map((f) => f.key));
  return (k) => keys.has(k);
};
const Rich = ({ html, data, mask, className = '' }) => <div className={`ntf-rich ${className}`} dangerouslySetInnerHTML={{ __html: fillHtml(html, data, { mask }) }} />;
const initials = (s = '') =>
  String(s)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

// a handset: status bar, the app's own bar, the screen and the home bar
function Handset({ dark, bar, className = '', children, below }) {
  return (
    <div className={`ntf-pv ntf-hs${dark ? ' is-dark' : ''} ${className}`}>
      <div className={`ntf-device${dark ? " is-dark" : ""}`}>
        <div className="ntf-device__screen">
          <div className="ntf-device__status">
            <b>08:00</b>
            <i className="ntf-device__notch" />
            <span>
              <Signal size={11} />
              <Wifi size={11} />
              <BatteryFull size={13} />
            </span>
          </div>
          {bar}
          <div className="ntf-device__body">{children}</div>
          <i className="ntf-device__home" />
        </div>
      </div>
      {below && <small className="ntf-hs__below">{below}</small>}
    </div>
  );
}

// social links in the email footer: a small mark per platform (white on the brand colour)
export const SOCIAL = {
  LINKEDIN: { label: 'LinkedIn', mark: 'in' },
  X: { label: 'X (Twitter)', mark: 'X' },
  FACEBOOK: { label: 'Facebook', mark: 'f' },
  INSTAGRAM: { label: 'Instagram', icon: Camera },
  YOUTUBE: { label: 'YouTube', icon: Play },
  TIKTOK: { label: 'TikTok', icon: Music2 },
  WHATSAPP: { label: 'WhatsApp', icon: MessageCircle },
};
export function SocialMark({ platform, size = 13 }) {
  const s = SOCIAL[platform];
  if (!s) return null;
  const Icon = s.icon;
  return <span className="ntf-social" title={s.label}>{Icon ? <Icon size={size} strokeWidth={2.2} /> : <b>{s.mark}</b>}</span>;
}
// the brand's logo, or its initial in a square of the brand colour
export function BrandLogo({ src, name, onDark = false }) {
  if (src) return <img className="ntf-logo-img" src={src} alt={name} />;
  return <span className={`ntf-logo-mark${onDark ? ' is-dark' : ''}`}>{String(name ?? 'M').trim()[0]?.toUpperCase()}</span>;
}

// the bank's own HTML layout: ${Message body}, ${Subject}, ${Details} and ${Attachments} take the message's parts
export const OWN_TOKENS = ['${Message body}', '${Subject}', '${Details}', '${Attachments}'];
const ownLayout = (html, parts) =>
  sanitizeHtml(String(html ?? ''))
    .split('${Message body}').join(parts.body)
    .split('${Subject}').join(parts.subject)
    .split('${Details}').join(parts.details ?? '')
    .split('${Attachments}').join(parts.files);

function EmailBody({ v, d, trig, brand, imagesOff, campaign, mask, label, attachments = [] }) {
  const e = brand?.email ?? {};
  const name = e.name ?? brand?.name ?? 'Meristem Securities';
  const from = e.senderName ? `${e.senderName} <${e.senderEmail}>` : (brand?.senders ?? [])[0]?.from ?? 'Meristem';
  const to = d['counterparty.name'] ?? d['user.firstName'] ?? 'The recipient';
  const body = v.blocks ? null : isBlank(v.body) ? '' : fillHtml(v.body, d, { mask });
  const meta = (
    <div className="ntf-em__meta">
      <span className="ntf-em__from">
        <small>From</small>
        <span>{from}</span>
        <small>To</small>
        <span>{to}</span>
      </span>
      <span className="ntf-em__subj">
        <b>{fillText(v.subject, d) || 'No subject'}</b>
        <small>10:42 AM</small>
      </span>
    </div>
  );
  if (e.layout === 'OWN' && e.ownHtml?.html) {
    return (
      <>
        {meta}
        <div className="ntf-em ntf-em--own" dangerouslySetInnerHTML={{ __html: ownLayout(e.ownHtml.html, { body: `<div class="ntf-rich ntf-em__rich">${body || ''}</div>`, subject: esc(fillText(v.subject, d)), files: attachments.map((f) => `<div class="ntf-em__file">${esc(f)}</div>`).join('') }) }} />
      </>
    );
  }
  return (
    <>
      {meta}
      <div className="ntf-em ntf-em--brand" style={{ '--em-primary': e.colour ?? brand?.palette?.primary }}>
        <div className="ntf-em__head">
          <span className="ntf-em__brand">
            <BrandLogo src={e.logo} name={name} />
            {!e.logo && <b>{name}</b>}
          </span>
          {e.department && <small>{e.department}</small>}
        </div>
        {v.banner?.src && (imagesOff ? <div className="ntf-em__noimg ntf-em__noimg--banner">[{v.banner.alt || 'image'}]</div> : <img className="ntf-em__photo ntf-em__photo--brand" src={v.banner.src} alt={v.banner.alt ?? ''} />)}
        <div className="ntf-em__main">
          {label && <span className="ntf-em__label">{label}</span>}
          {v.blocks ? (
            v.blocks.filter((b) => !['header', 'legal', 'unsubscribe'].includes(b.type)).map((b, i) => <EmailBlock key={i} b={b} data={d} trigger={trig} brand={brand} imagesOff={imagesOff} />)
          ) : body ? (
            <div className="ntf-rich ntf-em__rich" dangerouslySetInnerHTML={{ __html: body }} />
          ) : (
            <p className="ntf-pv__hint">Write the message to see it here.</p>
          )}
          {attachments.length > 0 && (
            <div className="ntf-em__files">
              {attachments.map((f) => (
                <span key={f} className="ntf-em__file">
                  <FileText size={14} />
                  {f}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="ntf-em__foot">
          <div className="ntf-em__foottop">
            <span className="ntf-em__brand">
              <BrandLogo src={e.logoDark} name={name} onDark />
              {!e.logoDark && <b>{name}</b>}
            </span>
            {(e.social ?? []).length > 0 && (
              <span className="ntf-em__socials">
                {e.social.map((x, i) => (
                  <SocialMark key={`${x.platform}${i}`} platform={x.platform} />
                ))}
              </span>
            )}
          </div>
          <p className="ntf-em__contact">{[e.address ?? brand?.footer?.address, e.helpline, e.website].filter(Boolean).join(' · ')}</p>
          {(e.disclaimer ?? brand?.legal?.confidentiality) && <p className="ntf-em__disc">{e.disclaimer ?? brand?.legal?.confidentiality}</p>}
          {campaign && (
            <p className="ntf-em__disc">
              {brand?.legal?.unsubscribe} <u>Unsubscribe</u> · <u>Preferences</u>
            </p>
          )}
        </div>
      </div>
    </>
  );
}

/**
 * The message as the recipient sees it. template: { trigger, category, variants }; channel: EMAIL | SMS | WHATSAPP |
 * INAPP (Pop-up) | PRINT; data: the values (defaults to the data model's samples); device: 'desktop' | 'mobile'
 * (email); dark; imagesOff; brand (its email / print / sms branding); attachments: file names listed under an email.
 */
export function MessagePreview({ template, channel = 'EMAIL', data, device = 'desktop', dark = false, imagesOff = false, brand, attachments = [] }) {
  const v = template?.variants?.[channel];
  const d = data ?? sampleData(template?.trigger);
  const trig = template?.trigger;
  const mask = sensitiveOf(trig);
  const pal = brand?.palette ?? {};
  const look = dark && pal.dark ? { ...pal, ...pal.dark } : pal;
  const style = { '--em-primary': look.primary, '--em-accent': look.accent, '--em-text': look.text, '--em-muted': look.muted, '--em-page': look.page, '--em-panel': look.panel };
  const campaign = Boolean(CATEGORIES[template?.category]?.campaign);
  const brandName = brand?.name ?? 'Meristem Securities';
  if (!v) return <div className="ntf-pv ntf-pv--none">No {CHANNELS[channel]?.label ?? channel} message</div>;

  if (channel === 'EMAIL') {
    if (device !== 'mobile') {
      return (
        <div className={`ntf-pv ntf-pv--email is-desktop${dark ? ' is-dark' : ''}`} style={style}>
          <EmailBody v={v} d={d} trig={trig} brand={brand} imagesOff={imagesOff} campaign={campaign} mask={mask} label={template?.name} attachments={attachments} />
        </div>
      );
    }
    return (
      <Handset
        dark={dark}
        bar={
          <div className="ntf-device__app">
            <ChevronLeft size={16} />
            <span>Inbox</span>
          </div>
        }
      >
        <div className={`ntf-pv ntf-pv--email is-mobile${dark ? ' is-dark' : ''}`} style={style}>
          <EmailBody v={v} d={d} trig={trig} brand={brand} imagesOff={imagesOff} campaign={campaign} mask={mask} label={template?.name} attachments={attachments} />
        </div>
      </Handset>
    );
  }

  if (channel === 'SMS') {
    const text = v.body != null ? htmlToText(fillHtml(v.body, d, { mask }).replace(/<mark[^>]*>|<\/mark>/g, '')) : fillText(v.text, d, { mask });
    const seg = smsSegments(text);
    const sender = brand?.sms?.senderId ?? (brand?.senders ?? []).find((x) => x.category === 'SMS sender id')?.from ?? 'MERISTEM';
    return (
      <Handset
        dark={dark}
        className="ntf-hs--sms"
        below={`${seg.chars} characters · ${seg.segments} segment${seg.segments === 1 ? '' : 's'}${seg.unicode ? ' · wide characters' : ''}`}
        bar={
          <div className="ntf-sms__bar">
            <ChevronLeft size={16} />
            <span className="ntf-sms__av">{initials(sender) || 'M'}</span>
            <b>{sender}</b>
          </div>
        }
      >
        <div className="ntf-sms__thread">
          <small className="ntf-sms__day">Text Message · Today 08:00</small>
          {text ? <div className="ntf-sms__bubble">{text}</div> : <p className="ntf-pv__hint">Write the message to see it here.</p>}
        </div>
      </Handset>
    );
  }

  if (channel === 'WHATSAPP') {
    const name = (brand?.senders ?? []).find((x) => x.category === 'WhatsApp display name')?.from ?? brandName;
    return (
      <Handset
        dark={dark}
        className="ntf-hs--wa"
        bar={
          <div className="ntf-wa2__bar">
            <ChevronLeft size={16} />
            <span className="ntf-wa2__av">{initials(name)}</span>
            <span className="ntf-wa2__who">
              <b>
                {name} <BadgeCheck size={12} />
              </b>
              <small>Business account</small>
            </span>
            <Phone size={14} />
          </div>
        }
      >
        <div className="ntf-wa2__chat">
          <small className="ntf-wa2__day">Today</small>
          {isBlank(v.body) ? (
            <p className="ntf-pv__hint">Write the message to see it here.</p>
          ) : (
            <div className="ntf-wa2__bubble">
              <Rich html={v.body} data={d} mask={mask} />
              <small className="ntf-wa2__time">
                08:00 <CheckCheck size={13} />
              </small>
            </div>
          )}
          {(v.buttons ?? []).map((b) => (
            <span key={b} className="ntf-wa2__btn">
              {b}
            </span>
          ))}
        </div>
      </Handset>
    );
  }

  if (channel === 'INAPP') {
    return (
      <Handset dark={dark} className="ntf-hs--pop" bar={<div className="ntf-pop__app">Egora</div>}>
        <div className="ntf-pop__screen">
          <i />
          <i />
          <i className="is-short" />
          <i />
          <i className="is-short" />
          <div className="ntf-pop__shade" />
          <div className="ntf-pop" role="dialog" aria-label="Pop-up preview">
            <span className="ntf-pop__ico">
              <BellRing size={18} />
            </span>
            <b className="ntf-pop__title">{fillText(v.title, d, { mask }) || 'Alert title'}</b>
            {isBlank(v.body) ? <p className="ntf-pv__hint">Write the message to see it here.</p> : <Rich html={v.body} data={d} mask={mask} className="ntf-pop__body" />}
            <span className="ntf-pop__btns">
              <span>Dismiss</span>
              <span className="is-primary">{v.action || 'View'}</span>
            </span>
          </div>
        </div>
      </Handset>
    );
  }

  if (channel === 'PRINT') {
    const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const pr = brand?.print ?? {};
    const prName = pr.name ?? brandName;
    const own = pr.layout === 'OWN' && pr.letterhead;
    return (
      <div className={`ntf-pv ntf-print${dark ? ' is-dark' : ''}`} style={{ ...style, '--em-primary': pr.colour ?? look.primary }}>
        <div className="ntf-print__sheet">
          {own ? (
            <img className="ntf-print__letterhead" src={pr.letterhead} alt={`${prName} letterhead`} />
          ) : (
            <div className="ntf-print__head">
              <span className="ntf-em__brand">
                <BrandLogo src={pr.logo} name={prName} />
                {!pr.logo && <b>{prName}</b>}
              </span>
              <small>{today}</small>
            </div>
          )}
          <div className="ntf-print__meta">
            <span>
              <b>{d['counterparty.name'] ?? 'The Recipient'}</b>
              {d['contact.firstName'] && <small>Attn: {d['contact.firstName']}</small>}
            </span>
            <span className="ntf-print__right">
              <em className={`ntf-print__stamp is-${String(v.delivery ?? 'DISPATCH').toLowerCase()}`}>
                {v.delivery === 'HAND' ? <HandHelping size={12} /> : <Truck size={12} />}
                {v.delivery === 'HAND' ? 'By hand' : 'By post'}
              </em>
              {own && <small>{today}</small>}
            </span>
          </div>
          <p className="ntf-print__subject">{fillText(v.subject, d) || 'Subject'}</p>
          {isBlank(v.body) ? <p className="ntf-pv__hint">Write the message to see it here.</p> : <Rich html={v.body} data={d} className="ntf-print__body" />}
          <div className="ntf-print__sign">
            <i />
            <small>
              {pr.signatory ? `${pr.signatory} · ` : ''}Authorised signatory · For: {prName} Limited
            </small>
          </div>
          {attachments.length > 0 && <p className="ntf-print__encl">Enclosed: {attachments.map((f) => f.replace(/\.pdf$/i, '')).join(', ')}</p>}
          {!own && <p className="ntf-print__band">{[prName, pr.address ?? brand?.footer?.address, pr.helpline, pr.website].filter(Boolean).join(' · ')}</p>}
        </div>
      </div>
    );
  }

  return <div className="ntf-pv ntf-pv--none">No preview for {channel}</div>;
}
