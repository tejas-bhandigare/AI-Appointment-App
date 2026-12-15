"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { getWorkspaceNavItems } from "@/lib/nav-config";
import { FormFieldSchema } from "@/lib/form-schema";
import { Search } from "lucide-react";

interface CustomerSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  notes: string | null;
  totalBookings: number;
  noShowCount: number;
  isRepeatCustomer: boolean;
  lastBookingAt: string | null;
}

interface CustomerDetail {
  customer: CustomerSummary;
  appointments: Array<{
    id: string;
    referenceCode: string;
    startUtc: string;
    status: string;
    service: { name: string; durationMin: number };
    staffName: string;
    formResponses: Record<string, unknown>;
    formFields: FormFieldSchema[];
  }>;
}

export default function CustomersCrmPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
    ownedBusiness?: { name: string } | null;
    staffProfile?: { business: { name: string }; canEditServices: boolean } | null;
  } | null>(null);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [search, setSearch] = useState("");
  const [repeatOnly, setRepeatOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadCustomers() {
    const qs = new URLSearchParams({
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(repeatOnly ? { repeat: "true" } : {}),
    });
    const res = await fetch(`/api/customers?${qs}`);
    if (res.ok) {
      const data = await res.json();
      setCustomers(data.customers || []);
    }
  }

  async function openDetail(id: string) {
    setMsg(null);
    const res = await fetch(`/api/customers/${id}`);
    if (res.ok) {
      const d = (await res.json()) as CustomerDetail;
      setDetail(d);
      setNotesDraft(d.customer.notes || "");
    }
  }

  async function saveNotes() {
    if (!detail) return;
    setMsg(null);
    const res = await fetch(`/api/customers/${detail.customer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: notesDraft }),
    });
    if (res.ok) {
      setMsg("Customer notes saved.");
      await loadCustomers();
    }
  }

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          router.push("/login");
          return;
        }
        const { user: u } = await res.json();
        if (u.role !== "BUSINESS_OWNER" && u.role !== "STAFF") {
          router.push("/");
          return;
        }
        setUser(u);
        await loadCustomers();
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading && user) loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, repeatOnly]);

  if (loading || !user) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading customers...</div>;
  }

  return (
    <AppShell
      user={user}
      brandName={user.ownedBusiness?.name || user.staffProfile?.business?.name || "Workspace"}
      brandSubtitle="Customer CRM & History"
      navItems={getWorkspaceNavItems(user.role, user.staffProfile?.canEditServices)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Customers</h1>
          <p className="text-xs text-slate-500 mt-1">
            View customer profiles, appointment history, submitted form responses, repeat customer status, and private notes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>
          <button
            onClick={() => setRepeatOnly(!repeatOnly)}
            className={`px-3 py-1.5 rounded-xl border font-semibold ${
              repeatOnly
                ? "bg-primary text-white border-primary"
                : "bg-white border-slate-200 text-slate-700"
            }`}
          >
            Repeat Customers Only
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 space-y-2">
          {customers.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
              No customers found in this business directory yet.
            </div>
          ) : (
            customers.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openDetail(c.id)}
                className={`w-full text-left p-4 rounded-2xl border transition ${
                  detail?.customer.id === c.id
                    ? "border-primary bg-indigo-50/40"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      {c.name}
                      {c.isRepeatCustomer && (
                        <StatusBadge label="Repeat Customer" tone="success" />
                      )}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {c.email}
                      {c.phone ? ` · ${c.phone}` : ""}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-bold text-slate-900">{c.totalBookings} bookings</div>
                    {c.noShowCount > 0 && (
                      <div className="text-rose-600">{c.noShowCount} no-show</div>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        <aside className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
          {!detail ? (
            <div className="text-center text-xs text-slate-500 py-10">
              Select a customer to view appointment history, form responses, and notes.
            </div>
          ) : (
            <>
              <div className="border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">{detail.customer.name}</h2>
                  {detail.customer.isRepeatCustomer && (
                    <StatusBadge label="Repeat Customer" tone="success" />
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  {detail.customer.email}
                  {detail.customer.phone ? ` · ${detail.customer.phone}` : ""}
                </div>
              </div>

              {msg && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {msg}
                </div>
              )}

              <div className="space-y-2 text-xs">
                <label className="block font-semibold text-slate-800">
                  Customer Notes (Private to Business)
                </label>
                <textarea
                  rows={2}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Preferences, allergies, loyalty notes..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
                <button
                  onClick={saveNotes}
                  className="px-4 py-1.5 rounded-lg border border-slate-200 font-semibold hover:bg-slate-50"
                >
                  Save Customer Notes
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div className="font-semibold text-slate-800">
                  Appointment History & Form Responses ({detail.appointments.length})
                </div>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {detail.appointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex justify-between font-semibold text-slate-900">
                        <span>
                          {apt.service.name} ({apt.referenceCode})
                        </span>
                        <StatusBadge label={apt.status} tone="primary" />
                      </div>
                      <div className="text-slate-500">
                        {new Date(apt.startUtc).toLocaleString()} · {apt.staffName}
                      </div>
                      {apt.formFields.length > 0 && (
                        <div className="bg-white border border-slate-200 rounded-lg p-2 space-y-0.5 mt-1">
                          {apt.formFields
                            .filter((f) => f.type !== "instructions")
                            .map((f) => {
                              const v = apt.formResponses[f.id];
                              if (v === undefined || v === null || v === "") return null;
                              return (
                                <div key={f.id} className="flex justify-between gap-2">
                                  <span className="text-slate-500">{f.label}:</span>
                                  <span className="font-medium text-slate-800">
                                    {Array.isArray(v) ? v.join(", ") : String(v)}
                                  </span>
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </AppShell>
  );
}
