import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import { requireRoles, resolveTenantContext } from "@/lib/tenant";

export async function recordAuditLog(params: {
  businessId?: string | null;
  actorUserId?: string | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
}) {
  return prisma.auditLog.create({
    data: {
      businessId: params.businessId ?? null,
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail,
      actorRole: params.actorRole,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId ?? null,
      ipAddress: params.ipAddress ?? null,
      detailsJson: JSON.stringify(params.details ?? {}),
    },
  });
}

export async function listAuditLogs(user: AuthenticatedUser) {
  if (user.role === "PLATFORM_ADMIN") {
    return prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }

  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);
  return prisma.auditLog.findMany({
    where: { businessId: tenant.businessId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
