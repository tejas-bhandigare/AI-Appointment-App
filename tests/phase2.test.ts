import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/crypto";
import { getCurrentUserFromToken, signSessionToken } from "../src/lib/auth";
import {
  changeUserPassword,
  loginUser,
  registerUser,
  requestPasswordReset,
  resetPasswordWithToken,
  verifyEmailToken,
} from "../src/services/auth.service";
import {
  getBusinessProfile,
  getCustomerProfile,
  updateBusinessProfile,
  updateCustomerProfile,
  updateOnboardingState,
} from "../src/services/profile.service";
import {
  acceptStaffInvite,
  inviteStaffMember,
  listBusinessStaff,
  updateStaffMember,
  updateStaffSelfProfile,
} from "../src/services/staff.service";
import {
  getBusinessDashboardData,
  getCustomerBookings,
} from "../src/services/dashboard.service";
import { adminUpdateBusiness, getAdminOverview } from "../src/services/admin.service";
import { AuthorizationError } from "../src/lib/tenant";

async function hydrateUser(userId: string) {
  const token = await signSessionToken({
    sub: userId,
    role: "CUSTOMER",
    email: "hydrated@local",
  });
  const user = await getCurrentUserFromToken(token);
  if (!user) throw new Error("Failed to hydrate user");
  return user;
}

