import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/crypto";
import { getCurrentUserFromToken, signSessionToken } from "../src/lib/auth";
import { registerUser } from "../src/services/auth.service";
import { createForm } from "../src/services/form.service";
import { createService } from "../src/services/service-config.service";
import { getRealTimeAvailableSlots } from "../src/services/availability.service";
import { createPublicAppointment } from "../src/services/appointment.service";
import {
  ensureDefaultPlans,
  getBusinessPlanUsage,
  updatePlanConfig,
} from "../src/services/subscription.service";
import {
  listBusinessPayments,
  processAppointmentPayment,
  refundPaymentTransaction,
  subscribeBusinessToPlan,
} from "../src/services/payment.service";
import { listAuditLogs } from "../src/services/audit.service";
import { exportTenantBackup } from "../src/services/backup.service";
import {
  enforceApiRateLimit,
  resetSecurityRateLimitsForTest,
  verifyMagicBytes,
} from "../src/lib/security";
import { AuthorizationError } from "../src/lib/tenant";

async function hydrateUser(userId: string) {
  const token = await signSessionToken({
    sub: userId,
    role: "BUSINESS_OWNER",
    email: "user@local",
  });
  const user = await getCurrentUserFromToken(token);
  if (!user) throw new Error("Failed to hydrate user");
  return user;
}

