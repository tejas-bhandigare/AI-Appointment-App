import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie } from "@/lib/auth";
import { enforceApiRateLimit } from "@/lib/security";
import { handleApiError } from "@/lib/tenant";
import { loginSchema } from "@/lib/validation";
import { recordAuditLog } from "@/services/audit.service";
import { loginUser } from "@/services/auth.service";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local-login";
    enforceApiRateLimit("auth-login", ip, 30);

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const result = await loginUser(parsed.data);
    await recordAuditLog({
      actorUserId: result.user.id,
      actorEmail: result.user.email,
      actorRole: result.user.role,
      action: "AUTH_LOGIN",
      resourceType: "User",
      resourceId: result.user.id,
      ipAddress: ip,
    });

    const res = NextResponse.json({
      user: result.user,
      redirectTo: result.redirectTo,
    });
    attachSessionCookie(res, result.sessionToken);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
