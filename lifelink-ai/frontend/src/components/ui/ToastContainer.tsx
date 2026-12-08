'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useLifeLink } from '@/context/LifeLinkContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useLifeLink();

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-20 left-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-96"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="glass-panel pointer-events-auto flex items-start gap-3 rounded-xl p-3.5 text-slate-100"
          >
            {toast.type === 'error' && <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#F04452]" />}
            {toast.type === 'success' && <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#20C997]" />}
            {toast.type === 'info' && <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#16C7E8]" />}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">{toast.title}</p>
              {toast.description && <p className="mt-0.5 text-xs text-slate-300">{toast.description}</p>}
            </div>
            <button
              type="button"
              aria-label={`Dismiss notification ${toast.title}`}
              onClick={() => dismissToast(toast.id)}
              className="focus-ring rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
