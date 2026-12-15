import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  generateRandomToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "@/lib/crypto";
import { sendTransactionalEmail } from "@/lib/email";
import { getHomeRouteForRole, signSessionToken } from "@/lib/auth";
import { AuthorizationError } from "@/lib/tenant";

const APP_URL = process.env.APP_URL || "http://localhost:3000";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 45);
}

async function generateUniqueSlug(baseName: string): Promise<string> {
  const base = slugify(baseName) || "my-business";
  let candidate = base;
  let counter = 1;
  while (await prisma.business.findUnique({ where: { slug: candidate } })) {
    candidate = `${base}-${counter++}`;
  }
  return candidate;
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  accountType: "BUSINESS_OWNER" | "CUSTOMER";
  businessName?: string;
  phone?: string;
  timezone?: string;
}) {
  const existing = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
  });
  if (existing) {
    throw new AuthorizationError("An account with this email already exists", 409);
  }

  const passwordHash = hashPassword(input.password);
  const rawVerifyToken = generateRandomToken();
  const verifyTokenHash = hashToken(rawVerifyToken);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24); // 24h

  const role: UserRole =
    input.accountType === "BUSINESS_OWNER" ? "BUSINESS_OWNER" : "CUSTOMER";

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash,
        role,
        phone: input.phone || null,
        timezone: input.timezone || "UTC",
      },
    });

    if (role === "BUSINESS_OWNER") {
      const bName = input.businessName?.trim() || `${input.name}'s Business`;
      const slug = await generateUniqueSlug(bName);
      await tx.business.create({
        data: {
          ownerId: user.id,
          name: bName,
          slug,
          timezone: input.timezone || "UTC",
          contactEmail: user.email,
          onboardingCompleted: false,
          onboardingStep: 1,
        },
      });
    } else {
      await tx.customerProfile.create({
        data: {
          userId: user.id,
        },
      });
    }

    await tx.emailVerificationToken.create({
      data: {
        userId: user.id,
        tokenHash: verifyTokenHash,
        expiresAt,
      },
    });

    return user;
  });

  const verifyUrl = `${APP_URL}/verify-email?token=${rawVerifyToken}`;
  await sendTransactionalEmail({
    toEmail: created.email,
    subject: "Verify your SlotCraft AI email address",
    type: "VERIFY_EMAIL",
    bodyText: `Welcome ${created.name}! Please verify your email address by visiting: ${verifyUrl}`,
    actionUrl: verifyUrl,
  });

  const hydrated = await prisma.user.findUniqueOrThrow({
    where: { id: created.id },
    include: { ownedBusiness: true, customerProfile: true },
  });

  const sessionToken = await signSessionToken({
    sub: hydrated.id,
    role: hydrated.role,
    email: hydrated.email,
  });

  return {
    user: {
      id: hydrated.id,
      name: hydrated.name,
      email: hydrated.email,
      role: hydrated.role,
      emailVerifiedAt: hydrated.emailVerifiedAt,
      ownedBusiness: hydrated.ownedBusiness,
    },
    sessionToken,
    redirectTo: getHomeRouteForRole(hydrated),
    verificationTokenPreview: rawVerifyToken,
  };
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({
    where: { email: input.email.toLowerCase() },
    include: {
      ownedBusiness: { select: { id: true, onboardingCompleted: true, status: true } },
      staffProfile: { select: { id: true, businessId: true, inviteStatus: true } },
    },
  });

  if (!user || !verifyPassword(input.password, user.passwordHash)) {
    throw new AuthorizationError("Invalid email or password", 401);
  }
  if (!user.isActive) {
    throw new AuthorizationError("Account is disabled. Contact administrator.", 403);
  }
  if (user.role === "STAFF" && user.staffProfile?.inviteStatus === "DISABLED") {
    throw new AuthorizationError("Your staff access has been disabled by the business owner.", 403);
  }
  if (user.role === "STAFF" && user.staffProfile?.inviteStatus === "INVITED") {
    throw new AuthorizationError("Please accept your staff invitation link first.", 403);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const sessionToken = await signSessionToken({
    sub: user.id,
    role: user.role,
    email: user.email,
  });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerifiedAt: user.emailVerifiedAt,
    },
    sessionToken,
    redirectTo: getHomeRouteForRole(user),
  };
}

export async function verifyEmailToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new AuthorizationError("Verification link is invalid or has expired", 400);
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return { verified: true, email: record.user.email };
}

export async function resendVerificationEmail(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AuthorizationError("User not found", 404);
  if (user.emailVerifiedAt) {
    return { alreadyVerified: true };
  }

  const rawToken = generateRandomToken();
  await prisma.emailVerificationToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
    },
  });

  const verifyUrl = `${APP_URL}/verify-email?token=${rawToken}`;
  await sendTransactionalEmail({
    toEmail: user.email,
    subject: "Verify your SlotCraft AI email address",
    type: "VERIFY_EMAIL",
    bodyText: `Click here to verify your email: ${verifyUrl}`,
    actionUrl: verifyUrl,
  });

  return { sent: true, verificationTokenPreview: rawToken };
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  });
  if (!user || !user.isActive) {
    return { sent: true };
  }

  const rawToken = generateRandomToken();
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 1000 * 60 * 60), // 1h
    },
  });

  const resetUrl = `${APP_URL}/reset-password?token=${rawToken}`;
  await sendTransactionalEmail({
    toEmail: user.email,
    subject: "Reset your SlotCraft AI password",
    type: "PASSWORD_RESET",
    bodyText: `Reset your password using this link (valid for 1 hour): ${resetUrl}`,
    actionUrl: resetUrl,
  });

  return { sent: true, resetTokenPreview: rawToken };
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string) {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    throw new AuthorizationError("Password reset link is invalid or expired", 400);
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash: hashPassword(newPassword) },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return { reset: true };
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
    throw new AuthorizationError("Current password is incorrect", 400);
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: hashPassword(newPassword) },
  });
  return { updated: true };
}
