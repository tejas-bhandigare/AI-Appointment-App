import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import {
  assertSameBusiness,
  AuthorizationError,
  resolveTenantContext,
} from "@/lib/tenant";

export async function listBusinessServices(user: AuthenticatedUser) {
  const tenant = resolveTenantContext(user);
  return prisma.service.findMany({
    where: { businessId: tenant.businessId },
    include: {
      form: {
        select: { id: true, title: true, slug: true, isPublished: true },
      },
      _count: { select: { formSubmissions: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createService(
  user: AuthenticatedUser,
  input: {
    name: string;
    description?: string | null;
    durationMin: number;
    priceCents: number;
    currency: string;
    availabilityJson: string;
    bufferBeforeMin: number;
    bufferAfterMin: number;
    maxBookingsPerDay?: number | null;
    advanceBookingDays: number;
    cancellationPolicyHours: number;
    cancellationRulesText?: string | null;
    autoConfirm: boolean;
    isActive: boolean;
    formId?: string | null;
  }
) {
  const tenant = resolveTenantContext(user);
  if (!tenant.isOwner && !tenant.permissions.canEditServices) {
    throw new AuthorizationError("You do not have permission to create services", 403);
  }

  if (input.formId) {
    const form = await prisma.appointmentForm.findUnique({
      where: { id: input.formId },
    });
    if (!form) throw new AuthorizationError("Linked form not found", 404);
    assertSameBusiness(tenant, form.businessId);
  }

  return prisma.service.create({
    data: {
      businessId: tenant.businessId,
      name: input.name,
      description: input.description || null,
      durationMin: input.durationMin,
      priceCents: input.priceCents,
      currency: input.currency,
      availabilityJson: input.availabilityJson,
      bufferBeforeMin: input.bufferBeforeMin,
      bufferAfterMin: input.bufferAfterMin,
      maxBookingsPerDay: input.maxBookingsPerDay ?? null,
      advanceBookingDays: input.advanceBookingDays,
      cancellationPolicyHours: input.cancellationPolicyHours,
      cancellationRulesText: input.cancellationRulesText || null,
      autoConfirm: input.autoConfirm,
      isActive: input.isActive,
      formId: input.formId || null,
    },
    include: {
      form: { select: { id: true, title: true, slug: true, isPublished: true } },
    },
  });
}

export async function updateService(
  user: AuthenticatedUser,
  serviceId: string,
  input: Partial<{
    name: string;
    description: string | null;
    durationMin: number;
    priceCents: number;
    currency: string;
    availabilityJson: string;
    bufferBeforeMin: number;
    bufferAfterMin: number;
    maxBookingsPerDay: number | null;
    advanceBookingDays: number;
    cancellationPolicyHours: number;
    cancellationRulesText: string | null;
    autoConfirm: boolean;
    isActive: boolean;
    formId: string | null;
  }>
) {
  const tenant = resolveTenantContext(user);
  if (!tenant.isOwner && !tenant.permissions.canEditServices) {
    throw new AuthorizationError("You do not have permission to edit services", 403);
  }

  const existing = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!existing) throw new AuthorizationError("Service not found", 404);
  assertSameBusiness(tenant, existing.businessId);

  if (input.formId) {
    const form = await prisma.appointmentForm.findUnique({
      where: { id: input.formId },
    });
    if (!form) throw new AuthorizationError("Linked form not found", 404);
    assertSameBusiness(tenant, form.businessId);
  }

  return prisma.service.update({
    where: { id: existing.id },
    data: {
      ...input,
      formId: input.formId === undefined ? existing.formId : input.formId || null,
    },
    include: {
      form: { select: { id: true, title: true, slug: true, isPublished: true } },
    },
  });
}

export async function deleteService(user: AuthenticatedUser, serviceId: string) {
  const tenant = resolveTenantContext(user);
  if (!tenant.isOwner && !tenant.permissions.canEditServices) {
    throw new AuthorizationError("You do not have permission to delete services", 403);
  }
  const existing = await prisma.service.findUnique({ where: { id: serviceId } });
  if (!existing) throw new AuthorizationError("Service not found", 404);
  assertSameBusiness(tenant, existing.businessId);

  await prisma.service.delete({ where: { id: existing.id } });
  return { deleted: true };
}
