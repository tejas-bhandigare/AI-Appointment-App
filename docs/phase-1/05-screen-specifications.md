# Phase 1 — Complete Screen Inventory & UI/UX Specifications

## Screen Inventory Summary (25 Core Screens + Role Scoping)
- **Group A — Business Owner & Staff Workspace (13 Screens)** *(Staff Members use scoped views of Dashboard, Appointments, Calendar, Customers [if permitted], and Profile/Availability)*:
  1. Login & Registration (`/login`, `/register`, `/forgot-password`, `/verify-email`)
  2. Business Onboarding (`/onboarding`)
  3. Business Dashboard (`/dashboard`)
  4. Business Profile (`/business-profile`)
  5. Services Management (`/services`)
  6. Appointment Management (`/appointments`)
  7. Custom Form Builder (`/forms/builder`)
  8. Staff Management (`/staff`)
  9. Calendar (`/calendar`)
  10. Customer Management (`/customers`)
  11. AI Assistant (`/ai-assistant`)
  12. Analytics (`/analytics`)
  13. Settings (`/settings`)
- **Group B — Customer Public & Portal Experience (7 Screens)**:
  14. Booking Landing Page (`/book/:slug`)
  15. Service Selection (`/book/:slug/services`)
  16. Appointment Form (`/book/:slug/form`)
  17. Date & Time Selection (`/book/:slug/schedule`)
  18. Booking Confirmation (`/book/:slug/confirm`)
  19. My Appointments (`/my-appointments`)
  20. Customer Profile (`/profile`)
- **Group C — Platform Administrator Console (5 Screens)**:
  21. Admin Dashboard (`/admin`)
  22. Business Management (`/admin/businesses`)
  23. User Management (`/admin/users`)
  24. Subscription Management (`/admin/subscriptions`)
  25. Platform Analytics (`/admin/analytics`)

---

## GROUP A: BUSINESS OWNER (AND SCOPED STAFF) SCREENS

### 1. Login & Registration
- **Screen Purpose**: Authenticate existing users (Owner, Staff, Customer, Admin), register new Business Owners or Customers, verify email addresses, and recover forgotten passwords.
- **Main Components**:
  - Centered split card (Desktop: left brand/value proposition panel + right auth card; Mobile: full-width clean auth card).
  - Account type switcher on Register (`Business Owner` vs `Customer`).
  - Email, password (with show/hide toggle & strength meter on signup), "Remember me" checkbox, Forgot Password link, Email Verification banner/resend state.
- **User Interactions**: Real-time inline field validation, submit loading spinner, password reset email request flow, verification token confirmation state.
- **Navigation**: Entry from `/`, `/login`, `/register`. Routes authenticated users by role → `/onboarding` (new owner), `/dashboard` (owner/staff), `/my-appointments` (customer), `/admin` (platform admin).
- **Important Functionality**: Role-aware redirect, CSRF/rate-limit feedback banners, unverified-email gate with 1-click resend.

### 2. Business Onboarding
- **Screen Purpose**: Guide newly registered Business Owners from zero setup to a live, bookable business profile in under 3 minutes.
- **Main Components**:
  - 4-step horizontal stepper (`1. Business Info` → `2. Booking Link & Brand` → `3. Hours & First Service` → `4. Form Quick-Start`).
  - Industry selector cards (Healthcare, Salon, Fitness, Consulting, Education, Business Services, Repair, Other).
  - Live URL slug availability checker (`app.com/book/your-name`), timezone auto-detector, currency selector.
  - Template vs. AI Generator vs. Blank Form starter cards.
- **User Interactions**: Step navigation (Next / Back / Save & Continue Later), logo drag-drop upload, toggle days/hours, choose starter template.
- **Navigation**: Auto-opened after first owner login; completes into `/dashboard` or `/forms/builder`.
- **Important Functionality**: Multi-tenant workspace provisioning, automatic default availability & starter form creation, skip-safe draft persistence.

