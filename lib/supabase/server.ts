import { createClient } from '@supabase/supabase-js';

export const SUPABASE_INTEGRATION_PAUSED =
  process.env.NEXT_PUBLIC_ENABLE_SUPABASE_LIVE?.trim().toLowerCase() === 'false' ||
  process.env.SUPABASE_INTEGRATION_PAUSED?.trim().toLowerCase() === 'true';

function hasValidHttpUrl(value: string | undefined): boolean {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function isSupabaseConfigured(): boolean {
  if (SUPABASE_INTEGRATION_PAUSED) {
    return false;
  }
  return Boolean(
    hasValidHttpUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!hasValidHttpUrl(url) || !serviceKey || SUPABASE_INTEGRATION_PAUSED) {
    return null;
  }
  return createClient(url!, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
