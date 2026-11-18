import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { CircleDot, GitBranchPlus, Radio } from 'lucide-react';
import Button from './Button.jsx';
import {
  draftVersion,
  ensureDraft,
  findBrRule,
  isLocked,
  latestVersionNo,
  liveVersion,
  lockMessageOf,
  useBrRules,
} from '../data/businessRules.js';
import '../pages/BrInsights.css';
import './Modal.css';

/*
 * "Where should this change go?" — asked before a change is made to a live rule:
 *   This version (live vN, changed in place once approved)  or  A new version (vN+1, or the draft already open).
 * askWhere(key) → Promise<'live' | 'new' | null>; <BrWhereDialog/> (mounted once, by BrAlert) draws the pop-up.
 * It sits above the shared Modal (z-index 130) so it can be asked from inside another pop-up.
 */

let asking = null; // { key, resolve }
const subs = new Set();
const emit = () => subs.forEach((f) => f());
const subscribe = (f) => {
  subs.add(f);
  return () => subs.delete(f);
};

export function askWhere(key) {
  asking?.resolve(null);
  return new Promise((resolve) => {
    asking = { key, resolve, id: Date.now() };
    emit();
  });
}
function answer(value) {
  const a = asking;
  asking = null;
  emit();
  a?.resolve(value);
}

/*
 * 16 Nov 2026: a live rule is never changed in place. A change to a live rule always goes into a new version
 * (or the draft already open), so the question above is no longer asked. askWhere stays for a later use.
 */

/** For a template / use case / suggestion: always 'new' (the draft, created if needed) | { error } */
export async function chooseInto(key) {
  const rule = findBrRule(key);
  if (!rule) return { error: 'Rule not found.' };
  if (isLocked(rule)) return { error: lockMessageOf(rule) };
  return 'new';
}

/**
 * For + Add decision, Edit, a table row, a test: the version the change goes into.
 * Viewing a draft (or a change already staged on the live version) → that one. Otherwise the draft, created if needed.
 * → { ok, no } | { ok:false, error }
 */
export async function targetForChange(key, viewing) {
  const rule = findBrRule(key);
  if (!rule) return { ok: false, error: 'Rule not found.' };
  if (viewing?.state === 'Draft') return { ok: true, no: viewing.no };
  if (isLocked(rule)) return { ok: false, error: lockMessageOf(rule) };
  const res = ensureDraft(key);
  return res.ok ? { ok: true, no: res.version.no } : res;
}

export default function BrWhereDialog() {
  const a = useSyncExternalStore(subscribe, () => asking);
  useBrRules();
  const rule = a ? findBrRule(a.key) : null;
  const live = liveVersion(rule);
  const draft = draftVersion(rule);
  const [choice, setChoice] = useState('live');
  const cardRef = useRef(null);
  const [shownFor, setShownFor] = useState(null);
  if ((a?.id ?? null) !== shownFor) {
    setShownFor(a?.id ?? null);
    setChoice('live');
  }
  useEffect(() => {
    if (!a) return undefined;
    cardRef.current?.querySelector('input:checked')?.focus();
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      answer(null);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [a]);
  if (!a || !rule || !live) return null;
  const next = latestVersionNo(rule) + 1;
  const options = [
    {
      value: 'live',
      Icon: Radio,
      title: `This version: live v${live.no}`,
      text: live.pending
        ? `Add it to the change already waiting on v${live.no}. v${live.no} keeps running until it is approved.`
        : `v${live.no} keeps running. Your change waits for approval and goes live in v${live.no} once it's approved.`,
    },
    draft
      ? { value: 'new', Icon: CircleDot, title: `Draft v${draft.no}`, text: 'Add it to the draft that is already open.' }
      : { value: 'new', Icon: GitBranchPlus, title: 'A new version', text: `Start v${next} from live v${live.no}. v${live.no} keeps running until v${next} is approved.` },
  ];
  return createPortal(
    <div className="modal br-where" style={{ zIndex: 130 }}>
      <div className="modal__scrim" onClick={() => answer(null)} />
      <div ref={cardRef} className="modal__card modal__card--md" role="dialog" aria-modal="true" aria-labelledby="br-where-title">
        <h2 id="br-where-title" className="modal__title">
          Where should this change go?
        </h2>
        <p className="modal__desc">{rule.name}</p>
        <div className="modal__body">
          <div className="br-radios" role="radiogroup" aria-label="Where the change goes">
            {options.map(({ value, Icon, title, text }) => (
              <label key={value} className={`br-radio br-where__opt${choice === value ? ' is-on' : ''}`}>
                <input type="radio" name="br-where" checked={choice === value} onChange={() => setChoice(value)} />
                <span className="br-where__icon" aria-hidden="true">
                  <Icon size={15} />
                </span>
                <span className="br-radio__text">
                  <b>{title}</b>
                  <small>{text}</small>
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="modal__actions">
          <Button variant="neutral" block={false} onClick={() => answer(null)}>
            Cancel
          </Button>
          <Button block={false} onClick={() => answer(choice)}>
            Continue
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
