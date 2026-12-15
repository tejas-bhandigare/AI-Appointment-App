import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getBusinessDashboardData } from "@/services/dashboard.service";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { getWorkspaceNavItems } from "@/lib/nav-config";

export default async function BusinessDashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "CUSTOMER") redirect("/customer/dashboard");
  if (user.role === "PLATFORM_ADMIN") redirect("/admin");

  const data = await getBusinessDashboardData(user);
  const isOwner = data.roleContext.isOwner;
  const navItems = getWorkspaceNavItems(
    user.role,
    data.roleContext.permissions.canEditServices
  );

  return (
    <AppShell
      user={user}
      brandName={data.business.name}
      brandSubtitle={`${data.business.industry} · ${isOwner ? "Owner Portal" : "Staff Portal"}`}
      navItems={navItems}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isOwner ? "Business Owner Dashboard" : "Staff Workspace Dashboard"}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tenant ID: <span className="font-mono">{data.business.id}</span> · Slug:{" "}
            <span className="font-mono">/book/{data.business.slug}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge
            label={data.business.status}
            tone={data.business.status === "ACTIVE" ? "success" : "warning"}
          />
          <StatusBadge label={`Tier: ${data.business.subscriptionTier}`} tone="primary" />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">Visible Bookings (Preview)</div>
          <div className="text-2xl font-bold tabular-nums text-slate-900">
            {data.stats.visibleBookingsCount}
          </div>
          <div className="text-xs text-slate-500">
            {data.roleContext.permissions.canViewAllAppointments
              ? "All business records"
              : "Assigned to you only"}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">Confirmed</div>
          <div className="text-2xl font-bold tabular-nums text-emerald-600">
            {data.stats.confirmedCount}
          </div>
          <div className="text-xs text-slate-500">Tenant-scoped</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">Pending Review</div>
          <div className="text-2xl font-bold tabular-nums text-amber-600">
            {data.stats.pendingCount}
          </div>
          <div className="text-xs text-slate-500">Phase 4 workflow ready</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">Active Staff</div>
          <div className="text-2xl font-bold tabular-nums text-slate-900">
            {data.stats.staffCount}
          </div>
          <div className="text-xs text-slate-500">Team members</div>
        </div>
      </div>

      {/* Role & Authorization Summary */}
      {!isOwner && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 text-xs text-indigo-950 space-y-1">
          <div className="font-semibold">Staff Authorization Scope Active</div>
          <div className="flex flex-wrap gap-2 pt-1">
            <StatusBadge
              label={
                data.roleContext.permissions.canViewAllAppointments
                  ? "View All Appointments: ON"
                  : "Assigned Appointments Only"
              }
              tone="primary"
            />
            <StatusBadge
              label={
                data.roleContext.permissions.canViewCustomerContact
                  ? "Customer Contact: Visible"
                  : "Customer Contact: Masked"
              }
              tone={data.roleContext.permissions.canViewCustomerContact ? "success" : "warning"}
            />
            <StatusBadge
              label={
                data.roleContext.permissions.canManageAvailability
                  ? "Manage Own Availability: ON"
                  : "Availability Locked by Owner"
              }
              tone={data.roleContext.permissions.canManageAvailability ? "success" : "neutral"}
            />
          </div>
        </div>
      )}

      {/* Isolated Bookings Preview Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Tenant-Isolated Schedule Preview
            </h2>
            <p className="text-xs text-slate-500">
              Verifying strict tenant isolation & staff permission filtering. Full booking engine arrives in Phase 4.
            </p>
          </div>
          {isOwner && (
            <Link
              href="/staff"
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Manage Staff Permissions →
            </Link>
          )}
        </div>

        {data.bookings.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No bookings assigned in this scope yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {data.bookings.map((b) => (
              <div
                key={b.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-semibold text-slate-900">{b.serviceName}</div>
                  <div className="text-slate-600">
                    Customer: <span className="font-medium">{b.customer.name}</span>
                    {b.customer.email ? (
                      <span className="text-slate-500"> · {b.customer.email}</span>
                    ) : (
                      <span className="ml-1.5 text-amber-700 font-medium">(Contact Masked)</span>
                    )}
                  </div>
                  {b.internalNotes && (
                    <div className="text-slate-500 italic">Note: {b.internalNotes}</div>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-medium text-slate-700">{b.staffName}</div>
                    <div className="text-slate-500 tabular-nums">
                      {new Date(b.scheduledAt).toLocaleString()}
                    </div>
                  </div>
                  <StatusBadge
                    label={b.status}
                    tone={b.status === "CONFIRMED" ? "success" : "warning"}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
