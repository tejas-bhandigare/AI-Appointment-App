import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { adminToggleUserActive } from "@/services/admin.service";

const schema = z.object({
  isActive: z.boolean(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { userId } = await context.params;
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    const updated = await adminToggleUserActive(user, userId, parsed.data.isActive);
    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
