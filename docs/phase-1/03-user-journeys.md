# Phase 1 — User Journeys

## Journey 1: Business Owner — Onboarding to First Published Booking Form
1. **Signup & Verification**: Owner visits `/register`, selects "Create a Business Account", enters name, email, password, and verifies email via verification link.
2. **Guided Onboarding (4 Steps)**:
   - Step 1: Business name, industry category (e.g., Fitness, Healthcare, Salon, Consulting, etc.), timezone, currency.
   - Step 2: Public booking slug (`/book/peak-fit-studio`) + brand color/logo.
   - Step 3: Default weekly operating hours & first service (name, duration, price).
   - Step 4: Quick-start form choice — *Start from Industry Template*, *Generate with AI*, or *Blank Form*.
3. **Form Customization & Publish**: Owner opens **Custom Form Builder**, drags/configures fields (or reviews AI-generated fields), previews desktop & mobile layout, clicks **Publish Form**, and copies the unique booking URL or downloads the QR code.
4. **Live Operations**: Owner monitors **Dashboard**, manages incoming bookings in **Appointment Management** & **Calendar**, invites **Staff**, and asks the **AI Assistant** for weekly insights.

---

## Journey 2: Customer — End-to-End Appointment Booking & Management
1. **Discovery**: Customer opens shared link or scans QR code → lands on **Booking Landing Page** (`/book/:slug`). Optionally asks the **AI Booking Assistant** ("Which consultation fits weight-loss beginners?").
2. **Service Selection**: Customer compares duration, price, and description across services and clicks **Book Now**.
3. **Custom Intake Form**: Customer fills out the business-specific dynamic **Appointment Form** (text, dropdowns, file/image uploads, checkboxes, etc.) with inline validation.
4. **Date & Time Selection**: Customer sees real-time timezone-adjusted slots (optionally choosing a preferred Staff member). Double-booked or past slots are automatically excluded.
5. **Review & Confirmation**: Customer reviews summary, confirms booking (creates or links customer account), and reaches **Booking Confirmation** with calendar export (`.ics`) and confirmation email.
6. **Self-Service Management**: Customer visits **My Appointments** to view upcoming/past bookings, reschedule within policy limits, or cancel.

---

## Journey 3: Staff Member — Daily Schedule & Status Updates
1. **Sign In**: Staff accepts email invite, sets password, logs into their scoped **Staff Dashboard** (reuses Owner shell with role-filtered navigation).
2. **Availability Setup**: Staff sets personal recurring hours, lunch breaks, and holiday/leave blocks in **Calendar**.
3. **Appointment Execution**: Staff checks today's queue, views customer's submitted form responses (as permitted by owner), marks appointment **Completed** or **No-Show**, and adds internal session notes.

---

## Journey 4: Platform Administrator — SaaS Governance & Monitoring
1. **System Overview**: Admin signs into `/admin` → inspects **Admin Dashboard** KPIs (Active Businesses, Today's Bookings, MRR, AI API usage, System health).
2. **Tenant Governance**: Opens **Business Management** to verify new businesses, inspect plan usage, or suspend policy-violating tenants.
3. **User & Subscription Ops**: Resolves locked accounts in **User Management**, adjusts plan limits/quotas or billing states in **Subscription Management**, and reviews growth trends in **Platform Analytics**.