### 3. Business Dashboard
- **Screen Purpose**: Give Business Owners (and Staff, scoped to their assignments) an instant operational pulse of today's schedule, revenue/booking trends, and pending actions.
- **Main Components**:
  - 4 KPI cards (`Today's Appointments`, `Pending Approvals`, `Monthly Bookings`, `Completion Rate / Revenue`).
  - Booking Trend area/bar chart (7d / 30d toggle) + Service Popularity donut/list.
  - "Today's Agenda" timeline list with quick status pills & actions (`Confirm`, `Complete`, `View Form`).
  - "Quick Share" widget (Public Booking URL copy button + QR preview) & AI Insights banner.
- **User Interactions**: Date range toggle, click KPI to drill down into `/appointments`, copy booking link, trigger quick status change, open notification drawer.
- **Navigation**: Primary landing page in sidebar (`Dashboard`). Links out to Appointments, Calendar, Form Builder, AI Assistant.
- **Important Functionality**: Tenant-isolated metrics, role-filtered agenda for Staff, empty state ("Share your booking link to get your first booking"), shimmer skeletons on load.

### 4. Business Profile
- **Screen Purpose**: Configure public-facing identity, branding, contact info, and industry metadata shown on the Customer Booking Landing Page.
- **Main Components**:
  - Live mini-preview card of the public header on the right; editable form on the left.
  - Brand logo & cover banner uploader, brand accent color picker, business name, industry category, description, address/virtual link, phone, email, timezone, social links.
- **User Interactions**: Live preview updates as fields change, drag-drop image crop/upload, Save Changes toast confirmation.
- **Navigation**: Sidebar → `Business Profile`. Includes "View Public Page" external link button.
- **Important Functionality**: Slug rename warning (warns about existing shared links/QR codes), timezone standardization across scheduling.

### 5. Services Management
- **Screen Purpose**: Create, organize, price, and configure appointment types and their booking rules.
- **Main Components**:
  - Search/filter bar + `+ Create Service` button.
  - Responsive Service Cards / Table displaying: Service Name, Duration (`45 min`), Price (`$60` or `Free`), Linked Form badge, Assigned Staff avatars, Active toggle, Buffer/Rules summary.
  - Slide-over Drawer / Modal for Service Editor (Name, Description, Duration, Price, Buffer before/after, Max bookings/day, Advance booking window, Cancellation policy hours, Auto-confirm vs Manual approval toggle, Assigned Staff, Linked Custom Form).
- **User Interactions**: Toggle active/inactive inline, duplicate service, reorder display priority, open slide-over editor, assign custom form.
- **Navigation**: Sidebar → `Services`. Deep-links to `Custom Form Builder` (`Edit Linked Form`).
- **Important Functionality**: Decouples services from forms (one form can serve multiple services or each service can have its own custom form), enforces scheduling rule parameters.

### 6. Appointment Management
- **Screen Purpose**: Central operational inbox for reviewing, filtering, approving, rescheduling, and resolving all bookings.
- **Main Components**:
  - Status tabs (`All`, `Pending`, `Confirmed`, `Completed`, `Cancelled`, `No-Show`).
  - Filter toolbar (Search customer/ID, Date range, Service, Staff member).
  - Table (Desktop) / Stacked Action Cards (Mobile) with quick action dropdowns.
  - Appointment Detail Slide-over Drawer: Customer contact info, Date/Time/Staff, **Submitted Custom Form Responses**, Status action bar (`Accept`, `Reject`, `Reschedule`, `Complete`, `No-Show`, `Cancel`), and **Internal Staff Notes**.
- **User Interactions**: One-click Accept/Reject, bulk status filter, open slide-over to inspect uploaded files/answers, save internal notes, trigger Reschedule modal.
- **Navigation**: Sidebar → `Appointments`. Links to Customer Profile drawer and Calendar view.
- **Important Functionality**: Optimistic/real-time status transitions, automatic notification triggers on status changes, audit timestamps.

