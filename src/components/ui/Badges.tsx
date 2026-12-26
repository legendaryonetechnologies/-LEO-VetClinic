import { cn } from '@/lib/utils';

const STATUS_STYLES: Record<string, string> = {
  Active: 'bg-sage-100 text-sage-800 border-sage-200 dark:bg-sage-900/40 dark:text-sage-200 dark:border-sage-800',
  Completed: 'bg-sage-100 text-sage-800 border-sage-200 dark:bg-sage-900/40 dark:text-sage-200 dark:border-sage-800',
  Finalized: 'bg-sage-100 text-sage-800 border-sage-200 dark:bg-sage-900/40 dark:text-sage-200 dark:border-sage-800',
  Reviewed: 'bg-clinicblue-100 text-clinicblue-800 border-clinicblue-200 dark:bg-clinicblue-900/40 dark:text-clinicblue-200 dark:border-clinicblue-800',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800',
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800',
  Scheduled: 'bg-clinicblue-50 text-clinicblue-800 border-clinicblue-200 dark:bg-clinicblue-900/30 dark:text-clinicblue-200 dark:border-clinicblue-800',
  Posted: 'bg-clinicblue-50 text-clinicblue-800 border-clinicblue-200 dark:bg-clinicblue-900/30 dark:text-clinicblue-200 dark:border-clinicblue-800',
  'Checked-In': 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800',
  'In-Consult': 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800',
  Monitoring: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800',
  Partial: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800',
  'Due Soon': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800',
  'Low Stock': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800',
  'Pending Review': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800',
  Rescheduled: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800',
  'Reminded (Demo)': 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800',
  Open: 'bg-clinicblue-50 text-clinicblue-800 border-clinicblue-200 dark:bg-clinicblue-900/30 dark:text-clinicblue-200 dark:border-clinicblue-800',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800',
  Expired: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800',
  Quarantined: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800',
  Voided: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800',
  Reversed: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-800',
  Draft: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  Archived: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  Dismissed: 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight',
        STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200',
        className,
      )}
    >
      {status}
    </span>
  );
}

export function DemoBadge({ label = 'DEMO' }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded border border-amber-300/80 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:border-amber-700/60 dark:bg-amber-900/30 dark:text-amber-200">
      {label}
    </span>
  );
}
