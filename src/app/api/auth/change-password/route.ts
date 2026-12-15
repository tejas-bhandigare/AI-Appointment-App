import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { changePasswordSchema } from "@/lib/validation";
import { changeUserPassword } from "@/services/auth.service";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);

    const body = await req.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid password format" },
        { status: 400 }
      );
    }

    const result = await changeUserPassword(
      user.id,
      parsed.data.currentPassword,
      parsed.data.newPassword
    );
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
