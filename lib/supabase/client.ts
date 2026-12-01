import { createBrowserClient } from '@supabase/ssr';

export const SUPABASE_INTEGRATION_PAUSED =
  process.env.NEXT_PUBLIC_ENABLE_SUPABASE_LIVE?.trim().toLowerCase() === 'false';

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

export function isSupabasePublicConfigured(): boolean {
  if (SUPABASE_INTEGRATION_PAUSED) {
    return false;
  }
  return Boolean(
    hasValidHttpUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!hasValidHttpUrl(url) || !anonKey || SUPABASE_INTEGRATION_PAUSED) {
    return null;
  }
  return createBrowserClient(url!, anonKey);
}
