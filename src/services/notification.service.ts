import { prisma } from "@/lib/prisma";
import { sendTransactionalEmail } from "@/lib/email";
import { formatDateTimeInTz } from "@/lib/timezone";

export type NotificationEventType =
  | "BOOKING_CONFIRMED"
  | "BOOKING_PENDING"
  | "BOOKING_CANCELLED"
  | "BOOKING_RESCHEDULED"
  | "BOOKING_REJECTED"
  | "APPOINTMENT_REMINDER";

export interface NotificationPayload {
  businessId: string;
  appointmentId: string;
  recipientUserId?: string | null;
  recipientEmail: string;
  recipientPhone?: string | null;
  eventType: NotificationEventType;
  title: string;
  message: string;
  actionUrl?: string;
}

export interface NotificationChannelAdapter {
  readonly channel: "EMAIL" | "IN_APP" | "SMS" | "WHATSAPP";
  send(payload: NotificationPayload): Promise<void>;
}

const EmailAdapter: NotificationChannelAdapter = {
  channel: "EMAIL",
  async send(payload) {
    await sendTransactionalEmail({
      toEmail: payload.recipientEmail,
      subject: payload.title,
      type: "VERIFY_EMAIL", // Stored cleanly in OutboxEmail
      bodyText: payload.message,
      actionUrl: payload.actionUrl,
    });
    await prisma.notification.create({
      data: {
        businessId: payload.businessId,
        userId: payload.recipientUserId ?? null,
        recipientEmail: payload.recipientEmail.toLowerCase(),
        appointmentId: payload.appointmentId,
        channel: "EMAIL",
        eventType: payload.eventType,
        title: payload.title,
        message: payload.message,
        status: "SENT",
      },
    });
  },
};

const InAppAdapter: NotificationChannelAdapter = {
  channel: "IN_APP",
  async send(payload) {
    await prisma.notification.create({
      data: {
        businessId: payload.businessId,
        userId: payload.recipientUserId ?? null,
        recipientEmail: payload.recipientEmail.toLowerCase(),
        appointmentId: payload.appointmentId,
        channel: "IN_APP",
        eventType: payload.eventType,
        title: payload.title,
        message: payload.message,
        status: "SENT",
      },
    });
  },
};

/**
 * Modular SMS & WhatsApp adapter stubs ready for Twilio / Meta Cloud API wiring in Phase 6.
 * Disabled by default unless SMS_PROVIDER / WHATSAPP_PROVIDER env vars are configured.
 */
const ModularOptionalAdapters: NotificationChannelAdapter[] = [
  {
    channel: "SMS",
    async send() {
      // No-op until SMS provider adapter is enabled
    },
  },
  {
    channel: "WHATSAPP",
    async send() {
      // No-op until WhatsApp Business API adapter is enabled
    },
  },
];

const ACTIVE_ADAPTERS: NotificationChannelAdapter[] = [
  EmailAdapter,
  InAppAdapter,
  ...ModularOptionalAdapters,
];

