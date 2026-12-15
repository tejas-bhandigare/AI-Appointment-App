import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/tenant";
import { getRealTimeAvailableSlots } from "@/services/availability.service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ businessSlug: string }> }
) {
  try {
    const { businessSlug } = await context.params;
    const sp = req.nextUrl.searchParams;
    const serviceId = sp.get("serviceId");
    const dateStr = sp.get("date");
    const staffId = sp.get("staffId") || null;
    const customerTimezone = sp.get("tz") || undefined;
    const excludeAppointmentId = sp.get("excludeId") || undefined;

    if (!serviceId || !dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return NextResponse.json(
        { error: "serviceId and valid date (YYYY-MM-DD) are required" },
        { status: 400 }
      );
    }

    const result = await getRealTimeAvailableSlots({
      businessSlug,
      serviceId,
      dateStr,
      staffId,
      customerTimezone,
      excludeAppointmentId,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
