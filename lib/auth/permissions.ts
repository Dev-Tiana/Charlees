import { PermissionCode, RoleSlug } from '@/lib/types';

export type { PermissionCode };

export interface PermissionOption {
  code: PermissionCode;
  label: string;
  group: 'Operations' | 'Revenue & Finance' | 'Property & Care' | 'Administration';
}

export const ALL_PERMISSION_OPTIONS: PermissionOption[] = [
  { code: 'dashboard:view', label: 'View Management Dashboard', group: 'Operations' },
  { code: 'reservations:view', label: 'View Reservations', group: 'Operations' },
  { code: 'reservations:manage', label: 'Create & Manage Reservations', group: 'Operations' },
  { code: 'reservations:cancel_override', label: 'Override Cancellation Policy', group: 'Operations' },
  { code: 'cancellations:view', label: 'View Cancellation Requests', group: 'Revenue & Finance' },
  { code: 'cancellations:review', label: 'Approve / Reject Cancellations', group: 'Revenue & Finance' },
  { code: 'rooms:view', label: 'View Room Inventory', group: 'Operations' },
  { code: 'rooms:manage', label: 'Manage Physical Rooms', group: 'Operations' },
  { code: 'availability:view', label: 'View Room Availability Matrix', group: 'Operations' },
  { code: 'rates:manage', label: 'Manage Room Rates & Packages', group: 'Operations' },
  { code: 'housekeeping:view', label: 'View Housekeeping Queue', group: 'Property & Care' },
  { code: 'housekeeping:manage', label: 'Update Housekeeping Status', group: 'Property & Care' },
  { code: 'maintenance:view', label: 'View Maintenance Tickets', group: 'Property & Care' },
  { code: 'maintenance:manage', label: 'Create & Resolve Maintenance', group: 'Property & Care' },
  { code: 'payments:view', label: 'View Payments & Transactions', group: 'Revenue & Finance' },
  { code: 'payments:verify', label: 'Confirm Bank & POS Payments', group: 'Revenue & Finance' },
  { code: 'refunds:view', label: 'View Refund Queue', group: 'Revenue & Finance' },
  { code: 'refunds:approve', label: 'Approve / Reject Refunds', group: 'Revenue & Finance' },
  { code: 'refunds:process', label: 'Process & Settle Refunds', group: 'Revenue & Finance' },
  { code: 'chat:view', label: 'View Guest Live Chat', group: 'Property & Care' },
  { code: 'chat:reply', label: 'Reply & Resolve Guest Chat', group: 'Property & Care' },
  { code: 'media:manage', label: 'Upload & Manage Hotel Media', group: 'Property & Care' },
  { code: 'staff:manage', label: 'Manage Staff Accounts (Owner Only)', group: 'Administration' },
  { code: 'audit:view', label: 'View Immutable Audit Logs', group: 'Administration' },
  { code: 'reports:view', label: 'View Financial Reports & CSV', group: 'Administration' },
  { code: 'settings:manage', label: 'Manage Hotel Settings & Bank Info', group: 'Administration' },
];

export const ALL_PERMISSION_CODES: PermissionCode[] = ALL_PERMISSION_OPTIONS.map((p) => p.code);

const ROLE_PERMISSIONS: Record<RoleSlug, PermissionCode[]> = {
  owner: [...ALL_PERMISSION_CODES],
  administrator: [
    'dashboard:view',
    'reservations:view',
    'reservations:manage',
    'reservations:cancel_override',
    'cancellations:view',
    'cancellations:review',
    'rooms:view',
    'rooms:manage',
    'availability:view',
    'rates:manage',
    'housekeeping:view',
    'housekeeping:manage',
    'maintenance:view',
    'maintenance:manage',
    'payments:view',
    'payments:verify',
    'refunds:view',
    'refunds:approve',
    'refunds:process',
    'chat:view',
    'chat:reply',
    'media:manage',
    'audit:view',
    'reports:view',
    'settings:manage',
  ],
  manager: [
    'dashboard:view',
    'reservations:view',
    'reservations:manage',
    'reservations:cancel_override',
    'cancellations:view',
    'cancellations:review',
    'rooms:view',
    'rooms:manage',
    'availability:view',
    'rates:manage',
    'housekeeping:view',
    'housekeeping:manage',
    'maintenance:view',
    'maintenance:manage',
    'payments:view',
    'payments:verify',
    'refunds:view',
    'refunds:approve',
    'refunds:process',
    'chat:view',
    'chat:reply',
    'media:manage',
    'audit:view',
    'reports:view',
  ],
  receptionist: [
    'dashboard:view',
    'reservations:view',
    'reservations:manage',
    'cancellations:view',
    'rooms:view',
    'availability:view',
    'housekeeping:view',
    'maintenance:view',
    'maintenance:manage',
    'payments:view',
    'refunds:view',
    'chat:view',
    'chat:reply',
  ],
  accountant: [
    'dashboard:view',
    'reservations:view',
    'cancellations:view',
    'availability:view',
    'payments:view',
    'payments:verify',
    'refunds:view',
    'refunds:approve',
    'refunds:process',
    'audit:view',
    'reports:view',
  ],
  housekeeping: [
    'dashboard:view',
    'rooms:view',
    'housekeeping:view',
    'housekeeping:manage',
    'maintenance:view',
    'maintenance:manage',
  ],
};

export function getPermissionsForRole(role: RoleSlug): PermissionCode[] {
  return [...(ROLE_PERMISSIONS[role] ?? [])];
}

export function sanitizePermissionsForRole(
  role: RoleSlug,
  permissions?: string[] | null
): PermissionCode[] {
  if (role === 'owner') {
    return [...ALL_PERMISSION_CODES];
  }
  if (!Array.isArray(permissions) || permissions.length === 0) {
    return getPermissionsForRole(role);
  }
  const allowedSet = new Set<PermissionCode>(ALL_PERMISSION_CODES);
  const filtered = permissions.filter(
    (code): code is PermissionCode =>
      typeof code === 'string' && code !== 'staff:manage' && allowedSet.has(code as PermissionCode)
  );
  return filtered.length > 0 ? Array.from(new Set(filtered)) : getPermissionsForRole(role);
}

export function roleHasPermission(
  role: RoleSlug,
  permission: PermissionCode,
  customPermissions?: PermissionCode[] | null
): boolean {
  if (role === 'owner') {
    return true;
  }
  if (permission === 'staff:manage') {
    return false;
  }
  if (Array.isArray(customPermissions) && customPermissions.length > 0) {
    return customPermissions.includes(permission);
  }
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function staffHasPermission(
  staff: { role: RoleSlug; permissions?: PermissionCode[] | null },
  permission: PermissionCode
): boolean {
  return roleHasPermission(staff.role, permission, staff.permissions);
}

export function getRoleLabel(role: RoleSlug): string {
  const labels: Record<RoleSlug, string> = {
    owner: 'Owner',
    administrator: 'Administrator',
    manager: 'Manager',
    receptionist: 'Receptionist',
    accountant: 'Accountant',
    housekeeping: 'Housekeeping',
  };
  return labels[role] || role;
}

const CANONICAL_ROLE_SLUGS: ReadonlySet<RoleSlug> = new Set<RoleSlug>([
  'owner',
  'administrator',
  'manager',
  'receptionist',
  'accountant',
  'housekeeping',
]);

export function normalizeRoleSlug(value: unknown): RoleSlug | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase() as RoleSlug;
  return CANONICAL_ROLE_SLUGS.has(normalized) ? normalized : null;
}
