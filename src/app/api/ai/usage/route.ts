import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated, requireRoles, resolveTenantContext } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { getAIUsageSummary } from "@/lib/ai/metering";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    requireRoles(user, ["BUSINESS_OWNER"]);
    const tenant = resolveTenantContext(user);
    const business = await prisma.business.findUniqueOrThrow({
      where: { id: tenant.businessId },
      select: { subscriptionTier: true },
    });
    const usage = await getAIUsageSummary(tenant.businessId, business.subscriptionTier);
    return NextResponse.json({ usage });
  } catch (err) {
    return handleApiError(err);
  }
}
