export type RoleId =
  | 'clinic_manager'
  | 'veterinarian'
  | 'receptionist'
  | 'assistant'
  | 'cashier';

export type ModuleKey =
  | 'dashboard'
  | 'patients'
  | 'appointments'
  | 'encounters'
  | 'vaccinations'
  | 'supplies'
  | 'billing'
  | 'reports'
  | 'settings';

export type PermissionAction =
  | 'read'
  | 'create'
  | 'update'
  | 'archive'
  | 'approve'
  | 'export'
  | 'configure';

export type RolePermissions = Record<ModuleKey, PermissionAction[]>;

export interface RoleDefinition {
  id: RoleId;
  label: string;
  shortLabel: string;
  description: string;
  badgeColor: string;
  permissions: RolePermissions;
}

export interface StaffMember {
  id: string;
  code: string;
  name: string;
  roleId: RoleId;
  designation: string;
  contactLabel: string;
  branchId: string;
  active: boolean;
}

export interface BranchSite {
  id: string;
  code: string;
  name: string;
  area: string;
  city: string;
  phoneLabel: string;
  workingHours: string;
  active: boolean;
}

export interface OwnerProfile {
  id: string;
  refCode: string;
  ownerAlias: string;
  contactLabel: 'Phone-Demo' | 'SMS-Demo' | 'Email-Demo' | 'Walk-in' | 'WhatsApp-Demo';
  contactDisplay: string;
  locality: string;
  branchId: string;
  notes: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SpeciesType = 'Canine' | 'Feline' | 'Avian' | 'Lagomorph' | 'Other';
export type SexType = 'Male' | 'Female' | 'Male (Neutered)' | 'Female (Spayed)' | 'Unknown';
export type PatientStatus = 'Active' | 'Monitoring' | 'Inactive' | 'Archived';

export interface AnimalPatient {
  id: string;
  animalId: string;
  ownerId: string;
  petName: string;
  species: SpeciesType;
  breedLabel: string;
  ageBand: 'Puppy/Kitten (<1y)' | 'Young (1–3y)' | 'Adult (3–7y)' | 'Senior (7y+)' | 'Unknown';
  sex: SexType;
  weightKgDemo?: number;
  colorMarkings: string;
  contactLabel: OwnerProfile['contactLabel'];
  historyNote: string;
  status: PatientStatus;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type VisitCategory =
  | 'Wellness Check'
  | 'Vaccination Record'
  | 'Follow-up Review'
  | 'General Consultation'
  | 'Grooming / Basic Care'
  | 'Procedure Entry';

export type AppointmentStatus =
  | 'Scheduled'
  | 'Checked-In'
  | 'In-Consult'
  | 'Completed'
  | 'Rescheduled'
  | 'Cancelled';

export interface Appointment {
  id: string;
  refCode: string;
  animalId: string;
  ownerId: string;
  visitCategory: VisitCategory;
  assignedStaffId: string;
  branchId: string;
  scheduledAt: string; // ISO local datetime string YYYY-MM-DDTHH:mm
  durationMinutes: number;
  checkInTime?: string;
  status: AppointmentStatus;
  followUpRefId?: string;
  reasonNote: string;
  cancellationReason?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type EncounterStatus = 'Draft' | 'Pending Review' | 'Reviewed' | 'Finalized' | 'Archived';

export interface EncounterRevision {
  revision: number;
  savedAt: string;
  savedBy: string;
  summary: string;
}

export interface EncounterRecord {
  id: string;
  refCode: string;
  appointmentId: string;
  animalId: string;
  staffId: string;
  observationNote: string;
  assessmentNote: string;
  recordedProcedureLabel: string;
  recordOnlyPlan: string;
  followUpDate?: string;
  status: EncounterStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  revisions: EncounterRevision[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type VaccinationStatus = 'Completed' | 'Due Soon' | 'Overdue' | 'Scheduled' | 'Archived';

export interface VaccinationRecord {
  id: string;
  refCode: string;
  animalId: string;
  encounterId?: string;
  vaccineLabel: string;
  administeredDate: string; // YYYY-MM-DD
  lotReference?: string;
  manualNextDate?: string; // YYYY-MM-DD (manually entered only)
  recorderStaffId: string;
  note: string;
  reminderSentDemoAt?: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export type StockStatus = 'Available' | 'Low Stock' | 'Quarantined' | 'Expired' | 'Archived';

export interface SupplyMovement {
  id: string;
  date: string;
  type: 'Receive' | 'Issue' | 'Quarantine' | 'Adjustment' | 'Restore';
  quantity: number; // positive delta or negative delta
  referenceNote: string;
  staffId: string;
}

export interface SupplyItem {
  id: string;
  refCode: string;
  itemCode: string;
  itemName: string;
  category: string;
  unit: string;
  batch: string;
  expiryDate: string; // YYYY-MM-DD
  quantity: number;
  reorderPoint: number;
  unitCostInr: number;
  lastPurchaseRef: string;
  lastIssueRef: string;
  quarantined: boolean;
  quarantineReason?: string;
  movements: SupplyMovement[];
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItem {
  id: string;
  serviceCode: string;
  description: string;
  category: string;
  quantity: number;
  unitPriceInr: number; // price snapshot
}

export interface PaymentEntry {
  id: string;
  date: string;
  amountInr: number;
  methodLabel: 'Cash (Demo)' | 'UPI (Demo)' | 'Card (Demo)' | 'Bank Transfer (Demo)';
  referenceNote: string;
  recordedBy: string;
}

export type InvoiceStatus = 'Draft' | 'Posted' | 'Partial' | 'Paid' | 'Voided' | 'Reversed';

export interface InvoiceRecord {
  id: string;
  invoiceNo: string;
  appointmentId?: string;
  encounterId?: string;
  animalId: string;
  ownerId: string;
  issuedDate: string;
  dueDate: string;
  lineItems: InvoiceLineItem[];
  discountInr: number;
  paymentLabel: PaymentEntry['methodLabel'] | 'Unpaid';
  payments: PaymentEntry[];
  status: InvoiceStatus;
  notes: string;
  reversalReason?: string;
  createdAt: string;
  updatedAt: string;
}

export type FollowUpStatus = 'Open' | 'Reminded (Demo)' | 'Completed' | 'Dismissed';

export interface FollowUpTask {
  id: string;
  refCode: string;
  animalId: string;
  ownerId: string;
  appointmentId?: string;
  encounterId?: string;
  invoiceId?: string;
  title: string;
  dueDate: string;
  channelLabel: 'Phone-Demo' | 'SMS-Demo' | 'Email-Demo' | 'WhatsApp-Demo';
  status: FollowUpStatus;
  assignedStaffId: string;
  note: string;
  remindedDemoAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actorRole: RoleId;
  actorName: string;
  module: ModuleKey;
  action: string;
  entityRef: string;
  summary: string;
}

export interface NotificationItem {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  module: ModuleKey;
  entityId?: string;
  severity: 'info' | 'warning' | 'danger' | 'success';
  read: boolean;
}

export interface ServiceCatalogItem {
  id: string;
  code: string;
  name: string;
  category: string;
  defaultPriceInr: number;
  unit: string;
  active: boolean;
}

export interface BusinessSettings {
  clinicName: string;
  legalSubtitle: string;
  tagline: string;
  gstDemoLabel: string;
  address: string;
  cityState: string;
  phoneDemo: string;
  emailDemo: string;
  website: string;
  currency: 'INR';
  currencySymbol: '₹';
  defaultBranchId: string;
  defaultSlotMinutes: number;
  workingHoursStart: string;
  workingHoursEnd: string;
  invoicePrefix: string;
  appointmentPrefix: string;
  encounterPrefix: string;
  patientPrefix: string;
  ownerPrefix: string;
  vaccinationPrefix: string;
  supplyPrefix: string;
  followUpPrefix: string;
  printFooterNote: string;
  showDemoWatermark: boolean;
  showPoweredBy: boolean;
  lowStockAlertEnabled: boolean;
  vaccinationWarningDays: number;
  allowOverlapOverride: boolean;
  requireEncounterReview: boolean;
  theme: 'light' | 'dark';
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy';
}

export interface DictionaryConfig {
  breeds: Record<SpeciesType, string[]>;
  procedureLabels: string[];
  vaccineLabels: string[];
  supplyCategories: string[];
  contactLabels: OwnerProfile['contactLabel'][];
  visitCategories: VisitCategory[];
}

export interface ClinicDatabase {
  schemaVersion: number;
  seededAt: string;
  lastSavedAt: string;
  activeRoleId: RoleId;
  owners: OwnerProfile[];
  patients: AnimalPatient[];
  appointments: Appointment[];
  encounters: EncounterRecord[];
  vaccinations: VaccinationRecord[];
  supplies: SupplyItem[];
  invoices: InvoiceRecord[];
  followUps: FollowUpTask[];
  staff: StaffMember[];
  branches: BranchSite[];
  services: ServiceCatalogItem[];
  dictionaries: DictionaryConfig;
  settings: BusinessSettings;
  activityLog: ActivityLogEntry[];
  notifications: NotificationItem[];
}
