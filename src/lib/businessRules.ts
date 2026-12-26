import { parseISO, addMinutes, isBefore, isAfter, isValid } from 'date-fns';
import type {
  Appointment,
  InvoiceRecord,
  InvoiceStatus,
  StockStatus,
  SupplyItem,
  VaccinationRecord,
  VaccinationStatus,
} from '@/types/domain';
import { daysBetween, roundMoney, todayIsoDate } from './utils';

export function computeInvoiceTotals(invoice: Pick<InvoiceRecord, 'lineItems' | 'discountInr' | 'payments'>) {
  const subtotal = roundMoney(
    invoice.lineItems.reduce((sum, line) => sum + line.quantity * line.unitPriceInr, 0),
  );
  const discount = roundMoney(Math.max(0, Math.min(invoice.discountInr, subtotal)));
  const netTotal = roundMoney(Math.max(0, subtotal - discount));
  const paidTotal = roundMoney(
    invoice.payments.reduce((sum, p) => sum + Math.max(0, p.amountInr), 0),
  );
  const balanceDue = roundMoney(Math.max(0, netTotal - paidTotal));
  return { subtotal, discount, netTotal, paidTotal, balanceDue };
}

export function deriveInvoiceStatus(
  currentStatus: InvoiceStatus,
  netTotal: number,
  paidTotal: number,
): InvoiceStatus {
  if (currentStatus === 'Voided' || currentStatus === 'Reversed' || currentStatus === 'Draft') {
    return currentStatus;
  }
  if (paidTotal >= netTotal && netTotal > 0) return 'Paid';
  if (paidTotal > 0 && paidTotal < netTotal) return 'Partial';
  return 'Posted';
}

export function deriveStockStatus(item: SupplyItem, referenceDate: string = todayIsoDate()): StockStatus {
  if (item.archived) return 'Archived';
  if (item.quarantined) return 'Quarantined';
  if (item.expiryDate && daysBetween(referenceDate, item.expiryDate) < 0) return 'Expired';
  if (item.quantity <= item.reorderPoint) return 'Low Stock';
  return 'Available';
}

export function deriveVaccinationStatus(
  rec: VaccinationRecord,
  warningDays: number = 14,
  referenceDate: string = todayIsoDate(),
): VaccinationStatus {
  if (rec.archived) return 'Archived';
  if (!rec.manualNextDate) return 'Completed';
  const diff = daysBetween(referenceDate, rec.manualNextDate);
  if (diff < 0) return 'Overdue';
  if (diff <= warningDays) return 'Due Soon';
  return 'Scheduled';
}

export function findAppointmentOverlap(
  appointments: Appointment[],
  candidate: {
    id?: string;
    assignedStaffId: string;
    scheduledAt: string;
    durationMinutes: number;
  },
): Appointment | undefined {
  const start = parseISO(candidate.scheduledAt);
  if (!isValid(start)) return undefined;
  const end = addMinutes(start, Math.max(5, candidate.durationMinutes));

  return appointments.find((appt) => {
    if (appt.archived) return false;
    if (candidate.id && appt.id === candidate.id) return false;
    if (appt.status === 'Cancelled' || appt.status === 'Completed') return false;
    if (appt.assignedStaffId !== candidate.assignedStaffId) return false;
    const otherStart = parseISO(appt.scheduledAt);
    if (!isValid(otherStart)) return false;
    const otherEnd = addMinutes(otherStart, Math.max(5, appt.durationMinutes));
    // overlap if start < otherEnd && end > otherStart
    return isBefore(start, otherEnd) && isAfter(end, otherStart);
  });
}

export function getAllowedAppointmentTransitions(status: Appointment['status']): Appointment['status'][] {
  switch (status) {
    case 'Scheduled':
    case 'Rescheduled':
      return ['Checked-In', 'Rescheduled', 'Cancelled'];
    case 'Checked-In':
      return ['In-Consult', 'Rescheduled', 'Cancelled'];
    case 'In-Consult':
      return ['Completed', 'Cancelled'];
    case 'Completed':
      return [];
    case 'Cancelled':
      return ['Rescheduled'];
    default:
      return [];
  }
}

export function isStockExpiringSoon(item: SupplyItem, days = 45, referenceDate = todayIsoDate()): boolean {
  if (!item.expiryDate || item.archived) return false;
  const diff = daysBetween(referenceDate, item.expiryDate);
  return diff >= 0 && diff <= days;
}
