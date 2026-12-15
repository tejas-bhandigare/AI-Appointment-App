import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie } from "@/lib/auth";
import { handleApiError } from "@/lib/tenant";
import { registerSchema } from "@/lib/validation";
import { registerUser } from "@/services/auth.service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const result = await registerUser(parsed.data);
    const res = NextResponse.json(
      {
        user: result.user,
        redirectTo: result.redirectTo,
        verificationSent: true,
      },
      { status: 201 }
    );
    attachSessionCookie(res, result.sessionToken);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
