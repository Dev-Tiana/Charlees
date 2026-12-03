import crypto from 'crypto';

export type StaffAuthMode = 'temporary_password' | 'firebase';

export function getStaffAuthMode(): StaffAuthMode {
  const configured = process.env.STAFF_AUTH_MODE?.trim().toLowerCase();
  if (configured === 'firebase') {
    return 'firebase';
  }
  return 'temporary_password';
}

export interface TempOwnerEnvConfig {
  email: string;
  password: string;
  fullName: string;
}

export function getTempOwnerEnvConfig(): TempOwnerEnvConfig | null {
  const email = process.env.TEMP_OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.TEMP_OWNER_PASSWORD;
  if (!email || !password || !password.trim()) {
    return null;
  }
  const fullName = process.env.TEMP_OWNER_NAME?.trim() || 'Hotel Owner';
  return {
    email,
    password,
    fullName,
  };
}

export function isTempOwnerConfigured(): boolean {
  return getTempOwnerEnvConfig() !== null;
}

export function getCredentialFingerprint(secretOrHash?: string | null): string | undefined {
  if (!secretOrHash) return undefined;
  return crypto.createHash('sha256').update(secretOrHash, 'utf-8').digest('hex').slice(0, 16);
}
