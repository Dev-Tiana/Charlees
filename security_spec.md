# Charlees Hotel & Suites — Security Specification & Dirty Dozen TDD

## 1. Core Data Invariants
1. **Master Identity Gate**: Only verified Google-authenticated owner (`t42631074@gmail.com` / `eviokpako.c@gmail.com` with `email_verified == true`) or active staff listed in `/admins/{uid}` or `/staff_users/{uid}` may mutate hotel catalog, room inventory, media assets, rates, settings, or financial statuses.
2. **Public vs. PII Isolation**: Public unauthenticated reads are strictly limited to non-PII catalog data (`room_categories`, `physical_rooms`, `facilities`, `hotel_settings`, and published `media_assets` where `is_published == true`). Guest PII (`guests`, `reservations`, `payments`, `cancellations`, `refunds`, `staff_users`, `audit_logs`, `contact_inquiries`, `chat_conversations`, `chat_messages`) MUST NEVER be readable anonymously or via blanket `isSignedIn()` queries.
3. **Path ID Poisoning Guard**: Every single-document `get`, `create`, `update`, and `delete` operation validates the path ID with `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `size <= 128`).
4. **Validation Blueprints (Anti-Update-Gap)**: Every `create` enforces `keys().hasAll(...)` and `keys().hasOnly(...)`. Every `update` wraps `isValid[Entity](incoming())` around explicit action-based `affectedKeys().hasOnly(...)` gates and preserves immutable fields (`id`, `created_at`).
5. **Terminal State Locking**: Once a reservation reaches `checked_out` or `cancelled`, or a payment reaches `refunded`, or a maintenance issue reaches `resolved`, non-admin actors cannot reopen or mutate those records.
6. **Zero DB Reads in `allow list`**: No `get()` or `exists()` calls are placed inside any `allow list` rule, preventing O(n) read-amplification attacks.
7. **Volumetric Bounds**: Every string field enforces explicit `.size() <= MAX` bounds; every array (`verified_amenities`, `highlights`) enforces `.size() <= MAX` and element type checks.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on `media_assets` Create**: Submitting `{ ..., isAdminOverride: true }` -> Rejected by `keys().hasOnly(...)`.
2. **Email Spoofing on Bootstrapped Owner Check**: Auth token `{ email: "t42631074@gmail.com", email_verified: false }` -> Rejected by `request.auth.token.email_verified == true`.
3. **PII Blanket Read on `guests`**: Unauthenticated or non-staff signed-in user calling `getDoc(doc(db, 'guests', 'guest-01'))` -> Rejected by PII isolation rule.
4. **ID Poisoning on `room_categories`**: Creating `/room_categories/../../bad..id` or a 500-char ID -> Rejected by `isValidId(categoryId)`.
5. **Unpublished Media Leak**: Unauthenticated user reading `media_assets` doc where `is_published == false` -> Rejected (`existing().is_published == true` required for public read).
6. **Self-Assigned Privilege Escalation on `staff_users`**: Non-admin signed-in user creating `/staff_users/{uid}` with `role_slug: "owner"` -> Rejected by `isAdminOrOwner()` gate.
7. **Negative / Zero Nightly Rate Manipulation**: Updating `room_categories` with `nightly_rate_ngn: -5000` -> Rejected by `isValidRoomCategory()`.
8. **1MB String Exhaustion on `media_assets.title`**: Submitting a 20,000-char `title` -> Rejected by `data.title.size() <= 255`.
9. **Immutable `created_at` Tampering**: Updating a `reservations` doc while changing `created_at` -> Rejected by `incoming().created_at == existing().created_at`.
10. **Terminal State Bypass on `payments`**: Non-admin modifying a `payments` record after `status == 'refunded'` -> Rejected by terminal lock.
11. **Unbounded Array Bomb on `room_categories.verified_amenities`**: Submitting 50 amenities or non-string first element -> Rejected by `data.verified_amenities.size() <= 24`.
12. **Audit Log Erasure / Mutation**: Attempting to `update` or `delete` any document in `/audit_logs/{logId}` -> Rejected (`allow update, delete: if false;`).
