import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import {
  listUserNotifications,
  markNotificationRead,
  sendDueAppointmentReminders,
} from "@/services/notification.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const notifications = await listUserNotifications(user.id, user.email);
    return NextResponse.json({ notifications });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "Notification id required" }, { status: 400 });
    }
    const updated = await markNotificationRead(user.id, user.email, id);
    return NextResponse.json({ notification: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    if (user.role !== "BUSINESS_OWNER" && user.role !== "PLATFORM_ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const result = await sendDueAppointmentReminders(24);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
