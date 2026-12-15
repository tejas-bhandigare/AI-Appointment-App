import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import {
  AuthorizationError,
  requireRoles,
  resolveTenantContext,
} from "@/lib/tenant";

export async function getOnboardingState(user: AuthenticatedUser) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const business = await prisma.business.findUnique({
    where: { ownerId: user.id },
  });
  if (!business) {
    throw new AuthorizationError("Business record not found", 404);
  }
  return business;
}

export async function updateOnboardingState(
  user: AuthenticatedUser,
  input: {
    step: number;
    complete?: boolean;
    name?: string;
    slug?: string;
    industry?: string;
    timezone?: string;
    currency?: string;
    brandColor?: string;
    description?: string;
    workingHoursJson?: string;
  }
) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const business = await prisma.business.findUnique({
    where: { ownerId: user.id },
  });
  if (!business) {
    throw new AuthorizationError("Business record not found", 404);
  }

  if (input.slug && input.slug !== business.slug) {
    const slugTaken = await prisma.business.findUnique({
      where: { slug: input.slug },
    });
    if (slugTaken) {
      throw new AuthorizationError("This booking slug is already taken", 409);
    }
  }

  return prisma.business.update({
    where: { id: business.id },
    data: {
      onboardingStep: input.step,
      onboardingCompleted: input.complete ? true : business.onboardingCompleted,
      name: input.name ?? business.name,
      slug: input.slug ?? business.slug,
      industry: input.industry ?? business.industry,
      timezone: input.timezone ?? business.timezone,
      currency: input.currency ?? business.currency,
      brandColor: input.brandColor ?? business.brandColor,
      description: input.description ?? business.description,
      workingHoursJson: input.workingHoursJson ?? business.workingHoursJson,
    },
  });
}

export async function getBusinessProfile(user: AuthenticatedUser) {
  const tenant = resolveTenantContext(user);
  const business = await prisma.business.findUnique({
    where: { id: tenant.businessId },
  });
  if (!business) {
    throw new AuthorizationError("Business not found", 404);
  }
  return business;
}

export async function updateBusinessProfile(
  user: AuthenticatedUser,
  input: {
    name: string;
    slug: string;
    industry: string;
    timezone: string;
    currency: string;
    description?: string | null;
    address?: string | null;
    phone?: string | null;
    contactEmail?: string | null;
    brandColor: string;
    logoUrl?: string | null;
  }
) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);

  const existingSlug = await prisma.business.findUnique({
    where: { slug: input.slug },
  });
  if (existingSlug && existingSlug.id !== tenant.businessId) {
    throw new AuthorizationError("This booking URL slug is already in use", 409);
  }

  return prisma.business.update({
    where: { id: tenant.businessId },
    data: {
      name: input.name,
      slug: input.slug,
      industry: input.industry,
      timezone: input.timezone,
      currency: input.currency,
      description: input.description || null,
      address: input.address || null,
      phone: input.phone || null,
      contactEmail: input.contactEmail || null,
      brandColor: input.brandColor,
      logoUrl: input.logoUrl || null,
    },
  });
}

export async function getCustomerProfile(user: AuthenticatedUser) {
  requireRoles(user, ["CUSTOMER"]);
  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      timezone: true,
      emailVerifiedAt: true,
      customerProfile: true,
    },
  });
  if (!profile) {
    throw new AuthorizationError("Customer not found", 404);
  }
  return profile;
}

export async function updateCustomerProfile(
  user: AuthenticatedUser,
  input: {
    name: string;
    phone?: string | null;
    timezone: string;
    defaultAddress?: string | null;
    emailReminders: boolean;
    inAppReminders: boolean;
  }
) {
  requireRoles(user, ["CUSTOMER"]);
  return prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        name: input.name,
        phone: input.phone || null,
        timezone: input.timezone,
      },
    });
    return tx.customerProfile.upsert({
      where: { userId: user.id },
      update: {
        defaultAddress: input.defaultAddress || null,
        emailReminders: input.emailReminders,
        inAppReminders: input.inAppReminders,
      },
      create: {
        userId: user.id,
        defaultAddress: input.defaultAddress || null,
        emailReminders: input.emailReminders,
        inAppReminders: input.inAppReminders,
      },
    });
  });
}
