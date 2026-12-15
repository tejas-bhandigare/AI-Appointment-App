import { NextResponse } from "next/server";
import { AuthenticatedUser } from "./auth";

export class AuthorizationError extends Error {
  status: number;
  constructor(message: string, status = 403) {
    super(message);
    this.status = status;
  }
}

export function requireAuthenticated(
  user: AuthenticatedUser | null
): asserts user is AuthenticatedUser {
  if (!user) {
    throw new AuthorizationError("Authentication required", 401);
  }
}

export function requireRoles(
  user: AuthenticatedUser | null,
  allowedRoles: AuthenticatedUser["role"][]
): asserts user is AuthenticatedUser {
  requireAuthenticated(user);
  if (!allowedRoles.includes(user.role)) {
    throw new AuthorizationError("You do not have permission to perform this action", 403);
  }
}

export interface TenantContext {
  businessId: string;
  isOwner: boolean;
  staffProfileId: string | null;
  permissions: {
    canViewAllAppointments: boolean;
    canViewCustomerContact: boolean;
    canManageAvailability: boolean;
    canEditServices: boolean;
  };
}

/**
 * Resolves tenant context strictly from server-verified user ownership or active staff membership.
 * Never trusts client-provided businessId headers or payloads.
 */
export function resolveTenantContext(user: AuthenticatedUser): TenantContext {
  if (user.role === "BUSINESS_OWNER") {
    if (!user.ownedBusiness) {
      throw new AuthorizationError("Business workspace not initialized", 404);
    }
    return {
      businessId: user.ownedBusiness.id,
      isOwner: true,
      staffProfileId: null,
      permissions: {
        canViewAllAppointments: true,
        canViewCustomerContact: true,
        canManageAvailability: true,
        canEditServices: true,
      },
    };
  }

  if (user.role === "STAFF") {
    if (!user.staffProfile || user.staffProfile.inviteStatus !== "ACTIVE") {
      throw new AuthorizationError("Active staff membership required", 403);
    }
    return {
      businessId: user.staffProfile.businessId,
      isOwner: false,
      staffProfileId: user.staffProfile.id,
      permissions: {
        canViewAllAppointments: user.staffProfile.canViewAllAppointments,
        canViewCustomerContact: user.staffProfile.canViewCustomerContact,
        canManageAvailability: user.staffProfile.canManageAvailability,
        canEditServices: user.staffProfile.canEditServices,
      },
    };
  }

  throw new AuthorizationError("Business workspace access is restricted to owners and staff", 403);
}

export function assertSameBusiness(tenant: TenantContext, targetBusinessId: string): void {
  if (tenant.businessId !== targetBusinessId) {
    throw new AuthorizationError("Cross-tenant access denied", 403);
  }
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthorizationError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("[API_ERROR]", err);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}
