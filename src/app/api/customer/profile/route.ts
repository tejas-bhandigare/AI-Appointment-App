import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { customerProfileSchema } from "@/lib/validation";
import { getCustomerProfile, updateCustomerProfile } from "@/services/profile.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const profile = await getCustomerProfile(user);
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
    const parsed = customerProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid customer profile" },
        { status: 400 }
      );
    }
    const profile = await updateCustomerProfile(user, parsed.data);
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}