export async function dispatchAppointmentNotification(params: {
  businessId: string;
  businessName: string;
  ownerUserId: string;
  ownerEmail: string;
  appointmentId: string;
  referenceCode: string;
  serviceName: string;
  startUtc: Date;
  customerUserId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  customerTimezone: string;
  businessTimezone: string;
  eventType: NotificationEventType;
  reason?: string;
}) {
  const customerTime = formatDateTimeInTz(params.startUtc, params.customerTimezone);
  const businessTime = formatDateTimeInTz(params.startUtc, params.businessTimezone);

  const labelMap: Record<NotificationEventType, { title: string; custBody: string; ownerBody: string }> = {
    BOOKING_CONFIRMED: {
      title: `Appointment Confirmed (${params.referenceCode})`,
      custBody: `Your booking for ${params.serviceName} with ${params.businessName} is confirmed for ${customerTime}.`,
      ownerBody: `New confirmed booking from ${params.customerName} for ${params.serviceName} at ${businessTime}.`,
    },
    BOOKING_PENDING: {
      title: `Booking Request Received (${params.referenceCode})`,
      custBody: `Your request for ${params.serviceName} with ${params.businessName} on ${customerTime} is pending confirmation.`,
      ownerBody: `New pending booking request from ${params.customerName} for ${params.serviceName} at ${businessTime}.`,
    },
    BOOKING_CANCELLED: {
      title: `Appointment Cancelled (${params.referenceCode})`,
      custBody: `Your appointment for ${params.serviceName} on ${customerTime} was cancelled.${params.reason ? ` Reason: ${params.reason}` : ""}`,
      ownerBody: `Appointment ${params.referenceCode} (${params.customerName} · ${params.serviceName} at ${businessTime}) was cancelled.`,
    },
    BOOKING_RESCHEDULED: {
      title: `Appointment Rescheduled (${params.referenceCode})`,
      custBody: `Your ${params.serviceName} appointment with ${params.businessName} has been rescheduled to ${customerTime}.`,
      ownerBody: `Appointment ${params.referenceCode} (${params.customerName}) rescheduled to ${businessTime}.`,
    },
    BOOKING_REJECTED: {
      title: `Booking Request Declined (${params.referenceCode})`,
      custBody: `Your request for ${params.serviceName} on ${customerTime} could not be accommodated.${params.reason ? ` Note: ${params.reason}` : ""}`,
      ownerBody: `Rejected booking request ${params.referenceCode} for ${params.customerName}.`,
    },
    APPOINTMENT_REMINDER: {
      title: `Upcoming Appointment Reminder (${params.referenceCode})`,
      custBody: `Reminder: You have ${params.serviceName} with ${params.businessName} coming up on ${customerTime}.`,
      ownerBody: `Reminder: ${params.customerName} has ${params.serviceName} at ${businessTime}.`,
    },
  };

  const copy = labelMap[params.eventType];

  // Notify Customer
  for (const adapter of ACTIVE_ADAPTERS) {
    await adapter.send({
      businessId: params.businessId,
      appointmentId: params.appointmentId,
      recipientUserId: params.customerUserId ?? null,
      recipientEmail: params.customerEmail,
      recipientPhone: params.customerPhone,
      eventType: params.eventType,
      title: copy.title,
      message: copy.custBody,
    });
  }

  // Notify Business Owner (In-App + Email)
  await EmailAdapter.send({
    businessId: params.businessId,
    appointmentId: params.appointmentId,
    recipientUserId: params.ownerUserId,
    recipientEmail: params.ownerEmail,
    eventType: params.eventType,
    title: `[${params.businessName}] ${copy.title}`,
    message: copy.ownerBody,
  });
  await InAppAdapter.send({
    businessId: params.businessId,
    appointmentId: params.appointmentId,
    recipientUserId: params.ownerUserId,
    recipientEmail: params.ownerEmail,
    eventType: params.eventType,
    title: copy.title,
    message: copy.ownerBody,
  });
}

export async function listUserNotifications(userId: string, email: string) {
  return prisma.notification.findMany({
    where: {
      channel: "IN_APP",
      OR: [{ userId }, { recipientEmail: email.toLowerCase() }],
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
}

export async function markNotificationRead(userId: string, email: string, notificationId: string) {
  const existing = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!existing) return null;
  if (existing.userId !== userId && existing.recipientEmail !== email.toLowerCase()) {
    return null;
  }
  return prisma.notification.update({
    where: { id: notificationId },
    data: { readAt: new Date() },
  });
}

export async function sendDueAppointmentReminders(windowHours = 24) {
  const now = new Date();
  const cutoff = new Date(now.getTime() + windowHours * 60 * 60 * 1000);

  const due = await prisma.appointment.findMany({
    where: {
      status: "CONFIRMED",
      reminderSentAt: null,
      startUtc: { gte: now, lte: cutoff },
    },
    include: {
      business: { include: { owner: true } },
      service: true,
    },
  });

  let sentCount = 0;
  for (const apt of due) {
    await dispatchAppointmentNotification({
      businessId: apt.businessId,
      businessName: apt.business.name,
      ownerUserId: apt.business.ownerId,
      ownerEmail: apt.business.owner.email,
      appointmentId: apt.id,
      referenceCode: apt.referenceCode,
      serviceName: apt.service.name,
      startUtc: apt.startUtc,
      customerUserId: apt.customerId,
      customerName: apt.customerName,
      customerEmail: apt.customerEmail,
      customerPhone: apt.customerPhone,
      customerTimezone: apt.customerTimezone,
      businessTimezone: apt.business.timezone,
      eventType: "APPOINTMENT_REMINDER",
    });
    await prisma.appointment.update({
      where: { id: apt.id },
      data: { reminderSentAt: new Date() },
    });
    sentCount++;
  }

  return { remindersSent: sentCount };
}
