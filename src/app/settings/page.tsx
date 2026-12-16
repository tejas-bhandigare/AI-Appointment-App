"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";
import { StatusBadge } from "@/components/StatusBadge";
import { getWorkspaceNavItems } from "@/lib/nav-config";
import { CreditCard, Download, ShieldAlert } from "lucide-react";

interface PlanItem {
  id: string;
  tier: "FREE" | "PRO" | "BUSINESS";
  name: string;
  description: string;
  monthlyPriceCents: number;
  annualPriceCents: number;
  maxMonthlyBookings: number;
  maxStaff: number;
  maxForms: number;
  aiMonthlyLimit: number;
}

interface BillingData {
  currentPlan: PlanItem;
  plans: PlanItem[];
  usage: {
    bookingsThisMonth: number;
    staffCount: number;
    formsCount: number;
    aiCallsThisMonth: number;
  };
}

interface PaymentRow {
  id: string;
  kind: string;
  provider: string;
  externalPaymentId: string;
  amountCents: number;
  refundedCents: number;
  currency: string;
  status: string;
  createdAt: string;
}

interface AuditRow {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceType: string;
  createdAt: string;
}

export default function BusinessSettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
    ownedBusiness?: { name: string } | null;
  } | null>(null);
  const [tab, setTab] = useState<"billing" | "payments" | "audit" | "backup">("billing");
  const [billing, setBilling] = useState<BillingData | null>(null);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditRow[]>([]);
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [isNativeMobile, setIsNativeMobile] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cap = (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (cap?.isNativePlatform?.()) {
      setIsNativeMobile(true);
    }
  }, []);

  async function loadAll() {
    const [bilRes, payRes, audRes] = await Promise.all([
      fetch("/api/billing/subscribe"),
      fetch("/api/payments"),
      fetch("/api/audit-logs"),
    ]);
    if (bilRes.ok) setBilling(await bilRes.json());
    if (payRes.ok) setPayments((await payRes.json()).payments || []);
    if (audRes.ok) setAuditLogs((await audRes.json()).logs || []);
  }

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          router.push("/login");
          return;
        }
        const { user: u } = await res.json();
        if (u.role !== "BUSINESS_OWNER") {
          router.push("/dashboard");
          return;
        }
        setUser(u);
        await loadAll();
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function subscribe(tier: "FREE" | "PRO" | "BUSINESS") {
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/billing/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tier, billingCycle }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Subscription update failed");
      return;
    }
    setMsg(`Subscription updated to ${tier} (${billingCycle}).`);
    await loadAll();
  }

  async function issueRefund(paymentId: string) {
    setMsg(null);
    setErr(null);
    const res = await fetch(`/api/payments/${paymentId}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: "Owner issued refund from Settings" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Refund failed");
      return;
    }
    setMsg("Refund processed and logged.");
    await loadAll();
  }

  async function downloadBackup() {
    const res = await fetch("/api/backup");
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `slotcraft-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg("Full tenant backup exported and audit logged.");
    await loadAll();
  }

  if (loading || !user || !billing) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading settings...</div>;
  }

  return (
    <AppShell
      user={user}
      brandName={user.ownedBusiness?.name || "Workspace"}
      brandSubtitle="Subscription, Payments, Security & Backups"
      navItems={getWorkspaceNavItems(user.role)}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings & Billing</h1>
        <p className="text-xs text-slate-500 mt-1">
          Manage configurable SaaS subscription tiers, payment transactions, refunds, security audit logs, and data backups.
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 text-xs">
        {[
          ["billing", "Subscription & Usage"],
          ["payments", `Payments & Refunds (${payments.length})`],
          ["audit", `Audit Logs (${auditLogs.length})`],
          ["backup", "Backup & Account"],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as typeof tab)}
            className={`px-3.5 py-2 rounded-xl border font-semibold whitespace-nowrap ${
              tab === k
                ? "bg-primary text-white border-primary"
                : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {err}
        </div>
      )}

      {tab === "billing" && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {[
              ["Monthly Bookings", billing.usage.bookingsThisMonth, billing.currentPlan.maxMonthlyBookings],
              ["Active Staff", billing.usage.staffCount, billing.currentPlan.maxStaff],
              ["Custom Forms", billing.usage.formsCount, billing.currentPlan.maxForms],
              ["Monthly AI Calls", billing.usage.aiCallsThisMonth, billing.currentPlan.aiMonthlyLimit],
            ].map(([label, used, max]) => (
              <div key={String(label)} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                <div className="text-slate-500">{label}</div>
                <div className="text-lg font-bold tabular-nums">
                  {used} / {max}
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full"
                    style={{
                      width: `${Math.min(100, (Number(used) / Math.max(1, Number(max))) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Configurable SaaS Plans</h2>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              {(["MONTHLY", "ANNUAL"] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => setBillingCycle(c)}
                  className={`px-3 py-1 rounded-md font-semibold ${
                    billingCycle === c ? "bg-primary text-white" : "text-slate-600"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {billing.plans.map((plan) => {
              const isCurrent = plan.tier === billing.currentPlan.tier;
              const priceCents =
                billingCycle === "ANNUAL" ? plan.annualPriceCents : plan.monthlyPriceCents;
              return (
                <div
                  key={plan.id}
                  className={`bg-white rounded-2xl p-5 space-y-3 shadow-sm border ${
                    isCurrent ? "border-primary ring-1 ring-primary/20" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-base text-slate-900">{plan.name}</span>
                    {isCurrent && <StatusBadge label="Current Plan" tone="success" />}
                  </div>
                  <div className="text-2xl font-bold tabular-nums">
                    ${(priceCents / 100).toFixed(0)}
                    <span className="text-xs font-normal text-slate-500">
                      /{billingCycle === "ANNUAL" ? "year" : "mo"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{plan.description}</p>
                  <ul className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
                    <li>• Up to {plan.maxMonthlyBookings} bookings/month</li>
                    <li>• Up to {plan.maxStaff} staff seats</li>
                    <li>• Up to {plan.maxForms} custom forms</li>
                    <li>• {plan.aiMonthlyLimit} AI requests/month</li>
                  </ul>
                  {isNativeMobile ? (
                    <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-center text-[11px] text-slate-600">
                      {isCurrent ? "Active Plan" : "Manage SaaS plan upgrades via the web portal"}
                    </div>
                  ) : (
                    <button
                      disabled={isCurrent}
                      onClick={() => subscribe(plan.tier)}
                      className="w-full py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover disabled:opacity-40"
                    >
                      {isCurrent ? "Active Plan" : `Switch to ${plan.name}`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "payments" && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2 text-sm font-bold text-slate-900">
            <CreditCard className="w-4 h-4 text-primary" /> Payment Transactions
          </div>
          {payments.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No payment transactions recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 text-xs">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      {p.kind} · ${(p.amountCents / 100).toFixed(2)} {p.currency}
                    </div>
                    <div className="text-slate-500 font-mono">
                      {p.provider} · {p.externalPaymentId} · {new Date(p.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      label={p.status}
                      tone={p.status === "PAID" ? "success" : p.status.includes("REFUND") ? "warning" : "danger"}
                    />
                    {p.status === "PAID" && p.amountCents > 0 && (
                      <button
                        onClick={() => issueRefund(p.id)}
                        className="px-2.5 py-1 rounded border border-slate-200 text-rose-600 hover:bg-rose-50"
                      >
                        Refund
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "audit" && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2 text-sm font-bold text-slate-900">
            <ShieldAlert className="w-4 h-4 text-primary" /> Tenant Security Audit Logs
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">No audit events logged yet.</div>
          ) : (
            <div className="divide-y divide-slate-200 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-3.5 flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-mono font-semibold text-primary">{log.action}</span>{" "}
                    <span className="text-slate-600">
                      by {log.actorEmail} ({log.actorRole}) on {log.resourceType}
                    </span>
                  </div>
                  <span className="text-slate-400 tabular-nums">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "backup" && (
        <div className="space-y-6 max-w-2xl">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 shadow-sm text-xs">
            <h2 className="text-sm font-bold text-slate-900">Tenant Data Backup &amp; Recovery</h2>
            <p className="text-slate-600 leading-relaxed">
              Export a complete JSON snapshot of your business profile, services, custom form schemas, availability rules, blocked dates, appointments, customer directory, and payment records.
            </p>
            <button
              onClick={downloadBackup}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white font-semibold hover:bg-primary-hover"
            >
              <Download className="w-4 h-4" /> Export Tenant Backup (.json)
            </button>
          </div>
          <DeleteAccountCard userRole={user.role} />
        </div>
      )}
    </AppShell>
  );
}
