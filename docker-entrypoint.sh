#!/bin/sh
set -e

if [ -z "$APP_URL" ] && [ -n "$RENDER_EXTERNAL_URL" ]; then
  export APP_URL="$RENDER_EXTERNAL_URL"
fi

case "$DATABASE_URL" in
  postgres://*|postgresql://*)
    echo "[SlotCraft] Configuring Prisma for PostgreSQL..."
    sed -i 's/provider = "sqlite"/provider = "postgresql"/' prisma/schema.prisma
    npx prisma generate
    ;;
esac

echo "[SlotCraft] Pushing database schema..."
npx prisma db push

echo "[SlotCraft] Checking if initial seed is needed..."
USER_COUNT=$(node -e 'const { PrismaClient } = require("@prisma/client"); const p = new PrismaClient(); p.user.count().then(c => { console.log(c); return p.$disconnect(); }).catch(() => { console.log(0); process.exit(0); });')
if [ "$USER_COUNT" = "0" ]; then
  echo "[SlotCraft] Seeding initial demo data..."
  npx tsx prisma/seed.ts
fi

PORT_TO_USE="${PORT:-3000}"
echo "[SlotCraft] Starting production server on port $PORT_TO_USE..."
exec npx next start -H 0.0.0.0 -p "$PORT_TO_USE"
