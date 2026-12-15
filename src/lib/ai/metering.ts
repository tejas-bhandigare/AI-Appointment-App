import { SubscriptionTier } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuthorizationError } from "@/lib/tenant";

export const AI_MONTHLY_LIMITS: Record<SubscriptionTier, number> = {
  FREE: 25,
  PRO: 250,
  BUSINESS: 2000,
};

const BURST_WINDOW_MS = 60_000;
const MAX_BURST_PER_MINUTE = Number(process.env.AI_RATE_LIMIT_PER_MIN || "20");
const burstLog = new Map<string, number[]>();

export function resetAIRateLimiterForTest() {
  burstLog.clear();
}

export function checkBurstRateLimit(key: string) {
  const now = Date.now();
  const prev = (burstLog.get(key) || []).filter((ts) => now - ts < BURST_WINDOW_MS);
  if (prev.length >= MAX_BURST_PER_MINUTE) {
    throw new AuthorizationError(
      "AI rate limit reached. Please wait a minute before trying again.",
      429
    );
  }
  prev.push(now);
  burstLog.set(key, prev);
}

export async function assertAIQuotaAndCheckRate(
  businessId: string,
  tier: SubscriptionTier,
  rateKey: string
) {
  checkBurstRateLimit(rateKey);

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const usedThisMonth = await prisma.aIUsageLog.count({
    where: {
      businessId,
      status: "SUCCESS",
      createdAt: { gte: monthStart },
    },
  });

  const planConfig = await prisma.planConfig.findUnique({ where: { tier } });
  const limit = planConfig?.aiMonthlyLimit ?? AI_MONTHLY_LIMITS[tier] ?? AI_MONTHLY_LIMITS.FREE;
  if (usedThisMonth >= limit) {
    await prisma.aIUsageLog.create({
      data: {
        businessId,
        featureType: "QUOTA_CHECK",
        provider: "metering",
        promptSummary: "Monthly AI quota exceeded",
        status: "RATE_LIMITED",
      },
    });
    throw new AuthorizationError(
      `Monthly AI usage limit (${limit}) reached for your ${tier} plan.`,
      429
    );
  }

  return { usedThisMonth, monthlyLimit: limit };
}

export async function recordAIUsage(params: {
  businessId: string;
  userId?: string | null;
  featureType:
    | "FORM_GENERATOR"
    | "BOOKING_ASSISTANT"
    | "BUSINESS_INSIGHTS"
    | "RECOMMENDATIONS";
  provider: string;
  promptSummary: string;
  tokensUsed: number;
  latencyMs: number;
  status?: "SUCCESS" | "RATE_LIMITED" | "ERROR";
}) {
  return prisma.aIUsageLog.create({
    data: {
      businessId: params.businessId,
      userId: params.userId ?? null,
      featureType: params.featureType,
      provider: params.provider,
      promptSummary: params.promptSummary.slice(0, 200),
      tokensUsed: params.tokensUsed,
      latencyMs: params.latencyMs,
      status: params.status ?? "SUCCESS",
    },
  });
}

export async function getAIUsageSummary(businessId: string, tier: SubscriptionTier) {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const logs = await prisma.aIUsageLog.findMany({
    where: { businessId, createdAt: { gte: monthStart } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const usedThisMonth = logs.filter((l) => l.status === "SUCCESS").length;
  const totalTokens = logs.reduce((acc, l) => acc + l.tokensUsed, 0);

  const planConfig = await prisma.planConfig.findUnique({ where: { tier } });
  return {
    tier,
    usedThisMonth,
    monthlyLimit: planConfig?.aiMonthlyLimit ?? AI_MONTHLY_LIMITS[tier] ?? AI_MONTHLY_LIMITS.FREE,
    totalTokens,
    recentLogs: logs.slice(0, 10),
  };
}
