import { BusinessStatus, SubscriptionTier } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import { AuthorizationError, requireRoles } from "@/lib/tenant";

export async function getAdminOverview(user: AuthenticatedUser) {
  requireRoles(user, ["PLATFORM_ADMIN"]);

  const [businesses, users, totalBookings] = await Promise.all([
    prisma.business.findMany({
      include: {
        owner: { select: { id: true, name: true, email: true, emailVerifiedAt: true } },
        _count: { select: { staff: true, bookings: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        emailVerifiedAt: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.bookingRecord.count(),
  ]);

  return {
    metrics: {
      totalBusinesses: businesses.length,
      activeBusinesses: businesses.filter((b) => b.status === "ACTIVE").length,
      totalUsers: users.length,
      totalBookings,
      roleBreakdown: {
        PLATFORM_ADMIN: users.filter((u) => u.role === "PLATFORM_ADMIN").length,
        BUSINESS_OWNER: users.filter((u) => u.role === "BUSINESS_OWNER").length,
        STAFF: users.filter((u) => u.role === "STAFF").length,
        CUSTOMER: users.filter((u) => u.role === "CUSTOMER").length,
      },
    },
    businesses,
    users,
  };
}

export async function adminUpdateBusiness(
  user: AuthenticatedUser,
  businessId: string,
  input: { status?: BusinessStatus; subscriptionTier?: SubscriptionTier }
) {
  requireRoles(user, ["PLATFORM_ADMIN"]);
  const existing = await prisma.business.findUnique({ where: { id: businessId } });
  if (!existing) throw new AuthorizationError("Business not found", 404);

  return prisma.business.update({
    where: { id: businessId },
    data: {
      status: input.status ?? existing.status,
      subscriptionTier: input.subscriptionTier ?? existing.subscriptionTier,
    },
  });
}

export async function adminToggleUserActive(
  user: AuthenticatedUser,
  targetUserId: string,
  isActive: boolean
) {
  requireRoles(user, ["PLATFORM_ADMIN"]);
  if (user.id === targetUserId && !isActive) {
    throw new AuthorizationError("Platform admin cannot disable their own account", 400);
  }
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) throw new AuthorizationError("User not found", 404);

  return prisma.user.update({
    where: { id: targetUserId },
    data: { isActive },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });
}
