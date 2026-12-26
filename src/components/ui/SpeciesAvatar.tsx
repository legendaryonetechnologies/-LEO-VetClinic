import { Dog, Cat, Bird, Rabbit, PawPrint } from 'lucide-react';
import type { SpeciesType } from '@/types/domain';
import { cn } from '@/lib/utils';

const COLOR_MAP: Record<SpeciesType, string> = {
  Canine: 'bg-clinicblue-100 text-clinicblue-800 dark:bg-clinicblue-900/50 dark:text-clinicblue-200',
  Feline: 'bg-sage-100 text-sage-800 dark:bg-sage-900/50 dark:text-sage-200',
  Avian: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
  Lagomorph: 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-200',
  Other: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function SpeciesAvatar({
  species,
  size = 'md',
}: {
  species: SpeciesType;
  size?: 'sm' | 'md' | 'lg';
}) {
  const Icon =
    species === 'Canine'
      ? Dog
      : species === 'Feline'
        ? Cat
        : species === 'Avian'
          ? Bird
          : species === 'Lagomorph'
            ? Rabbit
            : PawPrint;

  const sizeClass =
    size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-2xl' : 'h-10 w-10 rounded-xl';
  const iconClass = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  return (
    <div className={cn('flex shrink-0 items-center justify-center', sizeClass, COLOR_MAP[species])}>
      <Icon className={iconClass} />
    </div>
  );
}
