# Phase 1 — Product Requirements Document (PRD) & Feature List

## 1. Product Vision & Concept Analysis
**SlotCraft AI** (working product name; customizable/white-label ready) is a multi-tenant, AI-powered, customizable appointment booking SaaS platform designed so any service-based business or solo practitioner can launch a tailored booking experience without writing code.

### Core Differentiators
1. **Industry-Agnostic Dynamic Form Engine**: Instead of hardcoding industry-specific booking forms (e.g., medical intake vs. salon styling vs. fitness assessment), every booking form is stored as a versioned JSON Schema / UI Schema rendered dynamically at runtime.
2. **AI-Native Workflow Acceleration**:
   - *AI Form Generator*: Converts plain-English business descriptions into structured, editable form schemas + service recommendations.
   - *AI Booking Assistant*: Helps customers pick services and real available slots (strictly grounded in live availability—never hallucinated).
   - *AI Business Assistant & Recommendations*: Answers natural-language operational questions over tenant-isolated data and surfaces optimization insights.
3. **True Multi-Tenant SaaS Foundation**: Strict tenant isolation (`tenant_id` scoping), role-based access control (RBAC), configurable SaaS plan limits, and modular adapters for notifications (Email, In-App; SMS/WhatsApp ready), payments, and AI providers.

---

## 2. Target Industries (Non-Exhaustive)
| Industry | Typical Services | Example Custom Form Needs |
|---|---|---|
| Healthcare Professionals | Consultations, Follow-ups, Diagnostics | Symptoms, allergies, insurance ID, medical report upload |
| Beauty Salons & Spas | Haircut, Facial, Bridal Package | Hair/skin type, reference photo upload, stylist preference |
| Fitness Trainers & Gyms | 1-on-1 PT, Body Assessment, Trial | Fitness goals, height/weight, injury history, experience level |
| Consultants & Freelancers | Strategy Call, Audit, Retainer Review | Company URL, project budget, brief upload |
| Educational Institutions | Tutoring, Counseling, Campus Tour | Grade/course level, subject focus, parent contact |
| Business Service Providers | Tax Filing, Legal Intake, Agency Discovery | Entity type, document upload, service tier |
| Repair & Maintenance | Appliance, Auto, Home HVAC | Device model, issue description, site address, issue photo |
| Other Appointment Businesses | Pet grooming, Photography, Coworking | Custom instructions, checklists, single/multi selection |

---

## 3. User Roles & Permissions Matrix

### A. Platform Administrator (`PLATFORM_ADMIN`)
- Manage registered businesses (approve, suspend, inspect usage, impersonate read-only support if audited).
- Manage platform subscriptions, tiers, limits, and invoices.
- Monitor platform health, audit logs, and system configurations (feature flags, AI rate limits).
- View global platform analytics (MRR, churn, active tenants, booking volume).

### B. Business Owner (`BUSINESS_OWNER`)
- Full control within their isolated tenant (`tenant_id`).
- Manage business profile, branding, timezone, working hours, holidays.
- Create/manage services, pricing, buffer times, cancellation/reschedule rules.
- Build, template, preview, and publish custom dynamic booking forms + shareable URLs & QR codes.
- Manage staff accounts, role permissions, and staff availability.
- Manage appointments, calendar views, customer CRM records, and internal notes.
- Access AI Form Generator, AI Business Assistant, and AI Recommendations.
- Manage tenant analytics and subscription/notification settings.

### C. Staff Member (`STAFF`)
- Scoped access within their assigned business (`tenant_id`).
- View assigned appointments (and optionally all business appointments if permitted by Owner).
- Manage personal working hours, breaks, and blocked dates.
- Update appointment statuses (Confirm, Complete, No-Show, Cancel per policy).
- View permitted customer details and submitted form responses.

### D. Customer (`CUSTOMER`)
- Browse public business booking landing pages without mandatory signup (optional/seamless account creation or magic-link/login for portal management).
- Select services, fill dynamic custom forms, pick timezone-accurate available slots, and confirm bookings.
- View booking history, reschedule, or cancel within business policy windows.
- Receive booking confirmations, reminders, and status updates.
- Manage personal customer profile and notification preferences.

---

## 4. Complete Feature List (Mapped to Phases)

| Module | Key Features | Target Phase |
|---|---|---|
| **Identity & Multi-Tenancy** | Registration, Login/Logout, Email Verification, Forgot/Reset Password, JWT/Session RBAC, Tenant isolation middleware, Onboarding wizard | Phase 2 |
| **Profile & Role Dashboards** | Separate shells for Owner, Staff (scoped), Customer, and Admin; Business Profile, Staff Management, Customer Profile | Phase 2 |
| **Dynamic Custom Form Builder** | Drag-and-drop canvas, 17 field types, validation rules, conditional-ready schema, duplication, reorder, live preview, 6 industry templates + blank | Phase 3 |
| **Service & Publishing Engine** | Duration, price, buffer before/after, max bookings/day, advance window, cancellation rules, auto/manual confirm, unique slug URL, QR code | Phase 3 |
| **Booking & Scheduling Engine** | 5-step public booking flow, double-booking prevention (transactional slot lock), real-time availability calculation, timezone conversion | Phase 4 |
| **Calendar & Appointment Ops** | Day/Week/Month calendar, staff/service filters, recurring hours, breaks, holidays, blocked dates, accept/reject/complete/no-show, internal notes | Phase 4 |
| **Customer CRM & Notifications** | Customer directory, booking history, submitted form viewer, repeat-customer badges, Email + In-App notifications, modular SMS/WhatsApp hooks | Phase 4 |
| **AI Intelligence Suite** | Natural-language AI Form Generator (schema output + owner review gate), AI Booking Assistant (real-slot grounded), AI Business Q&A, AI Recommendations, provider-agnostic adapter + rate/token tracking | Phase 5 |
| **SaaS Monetization & Hardening** | Configurable plans (Free, Pro, Business), usage quotas, payment adapter (subscriptions + appointment deposits), audit logs, rate limiting, load testing, production deployment | Phase 6 |
