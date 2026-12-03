import crypto from 'crypto';

/**
 * TEMPORARY PREVIEW-ONLY OWNER LOGIN
 * ----------------------------------
 * These credentials exist strictly so the Owner can preview and inspect the
 * Charlees Hotel management dashboard before Firebase Authentication is connected.
 * REMOVE / REPLACE WITH FULL FIREBASE AUTHENTICATION BEFORE THE WEBSITE GOES LIVE.
 */
export const PREVIEW_TEMP_OWNER_EMAIL = 'owner@charleeshotel.com';
export const PREVIEW_TEMP_OWNER_PASSWORD = 'CharleesPreview2026';
export const PREVIEW_TEMP_OWNER_NAME = 'Hotel Owner';

export type StaffAuthMode = 'temporary_password' | 'firebase';

export function getStaffAuthMode(): StaffAuthMode {
  // TEMPORARY PREVIEW-ONLY OVERRIDE: Always use temporary password mode for
  // Owner dashboard previewing regardless of external environment variables.
  // Restore `process.env.STAFF_AUTH_MODE === 'firebase'` check when enabling Firebase Auth.
  return 'temporary_password';
}

export interface TempOwnerEnvConfig {
  email: string;
  password: string;
  fullName: string;
  isPreviewFallback: boolean;
}

export function getTempOwnerEnvConfig(): TempOwnerEnvConfig | null {
  // TEMPORARY PREVIEW-ONLY LOGIN: Direct application credentials so no Vercel
  // environment variables are required during dashboard testing and preview.
  return {
    email: PREVIEW_TEMP_OWNER_EMAIL,
    password: PREVIEW_TEMP_OWNER_PASSWORD,
    fullName: PREVIEW_TEMP_OWNER_NAME,
    isPreviewFallback: true,
  };
}

export function isTempOwnerConfigured(): boolean {
  return getTempOwnerEnvConfig() !== null;
}

export function getCredentialFingerprint(secretOrHash?: string | null): string | undefined {
  if (!secretOrHash) return undefined;
  return crypto.createHash('sha256').update(secretOrHash, 'utf-8').digest('hex').slice(0, 16);
}