### 7. Custom Form Builder (Flagship Feature)
- **Screen Purpose**: Empower non-technical business owners to visually design, configure, template, preview, and publish dynamic schema-based appointment forms.
- **Main Components**:
  - **Top Action Bar**: Form title, Template Switcher (`6 Industry Templates + Blank`), `Ask AI to Build` button, Undo/Redo, `Preview (Desktop/Mobile)` toggle, `Publish` CTA + Share/QR modal.
  - **Left Panel (Field Palette — 17 Field Types)**: Grouped cleanly:
    - *Text & Contact*: Short Text, Long Text, Email, Phone Number, Number, Address.
    - *Choice & Boolean*: Dropdown, Multiple Selection, Single Selection (Radio), Checkbox, Yes/No Question.
    - *Date & Media*: Date, Time, Date & Time, File Upload, Image Upload.
    - *Layout*: Custom Instructions / Info Block.
  - **Center Canvas**: Drag-and-drop vertical field stack with drag handles, inline required asterisk, quick Duplicate/Delete icons, and drop-zone indicators. (Mobile: tabbed switcher `Add Fields` | `Canvas` | `Field Settings` | `Preview`).
  - **Right Panel (Field Inspector)**: Edit Field Label, Description/Help text, Placeholder, Mandatory/Optional toggle, Validation rules (min/max length, regex/number range, allowed file types), Selection Options editor (add/reorder options).
  - **Publish & Share Modal**: Unique Booking URL, Copy Link, Download PNG/SVG QR Code, Public Page preview link.
- **User Interactions**: Drag from palette or click `+` to insert, drag to reorder, click field to inspect/edit, switch to Live Preview to test validation interactively, publish snapshot.
- **Navigation**: Sidebar → `Form Builder`. Accessible from Onboarding, Services, and AI Assistant.
- **Important Functionality**: Pure JSON Schema + UI Schema persistence, form versioning (preserves old booking responses), zero industry hardcoding.

### 8. Staff Management
- **Screen Purpose**: Invite employees/practitioners, define what customer/business data they can access, and assign them to services.
- **Main Components**:
  - Staff directory table/grid (Name, Role/Title, Assigned Services, Access Level, Status: Active/Invited/Disabled).
  - `Invite Staff` modal (Name, Email, Title, Service assignments, Permission checkboxes: *View all appointments vs assigned only*, *View customer contact & form responses*, *Manage own availability*, *Edit services*).
- **User Interactions**: Send email invite, resend invite, toggle permissions, deactivate staff member (with reassignment prompt for upcoming bookings).
- **Navigation**: Sidebar → `Staff`. Links to Staff-filtered Calendar view.
- **Important Functionality**: Enforces fine-grained staff authorization rules (Phase 2/4), prevents orphaned future appointments on deactivation.

### 9. Calendar
- **Screen Purpose**: Visual scheduling workspace to inspect bookings across time, filter by staff/service, and manage availability rules, breaks, holidays, and blocked dates.
- **Main Components**:
  - View Switcher (`Day`, `Week`, `Month`) + Date Navigator (`< Today >`).
  - Staff & Service filter pills + `Manage Availability & Blocked Dates` button.
  - Color-coded event blocks (by service or status) showing time, customer name, staff initials.
  - Availability Drawer: Recurring weekly hours per business/staff, Break times, Holiday/Blocked date ranges.
- **User Interactions**: Click time slot to block time or inspect booking, click event to open Appointment Detail drawer, switch Day/Week/Month, edit recurring schedule.
- **Navigation**: Sidebar → `Calendar`. (Mobile defaults to compact Day agenda strip + swipeable week header).
- **Important Functionality**: Timezone-aware grid, visual distinction between available hours, break times, blocked dates, and confirmed/pending bookings.

### 10. Customer Management
- **Screen Purpose**: Provide a unified CRM directory of everyone who booked with the business, their history, form submissions, and loyalty status.
- **Main Components**:
  - Search bar + filter (`All`, `Repeat Customers`, `Recent`).
  - Customer list (Name, Email/Phone, Total Bookings, Last Visit, Repeat badge, No-show count).
  - Customer Detail Drawer: Profile summary, Full Appointment History timeline, Past Form Submissions accordion, Private Business Notes.
