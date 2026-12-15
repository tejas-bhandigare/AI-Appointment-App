import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { getCurrentUserFromToken, signSessionToken } from "../src/lib/auth";
import { registerUser } from "../src/services/auth.service";
import { createService } from "../src/services/service-config.service";
import { createPublicAppointment } from "../src/services/appointment.service";
import { getRealTimeAvailableSlots } from "../src/services/availability.service";
import {
  generateAIFormDraft,
  getAIRecommendations,
  queryBookingAssistant,
  queryBusinessInsights,
  runAutomationSweep,
  updateAutomationSettings,
} from "../src/services/ai.service";
import {
  AI_MONTHLY_LIMITS,
  checkBurstRateLimit,
  resetAIRateLimiterForTest,
} from "../src/lib/ai/metering";
import { formFieldsArrayValidator } from "../src/lib/form-schema";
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

describe("Phase 5 — AI Form Generator, Booking/Business Assistants, Recommendations, Automation & Metering", () => {
  beforeAll(async () => {
    resetAIRateLimiterForTest();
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
    await prisma.$disconnect();
  });

  let ownerAId = "";
  let ownerBId = "";
  let businessAId = "";
  let businessASlug = "";
  let customerId = "";
  let serviceId = "";
  let bookedSlotUtc = "";

  it("1. AI Form Generator produces valid schema compatible with Form Builder and never auto-publishes", async () => {
    const ownerA = await registerUser({
      name: "AI Studio Owner",
      email: "ai.owner@example.com",
      password: "Password1",
      accountType: "BUSINESS_OWNER",
      businessName: "Pulse Fitness Lab",
      timezone: "UTC",
    });
    ownerAId = ownerA.user.id;
    businessAId = ownerA.user.ownedBusiness!.id;
    businessASlug = ownerA.user.ownedBusiness!.slug;

    const ownerB = await registerUser({
      name: "Other Owner",
      email: "ai.ownerb@example.com",
      password: "Password1",
      accountType: "BUSINESS_OWNER",
      businessName: "Other Salon",
    });
    ownerBId = ownerB.user.id;

    const cust = await registerUser({
      name: "Sam Customer",
      email: "sam.ai@example.com",
      password: "Password1",
      accountType: "CUSTOMER",
    });
    customerId = cust.user.id;

    const ownerUser = await hydrateUser(ownerAId);
    const result = await generateAIFormDraft(ownerUser, {
      prompt:
        "I run a fitness studio. I need an appointment form where customers can select their fitness goals, current weight, height, experience level and preferred consultation time.",
      saveAsDraft: true,
    });

    expect(result.requiresOwnerApproval).toBe(true);
    expect(result.savedForm).not.toBeNull();
    expect(result.savedForm!.isPublished).toBe(false); // Never auto-published!

    // Schema must pass Form Builder Zod validator
    const validated = formFieldsArrayValidator.safeParse(result.draft.fields);
    expect(validated.success).toBe(true);

    const types = result.draft.fields.map((f) => f.type);
    expect(types).toContain("multi_select"); // fitness goals
    expect(types).toContain("number"); // weight & height
    expect(types).toContain("single_select"); // experience level
    expect(types).toContain("time"); // preferred consultation time
  });

  it("2. AI Booking Assistant strictly grounds slot suggestions in real availability", async () => {
    const ownerUser = await hydrateUser(ownerAId);
    const svc = await createService(ownerUser, {
      name: "Body Composition Assessment",
      description: "Comprehensive fitness and mobility assessment",
      durationMin: 60,
      priceCents: 4500,
      currency: "USD",
      availabilityJson: JSON.stringify({
        days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        start: "09:00",
        end: "12:00",
      }),
      bufferBeforeMin: 0,
      bufferAfterMin: 0,
      advanceBookingDays: 30,
      cancellationPolicyHours: 24,
      autoConfirm: true,
      isActive: true,
    });
    serviceId = svc.id;

    const tomorrowStr = new Date(Date.now() + 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const realAvail = await getRealTimeAvailableSlots({
      businessSlug: businessASlug,
      serviceId,
      dateStr: tomorrowStr,
    });
    expect(realAvail.slots.length).toBeGreaterThan(0);

    // Book the first slot so AI must NOT suggest it
    bookedSlotUtc = realAvail.slots[0].startUtc;
    const custUser = await hydrateUser(customerId);
    await createPublicAppointment(
      businessASlug,
      {
        serviceId,
        startUtc: bookedSlotUtc,
        customerName: "Sam Customer",
        customerEmail: "sam.ai@example.com",
        customerTimezone: "UTC",
        responses: {},
      },
      custUser
    );

    const assistantRes = await queryBookingAssistant({
      businessSlug: businessASlug,
      question: "When are the next open slots for an assessment?",
      customerTimezone: "UTC",
      dateStr: tomorrowStr,
      rateKey: "test-ip",
    });

    const suggestedStartTimes = assistantRes.suggestedSlots.map((s) => s.startUtc);
    expect(suggestedStartTimes).not.toContain(bookedSlotUtc);
    expect(suggestedStartTimes.length).toBeGreaterThan(0);
  });

  it("3. AI Business Assistant answers using real tenant data and enforces role/tenant permissions", async () => {
    const ownerA = await hydrateUser(ownerAId);
    const ownerB = await hydrateUser(ownerBId);
    const cust = await hydrateUser(customerId);

    // Customer is forbidden from AI Business Assistant & Form Generator
    await expect(
      queryBusinessInsights(cust, "How many appointments did I receive this month?")
    ).rejects.toThrow(AuthorizationError);
    await expect(
      generateAIFormDraft(cust, { prompt: "Create a clinic intake form please" })
    ).rejects.toThrow(AuthorizationError);

    // Owner A receives exact live count (1 booking)
    const resA1 = await queryBusinessInsights(
      ownerA,
      "How many appointments did I receive this month?"
    );
    expect(resA1.answer).toContain("1 appointments this month");

    const resA2 = await queryBusinessInsights(ownerA, "Which service is most popular?");
    expect(resA2.answer).toContain("Body Composition Assessment");

    // Owner B has 0 appointments (isolated from Owner A!)
    const resB = await queryBusinessInsights(
      ownerB,
      "How many appointments did I receive this month?"
    );
    expect(resB.answer).toContain("0 appointments this month");
  });

  it("4. Provides AI Recommendations and executes Smart Automation Sweep", async () => {
    const ownerA = await hydrateUser(ownerAId);

    const recData = await getAIRecommendations(ownerA);
    expect(recData.recommendations.length).toBeGreaterThanOrEqual(2);

    await updateAutomationSettings(ownerA, {
      smartRemindersEnabled: true,
      autoFollowUpEnabled: true,
    });
    const sweep = await runAutomationSweep(ownerA);
    expect(sweep.remindersSent).toBeGreaterThanOrEqual(0);
  });

  it("5. Enforces AI monthly plan limits and burst rate limiting", async () => {
    const ownerA = await hydrateUser(ownerAId);

    // Verify burst rate limit trips at limit
    resetAIRateLimiterForTest();
    for (let i = 0; i < 20; i++) {
      checkBurstRateLimit("burst-test-key");
    }
    expect(() => checkBurstRateLimit("burst-test-key")).toThrow(AuthorizationError);

    // Simulate reaching FREE plan monthly quota (25 calls)
    resetAIRateLimiterForTest();
    const existingCount = await prisma.aIUsageLog.count({
      where: { businessId: businessAId, status: "SUCCESS" },
    });
    const remaining = AI_MONTHLY_LIMITS.FREE - existingCount;
    if (remaining > 0) {
      await prisma.aIUsageLog.createMany({
        data: Array.from({ length: remaining }, () => ({
          businessId: businessAId,
          userId: ownerAId,
          featureType: "BUSINESS_INSIGHTS",
          provider: "local-structured-v1",
          promptSummary: "Quota fill",
          tokensUsed: 10,
          latencyMs: 1,
          status: "SUCCESS",
        })),
      });
    }

    await expect(
      queryBusinessInsights(ownerA, "How many appointments are pending?")
    ).rejects.toThrow(/Monthly AI usage limit/);
  });
});
