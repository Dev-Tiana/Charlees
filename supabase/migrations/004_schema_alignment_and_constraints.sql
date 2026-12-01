-- ============================================================================
-- CHARLEES HOTEL & SUITES — SCHEMA ALIGNMENT, CONSTRAINTS, INDEXES & ATOMIC RPC
-- Migration: 004_schema_alignment_and_constraints.sql
--
-- Aligns PostgreSQL schema with all application fields in lib/db/store.ts,
-- adds concurrency-safe date-range exclusion constraint, performance indexes,
-- updated_at triggers, analytics_events table, and hardened create_reservation_atomic.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- 1. Ensure reservation status check includes cancellation_requested (idempotent with 002)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.reservations'::regclass
      AND conname = 'reservations_status_check'
      AND pg_get_constraintdef(oid) LIKE '%cancellation_requested%'
  ) THEN
    ALTER TABLE public.reservations
      DROP CONSTRAINT IF EXISTS reservations_status_check;

    ALTER TABLE public.reservations
      ADD CONSTRAINT reservations_status_check
      CHECK (status IN (
        'pending_payment',
        'confirmed',
        'checked_in',
        'checked_out',
        'cancellation_requested',
        'cancelled',
        'no_show'
      ));
  END IF;
END $$;

-- 2. Align cancellations columns with requestReservationCancellation & review workflow
--    (002 already added status, decision_reason, reviewed_by_staff_id, reviewed_at, previous_status)
ALTER TABLE public.cancellations
  ADD COLUMN IF NOT EXISTS refund_account_name TEXT,
  ADD COLUMN IF NOT EXISTS refund_bank_name TEXT,
  ADD COLUMN IF NOT EXISTS refund_account_number TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.cancellations'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) LIKE '%status%'
  ) THEN
    ALTER TABLE public.cancellations
      ADD CONSTRAINT cancellations_status_check
      CHECK (status IN ('requested', 'approved', 'rejected'));
  END IF;
END $$;

-- 3. Align refunds and media_assets columns
ALTER TABLE public.refunds
  ADD COLUMN IF NOT EXISTS refund_date TIMESTAMPTZ;

ALTER TABLE public.media_assets
  ADD COLUMN IF NOT EXISTS poster_url TEXT,
  ADD COLUMN IF NOT EXISTS object_position TEXT;

-- 4. Analytics events table (used by recordAnalyticsEvent)
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL,
  path TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No direct client access to analytics_events" ON public.analytics_events;
CREATE POLICY "No direct client access to analytics_events"
  ON public.analytics_events FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);

-- 5. Performance indexes for availability, bookings, payments, operations, chat & analytics
CREATE INDEX IF NOT EXISTS idx_physical_rooms_cat_active
  ON public.physical_rooms (category_id, is_active);

CREATE INDEX IF NOT EXISTS idx_reservations_room_dates
  ON public.reservations (physical_room_id, check_in_date, check_out_date)
  WHERE physical_room_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_reservations_category_dates
  ON public.reservations (category_id, check_in_date, check_out_date);

CREATE INDEX IF NOT EXISTS idx_payments_reservation_id
  ON public.payments (reservation_id);

CREATE INDEX IF NOT EXISTS idx_payments_provider_ref
  ON public.payments (provider_reference)
  WHERE provider_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_cancellations_status
  ON public.cancellations (status);

CREATE INDEX IF NOT EXISTS idx_refunds_status
  ON public.refunds (request_status);

CREATE INDEX IF NOT EXISTS idx_maintenance_blocking
  ON public.maintenance_issues (physical_room_id, blocks_room, status);

CREATE INDEX IF NOT EXISTS idx_housekeeping_room_status
  ON public.housekeeping_tasks (physical_room_id, status);

CREATE INDEX IF NOT EXISTS idx_notifications_unread
  ON public.notifications (is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_chat_conversations_email_status
  ON public.chat_conversations (LOWER(guest_email), status);

CREATE INDEX IF NOT EXISTS idx_analytics_events_created
  ON public.analytics_events (created_at DESC);

-- 6. Database-level double-booking prevention using GiST exclusion constraint
--    Prevents overlapping stay intervals [check_in_date, check_out_date) on the
--    same physical room for any reservation holding inventory.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'excl_no_overlapping_room_bookings'
      AND conrelid = 'public.reservations'::regclass
  ) THEN
    ALTER TABLE public.reservations
      ADD CONSTRAINT excl_no_overlapping_room_bookings
      EXCLUDE USING gist (
        physical_room_id WITH =,
        daterange(check_in_date, check_out_date, '[)') WITH &&
      )
      WHERE (
        physical_room_id IS NOT NULL
        AND status IN ('pending_payment', 'confirmed', 'checked_in', 'cancellation_requested')
      );
  END IF;
END $$;

-- 7. Automatic updated_at triggers
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'users',
    'staff',
    'guests',
    'room_categories',
    'physical_rooms',
    'reservations',
    'payments'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- 8. Hardened Atomic Reservation Creation RPC
