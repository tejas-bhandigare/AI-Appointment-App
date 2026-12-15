import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import {
  assertAIQuotaAndCheckRate,
  getAIUsageSummary,
  recordAIUsage,
} from "@/lib/ai/metering";
import {
  BusinessMetricsSnapshot,
  getAIProvider,
} from "@/lib/ai/provider";
import { parseSchemaJson } from "@/lib/form-schema";
import { AuthorizationError, requireRoles, resolveTenantContext } from "@/lib/tenant";
import { getDateStringInTz } from "@/lib/timezone";
import { getRealTimeAvailableSlots } from "./availability.service";
import { createForm } from "./form.service";
import { sendDueAppointmentReminders } from "./notification.service";
import { sendTransactionalEmail } from "@/lib/email";

export async function generateAIFormDraft(
  user: AuthenticatedUser,
  input: { prompt: string; saveAsDraft?: boolean }
) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);
  const business = await prisma.business.findUniqueOrThrow({
    where: { id: tenant.businessId },
  });

  await assertAIQuotaAndCheckRate(
    business.id,
    business.subscriptionTier,
    `owner:${user.id}`
  );

  const started = Date.now();
  const provider = getAIProvider();
  const generated = await provider.generateForm(input.prompt, business.industry);
  const latencyMs = Date.now() - started;

  await recordAIUsage({
    businessId: business.id,
    userId: user.id,
    featureType: "FORM_GENERATOR",
    provider: generated.provider,
    promptSummary: input.prompt,
    tokensUsed: generated.tokensUsed,
    latencyMs,
  });

  let createdForm = null;
  if (input.saveAsDraft) {
    // Strictly saved as UNPUBLISHED draft — never auto-published without owner approval
    createdForm = await createForm(user, {
      title: generated.title,
      description: generated.description,
      fields: generated.fields,
    });
  }

  return {
    draft: generated,
    savedForm: createdForm,
    requiresOwnerApproval: true,
  };
}

