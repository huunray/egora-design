import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Braces,
  Check,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Redo2,
  RemoveFormatting,
  Search,
  Strikethrough,
  Table2,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import { esc } from '../data/notifications/richtext.js';
import './RichTextEditor.css';
import { Select } from './Dropdown.jsx';

/**
 * Rich text editor (27 Nov 2026) for message bodies: paragraph / heading styles, bold, italic, underline,
 * strikethrough, alignment, lists, links, a details table, a divider, clear formatting, undo / redo and Insert field.
 * value: HTML with placeholders as {{key}}; inside the editor each placeholder is a field chip (its label, can't be
 * half-edited). tools: 'full' (email, pop-up, print) · 'chat' (WhatsApp: bold, italic, strikethrough, lists) ·
 * 'plain' (SMS: fields only). singleLine: a subject / title line — no toolbar, Enter does nothing, value is text.
 */
const TOOLSETS = {
  full: ['block', '|', 'bold', 'italic', 'underline', 'strikeThrough', '|', 'justifyLeft', 'justifyCenter', 'justifyRight', '|', 'insertUnorderedList', 'insertOrderedList', '|', 'link', 'table', 'hr', 'removeFormat', '|', 'undo', 'redo'],
  chat: ['bold', 'italic', 'strikeThrough', '|', 'insertUnorderedList', 'insertOrderedList', '|', 'removeFormat', '|', 'undo', 'redo'],
  plain: ['removeFormat', '|', 'undo', 'redo'],
};
const TOOL = {
  bold: { icon: Bold, label: 'Bold', key: 'Ctrl+B' },
  italic: { icon: Italic, label: 'Italic', key: 'Ctrl+I' },
  underline: { icon: Underline, label: 'Underline', key: 'Ctrl+U' },
  strikeThrough: { icon: Strikethrough, label: 'Strikethrough' },
  justifyLeft: { icon: AlignLeft, label: 'Align left' },
  justifyCenter: { icon: AlignCenter, label: 'Align centre' },
  justifyRight: { icon: AlignRight, label: 'Align right' },
  insertUnorderedList: { icon: List, label: 'Bulleted list' },
  insertOrderedList: { icon: ListOrdered, label: 'Numbered list' },
  link: { icon: Link2, label: 'Link' },
  table: { icon: Table2, label: 'Details table' },
  hr: { icon: Minus, label: 'Divider' },
  removeFormat: { icon: RemoveFormatting, label: 'Clear formatting' },
  undo: { icon: Undo2, label: 'Undo', key: 'Ctrl+Z' },
  redo: { icon: Redo2, label: 'Redo', key: 'Ctrl+Y' },
};
const BLOCKS = [
  { value: 'p', label: 'Normal text' },
  { value: 'h2', label: 'Heading' },
  { value: 'h3', label: 'Subheading' },
];
const STATEFUL = ['bold', 'italic', 'underline', 'strikeThrough', 'justifyLeft', 'justifyCenter', 'justifyRight', 'insertUnorderedList', 'insertOrderedList'];

const chip = (key, fields) => {
  const f = fields.find((x) => x.key === key);
  return `<span class="rte-field${f ? '' : ' is-bad'}${f?.sensitive ? ' is-sensitive' : ''}" contenteditable="false" data-key="${esc(key)}" title="${f ? esc(`{{${key}}}`) : 'Not in the data model'}">${esc(f?.label ?? key)}</span>`;
};
// read-only: a body (or, with text, a plain subject line) with its {{placeholders}} shown as field chips
export const fieldChipsHtml = (value, fields, { text = false } = {}) => (text ? esc(value ?? '') : String(value ?? '')).replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => chip(k, fields).replace(' contenteditable="false"', ''));
const toEditor = (value, fields, singleLine) => {
  const html = singleLine ? esc(value ?? '') : String(value ?? '');
  return html.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, k) => chip(k, fields));
};
function fromEditor(el, singleLine) {
  const c = el.cloneNode(true);
  c.querySelectorAll('.rte-field').forEach((n) => n.replaceWith(document.createTextNode(`{{${n.dataset.key}}}`)));
  if (singleLine) return c.textContent.replace(/\s*\n\s*/g, ' ').replace(/ /g, ' ');
  const html = c.innerHTML.replace(/ /g, '&nbsp;');
  return c.textContent.trim() || /<(table|hr|img)/i.test(html) ? html : '';
}

