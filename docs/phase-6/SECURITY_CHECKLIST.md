# SlotCraft AI — Security Verification Checklist

- [x] **Password Security**: Salted `crypto.scryptSync` + constant-time `timingSafeEqual` (`src/lib/crypto.ts`).
- [x] **Session Security**: HTTP-only, `SameSite=Lax`, HS256 signed JWT cookies (`src/lib/auth.ts`), active-user & staff-status DB re-validation on every request.
- [x] **Token Security**: SHA-256 hashed single-use expiring tokens for email verification, password reset, and staff invitations.
- [x] **RBAC & Authorization**: Explicit role checks (`PLATFORM_ADMIN`, `BUSINESS_OWNER`, `STAFF`, `CUSTOMER`) and granular staff permissions (`canViewAllAppointments`, `canViewCustomerContact`, `canManageAvailability`, `canEditServices`).
- [x] **Multi-Tenant Data Isolation**: `resolveTenantContext` derives `businessId` solely from server-verified sessions; `assertSameBusiness` prevents cross-tenant mutations/reads.
- [x] **HTTP Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and production `HSTS` (`src/middleware.ts`).
- [x] **Input Validation**: Strict Zod validation across auth, profiles, dynamic form schemas, bookings, AI prompts, plans, and refunds.
- [x] **Rate Limiting**: Sliding-window per-IP/tenant rate limits on login, uploads, and AI endpoints (`src/lib/security.ts`, `src/lib/ai/metering.ts`).
- [x] **Secure File Uploads**: 5 MB cap, MIME allowlist, UUID filenames, and magic-byte signature verification (`verifyMagicBytes`).
- [x] **Audit Logging**: Immutable `AuditLog` entries for logins, form publications, plan updates, payments, refunds, and backups.
- [x] **Backup Strategy**: Tenant JSON backup export (`GET /api/backup`) + PostgreSQL `pg_dump` production playbook.
