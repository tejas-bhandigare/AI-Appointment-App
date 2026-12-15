import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError } from "@/lib/tenant";
import { createPublicAppointment } from "@/services/appointment.service";

const bookSchema = z.object({
  serviceId: z.string().min(1),
  staffId: z.string().optional().nullable(),
  startUtc: z.string().min(10),
  customerName: z.string().trim().min(2).max(100),
  customerEmail: z.string().trim().email().toLowerCase(),
  customerPhone: z.string().trim().max(30).optional().nullable(),
  customerTimezone: z.string().trim().min(2).max(60).default("UTC"),
  responses: z.record(z.unknown()).default({}),
  uploadedFiles: z
    .array(
      z.object({
        fieldId: z.string(),
        name: z.string(),
        url: z.string(),
        mimeType: z.string(),
        sizeBytes: z.number(),
      })
    )
    .optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ businessSlug: string }> }
) {
  try {
    const { businessSlug } = await context.params;
    const body = await req.json();
    const parsed = bookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid booking request" },
        { status: 400 }
      );
    }

    const user = await getSessionUser();
    const result = await createPublicAppointment(businessSlug, parsed.data, user);

    if (!result.ok) {
      return NextResponse.json(
        {
          error: "Please fix the highlighted form fields",
          fieldErrors: result.fieldErrors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { booked: true, appointment: result.appointment },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
