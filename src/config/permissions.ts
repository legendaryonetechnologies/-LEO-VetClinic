import type { ModuleKey, PermissionAction, RoleDefinition, RoleId } from '@/types/domain';

export const ROLES: Record<RoleId, RoleDefinition> = {
  clinic_manager: {
    id: 'clinic_manager',
    label: 'Clinic Manager (Demo Admin)',
    shortLabel: 'Clinic Manager',
    description: 'Full simulated access across records, approvals, reports, and clinic configuration.',
    badgeColor: 'bg-clinicblue-900 text-white dark:bg-sage-600',
    permissions: {
      dashboard: ['read', 'export'],
      patients: ['read', 'create', 'update', 'archive', 'export'],
      appointments: ['read', 'create', 'update', 'archive', 'approve', 'export'],
      encounters: ['read', 'create', 'update', 'archive', 'approve', 'export'],
      vaccinations: ['read', 'create', 'update', 'archive', 'export'],
      supplies: ['read', 'create', 'update', 'archive', 'approve', 'export'],
      billing: ['read', 'create', 'update', 'archive', 'approve', 'export'],
      reports: ['read', 'export'],
      settings: ['read', 'update', 'configure', 'export'],
    },
  },
  veterinarian: {
    id: 'veterinarian',
    label: 'Veterinarian Demo',
    shortLabel: 'Veterinarian',
    description: 'Reviews encounters, updates fictional observation notes, and logs vaccinations.',
    badgeColor: 'bg-sage-600 text-white',
    permissions: {
      dashboard: ['read'],
      patients: ['read', 'create', 'update'],
      appointments: ['read', 'update', 'approve'],
      encounters: ['read', 'create', 'update', 'approve', 'export'],
      vaccinations: ['read', 'create', 'update', 'export'],
      supplies: ['read', 'update'],
      billing: ['read'],
      reports: ['read', 'export'],
      settings: ['read'],
    },
  },
  receptionist: {
    id: 'receptionist',
    label: 'Receptionist',
    shortLabel: 'Receptionist',
    description: 'Registers owners/animals, manages appointments, check-ins, and follow-up reminders.',
    badgeColor: 'bg-sky-700 text-white',
    permissions: {
      dashboard: ['read'],
      patients: ['read', 'create', 'update'],
      appointments: ['read', 'create', 'update', 'export'],
      encounters: ['read'],
      vaccinations: ['read'],
      supplies: ['read'],
      billing: ['read', 'create'],
      reports: ['read'],
      settings: ['read'],
    },
  },
  assistant: {
    id: 'assistant',
    label: 'Assistant',
    shortLabel: 'Assistant',
    description: 'Logs clinic supplies, checks stock expiry, assists check-ins, and views schedules.',
    badgeColor: 'bg-amber-700 text-white',
    permissions: {
      dashboard: ['read'],
      patients: ['read', 'update'],
      appointments: ['read', 'update'],
      encounters: ['read', 'create'],
      vaccinations: ['read', 'create'],
      supplies: ['read', 'create', 'update'],
      billing: [],
      reports: ['read'],
      settings: [],
    },
  },
  cashier: {
    id: 'cashier',
    label: 'Cashier',
    shortLabel: 'Cashier',
    description: 'Creates local demo invoices, records payments, issues print receipts, and tracks follow-ups.',
    badgeColor: 'bg-teal-700 text-white',
    permissions: {
      dashboard: ['read'],
      patients: ['read'],
      appointments: ['read'],
      encounters: ['read'],
      vaccinations: ['read'],
      supplies: ['read'],
      billing: ['read', 'create', 'update', 'approve', 'export'],
      reports: ['read', 'export'],
      settings: [],
    },
  },
};

export const ROLE_LIST: RoleDefinition[] = Object.values(ROLES);

export function hasPermission(
  roleId: RoleId,
  module: ModuleKey,
  action: PermissionAction,
): boolean {
  const role = ROLES[roleId];
  if (!role) return false;
  return role.permissions[module]?.includes(action) ?? false;
}
