import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import {
  listBusinessPayments,
  processAppointmentPayment,
} from "@/services/payment.service";

const paySchema = z.object({
  businessSlug: z.string().min(1),
  appointmentId: z.string().min(1),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const payments = await listBusinessPayments(user);
    return NextResponse.json({ payments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = paySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment request" }, { status: 400 });
    }
    const payment = await processAppointmentPayment(
      parsed.data.businessSlug,
      parsed.data.appointmentId
    );
    return NextResponse.json({ payment }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
