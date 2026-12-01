-- ============================================================================
-- CHARLEES HOTEL & SUITES — AUTHORITATIVE INITIAL SEED & RBAC ALIGNMENT
-- Migration: 005_seed_initial_data.sql
--
-- Idempotently seeds:
--   1. All 6 staff roles
--   2. All 26 RBAC permission codes matching lib/auth/permissions.ts
--   3. Complete role_permissions mappings
--   4. The 4 verified room categories & nightly rates
--   5. Default hotel_settings (hotel_profile, cancellation_policy, analytics; bank fields configurable via management)
--
-- NOTE ON PHYSICAL ROOMS:
--   Physical room numbers (e.g. room numbers & floor labels) are INTENTIONALLY
--   NOT fabricated or seeded here. Management enters real physical room units
--   inside the Staff Dashboard (/admin -> Room Management).
-- ============================================================================

-- 1. Ensure Roles exist (001 seeds these; ON CONFLICT DO NOTHING avoids unnecessary rewrites)
INSERT INTO public.roles (slug, name, description) VALUES
  ('owner', 'Owner', 'Full ownership control over all hotel operations, finance, and staff'),
  ('administrator', 'Administrator', 'Full system administration and operational oversight'),
  ('manager', 'Manager', 'Daily hotel operations, reservations, refunds, and housekeeping oversight'),
  ('receptionist', 'Receptionist', 'Front desk reservations, check ins, check outs, and cash/transfer recording'),
  ('accountant', 'Accountant', 'Payment verification, financial summaries, and refund reconciliation'),
  ('housekeeping', 'Housekeeping', 'Room cleaning queue and inspection readiness updates')
ON CONFLICT (slug) DO NOTHING;

-- 2. Seed Permissions (matches PermissionCode in lib/auth/permissions.ts)
INSERT INTO public.permissions (code, description) VALUES
  ('dashboard:view', 'Access management overview and operational metrics'),
  ('reservations:view', 'View guest reservations'),
  ('reservations:manage', 'Create, update, check in, and check out reservations'),
  ('reservations:cancel_override', 'Cancel reservations outside standard policy window'),
  ('cancellations:view', 'View guest cancellation requests'),
  ('cancellations:review', 'Approve or reject cancellation requests'),
  ('rooms:view', 'View physical room inventory and categories'),
  ('rooms:manage', 'Add, edit, or change status of physical rooms and category specs'),
  ('availability:view', 'View room availability calendar matrix'),
  ('rates:manage', 'Update nightly category rates'),
  ('housekeeping:view', 'View housekeeping turnover and cleaning queues'),
  ('housekeeping:manage', 'Update room housekeeping and inspection status'),
  ('maintenance:view', 'View maintenance issues'),
  ('maintenance:manage', 'Log, assign, and resolve maintenance issues'),
  ('payments:view', 'View Paystack, bank transfer, cash, and POS payment records'),
  ('payments:verify', 'Confirm pending bank transfers and reconcile payments'),
  ('refunds:view', 'View refund queue'),
  ('refunds:approve', 'Approve or reject eligible refund requests'),
  ('refunds:process', 'Mark refunds as processing, completed, or failed'),
  ('chat:view', 'View guest live chat conversations'),
  ('chat:reply', 'Reply to and resolve guest live chat threads'),
  ('media:manage', 'Upload, organize, publish, and remove media assets'),
  ('staff:manage', 'Invite, create, and manage staff accounts and roles'),
  ('audit:view', 'Inspect audit log entries'),
  ('reports:view', 'View financial and occupancy reports'),
  ('settings:manage', 'Manage hotel profile, bank account, and cancellation settings')
ON CONFLICT (code) DO UPDATE SET
  description = EXCLUDED.description;

