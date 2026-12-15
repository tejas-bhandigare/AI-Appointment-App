import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import { requireRoles, resolveTenantContext } from "@/lib/tenant";

export async function getBusinessDashboardData(user: AuthenticatedUser) {
  const tenant = resolveTenantContext(user);

  const whereClause =
    tenant.isOwner || tenant.permissions.canViewAllAppointments
      ? { businessId: tenant.businessId }
      : { businessId: tenant.businessId, staffId: tenant.staffProfileId! };

  const [business, staffCount, bookings] = await Promise.all([
    prisma.business.findUniqueOrThrow({
      where: { id: tenant.businessId },
      select: {
        id: true,
        name: true,
        slug: true,
        industry: true,
        timezone: true,
        currency: true,
        brandColor: true,
        onboardingCompleted: true,
        subscriptionTier: true,
        status: true,
      },
    }),
    prisma.staffProfile.count({
      where: { businessId: tenant.businessId, inviteStatus: { not: "DISABLED" } },
    }),
    prisma.bookingRecord.findMany({
      where: whereClause,
      include: {
        customer: {
          select: { id: true, name: true, email: true, phone: true },
        },
        staff: {
          select: { id: true, title: true, user: { select: { name: true } } },
        },
      },
      orderBy: { scheduledAt: "asc" },
      take: 20,
    }),
  ]);

  const sanitizedBookings = bookings.map((b) => ({
    id: b.id,
    businessId: b.businessId,
    serviceName: b.serviceName,
    scheduledAt: b.scheduledAt,
    status: b.status,
    staffName: b.staff?.user.name ?? "Unassigned",
    internalNotes: tenant.permissions.canViewCustomerContact ? b.internalNotes : null,
    customer: {
      id: b.customer.id,
      name: b.customer.name,
      email: tenant.permissions.canViewCustomerContact ? b.customer.email : null,
      phone: tenant.permissions.canViewCustomerContact ? b.customer.phone : null,
    },
  }));

  return {
    business,
    roleContext: {
      isOwner: tenant.isOwner,
      permissions: tenant.permissions,
    },
    stats: {
      staffCount,
      visibleBookingsCount: sanitizedBookings.length,
      confirmedCount: sanitizedBookings.filter((b) => b.status === "CONFIRMED").length,
      pendingCount: sanitizedBookings.filter((b) => b.status === "PENDING").length,
    },
    bookings: sanitizedBookings,
  };
}

export async function getCustomerBookings(user: AuthenticatedUser) {
  requireRoles(user, ["CUSTOMER"]);
  const bookings = await prisma.bookingRecord.findMany({
    where: { customerId: user.id },
    include: {
      business: {
        select: { id: true, name: true, slug: true, industry: true, timezone: true },
      },
      staff: {
        select: { id: true, title: true, user: { select: { name: true } } },
      },
    },
    orderBy: { scheduledAt: "asc" },
  });

  // Never expose internalNotes to customers
  return bookings.map((b) => ({
    id: b.id,
    serviceName: b.serviceName,
    scheduledAt: b.scheduledAt,
    status: b.status,
    business: b.business,
    staffName: b.staff?.user.name ?? "Assigned Specialist",
  }));
}
