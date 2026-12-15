import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "slotcraft_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET || "slotcraft-local-dev-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ role: payload.role, email: payload.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || typeof payload.role !== "string" || typeof payload.email !== "string") {
      return null;
    }
    return {
      sub: payload.sub,
      role: payload.role as UserRole,
      email: payload.email,
    };
  } catch {
    return null;
  }
}

function useSecureCookies(): boolean {
  if (process.env.APP_URL) {
    return process.env.APP_URL.startsWith("https://");
  }
  return process.env.NODE_ENV === "production";
}

export function attachSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookies(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookies(),
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUserFromToken(token: string | undefined) {
  if (!token) return null;
  const verified = await verifySessionToken(token);
  if (!verified) return null;

  const user = await prisma.user.findUnique({
    where: { id: verified.sub },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      phone: true,
      timezone: true,
      avatarUrl: true,
      emailVerifiedAt: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      ownedBusiness: {
        select: {
          id: true,
          name: true,
          slug: true,
          industry: true,
          timezone: true,
          currency: true,
          onboardingCompleted: true,
          onboardingStep: true,
          status: true,
          subscriptionTier: true,
          brandColor: true,
        },
      },
      staffProfile: {
        select: {
          id: true,
          businessId: true,
          title: true,
          inviteStatus: true,
          canViewAllAppointments: true,
          canViewCustomerContact: true,
          canManageAvailability: true,
          canEditServices: true,
          business: {
            select: {
              id: true,
              name: true,
              slug: true,
              industry: true,
              timezone: true,
              brandColor: true,
            },
          },
        },
      },
      customerProfile: {
        select: {
          id: true,
          defaultAddress: true,
          emailReminders: true,
          inAppReminders: true,
        },
      },
    },
  });

  if (!user || !user.isActive) return null;
  if (user.role === "STAFF" && user.staffProfile?.inviteStatus === "DISABLED") {
    return null;
  }
  return user;
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getCurrentUserFromToken(token);
}

export type AuthenticatedUser = NonNullable<Awaited<ReturnType<typeof getSessionUser>>>;

export function getHomeRouteForRole(user: {
  role: UserRole;
  ownedBusiness?: { onboardingCompleted: boolean } | null;
}): string {
  switch (user.role) {
    case "PLATFORM_ADMIN":
      return "/admin";
    case "BUSINESS_OWNER":
      return user.ownedBusiness?.onboardingCompleted ? "/dashboard" : "/onboarding";
    case "STAFF":
      return "/dashboard";
    case "CUSTOMER":
      return "/customer/dashboard";
    default:
      return "/login";
  }
}
