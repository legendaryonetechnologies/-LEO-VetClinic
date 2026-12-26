import { create } from 'zustand';
import type {
  ActivityLogEntry,
  AnimalPatient,
  Appointment,
  BusinessSettings,
  ClinicDatabase,
  DictionaryConfig,
  EncounterRecord,
  FollowUpTask,
  InvoiceRecord,
  ModuleKey,
  NotificationItem,
  OwnerProfile,
  PaymentEntry,
  RoleId,
  ServiceCatalogItem,
  SupplyItem,
  VaccinationRecord,
} from '@/types/domain';
import { createSeedDatabase } from '@/data/seedData';
import { ROLES } from '@/config/permissions';
import { loadDatabase, saveDatabase, validateClinicDatabase } from '@/lib/storage';
import {
  computeInvoiceTotals,
  deriveInvoiceStatus,
  findAppointmentOverlap,
} from '@/lib/businessRules';
import { generateId, nextRefCode, nowIsoLocal, todayIsoDate } from '@/lib/utils';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}

interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface ClinicState {
  db: ClinicDatabase;
  toasts: ToastMessage[];
  activeBranchFilter: string; // 'all' or branchId
  // Toast helpers
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  // Session / Role / Branch
  setActiveRole: (roleId: RoleId) => void;
  setActiveBranchFilter: (branchId: string) => void;
  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  // Owners
  saveOwner: (
    payload: Omit<OwnerProfile, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'archived'> & { id?: string; refCode?: string },
  ) => ActionResult<OwnerProfile>;
  toggleArchiveOwner: (id: string) => ActionResult;
  // Patients
  savePatient: (
    payload: Omit<AnimalPatient, 'id' | 'animalId' | 'createdAt' | 'updatedAt' | 'archived'> & { id?: string; animalId?: string },
  ) => ActionResult<AnimalPatient>;
  toggleArchivePatient: (id: string) => ActionResult;
  // Appointments
  saveAppointment: (
    payload: Omit<Appointment, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'archived'> & { id?: string; refCode?: string },
  ) => ActionResult<Appointment>;
  updateAppointmentStatus: (
    id: string,
    status: Appointment['status'],
    note?: string,
  ) => ActionResult<Appointment>;
  toggleArchiveAppointment: (id: string) => ActionResult;
  // Encounters
  saveEncounter: (
    payload: Omit<EncounterRecord, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'archived' | 'revisions'> & {
      id?: string;
      refCode?: string;
      revisionSummary?: string;
    },
  ) => ActionResult<EncounterRecord>;
  reviewEncounter: (id: string, nextStatus: 'Reviewed' | 'Finalized') => ActionResult<EncounterRecord>;
  toggleArchiveEncounter: (id: string) => ActionResult;
  // Vaccinations
  saveVaccination: (
    payload: Omit<VaccinationRecord, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'archived'> & { id?: string; refCode?: string },
  ) => ActionResult<VaccinationRecord>;
  simulateVaccinationReminder: (id: string) => ActionResult;
  toggleArchiveVaccination: (id: string) => ActionResult;
  // Supplies
  saveSupply: (
    payload: Omit<SupplyItem, 'id' | 'refCode' | 'createdAt' | 'updatedAt' | 'archived' | 'movements'> & { id?: string; refCode?: string },
  ) => ActionResult<SupplyItem>;
  adjustSupplyStock: (
    id: string,
    type: 'Receive' | 'Issue' | 'Adjustment',
    quantity: number,
    referenceNote: string,
  ) => ActionResult<SupplyItem>;
  toggleQuarantineSupply: (id: string, reason?: string) => ActionResult<SupplyItem>;
  toggleArchiveSupply: (id: string) => ActionResult;
  // Invoices
  saveInvoice: (
    payload: Omit<InvoiceRecord, 'id' | 'invoiceNo' | 'createdAt' | 'updatedAt' | 'payments'> & {
      id?: string;
      invoiceNo?: string;
      payments?: PaymentEntry[];
    },
  ) => ActionResult<InvoiceRecord>;
  postInvoice: (id: string) => ActionResult<InvoiceRecord>;
  recordInvoicePayment: (
    id: string,
    payment: Omit<PaymentEntry, 'id' | 'recordedBy'>,
  ) => ActionResult<InvoiceRecord>;
  voidOrReverseInvoice: (id: string, nextStatus: 'Voided' | 'Reversed', reason: string) => ActionResult<InvoiceRecord>;
  // Follow-ups
  saveFollowUp: (
    payload: Omit<FollowUpTask, 'id' | 'refCode' | 'createdAt' | 'updatedAt'> & { id?: string; refCode?: string },
  ) => ActionResult<FollowUpTask>;
  updateFollowUpStatus: (id: string, status: FollowUpTask['status']) => ActionResult;
  // Settings & Data Management
  updateSettings: (patch: Partial<BusinessSettings>) => void;
  updateDictionaries: (dictionaries: DictionaryConfig) => void;
  saveServiceCatalogItem: (item: ServiceCatalogItem) => void;
  deleteServiceCatalogItem: (id: string) => void;
  importBackupJson: (jsonText: string) => ActionResult;
  resetDemoData: () => void;
}

