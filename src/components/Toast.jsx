import { createContext, useCallback, useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import './Toast.css';

const ToastContext = createContext(() => {});

const DURATION = 3200;
const RICH_DURATION = 6500;

// Wrap the app once; call `useToast()(message)` anywhere to show a short confirmation.
// `{ tone: 'warning' }` shows an amber warning icon instead of the green tick.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const show = useCallback(
    (message, opts = {}) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, message, ...opts }]);
      setTimeout(() => dismiss(id), opts.title ? RICH_DURATION : DURATION);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      {createPortal(
        <>
        <div className="toasts toasts--top" role="status" aria-live="polite">
          {toasts.filter((t) => t.title).map((t) => (
            <div key={t.id} className={`toast${t.title ? ' toast--rich' : ''}`}>
              {t.title ? (
                <span className="toast__badge" aria-hidden="true">
                  <svg viewBox="0 0 52 52" width="22" height="22" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
                    <path className="toast__tick" d="M14 27.5l8 8L38.5 18" />
                  </svg>
                </span>
              ) : (
                <CheckCircle2 size={18} className="toast__icon" />
              )}
              <span className="toast__msg">
                {t.title && <b className="toast__title">{t.title}</b>}
                {t.message}
              </span>
              <button type="button" className="toast__close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
                <X size={14} />
              </button>
              {t.title && <i className="toast__bar" style={{ animationDuration: `${RICH_DURATION}ms` }} />}
            </div>
          ))}
        </div>
        <div className="toasts" role="status" aria-live="polite">
          {toasts.filter((t) => !t.title).map((t) => (
            <div key={t.id} className={`toast${t.tone === 'warning' ? ' toast--warning' : ''}`}>
              {t.tone === 'warning' ? <AlertTriangle size={18} className="toast__icon" /> : <CheckCircle2 size={18} className="toast__icon" />}
              <span className="toast__msg">{t.message}</span>
              <button type="button" className="toast__close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
        </>,
        document.body
      )}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
