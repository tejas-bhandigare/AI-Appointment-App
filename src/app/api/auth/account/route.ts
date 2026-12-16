import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { verifyPassword } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { recordAuditLog } from "@/services/audit.service";

const deleteAccountSchema = z.object({
  password: z.string().min(1, "Password is required"),
  confirmation: z.literal("DELETE", {
    errorMap: () => ({ message: 'Type "DELETE" to confirm account removal' }),
  }),
});

export async function DELETE(req: NextRequest) {
  try {
    const sessionUser = await getSessionUser();
    requireAuthenticated(sessionUser);

    if (sessionUser.role === "PLATFORM_ADMIN") {
      return NextResponse.json(
        { error: "Platform administrator accounts cannot be self-deleted here." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = deleteAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid confirmation request" },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, email: true, role: true, passwordHash: true },
    });
    if (!dbUser || !verifyPassword(parsed.data.password, dbUser.passwordHash)) {
      return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
    }

    await recordAuditLog({
      businessId: null,
      actorUserId: dbUser.id,
      actorEmail: dbUser.email,
      actorRole: dbUser.role,
      action: "ACCOUNT_DELETED",
      resourceType: "User",
      resourceId: dbUser.id,
      ipAddress: req.headers.get("x-forwarded-for") || "self-service",
    });

    await prisma.$transaction(async (tx) => {
      await tx.customerBusinessProfile.deleteMany({
        where: { userId: dbUser.id },
      });
      await tx.user.delete({
        where: { id: dbUser.id },
      });
    });

    const res = NextResponse.json({
      message: "Your account and associated personal data have been permanently deleted.",
    });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
