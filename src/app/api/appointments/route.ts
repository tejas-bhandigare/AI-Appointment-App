import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { listBusinessAppointments } from "@/services/appointment.service";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const sp = req.nextUrl.searchParams;
    const appointments = await listBusinessAppointments(user, {
      status: sp.get("status") || undefined,
      staffId: sp.get("staffId") || undefined,
      serviceId: sp.get("serviceId") || undefined,
      search: sp.get("search") || undefined,
      startDate: sp.get("startDate") || undefined,
      endDate: sp.get("endDate") || undefined,
    });
    return NextResponse.json({ appointments });
  } catch (err) {
    return handleApiError(err);
  }
}
