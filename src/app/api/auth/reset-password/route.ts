import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/tenant";
import { resetPasswordSchema } from "@/lib/validation";
import { resetPasswordWithToken } from "@/services/auth.service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid reset input" },
        { status: 400 }
      );
    }

    const result = await resetPasswordWithToken(parsed.data.token, parsed.data.password);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
