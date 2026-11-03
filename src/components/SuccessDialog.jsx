import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Copy } from 'lucide-react';
import Button from './Button.jsx';
import './SuccessDialog.css';

const SuccessContext = createContext(() => {});

// A one-shot burst of small pastel pieces around the badge (fixed layout so it never jitters between renders)
const COLORS = ['#8b5cc7', '#b79be0', '#2e9e6b', '#8fd3b0', '#f2b84b', '#f6d58f'];
const BURST = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2 + (i % 2 ? 0.15 : -0.1);
  const dist = 78 + (i % 4) * 14;
  return { dx: Math.round(Math.cos(angle) * dist), dy: Math.round(Math.sin(angle) * dist), rot: (i * 47) % 360, size: 6 + (i % 3) * 2, color: COLORS[i % COLORS.length], round: i % 3 !== 0 };
});

/**
 * Wrap the app once (inside the router). `useSuccess()(message, to, { record, title })` shows the success
 * card after a form is saved: "View record" opens `to`, "Back to list" goes one level up. Pass
 * `{ record: false }` when `to` is already a list page. Closing the card also goes to `to`.
 * Optional: `copy` (a reference) adds a "Copy Reference" button; `secondary: { label, to }` replaces
 * "Back to list"; `primaryLabel` replaces "View record".
 */
export function SuccessProvider({ children }) {
  const navigate = useNavigate();
  const [state, setState] = useState(null);

  const show = useCallback((message, to, { record = true, title, copy, secondary, primaryLabel } = {}) => {
    const approval = /approval/i.test(message);
    setState({ message, to, record, approval, title: title ?? (approval ? 'Submitted for approval' : 'Saved successfully'), copy, secondary, primaryLabel });
  }, []);

  const go = useCallback(
    (path) => {
      setState(null);
      if (path) navigate(path, { replace: true });
    },
    [navigate]
  );

  return (
    <SuccessContext.Provider value={show}>
      {children}
      {state && <SuccessCard state={state} onGo={go} />}
    </SuccessContext.Provider>
  );
}

function SuccessCard({ state, onGo }) {
  const primaryRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(state.copy).catch(() => {});
    setCopied(true);
  };
  const listPath = state.record ? state.to.replace(/\/[^/]+$/, '') : state.to;
  const [lead, ...rest] = state.message.split(/(?<=\.)\s+/);

  useEffect(() => {
    primaryRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onGo(state.to);
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onGo, state.to]);

  return createPortal(
    <div className="success" role="presentation">
      <div className="success__scrim" onClick={() => onGo(state.to)} />
      <div className="success__card" role="alertdialog" aria-modal="true" aria-labelledby="success-title" aria-describedby="success-desc">
        <div className="success__glow" aria-hidden="true" />

        <div className="success__badge" aria-hidden="true">
          <span className="success__ring success__ring--1" />
          <span className="success__ring success__ring--2" />
          <span className="success__disc">
            <svg viewBox="0 0 52 52" width="34" height="34" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
              <path className="success__tick" d="M14 27.5l8 8L38.5 18" />
            </svg>
          </span>
          {BURST.map((p, i) => (
            <i
              key={i}
              className={`success__bit${p.round ? ' is-round' : ''}`}
              style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--rot': `${p.rot}deg`, width: p.size, height: p.round ? p.size : p.size * 0.6, background: p.color }}
            />
          ))}
        </div>

        <h2 id="success-title" className="success__title">
          {state.title}
        </h2>
        <p id="success-desc" className="success__lead">
          {lead}
        </p>
        {rest.length > 0 && <p className="success__more">{rest.join(' ')}</p>}

        {state.approval && (
          <ol className="success__steps" aria-label="Progress">
            <li className="is-done">
              <span>
                <Check size={12} strokeWidth={3} />
              </span>
              Submitted
            </li>
            <li className="is-now">
              <span />
              Approval
            </li>
            <li>
              <span />
              Live
            </li>
          </ol>
        )}

        <div className="success__actions">
          {state.copy && (
            <Button variant="neutral" block={false} onClick={copy}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy Reference'}
            </Button>
          )}
          {state.secondary ? (
            <Button variant="neutral" block={false} onClick={() => onGo(state.secondary.to)}>
              {state.secondary.label}
            </Button>
          ) : (
            state.record && (
              <Button variant="neutral" block={false} onClick={() => onGo(listPath)}>
                Back to list
              </Button>
            )
          )}
          <Button ref={primaryRef} block={false} className="success__primary" onClick={() => onGo(state.to)}>
            {state.primaryLabel ?? (state.record ? 'View record' : 'Done')}
            {state.record && <ArrowRight size={15} />}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export const useSuccess = () => useContext(SuccessContext);
