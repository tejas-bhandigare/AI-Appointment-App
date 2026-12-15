import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import { parseSchemaJson } from "@/lib/form-schema";
import {
  assertSameBusiness,
  AuthorizationError,
  resolveTenantContext,
} from "@/lib/tenant";

export async function listBusinessCustomers(
  user: AuthenticatedUser,
  search?: string,
  repeatOnly = false
) {
  const tenant = resolveTenantContext(user);

  const profiles = await prisma.customerBusinessProfile.findMany({
    where: {
      businessId: tenant.businessId,
      ...(search?.trim()
        ? {
            OR: [
              { name: { contains: search.trim() } },
              { email: { contains: search.trim().toLowerCase() } },
              { phone: { contains: search.trim() } },
            ],
          }
        : {}),
    },
    orderBy: { updatedAt: "desc" },
  });

  const appointments = await prisma.appointment.findMany({
    where: { businessId: tenant.businessId },
    select: {
      customerEmail: true,
      startUtc: true,
      status: true,
      staffId: true,
    },
    orderBy: { startUtc: "desc" },
  });

  const statsMap = new Map<
    string,
    { total: number; noShows: number; lastVisit: Date | null }
  >();

  for (const a of appointments) {
    if (
      !tenant.isOwner &&
      !tenant.permissions.canViewAllAppointments &&
      a.staffId !== tenant.staffProfileId
    ) {
      continue;
    }
    const key = a.customerEmail.toLowerCase();
    const cur = statsMap.get(key) ?? { total: 0, noShows: 0, lastVisit: null };
    cur.total += 1;
    if (a.status === "NO_SHOW") cur.noShows += 1;
    if (!cur.lastVisit || a.startUtc > cur.lastVisit) cur.lastVisit = a.startUtc;
    statsMap.set(key, cur);
  }

  const enriched = profiles
    .map((p) => {
      const st = statsMap.get(p.email.toLowerCase()) ?? {
        total: 0,
        noShows: 0,
        lastVisit: null,
      };
      return {
        id: p.id,
        name: p.name,
        email: tenant.permissions.canViewCustomerContact ? p.email : "Masked",
        phone: tenant.permissions.canViewCustomerContact ? p.phone : null,
        notes: tenant.permissions.canViewCustomerContact ? p.notes : null,
        totalBookings: st.total,
        noShowCount: st.noShows,
        isRepeatCustomer: st.total >= 2,
        lastBookingAt: st.lastVisit,
      };
    })
    .filter((c) => (!repeatOnly ? true : c.isRepeatCustomer));

  return enriched;
}

export async function getBusinessCustomerDetail(
  user: AuthenticatedUser,
  customerProfileId: string
) {
  const tenant = resolveTenantContext(user);
  const profile = await prisma.customerBusinessProfile.findUnique({
    where: { id: customerProfileId },
  });
  if (!profile) throw new AuthorizationError("Customer record not found", 404);
  assertSameBusiness(tenant, profile.businessId);

  const history = await prisma.appointment.findMany({
    where: {
      businessId: tenant.businessId,
      customerEmail: profile.email.toLowerCase(),
      ...(!tenant.isOwner && !tenant.permissions.canViewAllAppointments
        ? { staffId: tenant.staffProfileId }
        : {}),
    },
    include: {
      service: { select: { name: true, durationMin: true, priceCents: true, currency: true } },
      staff: { select: { user: { select: { name: true } } } },
      form: { select: { title: true, schemaJson: true } },
    },
    orderBy: { startUtc: "desc" },
  });

  return {
    customer: {
      ...profile,
      email: tenant.permissions.canViewCustomerContact ? profile.email : "Masked",
      phone: tenant.permissions.canViewCustomerContact ? profile.phone : null,
      notes: tenant.permissions.canViewCustomerContact ? profile.notes : null,
      totalBookings: history.length,
      isRepeatCustomer: history.length >= 2,
    },
    appointments: history.map((h) => ({
      id: h.id,
      referenceCode: h.referenceCode,
      startUtc: h.startUtc,
      status: h.status,
      service: h.service,
      staffName: h.staff?.user.name ?? "Business",
      formResponses: tenant.permissions.canViewCustomerContact
        ? (JSON.parse(h.formResponsesJson) as Record<string, unknown>)
        : {},
      formFields: h.form ? parseSchemaJson(h.form.schemaJson) : [],
    })),
  };
}

export async function updateCustomerNotes(
  user: AuthenticatedUser,
  customerProfileId: string,
  notes: string
) {
  const tenant = resolveTenantContext(user);
  if (!tenant.isOwner && !tenant.permissions.canViewCustomerContact) {
    throw new AuthorizationError("Not authorized to edit customer notes", 403);
  }
  const profile = await prisma.customerBusinessProfile.findUnique({
    where: { id: customerProfileId },
  });
  if (!profile) throw new AuthorizationError("Customer record not found", 404);
  assertSameBusiness(tenant, profile.businessId);

  return prisma.customerBusinessProfile.update({
    where: { id: profile.id },
    data: { notes },
  });
}
