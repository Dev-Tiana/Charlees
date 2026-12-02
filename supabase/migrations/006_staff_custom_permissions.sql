-- ============================================================================
-- CHARLEES HOTEL & SUITES — ADDITIVE STAFF AUTH & CUSTOM PERMISSIONS ALIGNMENT
-- Migration: 006_staff_custom_permissions.sql
-- Additive, backward-compatible migration linking Firebase Auth UIDs and
-- optional Owner-assigned per-staff custom permission overrides.
-- ============================================================================

ALTER TABLE IF EXISTS public.users
  ADD COLUMN IF NOT EXISTS firebase_uid TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_firebase_uid_unique
  ON public.users (firebase_uid)
  WHERE firebase_uid IS NOT NULL;

ALTER TABLE IF EXISTS public.staff
  ADD COLUMN IF NOT EXISTS custom_permissions TEXT[] DEFAULT NULL;