--    Fixes:
--      - Includes 'cancellation_requested' in overlap check (matches checkAvailability)
--      - Distinguishes unconfigured category inventory (0 active physical rooms)
--        from dates fully booked
--      - Sets 'pending_verification' status & notes cleanly for bank transfers
--      - Locks search_path and restricts EXECUTE to service_role only
CREATE OR REPLACE FUNCTION public.create_reservation_atomic(
  p_booking_reference TEXT,
  p_category_id UUID,
  p_guest_name TEXT,
  p_guest_email TEXT,
  p_guest_phone TEXT,
  p_check_in DATE,
  p_check_out DATE,
  p_adults INTEGER,
  p_children INTEGER,
  p_booking_source TEXT,
  p_special_requests TEXT,
  p_payment_method TEXT,
  p_cancellation_deadline TIMESTAMPTZ,
  p_is_same_day BOOLEAN
)
RETURNS TABLE (
  reservation_id UUID,
  assigned_room_id UUID,
  assigned_room_number TEXT,
  total_amount INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rate INTEGER;
  v_nights INTEGER;
  v_active_room_count INTEGER;
  v_room_id UUID;
  v_room_number TEXT;
  v_guest_id UUID;
  v_res_id UUID;
  v_payment_status TEXT;
  v_res_payment_status TEXT;
  v_payment_notes TEXT;
  v_bank_name TEXT;
  v_bank_account_number TEXT;
BEGIN
  IF p_check_out <= p_check_in THEN
    RAISE EXCEPTION 'Check out date must be after check in date';
  END IF;

  SELECT nightly_rate_ngn INTO v_rate
  FROM public.room_categories
  WHERE id = p_category_id AND is_active = TRUE;

  IF v_rate IS NULL THEN
    RAISE EXCEPTION 'Selected room category is unavailable';
  END IF;

  SELECT COUNT(*) INTO v_active_room_count
  FROM public.physical_rooms
  WHERE category_id = p_category_id AND is_active = TRUE;

  IF v_active_room_count = 0 THEN
    RAISE EXCEPTION 'No physical rooms have been configured in this category yet. Please add rooms in the management dashboard or contact reception.';
  END IF;

  v_nights := (p_check_out - p_check_in);

  -- Lock first available physical room in this category to prevent concurrent double-booking
  SELECT pr.id, pr.room_number INTO v_room_id, v_room_number
  FROM public.physical_rooms pr
  WHERE pr.category_id = p_category_id
    AND pr.is_active = TRUE
    AND pr.operational_status NOT IN ('maintenance', 'blocked')
    AND NOT EXISTS (
      SELECT 1 FROM public.maintenance_issues mi
      WHERE mi.physical_room_id = pr.id
        AND mi.blocks_room = TRUE
        AND mi.status <> 'resolved'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.reservations r
      WHERE r.physical_room_id = pr.id
        AND r.status IN ('pending_payment', 'confirmed', 'checked_in', 'cancellation_requested')
        AND r.check_in_date < p_check_out
        AND r.check_out_date > p_check_in
    )
  ORDER BY pr.room_number ASC
  LIMIT 1
  FOR UPDATE OF pr SKIP LOCKED;

  IF v_room_id IS NULL THEN
    RAISE EXCEPTION 'No physical rooms are available in this category for the selected dates';
  END IF;

  IF p_payment_method = 'bank_transfer' THEN
    SELECT
      NULLIF(TRIM(value->>'bankName'), ''),
      NULLIF(TRIM(value->>'bankAccountNumber'), '')
    INTO v_bank_name, v_bank_account_number
    FROM public.hotel_settings
    WHERE key = 'hotel_profile'
    LIMIT 1;

    v_res_payment_status := 'pending_verification';
    v_payment_status := 'pending_verification';
    IF v_bank_name IS NOT NULL AND v_bank_account_number IS NOT NULL THEN
      v_payment_notes := 'Awaiting bank transfer to ' || v_bank_name || ' (' || v_bank_account_number || ') and staff confirmation.';
    ELSE
      v_payment_notes := 'Awaiting bank transfer confirmation by hotel staff.';
    END IF;
  ELSIF p_payment_method = 'pos' THEN
    v_res_payment_status := 'unpaid';
    v_payment_status := 'pending';
    v_payment_notes := 'POS card payment recorded at reception.';
  ELSIF p_payment_method = 'cash' THEN
    v_res_payment_status := 'unpaid';
    v_payment_status := 'pending';
    v_payment_notes := 'Desk payment recorded at reception.';
  ELSE
    v_res_payment_status := 'unpaid';
    v_payment_status := 'pending';
    v_payment_notes := 'Paystack online payment initiated; awaiting verification.';
  END IF;

  INSERT INTO public.guests (full_name, email, phone)
  VALUES (p_guest_name, LOWER(TRIM(p_guest_email)), p_guest_phone)
  RETURNING id INTO v_guest_id;

  INSERT INTO public.reservations (
    booking_reference, category_id, physical_room_id, primary_guest_id,
    check_in_date, check_out_date, nights, adults, children,
    nightly_rate_ngn, total_amount_ngn, status, payment_status,
    booking_source, special_requests, cancellation_deadline_at, is_same_day_booking
  )
  VALUES (
    p_booking_reference, p_category_id, v_room_id, v_guest_id,
    p_check_in, p_check_out, v_nights, p_adults, p_children,
    v_rate, v_rate * v_nights,
    'pending_payment',
    v_res_payment_status,
    p_booking_source, COALESCE(p_special_requests, ''), p_cancellation_deadline, p_is_same_day
  )
  RETURNING id INTO v_res_id;

  INSERT INTO public.reservation_guests (reservation_id, full_name, is_primary)
  VALUES (v_res_id, p_guest_name, TRUE);

  INSERT INTO public.payments (reservation_id, amount_ngn, method, status, notes)
  VALUES (v_res_id, v_rate * v_nights, p_payment_method, v_payment_status, v_payment_notes);

  RETURN QUERY SELECT v_res_id, v_room_id, v_room_number, (v_rate * v_nights);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_reservation_atomic(
  TEXT, UUID, TEXT, TEXT, TEXT, DATE, DATE, INTEGER, INTEGER, TEXT, TEXT, TEXT, TIMESTAMPTZ, BOOLEAN
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_reservation_atomic(
  TEXT, UUID, TEXT, TEXT, TEXT, DATE, DATE, INTEGER, INTEGER, TEXT, TEXT, TEXT, TIMESTAMPTZ, BOOLEAN
) TO service_role;