- **User Interactions**: Search by name/email/phone, open customer drawer, inspect past intake forms, add/save notes.
- **Navigation**: Sidebar → `Customers`. Clicking any appointment opens Appointment Detail drawer.
- **Important Functionality**: Automatic repeat-customer detection, strict tenant isolation (Business A never sees Business B's customer notes/history).

### 11. AI Assistant
- **Screen Purpose**: Provide a dedicated AI workspace combining the **AI Form Generator**, **AI Business Insights Q&A**, and **AI Optimization Recommendations**.
- **Main Components**:
  - 3 Mode Tabs: `AI Form Generator`, `Business Insights Chat`, `Smart Recommendations`.
  - **AI Form Generator**: Natural-language prompt box + industry example chips → generates structured preview of Form Fields + Descriptions + Required flags → `Open in Form Builder to Edit & Publish` button (never auto-publishes!).
  - **Business Insights Chat**: Conversational prompt + suggested questions (*"How many appointments this month?"*, *"Most popular service?"*, *"Cancellation count?"*, *"Busiest days?"*) → grounded answer cards with live data citations/mini-tables.
  - **Recommendations Feed**: Actionable cards (*"Tuesday 2–4 PM has 0% utilization — offer off-peak slot?"*, *"22% drop-off on Field #6 — make optional?"*) with 1-click actions.
- **User Interactions**: Type natural-language prompts, click example chips, review generated form schema, accept/dismiss recommendations.
- **Navigation**: Sidebar → `AI Assistant`. Deep-links directly into Form Builder or Analytics.
- **Important Functionality**: Provider-agnostic AI adapter, strict tenant-scoped data grounding, usage/quota meter, mandatory owner approval before publishing AI forms.

### 12. Analytics
- **Screen Purpose**: Deeper performance reporting on booking volume, service mix, peak hours, cancellation/no-show rates, and staff utilization.
- **Main Components**:
  - Date range selector + CSV Export button.
  - KPI strip (`Total Bookings`, `Completed`, `Cancellation Rate`, `No-Show Rate`, `Estimated Revenue`).
  - Charts: Bookings Over Time (Line/Bar), Peak Days & Hours Heatmap, Service Breakdown Table, Staff Performance & Utilization Bar Chart.
- **User Interactions**: Filter by service/staff/date range, hover chart tooltips, export report.
- **Navigation**: Sidebar → `Analytics`.
- **Important Functionality**: Empty state for new businesses with <5 bookings, responsive chart containers on mobile (`overflow-x-auto` / stacked bars).

### 13. Settings
- **Screen Purpose**: Manage workspace-wide booking policies, notification channels, subscription plan, and account security.
- **Main Components**:
  - Tabbed settings layout: `Booking Rules`, `Notifications`, `Subscription & Billing`, `Security & Team`.
  - **Booking Rules**: Default buffer, cancellation cutoff hours, rescheduling policy, auto-confirm default, timezone.
  - **Notifications**: Email & In-App toggles per event (Confirmation, Reminder timing e.g. 24h/2h, Cancellation, Reschedule) + modular SMS/WhatsApp "Coming Soon / Adapter Ready" cards.
  - **Subscription & Billing**: Current plan card (`Free` / `Pro` / `Business`), usage progress bars (Bookings/mo, Staff seats, AI credits), Upgrade CTA.
  - **Security**: Change password, active sessions, audit log preview.
- **User Interactions**: Toggle switches, update reminder timing, save settings, initiate plan upgrade.
- **Navigation**: Sidebar → `Settings`.

---

## GROUP B: CUSTOMER SCREENS

### 14. Booking Landing Page (`/book/:slug`)
- **Screen Purpose**: Act as the public, mobile-first digital storefront for a business where customers understand offerings and start booking immediately.
- **Main Components**:
  - Business Header (Logo, Cover Banner, Name, Industry badge, Verified status, Location/Online badge, Operating Hours summary).
  - Quick "Book an Appointment" CTA + Service highlights preview.
  - Floating / Expandable **AI Booking Assistant** widget ("Not sure which service fits you? Ask me").
  - Link to `My Appointments` (for returning customers).
- **User Interactions**: Browse business info, click `Book Now` or a featured service, chat with AI Booking Assistant (which recommends services and real available slots).
- **Navigation**: Public URL or QR code scan → flows directly into `Service Selection` (Step 1 of Booking Wizard).
- **Important Functionality**: Zero login friction to browse, branded per business, responsive mobile layout.

### 15. Service Selection
- **Screen Purpose**: Let customers compare and select the exact service (and optionally preferred staff member) they want to book.
- **Main Components**:
  - 4-step Booking Progress Bar (`1. Service` → `2. Details Form` → `3. Date & Time` → `4. Confirm`).
  - Category/Search filter (when business has >5 services).
  - Service Cards showing Name, Description, Duration pill, Price, Cancellation policy hint, and `Select` button.
  - Optional Staff selector (if service supports multiple staff: `"Any Available"` or specific staff card).
- **User Interactions**: Filter services, select a service card, optionally pick staff, click `Continue` (sticky bottom bar on mobile).
- **Navigation**: Step 1 of `/book/:slug`. Advances to `Appointment Form` (or `Date & Time` if service has no extra custom fields).

### 16. Appointment Form
- **Screen Purpose**: Dynamically render the business's customized intake form for the selected service and validate customer inputs.
- **Main Components**:
  - Selected Service summary pill at top (`Change` link).
  - Dynamic Schema-Driven Form Renderer supporting all 17 field types: Short/Long text, Email, Phone, Number, Dropdown, Multi-select chips, Single-select radio, Date, Time, DateTime, File upload dropzone, Image upload with thumbnail preview, Checkbox, Address, Yes/No toggle, Custom Instructions callout.
  - Inline error messages and required indicators.
- **User Interactions**: Fill fields, upload files/images with progress indicator, trigger inline validation on blur/submit, go `Back` or `Continue to Time Selection`.
- **Navigation**: Step 2 of booking flow → Step 3 (`Date & Time Selection`).
- **Important Functionality**: Preserves draft answers if user navigates back to change service/time; validates against field schema rules.

### 17. Date & Time Selection
- **Screen Purpose**: Display real-time, timezone-accurate available appointment slots and prevent double-bookings.
- **Main Components**:
  - Interactive Month/Week Date Picker (unavailable/blocked/holiday dates muted & disabled).
  - Detected Timezone selector (`Asia/Kolkata (IST)` / auto-detected) with instant slot conversion.
  - Available Time Slots grid (Morning / Afternoon / Evening sections) with selected state.
  - Sticky Booking Summary sidebar (Desktop) / bottom sheet (Mobile).
- **User Interactions**: Pick date → skeleton shimmer loads live slots → tap time slot → click `Review & Confirm`.
- **Navigation**: Step 3 of booking flow → Step 4 (`Booking Confirmation` / Review & Confirm).
- **Important Functionality**: Real-time availability calculation respecting service duration, buffers, staff hours, breaks, and max booking limits; transactional slot lock on final submit.

### 18. Booking Confirmation
- **Screen Purpose**: Provide final review before locking the slot (or post-submit confirmation receipt) with clear next steps.
- **Main Components**:
  - Review summary card (Service, Staff, Date & Time in customer timezone, Business Location/Link, Form response summary, Cancellation policy notice).
  - Confirmation Banner (Confirmed vs. Pending Business Approval badge) + Reference ID (`#APT-8492`).
  - Quick Actions: `Add to Google/Apple Calendar (.ics)`, `View My Appointments`, `Book Another`.
- **User Interactions**: Submit booking, download `.ics`, navigate to customer portal.
- **Navigation**: Step 4 of booking flow → links to `My Appointments` or `Booking Landing Page`.
- **Important Functionality**: Handles simultaneous booking race condition gracefully ("That slot was just taken—please pick another time"), dispatches email & in-app notifications.

### 19. My Appointments
- **Screen Purpose**: Self-service customer portal to track upcoming and past bookings, view submitted details, reschedule, or cancel.
- **Main Components**:
  - Tabs: `Upcoming`, `Past`, `Cancelled`.
  - Appointment Cards showing Business Name, Service, Date/Time, Staff, Status Pill, and Action buttons (`Reschedule`, `Cancel`, `View Details`).
  - Reschedule Modal (reuses live Date & Time picker) & Cancel Confirmation Modal (shows cancellation policy cutoff).
- **User Interactions**: Switch tabs, inspect submitted form answers, reschedule slot, cancel booking with optional reason.
- **Navigation**: Customer top/bottom nav → `My Appointments`.
- **Important Functionality**: Enforces customer-only data isolation (sees only their own bookings across businesses) and respects each business's cancellation cutoff window.

### 20. Customer Profile
- **Screen Purpose**: Allow customers to manage their personal contact details, timezone, notification preferences, and account security.
- **Main Components**:
  - Profile form (Avatar, Full Name, Email [verified badge], Phone, Default Timezone, Saved Address).
  - Notification preferences (Email reminders toggle, in-app updates).
  - Password / Security section.
- **User Interactions**: Edit personal fields, save profile, update password.
- **Navigation**: Customer top/bottom nav → `Profile`.

---

## GROUP C: PLATFORM ADMINISTRATOR SCREENS

### 21. Admin Dashboard
- **Screen Purpose**: Give Platform Administrators high-level visibility into SaaS health, tenant growth, booking volume, and system alerts.
- **Main Components**:
  - Global KPI Cards (`Total Businesses`, `Total Users`, `Bookings (30d)`, `Monthly Recurring Revenue`, `AI Tokens Used`).
  - Platform Growth & Booking Volume dual chart + Recent Business Signups list + System Health / Error Rate indicators.
- **User Interactions**: Switch time window, inspect recent signups, click into flagged tenants or alerts.
- **Navigation**: Admin sidebar → `Admin Dashboard`.

### 22. Business Management
- **Screen Purpose**: Manage all registered tenant businesses on the platform.
- **Main Components**:
  - Search & Filter bar (Industry, Plan Tier, Status: Active / Trial / Suspended).
  - Businesses Table (Business Name, Owner Email, Industry, Plan, Bookings Count, Staff Count, Status, Actions).
  - Tenant Detail Slide-over: Usage stats vs. plan limits, audit trail, `Suspend / Activate` toggle.
- **User Interactions**: Filter tenants, inspect usage, suspend/reactivate business, adjust quota overrides.
- **Navigation**: Admin sidebar → `Businesses`.

### 23. User Management
- **Screen Purpose**: Search, audit, and moderate user accounts across all roles (`Business Owner`, `Staff`, `Customer`, `Admin`).
- **Main Components**:
  - Filter by Role, Verification Status, Account Status.
  - Users Table (Name, Email, Role badge, Associated Business, Verified status, Last Login, Actions).
  - Actions: Trigger password reset, verify/unblock user, disable compromised account.
- **User Interactions**: Search user by email/name, filter by role, open user activity drawer, disable/enable account.
- **Navigation**: Admin sidebar → `Users`.

### 24. Subscription Management
- **Screen Purpose**: Configure SaaS subscription tiers, plan limits, and monitor tenant billing statuses.
- **Main Components**:
  - Configurable Plan Cards (`Free`, `Professional`, `Business`) with `Edit Limits` drawer (Max monthly bookings, Max staff, AI generation quota, Custom branding toggle, Monthly/Annual price).
  - Active Subscriptions & Invoices table (Business, Plan, Status: Active/Past Due/Trial, Renewal Date).
- **User Interactions**: Edit plan limits dynamically (no hardcoding), view billing statuses, manually grant/extend trial or upgrade tier.
- **Navigation**: Admin sidebar → `Subscriptions`.

### 25. Platform Analytics
- **Screen Purpose**: Deep-dive cross-platform metrics covering industry adoption, feature usage (Form Builder vs. AI features), churn, and API performance.
- **Main Components**:
  - Date range selector & report export.
  - Industry Distribution chart (Healthcare vs. Salon vs. Fitness, etc.), AI Feature Adoption & Token Cost chart, Funnel Conversion (Landing → Confirmed Booking), API Latency & Error Metrics.
- **User Interactions**: Compare cohorts, filter by industry or plan tier, export CSV summary.
- **Navigation**: Admin sidebar → `Platform Analytics`.
