import { describe, expect, it } from 'vitest';
import {
  computeInvoiceTotals,
  deriveInvoiceStatus,
  deriveStockStatus,
  deriveVaccinationStatus,
  findAppointmentOverlap,
} from './businessRules';
import type { Appointment, SupplyItem, VaccinationRecord } from '@/types/domain';
import { createSeedDatabase } from '@/data/seedData';
import { validateClinicDatabase } from './storage';

describe('businessRules', () => {
  it('computes invoice totals accurately with discount clamping and INR rounding', () => {
    const res = computeInvoiceTotals({
      lineItems: [
        { id: '1', serviceCode: 'SRV-WEL', description: 'Check', category: 'Consultation', quantity: 2, unitPriceInr: 333.335 },
      ],
      discountInr: 100,
      payments: [{ id: 'p1', date: '2026-12-26', amountInr: 200, methodLabel: 'UPI (Demo)', referenceNote: 'R1', recordedBy: 'Cashier' }],
    });
    expect(res.subtotal).toBe(666.67);
    expect(res.discount).toBe(100);
    expect(res.netTotal).toBe(566.67);
    expect(res.paidTotal).toBe(200);
    expect(res.balanceDue).toBe(366.67);
  });

  it('derives invoice status correctly for partial, paid, voided, and draft', () => {
    expect(deriveInvoiceStatus('Draft', 500, 0)).toBe('Draft');
    expect(deriveInvoiceStatus('Voided', 500, 0)).toBe('Voided');
    expect(deriveInvoiceStatus('Posted', 500, 0)).toBe('Posted');
    expect(deriveInvoiceStatus('Posted', 500, 200)).toBe('Partial');
    expect(deriveInvoiceStatus('Posted', 500, 500)).toBe('Paid');
  });

  it('detects overlapping appointments for the same staff member', () => {
    const appts: Appointment[] = [
      {
        id: 'a1',
        refCode: 'APT-0001',
        animalId: 'p1',
        ownerId: 'o1',
        visitCategory: 'Wellness Check',
        assignedStaffId: 'st_vet1',
        branchId: 'br_adyar',
        scheduledAt: '2026-12-26T10:00',
        durationMinutes: 30,
        status: 'Scheduled',
        reasonNote: '',
        archived: false,
        createdAt: '',
        updatedAt: '',
      },
    ];
    expect(
      findAppointmentOverlap(appts, {
        assignedStaffId: 'st_vet1',
        scheduledAt: '2026-12-26T10:15',
        durationMinutes: 30,
      })?.id,
    ).toBe('a1');

    expect(
      findAppointmentOverlap(appts, {
        assignedStaffId: 'st_vet1',
        scheduledAt: '2026-12-26T10:30',
        durationMinutes: 30,
      }),
    ).toBeUndefined();

    expect(
      findAppointmentOverlap(appts, {
        assignedStaffId: 'st_vet2',
        scheduledAt: '2026-12-26T10:15',
        durationMinutes: 30,
      }),
    ).toBeUndefined();
  });

  it('derives stock status with quarantine, expired, and low stock priority', () => {
    const base: SupplyItem = {
      id: 's1',
      refCode: 'SUP-1',
      itemCode: 'ITM',
      itemName: 'Test',
      category: 'Consumables',
      unit: 'Boxes',
      batch: 'B1',
      expiryDate: '2027-06-01',
      quantity: 20,
      reorderPoint: 10,
      unitCostInr: 100,
      lastPurchaseRef: '',
      lastIssueRef: '',
      quarantined: false,
      movements: [],
      archived: false,
      createdAt: '',
      updatedAt: '',
    };
    expect(deriveStockStatus(base, '2026-12-26')).toBe('Available');
    expect(deriveStockStatus({ ...base, quantity: 10 }, '2026-12-26')).toBe('Low Stock');
    expect(deriveStockStatus({ ...base, expiryDate: '2026-12-01' }, '2026-12-26')).toBe('Expired');
    expect(deriveStockStatus({ ...base, quarantined: true }, '2026-12-26')).toBe('Quarantined');
  });

  it('derives vaccination status strictly from manually entered next date', () => {
    const base: VaccinationRecord = {
      id: 'v1',
      refCode: 'VAC-1',
      animalId: 'p1',
      vaccineLabel: 'Demo',
      administeredDate: '2026-01-01',
      manualNextDate: '2026-12-20',
      recorderStaffId: 'st_vet1',
      note: '',
      archived: false,
      createdAt: '',
      updatedAt: '',
    };
    expect(deriveVaccinationStatus(base, 14, '2026-12-26')).toBe('Overdue');
    expect(deriveVaccinationStatus({ ...base, manualNextDate: '2027-01-05' }, 14, '2026-12-26')).toBe('Due Soon');
    expect(deriveVaccinationStatus({ ...base, manualNextDate: '2027-05-01' }, 14, '2026-12-26')).toBe('Scheduled');
    expect(deriveVaccinationStatus({ ...base, manualNextDate: undefined }, 14, '2026-12-26')).toBe('Completed');
  });

  it('validates seed database schema and foreign keys', () => {
    const seed = createSeedDatabase();
    const res = validateClinicDatabase(seed);
    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it('rejects backup JSON with broken foreign key links', () => {
    const seed = createSeedDatabase();
    seed.patients[0].ownerId = 'missing_owner';
    const res = validateClinicDatabase(seed);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });
});