describe("Phase 6 — Security, SaaS Plans, Payments, Backups & Performance", () => {
  beforeAll(async () => {
    resetSecurityRateLimitsForTest();
    await prisma.auditLog.deleteMany();
    await prisma.paymentTransaction.deleteMany();
    await prisma.businessSubscription.deleteMany();
    await prisma.planConfig.deleteMany();
    await prisma.aIAutomationRule.deleteMany();
    await prisma.aIUsageLog.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.appointment.deleteMany();
    await prisma.customerBusinessProfile.deleteMany();
    await prisma.blockedTime.deleteMany();
    await prisma.availabilitySchedule.deleteMany();
    await prisma.formSubmission.deleteMany();
    await prisma.service.deleteMany();
    await prisma.appointmentForm.deleteMany();
    await prisma.outboxEmail.deleteMany();
    await prisma.bookingRecord.deleteMany();
    await prisma.staffProfile.deleteMany();
    await prisma.customerProfile.deleteMany();
    await prisma.business.deleteMany();
    await prisma.emailVerificationToken.deleteMany();
    await prisma.passwordResetToken.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.planConfig.update({
      where: { tier: "FREE" },
      data: { maxForms: 5 },
    });
    await prisma.$disconnect();
  });

  let adminId = "";
  let ownerAId = "";
  let ownerBId = "";
  let businessAId = "";
  let businessASlug = "";
  let serviceAId = "";

  it("1. Enforces security upload magic bytes and API rate limiting", () => {
    resetSecurityRateLimitsForTest();
    for (let i = 0; i < 5; i++) {
      enforceApiRateLimit("login-test", "127.0.0.1", 5);
    }
    expect(() => enforceApiRateLimit("login-test", "127.0.0.1", 5)).toThrow(
      AuthorizationError
    );

    // Valid PNG magic bytes pass; spoofed executable disguised as PNG fails
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const fakePng = Buffer.from("MZ-fake-executable-bytes");
    expect(verifyMagicBytes(validPng, "image/png")).toBe(true);
    expect(verifyMagicBytes(fakePng, "image/png")).toBe(false);

    const validPdf = Buffer.from("%PDF-1.7 sample");
    expect(verifyMagicBytes(validPdf, "application/pdf")).toBe(true);
    expect(verifyMagicBytes(fakePng, "application/pdf")).toBe(false);
  });

  it("2. Configures SaaS plans dynamically and enforces configurable plan limits", async () => {
    await ensureDefaultPlans();

    const admin = await prisma.user.create({
      data: {
        name: "Platform Admin",
        email: "p6.admin@slotcraft.ai",
        passwordHash: hashPassword("Admin1234"),
        role: "PLATFORM_ADMIN",
        emailVerifiedAt: new Date(),
      },
    });
    adminId = admin.id;

    const regA = await registerUser({
      name: "SaaS Owner A",
      email: "saas.a@example.com",
      password: "Password1",
      accountType: "BUSINESS_OWNER",
      businessName: "SaaS Clinic A",
    });
    ownerAId = regA.user.id;
    businessAId = regA.user.ownedBusiness!.id;
    businessASlug = regA.user.ownedBusiness!.slug;

    const regB = await registerUser({
      name: "SaaS Owner B",
      email: "saas.b@example.com",
      password: "Password1",
      accountType: "BUSINESS_OWNER",
      businessName: "SaaS Salon B",
    });
    ownerBId = regB.user.id;

    const adminUser = await hydrateUser(adminId);
    const ownerA = await hydrateUser(ownerAId);

    // Admin dynamically sets FREE maxForms = 1
    await updatePlanConfig(adminUser, "FREE", { maxForms: 1 });

    // Owner A creates 1 form -> succeeds; 2nd form -> blocked by FREE plan limit!
    await createForm(ownerA, { title: "First Form" });
    await expect(createForm(ownerA, { title: "Second Form" })).rejects.toThrow(
      /Custom form limit/
    );

    // Owner A upgrades to PRO -> can now create 2nd form!
    const subRes = await subscribeBusinessToPlan(ownerA, "PRO", "MONTHLY");
    expect(subRes.subscription.tier).toBe("PRO");
    expect(subRes.transaction.status).toBe("PAID");

    const f2 = await createForm(ownerA, { title: "Second Form After Upgrade" });
    expect(f2.id).toBeTruthy();

    const usage = await getBusinessPlanUsage(ownerA);
    expect(usage.currentPlan.tier).toBe("PRO");
    expect(usage.usage.formsCount).toBe(2);
  });

  it("3. Processes online appointment payments, partial/full refunds, audit logs & tenant backups", async () => {
    const ownerA = await hydrateUser(ownerAId);
    const ownerB = await hydrateUser(ownerBId);

    const svc = await createService(ownerA, {
      name: "Paid Strategy Session",
      durationMin: 30,
      priceCents: 10000,
      currency: "USD",
      availabilityJson: JSON.stringify({
        days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        start: "09:00",
        end: "18:00",
      }),
      bufferBeforeMin: 0,
      bufferAfterMin: 0,
      advanceBookingDays: 30,
      cancellationPolicyHours: 24,
      autoConfirm: true,
      isActive: true,
    });
    serviceAId = svc.id;

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const avail = await getRealTimeAvailableSlots({
      businessSlug: businessASlug,
      serviceId: serviceAId,
      dateStr: tomorrow,
    });

    const booked = await createPublicAppointment(businessASlug, {
      serviceId: serviceAId,
      startUtc: avail.slots[0].startUtc,
      customerName: "Paying Client",
      customerEmail: "pay@example.com",
      customerTimezone: "UTC",
      responses: {},
    });
    expect(booked.ok).toBe(true);
    if (!booked.ok) throw new Error("Booking failed");

    const aptPay = await processAppointmentPayment(
      businessASlug,
      booked.appointment.id
    );
    expect(aptPay.status).toBe("PAID");
    expect(aptPay.amountCents).toBe(10000);

    // Cross-tenant refund blocked
    await expect(
      refundPaymentTransaction(ownerB, aptPay.id, 5000, "Hijack")
    ).rejects.toThrow(AuthorizationError);

    // Partial refund then remaining refund
    const partRef = await refundPaymentTransaction(
      ownerA,
      aptPay.id,
      4000,
      "Partial discount"
    );
    expect(partRef.status).toBe("PARTIALLY_REFUNDED");

    const fullRef = await refundPaymentTransaction(
      ownerA,
      aptPay.id,
      6000,
      "Cancelled"
    );
    expect(fullRef.status).toBe("REFUNDED");

    const payments = await listBusinessPayments(ownerA);
    expect(payments.length).toBeGreaterThanOrEqual(2);

    // Backup export & Audit logs verified
    const backup = await exportTenantBackup(ownerA);
    expect(backup.tenantId).toBe(businessAId);
    expect(backup.data.appointments.length).toBe(1);
    expect(backup.data.payments.length).toBe(payments.length);

    const logs = await listAuditLogs(ownerA);
    const actions = logs.map((l) => l.action);
    expect(actions).toContain("SUBSCRIPTION_UPDATED");
    expect(actions).toContain("PAYMENT_REFUNDED");
    expect(actions).toContain("BACKUP_EXPORTED");
  });

  it("4. Performance benchmark: large appointment dataset (150 records) & availability query latency", async () => {
    // Seed 150 historical/future appointments across dates for scale testing
    const batch = Array.from({ length: 150 }, (_, i) => {
      const start = new Date(Date.now() + (i + 5) * 24 * 60 * 60 * 1000);
      start.setUTCHours(10, 0, 0, 0);
      const end = new Date(start.getTime() + 30 * 60 * 1000);
      return {
        referenceCode: `APT-PERF-${i}`,
        businessId: businessAId,
        serviceId: serviceAId,
        customerName: `Perf User ${i}`,
        customerEmail: `perf${i}@example.com`,
        customerTimezone: "UTC",
        startUtc: start,
        endUtc: end,
        blockedStartUtc: start,
        blockedEndUtc: end,
        status: "CONFIRMED" as const,
      };
    });
    await prisma.appointment.createMany({ data: batch });

    const t0 = Date.now();
    const targetDay = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const avail = await getRealTimeAvailableSlots({
      businessSlug: businessASlug,
      serviceId: serviceAId,
      dateStr: targetDay,
    });
    const elapsedMs = Date.now() - t0;

    expect(avail.slots.length).toBeGreaterThan(0);
    // 10:00 AM UTC must be excluded by the seeded appointment
    expect(avail.slots.map((s) => s.businessTimeLabel)).not.toContain("10:00 AM");
    expect(elapsedMs).toBeLessThan(1500);
  });
});
