# Phase 1 — Application Architecture Overview

## 1. Architectural Principles
1. **Modular Monolith with Clean Boundaries**: Keeps deployment simple and velocity high in Phases 2–5 while keeping domain modules cleanly decoupled (Auth, Tenant/Business, FormEngine, Scheduling, Notifications, AI, Billing) for future microservice extraction if needed.
2. **Strict Multi-Tenancy**: Every business-owned table carries `business_id` (tenant key). All authenticated queries enforce tenant scoping at the repository/middleware layer, and public booking endpoints scope strictly by public `business.slug`.
3. **Schema-Driven Form Engine**: Forms are JSON documents (`FormSchema` + `FieldDefinition[]`) stored with version numbers (`form_version`). Submitted responses store `form_version` alongside validated key-value answers so editing a form never breaks historical bookings.
4. **Provider-Agnostic Adapters**:
   - **AI Gateway**: Unified `IAIProvider` interface (supports OpenAI / Gemini / Anthropic / local LLM via config) with schema validation (Zod), prompt templates, token metering, and per-tenant rate limits.
   - **Notifications**: Unified `INotificationChannel` (`EmailChannel`, `InAppChannel`, future `SmsChannel`, `WhatsAppChannel`).
   - **Payments**: Unified `IPaymentProvider` (Stripe / Razorpay ready for Phase 6).

---

## 2. Recommended Technology Stack (To Be Initialized in Phase 2)
- **Frontend**: Next.js (App Router, TypeScript) + Tailwind CSS + accessible UI primitives + Lucide icons.
  - *Why*: Single responsive codebase for Owner/Staff/Admin dashboards and SEO-friendly public Customer booking pages (`/[slug]`), SSR/CSR flexibility, strong TypeScript end-to-end safety.
- **Backend / API**: Next.js Route Handlers / Modular TypeScript Service Layer (or dedicated NestJS/Fastify API if preferred — modular service layer with REST JSON APIs + OpenAPI docs).
- **Database & ORM**: PostgreSQL + Prisma ORM.
  - *Why*: Relational integrity + transactional row locking (`SELECT ... FOR UPDATE` / exclusion constraints) to guarantee zero double-bookings, plus native `JSONB` for dynamic form schemas and form responses.
- **Auth & Security**: Argon2/bcrypt password hashing, HTTP-only secure cookies / JWT + refresh rotation, CSRF protection, Zod request validation, rate limiting.
- **Storage**: S3-compatible object storage (local disk adapter in dev, S3/R2 in prod) for logos, staff avatars, and customer file/image form uploads.
- **Background Jobs / Reminders**: Queue worker abstraction (DB-backed cron/scheduler in early phases, BullMQ/Redis ready for production).

---

## 3. High-Level System Architecture

```text
+-------------------------------------------------------------------+
|                        CLIENT APPLICATIONS                        |
|  Public Booking Web (/book/:slug)  |  Owner/Staff/Admin Portal    |
|  Customer Portal (/my-bookings)    |  Mobile-Responsive PWA UI    |
+---------------------------------+---------------------------------+
                                  | HTTPS / REST JSON API
+---------------------------------v---------------------------------+
|                      API GATEWAY & MIDDLEWARE                     |
|  Auth Guard (JWT/Session) | RBAC | Tenant Scope | Rate Limiter    |
+--+------------+------------+------------+------------+------------+
   |            |            |            |            |
+--v---+  +-----v----+  +----v-----+  +---v----+  +----v-----+
|Auth &|  |Form      |  |Booking & |  |AI      |  |Billing & |
|Tenant|  |Builder   |  |Calendar  |  |Gateway |  |Platform  |
|Module|  |Engine    |  |Engine    |  |Module  |  |Admin     |
+--+---+  +-----+----+  +----+-----+  +---+----+  +----+-----+
   |            |            |            |            |
   |            |            +-----+------+            |
   |            |                  |                   |
+--v------------v------------------v-------------------v------------+
|                     SHARED INFRASTRUCTURE                         |
|  PostgreSQL (Prisma + JSONB) | Object Storage | Notification Bus  |
+-------------------------------------------------------------------+
```

---

## 4. Planned Core Data Model (Preview — Implemented Incrementally in Phases 2–6)
- **Phase 2 (Auth & Tenancy)**:
  - `User` (`id, email, password_hash, role, email_verified_at, name, phone, avatar_url`)
  - `Business` (`id, owner_id, name, slug, industry, timezone, logo_url, description, address, settings_json, subscription_tier`)
  - `StaffProfile` (`id, business_id, user_id, title, permissions_json, is_active`)
  - `CustomerProfile` (`id, user_id, name, email, phone, notes`)
  - `VerificationToken` / `PasswordResetToken`
- **Phase 3 (Form Engine & Services)**:
  - `Service` (`id, business_id, name, description, duration_min, price_cents, currency, buffer_before_min, buffer_after_min, max_per_day, advance_days, cancel_window_hours, auto_confirm, is_active`)
  - `FormTemplate` (`id, business_id (nullable for system templates), title, industry, schema_json, is_published, public_slug, version`)
  - `ServiceFormMap` (`service_id, form_id`)
- **Phase 4 (Scheduling & CRM)**:
  - `AvailabilityRule` (`id, business_id, staff_id (nullable), day_of_week, start_time, end_time, break_start, break_end`)
  - `BlockedDate` (`id, business_id, staff_id (nullable), start_dt, end_dt, reason`)
  - `Appointment` (`id, business_id, service_id, staff_id, customer_id, start_utc, end_utc, status, form_version, form_response_json, internal_notes, cancelled_by, cancel_reason`)
  - `Notification` (`id, user_id, business_id, channel, type, payload_json, status, read_at`)
- **Phase 5 (AI & Metering)**:
  - `AIUsageLog` (`id, business_id, user_id, feature_type, provider, tokens_used, latency_ms, created_at`)
- **Phase 6 (SaaS & Audit)**:
  - `SubscriptionPlan`, `BusinessSubscription`, `PaymentTransaction`, `AuditLog`

---

## 5. Planned API Surface (Grouped by Phase)
- **Phase 2**: `/api/auth/*`, `/api/onboarding/*`, `/api/business/profile`, `/api/staff/*`, `/api/customer/profile`, `/api/admin/overview`
- **Phase 3**: `/api/forms/*`, `/api/templates/*`, `/api/services/*`, `/api/public/:slug/form`
- **Phase 4**: `/api/public/:slug/availability`, `/api/public/:slug/bookings`, `/api/appointments/*`, `/api/calendar/*`, `/api/customers/*`, `/api/notifications/*`
- **Phase 5**: `/api/ai/generate-form`, `/api/ai/booking-assistant`, `/api/ai/business-insights`, `/api/ai/recommendations`
- **Phase 6**: `/api/plans/*`, `/api/billing/*`, `/api/payments/*`, `/api/admin/audit-logs`
