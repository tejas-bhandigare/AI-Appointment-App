import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100)
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/[0-9]/, "Password must include at least one number"),
  accountType: z.enum(["BUSINESS_OWNER", "CUSTOMER"]),
  businessName: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  timezone: z.string().trim().max(60).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100)
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/[0-9]/, "Password must include at least one number"),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10, "Invalid verification token"),
});

export const onboardingSchema = z.object({
  step: z.number().int().min(1).max(4),
  complete: z.boolean().optional(),
  name: z.string().trim().min(2).max(100).optional(),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens")
    .optional(),
  industry: z.string().trim().min(2).max(60).optional(),
  timezone: z.string().trim().min(2).max(60).optional(),
  currency: z.string().trim().min(3).max(5).optional(),
  brandColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Invalid hex color")
    .optional(),
  description: z.string().trim().max(500).optional(),
  workingHoursJson: z.string().optional(),
});

export const businessProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens"),
  industry: z.string().trim().min(2).max(60),
  timezone: z.string().trim().min(2).max(60),
  currency: z.string().trim().min(3).max(5),
  description: z.string().trim().max(1000).optional().nullable(),
  address: z.string().trim().max(250).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  contactEmail: z.string().trim().email().optional().nullable().or(z.literal("")),
  brandColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  logoUrl: z.string().trim().max(300).optional().nullable().or(z.literal("")),
});

export const customerProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30).optional().nullable(),
  timezone: z.string().trim().min(2).max(60),
  defaultAddress: z.string().trim().max(250).optional().nullable(),
  emailReminders: z.boolean(),
  inAppReminders: z.boolean(),
});

export const inviteStaffSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  title: z.string().trim().min(2).max(80),
  canViewAllAppointments: z.boolean().default(false),
  canViewCustomerContact: z.boolean().default(true),
  canManageAvailability: z.boolean().default(true),
  canEditServices: z.boolean().default(false),
});

export const updateStaffPermissionsSchema = z.object({
  title: z.string().trim().min(2).max(80).optional(),
  canViewAllAppointments: z.boolean().optional(),
  canViewCustomerContact: z.boolean().optional(),
  canManageAvailability: z.boolean().optional(),
  canEditServices: z.boolean().optional(),
  inviteStatus: z.enum(["INVITED", "ACTIVE", "DISABLED"]).optional(),
});

export const acceptStaffInviteSchema = z.object({
  token: z.string().min(10),
  name: z.string().trim().min(2).max(80).optional(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100)
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/[0-9]/, "Password must include at least one number"),
});

export const updateStaffSelfProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(30).optional().nullable(),
  timezone: z.string().trim().min(2).max(60),
  title: z.string().trim().min(2).max(80),
  bio: z.string().trim().max(500).optional().nullable(),
  availabilityJson: z.string().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8)
    .max(100)
    .regex(/[A-Za-z]/)
    .regex(/[0-9]/),
});
