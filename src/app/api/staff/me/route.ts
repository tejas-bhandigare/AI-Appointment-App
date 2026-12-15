import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { updateStaffSelfProfileSchema } from "@/lib/validation";
import { getStaffSelfProfile, updateStaffSelfProfile } from "@/services/staff.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const profile = await getStaffSelfProfile(user);
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = updateStaffSelfProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid staff profile" },
        { status: 400 }
      );
    }
    const profile = await updateStaffSelfProfile(user, parsed.data);
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}
