import { SubscriptionTier } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import {
  AuthorizationError,
  requireRoles,
  resolveTenantContext,
} from "@/lib/tenant";
import { recordAuditLog } from "./audit.service";

const DEFAULT_PLANS: Array<{
  tier: SubscriptionTier;
  name: string;
  description: string;
  monthlyPriceCents: number;
  annualPriceCents: number;
  maxMonthlyBookings: number;
  maxStaff: number;
  maxForms: number;
  aiMonthlyLimit: number;
  allowCustomBranding: boolean;
  allowAIFormGen: boolean;
  allowAIAutomation: boolean;
  allowAdvancedAnalytics: boolean;
}> = [
  {
    tier: "FREE",
    name: "Free Starter",
    description: "Limited appointment bookings, basic form builder, and basic dashboard.",
    monthlyPriceCents: 0,
    annualPriceCents: 0,
    maxMonthlyBookings: 50,
    maxStaff: 3,
    maxForms: 5,
    aiMonthlyLimit: 25,
    allowCustomBranding: false,
    allowAIFormGen: false,
    allowAIAutomation: false,
    allowAdvancedAnalytics: false,
  },
  {
    tier: "PRO",
    name: "Professional",
    description: "More appointments, advanced customization, staff management, analytics, and AI form generation.",
    monthlyPriceCents: 2900,
    annualPriceCents: 29000,
    maxMonthlyBookings: 1000,
    maxStaff: 15,
    maxForms: 50,
    aiMonthlyLimit: 250,
    allowCustomBranding: true,
    allowAIFormGen: true,
    allowAIAutomation: false,
    allowAdvancedAnalytics: true,
  },
  {
    tier: "BUSINESS",
    name: "Business Scale",
    description: "Advanced AI features, automation, multiple staff members, advanced reporting, and higher limits.",
    monthlyPriceCents: 7900,
    annualPriceCents: 79000,
    maxMonthlyBookings: 10000,
    maxStaff: 100,
    maxForms: 500,
    aiMonthlyLimit: 2000,
    allowCustomBranding: true,
    allowAIFormGen: true,
    allowAIAutomation: true,
    allowAdvancedAnalytics: true,
  },
];

export async function ensureDefaultPlans() {
  for (const p of DEFAULT_PLANS) {
    await prisma.planConfig.upsert({
      where: { tier: p.tier },
      update: {},
      create: p,
    });
  }
  return prisma.planConfig.findMany({ orderBy: { monthlyPriceCents: "asc" } });
}

export async function listPlans() {
  return ensureDefaultPlans();
}

export async function updatePlanConfig(
  adminUser: AuthenticatedUser,
  tier: SubscriptionTier,
  input: Partial<{
    name: string;
    description: string;
    monthlyPriceCents: number;
    annualPriceCents: number;
    maxMonthlyBookings: number;
    maxStaff: number;
    maxForms: number;
    aiMonthlyLimit: number;
    allowCustomBranding: boolean;
    allowAIFormGen: boolean;
    allowAIAutomation: boolean;
    allowAdvancedAnalytics: boolean;
  }>
) {
  requireRoles(adminUser, ["PLATFORM_ADMIN"]);
  await ensureDefaultPlans();
  const updated = await prisma.planConfig.update({
    where: { tier },
    data: input,
  });

  await recordAuditLog({
    actorUserId: adminUser.id,
    actorEmail: adminUser.email,
    actorRole: adminUser.role,
    action: "PLAN_CONFIG_UPDATED",
    resourceType: "PlanConfig",
    resourceId: updated.id,
    details: { tier, ...input },
  });

  return updated;
}

export async function getPlanForBusiness(businessId: string) {
  await ensureDefaultPlans();
  const business = await prisma.business.findUniqueOrThrow({
    where: { id: businessId },
    select: { subscriptionTier: true },
  });
  return prisma.planConfig.findUniqueOrThrow({
    where: { tier: business.subscriptionTier },
  });
}

export async function assertWithinPlanLimit(
  businessId: string,
  metric: "BOOKINGS" | "STAFF" | "FORMS"
) {
  const plan = await getPlanForBusiness(businessId);

  if (metric === "BOOKINGS") {
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const count = await prisma.appointment.count({
      where: { businessId, createdAt: { gte: monthStart } },
    });
    if (count >= plan.maxMonthlyBookings) {
      throw new AuthorizationError(
        `Monthly booking limit (${plan.maxMonthlyBookings}) reached for ${plan.name}. Upgrade your plan to continue.`,
        403
      );
    }
  } else if (metric === "STAFF") {
    const count = await prisma.staffProfile.count({
      where: { businessId, inviteStatus: { not: "DISABLED" } },
    });
    if (count >= plan.maxStaff) {
      throw new AuthorizationError(
        `Staff seat limit (${plan.maxStaff}) reached for ${plan.name}. Upgrade your plan to add more staff.`,
        403
      );
    }
  } else if (metric === "FORMS") {
    const count = await prisma.appointmentForm.count({ where: { businessId } });
    if (count >= plan.maxForms) {
      throw new AuthorizationError(
        `Custom form limit (${plan.maxForms}) reached for ${plan.name}. Upgrade your plan to create more forms.`,
        403
      );
    }
  }
}

export async function getBusinessPlanUsage(user: AuthenticatedUser) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);
  const plans = await ensureDefaultPlans();

  const business = await prisma.business.findUniqueOrThrow({
    where: { id: tenant.businessId },
    include: { subscription: true },
  });

  const currentPlan =
    plans.find((p) => p.tier === business.subscriptionTier) || plans[0];

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const [bookingsThisMonth, staffCount, formsCount, aiCallsThisMonth] =
    await Promise.all([
      prisma.appointment.count({
        where: { businessId: tenant.businessId, createdAt: { gte: monthStart } },
      }),
      prisma.staffProfile.count({
        where: { businessId: tenant.businessId, inviteStatus: { not: "DISABLED" } },
      }),
      prisma.appointmentForm.count({ where: { businessId: tenant.businessId } }),
      prisma.aIUsageLog.count({
        where: {
          businessId: tenant.businessId,
          status: "SUCCESS",
          createdAt: { gte: monthStart },
        },
      }),
    ]);

  return {
    currentPlan,
    subscription: business.subscription,
    plans,
    usage: {
      bookingsThisMonth,
      staffCount,
      formsCount,
      aiCallsThisMonth,
    },
  };
}
