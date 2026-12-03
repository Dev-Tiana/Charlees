import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getStaffAuthMode, getTempOwnerEnvConfig } from '@/lib/auth/mode';
import { generateTemporaryPassword, hashPassword } from '@/lib/auth/password';
import { requireStaffPermission } from '@/lib/auth/session';
import { ALL_PERMISSION_CODES, sanitizePermissionsForRole } from '@/lib/auth/permissions';
import {
  createPasswordStaffInOperationalStore,
  getStaffUserByEmail,
  getStaffUserByUid,
  getStaffUsers,
  syncFirebaseStaffToOperationalStore,
  updateStaffMemberInStore,
} from '@/lib/db/store';
import type { PermissionCode } from '@/lib/types';

const permissionEnum = z.enum(ALL_PERMISSION_CODES as [PermissionCode, ...PermissionCode[]]);

const assignableRoleEnum = z.enum([
  'administrator',
  'manager',
  'receptionist',
  'accountant',
  'housekeeping',
]);

const createFirebaseStaffSchema = z.object({
  uid: z.string().trim().min(6).max(128),
  email: z.string().trim().email().max(160),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().nullable(),
  roleSlug: assignableRoleEnum,
  department: z.string().trim().min(2).max(80),
  permissions: z.array(permissionEnum).optional().nullable(),
});

const createPasswordStaffSchema = z.object({
  email: z.string().trim().email().max(160),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(40).optional().nullable(),
  roleSlug: assignableRoleEnum,
  department: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128).optional(),
  generatePassword: z.boolean().optional(),
  permissions: z.array(permissionEnum).optional().nullable(),
});

