# SlotCraft AI — Database Schema Overview

Source of truth: [schema.prisma](file:///c:/Users/Tejash%20Bhandigare/Desktop/AI%20Appointment%20app/prisma/schema.prisma)

## Core Models by Domain
1. **Identity & Tenancy**: `User` (`PLATFORM_ADMIN | BUSINESS_OWNER | STAFF | CUSTOMER`), `EmailVerificationToken`, `PasswordResetToken`, `Business`, `StaffProfile`, `CustomerProfile`.
2. **Dynamic Form Engine & Services**: `Service`, `AppointmentForm` (stores dynamic `schemaJson` + `version` + `isPublished`), `FormSubmission`.
3. **Scheduling, CRM & Notifications**:
   - `AvailabilitySchedule` (recurring `dayOfWeek`, `startTime`, `endTime`, `breakStart`, `breakEnd`, per business or staff)
   - `BlockedTime` (`HOLIDAY | BLOCKED_DATE | TIME_OFF`)
   - `Appointment` (`startUtc`, `endUtc`, `blockedStartUtc`, `blockedEndUtc`, `status`, `formResponsesJson`, `internalNotes`, `referenceCode`)
   - `CustomerBusinessProfile` (tenant-scoped CRM + private notes)
   - `Notification` (`IN_APP | EMAIL | SMS | WHATSAPP`) & `OutboxEmail`
4. **AI Governance**: `AIUsageLog` (feature, provider, tokens, latency, status), `AIAutomationRule`.
5. **SaaS Monetization & Compliance**: `PlanConfig`, `BusinessSubscription`, `PaymentTransaction`, `AuditLog`.

## Switching from SQLite (Dev) to PostgreSQL (Production)
1. Update `datasource db { provider = "postgresql"; url = env("DATABASE_URL") }` in `prisma/schema.prisma`.
2. Run `npx prisma migrate deploy` against your managed PostgreSQL instance.
3. Run `npm run db:seed` (optional for initial `PlanConfig` & admin bootstrap).
