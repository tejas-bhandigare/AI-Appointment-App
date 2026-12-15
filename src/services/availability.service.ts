import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import {
  assertSameBusiness,
  AuthorizationError,
  resolveTenantContext,
} from "@/lib/tenant";
import {
  formatTimeInTz,
  getDateStringInTz,
  getDayOfWeekInTz,
  minutesToTimeString,
  timeStringToMinutes,
  zonedDateTimeToUtc,
} from "@/lib/timezone";

export interface TimeSlotOption {
  startUtc: string;
  endUtc: string;
  staffId: string | null;
  staffName: string;
  customerTimeLabel: string;
  businessTimeLabel: string;
}

const DEFAULT_WEEKLY_SCHEDULE = [
  { dayOfWeek: 0, isAvailable: false, startTime: "09:00", endTime: "17:00", breakStart: null, breakEnd: null },
  { dayOfWeek: 1, isAvailable: true, startTime: "09:00", endTime: "18:00", breakStart: "13:00", breakEnd: "14:00" },
  { dayOfWeek: 2, isAvailable: true, startTime: "09:00", endTime: "18:00", breakStart: "13:00", breakEnd: "14:00" },
  { dayOfWeek: 3, isAvailable: true, startTime: "09:00", endTime: "18:00", breakStart: "13:00", breakEnd: "14:00" },
  { dayOfWeek: 4, isAvailable: true, startTime: "09:00", endTime: "18:00", breakStart: "13:00", breakEnd: "14:00" },
  { dayOfWeek: 5, isAvailable: true, startTime: "09:00", endTime: "18:00", breakStart: "13:00", breakEnd: "14:00" },
  { dayOfWeek: 6, isAvailable: true, startTime: "10:00", endTime: "15:00", breakStart: null, breakEnd: null },
];

const SHORT_DAY_BY_INDEX = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export async function getScheduleForTenant(
  user: AuthenticatedUser,
  staffId?: string | null
) {
  const tenant = resolveTenantContext(user);
  const targetStaffId = tenant.isOwner ? staffId || null : tenant.staffProfileId;

  if (targetStaffId) {
    const staff = await prisma.staffProfile.findUnique({ where: { id: targetStaffId } });
    if (!staff) throw new AuthorizationError("Staff member not found", 404);
    assertSameBusiness(tenant, staff.businessId);
  }

  const rows = await prisma.availabilitySchedule.findMany({
    where: { businessId: tenant.businessId, staffId: targetStaffId },
    orderBy: { dayOfWeek: "asc" },
  });

  if (rows.length === 0) {
    return DEFAULT_WEEKLY_SCHEDULE.map((d) => ({
      ...d,
      businessId: tenant.businessId,
      staffId: targetStaffId,
    }));
  }

  const map = new Map(rows.map((r) => [r.dayOfWeek, r]));
  return DEFAULT_WEEKLY_SCHEDULE.map((d) => map.get(d.dayOfWeek) ?? { ...d, businessId: tenant.businessId, staffId: targetStaffId });
}

export async function upsertWeeklySchedule(
  user: AuthenticatedUser,
  input: {
    staffId?: string | null;
    days: Array<{
      dayOfWeek: number;
      isAvailable: boolean;
      startTime: string;
      endTime: string;
      breakStart?: string | null;
      breakEnd?: string | null;
    }>;
  }
) {
  const tenant = resolveTenantContext(user);
  const targetStaffId = input.staffId || null;

  if (!tenant.isOwner) {
    if (!tenant.permissions.canManageAvailability) {
      throw new AuthorizationError("Owner has locked your availability editing", 403);
    }
    if (targetStaffId && targetStaffId !== tenant.staffProfileId) {
      throw new AuthorizationError("You can only edit your own availability", 403);
    }
  }

  const resolvedStaffId = tenant.isOwner ? targetStaffId : tenant.staffProfileId;

  if (resolvedStaffId) {
    const st = await prisma.staffProfile.findUnique({ where: { id: resolvedStaffId } });
    if (!st) throw new AuthorizationError("Staff not found", 404);
    assertSameBusiness(tenant, st.businessId);
  }

  for (const day of input.days) {
    const existing = await prisma.availabilitySchedule.findFirst({
      where: {
        businessId: tenant.businessId,
        staffId: resolvedStaffId,
        dayOfWeek: day.dayOfWeek,
      },
    });
    if (existing) {
      await prisma.availabilitySchedule.update({
        where: { id: existing.id },
        data: {
          isAvailable: day.isAvailable,
          startTime: day.startTime,
          endTime: day.endTime,
          breakStart: day.breakStart || null,
          breakEnd: day.breakEnd || null,
        },
      });
    } else {
      await prisma.availabilitySchedule.create({
        data: {
          businessId: tenant.businessId,
          staffId: resolvedStaffId,
          dayOfWeek: day.dayOfWeek,
          isAvailable: day.isAvailable,
          startTime: day.startTime,
          endTime: day.endTime,
          breakStart: day.breakStart || null,
          breakEnd: day.breakEnd || null,
        },
      });
    }
  }

  return getScheduleForTenant(user, resolvedStaffId);
}

