import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, isValid } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatInr(amount: number): string {
  const rounded = Math.round((Number.isFinite(amount) ? amount : 0) * 100) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded);
}

export function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export function formatDateDisplay(
  dateStr: string | undefined,
  pattern: string = 'dd MMM yyyy',
): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  return format(parsed, pattern);
}

export function formatDateTimeDisplay(dateTimeStr: string | undefined): string {
  if (!dateTimeStr) return '—';
  const parsed = parseISO(dateTimeStr);
  if (!isValid(parsed)) return dateTimeStr;
  return format(parsed, 'dd MMM yyyy, hh:mm a');
}

export function formatTimeDisplay(dateTimeStr: string | undefined): string {
  if (!dateTimeStr) return '—';
  const parsed = parseISO(dateTimeStr);
  if (!isValid(parsed)) return dateTimeStr;
  return format(parsed, 'hh:mm a');
}

export function todayIsoDate(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function nowIsoLocal(): string {
  return format(new Date(), "yyyy-MM-dd'T'HH:mm");
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function nextRefCode(prefix: string, existingCodes: string[], pad = 4): string {
  let maxNum = 0;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^${escaped}-(\\d+)$`);
  for (const code of existingCodes) {
    const match = code.match(regex);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(pad, '0')}`;
}

export function daysBetween(fromDate: string, toDate: string): number {
  const a = parseISO(fromDate);
  const b = parseISO(toDate);
  if (!isValid(a) || !isValid(b)) return 0;
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
