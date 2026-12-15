import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { getCustomerBookings } from "@/services/dashboard.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const bookings = await getCustomerBookings(user);
    return NextResponse.json({ bookings });
  } catch (err) {
    return handleApiError(err);
  }
}
