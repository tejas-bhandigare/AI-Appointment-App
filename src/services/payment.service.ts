import { SubscriptionTier } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import { getPaymentProvider } from "@/lib/payments/provider";
import {
  assertSameBusiness,
  AuthorizationError,
  requireRoles,
  resolveTenantContext,
} from "@/lib/tenant";
import { recordAuditLog } from "./audit.service";
import { ensureDefaultPlans } from "./subscription.service";

export async function subscribeBusinessToPlan(
  user: AuthenticatedUser,
  tier: SubscriptionTier,
  billingCycle: "MONTHLY" | "ANNUAL" = "MONTHLY"
) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);
  await ensureDefaultPlans();

  const plan = await prisma.planConfig.findUnique({ where: { tier } });
  if (!plan || !plan.isActive) {
    throw new AuthorizationError("Subscription plan is unavailable", 404);
  }

  const amountCents =
    billingCycle === "ANNUAL" ? plan.annualPriceCents : plan.monthlyPriceCents;
  const provider = getPaymentProvider();

  let externalPaymentId = `free_${Date.now()}`;
  let status: "PAID" | "PENDING" | "FAILED" = "PAID";
  if (amountCents > 0) {
    const charge = await provider.charge({
      amountCents,
      currency: "USD",
      description: `SlotCraft AI ${plan.name} (${billingCycle})`,
      metadata: { businessId: tenant.businessId, tier },
    });
    externalPaymentId = charge.externalPaymentId;
    status = charge.status;
    if (status === "FAILED") {
      throw new AuthorizationError("Subscription payment failed", 402);
    }
  }

  const now = new Date();
  const periodEnd = new Date(
    now.getTime() + (billingCycle === "ANNUAL" ? 365 : 30) * 24 * 60 * 60 * 1000
  );

  const [subscription, transaction] = await prisma.$transaction([
    prisma.businessSubscription.upsert({
      where: { businessId: tenant.businessId },
      update: {
        planId: plan.id,
        tier,
        status: "ACTIVE",
        billingCycle,
        provider: provider.providerId,
        externalSubId: externalPaymentId,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
      create: {
        businessId: tenant.businessId,
        planId: plan.id,
        tier,
        status: "ACTIVE",
        billingCycle,
        provider: provider.providerId,
        externalSubId: externalPaymentId,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
    }),
    prisma.paymentTransaction.create({
      data: {
        businessId: tenant.businessId,
        kind: "SUBSCRIPTION",
        provider: provider.providerId,
        externalPaymentId,
        amountCents,
        currency: "USD",
        status,
        metadataJson: JSON.stringify({ tier, billingCycle }),
      },
    }),
    prisma.business.update({
      where: { id: tenant.businessId },
      data: { subscriptionTier: tier, status: "ACTIVE" },
    }),
  ]);

  await recordAuditLog({
    businessId: tenant.businessId,
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: "SUBSCRIPTION_UPDATED",
    resourceType: "BusinessSubscription",
    resourceId: subscription.id,
    details: { tier, billingCycle, amountCents, provider: provider.providerId },
  });

  return { subscription, transaction };
}

export async function processAppointmentPayment(
  businessSlug: string,
  appointmentId: string
) {
  const business = await prisma.business.findUnique({ where: { slug: businessSlug } });
  if (!business) throw new AuthorizationError("Business not found", 404);

  const apt = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: { service: true },
  });
  if (!apt || apt.businessId !== business.id) {
    throw new AuthorizationError("Appointment not found", 404);
  }
  if (apt.service.priceCents <= 0) {
    throw new AuthorizationError("This service is free and does not require payment", 400);
  }

  const existingPaid = await prisma.paymentTransaction.findFirst({
    where: { appointmentId: apt.id, kind: "APPOINTMENT", status: "PAID" },
  });
  if (existingPaid) {
    return existingPaid;
  }

  const provider = getPaymentProvider();
  const charge = await provider.charge({
    amountCents: apt.service.priceCents,
    currency: apt.service.currency,
    description: `${apt.service.name} (${apt.referenceCode})`,
    metadata: { businessId: business.id, appointmentId: apt.id },
  });

  if (charge.status === "FAILED") {
    throw new AuthorizationError("Appointment payment failed", 402);
  }

  const tx = await prisma.paymentTransaction.create({
    data: {
      businessId: business.id,
      appointmentId: apt.id,
      kind: "APPOINTMENT",
      provider: charge.provider,
      externalPaymentId: charge.externalPaymentId,
      amountCents: apt.service.priceCents,
      currency: apt.service.currency,
      status: charge.status,
      metadataJson: JSON.stringify({ referenceCode: apt.referenceCode }),
    },
  });

  await recordAuditLog({
    businessId: business.id,
    actorEmail: apt.customerEmail,
    actorRole: "CUSTOMER",
    action: "APPOINTMENT_PAID",
    resourceType: "PaymentTransaction",
    resourceId: tx.id,
    details: { appointmentId: apt.id, amountCents: tx.amountCents },
  });

  return tx;
}

export async function listBusinessPayments(user: AuthenticatedUser) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);
  return prisma.paymentTransaction.findMany({
    where: { businessId: tenant.businessId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function refundPaymentTransaction(
  user: AuthenticatedUser,
  paymentId: string,
  amountCents?: number,
  reason?: string
) {
  requireRoles(user, ["BUSINESS_OWNER", "PLATFORM_ADMIN"]);
  const existing = await prisma.paymentTransaction.findUnique({
    where: { id: paymentId },
  });
  if (!existing) throw new AuthorizationError("Payment record not found", 404);

  if (user.role === "BUSINESS_OWNER") {
    const tenant = resolveTenantContext(user);
    assertSameBusiness(tenant, existing.businessId);
  }

  const refundable = existing.amountCents - existing.refundedCents;
  if (refundable <= 0 || existing.status === "REFUNDED") {
    throw new AuthorizationError("Payment has already been fully refunded", 400);
  }

  const targetRefund = amountCents ?? refundable;
  if (targetRefund <= 0 || targetRefund > refundable) {
    throw new AuthorizationError("Invalid refund amount", 400);
  }

  const provider = getPaymentProvider();
  await provider.refund(existing.externalPaymentId, targetRefund, reason);

  const newRefundedTotal = existing.refundedCents + targetRefund;
  const newStatus =
    newRefundedTotal >= existing.amountCents ? "REFUNDED" : "PARTIALLY_REFUNDED";

  const updated = await prisma.paymentTransaction.update({
    where: { id: existing.id },
    data: {
      refundedCents: newRefundedTotal,
      status: newStatus,
      refundReason: reason || existing.refundReason,
    },
  });

  await recordAuditLog({
    businessId: existing.businessId,
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: "PAYMENT_REFUNDED",
    resourceType: "PaymentTransaction",
    resourceId: existing.id,
    details: { refundedCents: targetRefund, status: newStatus, reason },
  });

  return updated;
}