-- 3. Seed Role -> Permission mappings
WITH mappings(role_slug, perm_code) AS (
  VALUES
    -- Owner (all 26)
    ('owner', 'dashboard:view'), ('owner', 'reservations:view'), ('owner', 'reservations:manage'),
    ('owner', 'reservations:cancel_override'), ('owner', 'cancellations:view'), ('owner', 'cancellations:review'),
    ('owner', 'rooms:view'), ('owner', 'rooms:manage'), ('owner', 'availability:view'), ('owner', 'rates:manage'),
    ('owner', 'housekeeping:view'), ('owner', 'housekeeping:manage'), ('owner', 'maintenance:view'), ('owner', 'maintenance:manage'),
    ('owner', 'payments:view'), ('owner', 'payments:verify'), ('owner', 'refunds:view'), ('owner', 'refunds:approve'), ('owner', 'refunds:process'),
    ('owner', 'chat:view'), ('owner', 'chat:reply'), ('owner', 'media:manage'), ('owner', 'staff:manage'),
    ('owner', 'audit:view'), ('owner', 'reports:view'), ('owner', 'settings:manage'),
    -- Administrator (all 26)
    ('administrator', 'dashboard:view'), ('administrator', 'reservations:view'), ('administrator', 'reservations:manage'),
    ('administrator', 'reservations:cancel_override'), ('administrator', 'cancellations:view'), ('administrator', 'cancellations:review'),
    ('administrator', 'rooms:view'), ('administrator', 'rooms:manage'), ('administrator', 'availability:view'), ('administrator', 'rates:manage'),
    ('administrator', 'housekeeping:view'), ('administrator', 'housekeeping:manage'), ('administrator', 'maintenance:view'), ('administrator', 'maintenance:manage'),
    ('administrator', 'payments:view'), ('administrator', 'payments:verify'), ('administrator', 'refunds:view'), ('administrator', 'refunds:approve'), ('administrator', 'refunds:process'),
    ('administrator', 'chat:view'), ('administrator', 'chat:reply'), ('administrator', 'media:manage'), ('administrator', 'staff:manage'),
    ('administrator', 'audit:view'), ('administrator', 'reports:view'), ('administrator', 'settings:manage'),
    -- Manager
    ('manager', 'dashboard:view'), ('manager', 'reservations:view'), ('manager', 'reservations:manage'),
    ('manager', 'reservations:cancel_override'), ('manager', 'cancellations:view'), ('manager', 'cancellations:review'),
    ('manager', 'rooms:view'), ('manager', 'rooms:manage'), ('manager', 'availability:view'), ('manager', 'rates:manage'),
    ('manager', 'housekeeping:view'), ('manager', 'housekeeping:manage'), ('manager', 'maintenance:view'), ('manager', 'maintenance:manage'),
    ('manager', 'payments:view'), ('manager', 'payments:verify'), ('manager', 'refunds:view'), ('manager', 'refunds:approve'), ('manager', 'refunds:process'),
    ('manager', 'chat:view'), ('manager', 'chat:reply'), ('manager', 'media:manage'), ('manager', 'audit:view'), ('manager', 'reports:view'),
    -- Receptionist
    ('receptionist', 'dashboard:view'), ('receptionist', 'reservations:view'), ('receptionist', 'reservations:manage'),
    ('receptionist', 'cancellations:view'), ('receptionist', 'rooms:view'), ('receptionist', 'availability:view'),
    ('receptionist', 'housekeeping:view'), ('receptionist', 'maintenance:view'), ('receptionist', 'maintenance:manage'),
    ('receptionist', 'payments:view'), ('receptionist', 'refunds:view'), ('receptionist', 'chat:view'), ('receptionist', 'chat:reply'),
    -- Accountant
    ('accountant', 'dashboard:view'), ('accountant', 'reservations:view'), ('accountant', 'cancellations:view'),
    ('accountant', 'availability:view'), ('accountant', 'payments:view'), ('accountant', 'payments:verify'),
    ('accountant', 'refunds:view'), ('accountant', 'refunds:approve'), ('accountant', 'refunds:process'),
    ('accountant', 'audit:view'), ('accountant', 'reports:view'),
    -- Housekeeping
    ('housekeeping', 'dashboard:view'), ('housekeeping', 'rooms:view'),
    ('housekeeping', 'housekeeping:view'), ('housekeeping', 'housekeeping:manage'),
    ('housekeeping', 'maintenance:view'), ('housekeeping', 'maintenance:manage')
)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM mappings m
JOIN public.roles r ON r.slug = m.role_slug
JOIN public.permissions p ON p.code = m.perm_code
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 4. Seed / Align the 4 Verified Room Categories (preserving custom admin updates)
INSERT INTO public.room_categories (
  slug,
  name,
  nightly_rate_ngn,
  short_description,
  editorial_description,
  verified_amenities,
  max_guests_note,
  bed_configuration_note,
  dimensions_note,
  is_active,
  sort_order
) VALUES
  (
    'standard-room',
    'Standard Room',
    60000,
    'Bright white rooms thoughtfully sized for comfortable solo and business stays in Abraka.',
    'Designed for quiet rest after travel or work in Abraka, the Standard Room combines bright white finishes, warm wood accents, calm lighting, and essential everyday comfort.',
    '["Air Conditioning","En Suite Bathroom","Smart Television","In Room Desk","High Speed Wi-Fi"]'::jsonb,
    'Up to 2 Guests',
    '1 Queen Bed',
    '24 sqm',
    TRUE,
    1
  ),
  (
    'twin-room',
    'Twin Room',
    70000,
    'Practical twin beds offering personal comfort for friends, colleagues, and shared trips.',
    'Configured for shared stays without sacrificing personal space, the Twin Room offers balanced natural light, two individual beds, and calm interior proportions.',
    '["Air Conditioning","En Suite Bathroom","Dual Separate Beds","Smart Television","High Speed Wi-Fi"]'::jsonb,
    'Up to 2 Guests',
    '2 Twin Beds',
    '28 sqm',
    TRUE,
    2
  ),
  (
    'deluxe-room',
    'Deluxe Room',
    70000,
    'Generous room layout with comfortable seating, warm finishes, and serene natural light.',
    'Offering generous floor space, a comfortable seating area, and calm interior styling, the Deluxe Room welcomes longer stays in Abraka with effortless composure.',
    '["Air Conditioning","En Suite Bathroom","Lounge Seating","Smart Television","Refrigerator","High Speed Wi-Fi"]'::jsonb,
    'Up to 2 Guests',
    '1 King Bed',
    '32 sqm',
    TRUE,
    3
  ),
  (
    'luxury-room',
    'Luxury Room',
    80000,
    'Our premier room tier featuring expansive living space, refined furnishings, and quiet privacy.',
    'Positioned as the flagship room category at Charlees Hotel & Suites, the Luxury Room unites spacious living proportions, quiet privacy, and thoughtful comfort throughout your stay.',
    '["Air Conditioning","Walk In Shower","Dedicated Lounge Seating","Smart Television","Refrigerator","High Speed Wi-Fi","Private Balcony View"]'::jsonb,
    'Up to 3 Guests',
    '1 King Bed & Lounge Area',
    '42 sqm',
    TRUE,
    4
  )