describe("Phase 2 — Core Application, Auth, RBAC & Multi-Tenant Isolation", () => {
  beforeAll(async () => {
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
  let businessBId = "";
  let staffA1Id = "";
  let staffA1UserId = "";
  let staffA2UserId = "";
  let customer1Id = "";
  let customer2Id = "";
  let adminUserId = "";

  it("1. Registers Business Owner, verifies email, and completes onboarding", async () => {
    const reg = await registerUser({
      name: "Owner Alpha",
      email: "owner.alpha@example.com",
      password: "Password1",
      accountType: "BUSINESS_OWNER",
      businessName: "Alpha Studio",
      timezone: "Asia/Kolkata",
    });

    expect(reg.user.role).toBe("BUSINESS_OWNER");
    expect(reg.redirectTo).toBe("/onboarding");
    expect(reg.user.ownedBusiness?.slug).toBe("alpha-studio");

    ownerAId = reg.user.id;
    businessAId = reg.user.ownedBusiness!.id;

    // Duplicate email rejected
    await expect(
      registerUser({
        name: "Dup",
        email: "owner.alpha@example.com",
        password: "Password1",
        accountType: "BUSINESS_OWNER",
      })
    ).rejects.toThrow(AuthorizationError);

    // Email verification succeeds once and cannot be reused
    const ver = await verifyEmailToken(reg.verificationTokenPreview);
    expect(ver.verified).toBe(true);
    await expect(verifyEmailToken(reg.verificationTokenPreview)).rejects.toThrow(
      AuthorizationError
    );

    // Complete onboarding
    const ownerUser = await hydrateUser(ownerAId);
    const updatedBiz = await updateOnboardingState(ownerUser, {
      step: 4,
      complete: true,
      industry: "Fitness Trainers & Gyms",
      slug: "alpha-fit",
    });
    expect(updatedBiz.onboardingCompleted).toBe(true);
    expect(updatedBiz.slug).toBe("alpha-fit");
  });

  it("2. Registers Customer accounts and second isolated Business Owner B", async () => {
    const cust1 = await registerUser({
      name: "Customer One",
      email: "cust1@example.com",
      password: "Password1",
      accountType: "CUSTOMER",
    });
    expect(cust1.user.role).toBe("CUSTOMER");
    expect(cust1.redirectTo).toBe("/customer/dashboard");
    customer1Id = cust1.user.id;

    const cust2 = await registerUser({
      name: "Customer Two",
      email: "cust2@example.com",
      password: "Password1",
      accountType: "CUSTOMER",
    });
    customer2Id = cust2.user.id;

    const ownerB = await registerUser({
      name: "Owner Beta",
      email: "owner.beta@example.com",
      password: "Password1",
      accountType: "BUSINESS_OWNER",
      businessName: "Beta Clinic",
    });
    ownerBId = ownerB.user.id;
    businessBId = ownerB.user.ownedBusiness!.id;

    const admin = await prisma.user.create({
      data: {
        name: "Platform Admin",
        email: "admin@test.local",
        passwordHash: hashPassword("Admin1234"),
        role: "PLATFORM_ADMIN",
        emailVerifiedAt: new Date(),
      },
    });
    adminUserId = admin.id;
  });

  it("3. Handles Forgot Password, Reset Password, and Login validation", async () => {
    const resetReq = await requestPasswordReset("cust1@example.com");
    expect(resetReq.resetTokenPreview).toBeTruthy();

    await resetPasswordWithToken(resetReq.resetTokenPreview!, "NewPassword9");

    // Old password fails
    await expect(
      loginUser({ email: "cust1@example.com", password: "Password1" })
    ).rejects.toThrow(AuthorizationError);

    // New password succeeds
    const logged = await loginUser({
      email: "cust1@example.com",
      password: "NewPassword9",
    });
    expect(logged.user.email).toBe("cust1@example.com");

    // Change password via authenticated account management
    await changeUserPassword(customer1Id, "NewPassword9", "FinalPass8");
    const loggedAgain = await loginUser({
      email: "cust1@example.com",
      password: "FinalPass8",
    });
    expect(loggedAgain.user.id).toBe(customer1Id);
  });

  it("4. Invites Staff, activates via token, and enforces granular permissions", async () => {
    const ownerA = await hydrateUser(ownerAId);

    const inv1 = await inviteStaffMember(ownerA, {
      name: "Staff One",
      email: "staff1@alpha.com",
      title: "Coach",
      canViewAllAppointments: false,
      canViewCustomerContact: true,
      canManageAvailability: true,
      canEditServices: false,
    });
    staffA1Id = inv1.staff.id;

    // Cannot login before accepting invite
    await expect(
      loginUser({ email: "staff1@alpha.com", password: "StaffPassword1" })
    ).rejects.toThrow(AuthorizationError);

    // Accept invite
    const accepted1 = await acceptStaffInvite({
      token: inv1.inviteTokenPreview,
      password: "StaffPassword1",
    });
    expect(accepted1.accepted).toBe(true);
    staffA1UserId = inv1.staff.user.id;

    // Second staff with masked contact & locked availability
    const inv2 = await inviteStaffMember(ownerA, {
      name: "Staff Two",
      email: "staff2@alpha.com",
      title: "Reception",
      canViewAllAppointments: true,
      canViewCustomerContact: false,
      canManageAvailability: false,
      canEditServices: false,
    });
    await acceptStaffInvite({
      token: inv2.inviteTokenPreview,
      password: "StaffPassword2",
    });
    staffA2UserId = inv2.staff.user.id;

    // Staff 2 cannot modify availability when locked by owner
    const staff2User = await hydrateUser(staffA2UserId);
    await expect(
      updateStaffSelfProfile(staff2User, {
        name: "Staff Two",
        timezone: "UTC",
        title: "Reception",
        availabilityJson: '{"mon":"9-5"}',
      })
    ).rejects.toThrow(AuthorizationError);

    // Staff 1 CAN update own profile & availability
    const staff1User = await hydrateUser(staffA1UserId);
    const updatedStaff1 = await updateStaffSelfProfile(staff1User, {
      name: "Coach One Updated",
      timezone: "Asia/Kolkata",
      title: "Head Coach",
      bio: "Strength & mobility",
      availabilityJson: '{"mon":"08:00-16:00"}',
    });
    expect(updatedStaff1.title).toBe("Head Coach");
  });

  it("5. Enforces strict multi-tenant business isolation, staff scoping, and customer isolation", async () => {
    // Seed sample Phase 2 booking preview records across Business A, Business B, Customer 1, Customer 2
    await prisma.bookingRecord.createMany({
      data: [
        {
          businessId: businessAId,
          customerId: customer1Id,
          staffId: staffA1Id,
          serviceName: "Alpha Session for Cust 1",
          scheduledAt: new Date(),
          status: "CONFIRMED",
          internalNotes: "Secret Alpha Note 1",
        },
        {
          businessId: businessAId,
          customerId: customer2Id,
          staffId: null,
          serviceName: "Alpha Session for Cust 2",
          scheduledAt: new Date(),
          status: "PENDING",
          internalNotes: "Secret Alpha Note 2",
        },
        {
          businessId: businessBId,
          customerId: customer1Id,
          staffId: null,
          serviceName: "Beta Clinical Visit",
          scheduledAt: new Date(),
          status: "CONFIRMED",
          internalNotes: "Confidential Beta Note",
        },
      ],
    });

    const ownerA = await hydrateUser(ownerAId);
    const ownerB = await hydrateUser(ownerBId);
    const staff1 = await hydrateUser(staffA1UserId);
    const staff2 = await hydrateUser(staffA2UserId);
    const cust1 = await hydrateUser(customer1Id);
    const cust2 = await hydrateUser(customer2Id);

    // Business A sees ONLY Business A records (2), never Business B
    const dashA = await getBusinessDashboardData(ownerA);
    expect(dashA.bookings).toHaveLength(2);
    expect(dashA.bookings.every((b) => b.businessId === businessAId)).toBe(true);

    // Business B sees ONLY Business B records (1), never Business A
    const dashB = await getBusinessDashboardData(ownerB);
    expect(dashB.bookings).toHaveLength(1);
    expect(dashB.bookings[0].serviceName).toBe("Beta Clinical Visit");

    // Owner B cannot mutate Owner A's staff member
    await expect(
      updateStaffMember(ownerB, staffA1Id, { title: "Hijacked" })
    ).rejects.toThrow(AuthorizationError);

    // Owner B cannot see Owner A's staff list
    const staffListB = await listBusinessStaff(ownerB);
    expect(staffListB).toHaveLength(0);

    // Staff 1 (assigned only) sees ONLY 1 booking (assigned to staffA1Id)
    const dashStaff1 = await getBusinessDashboardData(staff1);
    expect(dashStaff1.bookings).toHaveLength(1);
    expect(dashStaff1.bookings[0].customer.email).toBe("cust1@example.com");

    // Staff 2 (all appointments, NO customer contact) sees 2 bookings with contact & notes masked
    const dashStaff2 = await getBusinessDashboardData(staff2);
    expect(dashStaff2.bookings).toHaveLength(2);
    expect(dashStaff2.bookings[0].customer.email).toBeNull();
    expect(dashStaff2.bookings[0].internalNotes).toBeNull();

    // Customer 1 sees ONLY Customer 1's bookings (2 across Alpha + Beta), no internal notes
    const cust1Bookings = await getCustomerBookings(cust1);
    expect(cust1Bookings).toHaveLength(2);
    expect((cust1Bookings[0] as Record<string, unknown>).internalNotes).toBeUndefined();

    // Customer 2 sees ONLY Customer 2's booking (1)
    const cust2Bookings = await getCustomerBookings(cust2);
    expect(cust2Bookings).toHaveLength(1);
    expect(cust2Bookings[0].serviceName).toBe("Alpha Session for Cust 2");
  });

  it("6. Enforces RBAC boundaries across Admin, Owner, Staff, and Customer", async () => {
    const ownerA = await hydrateUser(ownerAId);
    const staff1 = await hydrateUser(staffA1UserId);
    const cust1 = await hydrateUser(customer1Id);
    const admin = await hydrateUser(adminUserId);

    // Non-admins rejected from Admin Overview
    await expect(getAdminOverview(ownerA)).rejects.toThrow(AuthorizationError);
    await expect(getAdminOverview(staff1)).rejects.toThrow(AuthorizationError);
    await expect(getAdminOverview(cust1)).rejects.toThrow(AuthorizationError);

    // Admin succeeds
    const overview = await getAdminOverview(admin);
    expect(overview.metrics.totalBusinesses).toBe(2);
    const suspended = await adminUpdateBusiness(admin, businessBId, {
      status: "SUSPENDED",
    });
    expect(suspended.status).toBe("SUSPENDED");

    // Staff & Customer cannot update business profile or invite staff
    await expect(
      updateBusinessProfile(staff1, {
        name: "Hacked",
        slug: "alpha-fit",
        industry: "Fitness",
        timezone: "UTC",
        currency: "USD",
        brandColor: "#4F46E5",
      })
    ).rejects.toThrow(AuthorizationError);

    await expect(
      inviteStaffMember(cust1, {
        name: "Fake",
        email: "fake@example.com",
        title: "Coach",
        canViewAllAppointments: true,
        canViewCustomerContact: true,
        canManageAvailability: true,
        canEditServices: true,
      })
    ).rejects.toThrow(AuthorizationError);

    // Customer cannot access Business Dashboard
    await expect(getBusinessDashboardData(cust1)).rejects.toThrow(AuthorizationError);

    // Owner cannot access Customer Profile endpoint
    await expect(getCustomerProfile(ownerA)).rejects.toThrow(AuthorizationError);
  });

  it("7. Verifies account profile updates (Business Profile & Customer Profile)", async () => {
    const ownerA = await hydrateUser(ownerAId);
    const cust1 = await hydrateUser(customer1Id);

    const updatedBiz = await updateBusinessProfile(ownerA, {
      name: "Alpha Fit Pro",
      slug: "alpha-fit",
      industry: "Fitness Trainers & Gyms",
      timezone: "Asia/Kolkata",
      currency: "INR",
      description: "Updated studio bio",
      address: "Bengaluru",
      phone: "+91 99999 00000",
      contactEmail: "hello@alphafit.com",
      brandColor: "#10B981",
    });
    expect(updatedBiz.name).toBe("Alpha Fit Pro");
    expect(updatedBiz.currency).toBe("INR");

    const fetchedBiz = await getBusinessProfile(ownerA);
    expect(fetchedBiz.brandColor).toBe("#10B981");

    await updateCustomerProfile(cust1, {
      name: "Customer One Updated",
      phone: "+91 88888 77777",
      timezone: "Asia/Kolkata",
      defaultAddress: "Indiranagar",
      emailReminders: false,
      inAppReminders: true,
    });
    const fetchedCust = await getCustomerProfile(cust1);
    expect(fetchedCust.name).toBe("Customer One Updated");
    expect(fetchedCust.customerProfile?.emailReminders).toBe(false);
  });
});
