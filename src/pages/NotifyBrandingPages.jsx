import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Copy, Download, Eye, FileCode2, ImagePlus, Lock, Mail, MessageSquareText, Monitor, Pencil, Phone, Plus, Printer, Send, Smartphone, Trash2, X } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import IconButton from '../components/IconButton.jsx';
import Drawer from '../components/Drawer.jsx';
import DetailSection from '../components/DetailSection.jsx';
import StatusPill from '../components/StatusPill.jsx';
import SegmentedControl from '../components/SegmentedControl.jsx';
import TextField from '../components/TextField.jsx';
import TextAreaField from '../components/TextAreaField.jsx';
import SelectField from '../components/SelectField.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useToast } from '../components/Toast.jsx';
import { ChecksList, MessagePreview, OWN_TOKENS, SOCIAL, SocialMark } from '../components/NotifyShared.jsx';
import { contrast } from '../data/notifications/engine.js';
import { findAdvice } from '../data/notifications/types.js';
import { notifyActions, notifyPath, useNotify } from '../data/notifications/store.js';
import { formatDate } from '../utils/format.js';
import './NotifyBranding.css';

/*
 * Notifications › Branding (27 Nov 2026): how the bank's messages look, set separately for email, print and SMS.
 * Three cards (Edit · Preview from the right), then a step-by-step edit per channel with a live preview beside it.
 * Submitting sends the change to Home › My Work; it applies once approved.
 */

