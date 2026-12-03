'use client';

import { useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { PermissionCode, RoleSlug, StaffUser } from '@/lib/types';
import type { StaffAuthMode } from '@/lib/auth/mode';
import { formatLagosDateTime, formatNaira } from '@/lib/timezone';
import {
  ALL_PERMISSION_OPTIONS,
  getPermissionsForRole,
  getRoleLabel,
  roleHasPermission,
  sanitizePermissionsForRole,
} from '@/lib/auth/permissions';
import { AdminSnapshotData } from '@/components/admin/admin-types';
import { useFirebase } from '@/components/firebase/FirebaseProvider';
import {
  createStaffFirebaseAuthAccount,
  createStaffProfileInFirestore,
  FIREBASE_CONSOLE_FIRESTORE_URL,
  FIREBASE_CONSOLE_STORAGE_URL,
  firebaseConfig,
  updateStaffProfileInFirestore,
} from '@/lib/firebase/client';
import { syncCatalogAndMediaToFirestore } from '@/lib/firebase/hotel-store';

function generateBrowserTempPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*-_+';
  const all = upper + lower + digits + symbols;

  const pickIndex = (max: number) => {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % max;
  };

  const chars: string[] = [
    upper[pickIndex(upper.length)],
    lower[pickIndex(lower.length)],
    digits[pickIndex(digits.length)],
    symbols[pickIndex(symbols.length)],
  ];
  for (let i = chars.length; i < length; i += 1) {
    chars.push(all[pickIndex(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = pickIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

const ASSIGNABLE_ROLES: Array<Exclude<RoleSlug, 'owner'>> = [
  'administrator',
  'manager',
  'receptionist',
  'accountant',
  'housekeeping',
];

const PERMISSION_GROUPS: Array<'Operations' | 'Revenue & Finance' | 'Property & Care' | 'Administration'> = [
  'Operations',
  'Revenue & Finance',
  'Property & Care',
  'Administration',
];

function statusBadgeClass(status: StaffUser['employment_status']) {
  if (status === 'active') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (status === 'suspended') return 'bg-red-50 text-red-800 border-red-200';
  return 'bg-[#F2EDE4] text-[#5C574F] border-[#D8D1C5]';
}

export function StaffManagementModule({
  data,
  role,
  permissions,
  currentUserId,
  authMode = 'temporary_password',
  onRefresh,
}: {
  data: AdminSnapshotData;
  role: RoleSlug;
  permissions?: PermissionCode[];
  currentUserId?: string;
  authMode?: StaffAuthMode;
  onRefresh: () => Promise<void>;
}) {
  const isOwner = role === 'owner' && roleHasPermission(role, 'staff:manage', permissions);
  const isTempPasswordMode = authMode === 'temporary_password';
  const { user: firebaseUser } = useFirebase();

  // Create staff state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [roleSlug, setRoleSlug] = useState<Exclude<RoleSlug, 'owner'>>('receptionist');
  const [department, setDepartment] = useState('Front Desk');
  const [password, setPassword] = useState('');
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [autoGenerateOnServer, setAutoGenerateOnServer] = useState(false);
  const [newPermissions, setNewPermissions] = useState<PermissionCode[]>(() =>
    getPermissionsForRole('receptionist')
  );
  const [showCreatePerms, setShowCreatePerms] = useState(false);
  const [creating, setCreating] = useState(false);

  // Edit staff state
  const [editingMember, setEditingMember] = useState<StaffUser | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editRoleSlug, setEditRoleSlug] = useState<RoleSlug>('receptionist');
  const [editPermissions, setEditPermissions] = useState<PermissionCode[]>([]);
  const [editNewPassword, setEditNewPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);

  const [issuedCredential, setIssuedCredential] = useState<{
    fullName: string;
    email: string;
    roleLabel: string;
    temporaryPassword: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleRoleChangeOnCreate = (nextRole: Exclude<RoleSlug, 'owner'>) => {
    setRoleSlug(nextRole);
    setNewPermissions(getPermissionsForRole(nextRole));
  };

  const toggleCreatePermission = (code: PermissionCode) => {
    if (code === 'staff:manage') return;
    setNewPermissions((prev) =>
      prev.includes(code) ? prev.filter((p) => p !== code) : [...prev, code]
    );
  };

  const toggleEditPermission = (code: PermissionCode) => {
    if (code === 'staff:manage' && editRoleSlug !== 'owner') return;
    setEditPermissions((prev) =>
      prev.includes(code) ? prev.filter((p) => p !== code) : [...prev, code]
    );
  };

  const handleCopyCredentials = async () => {
    if (!issuedCredential) return;
    const text = `Charlees Hotel Staff Access\nName: ${issuedCredential.fullName}\nRole: ${issuedCredential.roleLabel}\nEmail: ${issuedCredential.email}\nTemporary Password: ${issuedCredential.temporaryPassword}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      setCopiedCreds(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setError('');
    setSuccessMsg('');
    setIssuedCredential(null);
    setCopiedCreds(false);

    const normalizedEmail = email.trim().toLowerCase();
    if (data.staff.some((s) => s.email.toLowerCase() === normalizedEmail)) {
      setError(`A staff account with email ${normalizedEmail} already exists.`);
      return;
    }

    if (isTempPasswordMode && !autoGenerateOnServer && password.length < 8) {
      setError('Enter a temporary password of at least 8 characters or choose Auto-generate.');
      return;
    }

    setCreating(true);
    try {
      const resolvedPermissions = sanitizePermissionsForRole(roleSlug, newPermissions);

      if (isTempPasswordMode) {
        const res = await fetch('/api/admin/staff', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: normalizedEmail,
            fullName: fullName.trim(),
            phone: phone.trim() || null,
            roleSlug,
            department: department.trim() || 'Operations',
            password: autoGenerateOnServer ? undefined : password,
            generatePassword: autoGenerateOnServer,
            permissions: resolvedPermissions,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || 'Could not create staff account.');
          return;
        }

        const createdName = fullName.trim();
        const roleName = getRoleLabel(roleSlug);
        if (json.temporaryPassword) {
          setIssuedCredential({
            fullName: createdName,
            email: normalizedEmail,
            roleLabel: roleName,
            temporaryPassword: json.temporaryPassword as string,
          });
        }

        setFullName('');
        setEmail('');
        setPhone('');
        setPassword('');
        setShowCreatePassword(false);
        setAutoGenerateOnServer(false);
        setDepartment('Front Desk');
        setRoleSlug('receptionist');
        setNewPermissions(getPermissionsForRole('receptionist'));
        setShowCreatePerms(false);
        setSuccessMsg(`Created staff account for ${normalizedEmail} (${roleName}).`);
        await onRefresh();
        return;
      }

      // Firebase mode: 1. Provision Firebase Auth Email/Password account using isolated secondary app
      const authCreated = await createStaffFirebaseAuthAccount({
        email: normalizedEmail,
        password,
        fullName: fullName.trim(),
      });

      // 2. Write authoritative Firestore /staff_users/{uid} record
      if (firebaseUser) {
        await createStaffProfileInFirestore({
          uid: authCreated.uid,
          email: normalizedEmail,
          fullName: fullName.trim(),
          phone: phone.trim() || null,
          roleSlug,
          department: department.trim() || 'Operations',
          permissions: resolvedPermissions,
        });
      }

      // 3. Sync staff profile to backend operational store & audit log
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid: authCreated.uid,
          email: normalizedEmail,
          fullName: fullName.trim(),
          phone: phone.trim() || null,
          roleSlug,
          department: department.trim() || 'Operations',
          permissions: resolvedPermissions,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Could not save staff account on server.');
        return;
      }

      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setDepartment('Front Desk');
      setRoleSlug('receptionist');
      setNewPermissions(getPermissionsForRole('receptionist'));
      setShowCreatePerms(false);
      setSuccessMsg(`Created staff account for ${normalizedEmail} (${getRoleLabel(roleSlug)}).`);
      await onRefresh();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/email-already-in-use') {
        setError('This email already exists in Firebase Authentication.');
      } else if (code === 'auth/operation-not-allowed') {
        setError('Email/Password sign-in must be enabled in Firebase Console Authentication > Sign-in method.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to create staff account.');
      }
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (member: StaffUser) => {
    setError('');
    setSuccessMsg('');
    setEditingMember(member);
    setEditFullName(member.full_name);
    setEditPhone(member.phone || '');
    setEditDepartment(member.department);
    setEditRoleSlug(member.role_slug);
    setEditPermissions(sanitizePermissionsForRole(member.role_slug, member.permissions));
    setEditNewPassword('');
    setShowEditPassword(false);
  };

  const handleEditRoleChange = (nextRole: RoleSlug) => {
    setEditRoleSlug(nextRole);
    setEditPermissions(getPermissionsForRole(nextRole));
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember || !isOwner) return;
    if (isTempPasswordMode && editNewPassword && editNewPassword.length < 8) {
      setError('New temporary password must be at least 8 characters.');
      return;
    }

    setSavingEdit(true);
    setError('');
    setSuccessMsg('');
    try {
      const resolvedPermissions = sanitizePermissionsForRole(editRoleSlug, editPermissions);

      if (!isTempPasswordMode && firebaseUser && editingMember.user_id) {
        await updateStaffProfileInFirestore({
          uid: editingMember.user_id,
          email: editingMember.email,
          fullName: editFullName.trim(),
          phone: editPhone.trim() || null,
          roleSlug: editRoleSlug,
          department: editDepartment.trim() || 'Operations',
          employmentStatus: editingMember.employment_status,
          permissions: resolvedPermissions,
        }).catch(() => undefined);
      }

      const res = await fetch('/api/admin/staff', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUidOrId: editingMember.user_id || editingMember.id,
          fullName: editFullName.trim(),
          phone: editPhone.trim() || null,
          department: editDepartment.trim() || 'Operations',
          roleSlug: editRoleSlug,
          permissions: resolvedPermissions,
          ...(isTempPasswordMode && editNewPassword ? { newPassword: editNewPassword } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Unable to update staff profile.');
        return;
      }

      if (json.temporaryPassword) {
        setCopiedCreds(false);
        setIssuedCredential({
          fullName: editFullName.trim(),
          email: editingMember.email,
          roleLabel: getRoleLabel(editRoleSlug),
          temporaryPassword: json.temporaryPassword as string,
        });
      }

      setSuccessMsg(
        json.temporaryPassword
          ? `Updated profile, permissions, and temporary password for ${editingMember.email}.`
          : `Updated profile and permissions for ${editingMember.email}.`
      );
      setEditingMember(null);
      setEditNewPassword('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save staff changes.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleEmploymentStatus = async (
    member: StaffUser,
    nextStatus: StaffUser['employment_status']
  ) => {
    if (!isOwner) return;
    setStatusBusyId(member.id);
    setError('');
    setSuccessMsg('');
    try {
      if (!isTempPasswordMode && firebaseUser && member.user_id) {
        await updateStaffProfileInFirestore({
          uid: member.user_id,
          email: member.email,
          fullName: member.full_name,
          phone: member.phone,
          roleSlug: member.role_slug,
          department: member.department,
          employmentStatus: nextStatus,
          permissions: sanitizePermissionsForRole(member.role_slug, member.permissions),
        }).catch(() => undefined);
      }

      const res = await fetch('/api/admin/staff', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUidOrId: member.user_id || member.id,
          employmentStatus: nextStatus,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Unable to update staff status.');
        return;
      }

      setSuccessMsg(
        nextStatus === 'active'
          ? `Restored dashboard access for ${member.email}.`
          : `Suspended dashboard access for ${member.email}.`
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update staff access status.');
    } finally {
      setStatusBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {!isOwner ? (
        <div className="bg-white border border-[#E5DFD5] p-5 text-xs text-[#5C574F]">
          Only the Hotel Owner may create staff accounts, modify roles, customize permissions, or suspend access.
        </div>
      ) : (
        <form onSubmit={handleAddStaff} className="bg-white border border-[#E5DFD5] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#171614] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#8C6822]" aria-hidden="true" />
                <span>
                  {isTempPasswordMode
                    ? 'Create Staff Account'
                    : 'Create Staff Account (Firebase Authentication)'}
                </span>
              </h2>
              <p className="text-[11px] text-[#6B6459] mt-0.5">
                {isTempPasswordMode
                  ? 'Creates an active staff account with a scrypt-hashed temporary password and role-based dashboard permissions.'
                  : 'Creates a Firebase Email/Password user and authoritative Firestore staff profile without signing you out.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreatePerms((p) => !p)}
              className="px-3 py-1.5 text-[11px] border border-[#D8D1C5] bg-[#FAF9F6] text-[#171614] hover:border-[#8C6822]"
            >
              {showCreatePerms
                ? 'Hide Permission Matrix'
                : `Customize Permissions (${newPermissions.length})`}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              minLength={2}
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            />
            <input
              type="email"
              required
              placeholder="Work Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            />
            <input
              type="text"
              placeholder="Phone (Optional)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <div className="flex items-stretch">
                <div className="relative flex-1 min-w-0">
                  <input
                    type={showCreatePassword ? 'text' : 'password'}
                    required={!isTempPasswordMode || !autoGenerateOnServer}
                    disabled={isTempPasswordMode && autoGenerateOnServer}
                    minLength={8}
                    placeholder={
                      isTempPasswordMode && autoGenerateOnServer
                        ? 'Auto-generated on submit'
                        : 'Temporary Password (min 8 chars)'
                    }
                    value={autoGenerateOnServer ? '' : password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-9 pl-3 pr-8 text-xs border border-[#D8D1C5] bg-[#FAF9F6] disabled:bg-[#F2EDE4] disabled:text-[#6B6459]"
                  />
                  {!autoGenerateOnServer ? (
                    <button
                      type="button"
                      onClick={() => setShowCreatePassword((prev) => !prev)}
                      aria-label={showCreatePassword ? 'Hide password' : 'Show password'}
                      className="absolute inset-y-0 right-0 px-2 inline-flex items-center text-[#5C574F] hover:text-[#171614]"
                    >
                      {showCreatePassword ? (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  ) : null}
                </div>
                {isTempPasswordMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAutoGenerateOnServer(false);
                      setPassword(generateBrowserTempPassword(14));
                      setShowCreatePassword(true);
                    }}
                    title="Generate strong temporary password"
                    className="px-2.5 h-9 border border-l-0 border-[#D8D1C5] bg-[#FAF8F4] text-[11px] font-medium text-[#171614] hover:bg-[#EFEAE0] inline-flex items-center gap-1 shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>Generate</span>
                  </button>
                ) : null}
              </div>
              {isTempPasswordMode ? (
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#5C574F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoGenerateOnServer}
                    onChange={(e) => setAutoGenerateOnServer(e.target.checked)}
                  />
                  <span>Auto-generate password on submit</span>
                </label>
              ) : null}
            </div>
            <select
              aria-label="Staff role"
              value={roleSlug}
              onChange={(e) => handleRoleChangeOnCreate(e.target.value as Exclude<RoleSlug, 'owner'>)}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            >
              {ASSIGNABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {getRoleLabel(r)}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
            />
            <button
              type="submit"
              disabled={creating}
              className="h-9 inline-flex items-center justify-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] text-xs font-medium hover:bg-[#24211D] disabled:opacity-60"
            >
              {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : null}
              <span>{creating ? 'Creating Account...' : 'Create Staff Member'}</span>
            </button>
          </div>

          {showCreatePerms ? (
            <div className="border-t border-[#EFEAE0] pt-4 space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#8C6822]">
                Granular Module Permissions for {getRoleLabel(roleSlug)}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {PERMISSION_GROUPS.map((group) => (
                  <div key={group} className="space-y-1.5 bg-[#FAF8F4] border border-[#EAE2D3] p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B6459]">
                      {group}
                    </p>
                    {ALL_PERMISSION_OPTIONS.filter(
                      (opt) => opt.group === group && opt.code !== 'staff:manage'
                    ).map((opt) => (
                      <label
                        key={opt.code}
                        className="flex items-start gap-2 text-[11px] text-[#171614] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={newPermissions.includes(opt.code)}
                          onChange={() => toggleCreatePermission(opt.code)}
                          className="mt-0.5"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </form>
      )}

      {error ? (
        <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 p-3">
          {error}
        </p>
      ) : null}
      {successMsg ? (
        <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 p-3">
          {successMsg}
        </p>
      ) : null}

      {issuedCredential ? (
        <div className="bg-[#FAF8F4] border border-[#8C6822]/45 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#8C6822] shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-[#171614]">
                  Temporary Credentials Issued (Shown Once)
                </p>
                <p className="text-[11px] text-[#5C574F]">
                  Share this temporary password securely with {issuedCredential.fullName}. It is stored hashed and cannot be retrieved later.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIssuedCredential(null)}
              aria-label="Dismiss issued credentials"
              className="p-1 text-[#5C574F] hover:text-[#171614]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="bg-white border border-[#E5DFD5] p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1 font-mono">
              <p className="text-[#171614]">
                <span className="text-[#6B6459]">Email:</span> {issuedCredential.email} ({issuedCredential.roleLabel})
              </p>
              <p className="text-[#171614]">
                <span className="text-[#6B6459]">Temporary Password:</span>{' '}
                <strong className="select-all">{issuedCredential.temporaryPassword}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyCredentials}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0D0D0E] text-[#FAF9F6] text-[11px] font-medium hover:bg-[#24211D]"
            >
              {copiedCreds ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copiedCreds ? 'Copied' : 'Copy Credentials'}</span>
            </button>
          </div>
        </div>
      ) : null}

      {editingMember && isOwner ? (
        <form onSubmit={handleSaveEdit} className="bg-white border border-[#8C6822]/40 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#EFEAE0] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[#171614]">
                Edit Staff Profile &amp; Permissions · {editingMember.email}
              </h3>
              <p className="text-[11px] text-[#6B6459]">
                Role and permission updates take effect immediately across APIs and navigation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingMember(null)}
              className="p-1.5 border border-[#D8D1C5] text-[#5C574F] hover:text-[#171614]"
              aria-label="Close editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-[#5C574F] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                className="w-full h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#5C574F] mb-1">Phone</label>
              <input
                type="text"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="w-full h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#5C574F] mb-1">Department</label>
              <input
                type="text"
                required
                value={editDepartment}
                onChange={(e) => setEditDepartment(e.target.value)}
                className="w-full h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#5C574F] mb-1">Assigned Role</label>
              {editingMember.role_slug === 'owner' ? (
                <input
                  type="text"
                  disabled
                  value="Owner (Locked)"
                  className="w-full h-9 px-3 text-xs border border-[#D8D1C5] bg-[#F2EDE4] text-[#5C574F]"
                />
              ) : (
                <select
                  value={editRoleSlug}
                  onChange={(e) => handleEditRoleChange(e.target.value as RoleSlug)}
                  className="w-full h-9 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {getRoleLabel(r)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {isTempPasswordMode && editingMember.role_slug !== 'owner' ? (
            <div className="border-t border-[#EFEAE0] pt-4">
              <label className="block text-[11px] text-[#5C574F] mb-1">
                Reset Temporary Password (Optional — leave blank to keep existing password)
              </label>
              <div className="flex items-stretch max-w-md">
                <div className="relative flex-1 min-w-0">
                  <input
                    type={showEditPassword ? 'text' : 'password'}
                    minLength={8}
                    placeholder="New temporary password (min 8 chars)"
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    className="w-full h-9 pl-3 pr-8 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword((prev) => !prev)}
                    aria-label={showEditPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 px-2 inline-flex items-center text-[#5C574F] hover:text-[#171614]"
                  >
                    {showEditPassword ? (
                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditNewPassword(generateBrowserTempPassword(14));
                    setShowEditPassword(true);
                  }}
                  className="px-3 h-9 border border-l-0 border-[#D8D1C5] bg-[#FAF8F4] text-[11px] font-medium text-[#171614] hover:bg-[#EFEAE0] inline-flex items-center gap-1 shrink-0"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>Generate</span>
                </button>
              </div>
            </div>
          ) : null}

          {editingMember.role_slug !== 'owner' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {PERMISSION_GROUPS.map((group) => (
                <div key={group} className="space-y-1.5 bg-[#FAF8F4] border border-[#EAE2D3] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6B6459]">
                    {group}
                  </p>
                  {ALL_PERMISSION_OPTIONS.filter(
                    (opt) => opt.group === group && opt.code !== 'staff:manage'
                  ).map((opt) => (
                    <label
                      key={opt.code}
                      className="flex items-start gap-2 text-[11px] text-[#171614] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={editPermissions.includes(opt.code)}
                        onChange={() => toggleEditPermission(opt.code)}
                        className="mt-0.5"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingMember(null)}
              className="h-9 px-4 border border-[#D8D1C5] text-xs text-[#5C574F] hover:text-[#171614]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="h-9 px-5 inline-flex items-center gap-1.5 bg-[#0D0D0E] text-[#FAF9F6] text-xs font-medium hover:bg-[#24211D] disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingEdit ? 'Saving...' : 'Save Staff Changes'}</span>
            </button>
          </div>
        </form>
      ) : null}

      <div className="bg-white border border-[#E5DFD5] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF8F4] border-b border-[#E5DFD5] text-[#5C574F]">
            <tr>
              <th className="py-3 px-4 font-medium">Staff Member</th>
              <th className="py-3 px-4 font-medium">Role &amp; Department</th>
              <th className="py-3 px-4 font-medium">Permissions</th>
              <th className="py-3 px-4 font-medium">Status</th>
              {isOwner ? <th className="py-3 px-4 font-medium text-right">Actions</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2EDE4]">
            {data.staff.map((member) => {
              const memberPerms = sanitizePermissionsForRole(member.role_slug, member.permissions);
              const isSelfOrOwner =
                member.role_slug === 'owner' ||
                (Boolean(currentUserId) && member.user_id === currentUserId);
              return (
                <tr key={member.id} className="hover:bg-[#FAF8F4]">
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#171614]">{member.full_name}</p>
                    <p className="text-[11px] text-[#5C574F]">{member.email}</p>
                    {member.phone ? (
                      <p className="text-[11px] font-mono text-[#6B6459]">{member.phone}</p>
                    ) : null}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#171614]">{getRoleLabel(member.role_slug)}</p>
                    <p className="text-[11px] text-[#6B6459]">{member.department}</p>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[11px] text-[#5C574F]">
                    {memberPerms.length} granted
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 border text-[11px] capitalize font-medium ${statusBadgeClass(
                        member.employment_status
                      )}`}
                    >
                      {member.employment_status}
                    </span>
                  </td>
                  {isOwner ? (
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => startEdit(member)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D8D1C5] text-[11px] text-[#171614] hover:border-[#8C6822]"
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      {!isSelfOrOwner ? (
                        member.employment_status === 'active' ? (
                          <button
                            type="button"
                            disabled={statusBusyId === member.id}
                            onClick={() => handleToggleEmploymentStatus(member, 'suspended')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-red-200 text-[11px] text-red-800 hover:bg-red-50 disabled:opacity-50"
                          >
                            <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                            <span>Suspend</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={statusBusyId === member.id}
                            onClick={() => handleToggleEmploymentStatus(member, 'active')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-emerald-200 text-[11px] text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            <UserCheck className="w-3 h-3" aria-hidden="true" />
                            <span>Activate</span>
                          </button>
                        )
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReportsModule({ data }: { data: AdminSnapshotData }) {
  const confirmedByCategory = data.categories.map((cat) => {
    const matchingRes = data.reservations.filter(
      (r) => r.category_id === cat.id && r.payment_status === 'paid'
    );
    const rev = matchingRes.reduce((s, r) => s + r.total_amount_ngn, 0);
    return { name: cat.name, count: matchingRes.length, revenue: rev };
  });

  const paystackTotal = data.payments
    .filter((p) => p.method === 'online_paystack' && p.status === 'confirmed')
    .reduce((s, p) => s + p.amount_ngn, 0);
  const transferTotal = data.payments
    .filter((p) => p.method === 'bank_transfer' && p.status === 'confirmed')
    .reduce((s, p) => s + p.amount_ngn, 0);
  const posTotal = data.payments
    .filter((p) => p.method === 'pos' && p.status === 'confirmed')
    .reduce((s, p) => s + p.amount_ngn, 0);

  const exportCsv = () => {
    const rows = [
      ['Booking Ref', 'Guest', 'Email', 'Check In', 'Check Out', 'Status', 'Payment Status', 'Total NGN'],
      ...data.reservations.map((res) => {
        const guest = data.guests.find((g) => g.id === res.primary_guest_id);
        return [
          res.booking_reference,
          guest?.full_name || '',
          guest?.email || '',
          res.check_in_date,
          res.check_out_date,
          res.status,
          res.payment_status,
          String(res.total_amount_ngn),
        ];
      }),
    ];
    const csv = rows
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'charlees-reservations-report.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5DFD5] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#171614]">Revenue, Channel &amp; Cancellation Reports</h2>
          <p className="text-xs text-[#6B6459]">
            Live financial breakdown derived from verified reservations, payments, cancellations, and refunds.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-2 bg-[#0D0D0E] text-[#FAF9F6] px-4 py-2 text-xs font-medium hover:bg-[#24211D] whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Download CSV</span>
        </button>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#6B6459]">Paystack Verified Revenue</p>
          <p className="mt-1 text-xl font-mono tabular-nums font-semibold text-[#171614]">
            {formatNaira(paystackTotal)}
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#6B6459]">Bank Transfer Verified Revenue</p>
          <p className="mt-1 text-xl font-mono tabular-nums font-semibold text-[#171614]">
            {formatNaira(transferTotal)}
          </p>
        </div>
        <div className="bg-white border border-[#E5DFD5] p-5">
          <p className="text-xs text-[#6B6459]">Front Desk POS Revenue</p>
          <p className="mt-1 text-xl font-mono tabular-nums font-semibold text-[#171614]">
            {formatNaira(posTotal)}
          </p>
        </div>
      </section>

      <section className="bg-white border border-[#E5DFD5] p-5 space-y-4">
        <h3 className="text-sm font-semibold text-[#171614]">Confirmed Revenue by Room Category</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {confirmedByCategory.map((row) => (
            <div key={row.name} className="border border-[#E5DFD5] p-4">
              <p className="text-xs text-[#6B6459]">{row.name}</p>
              <p className="mt-1 text-lg font-mono tabular-nums font-semibold text-[#171614]">
                {formatNaira(row.revenue)}
              </p>
              <p className="text-[11px] text-[#6B6459]">{row.count} paid bookings</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border border-[#E5DFD5] overflow-x-auto">
        <div className="p-4 border-b border-[#EFEAE0] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#171614]">Guest Directory</h3>
          <span className="text-xs font-mono tabular-nums text-[#6B6459]">{data.guests.length} guests</span>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF8F4] border-b border-[#E5DFD5] text-[#5C574F]">
            <tr>
              <th className="py-3 px-4 font-medium">Guest Name</th>
              <th className="py-3 px-4 font-medium">Email</th>
              <th className="py-3 px-4 font-medium">Phone</th>
              <th className="py-3 px-4 font-medium text-right">Bookings</th>
              <th className="py-3 px-4 font-medium">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2EDE4]">
            {data.guests.map((guest) => {
              const stays = data.reservations.filter((r) => r.primary_guest_id === guest.id).length;
              return (
                <tr key={guest.id} className="hover:bg-[#FAF8F4]">
                  <td className="py-2.5 px-4 font-medium text-[#171614]">{guest.full_name}</td>
                  <td className="py-2.5 px-4 text-[#5C574F]">{guest.email}</td>
                  <td className="py-2.5 px-4 font-mono text-[#5C574F]">{guest.phone}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#171614]">{stays}</td>
                  <td className="py-2.5 px-4 text-[#6B6459] max-w-xs truncate">{guest.notes || 'Standard profile'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export function AuditLogsModule({ data }: { data: AdminSnapshotData }) {
  const [search, setSearch] = useState('');
  const filtered = data.auditLogs.filter((log) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      log.actor_email.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.entity_type.toLowerCase().includes(q) ||
      JSON.stringify(log.details).toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#E5DFD5] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#171614]">Immutable Operations Audit Trail</h2>
          <p className="text-xs text-[#6B6459]">Chronological log of reservations, payment confirmations, cancellation reviews, and room updates.</p>
        </div>
        <input
          type="search"
          placeholder="Filter actor, action, entity..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-9 w-64 px-3 text-xs border border-[#D8D1C5] bg-[#FAF9F6]"
        />
      </div>

      <section className="bg-white border border-[#E5DFD5] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF8F4] border-b border-[#E5DFD5] text-[#5C574F]">
            <tr>
              <th className="py-3 px-4 font-medium">Timestamp (WAT)</th>
              <th className="py-3 px-4 font-medium">Actor</th>
              <th className="py-3 px-4 font-medium">Action</th>
              <th className="py-3 px-4 font-medium">Entity</th>
              <th className="py-3 px-4 font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2EDE4]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[#6B6459]">
                  No audit events match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((log) => (
                <tr key={log.id} className="hover:bg-[#FAF8F4]">
                  <td className="py-2.5 px-4 font-mono tabular-nums text-[#5C574F] whitespace-nowrap">
                    {formatLagosDateTime(log.created_at)}
                  </td>
                  <td className="py-2.5 px-4 whitespace-nowrap">
                    <span className="text-[#171614]">{log.actor_email}</span>{' '}
                    <span className="text-[#6B6459]">({log.actor_role})</span>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[#171614]">{log.action}</td>
                  <td className="py-2.5 px-4 font-mono text-[#5C574F]">{log.entity_type}</td>
                  <td className="py-2.5 px-4 font-mono text-[11px] text-[#6B6459] max-w-md truncate">
                    {JSON.stringify(log.details)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}

export function SettingsModule({
  data,
  role,
  permissions,
  onRefresh,
}: {
  data: AdminSnapshotData;
  role: RoleSlug;
  permissions?: PermissionCode[];
  onRefresh: () => Promise<void>;
}) {
  const canManage = roleHasPermission(role, 'settings:manage', permissions);
  const { user, signInWithGoogle } = useFirebase();
  const [profile, setProfile] = useState(data.settings.hotel_profile);
  const [policy, setPolicy] = useState(data.settings.cancellation_policy);
  const [analytics, setAnalytics] = useState(data.settings.analytics);
  const [savedMsg, setSavedMsg] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');

  const handleSyncCatalog = async () => {
    setSyncing(true);
    setSyncError('');
    setSavedMsg('');
    try {
      if (!user) {
        await signInWithGoogle();
      }
      const counts = await syncCatalogAndMediaToFirestore(data);
      setSavedMsg(
        `Synced ${counts.categories} room categories, ${counts.rooms} physical rooms, ${counts.facilities} facilities, hotel settings, and ${counts.media} media records to Firestore.`
      );
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Unable to sync catalog to Firestore.');
    } finally {
      setSyncing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg('');
    setSyncError('');
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hotel_profile: profile,
        cancellation_policy: policy,
        analytics,
      }),
    });
    const payload = await res.json().catch(() => null);
    if (res.ok) {
      setSavedMsg('Settings saved and audited.');
      await onRefresh();
    } else {
      setSyncError(payload?.error || 'Unable to save hotel settings.');
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="bg-white border border-[#E5DFD5] p-5 space-y-3 text-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="font-semibold text-[#171614]">Firebase Backend &amp; Storage Status</p>
            <p className="text-[#5C574F]">
              Firebase Project:{' '}
              <span className="font-mono font-medium text-[#171614]">
                {firebaseConfig.projectId}
              </span>{' '}
              · Auth:{' '}
              <span className="font-mono text-[#171614]">
                {user ? user.email : 'Not signed in with Google'}
              </span>
            </p>
            <p className="text-[#5C574F]">
              Storage Bucket:{' '}
              <span className="font-mono text-[#171614]">{firebaseConfig.storageBucket}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSyncCatalog}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 bg-[#0D0D0E] text-[#FAF9F6] px-3 py-1.5 text-[11px] font-medium hover:bg-[#24211D] disabled:opacity-60"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{syncing ? 'Syncing Firestore...' : 'Sync Catalog & Data to Firestore'}</span>
            </button>
            <a
              href={FIREBASE_CONSOLE_FIRESTORE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 border border-[#D8D1C5] bg-[#FAF9F6] px-2.5 py-1.5 text-[11px] text-[#171614] hover:border-[#8C6822]"
            >
              <span>Firestore</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a
              href={FIREBASE_CONSOLE_STORAGE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 border border-[#D8D1C5] bg-[#FAF9F6] px-2.5 py-1.5 text-[11px] text-[#171614] hover:border-[#8C6822]"
            >
              <span>Storage</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>
        {syncError ? <p className="text-red-700">{syncError}</p> : null}
      </div>

      <section className="bg-white border border-[#E5DFD5] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#171614]">Hotel Contact &amp; Designated Bank Account</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[#5C574F] mb-1">Reception Phone</label>
            <input
              type="text"
              value={profile.phone}
              onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              className="w-full h-9 px-3 border border-[#D8D1C5] bg-[#FAF9F6]"
            />
          </div>
          <div>
            <label className="block text-[#5C574F] mb-1">WhatsApp Number</label>
            <input
              type="text"
              value={profile.whatsapp}
              onChange={(e) => setProfile({ ...profile, whatsapp: e.target.value })}
              className="w-full h-9 px-3 border border-[#D8D1C5] bg-[#FAF9F6]"
            />
          </div>
          <div>
            <label className="block text-[#5C574F] mb-1">Bank Name (For Guest Transfers)</label>
            <input
              type="text"
              value={profile.bankName}
              onChange={(e) => setProfile({ ...profile, bankName: e.target.value })}
              className="w-full h-9 px-3 border border-[#D8D1C5] bg-[#FAF9F6]"
            />
          </div>
          <div>
            <label className="block text-[#5C574F] mb-1">Account Name</label>
            <input
              type="text"
              value={profile.bankAccountName}
              onChange={(e) => setProfile({ ...profile, bankAccountName: e.target.value })}
              className="w-full h-9 px-3 border border-[#D8D1C5] bg-[#FAF9F6]"
            />
          </div>
          <div>
            <label className="block text-[#5C574F] mb-1">Account Number</label>
            <input
              type="text"
              value={profile.bankAccountNumber}
              onChange={(e) => setProfile({ ...profile, bankAccountNumber: e.target.value })}
              className="w-full h-9 px-3 border border-[#D8D1C5] bg-[#FAF9F6] font-mono"
            />
          </div>
          <div>
            <label className="block text-[#5C574F] mb-1">Dining Status &amp; Hours Note</label>
            <input
              type="text"
              value={profile.diningStatusNote}
              onChange={(e) => setProfile({ ...profile, diningStatusNote: e.target.value })}
              className="w-full h-9 px-3 border border-[#D8D1C5] bg-[#FAF9F6]"
            />
          </div>
        </div>
      </section>

      <section className="bg-white border border-[#E5DFD5] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#171614]">Cancellation &amp; Refund Policy</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[#5C574F] mb-1">Eligible Refund Percentage (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={policy.refundPercentageOnEligible}
              onChange={(e) =>
                setPolicy({ ...policy, refundPercentageOnEligible: Number(e.target.value) })
              }
              className="w-full h-9 px-3 border border-[#D8D1C5] bg-[#FAF9F6] font-mono"
            />
          </div>
          <div>
            <label className="block text-[#5C574F] mb-1">Refund Timeline Note</label>
            <input
              type="text"
              value={policy.refundTimelineNote}
              onChange={(e) => setPolicy({ ...policy, refundTimelineNote: e.target.value })}
              className="w-full h-9 px-3 border border-[#D8D1C5] bg-[#FAF9F6]"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-[#3F3A32]">
            <input
              type="checkbox"
              checked={policy.refundPercentageConfirmedByManagement}
              onChange={(e) =>
                setPolicy({ ...policy, refundPercentageConfirmedByManagement: e.target.checked })
              }
            />
            <span>Mark refund allocation confirmed by management</span>
          </label>
          <label className="inline-flex items-center gap-2 text-[#3F3A32]">
            <input
              type="checkbox"
              checked={policy.allowManagerExceptionOverride}
              onChange={(e) =>
                setPolicy({ ...policy, allowManagerExceptionOverride: e.target.checked })
              }
            />
            <span>Allow authorized manager exception overrides</span>
          </label>
        </div>
      </section>

      <section className="bg-white border border-[#E5DFD5] p-5 space-y-4">
        <h2 className="text-sm font-semibold text-[#171614]">Analytics &amp; Search Console</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[#5C574F] mb-1">GA4 Measurement ID</label>
            <input
              type="text"
              placeholder="G-XXXXXXXXXX"
              value={analytics.gaMeasurementId}
              onChange={(e) => setAnalytics({ ...analytics, gaMeasurementId: e.target.value })}
              className="w-full h-9 px-3 border border-[#D8D1C5] bg-[#FAF9F6] font-mono"
            />
          </div>
          <div>
            <label className="block text-[#5C574F] mb-1">Search Console Verification Token</label>
            <input
              type="text"
              value={analytics.searchConsoleVerification}
              onChange={(e) =>
                setAnalytics({ ...analytics, searchConsoleVerification: e.target.value })
              }
              className="w-full h-9 px-3 border border-[#D8D1C5] bg-[#FAF9F6] font-mono"
            />
          </div>
        </div>
      </section>

      {savedMsg ? (
        <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 p-3">{savedMsg}</p>
      ) : null}

      {canManage ? (
        <button
          type="submit"
          className="bg-[#0D0D0E] text-[#FAF9F6] px-6 py-2.5 text-xs font-medium uppercase tracking-wider hover:bg-[#24211D]"
        >
          Save Hotel Configuration
        </button>
      ) : null}
    </form>
  );
}