export default function RichTextEditor({ id, label, required, value, onChange, fields = [], tools = 'full', singleLine = false, placeholder, error, footer, onFocus, minRows = 6 }) {
  const area = useRef(null);
  const last = useRef(null);
  const range = useRef(null);
  const wrap = useRef(null);
  const [active, setActive] = useState({});
  const [block, setBlock] = useState('p');
  const [pop, setPop] = useState(null); // 'field' | 'link'
  const [find, setFind] = useState('');
  const [url, setUrl] = useState('https://');
  const [empty, setEmpty] = useState(!value);
  const [focused, setFocused] = useState(false);

  // value in from outside (first render, a reset, a template switch) → rebuild the editor's content
  useLayoutEffect(() => {
    if (!area.current || value === last.current) return;
    area.current.innerHTML = toEditor(value, fields, singleLine);
    last.current = value;
    setEmpty(!value);
  }, [value, fields, singleLine]);

  const emit = () => {
    const v = fromEditor(area.current, singleLine);
    last.current = v;
    setEmpty(!v);
    onChange?.(v);
  };
  const saveRange = () => {
    const sel = window.getSelection();
    if (sel?.rangeCount && area.current?.contains(sel.anchorNode)) range.current = sel.getRangeAt(0).cloneRange();
  };
  const restore = () => {
    area.current.focus();
    const sel = window.getSelection();
    if (range.current && area.current.contains(range.current.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(range.current);
    } else {
      // no caret yet: put it at the end
      const r = document.createRange();
      r.selectNodeContents(area.current);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    }
  };
  const readState = () => {
    if (singleLine) return;
    const next = {};
    STATEFUL.forEach((c) => {
      try {
        next[c] = document.queryCommandState(c);
      } catch {
        next[c] = false;
      }
    });
    setActive(next);
    const b = String(document.queryCommandValue('formatBlock') || 'p').toLowerCase().replace(/[<>]/g, '');
    setBlock(BLOCKS.some((x) => x.value === b) ? b : 'p');
  };

  useEffect(() => {
    const onSel = () => {
      if (!area.current?.contains(window.getSelection()?.anchorNode)) return;
      saveRange();
      readState();
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  });
  useEffect(() => {
    if (!pop) return undefined;
    const close = (e) => !wrap.current?.contains(e.target) && setPop(null);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [pop]);

  const exec = (cmd, arg) => {
    restore();
    document.execCommand('defaultParagraphSeparator', false, 'p');
    document.execCommand(cmd, false, arg);
    emit();
    readState();
  };
  const run = (t) => {
    if (t === 'link') {
      saveRange();
      const a = window.getSelection()?.anchorNode?.parentElement?.closest?.('a');
      setUrl(a?.getAttribute('href') ?? 'https://');
      setPop((p) => (p === 'link' ? null : 'link'));
      return;
    }
    if (t === 'table') return exec('insertHTML', '<table><tbody><tr><th>Label</th><td>Value</td></tr><tr><th>Label</th><td>Value</td></tr><tr><th>Label</th><td>Value</td></tr></tbody></table><p><br></p>');
    if (t === 'hr') return exec('insertHorizontalRule');
    if (t === 'removeFormat') {
      exec('removeFormat');
      return exec('formatBlock', '<p>');
    }
    return exec(t);
  };
  const insertField = (k) => {
    setPop(null);
    setFind('');
    exec('insertHTML', `${chip(k, fields)}&nbsp;`);
  };
  const applyLink = () => {
    const href = url.trim();
    setPop(null);
    if (!href || href === 'https://') return exec('unlink');
    const sel = (() => {
      restore();
      return String(window.getSelection() ?? '');
    })();
    if (sel) exec('createLink', href);
    else exec('insertHTML', `<a href="${esc(href)}">${esc(href)}</a>&nbsp;`);
  };

  const onKeyDown = (e) => {
    if (singleLine && e.key === 'Enter') e.preventDefault();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !singleLine && TOOLSETS[tools].includes('link')) {
      e.preventDefault();
      run('link');
    }
  };
  const onPaste = (e) => {
    // pasted text comes in plain — formatting is applied here, never carried in
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, singleLine ? text.replace(/\s*\n\s*/g, ' ') : text);
  };

  const shown = fields.filter((f) => !find.trim() || `${f.label} ${f.key}`.toLowerCase().includes(find.trim().toLowerCase()));
  const fieldButton = (
    <button type="button" className={`rte__fieldbtn${pop === 'field' ? ' is-open' : ''}`} onMouseDown={(e) => (e.preventDefault(), saveRange())} onClick={() => setPop((p) => (p === 'field' ? null : 'field'))} aria-haspopup="listbox" aria-expanded={pop === 'field'}>
      <Braces size={13} strokeWidth={2.2} />
      Insert field
    </button>
  );
  const labelId = id ? `${id}-label` : undefined;

  return (
    <div ref={wrap} className={`rte${singleLine ? ' rte--line' : ''}${focused ? ' is-focused' : ''}${error ? ' is-error' : ''}`}>
      {label && (
        <div className="rte__label">
          <span id={labelId}>
            {label}
            {required && <span className="field__req">*</span>}
          </span>
          {singleLine && fields.length > 0 && fieldButton}
        </div>
      )}
      <div className="rte__box">
        {!singleLine && (
          <div className="rte__bar" role="toolbar" aria-label={`${label ?? 'Message'} formatting`}>
            {TOOLSETS[tools].map((t, i) =>
              t === '|' ? (
                <i key={i} className="rte__sep" />
              ) : t === 'block' ? (
                <Select key={t} className="rte__block" aria-label="Text style" value={block} onMouseDown={saveRange} onChange={(e) => exec('formatBlock', `<${e.target.value}>`)}>
                  {BLOCKS.map((b) => (
                    <option key={b.value} value={b.value}>
                      {b.label}
                    </option>
                  ))}
                </Select>
              ) : (
                (() => {
                  const T = TOOL[t];
                  const Icon = T.icon;
                  return (
                    <button
                      key={t}
                      type="button"
                      className={`rte__tool${active[t] || (t === 'link' && pop === 'link') ? ' is-on' : ''}`}
                      title={T.key ? `${T.label} (${T.key})` : T.label}
                      aria-label={T.label}
                      aria-pressed={STATEFUL.includes(t) ? Boolean(active[t]) : undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => run(t)}
                    >
                      <Icon size={15} strokeWidth={2} />
                    </button>
                  );
                })()
              )
            )}
            {fields.length > 0 && <span className="rte__end">{fieldButton}</span>}
          </div>
        )}
        <div
          ref={area}
          id={id}
          className={`rte__area${empty ? ' is-empty' : ''}`}
          style={singleLine ? undefined : { minHeight: `${minRows * 1.6 + 1.6}em` }}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline={!singleLine}
          aria-labelledby={labelId}
          aria-invalid={Boolean(error)}
          data-placeholder={placeholder}
          onInput={emit}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onFocus={() => {
            setFocused(true);
            onFocus?.();
          }}
          onBlur={() => {
            setFocused(false);
            saveRange();
          }}
          onKeyUp={saveRange}
          onMouseUp={saveRange}
        />
        {pop === 'field' && (
          <div className="rte__pop rte__pop--fields" role="listbox" aria-label="Fields">
            <label className="rte__find">
              <Search size={13} />
              <input autoFocus value={find} placeholder="Find a field…" onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && shown[0] && (e.preventDefault(), insertField(shown[0].key))} />
            </label>
            <ul>
              {shown.map((f) => (
                <li key={f.key}>
                  <button type="button" role="option" aria-selected="false" onMouseDown={(e) => e.preventDefault()} onClick={() => insertField(f.key)}>
                    <b>{f.label}</b>
                    <small>
                      {f.sample}
                      {f.sensitive ? ' · masked on SMS' : ''}
                    </small>
                  </button>
                </li>
              ))}
              {!shown.length && <li className="rte__none">No field matches.</li>}
            </ul>
          </div>
        )}
        {pop === 'link' && (
          <div className="rte__pop rte__pop--link">
            <Link2 size={14} />
            <input autoFocus value={url} aria-label="Link address" onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => (e.key === 'Enter' ? (e.preventDefault(), applyLink()) : e.key === 'Escape' && setPop(null))} />
            <button type="button" className="rte__tool" aria-label="Apply link" onClick={applyLink}>
              <Check size={15} />
            </button>
            <button type="button" className="rte__tool" aria-label="Close" onClick={() => setPop(null)}>
              <X size={15} />
            </button>
          </div>
        )}
        {footer && <div className="rte__foot">{footer}</div>}
      </div>
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}