function getActor(db: ClinicDatabase): { role: RoleId; name: string } {
  const staffMatch = db.staff.find((s) => s.roleId === db.activeRoleId && s.active);
  return {
    role: db.activeRoleId,
    name: staffMatch?.name ?? ROLES[db.activeRoleId].shortLabel,
  };
}

function appendLog(
  db: ClinicDatabase,
  module: ModuleKey,
  action: string,
  entityRef: string,
  summary: string,
): ActivityLogEntry[] {
  const actor = getActor(db);
  const entry: ActivityLogEntry = {
    id: generateId('act'),
    timestamp: nowIsoLocal(),
    actorRole: actor.role,
    actorName: actor.name,
    module,
    action,
    entityRef,
    summary,
  };
  return [entry, ...db.activityLog].slice(0, 200);
}

function appendNotification(
  db: ClinicDatabase,
  item: Omit<NotificationItem, 'id' | 'timestamp' | 'read'>,
): NotificationItem[] {
  const ntf: NotificationItem = {
    ...item,
    id: generateId('ntf'),
    timestamp: nowIsoLocal(),
    read: false,
  };
  return [ntf, ...db.notifications].slice(0, 60);
}

export const useClinicStore = create<ClinicState>((set, get) => {
  const commit = (updater: (db: ClinicDatabase) => ClinicDatabase) => {
    set((state) => {
      const next = updater(state.db);
      next.lastSavedAt = new Date().toISOString();
      saveDatabase(next);
      return { db: next };
    });
  };

  return {
    db: loadDatabase(),
    toasts: [],
    activeBranchFilter: 'all',

    pushToast: (toast) => {
      const id = generateId('toast');
      set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
      setTimeout(() => {
        get().dismissToast(id);
      }, 4200);
    },

    dismissToast: (id) => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },

    setActiveRole: (roleId) => {
      commit((db) => ({
        ...db,
        activeRoleId: roleId,
        activityLog: appendLog(
          db,
          'settings',
          'Role Switch (Demo)',
          roleId,
          `Switched simulated session role to ${ROLES[roleId].label}.`,
        ),
      }));
      get().pushToast({
        type: 'info',
        title: `Switched to ${ROLES[roleId].shortLabel}`,
        description: 'Frontend demo permissions updated immediately.',
      });
    },

    setActiveBranchFilter: (branchId) => set({ activeBranchFilter: branchId }),

    markNotificationRead: (id) => {
      commit((db) => ({
        ...db,
        notifications: db.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },

    markAllNotificationsRead: () => {
      commit((db) => ({
        ...db,
        notifications: db.notifications.map((n) => ({ ...n, read: true })),
      }));
    },

    saveOwner: (payload) => {
      const { db } = get();
      if (!payload.ownerAlias.trim()) {
        return { ok: false, error: 'Owner alias is required.' };
      }
      const now = nowIsoLocal();
      if (payload.id) {
        const existing = db.owners.find((o) => o.id === payload.id);
        if (!existing) return { ok: false, error: 'Owner record not found.' };
        const updated: OwnerProfile = { ...existing, ...payload, updatedAt: now };
        commit((curr) => ({
          ...curr,
          owners: curr.owners.map((o) => (o.id === updated.id ? updated : o)),
          activityLog: appendLog(curr, 'patients', 'Updated Owner', updated.refCode, `Updated owner alias ${updated.ownerAlias}.`),
        }));
        return { ok: true, data: updated };
      }
      const refCode = payload.refCode?.trim() || nextRefCode(db.settings.ownerPrefix, db.owners.map((o) => o.refCode));
      if (db.owners.some((o) => o.refCode.toLowerCase() === refCode.toLowerCase())) {
        return { ok: false, error: `Owner reference ${refCode} already exists.` };
      }
      const created: OwnerProfile = {
        ...payload,
        id: generateId('own'),
        refCode,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        owners: [created, ...curr.owners],
        activityLog: appendLog(curr, 'patients', 'Created Owner', created.refCode, `Added owner profile ${created.ownerAlias}.`),
      }));
      return { ok: true, data: created };
    },

    toggleArchiveOwner: (id) => {
      const owner = get().db.owners.find((o) => o.id === id);
      if (!owner) return { ok: false, error: 'Owner not found.' };
      commit((curr) => ({
        ...curr,
        owners: curr.owners.map((o) =>
          o.id === id ? { ...o, archived: !o.archived, updatedAt: nowIsoLocal() } : o,
        ),
        activityLog: appendLog(
          curr,
          'patients',
          owner.archived ? 'Restored Owner' : 'Archived Owner',
          owner.refCode,
          `${owner.archived ? 'Restored' : 'Archived'} owner ${owner.ownerAlias}.`,
        ),
      }));
      return { ok: true };
    },

    savePatient: (payload) => {
      const { db } = get();
      if (!payload.petName.trim()) return { ok: false, error: 'Pet name is required.' };
      if (!db.owners.some((o) => o.id === payload.ownerId)) {
        return { ok: false, error: 'Please link an existing owner profile.' };
      }
      const now = nowIsoLocal();
      if (payload.id) {
        const existing = db.patients.find((p) => p.id === payload.id);
        if (!existing) return { ok: false, error: 'Animal patient not found.' };
        const updated: AnimalPatient = { ...existing, ...payload, updatedAt: now };
        commit((curr) => ({
          ...curr,
          patients: curr.patients.map((p) => (p.id === updated.id ? updated : p)),
          activityLog: appendLog(curr, 'patients', 'Updated Animal', updated.animalId, `Updated profile for ${updated.petName}.`),
        }));
        return { ok: true, data: updated };
      }
      const animalId = payload.animalId?.trim() || nextRefCode(db.settings.patientPrefix, db.patients.map((p) => p.animalId));
      if (db.patients.some((p) => p.animalId.toLowerCase() === animalId.toLowerCase())) {
        return { ok: false, error: `Animal ID ${animalId} already exists.` };
      }
      const created: AnimalPatient = {
        ...payload,
        id: generateId('pat'),
        animalId,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        patients: [created, ...curr.patients],
        activityLog: appendLog(curr, 'patients', 'Created Animal', created.animalId, `Registered ${created.petName} (${created.species}).`),
      }));
      return { ok: true, data: created };
    },

    toggleArchivePatient: (id) => {
      const pat = get().db.patients.find((p) => p.id === id);
      if (!pat) return { ok: false, error: 'Animal patient not found.' };
      commit((curr) => ({
        ...curr,
        patients: curr.patients.map((p) =>
          p.id === id
            ? {
                ...p,
                archived: !p.archived,
                status: !p.archived ? 'Archived' : 'Active',
                updatedAt: nowIsoLocal(),
              }
            : p,
        ),
        activityLog: appendLog(
          curr,
          'patients',
          pat.archived ? 'Restored Animal' : 'Archived Animal',
          pat.animalId,
          `${pat.archived ? 'Restored' : 'Archived'} ${pat.petName}.`,
        ),
      }));
      return { ok: true };
    },

    saveAppointment: (payload) => {
      const { db } = get();
      if (!db.patients.some((p) => p.id === payload.animalId)) {
        return { ok: false, error: 'Valid animal patient is required.' };
      }
      if (!payload.scheduledAt) {
        return { ok: false, error: 'Appointment date/time is required.' };
      }
      if (payload.durationMinutes < 10 || payload.durationMinutes > 240) {
        return { ok: false, error: 'Duration must be between 10 and 240 minutes.' };
      }

      if (payload.status !== 'Cancelled' && payload.status !== 'Completed') {
        const conflict = findAppointmentOverlap(db.appointments, {
          id: payload.id,
          assignedStaffId: payload.assignedStaffId,
          scheduledAt: payload.scheduledAt,
          durationMinutes: payload.durationMinutes,
        });
        if (conflict && !db.settings.allowOverlapOverride) {
          const conflictPet = db.patients.find((p) => p.id === conflict.animalId)?.petName ?? conflict.animalId;
          return {
            ok: false,
            error: `Schedule overlap with ${conflict.refCode} (${conflictPet}) at ${conflict.scheduledAt.replace('T', ' ')}.`,
          };
        }
      }

      const now = nowIsoLocal();
      if (payload.id) {
        const existing = db.appointments.find((a) => a.id === payload.id);
        if (!existing) return { ok: false, error: 'Appointment not found.' };
        const updated: Appointment = { ...existing, ...payload, updatedAt: now };
        commit((curr) => ({
          ...curr,
          appointments: curr.appointments.map((a) => (a.id === updated.id ? updated : a)),
          activityLog: appendLog(curr, 'appointments', 'Updated Appointment', updated.refCode, `Updated appointment ${updated.refCode} (${updated.status}).`),
        }));
        return { ok: true, data: updated };
      }
      const refCode = payload.refCode?.trim() || nextRefCode(db.settings.appointmentPrefix, db.appointments.map((a) => a.refCode));
      const created: Appointment = {
        ...payload,
        id: generateId('apt'),
        refCode,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        appointments: [created, ...curr.appointments],
        activityLog: appendLog(curr, 'appointments', 'Booked Appointment', created.refCode, `Booked ${created.visitCategory} (${created.refCode}).`),
      }));
      return { ok: true, data: created };
    },

    updateAppointmentStatus: (id, status, note) => {
      const { db } = get();
      const appt = db.appointments.find((a) => a.id === id);
      if (!appt) return { ok: false, error: 'Appointment not found.' };
      const now = nowIsoLocal();
      const updated: Appointment = {
        ...appt,
        status,
        checkInTime: status === 'Checked-In' && !appt.checkInTime ? now : appt.checkInTime,
        cancellationReason: status === 'Cancelled' ? note || appt.cancellationReason : appt.cancellationReason,
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        appointments: curr.appointments.map((a) => (a.id === id ? updated : a)),
        activityLog: appendLog(
          curr,
          'appointments',
          `Status: ${status}`,
          updated.refCode,
          `Changed ${updated.refCode} from ${appt.status} to ${status}${note ? ` — ${note}` : ''}.`,
        ),
      }));
      return { ok: true, data: updated };
    },

    toggleArchiveAppointment: (id) => {
      const appt = get().db.appointments.find((a) => a.id === id);
      if (!appt) return { ok: false, error: 'Appointment not found.' };
      commit((curr) => ({
        ...curr,
        appointments: curr.appointments.map((a) =>
          a.id === id ? { ...a, archived: !a.archived, updatedAt: nowIsoLocal() } : a,
        ),
        activityLog: appendLog(
          curr,
          'appointments',
          appt.archived ? 'Restored Appointment' : 'Archived Appointment',
          appt.refCode,
          `${appt.archived ? 'Restored' : 'Archived'} appointment ${appt.refCode}.`,
        ),
      }));
      return { ok: true };
    },

    saveEncounter: (payload) => {
      const { db } = get();
      if (!db.appointments.some((a) => a.id === payload.appointmentId)) {
        return { ok: false, error: 'Please link an existing appointment/visit.' };
      }
      if (!payload.observationNote.trim()) {
        return { ok: false, error: 'Fictional observation note is required.' };
      }
      const actor = getActor(db);
      const now = nowIsoLocal();
      if (payload.id) {
        const existing = db.encounters.find((e) => e.id === payload.id);
        if (!existing) return { ok: false, error: 'Encounter not found.' };
        const nextRev = existing.revisions.length + 1;
        const { revisionSummary, ...rest } = payload;
        const updated: EncounterRecord = {
          ...existing,
          ...rest,
          revisions: [
            ...existing.revisions,
            {
              revision: nextRev,
              savedAt: now,
              savedBy: actor.name,
              summary: revisionSummary || 'Updated fictional encounter record.',
            },
          ],
          updatedAt: now,
        };
        commit((curr) => ({
          ...curr,
          encounters: curr.encounters.map((e) => (e.id === updated.id ? updated : e)),
          activityLog: appendLog(curr, 'encounters', 'Updated Encounter', updated.refCode, `Saved revision ${nextRev} of ${updated.refCode}.`),
        }));
        return { ok: true, data: updated };
      }

      const refCode = payload.refCode?.trim() || nextRefCode(db.settings.encounterPrefix, db.encounters.map((e) => e.refCode));
      const { revisionSummary, ...rest } = payload;
      const created: EncounterRecord = {
        ...rest,
        id: generateId('enc'),
        refCode,
        revisions: [
          {
            revision: 1,
            savedAt: now,
            savedBy: actor.name,
            summary: revisionSummary || 'Initial fictional observation entered.',
          },
        ],
        archived: false,
        createdAt: now,
        updatedAt: now,
      };

      // Cross-record side effect: if followUpDate is set, auto-create a follow-up task
      const linkedAppt = db.appointments.find((a) => a.id === created.appointmentId);
      const patient = db.patients.find((p) => p.id === created.animalId);
      const newFollowUp: FollowUpTask | null =
        created.followUpDate && linkedAppt
          ? {
              id: generateId('fu'),
              refCode: nextRefCode(db.settings.followUpPrefix, db.followUps.map((f) => f.refCode)),
              animalId: created.animalId,
              ownerId: linkedAppt.ownerId,
              appointmentId: created.appointmentId,
              encounterId: created.id,
              title: `Follow-up check for ${patient?.petName ?? created.animalId} (${created.refCode})`,
              dueDate: created.followUpDate,
              channelLabel: patient?.contactLabel === 'Walk-in' ? 'Phone-Demo' : patient?.contactLabel ?? 'Phone-Demo',
              status: 'Open',
              assignedStaffId: created.staffId,
              note: 'Auto-created from manually entered encounter follow-up date.',
              createdAt: now,
              updatedAt: now,
            }
          : null;

      commit((curr) => ({
        ...curr,
        encounters: [created, ...curr.encounters],
        followUps: newFollowUp ? [newFollowUp, ...curr.followUps] : curr.followUps,
        activityLog: appendLog(
          curr,
          'encounters',
          'Created Encounter',
          created.refCode,
          `Logged fictional encounter ${created.refCode}${newFollowUp ? ` and queued ${newFollowUp.refCode}` : ''}.`,
        ),
      }));
      return { ok: true, data: created };
    },

    reviewEncounter: (id, nextStatus) => {
      const { db } = get();
      const existing = db.encounters.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Encounter not found.' };
      const actor = getActor(db);
      const now = nowIsoLocal();
      const updated: EncounterRecord = {
        ...existing,
        status: nextStatus,
        reviewedBy: actor.name,
        reviewedAt: now,
        revisions: [
          ...existing.revisions,
          {
            revision: existing.revisions.length + 1,
            savedAt: now,
            savedBy: actor.name,
            summary: `Marked ${nextStatus} by ${actor.name}.`,
          },
        ],
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        encounters: curr.encounters.map((e) => (e.id === id ? updated : e)),
        activityLog: appendLog(curr, 'encounters', `Encounter ${nextStatus}`, updated.refCode, `${updated.refCode} marked ${nextStatus}.`),
      }));
      return { ok: true, data: updated };
    },

    toggleArchiveEncounter: (id) => {
      const existing = get().db.encounters.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Encounter not found.' };
      commit((curr) => ({
        ...curr,
        encounters: curr.encounters.map((e) =>
          e.id === id
            ? { ...e, archived: !e.archived, status: !e.archived ? 'Archived' : 'Reviewed', updatedAt: nowIsoLocal() }
            : e,
        ),
        activityLog: appendLog(
          curr,
          'encounters',
          existing.archived ? 'Restored Encounter' : 'Archived Encounter',
          existing.refCode,
          `${existing.archived ? 'Restored' : 'Archived'} ${existing.refCode}.`,
        ),
      }));
      return { ok: true };
    },

    saveVaccination: (payload) => {
      const { db } = get();
      if (!db.patients.some((p) => p.id === payload.animalId)) {
        return { ok: false, error: 'Valid animal patient is required.' };
      }
      if (!payload.vaccineLabel.trim()) {
        return { ok: false, error: 'Vaccine/procedure label is required.' };
      }
      if (payload.manualNextDate && payload.administeredDate && payload.manualNextDate < payload.administeredDate) {
        return { ok: false, error: 'Manually entered next date cannot precede the record date.' };
      }
      const now = nowIsoLocal();
      if (payload.id) {
        const existing = db.vaccinations.find((v) => v.id === payload.id);
        if (!existing) return { ok: false, error: 'Vaccination record not found.' };
        const updated: VaccinationRecord = { ...existing, ...payload, updatedAt: now };
        commit((curr) => ({
          ...curr,
          vaccinations: curr.vaccinations.map((v) => (v.id === updated.id ? updated : v)),
          activityLog: appendLog(curr, 'vaccinations', 'Updated Entry', updated.refCode, `Updated ${updated.vaccineLabel} (${updated.refCode}).`),
        }));
        return { ok: true, data: updated };
      }
      const refCode = payload.refCode?.trim() || nextRefCode(db.settings.vaccinationPrefix, db.vaccinations.map((v) => v.refCode));
      const created: VaccinationRecord = {
        ...payload,
        id: generateId('vac'),
        refCode,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        vaccinations: [created, ...curr.vaccinations],
        activityLog: appendLog(curr, 'vaccinations', 'Logged Entry', created.refCode, `Recorded ${created.vaccineLabel} (${created.refCode}).`),
      }));
      return { ok: true, data: created };
    },

    simulateVaccinationReminder: (id) => {
      const rec = get().db.vaccinations.find((v) => v.id === id);
      if (!rec) return { ok: false, error: 'Record not found.' };
      const now = nowIsoLocal();
      commit((curr) => ({
        ...curr,
        vaccinations: curr.vaccinations.map((v) => (v.id === id ? { ...v, reminderSentDemoAt: now, updatedAt: now } : v)),
        activityLog: appendLog(curr, 'vaccinations', 'Simulated Reminder', rec.refCode, `DEMO ONLY: Simulated owner reminder for ${rec.refCode}. No external message sent.`),
      }));
      return { ok: true };
    },

    toggleArchiveVaccination: (id) => {
      const rec = get().db.vaccinations.find((v) => v.id === id);
      if (!rec) return { ok: false, error: 'Record not found.' };
      commit((curr) => ({
        ...curr,
        vaccinations: curr.vaccinations.map((v) => (v.id === id ? { ...v, archived: !v.archived, updatedAt: nowIsoLocal() } : v)),
        activityLog: appendLog(curr, 'vaccinations', rec.archived ? 'Restored Entry' : 'Archived Entry', rec.refCode, `${rec.archived ? 'Restored' : 'Archived'} ${rec.refCode}.`),
      }));
      return { ok: true };
    },

    saveSupply: (payload) => {
      const { db } = get();
      if (!payload.itemCode.trim() || !payload.itemName.trim()) {
        return { ok: false, error: 'Item code and item name are required.' };
      }
      if (payload.quantity < 0 || payload.reorderPoint < 0) {
        return { ok: false, error: 'Quantity and reorder point cannot be negative.' };
      }
      const now = nowIsoLocal();
      if (payload.id) {
        const existing = db.supplies.find((s) => s.id === payload.id);
        if (!existing) return { ok: false, error: 'Supply item not found.' };
        const updated: SupplyItem = { ...existing, ...payload, updatedAt: now };
        commit((curr) => ({
          ...curr,
          supplies: curr.supplies.map((s) => (s.id === updated.id ? updated : s)),
          activityLog: appendLog(curr, 'supplies', 'Updated Supply', updated.refCode, `Updated ${updated.itemName}.`),
        }));
        return { ok: true, data: updated };
      }
      const refCode = payload.refCode?.trim() || nextRefCode(db.settings.supplyPrefix, db.supplies.map((s) => s.refCode));
      const actor = getActor(db);
      const actorStaffId = db.staff.find((s) => s.name === actor.name)?.id ?? db.staff[0]?.id ?? 'st_mgr';
      const created: SupplyItem = {
        ...payload,
        id: generateId('sup'),
        refCode,
        movements: [
          {
            id: generateId('mv'),
            date: todayIsoDate(),
            type: 'Receive',
            quantity: payload.quantity,
            referenceNote: payload.lastPurchaseRef || 'Opening stock entry',
            staffId: actorStaffId,
          },
        ],
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        supplies: [created, ...curr.supplies],
        activityLog: appendLog(curr, 'supplies', 'Added Supply', created.refCode, `Added ${created.itemName} (${created.quantity} ${created.unit}).`),
      }));
      return { ok: true, data: created };
    },

    adjustSupplyStock: (id, type, quantity, referenceNote) => {
      const { db } = get();
      const item = db.supplies.find((s) => s.id === id);
      if (!item) return { ok: false, error: 'Supply item not found.' };
      if (!Number.isFinite(quantity) || quantity === 0) {
        return { ok: false, error: 'Enter a non-zero quantity.' };
      }
      if (type === 'Issue') {
        if (item.quarantined) {
          return { ok: false, error: 'Quarantined stock cannot be issued. Restore or replace the batch first.' };
        }
        if (item.expiryDate && item.expiryDate < todayIsoDate()) {
          return { ok: false, error: 'Expired batch cannot be issued. Quarantine this item instead.' };
        }
      }
      const delta = type === 'Issue' ? -Math.abs(quantity) : type === 'Receive' ? Math.abs(quantity) : quantity;
      const nextQty = item.quantity + delta;
      if (nextQty < 0) {
        return { ok: false, error: `Insufficient stock: available ${item.quantity} ${item.unit}.` };
      }
      const actor = getActor(db);
      const actorStaffId = db.staff.find((s) => s.name === actor.name)?.id ?? db.staff[0]?.id ?? 'st_mgr';
      const now = nowIsoLocal();
      const updated: SupplyItem = {
        ...item,
        quantity: nextQty,
        lastPurchaseRef: type === 'Receive' ? referenceNote || item.lastPurchaseRef : item.lastPurchaseRef,
        lastIssueRef: type === 'Issue' ? referenceNote || item.lastIssueRef : item.lastIssueRef,
        movements: [
          {
            id: generateId('mv'),
            date: todayIsoDate(),
            type,
            quantity: delta,
            referenceNote: referenceNote || `${type} logged locally`,
            staffId: actorStaffId,
          },
          ...item.movements,
        ],
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        supplies: curr.supplies.map((s) => (s.id === id ? updated : s)),
        notifications:
          nextQty <= updated.reorderPoint
            ? appendNotification(curr, {
                title: `Low stock: ${updated.itemCode}`,
                description: `${updated.itemName} has ${nextQty} ${updated.unit} remaining (reorder at ${updated.reorderPoint}).`,
                module: 'supplies',
                entityId: updated.id,
                severity: 'warning',
              })
            : curr.notifications,
        activityLog: appendLog(
          curr,
          'supplies',
          `${type} Stock`,
          updated.refCode,
          `${type} ${Math.abs(delta)} ${updated.unit} on ${updated.itemCode} (new balance: ${nextQty}).`,
        ),
      }));
      return { ok: true, data: updated };
    },

    toggleQuarantineSupply: (id, reason) => {
      const { db } = get();
      const item = db.supplies.find((s) => s.id === id);
      if (!item) return { ok: false, error: 'Supply item not found.' };
      const nextQuarantine = !item.quarantined;
      const actor = getActor(db);
      const actorStaffId = db.staff.find((s) => s.name === actor.name)?.id ?? db.staff[0]?.id ?? 'st_mgr';
      const updated: SupplyItem = {
        ...item,
        quarantined: nextQuarantine,
        quarantineReason: nextQuarantine ? reason || 'Manually quarantined during review (Demo).' : undefined,
        movements: [
          {
            id: generateId('mv'),
            date: todayIsoDate(),
            type: nextQuarantine ? 'Quarantine' : 'Restore',
            quantity: 0,
            referenceNote: nextQuarantine ? reason || 'Moved to quarantine' : 'Released from quarantine',
            staffId: actorStaffId,
          },
          ...item.movements,
        ],
        updatedAt: nowIsoLocal(),
      };
      commit((curr) => ({
        ...curr,
        supplies: curr.supplies.map((s) => (s.id === id ? updated : s)),
        activityLog: appendLog(
          curr,
          'supplies',
          nextQuarantine ? 'Quarantined' : 'Released Quarantine',
          updated.refCode,
          `${nextQuarantine ? 'Quarantined' : 'Released'} ${updated.itemCode} batch ${updated.batch}.`,
        ),
      }));
      return { ok: true, data: updated };
    },

    toggleArchiveSupply: (id) => {
      const item = get().db.supplies.find((s) => s.id === id);
      if (!item) return { ok: false, error: 'Supply item not found.' };
      commit((curr) => ({
        ...curr,
        supplies: curr.supplies.map((s) => (s.id === id ? { ...s, archived: !s.archived, updatedAt: nowIsoLocal() } : s)),
        activityLog: appendLog(curr, 'supplies', item.archived ? 'Restored Supply' : 'Archived Supply', item.refCode, `${item.archived ? 'Restored' : 'Archived'} ${item.itemCode}.`),
      }));
      return { ok: true };
    },

    saveInvoice: (payload) => {
      const { db } = get();
      if (!db.patients.some((p) => p.id === payload.animalId)) {
        return { ok: false, error: 'Please select a valid animal patient.' };
      }
      if (!payload.lineItems.length) {
        return { ok: false, error: 'Add at least one recorded service line item.' };
      }
      if (payload.discountInr < 0) {
        return { ok: false, error: 'Discount cannot be negative.' };
      }
      const subtotal = payload.lineItems.reduce((sum, li) => sum + li.quantity * li.unitPriceInr, 0);
      if (payload.discountInr > subtotal) {
        return { ok: false, error: 'Discount cannot exceed invoice subtotal.' };
      }
      const now = nowIsoLocal();
      if (payload.id) {
        const existing = db.invoices.find((i) => i.id === payload.id);
        if (!existing) return { ok: false, error: 'Invoice not found.' };
        const totals = computeInvoiceTotals({
          lineItems: payload.lineItems,
          discountInr: payload.discountInr,
          payments: payload.payments ?? existing.payments,
        });
        const updated: InvoiceRecord = {
          ...existing,
          ...payload,
          payments: payload.payments ?? existing.payments,
          status: deriveInvoiceStatus(payload.status, totals.netTotal, totals.paidTotal),
          updatedAt: now,
        };
        commit((curr) => ({
          ...curr,
          invoices: curr.invoices.map((i) => (i.id === updated.id ? updated : i)),
          activityLog: appendLog(curr, 'billing', 'Updated Invoice', updated.invoiceNo, `Updated invoice ${updated.invoiceNo}.`),
        }));
        return { ok: true, data: updated };
      }
      const invoiceNo = payload.invoiceNo?.trim() || nextRefCode(db.settings.invoicePrefix, db.invoices.map((i) => i.invoiceNo));
      const created: InvoiceRecord = {
        ...payload,
        id: generateId('inv'),
        invoiceNo,
        payments: payload.payments ?? [],
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        invoices: [created, ...curr.invoices],
        activityLog: appendLog(curr, 'billing', 'Created Invoice', created.invoiceNo, `Created ${created.status} invoice ${created.invoiceNo}.`),
      }));
      return { ok: true, data: created };
    },

    postInvoice: (id) => {
      const inv = get().db.invoices.find((i) => i.id === id);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (inv.status !== 'Draft') return { ok: false, error: 'Only draft invoices can be posted.' };
      const updated: InvoiceRecord = { ...inv, status: 'Posted', updatedAt: nowIsoLocal() };
      commit((curr) => ({
        ...curr,
        invoices: curr.invoices.map((i) => (i.id === id ? updated : i)),
        activityLog: appendLog(curr, 'billing', 'Posted Invoice', updated.invoiceNo, `Posted invoice ${updated.invoiceNo}.`),
      }));
      return { ok: true, data: updated };
    },

    recordInvoicePayment: (id, payment) => {
      const { db } = get();
      const inv = db.invoices.find((i) => i.id === id);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      if (inv.status === 'Voided' || inv.status === 'Reversed') {
        return { ok: false, error: 'Cannot record payment on a voided or reversed invoice.' };
      }
      const currentTotals = computeInvoiceTotals(inv);
      if (payment.amountInr <= 0) {
        return { ok: false, error: 'Payment amount must be greater than zero.' };
      }
      if (payment.amountInr > currentTotals.balanceDue + 0.01) {
        return { ok: false, error: `Payment exceeds balance due (₹${currentTotals.balanceDue}).` };
      }
      const actor = getActor(db);
      const entry: PaymentEntry = {
        ...payment,
        id: generateId('pay'),
        recordedBy: actor.name,
      };
      const payments = [...inv.payments, entry];
      const nextTotals = computeInvoiceTotals({ ...inv, payments });
      const baseStatus = inv.status === 'Draft' ? 'Posted' : inv.status;
      const updated: InvoiceRecord = {
        ...inv,
        payments,
        paymentLabel: payment.methodLabel,
        status: deriveInvoiceStatus(baseStatus, nextTotals.netTotal, nextTotals.paidTotal),
        updatedAt: nowIsoLocal(),
      };
      commit((curr) => ({
        ...curr,
        invoices: curr.invoices.map((i) => (i.id === id ? updated : i)),
        activityLog: appendLog(
          curr,
          'billing',
          'Recorded Payment',
          updated.invoiceNo,
          `Local demo payment of ₹${payment.amountInr} (${payment.methodLabel}) recorded on ${updated.invoiceNo}.`,
        ),
      }));
      return { ok: true, data: updated };
    },

    voidOrReverseInvoice: (id, nextStatus, reason) => {
      const inv = get().db.invoices.find((i) => i.id === id);
      if (!inv) return { ok: false, error: 'Invoice not found.' };
      const updated: InvoiceRecord = {
        ...inv,
        status: nextStatus,
        reversalReason: reason || `${nextStatus} by staff (Demo).`,
        updatedAt: nowIsoLocal(),
      };
      commit((curr) => ({
        ...curr,
        invoices: curr.invoices.map((i) => (i.id === id ? updated : i)),
        activityLog: appendLog(curr, 'billing', `Invoice ${nextStatus}`, updated.invoiceNo, `${nextStatus} ${updated.invoiceNo}: ${updated.reversalReason}`),
      }));
      return { ok: true, data: updated };
    },

    saveFollowUp: (payload) => {
      const { db } = get();
      if (!payload.title.trim()) return { ok: false, error: 'Follow-up title is required.' };
      const now = nowIsoLocal();
      if (payload.id) {
        const existing = db.followUps.find((f) => f.id === payload.id);
        if (!existing) return { ok: false, error: 'Follow-up task not found.' };
        const updated: FollowUpTask = { ...existing, ...payload, updatedAt: now };
        commit((curr) => ({
          ...curr,
          followUps: curr.followUps.map((f) => (f.id === updated.id ? updated : f)),
          activityLog: appendLog(curr, 'billing', 'Updated Follow-up', updated.refCode, `Updated task ${updated.refCode}.`),
        }));
        return { ok: true, data: updated };
      }
      const refCode = payload.refCode?.trim() || nextRefCode(db.settings.followUpPrefix, db.followUps.map((f) => f.refCode));
      const created: FollowUpTask = {
        ...payload,
        id: generateId('fu'),
        refCode,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        ...curr,
        followUps: [created, ...curr.followUps],
        activityLog: appendLog(curr, 'billing', 'Created Follow-up', created.refCode, `Created reminder task ${created.refCode}.`),
      }));
      return { ok: true, data: created };
    },

    updateFollowUpStatus: (id, status) => {
      const task = get().db.followUps.find((f) => f.id === id);
      if (!task) return { ok: false, error: 'Follow-up not found.' };
      const now = nowIsoLocal();
      commit((curr) => ({
        ...curr,
        followUps: curr.followUps.map((f) =>
          f.id === id
            ? {
                ...f,
                status,
                remindedDemoAt: status === 'Reminded (Demo)' ? now : f.remindedDemoAt,
                updatedAt: now,
              }
            : f,
        ),
        activityLog: appendLog(
          curr,
          'billing',
          `Follow-up: ${status}`,
          task.refCode,
          status === 'Reminded (Demo)'
            ? `DEMO ONLY: Simulated ${task.channelLabel} reminder for ${task.refCode}.`
            : `Updated ${task.refCode} to ${status}.`,
        ),
      }));
      return { ok: true };
    },

    updateSettings: (patch) => {
      commit((curr) => ({
        ...curr,
        settings: { ...curr.settings, ...patch },
        activityLog: appendLog(curr, 'settings', 'Updated Settings', 'CONFIG', 'Saved clinic configuration changes.'),
      }));
    },

    updateDictionaries: (dictionaries) => {
      commit((curr) => ({
        ...curr,
        dictionaries,
        activityLog: appendLog(curr, 'settings', 'Updated Dictionaries', 'DICT', 'Updated configurable labels and dropdown lists.'),
      }));
    },

    saveServiceCatalogItem: (item) => {
      commit((curr) => {
        const exists = curr.services.some((s) => s.id === item.id);
        return {
          ...curr,
          services: exists ? curr.services.map((s) => (s.id === item.id ? item : s)) : [item, ...curr.services],
          activityLog: appendLog(curr, 'settings', exists ? 'Updated Service' : 'Added Service', item.code, `Saved catalog item ${item.name}.`),
        };
      });
    },

    deleteServiceCatalogItem: (id) => {
      commit((curr) => ({
        ...curr,
        services: curr.services.filter((s) => s.id !== id),
        activityLog: appendLog(curr, 'settings', 'Removed Service', id, 'Removed item from service catalog.'),
      }));
    },

    importBackupJson: (jsonText) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        return { ok: false, error: 'Invalid JSON file. Existing data was not changed.' };
      }
      const check = validateClinicDatabase(parsed);
      if (!check.valid || !check.data) {
        return {
          ok: false,
          error: `Backup validation failed (rollback preserved current data): ${check.errors.join(' ')}`,
        };
      }
      saveDatabase(check.data);
      set({ db: check.data });
      return { ok: true };
    },

    resetDemoData: () => {
      const seed = createSeedDatabase();
      saveDatabase(seed);
      set({ db: seed, activeBranchFilter: 'all' });
      get().pushToast({
        type: 'info',
        title: 'Demo data reset',
        description: 'Restored initial synthetic LEO VetClinic records.',
      });
    },
  };
});
