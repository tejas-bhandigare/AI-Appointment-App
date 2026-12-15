"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, NavItem } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";

interface PlanItem {
  id: string;
  tier: "FREE" | "PRO" | "BUSINESS";
  name: string;
  monthlyPriceCents: number;
  maxMonthlyBookings: number;
  maxStaff: number;
  maxForms: number;
  aiMonthlyLimit: number;
}

interface AdminData {
  metrics: {
    totalBusinesses: number;
    activeBusinesses: number;
    totalUsers: number;
    totalBookings: number;
    roleBreakdown: Record<string, number>;
  };
  businesses: Array<{
    id: string;
    name: string;
    slug: string;
    industry: string;
    status: "ACTIVE" | "TRIAL" | "SUSPENDED";
    subscriptionTier: "FREE" | "PRO" | "BUSINESS";
    owner: { name: string; email: string };
    _count: { staff: number; bookings: number };
  }>;
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    isActive: boolean;
    emailVerifiedAt: string | null;
  }>;
}

interface AuditLogItem {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  createdAt: string;
}

const ADMIN_NAV: NavItem[] = [
  { label: "Platform Overview", href: "/admin", icon: "admin" },
];

export default function AdminDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
  } | null>(null);
  const [data, setData] = useState<AdminData | null>(null);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [healthStatus, setHealthStatus] = useState<string>("checking");
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    const [meRes, admRes, plnRes, audRes, hltRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/admin/overview"),
      fetch("/api/plans"),
      fetch("/api/audit-logs"),
      fetch("/api/health"),
    ]);
    if (!meRes.ok) {
      router.push("/login");
      return;
    }
    const me = await meRes.json();
    if (me.user.role !== "PLATFORM_ADMIN") {
      router.push("/");
      return;
    }
    setUser(me.user);
    if (admRes.ok) setData(await admRes.json());
    if (plnRes.ok) setPlans((await plnRes.json()).plans || []);
    if (audRes.ok) setAuditLogs((await audRes.json()).logs || []);
    if (hltRes.ok) {
      const h = await hltRes.json();
      setHealthStatus(`${h.status.toUpperCase()} (${h.dbLatencyMs}ms DB)`);
    }
  }

  useEffect(() => {
    loadAll().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function updateBusinessStatus(
    businessId: string,
    status: "ACTIVE" | "SUSPENDED"
  ) {
    await fetch(`/api/admin/businesses/${businessId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadAll();
  }

  async function toggleUserActive(userId: string, isActive: boolean) {
    await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
    await loadAll();
  }

  async function savePlanLimits(p: PlanItem) {
    setMsg(null);
    const res = await fetch(`/api/admin/plans/${p.tier}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        maxMonthlyBookings: Number(p.maxMonthlyBookings),
        maxStaff: Number(p.maxStaff),
        maxForms: Number(p.maxForms),
        aiMonthlyLimit: Number(p.aiMonthlyLimit),
        monthlyPriceCents: Number(p.monthlyPriceCents),
      }),
    });
    if (res.ok) {
      setMsg(`Updated ${p.name} configurable limits.`);
      await loadAll();
    }
  }

  if (loading || !user || !data) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading Admin Console...</div>;
  }

  return (
    <AppShell
      user={user}
      brandName="SlotCraft Admin"
      brandSubtitle="Platform Governance & SaaS Plans"
      navItems={ADMIN_NAV}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Platform Admin Dashboard</h1>
          <p className="text-xs text-slate-500 mt-1">
            Multi-tenant governance, configurable SaaS plans, audit logs, and system health.
          </p>
        </div>
        <StatusBadge label={`System: ${healthStatus}`} tone="success" />
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Registered Businesses</div>
          <div className="text-2xl font-bold tabular-nums">{data.metrics.totalBusinesses}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Active Businesses</div>
          <div className="text-2xl font-bold tabular-nums text-emerald-600">
            {data.metrics.activeBusinesses}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Users</div>
          <div className="text-2xl font-bold tabular-nums">{data.metrics.totalUsers}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Audit Events Logged</div>
          <div className="text-2xl font-bold tabular-nums">{auditLogs.length}</div>
        </div>
      </div>

      {/* Configurable SaaS Plan Limits */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-slate-900">
          Configurable SaaS Subscription Plans
        </h2>
        <div className="grid md:grid-cols-3 gap-4 text-xs">
          {plans.map((p, idx) => (
            <div key={p.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <div className="font-bold text-sm text-slate-900">
                {p.name} ({p.tier})
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[11px] text-slate-500">Bookings/mo</span>
                  <input
                    type="number"
                    value={p.maxMonthlyBookings}
                    onChange={(e) => {
                      const next = [...plans];
                      next[idx] = { ...p, maxMonthlyBookings: Number(e.target.value) };
                      setPlans(next);
                    }}
                    className="w-full px-2 py-1 rounded border border-slate-200 bg-white mt-0.5"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-500">Max Staff</span>
                  <input
                    type="number"
                    value={p.maxStaff}
                    onChange={(e) => {
                      const next = [...plans];
                      next[idx] = { ...p, maxStaff: Number(e.target.value) };
                      setPlans(next);
                    }}
                    className="w-full px-2 py-1 rounded border border-slate-200 bg-white mt-0.5"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-500">Max Forms</span>
                  <input
                    type="number"
                    value={p.maxForms}
                    onChange={(e) => {
                      const next = [...plans];
                      next[idx] = { ...p, maxForms: Number(e.target.value) };
                      setPlans(next);
                    }}
                    className="w-full px-2 py-1 rounded border border-slate-200 bg-white mt-0.5"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-slate-500">AI Calls/mo</span>
                  <input
                    type="number"
                    value={p.aiMonthlyLimit}
                    onChange={(e) => {
                      const next = [...plans];
                      next[idx] = { ...p, aiMonthlyLimit: Number(e.target.value) };
                      setPlans(next);
                    }}
                    className="w-full px-2 py-1 rounded border border-slate-200 bg-white mt-0.5"
                  />
                </label>
              </div>
              <button
                onClick={() => savePlanLimits(p)}
                className="w-full py-1.5 rounded-lg bg-primary text-white font-semibold"
              >
                Save {p.tier} Limits
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Businesses Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Registered Businesses</h2>
        </div>
        <div className="divide-y divide-slate-200">
          {data.businesses.map((b) => (
            <div
              key={b.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <div className="font-semibold text-slate-900">
                  {b.name} <span className="font-mono text-slate-500">/book/{b.slug}</span>
                </div>
                <div className="text-slate-500">
                  Owner: {b.owner.name} ({b.owner.email}) · {b.industry} · {b._count.staff} staff
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge label={b.subscriptionTier} tone="primary" />
                <StatusBadge
                  label={b.status}
                  tone={
                    b.status === "ACTIVE"
                      ? "success"
                      : b.status === "TRIAL"
                      ? "warning"
                      : "danger"
                  }
                />
                {b.status !== "SUSPENDED" ? (
                  <button
                    onClick={() => updateBusinessStatus(b.id, "SUSPENDED")}
                    className="px-2.5 py-1 rounded border border-slate-200 text-rose-600 hover:bg-rose-50"
                  >
                    Suspend
                  </button>
                ) : (
                  <button
                    onClick={() => updateBusinessStatus(b.id, "ACTIVE")}
                    className="px-2.5 py-1 rounded border border-slate-200 text-emerald-700 hover:bg-emerald-50"
                  >
                    Activate
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">User Accounts & Roles</h2>
        </div>
        <div className="divide-y divide-slate-200">
          {data.users.map((u) => (
            <div
              key={u.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div>
                <div className="font-semibold text-slate-900">{u.name}</div>
                <div className="text-slate-500">{u.email}</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge label={u.role} tone="neutral" />
                <StatusBadge
                  label={u.emailVerifiedAt ? "Verified" : "Unverified"}
                  tone={u.emailVerifiedAt ? "success" : "warning"}
                />
                {u.role !== "PLATFORM_ADMIN" && (
                  <button
                    onClick={() => toggleUserActive(u.id, !u.isActive)}
                    className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50"
                  >
                    {u.isActive ? "Disable" : "Enable"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
