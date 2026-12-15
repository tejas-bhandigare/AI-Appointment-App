import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/tenant";
import { forgotPasswordSchema } from "@/lib/validation";
import { requestPasswordReset } from "@/services/auth.service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email" },
        { status: 400 }
      );
    }

    await requestPasswordReset(parsed.data.email);
    return NextResponse.json({
      message: "If an account exists for that email, a password reset link has been sent.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