ON CONFLICT (slug) DO UPDATE SET
  max_guests_note = COALESCE(NULLIF(public.room_categories.max_guests_note, ''), EXCLUDED.max_guests_note),
  bed_configuration_note = COALESCE(NULLIF(public.room_categories.bed_configuration_note, ''), EXCLUDED.bed_configuration_note),
  dimensions_note = COALESCE(NULLIF(public.room_categories.dimensions_note, ''), EXCLUDED.dimensions_note),
  verified_amenities = CASE
    WHEN public.room_categories.verified_amenities IS NULL OR jsonb_array_length(public.room_categories.verified_amenities) = 0
      THEN EXCLUDED.verified_amenities
    ELSE public.room_categories.verified_amenities
  END,
  short_description = COALESCE(NULLIF(public.room_categories.short_description, ''), EXCLUDED.short_description),
  editorial_description = COALESCE(NULLIF(public.room_categories.editorial_description, ''), EXCLUDED.editorial_description),
  updated_at = NOW();

-- 5. Ensure analytics settings key exists without overwriting any bank/profile values configured by management
INSERT INTO public.hotel_settings (key, value) VALUES
  (
    'hotel_profile',
    '{"name":"Charlees Hotel & Suites","address":"No. 2 Lawson Obi Street, behind O2 Arena, before Benin Junction, Abraka, Delta State, Nigeria","timezone":"Africa/Lagos","currency":"NGN","phone":"","whatsapp":"","email":"reservations@charleeshotel.com","checkInTimeNote":"Check in from 14:00 WAT. Early arrival requests are confirmed subject to room readiness.","checkOutTimeNote":"Check out by 12:00 WAT.","diningStatusNote":"In-house dining, rooftop refreshments, and poolside bar service operate daily for guests.","diningEnabled":true,"bankName":"","bankAccountName":"","bankAccountNumber":"","googleDriveFolderUrl":""}'::jsonb
  ),
  (
    'cancellation_policy',
    '{"advanceDaysRequired":1,"sameDayWindowMinutes":60,"refundPercentageOnEligible":100,"refundPercentageConfirmedByManagement":true,"refundTimelineNote":"Approved refunds are processed within 3 to 5 business days via Paystack or bank transfer.","allowManagerExceptionOverride":true}'::jsonb
  ),
  (
    'analytics',
    '{"gaMeasurementId":"","searchConsoleVerification":""}'::jsonb
  )
ON CONFLICT (key) DO NOTHING;

-- Ensure new profile keys (currency / diningEnabled) have defaults if missing, without altering configured bank fields
UPDATE public.hotel_settings
SET value = jsonb_set(
  jsonb_set(
    value,
    '{currency}',
    COALESCE(value->'currency', '"NGN"'::jsonb)
  ),
  '{diningEnabled}',
  COALESCE(value->'diningEnabled', 'true'::jsonb)
),
updated_at = NOW()
WHERE key = 'hotel_profile'
  AND (NOT (value ? 'currency') OR NOT (value ? 'diningEnabled'));
