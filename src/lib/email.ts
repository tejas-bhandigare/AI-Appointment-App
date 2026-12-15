import { prisma } from "./prisma";

export interface SendEmailInput {
  toEmail: string;
  subject: string;
  type: "VERIFY_EMAIL" | "PASSWORD_RESET" | "STAFF_INVITE";
  bodyText: string;
  actionUrl?: string;
}

/**
 * Modular email dispatcher.
 * Persists messages to OutboxEmail for local verification/testing and future queue/SMTP adapters.
 */
export async function sendTransactionalEmail(input: SendEmailInput) {
  return prisma.outboxEmail.create({
    data: {
      toEmail: input.toEmail.toLowerCase(),
      subject: input.subject,
      type: input.type,
      bodyText: input.bodyText,
      actionUrl: input.actionUrl ?? null,
    },
  });
}
