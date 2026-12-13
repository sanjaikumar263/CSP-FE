import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import './ToastContext.css';

const ToastContext = createContext(null);

const MAX_TOASTS = 4;
const DEDUPE_WINDOW_MS = 3500;
const DEFAULT_DURATION_MS = 5000;

let nextToastId = 1;
const listeners = new Set();
const recentToasts = new Map();

function publishToast(payload) {
  const type = payload.type || 'error';
  const title = payload.title || (type === 'error' ? 'API Error' : 'Notice');
  const message = String(payload.message || '').trim();
  if (!message) return null;

  const dedupeKey = `${type}::${title}::${message.toLowerCase()}`;
  const now = Date.now();
  const lastShownAt = recentToasts.get(dedupeKey);
  if (lastShownAt && now - lastShownAt < DEDUPE_WINDOW_MS) {
    return null;
  }
  recentToasts.set(dedupeKey, now);

  // Prune stale dedupe entries
  if (recentToasts.size > 40) {
    for (const [k, ts] of recentToasts.entries()) {
      if (now - ts > DEDUPE_WINDOW_MS * 2) recentToasts.delete(k);
    }
  }

  const toast = {
    id: nextToastId++,
    type,
    title,
    message,
    status: payload.status || null,
    duration: payload.duration ?? DEFAULT_DURATION_MS
  };

  listeners.forEach((fn) => fn(toast));
  return toast.id;
}

export function toastError(message, options = {}) {
  return publishToast({ ...options, type: 'error', message });
}

export function toastSuccess(message, options = {}) {
  return publishToast({ ...options, type: 'success', title: options.title || 'Success', message });
}

export function toastWarning(message, options = {}) {
  return publishToast({ ...options, type: 'warning', title: options.title || 'Warning', message });
}

export function toastInfo(message, options = {}) {
  return publishToast({ ...options, type: 'info', title: options.title || 'Info', message });
}

function ToastItem({ toast, onDismiss }) {
  const timerRef = useRef(null);
  const remainingRef = useRef(toast.duration);
  const startedAtRef = useRef(Date.now());

  const startTimer = useCallback(() => {
    if (!toast.duration || toast.duration <= 0) return;
    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      onDismiss(toast.id);
    }, remainingRef.current);
  }, [toast.id, toast.duration, onDismiss]);

  const pauseTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(400, remainingRef.current - elapsed);
    }
  }, []);

  useEffect(() => {
    startTimer();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [startTimer]);

  return (
    <div
      className={`csp-toast csp-toast-${toast.type}`}
      role={toast.type === 'error' ? 'alert' : 'status'}
      onMouseEnter={pauseTimer}
      onMouseLeave={startTimer}
    >
      <div className="csp-toast-icon" aria-hidden="true">
        {toast.type === 'error' ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        ) : toast.type === 'success' ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        ) : toast.type === 'warning' ? (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
        )}
      </div>

      <div className="csp-toast-body">
        <div className="csp-toast-head">
          <strong className="csp-toast-title">{toast.title}</strong>
          {toast.status && <span className="csp-toast-status">{toast.status}</span>}
        </div>
        <p className="csp-toast-msg">{toast.message}</p>
      </div>

      <button
        type="button"
        className="csp-toast-close"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
      >
        ✕
      </button>

      {toast.duration > 0 && (
        <div
          className="csp-toast-progress"
          style={{ animationDuration: `${toast.duration}ms` }}
        />
      )}
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const handleNewToast = (toast) => {
      setToasts((prev) => {
        const next = [toast, ...prev];
        return next.slice(0, MAX_TOASTS);
      });
    };

    listeners.add(handleNewToast);
    return () => {
      listeners.delete(handleNewToast);
    };
  }, []);

  const showToast = useCallback((message, type = 'info', options = {}) => {
    return publishToast({ ...options, type, message });
  }, []);

  return (
    <ToastContext.Provider
      value={{
        showToast,
        showError: toastError,
        showSuccess: toastSuccess,
        showWarning: toastWarning,
        showInfo: toastInfo,
        dismissToast
      }}
    >
      {children}

      {toasts.length > 0 && (
        <div className="csp-toast-viewport" aria-live="assertive" aria-atomic="false">
          {toasts.map((t) => (
            <ToastItem key={t.id} toast={t} onDismiss={dismissToast} />
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
