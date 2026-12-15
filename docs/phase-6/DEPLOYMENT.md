# SlotCraft AI — Production Deployment & Operations Guide

## 1. Environment Variables
Copy `.env.example` to `.env` (or inject via secret manager):
- `DATABASE_URL`: Managed PostgreSQL connection string (`postgresql://...`)
- `AUTH_SECRET`: Strong random 32–64 byte hex secret for JWT signing
- `APP_URL`: Public HTTPS origin (e.g. `https://app.slotcraft.ai`)
- `AI_PROVIDER`: `"local"` or `"gemini"` (with `GEMINI_API_KEY`)
- `PAYMENT_PROVIDER`: `"sandbox"` or `"stripe"` (with `STRIPE_SECRET_KEY`)

## 2. Containerized Production Deployment
Included: [Dockerfile](file:///c:/Users/Tejash%20Bhandigare/Desktop/AI%20Appointment%20app/Dockerfile) and [docker-compose.yml](file:///c:/Users/Tejash%20Bhandigare/Desktop/AI%20Appointment%20app/docker-compose.yml).
1. Update `prisma/schema.prisma` provider to `"postgresql"`.
2. Build and launch stack: `docker compose up -d --build`.
3. Apply schema: `docker compose exec web npx prisma db push`.
4. Seed default plans/admin: `docker compose exec web npm run db:seed`.

## 3. Domain, SSL & Reverse Proxy
- Point your domain (`A`/`CNAME` record) to the load balancer / host IP.
- Terminate TLS 1.2/1.3 using Cloudflare, AWS ALB, Nginx, or Caddy forwarding to port `3000`.
- `src/middleware.ts` automatically emits `Strict-Transport-Security` when `NODE_ENV=production`.

## 4. Monitoring, Error Logging & Backups
- **Health Probe**: Poll `GET /api/health` (returns HTTP `200` with `dbLatencyMs` and `uptimeSeconds`, or `503` if DB is unreachable).
- **Audit & Error Logging**: Security & billing events persist in `AuditLog`; unhandled API exceptions log via `[API_ERROR]` structured console hooks ready for Datadog/Sentry/CloudWatch forwarding.
- **Database Backup & Recovery**:
  - *Self-Service Tenant Export*: Owners can download full tenant JSON snapshots via `GET /api/backup` (Settings → Data Backup).
  - *PostgreSQL Automated Nightly Backups*: Schedule `pg_dump -Fc $DATABASE_URL > backup_$(date +%F).dump` to encrypted S3/R2 storage with 30-day retention; restore with `pg_restore -d $DATABASE_URL backup.dump`.
