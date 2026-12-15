import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { serviceConfigSchema } from "@/lib/phase3-validation";
import { deleteService, updateService } from "@/services/service-config.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ serviceId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { serviceId } = await context.params;
    const body = await req.json();
    const parsed = serviceConfigSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid service update" },
        { status: 400 }
      );
    }
    const service = await updateService(user, serviceId, parsed.data);
    return NextResponse.json({ service });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ serviceId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { serviceId } = await context.params;
    const result = await deleteService(user, serviceId);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
