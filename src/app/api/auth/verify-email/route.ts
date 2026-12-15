import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { verifyEmailSchema } from "@/lib/validation";
import { resendVerificationEmail, verifyEmailToken } from "@/services/auth.service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body?.action === "resend") {
      const user = await getSessionUser();
      requireAuthenticated(user);
      const result = await resendVerificationEmail(user.id);
      return NextResponse.json(result);
    }

    const parsed = verifyEmailSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid token" },
        { status: 400 }
      );
    }

    const result = await verifyEmailToken(parsed.data.token);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
