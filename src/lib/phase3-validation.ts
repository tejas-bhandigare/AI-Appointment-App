import { z } from "zod";
import { formFieldsArrayValidator } from "./form-schema";

export const createFormSchema = z.object({
  title: z.string().trim().min(2, "Form title is required").max(120),
  description: z.string().trim().max(500).optional().nullable(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens")
    .optional(),
  templateId: z.string().trim().optional().nullable(),
  fields: formFieldsArrayValidator.optional(),
});

export const updateFormSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional().nullable(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens")
    .optional(),
  fields: formFieldsArrayValidator.optional(),
});

export const serviceConfigSchema = z.object({
  name: z.string().trim().min(2, "Appointment name is required").max(120),
  description: z.string().trim().max(600).optional().nullable(),
  durationMin: z.number().int().min(5).max(480),
  priceCents: z.number().int().min(0).max(100_000_000),
  currency: z.string().trim().min(3).max(5).default("USD"),
  availabilityJson: z.string().min(2).max(2000),
  bufferBeforeMin: z.number().int().min(0).max(180).default(0),
  bufferAfterMin: z.number().int().min(0).max(180).default(0),
  maxBookingsPerDay: z.number().int().min(1).max(500).optional().nullable(),
  advanceBookingDays: z.number().int().min(1).max(365).default(30),
  cancellationPolicyHours: z.number().int().min(0).max(720).default(24),
  cancellationRulesText: z.string().trim().max(500).optional().nullable(),
  autoConfirm: z.boolean().default(true),
  isActive: z.boolean().default(true),
  formId: z.string().trim().optional().nullable(),
});

export const publicSubmissionSchema = z.object({
  respondentName: z.string().trim().min(2, "Your name is required").max(100),
  respondentEmail: z.string().trim().email("Valid email is required").toLowerCase(),
  serviceId: z.string().trim().optional().nullable(),
  responses: z.record(z.unknown()),
  uploadedFiles: z
    .array(
      z.object({
        fieldId: z.string(),
        name: z.string(),
        url: z.string(),
        mimeType: z.string(),
        sizeBytes: z.number(),
      })
    )
    .optional(),
});
