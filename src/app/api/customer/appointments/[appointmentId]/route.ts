import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { customerManageOwnAppointment } from "@/services/appointment.service";

const schema = z.object({
  action: z.enum(["CANCEL", "RESCHEDULE"]),
  reason: z.string().max(400).optional(),
  newStartUtc: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ appointmentId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { appointmentId } = await context.params;
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }
    const appointment = await customerManageOwnAppointment(
      user,
      appointmentId,
      parsed.data
    );
    return NextResponse.json({ appointment });
  } catch (err) {
    return handleApiError(err);
  }
}
