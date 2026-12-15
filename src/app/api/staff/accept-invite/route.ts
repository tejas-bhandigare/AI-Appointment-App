import { NextRequest, NextResponse } from "next/server";
import { attachSessionCookie } from "@/lib/auth";
import { handleApiError } from "@/lib/tenant";
import { acceptStaffInviteSchema } from "@/lib/validation";
import { acceptStaffInvite } from "@/services/staff.service";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = acceptStaffInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid invite submission" },
        { status: 400 }
      );
    }

    const result = await acceptStaffInvite(parsed.data);
    const res = NextResponse.json({
      accepted: result.accepted,
      redirectTo: result.redirectTo,
    });
    attachSessionCookie(res, result.sessionToken);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
