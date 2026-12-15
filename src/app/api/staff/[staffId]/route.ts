import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { updateStaffPermissionsSchema } from "@/lib/validation";
import { updateStaffMember } from "@/services/staff.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ staffId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { staffId } = await context.params;
    const body = await req.json();
    const parsed = updateStaffPermissionsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid staff update" },
        { status: 400 }
      );
    }
    const staff = await updateStaffMember(user, staffId, parsed.data);
    return NextResponse.json({ staff });
  } catch (err) {
    return handleApiError(err);
  }
}
