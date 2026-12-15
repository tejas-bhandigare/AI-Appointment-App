import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Local/Dev Outbox viewer so users can click email verification / reset / invite links
 * without requiring an external SMTP server. Scoped strictly to authenticated user or email query in dev.
 */
export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ emails: [] });
  }

  const user = await getSessionUser();
  const emailParam = req.nextUrl.searchParams.get("email")?.toLowerCase();

  // Owners can also view invites sent from their dev session; otherwise show user's own emails
  const targetEmail = user?.email || emailParam;
  if (!targetEmail && user?.role !== "PLATFORM_ADMIN") {
    return NextResponse.json({ emails: [] });
  }

  const emails = await prisma.outboxEmail.findMany({
    where:
      user?.role === "PLATFORM_ADMIN"
        ? undefined
        : targetEmail
        ? { toEmail: targetEmail }
        : undefined,
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return NextResponse.json({ emails });
}