export async function queryBookingAssistant(params: {
  businessSlug: string;
  question: string;
  customerTimezone?: string;
  dateStr?: string;
  rateKey: string;
}) {
  const business = await prisma.business.findUnique({
    where: { slug: params.businessSlug },
    include: {
      services: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!business || business.status === "SUSPENDED") {
    throw new AuthorizationError("Business not found", 404);
  }

  await assertAIQuotaAndCheckRate(
    business.id,
    business.subscriptionTier,
    `pub:${business.id}:${params.rateKey}`
  );

  const custTz = params.customerTimezone || business.timezone || "UTC";
  const datesToCheck: string[] = [];
  if (params.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(params.dateStr)) {
    datesToCheck.push(params.dateStr);
  } else {
    for (let offset = 1; offset <= 3; offset++) {
      const d = new Date(Date.now() + offset * 24 * 60 * 60 * 1000);
      datesToCheck.push(getDateStringInTz(d, business.timezone || "UTC"));
    }
  }

  // Gather strictly REAL available slots from the availability engine
  const realSlotsPreview: Array<{
    dateStr: string;
    startUtc: string;
    customerTimeLabel: string;
    staffName: string;
    serviceId: string;
    serviceName: string;
  }> = [];

  for (const svc of business.services.slice(0, 3)) {
    for (const dateStr of datesToCheck) {
      const avail = await getRealTimeAvailableSlots({
        businessSlug: business.slug,
        serviceId: svc.id,
        dateStr,
        customerTimezone: custTz,
      });
      for (const sl of avail.slots.slice(0, 2)) {
        realSlotsPreview.push({
          dateStr,
          startUtc: sl.startUtc,
          customerTimeLabel: sl.customerTimeLabel,
          staffName: sl.staffName,
          serviceId: svc.id,
          serviceName: svc.name,
        });
      }
      if (realSlotsPreview.length >= 6) break;
    }
    if (realSlotsPreview.length >= 6) break;
  }

  const started = Date.now();
  const provider = getAIProvider();
  const result = await provider.answerBookingQuery({
    businessName: business.name,
    industry: business.industry,
    timezone: business.timezone,
    question: params.question,
    services: business.services,
    realSlotsPreview,
  });

  await recordAIUsage({
    businessId: business.id,
    featureType: "BOOKING_ASSISTANT",
    provider: result.provider,
    promptSummary: params.question,
    tokensUsed: result.tokensUsed,
    latencyMs: Date.now() - started,
  });

  return result;
}

export async function buildBusinessMetricsSnapshot(
  businessId: string
): Promise<BusinessMetricsSnapshot> {
  const business = await prisma.business.findUniqueOrThrow({
    where: { id: businessId },
    select: { name: true, currency: true },
  });

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);

  const appointments = await prisma.appointment.findMany({
    where: { businessId },
    include: {
      service: { select: { name: true, priceCents: true } },
    },
  });

  const thisMonth = appointments.filter((a) => a.createdAt >= monthStart || a.startUtc >= monthStart);

  const serviceCounts = new Map<string, number>();
  const dayCounts = new Map<string, number>();
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  let estRevenue = 0;

  for (const a of appointments) {
    if (a.status !== "CANCELLED" && a.status !== "REJECTED") {
      serviceCounts.set(a.service.name, (serviceCounts.get(a.service.name) || 0) + 1);
      const dayName = dayNames[a.startUtc.getUTCDay()];
      dayCounts.set(dayName, (dayCounts.get(dayName) || 0) + 1);
      if (a.createdAt >= monthStart || a.startUtc >= monthStart) {
        estRevenue += a.service.priceCents;
      }
    }
  }

  let mostPopularService: { name: string; count: number } | null = null;
  for (const [name, count] of serviceCounts.entries()) {
    if (!mostPopularService || count > mostPopularService.count) {
      mostPopularService = { name, count };
    }
  }

  const busiestDays = Array.from(dayCounts.entries())
    .map(([day, count]) => ({ day, count }))
    .sort((a, b) => b.count - a.count);

  return {
    businessName: business.name,
    totalAppointmentsThisMonth: thisMonth.length,
    totalAppointmentsAllTime: appointments.length,
    pendingCount: appointments.filter((a) => a.status === "PENDING").length,
    confirmedCount: appointments.filter((a) => a.status === "CONFIRMED").length,
    completedCount: appointments.filter((a) => a.status === "COMPLETED").length,
    cancelledCount: appointments.filter((a) => a.status === "CANCELLED").length,
    noShowCount: appointments.filter((a) => a.status === "NO_SHOW").length,
    mostPopularService,
    busiestDays,
    estimatedMonthlyRevenueCents: estRevenue,
    currency: business.currency,
  };
}

export async function queryBusinessInsights(
  user: AuthenticatedUser,
  question: string
) {
  const tenant = resolveTenantContext(user);
  if (!tenant.isOwner && !tenant.permissions.canViewAllAppointments) {
    throw new AuthorizationError(
      "You are not authorized to access business-wide AI insights",
      403
    );
  }

  const business = await prisma.business.findUniqueOrThrow({
    where: { id: tenant.businessId },
  });

  await assertAIQuotaAndCheckRate(
    business.id,
    business.subscriptionTier,
    `insights:${user.id}`
  );

  const snapshot = await buildBusinessMetricsSnapshot(business.id);
  const started = Date.now();
  const provider = getAIProvider();
  const result = await provider.answerBusinessInsights(question, snapshot);

  await recordAIUsage({
    businessId: business.id,
    userId: user.id,
    featureType: "BUSINESS_INSIGHTS",
    provider: result.provider,
    promptSummary: question,
    tokensUsed: result.tokensUsed,
    latencyMs: Date.now() - started,
  });

  return { ...result, snapshot };
}

export async function getAIRecommendations(user: AuthenticatedUser) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);

  const [snapshot, services, forms, schedules] = await Promise.all([
    buildBusinessMetricsSnapshot(tenant.businessId),
    prisma.service.findMany({ where: { businessId: tenant.businessId } }),
    prisma.appointmentForm.findMany({ where: { businessId: tenant.businessId } }),
    prisma.availabilitySchedule.findMany({
      where: { businessId: tenant.businessId, staffId: null },
    }),
  ]);

  const recommendations: Array<{
    id: string;
    category:
      | "Availability"
      | "Unused Slots"
      | "Popular Services"
      | "Form Completion"
      | "Booking Trends";
    title: string;
    detail: string;
    priority: "high" | "medium" | "low";
  }> = [];

  if (snapshot.mostPopularService) {
    recommendations.push({
      id: "rec-popular",
      category: "Popular Services",
      title: `Promote "${snapshot.mostPopularService.name}"`,
      detail: `This is your top-booked service (${snapshot.mostPopularService.count} bookings). Feature it first on your public booking page.`,
      priority: "medium",
    });
  }

  const quietDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].filter(
    (d) => !snapshot.busiestDays.some((b) => b.day === d && b.count > 0)
  );
  if (quietDays.length > 0) {
    recommendations.push({
      id: "rec-unused",
      category: "Unused Slots",
      title: `Fill open capacity on ${quietDays.slice(0, 2).join(" & ")}`,
      detail: `Zero active bookings detected on ${quietDays.join(", ")}. Consider sharing your booking link or offering off-peak slots.`,
      priority: "high",
    });
  }

  const complexForm = forms.find((f) => {
    const flds = parseSchemaJson(f.schemaJson);
    return flds.filter((x) => x.required).length > 6;
  });
  if (complexForm) {
    recommendations.push({
      id: "rec-form",
      category: "Form Completion",
      title: `Simplify "${complexForm.title}" for higher completion`,
      detail:
        "Forms with more than 6 mandatory fields often see lower completion on mobile. Consider making optional questions non-mandatory.",
      priority: "medium",
    });
  } else if (forms.some((f) => !f.isPublished)) {
    recommendations.push({
      id: "rec-publish",
      category: "Form Completion",
      title: "Publish your draft appointment form",
      detail: "You have an unpublished draft form. Publish it to generate a shareable URL and QR code.",
      priority: "high",
    });
  }

  if (schedules.length === 0) {
    recommendations.push({
      id: "rec-avail",
      category: "Availability",
      title: "Customize your recurring weekly hours & breaks",
      detail:
        "You are currently using default hours. Set exact opening hours and break times in Calendar to maximize slot accuracy.",
      priority: "low",
    });
  }

  if (snapshot.totalAppointmentsAllTime > 0 && snapshot.cancelledCount / snapshot.totalAppointmentsAllTime > 0.2) {
    recommendations.push({
      id: "rec-trend-cancel",
      category: "Booking Trends",
      title: "High cancellation rate detected (>20%)",
      detail:
        "Enable automated 24h Smart Reminders and review your cancellation policy hours in Services.",
      priority: "high",
    });
  } else {
    recommendations.push({
      id: "rec-trend-ok",
      category: "Booking Trends",
      title: "Healthy booking reliability",
      detail: `${snapshot.totalAppointmentsThisMonth} appointments recorded this month with ${snapshot.pendingCount} pending approvals.`,
      priority: "low",
    });
  }

  if (services.length === 0) {
    recommendations.push({
      id: "rec-svc",
      category: "Availability",
      title: "Add your first bookable service",
      detail: "Create at least one active service in Services so customers can pick slots online.",
      priority: "high",
    });
  }

  return { recommendations, snapshot };
}

