# SlotCraft AI — REST API Documentation

All authenticated endpoints use HTTP-only signed JWT session cookies (`slotcraft_session`). Tenant-scoped routes resolve `businessId` strictly from the verified session—never from client headers or request bodies.

## 1. Authentication & Accounts
- `POST /api/auth/register` — Register `BUSINESS_OWNER` or `CUSTOMER`; dispatches verification link.
- `POST /api/auth/login` — Authenticate credentials, sets HTTP-only cookie, logs `AUTH_LOGIN`.
- `POST /api/auth/logout` — Clears session cookie.
- `GET /api/auth/me` — Returns current authenticated user & role home route.
- `POST /api/auth/verify-email` — Verifies token (`{ token }`) or resends (`{ action: "resend" }`).
- `POST /api/auth/forgot-password` — Generates 1-hour password reset token.
- `POST /api/auth/reset-password` — Applies new password using reset token.
- `POST /api/auth/change-password` — Authenticated password rotation.

## 2. Onboarding, Profiles & Staff
- `GET / PATCH /api/onboarding` — Owner 4-step business setup.
- `GET / PATCH /api/business/profile` — Business branding, slug, timezone & contact info.
- `GET / PATCH /api/customer/profile` — Customer contact, timezone & notification preferences.
- `GET / POST /api/staff` — List business staff or invite new staff (enforces `PlanConfig.maxStaff`).
- `PATCH /api/staff/[staffId]` — Update staff permissions/status (Owner only, tenant-verified).
- `POST /api/staff/accept-invite` — Activate staff account from invite token.
- `GET / PATCH /api/staff/me` — Staff self-profile & permitted availability update.

## 3. Custom Form Builder, Templates & Services
- `GET /api/templates` — Returns 6 industry templates + schemas.
- `GET / POST /api/forms` — List tenant forms or create blank/template form (`PlanConfig.maxForms`).
- `GET / PATCH / DELETE /api/forms/[formId]` — Retrieve, edit schema/slug, or delete form.
- `POST /api/forms/[formId]/publish` — Publish/unpublish form; returns URL & PNG QR DataURL.
- `GET /api/forms/[formId]/submissions` — View customer submissions for form.
- `GET / POST /api/services`, `PATCH / DELETE /api/services/[serviceId]` — Appointment configuration.
- `POST /api/uploads` — Magic-byte + MIME + 5MB validated file/image upload.
- `GET /api/public/forms/[businessSlug]/[formSlug]`, `POST .../submit` — Public form view & submit.

## 4. Booking, Calendar, CRM & Notifications
- `GET /api/public/businesses/[businessSlug]` — Public storefront services, staff & forms.
- `GET /api/public/businesses/[businessSlug]/availability` — Real-time slots (`serviceId, date, staffId, tz`).
- `POST /api/public/businesses/[businessSlug]/book` — Concurrency-locked booking creation (`409` on race).
- `GET /api/appointments`, `PATCH /api/appointments/[appointmentId]` — Owner/Staff lifecycle actions (`ACCEPT`, `REJECT`, `COMPLETE`, `NO_SHOW`, `CANCEL`, `RESCHEDULE`, `NOTES`).
- `GET / PUT /api/calendar/availability` — Recurring weekly schedule & break times.
- `GET / POST / DELETE /api/calendar/blocked` — Holidays, blocked dates, staff time-off.
- `GET /api/customers`, `GET / PATCH /api/customers/[customerId]` — CRM directory, repeat status & notes.
- `GET /api/customer/appointments`, `PATCH /api/customer/appointments/[appointmentId]` — Customer portal reschedule/cancel (policy enforced).
- `GET / PATCH / POST /api/notifications` — In-app notifications & reminder sweep.

## 5. AI Smart Features
- `POST /api/ai/generate-form` — Natural-language schema draft generator (Owner approval gate).
- `POST /api/ai/booking-assistant` — Public Q&A grounded strictly in real slots.
- `POST /api/ai/business-assistant` — Owner natural-language operational Q&A.
- `GET /api/ai/recommendations` — 5-category scheduling/form recommendations.
- `GET / PUT / POST /api/ai/automation` — Configure & run smart reminders, follow-ups & re-engagement.
- `GET /api/ai/usage`, `GET /api/analytics` — AI quota usage & business analytics.

## 6. SaaS Billing, Security & Operations
- `GET /api/plans` — Public configurable plan catalog.
- `PATCH /api/admin/plans/[tier]` — Platform Admin plan limit/price editor.
- `GET / POST /api/billing/subscribe` — Tenant plan usage & upgrade/checkout.
- `GET / POST /api/payments`, `POST /api/payments/[paymentId]/refund` — Payment ledger & refunds.
- `GET /api/audit-logs` — Tenant or global security audit trail.
- `GET /api/backup` — Tenant JSON backup export.
- `GET /api/health` — Database connectivity, latency & uptime probe.
