import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { refundPaymentTransaction } from "@/services/payment.service";

const schema = z.object({
  amountCents: z.number().int().positive().optional(),
  reason: z.string().trim().max(300).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ paymentId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { paymentId } = await context.params;
    const body = await req.json().catch(() => ({}));
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid refund payload" }, { status: 400 });
    }
    const payment = await refundPaymentTransaction(
      user,
      paymentId,
      parsed.data.amountCents,
      parsed.data.reason
    );
    return NextResponse.json({ payment });
  } catch (err) {
    return handleApiError(err);
  }
}
