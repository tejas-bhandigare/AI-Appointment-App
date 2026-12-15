import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import { requireRoles, resolveTenantContext } from "@/lib/tenant";
import { recordAuditLog } from "./audit.service";

export async function exportTenantBackup(user: AuthenticatedUser) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);

  const [
    business,
    services,
    forms,
    schedules,
    blockedTimes,
    appointments,
    customers,
    payments,
  ] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: tenant.businessId } }),
    prisma.service.findMany({ where: { businessId: tenant.businessId } }),
    prisma.appointmentForm.findMany({ where: { businessId: tenant.businessId } }),
    prisma.availabilitySchedule.findMany({ where: { businessId: tenant.businessId } }),
    prisma.blockedTime.findMany({ where: { businessId: tenant.businessId } }),
    prisma.appointment.findMany({ where: { businessId: tenant.businessId } }),
    prisma.customerBusinessProfile.findMany({ where: { businessId: tenant.businessId } }),
    prisma.paymentTransaction.findMany({ where: { businessId: tenant.businessId } }),
  ]);

  await recordAuditLog({
    businessId: tenant.businessId,
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: "BACKUP_EXPORTED",
    resourceType: "Business",
    resourceId: tenant.businessId,
  });

  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: "6.0",
    tenantId: tenant.businessId,
    data: {
      business,
      services,
      forms,
      schedules,
      blockedTimes,
      appointments,
      customers,
      payments,
    },
  };
}
