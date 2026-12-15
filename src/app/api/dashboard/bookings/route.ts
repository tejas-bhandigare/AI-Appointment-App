import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { getBusinessDashboardData } from "@/services/dashboard.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const data = await getBusinessDashboardData(user);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
