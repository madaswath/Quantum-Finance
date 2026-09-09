import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, Loader2, X } from 'lucide-react';

export type ToastType = 'success' | 'info' | 'warning' | 'error' | 'pending';

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  durationMs?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => string;
  dismissToast: (id: string) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const newToast: ToastItem = { ...toast, id };
      setToasts((prev) => [...prev, newToast]);

      const duration = toast.durationMs ?? (toast.type === 'error' ? 6000 : 4000);
      if (toast.type !== 'pending') {
        setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
      return id;
    },
    [dismissToast]
  );

  const success = useCallback((title: string, message?: string) => {
    showToast({ type: 'success', title, message });
  }, [showToast]);

  const error = useCallback((title: string, message?: string) => {
    showToast({ type: 'error', title, message });
  }, [showToast]);

  const warning = useCallback((title: string, message?: string) => {
    showToast({ type: 'warning', title, message });
  }, [showToast]);

  const info = useCallback((title: string, message?: string) => {
    showToast({ type: 'info', title, message });
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast, success, error, warning, info }}>
      {children}
      {/* Global Toast Container */}
      <div
        aria-live="polite"
        className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none font-sans"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border shadow-lg animate-fade-in backdrop-blur-md transition-all ${
              t.type === 'success'
                ? 'bg-surface border-success-border text-pf-text'
                : t.type === 'error'
                ? 'bg-surface border-danger-border text-pf-text'
                : t.type === 'warning'
                ? 'bg-surface border-warning-border text-pf-text'
                : t.type === 'pending'
                ? 'bg-surface border-brand-border text-pf-text'
                : 'bg-surface border-border-strong text-pf-text'
            }`}
          >
            <div className="flex-shrink-0 mt-0.5">
              {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-success" />}
              {t.type === 'error' && <AlertCircle className="w-5 h-5 text-danger" />}
              {t.type === 'warning' && <AlertTriangle className="w-5 h-5 text-warning" />}
              {t.type === 'pending' && <Loader2 className="w-5 h-5 text-brand animate-spin" />}
              {t.type === 'info' && <Info className="w-5 h-5 text-info" />}
            </div>

            <div className="flex-1 min-w-0">
              <h5 className="text-xs font-bold pf-text">{t.title}</h5>
              {t.message && <p className="text-[11px] pf-text-muted mt-0.5 line-clamp-2">{t.message}</p>}
              {t.action && (
                <button
                  onClick={t.action.onClick}
                  className="mt-1.5 text-[11px] font-bold text-brand hover:underline block"
                >
                  {t.action.label}
                </button>
              )}
            </div>

            <button
              onClick={() => dismissToast(t.id)}
              className="p-1 rounded-lg text-pf-text-muted hover:pf-text hover:bg-surface-muted transition-colors flex-shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
