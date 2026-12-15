import { NextRequest, NextResponse } from "next/server";
import { SubscriptionTier } from "@prisma/client";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { updatePlanConfig } from "@/services/subscription.service";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(2).max(300).optional(),
  monthlyPriceCents: z.number().int().min(0).optional(),
  annualPriceCents: z.number().int().min(0).optional(),
  maxMonthlyBookings: z.number().int().min(1).optional(),
  maxStaff: z.number().int().min(1).optional(),
  maxForms: z.number().int().min(1).optional(),
  aiMonthlyLimit: z.number().int().min(0).optional(),
  allowCustomBranding: z.boolean().optional(),
  allowAIFormGen: z.boolean().optional(),
  allowAIAutomation: z.boolean().optional(),
  allowAdvancedAnalytics: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ tier: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { tier } = await context.params;
    if (!["FREE", "PRO", "BUSINESS"].includes(tier)) {
      return NextResponse.json({ error: "Invalid plan tier" }, { status: 400 });
    }
    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid plan parameters" }, { status: 400 });
    }
    const plan = await updatePlanConfig(
      user,
      tier as SubscriptionTier,
      parsed.data
    );
    return NextResponse.json({ plan });
  } catch (err) {
    return handleApiError(err);
  }
}
