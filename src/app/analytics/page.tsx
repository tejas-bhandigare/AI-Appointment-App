"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getWorkspaceNavItems } from "@/lib/nav-config";

interface AnalyticsPayload {
  snapshot: {
    businessName: string;
    totalAppointmentsThisMonth: number;
    totalAppointmentsAllTime: number;
    pendingCount: number;
    confirmedCount: number;
    completedCount: number;
    cancelledCount: number;
    noShowCount: number;
    estimatedMonthlyRevenueCents: number;
    currency: string;
    busiestDays: Array<{ day: string; count: number }>;
  };
  usage: {
    tier: string;
    usedThisMonth: number;
    monthlyLimit: number;
    totalTokens: number;
  };
  serviceBreakdown: Array<{ name: string; count: number; revenueCents: number }>;
}

export default function BusinessAnalyticsPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
    ownedBusiness?: { name: string } | null;
  } | null>(null);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetch("/api/auth/me"), fetch("/api/analytics")])
      .then(async ([meRes, anRes]) => {
        if (!meRes.ok) {
          router.push("/login");
          return;
        }
        const me = await meRes.json();
        if (me.user.role !== "BUSINESS_OWNER") {
          router.push("/dashboard");
          return;
        }
        setUser(me.user);
        if (anRes.ok) setData(await anRes.json());
      })
      .finally(() => setLoading(false));
  }, [router]);

  if (loading || !user || !data) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading analytics...</div>;
  }

  const s = data.snapshot;
  const maxDayCount = Math.max(1, ...s.busiestDays.map((d) => d.count));

  return (
    <AppShell
      user={user}
      brandName={user.ownedBusiness?.name || "Workspace"}
      brandSubtitle="Business Performance & Analytics"
      navItems={getWorkspaceNavItems(user.role)}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Business Analytics</h1>
        <p className="text-xs text-slate-500 mt-1">
          Live booking performance, cancellation/no-show rates, service popularity, and AI usage metrics.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Monthly Bookings</div>
          <div className="text-2xl font-bold tabular-nums">{s.totalAppointmentsThisMonth}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Completed</div>
          <div className="text-2xl font-bold tabular-nums text-emerald-600">{s.completedCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Cancelled</div>
          <div className="text-2xl font-bold tabular-nums text-rose-600">{s.cancelledCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">No-Shows</div>
          <div className="text-2xl font-bold tabular-nums text-amber-600">{s.noShowCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Est. Monthly Value</div>
          <div className="text-2xl font-bold tabular-nums text-primary">
            {(s.estimatedMonthlyRevenueCents / 100).toFixed(0)} {s.currency}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm text-xs">
          <h2 className="text-sm font-bold text-slate-900">Top Services</h2>
          {data.serviceBreakdown.length === 0 ? (
            <div className="text-slate-500 py-6 text-center">No active bookings recorded yet.</div>
          ) : (
            data.serviceBreakdown.map((sv) => (
              <div key={sv.name} className="space-y-1">
                <div className="flex justify-between font-medium">
                  <span>{sv.name}</span>
                  <span className="tabular-nums">
                    {sv.count} bookings ({(sv.revenueCents / 100).toFixed(0)} {s.currency})
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        (sv.count / Math.max(1, s.totalAppointmentsAllTime)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm text-xs">
          <h2 className="text-sm font-bold text-slate-900">Busiest Days & AI Usage</h2>
          {s.busiestDays.length === 0 ? (
            <div className="text-slate-500 py-4 text-center">No day breakdown yet.</div>
          ) : (
            s.busiestDays.map((d) => (
              <div key={d.day} className="space-y-1">
                <div className="flex justify-between">
                  <span>{d.day}</span>
                  <span className="tabular-nums font-semibold">{d.count} bookings</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${(d.count / maxDayCount) * 100}%` }}
                  />
                </div>
              </div>
            ))
          )}
          <div className="pt-3 border-t border-slate-100 flex justify-between text-slate-600">
            <span>AI Requests This Month ({data.usage.tier})</span>
            <strong className="tabular-nums text-slate-900">
              {data.usage.usedThisMonth} / {data.usage.monthlyLimit} ({data.usage.totalTokens} tokens)
            </strong>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
