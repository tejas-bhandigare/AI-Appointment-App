# Phase 2 — Core Application & Authentication Summary

## Architecture Implemented
- **Framework**: Next.js 15 (App Router, TypeScript) + Tailwind CSS + Prisma ORM (SQLite local dev DB, PostgreSQL-compatible schema).
- **Security & Auth**:
  - Salted `scrypt` password hashing with constant-time `timingSafeEqual` verification (`src/lib/crypto.ts`).
  - HTTP-only `SameSite=Lax` HMAC-SHA256 signed JWT session cookies (`src/lib/auth.ts`).
  - SHA-256 hashed single-use expiring tokens for email verification, password reset, and staff invitations.
- **Multi-Tenancy & RBAC (`src/lib/tenant.ts`)**:
  - `resolveTenantContext(user)` strictly derives `businessId` from authenticated ownership or active staff membership—never from client headers/payloads.
  - Staff data visibility is filtered server-side by `canViewAllAppointments` and `canViewCustomerContact`.
  - Customers are strictly restricted to their own `BookingRecord` entries and `CustomerProfile`.
  - Platform Admins have global governance endpoints guarded by `requireRoles(user, ["PLATFORM_ADMIN"])`.
