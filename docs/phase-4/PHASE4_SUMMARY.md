# Phase 4 — Appointment Management System Summary

## Scheduling & Booking Engine
- **DST-Safe Timezone Engine (`src/lib/timezone.ts`)**: Converts business schedule times and customer slot labels accurately across IANA timezones using `Intl.DateTimeFormat`.
- **Real-Time Slot Availability (`src/services/availability.service.ts`)**: Computes open slots dynamically from:
  - Recurring weekly availability & break times (`AvailabilitySchedule`, business default or staff override)
  - Blocked dates, holidays, and staff time-off (`BlockedTime`)
  - Service configuration (duration, `bufferBeforeMin`, `bufferAfterMin`, `maxBookingsPerDay`, `advanceBookingDays`, `availabilityJson`)
  - Existing non-cancelled/non-rejected appointments
- **Double-Booking Prevention (`src/services/appointment.service.ts`)**: Serializes concurrent bookings per business via `withBusinessBookingLock` + transactional overlap verification inside `prisma.$transaction`, returning `409 Conflict` for simultaneous race requests.

## Operational Modules
- **Customer 4-Step Booking Flow (`/book/[businessSlug]`)**: Service & Staff selection → Dynamic Custom Form → Real-Time Date/Time & Timezone picker → Review, Confirmation & `.ics` Calendar download.
- **Customer Portal (`/customer/dashboard`)**: Upcoming, Past, and Cancelled appointments with policy-aware Reschedule & Cancel actions.
- **Business Appointment Management (`/appointments`)**: Status filters, search, Accept/Reject/Complete/No-Show/Cancel/Reschedule actions, submitted form viewer, and private internal notes.
- **Calendar Management (`/calendar`)**: Day/Week/Month views, Staff filter, Recurring Weekly Hours & Break editor, and Blocked Dates/Holidays manager.
- **Customer CRM (`/customers`)**: Searchable directory, Repeat Customer identification, full appointment history, submitted form responses, and private notes.
- **Modular Notifications (`src/services/notification.service.ts`)**: Email (`OutboxEmail` + `Notification`) and In-App notification bell + reminder dispatcher (`sendDueAppointmentReminders`), with modular `SMS` and `WHATSAPP` adapter stubs.
