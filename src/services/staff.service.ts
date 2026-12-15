import { prisma } from "@/lib/prisma";
import { AuthenticatedUser, signSessionToken } from "@/lib/auth";
import { generateRandomToken, hashPassword, hashToken } from "@/lib/crypto";
import { sendTransactionalEmail } from "@/lib/email";
import {
  assertSameBusiness,
  AuthorizationError,
  requireRoles,
  resolveTenantContext,
} from "@/lib/tenant";
import { assertWithinPlanLimit } from "./subscription.service";

const APP_URL = process.env.APP_URL || "http://localhost:3000";

export async function listBusinessStaff(user: AuthenticatedUser) {
  const tenant = resolveTenantContext(user);
  const staffList = await prisma.staffProfile.findMany({
    where: { businessId: tenant.businessId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          timezone: true,
          emailVerifiedAt: true,
          lastLoginAt: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  // Staff members without permission should not see other staff's private contact details
  if (!tenant.isOwner) {
    return staffList.map((s) => ({
      id: s.id,
      title: s.title,
      inviteStatus: s.inviteStatus,
      user: { id: s.user.id, name: s.user.name },
    }));
  }

  return staffList;
}

export async function inviteStaffMember(
  user: AuthenticatedUser,
  input: {
    name: string;
    email: string;
    title: string;
    canViewAllAppointments: boolean;
    canViewCustomerContact: boolean;
    canManageAvailability: boolean;
    canEditServices: boolean;
  }
) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);
  await assertWithinPlanLimit(tenant.businessId, "STAFF");

  const existing = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
  });
  if (existing) {
    throw new AuthorizationError("A user with this email already exists on the platform", 409);
  }

  const rawInviteToken = generateRandomToken();
  const inviteTokenHash = hashToken(rawInviteToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 72); // 72h
  const tempPasswordHash = hashPassword(generateRandomToken());

  const staff = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash: tempPasswordHash,
        role: "STAFF",
        timezone: user.ownedBusiness?.timezone || "UTC",
      },
    });

    return tx.staffProfile.create({
      data: {
        businessId: tenant.businessId,
        userId: newUser.id,
        title: input.title,
        canViewAllAppointments: input.canViewAllAppointments,
        canViewCustomerContact: input.canViewCustomerContact,
        canManageAvailability: input.canManageAvailability,
        canEditServices: input.canEditServices,
        inviteStatus: "INVITED",
        inviteTokenHash,
        inviteExpiresAt: expiresAt,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  });

  const acceptUrl = `${APP_URL}/accept-invite?token=${rawInviteToken}`;
  await sendTransactionalEmail({
    toEmail: input.email.toLowerCase(),
    subject: `You're invited to join ${user.ownedBusiness?.name ?? "a team"} on SlotCraft AI`,
    type: "STAFF_INVITE",
    bodyText: `Hi ${input.name}, accept your staff invitation and set your password here: ${acceptUrl}`,
    actionUrl: acceptUrl,
  });

  return { staff, inviteTokenPreview: rawInviteToken };
}

export async function updateStaffMember(
  user: AuthenticatedUser,
  staffId: string,
  input: {
    title?: string;
    canViewAllAppointments?: boolean;
    canViewCustomerContact?: boolean;
    canManageAvailability?: boolean;
    canEditServices?: boolean;
    inviteStatus?: "INVITED" | "ACTIVE" | "DISABLED";
  }
) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);
  await assertWithinPlanLimit(tenant.businessId, "STAFF");

  const staff = await prisma.staffProfile.findUnique({ where: { id: staffId } });
  if (!staff) {
    throw new AuthorizationError("Staff member not found", 404);
  }
  assertSameBusiness(tenant, staff.businessId);

  return prisma.staffProfile.update({
    where: { id: staff.id },
    data: {
      title: input.title ?? staff.title,
      canViewAllAppointments: input.canViewAllAppointments ?? staff.canViewAllAppointments,
      canViewCustomerContact: input.canViewCustomerContact ?? staff.canViewCustomerContact,
      canManageAvailability: input.canManageAvailability ?? staff.canManageAvailability,
      canEditServices: input.canEditServices ?? staff.canEditServices,
      inviteStatus: input.inviteStatus ?? staff.inviteStatus,
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });
}

export async function acceptStaffInvite(input: {
  token: string;
  name?: string;
  password: string;
}) {
  const tokenHash = hashToken(input.token);
  const staff = await prisma.staffProfile.findUnique({
    where: { inviteTokenHash: tokenHash },
    include: { user: true },
  });

  if (!staff || !staff.inviteExpiresAt || staff.inviteExpiresAt < new Date()) {
    throw new AuthorizationError("Invitation link is invalid or expired", 400);
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: staff.userId },
      data: {
        name: input.name?.trim() || staff.user.name,
        passwordHash: hashPassword(input.password),
        emailVerifiedAt: new Date(),
        lastLoginAt: new Date(),
      },
    }),
    prisma.staffProfile.update({
      where: { id: staff.id },
      data: {
        inviteStatus: "ACTIVE",
        inviteTokenHash: null,
        inviteExpiresAt: null,
      },
    }),
  ]);

  const sessionToken = await signSessionToken({
    sub: staff.user.id,
    role: "STAFF",
    email: staff.user.email,
  });

  return { accepted: true, sessionToken, redirectTo: "/dashboard" };
}

export async function getStaffSelfProfile(user: AuthenticatedUser) {
  requireRoles(user, ["STAFF"]);
  const profile = await prisma.staffProfile.findUnique({
    where: { userId: user.id },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          timezone: true,
          emailVerifiedAt: true,
        },
      },
      business: {
        select: { id: true, name: true, slug: true, industry: true },
      },
    },
  });
  if (!profile) throw new AuthorizationError("Staff profile not found", 404);
  return profile;
}

export async function updateStaffSelfProfile(
  user: AuthenticatedUser,
  input: {
    name: string;
    phone?: string | null;
    timezone: string;
    title: string;
    bio?: string | null;
    availabilityJson?: string;
  }
) {
  requireRoles(user, ["STAFF"]);
  const existing = await prisma.staffProfile.findUnique({
    where: { userId: user.id },
  });
  if (!existing) throw new AuthorizationError("Staff profile not found", 404);

  if (input.availabilityJson !== undefined && !existing.canManageAvailability) {
    throw new AuthorizationError(
      "You are not authorized by the business owner to modify availability",
      403
    );
  }

  return prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        name: input.name,
        phone: input.phone || null,
        timezone: input.timezone,
      },
    });
    return tx.staffProfile.update({
      where: { id: existing.id },
      data: {
        title: input.title,
        bio: input.bio || null,
        availabilityJson: input.availabilityJson ?? existing.availabilityJson,
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, timezone: true } },
      },
    });
  });
}
