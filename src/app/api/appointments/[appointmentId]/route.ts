import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { updateBusinessAppointment } from "@/services/appointment.service";

const patchSchema = z.object({
  action: z.enum([
    "ACCEPT",
    "REJECT",
    "COMPLETE",
    "NO_SHOW",
    "CANCEL",
    "RESCHEDULE",
    "NOTES",
  ]),
  internalNotes: z.string().max(2000).optional(),
  reason: z.string().max(400).optional(),
  newStartUtc: z.string().optional(),
  newStaffId: z.string().nullable().optional(),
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
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid appointment update" },
        { status: 400 }
      );
    }

    const appointment = await updateBusinessAppointment(
      user,
      appointmentId,
      parsed.data
    );
    return NextResponse.json({ appointment });
  } catch (err) {
    return handleApiError(err);
  }
}
