import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/crypto";
import { APPOINTMENT_TEMPLATES } from "../src/lib/form-templates";
import { ensureDefaultPlans } from "../src/services/subscription.service";

const prisma = new PrismaClient();

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.paymentTransaction.deleteMany();
  await prisma.businessSubscription.deleteMany();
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

  const verifiedAt = new Date();
  await ensureDefaultPlans();

  const admin = await prisma.user.create({
    data: {
      name: "Alex Rivera (Admin)",
      email: "admin@slotcraft.ai",
      passwordHash: hashPassword("Admin1234"),
      role: "PLATFORM_ADMIN",
      timezone: "UTC",
      emailVerifiedAt: verifiedAt,
    },
  });

  const ownerA = await prisma.user.create({
    data: {
      name: "Maya Patel",
      email: "owner@peakfit.studio",
      passwordHash: hashPassword("Owner1234"),
      role: "BUSINESS_OWNER",
      phone: "+91 98765 00001",
      timezone: "Asia/Kolkata",
      emailVerifiedAt: verifiedAt,
    },
  });

  const businessA = await prisma.business.create({
    data: {
      ownerId: ownerA.id,
      name: "PeakFit Studio & Wellness",
      slug: "peakfit-studio",
      industry: "Fitness Trainers & Gyms",
      timezone: "Asia/Kolkata",
      currency: "USD",
      description: "Personalized strength coaching, body assessments, and nutrition guidance.",
      address: "100 Feet Road, Indiranagar, Bengaluru",
      phone: "+91 98765 00001",
      contactEmail: "hello@peakfit.studio",
      brandColor: "#4F46E5",
      onboardingCompleted: true,
      onboardingStep: 4,
      subscriptionTier: "PRO",
      status: "ACTIVE",
    },
  });

  const ownerB = await prisma.user.create({
    data: {
      name: "Dr. Elena Brooks",
      email: "owner@vitalcare.com",
      passwordHash: hashPassword("Owner1234"),
      role: "BUSINESS_OWNER",
      phone: "+1 415 555 0199",
      timezone: "America/Los_Angeles",
      emailVerifiedAt: verifiedAt,
    },
  });

  const businessB = await prisma.business.create({
    data: {
      ownerId: ownerB.id,
      name: "VitalCare Family Clinic",
      slug: "vitalcare-clinic",
      industry: "Healthcare Professionals",
      timezone: "America/Los_Angeles",
      currency: "USD",
      description: "Preventive care, telehealth consultations, and annual wellness screenings.",
      address: "420 Market St, San Francisco, CA",
      phone: "+1 415 555 0199",
      contactEmail: "care@vitalcare.com",
      brandColor: "#0EA5E9",
      onboardingCompleted: true,
      onboardingStep: 4,
      subscriptionTier: "BUSINESS",
      status: "ACTIVE",
    },
  });

  const staffUserA1 = await prisma.user.create({
    data: {
      name: "Coach Vikram Rao",
      email: "vikram@peakfit.studio",
      passwordHash: hashPassword("Staff1234"),
      role: "STAFF",
      phone: "+91 98765 11111",
      timezone: "Asia/Kolkata",
      emailVerifiedAt: verifiedAt,
    },
  });

  const staffA1 = await prisma.staffProfile.create({
    data: {
      businessId: businessA.id,
      userId: staffUserA1.id,
      title: "Senior Strength Coach",
      bio: "CSCS certified coach specializing in mobility and athletic conditioning.",
      canViewAllAppointments: false,
      canViewCustomerContact: true,
      canManageAvailability: true,
      canEditServices: false,
      inviteStatus: "ACTIVE",
    },
  });

  const staffUserA2 = await prisma.user.create({
    data: {
      name: "Kabir Mehta",
      email: "kabir@peakfit.studio",
      passwordHash: hashPassword("Staff1234"),
      role: "STAFF",
      timezone: "Asia/Kolkata",
      emailVerifiedAt: verifiedAt,
    },
  });

  const staffA2 = await prisma.staffProfile.create({
    data: {
      businessId: businessA.id,
      userId: staffUserA2.id,
      title: "Operations Coordinator",
      canViewAllAppointments: true,
      canViewCustomerContact: false,
      canManageAvailability: false,
      canEditServices: false,
      inviteStatus: "ACTIVE",
    },
  });

  const customer1 = await prisma.user.create({
    data: {
      name: "Rohan Verma",
      email: "rohan@example.com",
      passwordHash: hashPassword("Customer1234"),
      role: "CUSTOMER",
      phone: "+91 98111 22233",
      timezone: "Asia/Kolkata",
      emailVerifiedAt: verifiedAt,
      customerProfile: {
        create: {
          defaultAddress: "Koramangala 4th Block, Bengaluru",
          emailReminders: true,
          inAppReminders: true,
        },
      },
    },
  });

  const customer2 = await prisma.user.create({
    data: {
      name: "Priya Nair",
      email: "priya@example.com",
      passwordHash: hashPassword("Customer1234"),
      role: "CUSTOMER",
      phone: "+91 99222 33344",
      timezone: "Asia/Kolkata",
      emailVerifiedAt: verifiedAt,
      customerProfile: {
        create: {
          defaultAddress: "HSR Layout, Bengaluru",
          emailReminders: true,
          inAppReminders: false,
        },
      },
    },
  });

  await prisma.bookingRecord.createMany({
    data: [
      {
        businessId: businessA.id,
        customerId: customer1.id,
        staffId: staffA1.id,
        serviceName: "Initial Fitness Assessment (Preview)",
        scheduledAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
        status: "CONFIRMED",
        internalNotes: "Rohan prefers morning mobility warmups.",
      },
      {
        businessId: businessA.id,
        customerId: customer2.id,
        staffId: staffA2.id,
        serviceName: "1-on-1 Coaching Orientation (Preview)",
        scheduledAt: new Date(Date.now() + 1000 * 60 * 60 * 48),
        status: "PENDING",
        internalNotes: "Priya requested morning availability if open.",
      },
      {
        businessId: businessB.id,
        customerId: customer1.id,
        staffId: null,
        serviceName: "Annual Wellness Screening (Preview)",
        scheduledAt: new Date(Date.now() + 1000 * 60 * 60 * 72),
        status: "CONFIRMED",
        internalNotes: "VitalCare confidential clinical note - Business B only.",
      },
    ],
  });

  // Phase 3 Seeded Forms & Services
  const fitnessTpl = APPOINTMENT_TEMPLATES.find((t) => t.id === "fitness-consultations")!;
  const doctorTpl = APPOINTMENT_TEMPLATES.find((t) => t.id === "doctor-appointments")!;

  const peakfitForm = await prisma.appointmentForm.create({
    data: {
      businessId: businessA.id,
      title: "Fitness Consultation Intake",
      description: "Tell your coach about your goals and current metrics before your session.",
      slug: "fitness-consultation",
      industryTemplate: fitnessTpl.name,
      schemaJson: JSON.stringify(fitnessTpl.fields),
      version: 1,
      isPublished: true,
      publishedAt: new Date(),
    },
  });

  const peakfitSvc = await prisma.service.create({
    data: {
      businessId: businessA.id,
      formId: peakfitForm.id,
      name: "Initial Fitness Assessment",
      description: "45-minute movement screen, body metrics review, and training plan.",
      durationMin: 45,
      priceCents: 4900,
      currency: "USD",
      bufferBeforeMin: 5,
      bufferAfterMin: 15,
      maxBookingsPerDay: 8,
      advanceBookingDays: 30,
      cancellationPolicyHours: 24,
      cancellationRulesText: "Free reschedule or cancel up to 24h before start.",
      autoConfirm: true,
      isActive: true,
    },
  });

  const vitalForm = await prisma.appointmentForm.create({
    data: {
      businessId: businessB.id,
      title: "Patient Medical Intake",
      description: "Complete your symptoms & allergy history prior to seeing Dr. Brooks.",
      slug: "patient-intake",
      industryTemplate: doctorTpl.name,
      schemaJson: JSON.stringify(doctorTpl.fields),
      version: 1,
      isPublished: true,
      publishedAt: new Date(),
    },
  });

  await prisma.service.create({
    data: {
      businessId: businessB.id,
      formId: vitalForm.id,
      name: "New Patient Consultation",
      description: "Comprehensive 30-minute primary care consultation.",
      durationMin: 30,
      priceCents: 6000,
      currency: "USD",
      bufferBeforeMin: 0,
      bufferAfterMin: 10,
      maxBookingsPerDay: 12,
      advanceBookingDays: 60,
      cancellationPolicyHours: 12,
      cancellationRulesText: "Please notify us 12 hours in advance.",
      autoConfirm: false,
      isActive: true,
    },
  });

  // Phase 4 Seeded Appointments, CRM & Notifications
  const tomorrow10Utc = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  tomorrow10Utc.setUTCHours(4, 30, 0, 0); // 10:00 AM IST
  const tomorrowEnd = new Date(tomorrow10Utc.getTime() + 45 * 60 * 1000);

  const dayAfter = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  dayAfter.setUTCHours(6, 0, 0, 0);
  const dayAfterEnd = new Date(dayAfter.getTime() + 45 * 60 * 1000);

  await prisma.appointment.createMany({
    data: [
      {
        referenceCode: "APT-PEAK01",
        businessId: businessA.id,
        serviceId: peakfitSvc.id,
        staffId: staffA1.id,
        customerId: customer1.id,
        customerName: customer1.name,
        customerEmail: customer1.email,
        customerPhone: customer1.phone,
        customerTimezone: "Asia/Kolkata",
        startUtc: tomorrow10Utc,
        endUtc: tomorrowEnd,
        blockedStartUtc: new Date(tomorrow10Utc.getTime() - 5 * 60 * 1000),
        blockedEndUtc: new Date(tomorrowEnd.getTime() + 15 * 60 * 1000),
        status: "CONFIRMED",
        formId: peakfitForm.id,
        formResponsesJson: JSON.stringify({
          fit_goals: ["weight_loss", "mobility"],
          fit_weight: 74,
          fit_height: 177,
          fit_exp: "intermediate",
        }),
        internalNotes: "Returning member — focus on lower-back mobility.",
      },
      {
        referenceCode: "APT-PEAK02",
        businessId: businessA.id,
        serviceId: peakfitSvc.id,
        staffId: staffA1.id,
        customerId: customer1.id,
        customerName: customer1.name,
        customerEmail: customer1.email,
        customerPhone: customer1.phone,
        customerTimezone: "Asia/Kolkata",
        startUtc: dayAfter,
        endUtc: dayAfterEnd,
        blockedStartUtc: new Date(dayAfter.getTime() - 5 * 60 * 1000),
        blockedEndUtc: new Date(dayAfterEnd.getTime() + 15 * 60 * 1000),
        status: "PENDING",
        formId: peakfitForm.id,
        formResponsesJson: JSON.stringify({
          fit_goals: ["muscle_gain"],
          fit_weight: 74,
          fit_height: 177,
          fit_exp: "intermediate",
        }),
      },
    ],
  });

  await prisma.customerBusinessProfile.create({
    data: {
      businessId: businessA.id,
      email: customer1.email,
      userId: customer1.id,
      name: customer1.name,
      phone: customer1.phone,
      notes: "Consistent morning attendee; prefers Coach Vikram.",
    },
  });

  await prisma.notification.create({
    data: {
      businessId: businessA.id,
      userId: ownerA.id,
      recipientEmail: ownerA.email,
      channel: "IN_APP",
      eventType: "BOOKING_CONFIRMED",
      title: "Appointment Confirmed (APT-PEAK01)",
      message: "Rohan Verma booked Initial Fitness Assessment.",
    },
  });

  console.log("Seeded SlotCraft AI Phase 2 + 3 + 4 demo data:", {
    admin: admin.email,
    ownerA: ownerA.email,
    ownerB: ownerB.email,
    peakfitBooking: `/book/${businessA.slug}`,
    vitalBooking: `/book/${businessB.slug}`,
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
