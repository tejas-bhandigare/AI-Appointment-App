import { randomBytes } from "node:crypto";
import { AppointmentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import { parseSchemaJson, validateFormResponses } from "@/lib/form-schema";
import {
  assertSameBusiness,
  AuthorizationError,
  requireRoles,
  resolveTenantContext,
} from "@/lib/tenant";
import { getDateStringInTz } from "@/lib/timezone";
import { getRealTimeAvailableSlots } from "./availability.service";
import { dispatchAppointmentNotification } from "./notification.service";
import { assertWithinPlanLimit } from "./subscription.service";

// Per-business async lock queue to guarantee atomic simultaneous-booking serialization
const bookingLocks = new Map<string, Promise<unknown>>();

async function withBusinessBookingLock<T>(
  businessId: string,
  fn: () => Promise<T>
): Promise<T> {
  const prev = bookingLocks.get(businessId) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => next);
  bookingLocks.set(businessId, chained);

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (bookingLocks.get(businessId) === chained) {
      bookingLocks.delete(businessId);
    }
  }
}

function generateReferenceCode(): string {
  return `APT-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function createPublicAppointment(
  businessSlug: string,
  input: {
    serviceId: string;
    staffId?: string | null;
    startUtc: string;
    customerName: string;
    customerEmail: string;
    customerPhone?: string | null;
    customerTimezone: string;
    responses: Record<string, unknown>;
    uploadedFiles?: Array<{
      fieldId: string;
      name: string;
      url: string;
      mimeType: string;
      sizeBytes: number;
    }>;
  },
  authenticatedUser?: AuthenticatedUser | null
) {
  const business = await prisma.business.findUnique({
    where: { slug: businessSlug },
    include: { owner: { select: { id: true, email: true } } },
  });
  if (!business || business.status === "SUSPENDED") {
    throw new AuthorizationError("Business not found", 404);
  }
  await assertWithinPlanLimit(business.id, "BOOKINGS");

  const service = await prisma.service.findUnique({
    where: { id: input.serviceId },
    include: { form: true },
  });
  if (!service || service.businessId !== business.id || !service.isActive) {
    throw new AuthorizationError("Service not found or inactive", 404);
  }

  // Validate dynamic form responses if a form is linked
  let formVersion = 1;
  if (service.form) {
    formVersion = service.form.version;
    const fields = parseSchemaJson(service.form.schemaJson);
    const fieldErrors = validateFormResponses(fields, input.responses || {});
    if (Object.keys(fieldErrors).length > 0) {
      return { ok: false as const, fieldErrors };
    }
  }

  const requestedStart = new Date(input.startUtc);
  if (Number.isNaN(requestedStart.getTime())) {
    throw new AuthorizationError("Invalid appointment start time", 400);
  }

  const bizDateStr = getDateStringInTz(requestedStart, business.timezone || "UTC");

  const created = await withBusinessBookingLock(business.id, async () => {
    // Re-check real-time slot availability under lock
    const avail = await getRealTimeAvailableSlots({
      businessSlug: business.slug,
      serviceId: service.id,
      dateStr: bizDateStr,
      staffId: input.staffId || null,
      customerTimezone: input.customerTimezone,
    });

    const matchedSlot = avail.slots.find(
      (s) => s.startUtc === requestedStart.toISOString()
    );
    if (!matchedSlot) {
      throw new AuthorizationError(
        "This time slot is no longer available. Please choose another time.",
        409
      );
    }

    const startUtc = new Date(matchedSlot.startUtc);
    const endUtc = new Date(matchedSlot.endUtc);
    const blockedStartUtc = new Date(
      startUtc.getTime() - service.bufferBeforeMin * 60 * 1000
    );
    const blockedEndUtc = new Date(
      endUtc.getTime() + service.bufferAfterMin * 60 * 1000
    );

    const linkedCustomer =
      authenticatedUser?.role === "CUSTOMER"
        ? authenticatedUser
        : await prisma.user.findUnique({
            where: { email: input.customerEmail.toLowerCase() },
            select: { id: true, role: true },
          });

    const resolvedCustomerId =
      linkedCustomer && linkedCustomer.role === "CUSTOMER" ? linkedCustomer.id : null;

    const status: AppointmentStatus = service.autoConfirm ? "CONFIRMED" : "PENDING";

    const appointment = await prisma.$transaction(async (tx) => {
      // Secondary DB overlap check inside transaction
      const overlap = await tx.appointment.findFirst({
        where: {
          businessId: business.id,
          status: { notIn: ["CANCELLED", "REJECTED"] },
          ...(matchedSlot.staffId ? { staffId: matchedSlot.staffId } : {}),
          blockedStartUtc: { lt: blockedEndUtc },
          blockedEndUtc: { gt: blockedStartUtc },
        },
      });
      if (overlap) {
        throw new AuthorizationError(
          "This time slot was just booked by another customer.",
          409
        );
      }

      const apt = await tx.appointment.create({
        data: {
          referenceCode: generateReferenceCode(),
          businessId: business.id,
          serviceId: service.id,
          staffId: matchedSlot.staffId,
          customerId: resolvedCustomerId,
          customerName: input.customerName,
          customerEmail: input.customerEmail.toLowerCase(),
          customerPhone: input.customerPhone || null,
          customerTimezone: input.customerTimezone || business.timezone,
          startUtc,
          endUtc,
          blockedStartUtc,
          blockedEndUtc,
          status,
          formId: service.formId,
          formVersion,
          formResponsesJson: JSON.stringify(input.responses || {}),
          uploadedFilesJson: JSON.stringify(input.uploadedFiles || []),
        },
        include: {
          service: true,
          staff: { include: { user: { select: { name: true } } } },
        },
      });

      // Keep CRM customer directory synchronized
      await tx.customerBusinessProfile.upsert({
        where: {
          businessId_email: {
            businessId: business.id,
            email: input.customerEmail.toLowerCase(),
          },
        },
        update: {
          name: input.customerName,
          phone: input.customerPhone || undefined,
          userId: resolvedCustomerId ?? undefined,
        },
        create: {
          businessId: business.id,
          email: input.customerEmail.toLowerCase(),
          name: input.customerName,
          phone: input.customerPhone || null,
          userId: resolvedCustomerId,
        },
      });

      return apt;
    });

    return appointment;
  });

  await dispatchAppointmentNotification({
    businessId: business.id,
    businessName: business.name,
    ownerUserId: business.owner.id,
    ownerEmail: business.owner.email,
    appointmentId: created.id,
    referenceCode: created.referenceCode,
    serviceName: created.service.name,
    startUtc: created.startUtc,
    customerUserId: created.customerId,
    customerName: created.customerName,
    customerEmail: created.customerEmail,
    customerPhone: created.customerPhone,
    customerTimezone: created.customerTimezone,
    businessTimezone: business.timezone,
    eventType: created.status === "CONFIRMED" ? "BOOKING_CONFIRMED" : "BOOKING_PENDING",
  });

  return { ok: true as const, appointment: created };
}

export async function listBusinessAppointments(
  user: AuthenticatedUser,
  filters?: {
    status?: string;
    staffId?: string;
    serviceId?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
  }
) {
  const tenant = resolveTenantContext(user);

  const where: Record<string, unknown> = {
    businessId: tenant.businessId,
  };

  if (!tenant.isOwner && !tenant.permissions.canViewAllAppointments) {
    where.staffId = tenant.staffProfileId;
  } else if (filters?.staffId) {
    where.staffId = filters.staffId;
  }

  if (filters?.status && filters.status !== "ALL") {
    where.status = filters.status;
  }
  if (filters?.serviceId) {
    where.serviceId = filters.serviceId;
  }
  if (filters?.startDate || filters?.endDate) {
    where.startUtc = {
      ...(filters.startDate ? { gte: new Date(filters.startDate) } : {}),
      ...(filters.endDate ? { lte: new Date(filters.endDate) } : {}),
    };
  }
  if (filters?.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { customerName: { contains: q } },
      { customerEmail: { contains: q } },
      { referenceCode: { contains: q } },
    ];
  }

  const rows = await prisma.appointment.findMany({
    where,
    include: {
      service: { select: { id: true, name: true, durationMin: true, priceCents: true, currency: true } },
      staff: { select: { id: true, title: true, user: { select: { name: true } } } },
      form: { select: { id: true, title: true, schemaJson: true } },
    },
    orderBy: { startUtc: "asc" },
    take: 200,
  });

  return rows.map((a) => ({
    ...a,
    customerEmail: tenant.permissions.canViewCustomerContact ? a.customerEmail : "Masked",
    customerPhone: tenant.permissions.canViewCustomerContact ? a.customerPhone : null,
    internalNotes: tenant.permissions.canViewCustomerContact ? a.internalNotes : null,
    formResponses: tenant.permissions.canViewCustomerContact
      ? (JSON.parse(a.formResponsesJson) as Record<string, unknown>)
      : {},
    formFields: a.form ? parseSchemaJson(a.form.schemaJson) : [],
  }));
}

export async function updateBusinessAppointment(
  user: AuthenticatedUser,
  appointmentId: string,
  input: {
    action: "ACCEPT" | "REJECT" | "COMPLETE" | "NO_SHOW" | "CANCEL" | "RESCHEDULE" | "NOTES";
    internalNotes?: string;
    reason?: string;
    newStartUtc?: string;
    newStaffId?: string | null;
  }
) {
  const tenant = resolveTenantContext(user);
  const existing = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      business: { include: { owner: { select: { id: true, email: true } } } },
      service: true,
    },
  });
  if (!existing) throw new AuthorizationError("Appointment not found", 404);
  assertSameBusiness(tenant, existing.businessId);

  if (
    !tenant.isOwner &&
    !tenant.permissions.canViewAllAppointments &&
    existing.staffId !== tenant.staffProfileId
  ) {
    throw new AuthorizationError("You can only manage your assigned appointments", 403);
  }

  if (input.action === "NOTES") {
    return prisma.appointment.update({
      where: { id: existing.id },
      data: { internalNotes: input.internalNotes ?? "" },
    });
  }

  if (input.action === "RESCHEDULE") {
    if (!input.newStartUtc) {
      throw new AuthorizationError("New start time is required to reschedule", 400);
    }
    const targetStart = new Date(input.newStartUtc);
    const bizDateStr = getDateStringInTz(targetStart, existing.business.timezone || "UTC");

    const updated = await withBusinessBookingLock(existing.businessId, async () => {
      const avail = await getRealTimeAvailableSlots({
        businessSlug: existing.business.slug,
        serviceId: existing.serviceId,
        dateStr: bizDateStr,
        staffId: input.newStaffId !== undefined ? input.newStaffId : existing.staffId,
        customerTimezone: existing.customerTimezone,
        excludeAppointmentId: existing.id,
      });

      const slot = avail.slots.find((s) => s.startUtc === targetStart.toISOString());
      if (!slot) {
        throw new AuthorizationError("Selected reschedule slot is not available", 409);
      }

      const startUtc = new Date(slot.startUtc);
      const endUtc = new Date(slot.endUtc);
      const blockedStartUtc = new Date(
        startUtc.getTime() - existing.service.bufferBeforeMin * 60 * 1000
      );
      const blockedEndUtc = new Date(
        endUtc.getTime() + existing.service.bufferAfterMin * 60 * 1000
      );

      return prisma.appointment.update({
        where: { id: existing.id },
        data: {
          startUtc,
          endUtc,
          blockedStartUtc,
          blockedEndUtc,
          staffId: slot.staffId,
          status: "CONFIRMED",
        },
      });
    });

    await dispatchAppointmentNotification({
      businessId: existing.businessId,
      businessName: existing.business.name,
      ownerUserId: existing.business.owner.id,
      ownerEmail: existing.business.owner.email,
      appointmentId: existing.id,
      referenceCode: existing.referenceCode,
      serviceName: existing.service.name,
      startUtc: updated.startUtc,
      customerUserId: existing.customerId,
      customerName: existing.customerName,
      customerEmail: existing.customerEmail,
      customerPhone: existing.customerPhone,
      customerTimezone: existing.customerTimezone,
      businessTimezone: existing.business.timezone,
      eventType: "BOOKING_RESCHEDULED",
    });

    return updated;
  }

  const nextStatusMap: Record<string, AppointmentStatus> = {
    ACCEPT: "CONFIRMED",
    REJECT: "REJECTED",
    COMPLETE: "COMPLETED",
    NO_SHOW: "NO_SHOW",
    CANCEL: "CANCELLED",
  };
  const nextStatus = nextStatusMap[input.action];

  const updated = await prisma.appointment.update({
    where: { id: existing.id },
    data: {
      status: nextStatus,
      cancelReason:
        input.action === "CANCEL" || input.action === "REJECT"
          ? input.reason || null
          : existing.cancelReason,
      cancelledBy:
        input.action === "CANCEL" || input.action === "REJECT" ? user.role : existing.cancelledBy,
    },
  });

  if (input.action === "ACCEPT" || input.action === "REJECT" || input.action === "CANCEL") {
    await dispatchAppointmentNotification({
      businessId: existing.businessId,
      businessName: existing.business.name,
      ownerUserId: existing.business.owner.id,
      ownerEmail: existing.business.owner.email,
      appointmentId: existing.id,
      referenceCode: existing.referenceCode,
      serviceName: existing.service.name,
      startUtc: existing.startUtc,
      customerUserId: existing.customerId,
      customerName: existing.customerName,
      customerEmail: existing.customerEmail,
      customerPhone: existing.customerPhone,
      customerTimezone: existing.customerTimezone,
      businessTimezone: existing.business.timezone,
      eventType:
        input.action === "ACCEPT"
          ? "BOOKING_CONFIRMED"
          : input.action === "REJECT"
          ? "BOOKING_REJECTED"
          : "BOOKING_CANCELLED",
      reason: input.reason,
    });
  }

  return updated;
}

export async function listCustomerOwnAppointments(user: AuthenticatedUser) {
  requireRoles(user, ["CUSTOMER"]);
  const rows = await prisma.appointment.findMany({
    where: {
      OR: [{ customerId: user.id }, { customerEmail: user.email.toLowerCase() }],
    },
    include: {
      business: {
        select: { id: true, name: true, slug: true, industry: true, timezone: true, brandColor: true },
      },
      service: {
        select: {
          id: true,
          name: true,
          durationMin: true,
          priceCents: true,
          currency: true,
          cancellationPolicyHours: true,
          cancellationRulesText: true,
        },
      },
      staff: { select: { id: true, title: true, user: { select: { name: true } } } },
    },
    orderBy: { startUtc: "asc" },
  });

  return rows.map((a) => ({
    id: a.id,
    referenceCode: a.referenceCode,
    serviceId: a.serviceId,
    startUtc: a.startUtc,
    endUtc: a.endUtc,
    status: a.status,
    customerTimezone: a.customerTimezone,
    cancelReason: a.cancelReason,
    business: a.business,
    service: a.service,
    staffName: a.staff?.user.name ?? a.business.name,
  }));
}

export async function customerManageOwnAppointment(
  user: AuthenticatedUser,
  appointmentId: string,
  input: {
    action: "CANCEL" | "RESCHEDULE";
    reason?: string;
    newStartUtc?: string;
    now?: Date;
  }
) {
  requireRoles(user, ["CUSTOMER"]);
  const now = input.now ?? new Date();

  const existing = await prisma.appointment.findUnique({
    where: { id: appointmentId },
    include: {
      business: { include: { owner: { select: { id: true, email: true } } } },
      service: true,
    },
  });
  if (!existing) throw new AuthorizationError("Appointment not found", 404);

  const isOwnerOfBooking =
    existing.customerId === user.id ||
    existing.customerEmail.toLowerCase() === user.email.toLowerCase();
  if (!isOwnerOfBooking) {
    throw new AuthorizationError("You can only manage your own appointments", 403);
  }

  if (["CANCELLED", "COMPLETED", "REJECTED"].includes(existing.status)) {
    throw new AuthorizationError("This appointment can no longer be modified", 400);
  }

  // Enforce cancellation / rescheduling policy cutoff hours
  const hoursUntilStart =
    (existing.startUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
  if (hoursUntilStart < existing.service.cancellationPolicyHours) {
    throw new AuthorizationError(
      `Policy requires at least ${existing.service.cancellationPolicyHours} hours notice before appointment start.`,
      400
    );
  }

  if (input.action === "CANCEL") {
    const updated = await prisma.appointment.update({
      where: { id: existing.id },
      data: {
        status: "CANCELLED",
        cancelReason: input.reason || "Cancelled by customer",
        cancelledBy: "CUSTOMER",
      },
    });

    await dispatchAppointmentNotification({
      businessId: existing.businessId,
      businessName: existing.business.name,
      ownerUserId: existing.business.owner.id,
      ownerEmail: existing.business.owner.email,
      appointmentId: existing.id,
      referenceCode: existing.referenceCode,
      serviceName: existing.service.name,
      startUtc: existing.startUtc,
      customerUserId: existing.customerId,
      customerName: existing.customerName,
      customerEmail: existing.customerEmail,
      customerPhone: existing.customerPhone,
      customerTimezone: existing.customerTimezone,
      businessTimezone: existing.business.timezone,
      eventType: "BOOKING_CANCELLED",
      reason: updated.cancelReason || undefined,
    });

    return updated;
  }

  // RESCHEDULE
  if (!input.newStartUtc) {
    throw new AuthorizationError("Please select a new date and time slot", 400);
  }
  const targetStart = new Date(input.newStartUtc);
  const bizDateStr = getDateStringInTz(targetStart, existing.business.timezone || "UTC");

  const updated = await withBusinessBookingLock(existing.businessId, async () => {
    const avail = await getRealTimeAvailableSlots({
      businessSlug: existing.business.slug,
      serviceId: existing.serviceId,
      dateStr: bizDateStr,
      staffId: existing.staffId,
      customerTimezone: existing.customerTimezone,
      excludeAppointmentId: existing.id,
      now,
    });

    const slot = avail.slots.find((s) => s.startUtc === targetStart.toISOString());
    if (!slot) {
      throw new AuthorizationError("Selected reschedule slot is no longer available", 409);
    }

    const startUtc = new Date(slot.startUtc);
    const endUtc = new Date(slot.endUtc);
    const blockedStartUtc = new Date(
      startUtc.getTime() - existing.service.bufferBeforeMin * 60 * 1000
    );
    const blockedEndUtc = new Date(
      endUtc.getTime() + existing.service.bufferAfterMin * 60 * 1000
    );

    return prisma.appointment.update({
      where: { id: existing.id },
      data: {
        startUtc,
        endUtc,
        blockedStartUtc,
        blockedEndUtc,
        staffId: slot.staffId,
        status: existing.service.autoConfirm ? "CONFIRMED" : "PENDING",
      },
    });
  });

  await dispatchAppointmentNotification({
    businessId: existing.businessId,
    businessName: existing.business.name,
    ownerUserId: existing.business.owner.id,
    ownerEmail: existing.business.owner.email,
    appointmentId: existing.id,
    referenceCode: existing.referenceCode,
    serviceName: existing.service.name,
    startUtc: updated.startUtc,
    customerUserId: existing.customerId,
    customerName: existing.customerName,
    customerEmail: existing.customerEmail,
    customerPhone: existing.customerPhone,
    customerTimezone: existing.customerTimezone,
    businessTimezone: existing.business.timezone,
    eventType: "BOOKING_RESCHEDULED",
  });

  return updated;
}
