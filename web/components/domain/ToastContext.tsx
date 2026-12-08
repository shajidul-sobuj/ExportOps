'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertOctagon, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
});

let nextToastId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = 'success') => {
      const id = nextToastId++;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      setTimeout(() => {
        dismiss(id);
      }, 4000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="print:hidden fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto rounded-xl border px-3.5 py-2.5 shadow-xl backdrop-blur-md flex items-center gap-2.5 text-xs font-medium transition-all ${
              t.tone === 'error'
                ? 'bg-surface-1/95 border-rose-500/40 text-rose-700 dark:text-rose-200'
                : t.tone === 'info'
                  ? 'bg-surface-1/95 border-line-strong text-ink-1'
                  : 'bg-surface-1/95 border-[#41B784]/50 text-[#165144] dark:text-[#D2E3AA]'
            }`}
          >
            {t.tone === 'error' ? (
              <AlertOctagon className="w-4 h-4 text-[#DD5555] shrink-0" />
            ) : t.tone === 'info' ? (
              <Info className="w-4 h-4 text-[#165144] dark:text-[#41B784] shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#41B784] shrink-0" />
            )}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="p-0.5 rounded text-ink-3 hover:text-ink-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