const updateStaffSchema = z.object({
  targetUidOrId: z.string().trim().min(2).max(128),
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).optional().nullable(),
  department: z.string().trim().min(2).max(80).optional(),
  roleSlug: z
    .enum([
      'owner',
      'administrator',
      'manager',
      'receptionist',
      'accountant',
      'housekeeping',
    ])
    .optional(),
  employmentStatus: z.enum(['active', 'suspended', 'inactive']).optional(),
  permissions: z.array(permissionEnum).optional().nullable(),
  newPassword: z.string().min(8).max(128).optional(),
  generateNewPassword: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireStaffPermission(req, 'staff:manage');
    if (session.role !== 'owner') {
      return NextResponse.json(
        { error: 'Only the Hotel Owner can create staff accounts.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const authMode = getStaffAuthMode();

    if (authMode === 'temporary_password') {
      const parsed = createPasswordStaffSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Provide a valid staff name, email, role, department, and password (min 8 chars) or choose auto-generate.' },
          { status: 400 }
        );
      }

      const normalizedEmail = parsed.data.email.trim().toLowerCase();
      const tempOwner = getTempOwnerEnvConfig();
      if (tempOwner && tempOwner.email === normalizedEmail) {
        return NextResponse.json(
          { error: 'This email is reserved for the Hotel Owner account.' },
          { status: 409 }
        );
      }

      const existingByEmail = await getStaffUserByEmail(normalizedEmail);
      if (existingByEmail) {
        return NextResponse.json(
          { error: 'A staff account with this email already exists.' },
          { status: 409 }
        );
      }

      const shouldGenerate = Boolean(parsed.data.generatePassword) || !parsed.data.password;
      const temporaryPassword = shouldGenerate
        ? generateTemporaryPassword(14)
        : parsed.data.password!;

      const created = await createPasswordStaffInOperationalStore({
        email: normalizedEmail,
        fullName: parsed.data.fullName,
        phone: parsed.data.phone ?? null,
        roleSlug: parsed.data.roleSlug,
        department: parsed.data.department,
        password: temporaryPassword,
        permissions: sanitizePermissionsForRole(parsed.data.roleSlug, parsed.data.permissions),
        actor: {
          userId: session.userId,
          staffId: session.staffId,
          email: session.email,
          role: session.role,
        },
      });

      return NextResponse.json(
        {
          ok: true,
          staff: created,
          temporaryPassword,
        },
        { status: 201 }
      );
    }

    const parsed = createFirebaseStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Provide a valid Firebase UID, staff name, email, role, and department.' },
        { status: 400 }
      );
    }

    const [existingByEmail, existingByUid] = await Promise.all([
      getStaffUserByEmail(parsed.data.email),
      getStaffUserByUid(parsed.data.uid),
    ]);
    if (existingByEmail || existingByUid) {
      return NextResponse.json(
        { error: 'A staff account with this email or Firebase UID already exists.' },
        { status: 409 }
      );
    }

    const created = await syncFirebaseStaffToOperationalStore({
      uid: parsed.data.uid,
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone ?? null,
      roleSlug: parsed.data.roleSlug,
      department: parsed.data.department,
      employmentStatus: 'active',
      permissions: sanitizePermissionsForRole(parsed.data.roleSlug, parsed.data.permissions),
      actor: { userId: session.userId, email: session.email, role: session.role },
      action: 'staff.created',
    });

    return NextResponse.json({ ok: true, staff: created }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to create staff member.';
    const status = msg === 'UNAUTHORIZED' ? 401 : msg === 'FORBIDDEN' ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireStaffPermission(req, 'staff:manage');
    if (session.role !== 'owner') {
      return NextResponse.json(
        { error: 'Only the Hotel Owner can modify staff roles, permissions, or access status.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = updateStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid staff update payload.' }, { status: 400 });
    }

    const allStaff = await getStaffUsers();
    const target = allStaff.find(
      (s) =>
        s.user_id === parsed.data.targetUidOrId ||
        s.id === parsed.data.targetUidOrId
    );
    if (!target) {
      return NextResponse.json({ error: 'Staff member not found.' }, { status: 404 });
    }

    const isSelf =
      target.user_id === session.userId ||
      target.id === session.staffId ||
      target.email === session.email;

    if (isSelf) {
      if (parsed.data.employmentStatus && parsed.data.employmentStatus !== 'active') {
        return NextResponse.json(
          { error: 'The Hotel Owner cannot suspend or deactivate their own active account.' },
          { status: 400 }
        );
      }
      if (parsed.data.roleSlug && parsed.data.roleSlug !== 'owner') {
        return NextResponse.json(
          { error: 'The Hotel Owner cannot demote their own Owner role.' },
          { status: 400 }
        );
      }
    }

    if (parsed.data.roleSlug === 'owner' && target.role_slug !== 'owner') {
      return NextResponse.json(
        { error: 'Assigning the Owner role to another staff account is not permitted.' },
        { status: 403 }
      );
    }

    let passwordHash: string | undefined;
    let issuedTemporaryPassword: string | undefined;
    const wantsPasswordReset = Boolean(parsed.data.generateNewPassword || parsed.data.newPassword);

    if (wantsPasswordReset) {
      if (getStaffAuthMode() !== 'temporary_password') {
        return NextResponse.json(
          { error: 'Temporary password resets are only available in temporary password auth mode.' },
          { status: 400 }
        );
      }
      const tempOwner = getTempOwnerEnvConfig();
      if (
        target.role_slug === 'owner' ||
        (tempOwner && target.email.toLowerCase() === tempOwner.email)
      ) {
        return NextResponse.json(
          {
            error:
              'Owner credentials are managed via the TEMP_OWNER_EMAIL and TEMP_OWNER_PASSWORD server environment variables.',
          },
          { status: 400 }
        );
      }
      issuedTemporaryPassword = parsed.data.generateNewPassword
        ? generateTemporaryPassword(14)
        : parsed.data.newPassword!;
      passwordHash = await hashPassword(issuedTemporaryPassword);
    }

    const updated = await updateStaffMemberInStore({
      targetUidOrId: target.user_id || target.id,
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      department: parsed.data.department,
      roleSlug: parsed.data.roleSlug,
      employmentStatus: parsed.data.employmentStatus,
      permissions: parsed.data.permissions,
      passwordHash,
      actor: {
        userId: session.userId,
        staffId: session.staffId,
        email: session.email,
        role: session.role,
      },
    });

    return NextResponse.json({
      ok: true,
      staff: updated,
      ...(issuedTemporaryPassword ? { temporaryPassword: issuedTemporaryPassword } : {}),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to update staff member.';
    const status = msg === 'UNAUTHORIZED' ? 401 : msg === 'FORBIDDEN' ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
