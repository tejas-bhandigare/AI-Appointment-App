import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { getCurrentUserFromToken, signSessionToken } from "../src/lib/auth";
import { registerUser } from "../src/services/auth.service";
import { createForm, setFormPublishedState } from "../src/services/form.service";
import { createService } from "../src/services/service-config.service";
import {
  createBlockedTime,
  getRealTimeAvailableSlots,
  upsertWeeklySchedule,
} from "../src/services/availability.service";
import {
  createPublicAppointment,
  customerManageOwnAppointment,
  listBusinessAppointments,
  listCustomerOwnAppointments,
  updateBusinessAppointment,
} from "../src/services/appointment.service";
import {
  getBusinessCustomerDetail,
  listBusinessCustomers,
  updateCustomerNotes,
} from "../src/services/crm.service";
import {
  listUserNotifications,
  sendDueAppointmentReminders,
} from "../src/services/notification.service";
import { AuthorizationError } from "../src/lib/tenant";
import { getDayOfWeekInTz, zonedDateTimeToUtc } from "../src/lib/timezone";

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

describe("Phase 4 — Complete Appointment Booking, Scheduling, Concurrency, CRM & Notifications", () => {
  beforeAll(async () => {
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

  let ownerId = "";
  let businessId = "";
  let businessSlug = "";
  let customerId = "";
  let serviceId = "";
  let targetDateStr = "";
  let firstSlotUtc = "";
  let secondSlotUtc = "";
  let appointment1Id = "";

  it("1. Configures schedule with break times, blocked holiday, service buffers, and calculates real-time slots", async () => {
    const ownerReg = await registerUser({
      name: "Clinic Owner",
      email: "clinic.owner@example.com",
      password: "Password1",
      accountType: "BUSINESS_OWNER",
      businessName: "Horizon Wellness",
      timezone: "Asia/Kolkata",
    });
    ownerId = ownerReg.user.id;
    businessId = ownerReg.user.ownedBusiness!.id;
    businessSlug = ownerReg.user.ownedBusiness!.slug;

    const custReg = await registerUser({
      name: "Alice Customer",
      email: "alice.cust@example.com",
      password: "Password1",
      accountType: "CUSTOMER",
      timezone: "America/New_York",
    });
    customerId = custReg.user.id;

    const owner = await hydrateUser(ownerId);

    const form = await createForm(owner, {
      title: "Wellness Intake",
      templateId: "fitness-consultations",
    });
    await setFormPublishedState(owner, form.id, true);

    const svc = await createService(owner, {
      name: "Wellness Consultation",
      durationMin: 60,
      priceCents: 5000,
      currency: "USD",
      availabilityJson: JSON.stringify({
        days: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        start: "09:00",
        end: "17:00",
      }),
      bufferBeforeMin: 0,
      bufferAfterMin: 30,
      maxBookingsPerDay: 4,
      advanceBookingDays: 30,
      cancellationPolicyHours: 24,
      autoConfirm: true,
      isActive: true,
      formId: form.id,
    });
    serviceId = svc.id;

    // Pick a date 3 days from now
    const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    targetDateStr = futureDate.toISOString().slice(0, 10);
    const dow = getDayOfWeekInTz(targetDateStr, "Asia/Kolkata");

    // Set schedule for that day: 09:00-17:00 with lunch break 12:00-13:00
    await upsertWeeklySchedule(owner, {
      days: [
        {
          dayOfWeek: dow,
          isAvailable: true,
          startTime: "09:00",
          endTime: "17:00",
          breakStart: "12:00",
          breakEnd: "13:00",
        },
      ],
    });

    // Block 15:00-17:00 IST on that date
    const blockStart = zonedDateTimeToUtc(targetDateStr, "15:00", "Asia/Kolkata");
    const blockEnd = zonedDateTimeToUtc(targetDateStr, "17:00", "Asia/Kolkata");
    await createBlockedTime(owner, {
      title: "Team Training",
      kind: "BLOCKED_DATE",
      startUtc: blockStart.toISOString(),
      endUtc: blockEnd.toISOString(),
    });

    const avail = await getRealTimeAvailableSlots({
      businessSlug,
      serviceId,
      dateStr: targetDateStr,
      customerTimezone: "America/New_York",
    });

    // Break 12:00-13:00 and Blocked 15:00-17:00 must be excluded
    const istLabels = avail.slots.map((s) => s.businessTimeLabel);
    expect(istLabels).toContain("09:00 AM");
    expect(istLabels).not.toContain("12:00 PM");
    expect(istLabels).not.toContain("03:00 PM");
    expect(istLabels).not.toContain("04:00 PM");

    // Customer timezone label differs from business timezone label
    expect(avail.slots[0].customerTimeLabel).not.toBe(avail.slots[0].businessTimeLabel);

    firstSlotUtc = avail.slots[0].startUtc; // 09:00-10:00 IST (+30m buffer => blocks until 10:30)
    secondSlotUtc = avail.slots.find((s) => s.businessTimeLabel === "10:30 AM")!.startUtc;
  });

  it("2. Prevents double-booking under 5 simultaneous booking attempts for the exact same slot", async () => {
    const cust = await hydrateUser(customerId);
    const validResponses = {
      fit_goals: ["weight_loss"],
      fit_weight: 65,
      fit_height: 170,
      fit_exp: "beginner",
    };

    const attempts = Array.from({ length: 5 }, (_, idx) =>
      createPublicAppointment(
        businessSlug,
        {
          serviceId,
          startUtc: firstSlotUtc,
          customerName: `Concurrent User ${idx}`,
          customerEmail: `concurrent${idx}@example.com`,
          customerTimezone: "America/New_York",
          responses: validResponses,
        },
        idx === 0 ? cust : null
      )
    );

    const settled = await Promise.allSettled(attempts);
    const fulfilled = settled.filter((r) => r.status === "fulfilled");
    const rejected = settled.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(4);

    if (fulfilled[0].status === "fulfilled" && fulfilled[0].value.ok) {
      appointment1Id = fulfilled[0].value.appointment.id;
    }

    // Verify bufferAfterMin (30m) removed 09:30 AM & 10:00 AM slots from availability
    const postAvail = await getRealTimeAvailableSlots({
      businessSlug,
      serviceId,
      dateStr: targetDateStr,
    });
    const labels = postAvail.slots.map((s) => s.businessTimeLabel);
    expect(labels).not.toContain("09:00 AM");
    expect(labels).not.toContain("09:30 AM");
    expect(labels).not.toContain("10:00 AM");
    expect(labels).toContain("10:30 AM");
  });

  it("3. Supports Customer rescheduling, policy-enforced cancellation, and Owner appointment statuses", async () => {
    const owner = await hydrateUser(ownerId);
    const cust = await hydrateUser(customerId);

    // Ensure appointment1 belongs to customerId for self-service test
    await prisma.appointment.update({
      where: { id: appointment1Id },
      data: { customerId, customerEmail: "alice.cust@example.com", customerName: "Alice Customer" },
    });

    // Customer reschedules to secondSlotUtc
    const resched = await customerManageOwnAppointment(cust, appointment1Id, {
      action: "RESCHEDULE",
      newStartUtc: secondSlotUtc,
    });
    expect(new Date(resched.startUtc).toISOString()).toBe(secondSlotUtc);

    // Policy enforcement: attempting to cancel within 24h cutoff fails
    const aptStart = new Date(resched.startUtc);
    const twoHoursBefore = new Date(aptStart.getTime() - 2 * 60 * 60 * 1000);
    await expect(
      customerManageOwnAppointment(cust, appointment1Id, {
        action: "CANCEL",
        now: twoHoursBefore,
      })
    ).rejects.toThrow(AuthorizationError);

    // Cancelling outside policy window succeeds and frees the slot
    const cancelled = await customerManageOwnAppointment(cust, appointment1Id, {
      action: "CANCEL",
      reason: "Travel change",
    });
    expect(cancelled.status).toBe("CANCELLED");

    // Book again as Alice twice so she becomes a Repeat Customer in CRM
    const b1 = await createPublicAppointment(
      businessSlug,
      {
        serviceId,
        startUtc: firstSlotUtc,
        customerName: "Alice Customer",
        customerEmail: "alice.cust@example.com",
        customerTimezone: "America/New_York",
        responses: {
          fit_goals: ["mobility"],
          fit_weight: 64,
          fit_height: 170,
          fit_exp: "intermediate",
        },
      },
      cust
    );
    expect(b1.ok).toBe(true);
    if (!b1.ok) throw new Error("Expected booking to succeed");

    // Owner marks booking completed & adds internal notes
    await updateBusinessAppointment(owner, b1.appointment.id, {
      action: "NOTES",
      internalNotes: "Great progress on mobility.",
    });
    const completed = await updateBusinessAppointment(owner, b1.appointment.id, {
      action: "COMPLETE",
    });
    expect(completed.status).toBe("COMPLETED");

    // Customer portal lists customer's own appointments without leaking internalNotes
    const custApts = await listCustomerOwnAppointments(cust);
    expect(custApts.length).toBeGreaterThanOrEqual(2);
    expect((custApts[0] as Record<string, unknown>).internalNotes).toBeUndefined();

    // Owner searches appointments
    const searched = await listBusinessAppointments(owner, { search: "Alice" });
    expect(searched.length).toBeGreaterThanOrEqual(2);
  });

  it("4. Verifies Customer CRM repeat detection, notes, and Email/In-App Notifications + Reminders", async () => {
    const owner = await hydrateUser(ownerId);
    const cust = await hydrateUser(customerId);

    const customers = await listBusinessCustomers(owner, "Alice", true);
    expect(customers).toHaveLength(1);
    expect(customers[0].isRepeatCustomer).toBe(true);
    expect(customers[0].totalBookings).toBeGreaterThanOrEqual(2);

    await updateCustomerNotes(owner, customers[0].id, "VIP returning member");
    const detail = await getBusinessCustomerDetail(owner, customers[0].id);
    expect(detail.customer.notes).toBe("VIP returning member");
    expect(detail.appointments.length).toBeGreaterThanOrEqual(2);

    // Check notifications delivered for confirmation, reschedule, cancellation
    const ownerNotifs = await listUserNotifications(owner.id, owner.email);
    const custNotifs = await listUserNotifications(cust.id, cust.email);
    expect(ownerNotifs.length).toBeGreaterThanOrEqual(3);
    expect(custNotifs.length).toBeGreaterThanOrEqual(2);

    // Create a confirmed appointment 4 hours from now and verify reminder dispatch once
    const soonStart = new Date(Date.now() + 4 * 60 * 60 * 1000);
    const soonEnd = new Date(soonStart.getTime() + 60 * 60 * 1000);
    await prisma.appointment.create({
      data: {
        referenceCode: "APT-REMIND1",
        businessId,
        serviceId,
        customerId,
        customerName: "Alice Customer",
        customerEmail: "alice.cust@example.com",
        customerTimezone: "America/New_York",
        startUtc: soonStart,
        endUtc: soonEnd,
        blockedStartUtc: soonStart,
        blockedEndUtc: soonEnd,
        status: "CONFIRMED",
      },
    });

    const rem1 = await sendDueAppointmentReminders(24);
    expect(rem1.remindersSent).toBe(1);
    const rem2 = await sendDueAppointmentReminders(24);
    expect(rem2.remindersSent).toBe(0); // Not sent twice!
  });
});
