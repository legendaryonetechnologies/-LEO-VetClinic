import { useState } from 'react';
import { PawPrint } from 'lucide-react';
import { cn } from '@/lib/utils';

export function BrandLogo({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sage-100 ring-1 ring-sage-200 dark:bg-slate-800 dark:ring-slate-700">
        {!imgFailed ? (
          <img
            src="https://www.legendaryone.in/logo.png"
            alt="Legendary One logo"
            className="h-7 w-7 object-contain"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <PawPrint className="h-5 w-5 text-clinicblue-900 dark:text-sage-300" />
        )}
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[15px] font-extrabold tracking-tight text-clinicblue-900 dark:text-white">
            LEO VetClinic
          </div>
          <div className="truncate text-[10.5px] font-medium text-sage-700 dark:text-sage-300">
            Clinic Administration
          </div>
        </div>
      )}
    </div>
  );
}
