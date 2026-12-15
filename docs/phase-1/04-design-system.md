# Phase 1 — Design System ("Clarity SaaS")

## 1. Visual Direction
- **Aesthetic**: Modern minimal B2B/B2C SaaS (inspired by Linear, Cal.com, and Stripe). Clean whitespace, crisp 1px borders, subtle elevation, high-contrast typography, and calm Indigo/Emerald accents.
- **Themes**: Light mode default for universal readability across public booking pages and back-office dashboards; dark-mode-ready semantic CSS variables.

---

## 2. Color Tokens
| Token | Hex | Usage |
|---|---|---|
| `--bg-canvas` | `#F8FAFC` | App shell background (Slate 50) |
| `--bg-surface` | `#FFFFFF` | Cards, tables, modals, form canvas |
| `--bg-subtle` | `#F1F5F9` | Hover rows, input fills, secondary chips |
| `--border-default` | `#E2E8F0` | 1px card/table/input borders |
| `--border-strong` | `#CBD5E1` | Focus/active dividers |
| `--text-primary` | `#0F172A` | Headings, primary data values |
| `--text-secondary` | `#475569` | Body copy, table cells, descriptions |
| `--text-muted` | `#94A3B8` | Placeholders, timestamps, helper text |
| `--primary` | `#4F46E5` | Primary CTA, active nav, selected slots (Indigo 600) |
| `--primary-hover` | `#4338CA` | Primary button hover |
| `--primary-soft` | `#EEF2FF` | Active pill background, subtle highlight |
| `--ai-accent` | `#7C3AED` | AI Assistant badge, AI generate sparkle actions |
| `--success` | `#10B981` | Confirmed, active, positive delta |
| `--warning` | `#F59E0B` | Pending confirmation, trial expiring |
| `--danger` | `#EF4444` | Cancelled, no-show, destructive actions |

---

## 3. Typography
- **Font Family**: `Inter` (UI & Body), `JetBrains Mono` (Booking IDs, Slugs, API/Time values).
- **Scale**:
  - `H1 / Page Title`: `24px` (`1.5rem`), Weight `700`, Line-height `1.25`, Tracking `-0.02em`
  - `H2 / Section Title`: `18px` (`1.125rem`), Weight `600`, Line-height `1.35`
  - `H3 / Card Header`: `15px` (`0.9375rem`), Weight `600`, Line-height `1.4`
  - `Body`: `14px` (`0.875rem`), Weight `400/500`, Line-height `1.5`
  - `Caption / Label`: `12px` (`0.75rem`), Weight `500`, Line-height `1.4`
  - `Tabular Numerals`: Enabled (`font-variant-numeric: tabular-nums`) for all KPIs, prices, times, and tables.

---

## 4. Spacing, Radius & Elevation
- **Spacing Scale**: `4px` base unit (`4, 8, 12, 16, 20, 24, 32, 48`).
- **Border Radius**:
  - Inputs / Buttons / Badges: `8px` (`rounded-lg`)
  - Cards / Panels / Dropdowns: `12px` (`rounded-xl`)
  - Modals / Drawers / Onboarding Cards: `16px` (`rounded-2xl`)
  - Pills / Avatars / Status Dots: `9999px` (`rounded-full`)
- **Elevation**:
  - Cards: `0 1px 2px rgba(15, 23, 42, 0.04)` + `1px solid #E2E8F0`
  - Popovers / Sticky Bars: `0 8px 24px -4px rgba(15, 23, 42, 0.08)`
  - Modals / Slide-over Drawers: `0 20px 40px -12px rgba(15, 23, 42, 0.16)`

---

## 5. Core Reusable Component Patterns
1. **Navigation Shell**:
   - *Desktop (`>=1024px`)*: Fixed `248px` left sidebar (collapsible to `72px`), `64px` sticky top bar (global search, quick "+ New", notification bell, user menu).
   - *Mobile (`<768px`)*: Compact `56px` top header + slide-over navigation drawer + sticky bottom action bar on booking steps.
2. **KPI Metric Card**: Label, tabular primary metric, % delta pill vs. prior period, subtle sparkline or icon chip.
3. **Data Table / Responsive Card List**: Desktop renders sortable columns with row hover actions; Mobile (`<640px`) collapses rows into stacked summary cards.
4. **Status Badges**: Semantic soft pills (`Confirmed`, `Pending`, `Completed`, `Cancelled`, `No-Show`, `Published`, `Draft`).
5. **Empty States**: Centered illustration/icon, clear 1-line explanation, primary CTA (e.g., *"No services yet — Create your first service"*).
6. **Loading States**: Layout-matched shimmer skeletons for KPIs, tables, and calendar grids (no jarring full-page spinners).

---

## 6. Responsive Breakpoints
- **Mobile**: `360px – 639px` (1-column stack, bottom sheets, horizontal scrollable tabs)
- **Tablet**: `640px – 1023px` (2-column grids, collapsible sidebar drawer)
- **Desktop**: `>= 1024px` (persistent sidebar, 3-pane Form Builder, multi-column analytics)
