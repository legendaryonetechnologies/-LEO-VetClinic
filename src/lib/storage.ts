import { z } from 'zod';
import { createSeedDatabase } from '@/data/seedData';
import type { ClinicDatabase } from '@/types/domain';

export const STORAGE_KEY = 'leo_vetclinic_db_v1';

const backupSchema = z.object({
  schemaVersion: z.number().int().min(1),
  seededAt: z.string(),
  lastSavedAt: z.string(),
  activeRoleId: z.enum(['clinic_manager', 'veterinarian', 'receptionist', 'assistant', 'cashier']),
  owners: z.array(z.object({ id: z.string(), refCode: z.string(), ownerAlias: z.string() }).passthrough()),
  patients: z.array(z.object({ id: z.string(), animalId: z.string(), ownerId: z.string(), petName: z.string() }).passthrough()),
  appointments: z.array(z.object({ id: z.string(), refCode: z.string(), animalId: z.string(), ownerId: z.string() }).passthrough()),
  encounters: z.array(z.object({ id: z.string(), refCode: z.string(), appointmentId: z.string(), animalId: z.string() }).passthrough()),
  vaccinations: z.array(z.object({ id: z.string(), refCode: z.string(), animalId: z.string() }).passthrough()),
  supplies: z.array(z.object({ id: z.string(), refCode: z.string(), itemCode: z.string(), quantity: z.number() }).passthrough()),
  invoices: z.array(z.object({ id: z.string(), invoiceNo: z.string(), animalId: z.string(), ownerId: z.string(), lineItems: z.array(z.any()) }).passthrough()),
  followUps: z.array(z.object({ id: z.string(), refCode: z.string(), animalId: z.string(), ownerId: z.string() }).passthrough()),
  staff: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  branches: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  services: z.array(z.object({ id: z.string(), code: z.string(), defaultPriceInr: z.number() }).passthrough()),
  dictionaries: z.any(),
  settings: z.object({ clinicName: z.string(), currency: z.string() }).passthrough(),
  activityLog: z.array(z.any()),
  notifications: z.array(z.any()),
});

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  data?: ClinicDatabase;
}

export function validateClinicDatabase(raw: unknown): ValidationResult {
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`),
    };
  }

  const db = raw as ClinicDatabase;
  const errors: string[] = [];

  const ownerIds = new Set(db.owners.map((o) => o.id));
  const patientIds = new Set(db.patients.map((p) => p.id));
  const appointmentIds = new Set(db.appointments.map((a) => a.id));

  for (const p of db.patients) {
    if (!ownerIds.has(p.ownerId)) {
      errors.push(`Patient ${p.animalId} references missing owner ID "${p.ownerId}".`);
    }
  }
  for (const a of db.appointments) {
    if (!patientIds.has(a.animalId)) {
      errors.push(`Appointment ${a.refCode} references missing animal ID "${a.animalId}".`);
    }
    if (!ownerIds.has(a.ownerId)) {
      errors.push(`Appointment ${a.refCode} references missing owner ID "${a.ownerId}".`);
    }
  }
  for (const e of db.encounters) {
    if (!appointmentIds.has(e.appointmentId)) {
      errors.push(`Encounter ${e.refCode} references missing appointment ID "${e.appointmentId}".`);
    }
    if (!patientIds.has(e.animalId)) {
      errors.push(`Encounter ${e.refCode} references missing animal ID "${e.animalId}".`);
    }
  }
  for (const v of db.vaccinations) {
    if (!patientIds.has(v.animalId)) {
      errors.push(`Vaccination ${v.refCode} references missing animal ID "${v.animalId}".`);
    }
  }
  for (const inv of db.invoices) {
    if (!patientIds.has(inv.animalId)) {
      errors.push(`Invoice ${inv.invoiceNo} references missing animal ID "${inv.animalId}".`);
    }
    if (!ownerIds.has(inv.ownerId)) {
      errors.push(`Invoice ${inv.invoiceNo} references missing owner ID "${inv.ownerId}".`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors: errors.slice(0, 10) };
  }
  return { valid: true, errors: [], data: db };
}

export function loadDatabase(): ClinicDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      return seed;
    }
    const parsed = JSON.parse(raw);
    const check = validateClinicDatabase(parsed);
    if (check.valid && check.data) {
      return check.data;
    }
    console.warn('Stored database failed validation, keeping seed fallback:', check.errors);
    return createSeedDatabase();
  } catch {
    return createSeedDatabase();
  }
}

export function saveDatabase(db: ClinicDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...db, lastSavedAt: new Date().toISOString() }));
  } catch (err) {
    console.error('Failed to persist database to localStorage:', err);
  }
}
