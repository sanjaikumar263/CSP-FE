import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import './DialogContext.css';

const DialogContext = createContext(null);

export function DialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const resolverRef = useRef(null);

  const closeWithResult = useCallback((result) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setDialog(null);
    if (resolve) resolve(result);
  }, []);

  const showAlert = useCallback((message, options = {}) => {
    return new Promise((resolve) => {
      if (resolverRef.current) resolverRef.current(false);
      resolverRef.current = resolve;
      setDialog({
        mode: 'alert',
        title: options.title || 'Notice',
        message: String(message || ''),
        confirmText: options.confirmText || 'OK',
        variant: options.variant || 'info'
      });
    });
  }, []);

  const showConfirm = useCallback((message, options = {}) => {
    return new Promise((resolve) => {
      if (resolverRef.current) resolverRef.current(false);
      resolverRef.current = resolve;
      const msg = String(message || '');
      const isDestructive =
        options.variant === 'danger' ||
        (!options.variant && /\b(delete|remove|clear|empty|cancel)\b/i.test(msg));

      setDialog({
        mode: 'confirm',
        title: options.title || (isDestructive ? 'Please Confirm' : 'Confirm Action'),
        message: msg,
        confirmText: options.confirmText || (isDestructive ? 'Yes, Proceed' : 'Confirm'),
        cancelText: options.cancelText || 'Cancel',
        variant: isDestructive ? 'danger' : 'info'
      });
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeWithResult(dialog.mode === 'confirm' ? false : true);
      } else if (e.key === 'Enter' && dialog.mode === 'alert') {
        e.preventDefault();
        closeWithResult(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dialog, closeWithResult]);

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm }}>
      {children}

      {dialog && (
        <div
          className="app-dialog-backdrop"
          role="presentation"
          onClick={() => closeWithResult(dialog.mode === 'confirm' ? false : true)}
        >
          <div
            className="app-dialog-card"
            role={dialog.mode === 'confirm' ? 'alertdialog' : 'dialog'}
            aria-modal="true"
            aria-labelledby="app-dialog-title"
            aria-describedby="app-dialog-desc"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="app-dialog-header">
              <span className={`app-dialog-icon ${dialog.variant}`}>
                {dialog.variant === 'danger' ? '!' : 'i'}
              </span>
              <h3 id="app-dialog-title" className="app-dialog-title">
                {dialog.title}
              </h3>
            </div>

            <p id="app-dialog-desc" className="app-dialog-message">
              {dialog.message}
            </p>

            <div className="app-dialog-actions">
              {dialog.mode === 'confirm' && (
                <button
                  type="button"
                  className="app-dialog-btn app-dialog-btn-cancel"
                  onClick={() => closeWithResult(false)}
                >
                  {dialog.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus
                className={`app-dialog-btn ${
                  dialog.variant === 'danger' ? 'app-dialog-btn-danger' : 'app-dialog-btn-primary'
                }`}
                onClick={() => closeWithResult(true)}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog() {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used within a DialogProvider');
  }
  return ctx;
}
