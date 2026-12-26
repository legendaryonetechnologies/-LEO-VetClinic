import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useClinicStore } from '@/store/useClinicStore';
import { cn } from '@/lib/utils';

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
};

const STYLES = {
  success: 'border-emerald-200 bg-emerald-50/95 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/95 dark:text-emerald-100',
  error: 'border-rose-200 bg-rose-50/95 text-rose-900 dark:border-rose-800 dark:bg-rose-950/95 dark:text-rose-100',
  warning: 'border-amber-200 bg-amber-50/95 text-amber-900 dark:border-amber-800 dark:bg-amber-950/95 dark:text-amber-100',
  info: 'border-clinicblue-200 bg-clinicblue-50/95 text-clinicblue-900 dark:border-clinicblue-800 dark:bg-slate-900/95 dark:text-slate-100',
};

export function ToastContainer() {
  const toasts = useClinicStore((s) => s.toasts);
  const dismiss = useClinicStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {toasts.map((t) => {
        const Icon = ICONS[t.type];
        return (
          <div
            key={t.id}
            role="status"
            className={cn(
              'flex items-start gap-2.5 rounded-xl border p-3.5 shadow-card backdrop-blur-sm transition-all',
              STYLES[t.type],
            )}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold leading-tight">{t.title}</div>
              {t.description && (
                <div className="mt-0.5 text-xs opacity-85">{t.description}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="rounded p-0.5 opacity-60 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
