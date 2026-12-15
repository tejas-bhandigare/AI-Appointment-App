import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { getAdminOverview } from "@/services/admin.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const overview = await getAdminOverview(user);
    return NextResponse.json(overview);
  } catch (err) {
    return handleApiError(err);
  }
}
