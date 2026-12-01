-- ============================================================================
-- CHARLEES HOTEL & SUITES — COMPLETE ROW LEVEL SECURITY (RLS) POLICIES
-- Migration: 003_rls_policies.sql
--
-- Secures all tables in public schema:
--   - Public (anon/authenticated) clients may ONLY SELECT active/published
--     catalog & non-secret settings (room_categories, media_assets,
--     hotel_profile/cancellation_policy/branding settings).
--   - All operational, guest PII, payment, staff auth, chat, and audit tables
--     deny direct anon/authenticated access; server-side Next.js API routes use
--     SUPABASE_SERVICE_ROLE_KEY after checking staff RBAC or booking ownership.
-- ============================================================================

-- 1. Enable RLS across every existing table
ALTER TABLE IF EXISTS public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.room_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.physical_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.reservation_guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.cancellations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.housekeeping_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.maintenance_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.hotel_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.chat_messages ENABLE ROW LEVEL SECURITY;

-- 2. Public read-only catalog & non-secret settings policies
DROP POLICY IF EXISTS "Public can view active room categories" ON public.room_categories;
CREATE POLICY "Public can view active room categories"
  ON public.room_categories
  FOR SELECT
  TO anon, authenticated
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public can view published media" ON public.media_assets;
CREATE POLICY "Public can view published media"
  ON public.media_assets
  FOR SELECT
  TO anon, authenticated
  USING (is_published = TRUE);

DROP POLICY IF EXISTS "Public can view non-secret hotel settings" ON public.hotel_settings;
CREATE POLICY "Public can view non-secret hotel settings"
  ON public.hotel_settings
  FOR SELECT
  TO anon, authenticated
  USING (key IN ('hotel_profile', 'cancellation_policy', 'branding'));

-- 3. Explicit deny-all policies for direct client access on sensitive/internal tables
DROP POLICY IF EXISTS "No direct client access to roles" ON public.roles;
CREATE POLICY "No direct client access to roles"
  ON public.roles FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to permissions" ON public.permissions;
CREATE POLICY "No direct client access to permissions"
  ON public.permissions FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to role_permissions" ON public.role_permissions;
CREATE POLICY "No direct client access to role_permissions"
  ON public.role_permissions FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to users" ON public.users;
CREATE POLICY "No direct client access to users"
  ON public.users FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to staff" ON public.staff;
CREATE POLICY "No direct client access to staff"
  ON public.staff FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to guests" ON public.guests;
CREATE POLICY "No direct client access to guests"
  ON public.guests FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to physical_rooms" ON public.physical_rooms;
CREATE POLICY "No direct client access to physical_rooms"
  ON public.physical_rooms FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to reservations" ON public.reservations;
CREATE POLICY "No direct client access to reservations"
  ON public.reservations FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to reservation_guests" ON public.reservation_guests;
CREATE POLICY "No direct client access to reservation_guests"
  ON public.reservation_guests FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to payments" ON public.payments;
CREATE POLICY "No direct client access to payments"
  ON public.payments FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to cancellations" ON public.cancellations;
CREATE POLICY "No direct client access to cancellations"
  ON public.cancellations FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to refunds" ON public.refunds;
CREATE POLICY "No direct client access to refunds"
  ON public.refunds FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to housekeeping_tasks" ON public.housekeeping_tasks;
CREATE POLICY "No direct client access to housekeeping_tasks"
  ON public.housekeeping_tasks FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to maintenance_issues" ON public.maintenance_issues;
CREATE POLICY "No direct client access to maintenance_issues"
  ON public.maintenance_issues FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to notifications" ON public.notifications;
CREATE POLICY "No direct client access to notifications"
  ON public.notifications FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No public audit log access" ON public.audit_logs;
CREATE POLICY "No public audit log access"
  ON public.audit_logs FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to chat_conversations" ON public.chat_conversations;
CREATE POLICY "No direct client access to chat_conversations"
  ON public.chat_conversations FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

DROP POLICY IF EXISTS "No direct client access to chat_messages" ON public.chat_messages;
CREATE POLICY "No direct client access to chat_messages"
  ON public.chat_messages FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);
