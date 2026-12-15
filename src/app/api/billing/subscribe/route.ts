import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { getBusinessPlanUsage } from "@/services/subscription.service";
import { subscribeBusinessToPlan } from "@/services/payment.service";

const schema = z.object({
  tier: z.enum(["FREE", "PRO", "BUSINESS"]),
  billingCycle: z.enum(["MONTHLY", "ANNUAL"]).default("MONTHLY"),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const data = await getBusinessPlanUsage(user);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subscription selection" }, { status: 400 });
    }
    const result = await subscribeBusinessToPlan(
      user,
      parsed.data.tier,
      parsed.data.billingCycle
    );
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
