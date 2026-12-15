import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { listCustomerOwnAppointments } from "@/services/appointment.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const appointments = await listCustomerOwnAppointments(user);
    return NextResponse.json({ appointments });
  } catch (err) {
    return handleApiError(err);
  }
}