export async function getAutomationSettings(user: AuthenticatedUser) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);

  const rule = await prisma.aIAutomationRule.upsert({
    where: { businessId: tenant.businessId },
    update: {},
    create: { businessId: tenant.businessId },
  });

  const business = await prisma.business.findUniqueOrThrow({
    where: { id: tenant.businessId },
    select: { subscriptionTier: true },
  });
  const usage = await getAIUsageSummary(tenant.businessId, business.subscriptionTier);

  return { rule, usage };
}

export async function updateAutomationSettings(
  user: AuthenticatedUser,
  input: Partial<{
    smartRemindersEnabled: boolean;
    reminderHoursBefore: number;
    autoFollowUpEnabled: boolean;
    followUpDelayHours: number;
    reengagementEnabled: boolean;
    reengagementDaysInactive: number;
    suggestedSlotsEnabled: boolean;
  }>
) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);

  return prisma.aIAutomationRule.upsert({
    where: { businessId: tenant.businessId },
    update: input,
    create: { businessId: tenant.businessId, ...input },
  });
}

export async function runAutomationSweep(user: AuthenticatedUser) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);

  const rule = await prisma.aIAutomationRule.upsert({
    where: { businessId: tenant.businessId },
    update: {},
    create: { businessId: tenant.businessId },
  });

  let remindersSent = 0;
  let followUpsSent = 0;
  let reengagementsSent = 0;

  if (rule.smartRemindersEnabled) {
    const res = await sendDueAppointmentReminders(rule.reminderHoursBefore);
    remindersSent = res.remindersSent;
  }

  if (rule.autoFollowUpEnabled) {
    const dueFollowUps = await prisma.appointment.findMany({
      where: {
        businessId: tenant.businessId,
        status: "COMPLETED",
        followUpSentAt: null,
      },
      include: { business: true, service: true },
      take: 25,
    });
    for (const apt of dueFollowUps) {
      await sendTransactionalEmail({
        toEmail: apt.customerEmail,
        subject: `How was your ${apt.service.name} at ${apt.business.name}?`,
        type: "VERIFY_EMAIL",
        bodyText: `Hi ${apt.customerName}, thank you for visiting ${apt.business.name}! Reply or book your next follow-up session anytime.`,
      });
      await prisma.appointment.update({
        where: { id: apt.id },
        data: { followUpSentAt: new Date() },
      });
      followUpsSent++;
    }
  }

  if (rule.reengagementEnabled) {
    const cutoff = new Date(
      Date.now() - rule.reengagementDaysInactive * 24 * 60 * 60 * 1000
    );
    const customers = await prisma.customerBusinessProfile.findMany({
      where: { businessId: tenant.businessId, updatedAt: { lt: cutoff } },
      include: { business: true },
      take: 10,
    });
    for (const c of customers) {
      await sendTransactionalEmail({
        toEmail: c.email,
        subject: `We miss you at ${c.business.name}!`,
        type: "VERIFY_EMAIL",
        bodyText: `Hi ${c.name}, it's been a while since your last visit to ${c.business.name}. Check our open slots at /book/${c.business.slug}.`,
      });
      reengagementsSent++;
    }
  }

  return { remindersSent, followUpsSent, reengagementsSent };
}

export async function getBusinessAnalytics(user: AuthenticatedUser) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);
  const business = await prisma.business.findUniqueOrThrow({
    where: { id: tenant.businessId },
    select: { subscriptionTier: true },
  });

  const [snapshot, usage, appointments] = await Promise.all([
    buildBusinessMetricsSnapshot(tenant.businessId),
    getAIUsageSummary(tenant.businessId, business.subscriptionTier),
    prisma.appointment.findMany({
      where: { businessId: tenant.businessId },
      include: { service: { select: { name: true, priceCents: true } } },
    }),
  ]);

  const serviceBreakdownMap = new Map<string, { name: string; count: number; revenueCents: number }>();
  for (const a of appointments) {
    if (a.status === "CANCELLED" || a.status === "REJECTED") continue;
    const cur = serviceBreakdownMap.get(a.service.name) ?? {
      name: a.service.name,
      count: 0,
      revenueCents: 0,
    };
    cur.count += 1;
    cur.revenueCents += a.service.priceCents;
    serviceBreakdownMap.set(a.service.name, cur);
  }

  return {
    snapshot,
    usage,
    serviceBreakdown: Array.from(serviceBreakdownMap.values()).sort(
      (a, b) => b.count - a.count
    ),
  };
}