export async function listBlockedTimes(user: AuthenticatedUser) {
  const tenant = resolveTenantContext(user);
  return prisma.blockedTime.findMany({
    where: { businessId: tenant.businessId },
    include: {
      staff: { select: { id: true, user: { select: { name: true } } } },
    },
    orderBy: { startUtc: "asc" },
  });
}

export async function createBlockedTime(
  user: AuthenticatedUser,
  input: {
    staffId?: string | null;
    title: string;
    kind: "HOLIDAY" | "BLOCKED_DATE" | "TIME_OFF";
    startUtc: string;
    endUtc: string;
  }
) {
  const tenant = resolveTenantContext(user);
  const resolvedStaffId = tenant.isOwner
    ? input.staffId || null
    : tenant.staffProfileId;

  if (!tenant.isOwner && !tenant.permissions.canManageAvailability) {
    throw new AuthorizationError("You do not have permission to block dates", 403);
  }

  if (resolvedStaffId) {
    const st = await prisma.staffProfile.findUnique({ where: { id: resolvedStaffId } });
    if (!st) throw new AuthorizationError("Staff member not found", 404);
    assertSameBusiness(tenant, st.businessId);
  }

  const start = new Date(input.startUtc);
  const end = new Date(input.endUtc);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw new AuthorizationError("Invalid blocked date range", 400);
  }

  return prisma.blockedTime.create({
    data: {
      businessId: tenant.businessId,
      staffId: resolvedStaffId,
      title: input.title,
      kind: input.kind,
      startUtc: start,
      endUtc: end,
    },
  });
}

export async function deleteBlockedTime(user: AuthenticatedUser, blockedId: string) {
  const tenant = resolveTenantContext(user);
  const existing = await prisma.blockedTime.findUnique({ where: { id: blockedId } });
  if (!existing) throw new AuthorizationError("Blocked entry not found", 404);
  assertSameBusiness(tenant, existing.businessId);

  if (!tenant.isOwner && existing.staffId !== tenant.staffProfileId) {
    throw new AuthorizationError("Cannot remove another member's blocked time", 403);
  }

  await prisma.blockedTime.delete({ where: { id: blockedId } });
  return { deleted: true };
}

/**
 * Computes real-time bookable slots for a given business, service, date, optional staff,
 * and customer timezone while respecting duration, buffers, breaks, holidays, max/day,
 * advance booking window, and existing confirmed/pending appointments.
 */
