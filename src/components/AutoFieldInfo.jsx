import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import InfoTip from './InfoTip.jsx';
import { describeField } from '../utils/fieldText.js';

/*
 * Every form field has a small ⓘ (16 Dec 2026). Fields that pass their own `info` keep it; every other field label
 * (component or hand-built, on any page, drawer or pop-up) gets one here, with a plain-words explanation from
 * describeField. Mounted once in the app shell: it watches the page for field labels and adds the icon at the end
 * of each label that sits beside a real input.
 */
const OWN_INFO = '.field__info, .lookup-field__info';
const CONTROL = 'input, textarea, select, button, [role="combobox"], [role="radiogroup"], [role="switch"], [contenteditable="true"]';

const textOf = (label) =>
  [...label.childNodes]
    .filter((n) => !(n.nodeType === 1 && n.matches('[data-auto-info], .field__req, .field__info, .lookup-field__info')))
    .map((n) => n.textContent)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

let nextKey = 0;

export default function AutoFieldInfo() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const known = new Map();
    let frame = 0;
    const scan = () => {
      frame = 0;
      let changed = false;
      known.forEach((it, label) => {
        if (!label.isConnected) {
          it.host.remove();
          known.delete(label);
          changed = true;
        }
      });
      document.querySelectorAll('.field__label, .toggle-field__label').forEach((label) => {
        const it = known.get(label);
        const own = [...label.querySelectorAll(OWN_INFO)].some((e) => !e.closest('[data-auto-info]'));
        const box = label.closest('.field, .toggle-field, .limit-choice') || label.parentElement;
        if (own || !box?.querySelector(CONTROL)) {
          if (it) {
            it.host.remove();
            known.delete(label);
            changed = true;
          }
          return;
        }
        const text = textOf(label);
        const tip = describeField(text);
        if (!tip) return;
        if (it) {
          if (it.text !== text) {
            known.set(label, { ...it, text, tip });
            changed = true;
          }
          // keep the icon last (after the required star) when the label's own content changes
          if (label.lastChild !== it.host) label.appendChild(it.host);
          return;
        }
        const host = document.createElement('span');
        host.dataset.autoInfo = '';
        host.className = 'field__auto-info';
        label.appendChild(host);
        known.set(label, { host, text, tip, key: `afi-${nextKey++}` });
        changed = true;
      });
      if (changed) setItems([...known.values()]);
    };
    const later = () => {
      if (!frame) frame = requestAnimationFrame(scan);
    };
    scan();
    const mo = new MutationObserver(later);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => {
      mo.disconnect();
      if (frame) cancelAnimationFrame(frame);
      known.forEach((it) => it.host.remove());
    };
  }, []);

  return items.map((it) => createPortal(<InfoTip text={it.tip} label={it.text} />, it.host, it.key));
}
