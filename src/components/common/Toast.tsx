import React from 'react';
import { useApp } from '../../context/AppContext';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[110] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        let icon = <Info className="w-4 h-4 text-brand-strong shrink-0" />;
        let borderClass = '';

        if (toast.type === 'success') {
          icon = <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />;
          borderClass = '!border-success/35';
        } else if (toast.type === 'error') {
          icon = <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />;
          borderClass = '!border-destructive/35';
        } else {
          icon = <Info className="w-4 h-4 text-brand-strong shrink-0 mt-0.5" />;
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-[2px] glass-popover text-popover-foreground ${borderClass} anim-toast-in text-xs`}
          >
            {icon}
            <div className="flex-1 leading-relaxed">{toast.message}</div>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