export async function getRealTimeAvailableSlots(params: {
  businessSlug: string;
  serviceId: string;
  dateStr: string; // YYYY-MM-DD in business timezone
  staffId?: string | null;
  customerTimezone?: string;
  excludeAppointmentId?: string;
  now?: Date;
}): Promise<{
  businessTimezone: string;
  customerTimezone: string;
  slots: TimeSlotOption[];
  reason?: string;
}> {
  const now = params.now ?? new Date();

  const business = await prisma.business.findUnique({
    where: { slug: params.businessSlug },
    include: {
      staff: {
        where: { inviteStatus: "ACTIVE" },
        include: { user: { select: { name: true } } },
      },
    },
  });

  if (!business || business.status === "SUSPENDED") {
    throw new AuthorizationError("Business not found", 404);
  }

  const service = await prisma.service.findUnique({
    where: { id: params.serviceId },
  });
  if (!service || service.businessId !== business.id || !service.isActive) {
    throw new AuthorizationError("Service not available", 404);
  }

  const bizTz = business.timezone || "UTC";
  const custTz = params.customerTimezone || bizTz;

  // Check advance booking period
  const todayBizStr = getDateStringInTz(now, bizTz);
  if (params.dateStr < todayBizStr) {
    return { businessTimezone: bizTz, customerTimezone: custTz, slots: [], reason: "Past dates cannot be booked." };
  }
  const maxDateMs =
    zonedDateTimeToUtc(todayBizStr, "00:00", bizTz).getTime() +
    service.advanceBookingDays * 24 * 60 * 60 * 1000;
  const reqDateStartUtc = zonedDateTimeToUtc(params.dateStr, "00:00", bizTz);
  if (reqDateStartUtc.getTime() > maxDateMs) {
    return {
      businessTimezone: bizTz,
      customerTimezone: custTz,
      slots: [],
      reason: `Bookings are open up to ${service.advanceBookingDays} days in advance.`,
    };
  }

  const reqDateEndUtc = zonedDateTimeToUtc(params.dateStr, "23:59", bizTz);

  // Check service maxBookingsPerDay
  if (service.maxBookingsPerDay) {
    const dayCount = await prisma.appointment.count({
      where: {
        businessId: business.id,
        serviceId: service.id,
        status: { notIn: ["CANCELLED", "REJECTED"] },
        id: params.excludeAppointmentId ? { not: params.excludeAppointmentId } : undefined,
        startUtc: { gte: reqDateStartUtc, lte: reqDateEndUtc },
      },
    });
    if (dayCount >= service.maxBookingsPerDay) {
      return {
        businessTimezone: bizTz,
        customerTimezone: custTz,
        slots: [],
        reason: "Daily booking limit reached for this service.",
      };
    }
  }

  // Check service-wise availabilityJson
  let serviceAvail = { days: SHORT_DAY_BY_INDEX, start: "00:00", end: "23:59" };
  try {
    const parsed = JSON.parse(service.availabilityJson);
    if (Array.isArray(parsed.days)) serviceAvail.days = parsed.days;
    if (typeof parsed.start === "string") serviceAvail.start = parsed.start;
    if (typeof parsed.end === "string") serviceAvail.end = parsed.end;
  } catch {
    // use default
  }

  const dayOfWeek = getDayOfWeekInTz(params.dateStr, bizTz);
  const shortDay = SHORT_DAY_BY_INDEX[dayOfWeek];
  if (!serviceAvail.days.includes(shortDay)) {
    return {
      businessTimezone: bizTz,
      customerTimezone: custTz,
      slots: [],
      reason: "This service is not offered on the selected day.",
    };
  }

  // Determine candidate resources (either specific staff, all active staff, or business-level fallback)
  let resources: Array<{ staffId: string | null; staffName: string }> = [];
  if (params.staffId) {
    const matched = business.staff.find((s) => s.id === params.staffId);
    if (!matched) throw new AuthorizationError("Selected staff member is unavailable", 400);
    resources = [{ staffId: matched.id, staffName: matched.user.name }];
  } else if (business.staff.length > 0) {
    resources = business.staff.map((s) => ({ staffId: s.id, staffName: s.user.name }));
  } else {
    resources = [{ staffId: null, staffName: business.name }];
  }

  // Fetch schedules, blocked times, and existing appointments overlapping that day (+ buffer margin)
  const daySearchStart = new Date(reqDateStartUtc.getTime() - 4 * 60 * 60 * 1000);
  const daySearchEnd = new Date(reqDateEndUtc.getTime() + 4 * 60 * 60 * 1000);

  const [schedules, blockedTimes, existingAppointments] = await Promise.all([
    prisma.availabilitySchedule.findMany({
      where: { businessId: business.id, dayOfWeek },
    }),
    prisma.blockedTime.findMany({
      where: {
        businessId: business.id,
        startUtc: { lt: daySearchEnd },
        endUtc: { gt: daySearchStart },
      },
    }),
    prisma.appointment.findMany({
      where: {
        businessId: business.id,
        status: { notIn: ["CANCELLED", "REJECTED"] },
        id: params.excludeAppointmentId ? { not: params.excludeAppointmentId } : undefined,
        blockedStartUtc: { lt: daySearchEnd },
        blockedEndUtc: { gt: daySearchStart },
      },
      select: {
        staffId: true,
        blockedStartUtc: true,
        blockedEndUtc: true,
      },
    }),
  ]);

  const bizDefaultSchedule =
    schedules.find((s) => s.staffId === null) ??
    DEFAULT_WEEKLY_SCHEDULE.find((d) => d.dayOfWeek === dayOfWeek)!;

  const svcStartMin = timeStringToMinutes(serviceAvail.start);
  const svcEndMin = timeStringToMinutes(serviceAvail.end);
  const stepMin = Math.min(30, service.durationMin);

  const slots: TimeSlotOption[] = [];
  const seenStartIso = new Set<string>();

  for (const res of resources) {
    const staffSched = res.staffId
      ? schedules.find((s) => s.staffId === res.staffId) ?? bizDefaultSchedule
      : bizDefaultSchedule;

    if (!staffSched.isAvailable) continue;

    const winStartMin = Math.max(svcStartMin, timeStringToMinutes(staffSched.startTime));
    const winEndMin = Math.min(svcEndMin, timeStringToMinutes(staffSched.endTime));
    const breakStartMin = staffSched.breakStart ? timeStringToMinutes(staffSched.breakStart) : null;
    const breakEndMin = staffSched.breakEnd ? timeStringToMinutes(staffSched.breakEnd) : null;

    for (let cursor = winStartMin; cursor + service.durationMin <= winEndMin; cursor += stepMin) {
      const slotEndMin = cursor + service.durationMin;

      // Skip break time overlap
      if (breakStartMin !== null && breakEndMin !== null) {
        if (cursor < breakEndMin && slotEndMin > breakStartMin) {
          continue;
        }
      }

      const startUtc = zonedDateTimeToUtc(params.dateStr, minutesToTimeString(cursor), bizTz);
      const endUtc = new Date(startUtc.getTime() + service.durationMin * 60 * 1000);

      // Skip past slots
      if (startUtc <= now) continue;

      const blockedStartUtc = new Date(
        startUtc.getTime() - service.bufferBeforeMin * 60 * 1000
      );
      const blockedEndUtc = new Date(
        endUtc.getTime() + service.bufferAfterMin * 60 * 1000
      );

      // Check holidays / blocked times (business-wide OR matching staff)
      const isBlocked = blockedTimes.some(
        (b) =>
          (b.staffId === null || b.staffId === res.staffId) &&
          b.startUtc < blockedEndUtc &&
          b.endUtc > blockedStartUtc
      );
      if (isBlocked) continue;

      // Check existing appointments (matching staff, or any appointment if business has no staff)
      const hasConflict = existingAppointments.some((a) => {
        const sameResource =
          res.staffId === null || a.staffId === null || a.staffId === res.staffId;
        return (
          sameResource &&
          a.blockedStartUtc < blockedEndUtc &&
          a.blockedEndUtc > blockedStartUtc
        );
      });
      if (hasConflict) continue;

      const isoKey = startUtc.toISOString();
      // If "Any Available" was chosen, expose earliest available staff per unique time
      if (!params.staffId && seenStartIso.has(isoKey)) continue;
      seenStartIso.add(isoKey);

      slots.push({
        startUtc: isoKey,
        endUtc: endUtc.toISOString(),
        staffId: res.staffId,
        staffName: res.staffName,
        customerTimeLabel: formatTimeInTz(startUtc, custTz),
        businessTimeLabel: formatTimeInTz(startUtc, bizTz),
      });
    }
  }

  slots.sort((a, b) => a.startUtc.localeCompare(b.startUtc));
  return { businessTimezone: bizTz, customerTimezone: custTz, slots };
}
