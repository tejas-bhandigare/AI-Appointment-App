import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { inviteStaffSchema } from "@/lib/validation";
import { inviteStaffMember, listBusinessStaff } from "@/services/staff.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const staff = await listBusinessStaff(user);
    return NextResponse.json({ staff });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = inviteStaffSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid staff invite data" },
        { status: 400 }
      );
    }
    const result = await inviteStaffMember(user, parsed.data);
    return NextResponse.json({ staff: result.staff, invited: true }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