const CHANNEL = {
  email: { label: 'Email', icon: Mail, preview: 'EMAIL' },
  print: { label: 'Print', icon: Printer, preview: 'PRINT' },
  sms: { label: 'SMS', icon: MessageSquareText, preview: 'SMS' },
};
// a social link must be on the platform's own site
const SITES = { LINKEDIN: /^linkedin\.com\//, X: /^(x|twitter)\.com\//, FACEBOOK: /^facebook\.com\//, INSTAGRAM: /^instagram\.com\//, YOUTUBE: /^(youtube\.com|youtu\.be)\//, TIKTOK: /^tiktok\.com\//, WHATSAPP: /^(wa\.me|whatsapp\.com)\// };
const HEX = /^#[0-9a-f]{6}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// the sample every preview shows: a deal confirmation advice to Zenith Bank, with the advices of its type attached
function useSample(s) {
  return useMemo(() => {
    const t = s.templates.find((x) => x.key === 'deal.confirmation-advice') ?? s.templates.find((x) => x.variants?.EMAIL);
    const type = t && s.types?.find((x) => x.code === t.code);
    const attachments = (type?.advices ?? []).map((c) => `${findAdvice(c)?.name ?? c}.pdf`);
    const sms = t?.variants?.SMS ? t : { ...t, variants: { ...t?.variants, SMS: { body: '<p>Meristem: Deal {{deal.reference}} for {{deal.amount}} at {{deal.rate}} is confirmed, value {{deal.valueDate}}. Enquiries: +234 1 280 9250</p>' } } };
    const print = t?.variants?.PRINT ? sms : { ...sms, variants: { ...sms.variants, PRINT: { delivery: 'DISPATCH', subject: t?.variants?.EMAIL?.subject ?? '', body: t?.variants?.EMAIL?.body ?? '' } } };
    return { template: print, attachments };
  }, [s.templates, s.types]);
}
const changed = (x) => (x?.changedAt ? `Last changed ${formatDate(x.changedAt.slice(0, 10))}${x.changedBy ? ` by ${x.changedBy}` : ''}` : '');

/* ---------- small thumbnails on the cards ---------- */
function Thumb({ ch, b }) {
  if (ch === 'email')
    return (
      <div className="nbr-thumb nbr-thumb--email" style={{ '--c': b.colour }}>
        {b.layout === 'OWN' ? (
          <span className="nbr-thumb__own">
            <FileCode2 size={18} />
            {b.ownHtml?.name ?? 'Your HTML file'}
          </span>
        ) : (
          <>
            <b>
              <i />
              {b.name}
            </b>
            <span />
            <span className="is-short" />
            <span className="is-shorter" />
            <em />
          </>
        )}
      </div>
    );
  if (ch === 'print')
    return (
      <div className="nbr-thumb nbr-thumb--print" style={{ '--c': b.colour }}>
        {b.layout === 'OWN' && b.letterhead ? (
          <img src={b.letterhead} alt="" />
        ) : (
          <b>
            {b.name}
            <small>{new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</small>
          </b>
        )}
        <span />
        <span className="is-short" />
        <span className="is-shorter" />
      </div>
    );
  return (
    <div className="nbr-thumb nbr-thumb--sms">
      <small>{b.senderId}</small>
      <span>Meristem: Deal MMP2026/0000087 for NGN 500,000,000.00 is confirmed…</span>
    </div>
  );
}

/* ---------- preview from the right ---------- */
function PreviewDrawer({ ch, onClose }) {
  const s = useNotify();
  const sample = useSample(s);
  const [device, setDevice] = useState('desktop');
  if (!ch) return null;
  return (
    <Drawer open onClose={onClose} title={`${CHANNEL[ch].label}: what counterparties get now`} subtitle={sample.template?.name} className="nbr-drawer">
      <div className="nbr-drawer__body">
        {ch === 'email' && (
          <SegmentedControl
            label="Device"
            size="sm"
            value={device}
            onChange={setDevice}
            options={[
              { value: 'desktop', label: 'Desktop', icon: Monitor },
              { value: 'mobile', label: 'Mobile', icon: Smartphone },
            ]}
          />
        )}
        <MessagePreview template={sample.template} channel={CHANNEL[ch].preview} brand={s.brand} device={device} attachments={sample.attachments} />
      </div>
    </Drawer>
  );
}

/* ---------- Branding: three cards ---------- */
export function NotifyBrandingPage() {
  const s = useNotify();
  const navigate = useNavigate();
  const [preview, setPreview] = useState(null);
  const draft = s.brandDraft;
  const pending = draft?.channel;
  const cards = [
    { ch: 'email', b: s.brand.email, lines: [`${s.brand.email.layout === 'OWN' ? 'Our own layout' : 'Egora layout · Recommended'}`, `From ${s.brand.email.senderName}`, `${s.brand.email.social.length} social link${s.brand.email.social.length === 1 ? '' : 's'}`] },
    { ch: 'print', b: s.brand.print, lines: [s.brand.print.layout === 'OWN' ? 'Our own letterhead' : 'Egora letter · Recommended', `${s.brand.print.paper ?? 'A4'}, footer with address`] },
    { ch: 'sms', b: s.brand.sms, lines: [`Sender ID ${s.brand.sms.senderId}`, 'Plain text, no logo'] },
  ];
  return (
    <div className="nbr-page">
      <PageHeader title="Branding" subtitle="How the bank’s messages look, set separately for email, print and SMS." />
      {draft && (
        <div className="ntf-strip">
          <Lock size={15} />
          <span>
            {draft.channel ? `${CHANNEL[draft.channel]?.label} branding` : `Brand kit v${draft.version}`} by {draft.by} is waiting for approval in Home › My Work. Editing opens again once it is decided.
          </span>
        </div>
      )}
      <div className="nbr-cards">
        {cards.map(({ ch, b, lines }) => {
          const Icon = CHANNEL[ch].icon;
          return (
            <Panel key={ch} className="nbr-card">
              <div className="nbr-card__head">
                <b>
                  <Icon size={16} />
                  {CHANNEL[ch].label}
                </b>
                {pending === ch ? <StatusPill tone="amber" label="Waiting for approval" /> : <StatusPill tone="green" label="In use" />}
              </div>
              <Thumb ch={ch} b={b} />
              <div className="nbr-card__meta">
                <b>{lines[0]}</b>
                {lines.slice(1).map((l) => (
                  <span key={l}>{l}</span>
                ))}
                <small>{changed(b)}</small>
              </div>
              <div className="nbr-card__actions">
                <Button block={false} className="btn--sm" disabled={Boolean(draft)} title={draft ? 'A branding change is waiting for approval' : undefined} onClick={() => navigate(notifyPath.brandEdit(ch))}>
                  <Pencil size={14} />
                  Edit
                </Button>
                <Button block={false} variant="outline" className="btn--sm" onClick={() => setPreview(ch)}>
                  <Eye size={14} />
                  Preview
                </Button>
              </div>
            </Panel>
          );
        })}
      </div>
      <PreviewDrawer ch={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

/* ---------- uploads ---------- */
function ImageDrop({ label, value, onChange, empty = 'Upload or drag a file here', tall = false }) {
  const input = useRef(null);
  const toast = useToast();
  const [over, setOver] = useState(false);
  const read = (file) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|svg\+xml)$/.test(file.type)) return toast('Use a PNG, SVG or JPG image.', { tone: 'warning' });
    if (file.size > 1024 * 1024) return toast('The image must be under 1 MB.', { tone: 'warning' });
    const r = new FileReader();
    r.onload = () => onChange(r.result);
    r.readAsDataURL(file);
  };
  return (
    <div className="field nbr-drop-field">
      <span className="field__label">{label}</span>
      {value ? (
        <div className={`nbr-drop is-filled${tall ? ' is-tall' : ''}`}>
          <img src={value} alt="" />
          <Button type="button" block={false} variant="neutral" className="btn--sm" onClick={() => onChange(null)}>
            <Trash2 size={13} />
            Remove
          </Button>
        </div>
      ) : (
        <button
          type="button"
          className={`nbr-drop${over ? ' is-over' : ''}${tall ? ' is-tall' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            read(e.dataTransfer.files?.[0]);
          }}
        >
          <ImagePlus size={20} />
          <span>
            <b>Upload</b> or drag a file here
          </span>
          <small>{empty}</small>
        </button>
      )}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/svg+xml" hidden onChange={(e) => read(e.target.files?.[0])} />
    </div>
  );
}

const STARTER_HTML = `<!doctype html>
<html><body style="margin:0;background:#f4f7f5;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:20px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-top:4px solid #1f5c3a">
<tr><td style="padding:16px 22px;font-weight:bold;color:#1f5c3a">Meristem Securities</td></tr>
<tr><td style="padding:0 22px 8px;font-size:18px;font-weight:bold">\${Subject}</td></tr>
<tr><td style="padding:0 22px 16px">\${Message body}</td></tr>
<tr><td style="padding:0 22px 16px">\${Attachments}</td></tr>
<tr><td style="padding:16px 22px;background:#1f5c3a;color:#ffffff;font-size:12px">20A Gerrard Road, Ikoyi, Lagos · +234 1 280 9250 · meristem.com.ng</td></tr>
</table></td></tr></table></body></html>`;

// what Egora checks in the bank's own file before it is used
function checkHtml(html, size) {
  const scripts = (html.match(/<script\b/gi) ?? []).length;
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const noAlt = imgs.filter((t) => !/\balt\s*=\s*["'][^"']+["']/i.test(t)).length;
  const insecure = (html.match(/(src|href)\s*=\s*["']http:\/\//gi) ?? []).length;
  const r = (key, label, state, detail) => ({ key, label, state, detail });
  return [
    r('slot', 'Message body', html.includes('${Message body}') ? 'pass' : 'fail', html.includes('${Message body}') ? 'Has ${Message body} where the message goes' : 'Add ${Message body} where the message goes'),
    r('safe', 'Safe content', scripts ? 'warn' : 'pass', scripts ? `${scripts} script${scripts > 1 ? 's' : ''} removed` : 'No scripts, forms or frames'),
    r('alt', 'Image text', noAlt ? 'warn' : 'pass', noAlt ? `${noAlt} image${noAlt > 1 ? 's' : ''} without alternative text` : 'Every image has alternative text'),
    r('links', 'Secure links', insecure ? 'warn' : 'pass', insecure ? `${insecure} link${insecure > 1 ? 's' : ''} or image${insecure > 1 ? 's' : ''} on http://` : 'Links and images use https://'),
    r('size', 'Size', size > 102 * 1024 ? 'warn' : 'pass', `${Math.max(1, Math.round(size / 1024))} KB (mail apps clip past 102 KB)`),
  ];
}

function HtmlDrop({ value, onChange }) {
  const input = useRef(null);
  const toast = useToast();
  const [over, setOver] = useState(false);
  const read = (file) => {
    if (!file) return;
    if (!/\.html?$/i.test(file.name)) return toast('Upload an .html file.', { tone: 'warning' });
    if (file.size > 500 * 1024) return toast('The file must be under 500 KB.', { tone: 'warning' });
    const r = new FileReader();
    r.onload = () => {
      const html = String(r.result);
      onChange({ name: file.name, size: file.size, html, checks: checkHtml(html, file.size) });
    };
    r.readAsText(file);
  };
  const starter = () => {
    const url = URL.createObjectURL(new Blob([STARTER_HTML], { type: 'text/html' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'egora-email-starter.html';
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="nbr-html">
      <div className="nbr-info">
        <span>
          The file must have <b>{'${Message body}'}</b> where the message goes. It can also use {OWN_TOKENS.slice(1).join(', ')}.
        </span>
        <button type="button" className="nbr-link" onClick={starter}>
          <Download size={13} />
          Download a starter file
        </button>
      </div>
      {value ? (
        <div className="nbr-file">
          <FileCode2 size={18} />
          <span>
            <b>{value.name}</b>
            <small>{Math.max(1, Math.round(value.size / 1024))} KB</small>
          </span>
          <Button type="button" block={false} variant="neutral" className="btn--sm" onClick={() => input.current?.click()}>
            Replace
          </Button>
          <IconButton label="Remove file" variant="ghost" onClick={() => onChange(null)}>
            <X size={15} />
          </IconButton>
        </div>
      ) : (
        <button
          type="button"
          className={`nbr-drop is-tall${over ? ' is-over' : ''}`}
          onClick={() => input.current?.click()}
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            read(e.dataTransfer.files?.[0]);
          }}
        >
          <FileCode2 size={20} />
          <span>
            <b>Upload the HTML file</b> or drag it here
          </span>
          <small>.html, under 500 KB</small>
        </button>
      )}
      {value && <ChecksList checks={value.checks} />}
      <input ref={input} type="file" accept=".html,.htm,text/html" hidden onChange={(e) => read(e.target.files?.[0])} />
    </div>
  );
}

function ColourField({ value, onChange, error }) {
  const ok = HEX.test(value);
  const ratio = ok ? contrast('#ffffff', value) : 0;
  return (
    <div className="field nbr-colour">
      <span className="field__label">
        Brand Colour<span className="field__req">*</span>
      </span>
      <div className="nbr-colour__row">
        <input type="color" aria-label="Pick the brand colour" value={ok ? value : '#000000'} onChange={(e) => onChange(e.target.value)} />
        <label className="nbr-prefix">
          <span>Hex</span>
          <input value={value} maxLength={7} onChange={(e) => onChange(e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`)} />
        </label>
        {ok && (
          <span className={`nbr-contrast${ratio < 4.5 ? ' is-bad' : ''}`}>
            <i style={{ background: value }}>Aa</i>
            {ratio >= 4.5 ? `White text reads well on it (${ratio}:1)` : `White text is hard to read on it (${ratio}:1, needs 4.5)`}
          </span>
        )}
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

const Prefixed = ({ label, prefix, icon: Icon, ...props }) => (
  <div className="field">
    <span className="field__label">{label}</span>
    <label className="nbr-prefix nbr-prefix--wide">
      <span>{Icon ? <Icon size={14} /> : prefix}</span>
      <input {...props} />
    </label>
  </div>
);

/* ---------- steps per channel ---------- */
function stepsOf(ch, f) {
  if (ch === 'email')
    return f.layout === 'OWN'
      ? [
          ['layout', 'Layout'],
          ['upload', 'Upload and Check'],
          ['sender', 'Sender'],
          ['test', 'Test'],
          ['review', 'Review'],
        ]
      : [
          ['layout', 'Layout'],
          ['brand', 'Brand'],
          ['sender', 'Sender'],
          ['footer', 'Footer and Social'],
          ['review', 'Review'],
        ];
  if (ch === 'print')
    return f.layout === 'OWN'
      ? [
          ['style', 'Letter Style'],
          ['letterhead', 'Letterhead'],
          ['review', 'Review'],
        ]
      : [
          ['style', 'Letter Style'],
          ['brand', 'Brand and Footer'],
          ['review', 'Review'],
        ];
  return [
    ['sender', 'Sender ID'],
    ['review', 'Review'],
  ];
}
function errorsOf(ch, step, f) {
  const e = {};
  if (step === 'brand') {
    if (!String(f.name ?? '').trim()) e.name = 'Enter the bank name.';
    if (!HEX.test(f.colour ?? '')) e.colour = 'Use a colour like #1F5C3A.';
  }
  if (step === 'sender' && ch === 'email') {
    if (!String(f.senderName ?? '').trim()) e.senderName = 'Enter the sender name.';
    if (!EMAIL_RE.test(f.senderEmail ?? '')) e.senderEmail = 'Enter a valid email address.';
    if (f.replyTo && !EMAIL_RE.test(f.replyTo)) e.replyTo = 'Enter a valid email address, or leave it empty.';
  }
  if (step === 'sender' && ch === 'sms' && !/^[A-Za-z0-9]{3,11}$/.test(f.senderId ?? '')) e.senderId = 'Use 3 to 11 letters or numbers.';
  if (step === 'upload') {
    if (!f.ownHtml) e.ownHtml = 'Upload the HTML file.';
    else if (f.ownHtml.checks.some((c) => c.state === 'fail')) e.ownHtml = 'Fix the file: it needs ${Message body}.';
  }
  if (step === 'letterhead' && !f.letterhead) e.letterhead = 'Upload the letterhead image.';
  if (step === 'footer') {
    if ((f.disclaimer ?? '').length > 400) e.disclaimer = 'Keep the disclaimer under 400 characters.';
    if (f.social.some((x) => !x.url.trim())) e.social = 'Give every social link an address, or remove it.';
    else if (f.social.some((x) => SITES[x.platform] && !SITES[x.platform].test(x.url.replace(/^https?:\/\/(www\.)?/, '')))) e.social = 'Each link must be on that platform’s own site.';
  }
  return e;
}

/* ---------- the edit, step by step ---------- */
export function NotifyBrandingEditPage() {
  const { channel: ch = 'email' } = useParams();
  const s = useNotify();
  const navigate = useNavigate();
  const toast = useToast();
  const sample = useSample(s);
  const [f, setF] = useState(() => structuredClone(s.brand[ch] ?? {}));
  const [at, setAt] = useState(0);
  const [tried, setTried] = useState(false);
  const [device, setDevice] = useState('desktop');
  const [testTo, setTestTo] = useState('pamela.ogochukwu@meristem.com.ng');
  if (!CHANNEL[ch]) {
    return (
      <div className="nbr-page">
        <PageHeader backTo={notifyPath.brand} title="Branding" />
        <Panel>
          <EmptyState icon={Eye} title="Nothing to edit here" />
        </Panel>
      </div>
    );
  }
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const steps = stepsOf(ch, f);
  const step = steps[Math.min(at, steps.length - 1)][0];
  const errors = errorsOf(ch, step, f);
  const err = (k) => (tried ? errors[k] : undefined);
  const back = () => navigate(notifyPath.brand);
  const go = (i) => {
    setTried(false);
    setAt(i);
  };
  const next = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    go(at + 1);
  };
  const submit = () => {
    const patch = { channel: ch, [ch]: f, ...(ch === 'email' && f.layout !== 'OWN' ? { name: f.name, palette: { ...s.brand.palette, primary: f.colour } } : {}) };
    const r = notifyActions.saveBrandKit(patch, `${CHANNEL[ch].label} branding updated`);
    if (r?.error) return toast(r.error, { tone: 'warning' });
    toast(`${CHANNEL[ch].label} branding submitted — the approval is in Home › My Work.`);
    back();
  };
  const brand = { ...s.brand, [ch]: f };
  const Choice = ({ value, title, tag, text, next: nx, children }) => (
    <button type="button" role="radio" aria-checked={f.layout === value} className={`nbr-choice${f.layout === value ? ' is-on' : ''}`} onClick={() => (set({ layout: value }), setTried(false))}>
      <span className="nbr-choice__pic">{children}</span>
      <span className="nbr-choice__title">
        <i className="nbr-radio" />
        <b>{title}</b>
        <StatusPill tone={value === 'OWN' ? 'slate' : 'green'} label={tag} />
      </span>
      <span className="nbr-choice__text">{text}</span>
      <small>Next: {nx}</small>
    </button>
  );
  const summary = (title, fields, to) => (
    <DetailSection
      key={title}
      title={title}
      fields={fields}
      actions={
        <Button block={false} variant="neutral" className="btn--sm" onClick={() => go(to)}>
          <Pencil size={13} />
          Change
        </Button>
      }
    />
  );
  const img = (src) => (src ? <img className="nbr-sumimg" src={src} alt="" /> : 'None — the name shows instead');

  let body;
  if (step === 'layout')
    body = (
      <DetailSection title="How Should the Bank’s Emails Be Designed?">
        <div className="nbr-choices" role="radiogroup" aria-label="Email layout">
          <Choice value="EGORA" title="Egora layout" tag="Recommended" text="Add the logo, colour, sender and footer. Egora builds a clean email that works in every inbox." next="Brand · Sender · Footer and social · Review">
            <Thumb ch="email" b={{ ...f, layout: 'EGORA' }} />
          </Choice>
          <Choice value="OWN" title="Our own layout" tag="Advanced" text="Upload the bank’s own HTML email design, for IT or marketing teams that already have one." next="Upload and check · Sender · Test · Review">
            <span className="nbr-choice__empty">
              <FileCode2 size={20} />
              Your HTML file
            </span>
          </Choice>
        </div>
      </DetailSection>
    );
  else if (step === 'style')
    body = (
      <DetailSection title="How Should Printed Letters Look?">
        <div className="nbr-choices" role="radiogroup" aria-label="Letter style">
          <Choice value="EGORA" title="Egora letter" tag="Recommended" text="The logo and a colour line at the top, the bank address at the bottom." next="Brand and footer · Review">
            <Thumb ch="print" b={{ ...f, layout: 'EGORA' }} />
          </Choice>
          <Choice value="OWN" title="Our own letterhead" tag="Advanced" text="Upload the top of the bank’s printed letterhead as an image." next="Letterhead · Review">
            {f.letterhead ? (
              <img className="nbr-choice__img" src={f.letterhead} alt="" />
            ) : (
              <span className="nbr-choice__empty">
                <ImagePlus size={20} />
                Your letterhead
              </span>
            )}
          </Choice>
        </div>
      </DetailSection>
    );
  else if (step === 'brand' && ch === 'email')
    body = (
      <DetailSection title="Brand">
        <div className="nbr-grid">
          <TextField label="Bank Name" required value={f.name} error={err('name')} onChange={(e) => set({ name: e.target.value })} />
          <TextField label="Team in the Header" value={f.department ?? ''} placeholder="e.g. Treasury Operations" onChange={(e) => set({ department: e.target.value })} />
          <ImageDrop label="Logo" value={f.logo} onChange={(v) => set({ logo: v })} empty="For the white header · PNG, SVG or JPG under 1 MB" />
          <ImageDrop label="Logo for Dark Backgrounds" value={f.logoDark} onChange={(v) => set({ logoDark: v })} empty="A white version for the coloured footer" />
          <div className="nbr-grid__full">
            <ColourField value={f.colour} error={err('colour')} onChange={(v) => set({ colour: v })} />
          </div>
        </div>
      </DetailSection>
    );
  else if (step === 'brand' && ch === 'print')
    body = (
      <DetailSection title="Brand and Footer">
        <div className="nbr-grid">
          <div className="nbr-grid__full">
            <button type="button" className="nbr-same" onClick={() => set({ name: s.brand.email.name, logo: s.brand.email.logo, colour: s.brand.email.colour, address: s.brand.email.address, helpline: s.brand.email.helpline, website: s.brand.email.website })}>
              <Copy size={14} />
              Use the same as email (name, logo, colour, address, help line, website)
            </button>
          </div>
          <div className="nbr-grid__full">
            <TextField label="Bank Name" required value={f.name} error={err('name')} onChange={(e) => set({ name: e.target.value })} />
          </div>
          <div className="nbr-grid__full">
            <ImageDrop label="Logo" value={f.logo} onChange={(v) => set({ logo: v })} empty="For the top of the letter · PNG, SVG or JPG under 1 MB" />
          </div>
          <div className="nbr-grid__full">
            <ColourField value={f.colour} error={err('colour')} onChange={(v) => set({ colour: v })} />
          </div>
          <h4 className="nbr-grid__full nbr-sub">Footer Line</h4>
          <div className="nbr-grid__full">
            <TextField label="Address" value={f.address ?? ''} onChange={(e) => set({ address: e.target.value })} />
          </div>
          <Prefixed label="Help Line" icon={Phone} value={f.helpline ?? ''} onChange={(e) => set({ helpline: e.target.value })} />
          <Prefixed label="Website" prefix="https://" value={f.website ?? ''} onChange={(e) => set({ website: e.target.value })} />
        </div>
      </DetailSection>
    );
  else if (step === 'letterhead')
    body = (
      <DetailSection title="Letterhead">
        <ImageDrop label="Letterhead Image" value={f.letterhead} onChange={(v) => set({ letterhead: v })} empty="The top of the printed letterhead · PNG or JPG under 1 MB" tall />
        {err('letterhead') && <p className="field__error">{err('letterhead')}</p>}
      </DetailSection>
    );
  else if (step === 'upload')
    body = (
      <DetailSection title="Upload the Bank’s Email Design">
        <HtmlDrop value={f.ownHtml} onChange={(v) => set({ ownHtml: v })} />
        {err('ownHtml') && <p className="field__error">{err('ownHtml')}</p>}
      </DetailSection>
    );
  else if (step === 'sender' && ch === 'email')
    body = (
      <DetailSection title="Sender">
        <div className="nbr-grid">
          <TextField label="Sender Name" required value={f.senderName} error={err('senderName')} onChange={(e) => set({ senderName: e.target.value })} />
          <TextField label="Sender Email" required type="email" value={f.senderEmail} error={err('senderEmail')} onChange={(e) => set({ senderEmail: e.target.value.trim() })} />
          <div className="nbr-grid__full">
            <TextField label="Reply-to Email" type="email" value={f.replyTo ?? ''} error={err('replyTo')} onChange={(e) => set({ replyTo: e.target.value.trim() })} />
          </div>
        </div>
      </DetailSection>
    );
  else if (step === 'sender' && ch === 'sms')
    body = (
      <DetailSection title="SMS Sender ID">
        <div className="nbr-grid">
          <div className="field">
            <span className="field__label nbr-count">
              <span>
                Sender ID<span className="field__req">*</span>
              </span>
              <small>{(f.senderId ?? '').length}/11</small>
            </span>
            <input className="field__input" maxLength={11} value={f.senderId ?? ''} aria-invalid={Boolean(err('senderId'))} onChange={(e) => set({ senderId: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} />
            {err('senderId') && <p className="field__error">{err('senderId')}</p>}
          </div>
        </div>
      </DetailSection>
    );
  else if (step === 'footer')
    body = (
      <>
        <DetailSection title="Contact and Footer">
          <div className="nbr-grid">
            <div className="nbr-grid__full">
              <TextField label="Address" value={f.address ?? ''} onChange={(e) => set({ address: e.target.value })} />
            </div>
            <Prefixed label="Help Line" icon={Phone} value={f.helpline ?? ''} onChange={(e) => set({ helpline: e.target.value })} />
            <Prefixed label="Website" prefix="https://" value={f.website ?? ''} onChange={(e) => set({ website: e.target.value })} />
            <div className="nbr-grid__full">
              <TextAreaField label={`Footer Disclaimer · ${(f.disclaimer ?? '').length}/400`} rows={3} value={f.disclaimer ?? ''} error={err('disclaimer')} onChange={(e) => set({ disclaimer: e.target.value })} />
            </div>
          </div>
        </DetailSection>
        <DetailSection title="Social Media">
          <div className="nbr-social">
            {f.social.map((x, i) => (
              <div key={i} className="nbr-social__row">
                <span className="nbr-social__mark">
                  <SocialMark platform={x.platform} size={14} />
                </span>
                <SelectField label={`Platform ${i + 1}`} options={Object.entries(SOCIAL).map(([value, o]) => ({ value, label: o.label }))} value={x.platform} onChange={(e) => set({ social: f.social.map((y, j) => (j === i ? { ...y, platform: e.target.value } : y)) })} />
                <label className="nbr-prefix nbr-prefix--wide">
                  <span>https://</span>
                  <input aria-label={`${SOCIAL[x.platform]?.label} address`} value={x.url} onChange={(e) => set({ social: f.social.map((y, j) => (j === i ? { ...y, url: e.target.value.replace(/^https?:\/\//, '') } : y)) })} />
                </label>
                <span className="nbr-social__tools">
                  <IconButton label="Move up" variant="ghost" disabled={i === 0} onClick={() => set({ social: f.social.map((y, j) => (j === i - 1 ? f.social[i] : j === i ? f.social[i - 1] : y)) })}>
                    <ArrowUp size={14} />
                  </IconButton>
                  <IconButton label="Move down" variant="ghost" disabled={i === f.social.length - 1} onClick={() => set({ social: f.social.map((y, j) => (j === i + 1 ? f.social[i] : j === i ? f.social[i + 1] : y)) })}>
                    <ArrowDown size={14} />
                  </IconButton>
                  <IconButton label="Remove" variant="ghost" onClick={() => set({ social: f.social.filter((_, j) => j !== i) })}>
                    <Trash2 size={14} />
                  </IconButton>
                </span>
              </div>
            ))}
            {f.social.length < 7 && (
              <button type="button" className="nbr-same" onClick={() => set({ social: [...f.social, { platform: Object.keys(SOCIAL).find((k) => !f.social.some((x) => x.platform === k)) ?? 'LINKEDIN', url: '' }] })}>
                <Plus size={14} />
                Add Social Link
              </button>
            )}
            {err('social') && <p className="field__error">{err('social')}</p>}
          </div>
        </DetailSection>
      </>
    );
  else if (step === 'test')
    body = (
      <DetailSection title="Send a Test">
        <div className="nbr-test">
          <TextField label="Send to" type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
          <Button type="button" block={false} disabled={!EMAIL_RE.test(testTo)} onClick={() => (set({ tested: { to: testTo, at: new Date().toISOString() } }), toast(`Test email sent to ${testTo}.`))}>
            <Send size={14} />
            Send Test
          </Button>
        </div>
        {f.tested && <p className="nbr-done">Test sent to {f.tested.to}.</p>}
      </DetailSection>
    );
  else {
    // review: a summary of what was filled in, step by step
    const idx = (k) => steps.findIndex((x) => x[0] === k);
    const parts = [];
    if (ch === 'email') {
      parts.push(summary('Layout', [['Layout', f.layout === 'OWN' ? 'Our own layout' : 'Egora layout']], idx('layout')));
      if (f.layout === 'OWN') parts.push(summary('Upload and Check', [['File', f.ownHtml?.name ?? '—'], ['Size', f.ownHtml ? `${Math.max(1, Math.round(f.ownHtml.size / 1024))} KB` : '—'], ['Checks', f.ownHtml ? `${f.ownHtml.checks.filter((c) => c.state === 'pass').length} of ${f.ownHtml.checks.length} pass` : '—']], idx('upload')));
      else
        parts.push(
          summary(
            'Brand',
            [
              ['Bank Name', f.name],
              ['Team in the Header', f.department || '—'],
              ['Logo', img(f.logo)],
              ['Logo for Dark Backgrounds', img(f.logoDark)],
              ['Brand Colour', <span className="nbr-swatch"><i style={{ background: f.colour }} />{f.colour.toUpperCase()}</span>],
            ],
            idx('brand')
          )
        );
      parts.push(summary('Sender', [['Sender Name', f.senderName], ['Sender Email', f.senderEmail], ['Reply-to Email', f.replyTo || '—']], idx('sender')));
      if (f.layout === 'OWN') parts.push(summary('Test', [['Test', f.tested ? `Sent to ${f.tested.to}` : 'Not sent']], idx('test')));
      else
        parts.push(
          summary(
            'Footer and Social',
            [
              ['Address', f.address || '—', { span: 2 }],
              ['Help Line', f.helpline || '—'],
              ['Website', f.website || '—'],
              ['Footer Disclaimer', f.disclaimer || '—', { wide: true }],
              ['Social Media', f.social.length ? <span className="nbr-socials">{f.social.map((x, i) => <span key={i}><SocialMark platform={x.platform} />{x.url}</span>)}</span> : 'None', { wide: true }],
            ],
            idx('footer')
          )
        );
    } else if (ch === 'print') {
      parts.push(summary('Letter Style', [['Letter Style', f.layout === 'OWN' ? 'Our own letterhead' : 'Egora letter']], idx('style')));
      if (f.layout === 'OWN') parts.push(summary('Letterhead', [['Letterhead', img(f.letterhead)]], idx('letterhead')));
      else
        parts.push(
          summary(
            'Brand and Footer',
            [
              ['Bank Name', f.name],
              ['Logo', img(f.logo)],
              ['Brand Colour', <span className="nbr-swatch"><i style={{ background: f.colour }} />{f.colour.toUpperCase()}</span>],
              ['Address', f.address || '—', { span: 2 }],
              ['Help Line', f.helpline || '—'],
              ['Website', f.website || '—'],
            ],
            idx('brand')
          )
        );
    } else parts.push(summary('Sender ID', [['Sender ID', f.senderId]], idx('sender')));
    body = <>{parts}</>;
  }

  const last = at === steps.length - 1;
  return (
    <div className="nbr-page">
      <PageHeader backTo={notifyPath.brand} title={`Edit ${CHANNEL[ch].label} Branding`} subtitle={`Step ${at + 1} of ${steps.length}: ${steps[at][1]}`} />
      <ol className="nbr-steps" style={{ '--n': steps.length }}>
        {steps.map(([k, label], i) => (
          <li key={k} className={i < at ? 'is-done' : i === at ? 'is-now' : ''}>
            <i />
            {i < at ? (
              <button type="button" onClick={() => go(i)}>
                <Check size={12} strokeWidth={2.6} />
                {label}
              </button>
            ) : (
              <span>
                {i + 1}. {label}
              </span>
            )}
          </li>
        ))}
      </ol>
      <div className="nbr-split">
        <div className="nbr-main">
          {body}
          <div className="nbr-foot">
            <Button block={false} variant="outline" onClick={back}>
              Cancel
            </Button>
            <span>
              {at > 0 && (
                <Button block={false} variant="outline" onClick={() => go(at - 1)}>
                  <ArrowLeft size={15} />
                  Back
                </Button>
              )}
              {last ? (
                <Button block={false} onClick={submit}>
                  <Check size={15} />
                  Submit for Approval
                </Button>
              ) : (
                <Button block={false} onClick={next}>
                  Continue
                  <ArrowRight size={15} />
                </Button>
              )}
            </span>
          </div>
        </div>
        <aside className="nbr-live" aria-label="Live preview">
          <div className="nbr-live__head">
            <b>Live Preview</b>
            {ch === 'email' && (
              <SegmentedControl
                label="Device"
                size="sm"
                value={device}
                onChange={setDevice}
                options={[
                  { value: 'desktop', label: 'Desktop', icon: Monitor },
                  { value: 'mobile', label: 'Mobile', icon: Smartphone },
                ]}
              />
            )}
          </div>
          <div className="nbr-live__stage">
            <MessagePreview template={sample.template} channel={CHANNEL[ch].preview} brand={brand} device={device} attachments={sample.attachments} />
          </div>
        </aside>
      </div>
    </div>
  );
}
