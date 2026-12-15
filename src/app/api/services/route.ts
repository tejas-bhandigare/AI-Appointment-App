import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { serviceConfigSchema } from "@/lib/phase3-validation";
import { createService, listBusinessServices } from "@/services/service-config.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const services = await listBusinessServices(user);
    return NextResponse.json({ services });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = serviceConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid service configuration" },
        { status: 400 }
      );
    }
    const service = await createService(user, parsed.data);
    return NextResponse.json({ service }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
