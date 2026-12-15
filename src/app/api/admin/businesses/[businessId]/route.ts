import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { adminUpdateBusiness } from "@/services/admin.service";

const schema = z.object({
  status: z.enum(["ACTIVE", "TRIAL", "SUSPENDED"]).optional(),
  subscriptionTier: z.enum(["FREE", "PRO", "BUSINESS"]).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ businessId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { businessId } = await context.params;
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }
    const business = await adminUpdateBusiness(user, businessId, parsed.data);
    return NextResponse.json({ business });
  } catch (err) {
    return handleApiError(err);
  }
}
