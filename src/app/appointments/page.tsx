"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { getWorkspaceNavItems } from "@/lib/nav-config";
import { FormFieldSchema } from "@/lib/form-schema";
import { Search } from "lucide-react";

interface AppointmentRow {
  id: string;
  referenceCode: string;
  serviceId: string;
  staffId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  customerTimezone: string;
  startUtc: string;
  endUtc: string;
  status: string;
  internalNotes: string | null;
  formResponses: Record<string, unknown>;
  formFields: FormFieldSchema[];
  service: { id: string; name: string; durationMin: number };
  staff: { id: string; user: { name: string } } | null;
}

export default function AppointmentsManagementPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
    ownedBusiness?: { name: string; slug: string } | null;
    staffProfile?: { business: { name: string; slug: string }; canEditServices: boolean } | null;
  } | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [selected, setSelected] = useState<AppointmentRow | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [notesDraft, setNotesDraft] = useState("");
  const [reschedDate, setReschedDate] = useState(
    new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [reschedSlots, setReschedSlots] = useState<Array<{ startUtc: string; businessTimeLabel: string }>>([]);
  const [reschedUtc, setReschedUtc] = useState("");
  const [showResched, setShowResched] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadAppointments() {
    const qs = new URLSearchParams({
      status: statusFilter,
      ...(search.trim() ? { search: search.trim() } : {}),
    });
    const res = await fetch(`/api/appointments?${qs}`);
    if (res.ok) {
      const data = await res.json();
      const rows = (data.appointments || []) as AppointmentRow[];
      setAppointments(rows);
      if (selected) {
        const refreshed = rows.find((r) => r.id === selected.id) || rows[0] || null;
        setSelected(refreshed);
        setNotesDraft(refreshed?.internalNotes || "");
      } else if (rows[0]) {
        setSelected(rows[0]);
        setNotesDraft(rows[0].internalNotes || "");
      }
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
        await loadAppointments();
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading && user) {
      loadAppointments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, search]);

  useEffect(() => {
    if (!showResched || !selected) return;
    const slug = user?.ownedBusiness?.slug || user?.staffProfile?.business?.slug;
    if (!slug) return;
    const qs = new URLSearchParams({
      serviceId: selected.serviceId,
      date: reschedDate,
      excludeId: selected.id,
    });
    fetch(`/api/public/businesses/${slug}/availability?${qs}`)
      .then((r) => r.json())
      .then((d) => {
        setReschedSlots(d.slots || []);
        setReschedUtc(d.slots?.[0]?.startUtc || "");
      })
      .catch(() => setReschedSlots([]));
  }, [showResched, reschedDate, selected, user]);

  async function runAction(
    action: "ACCEPT" | "REJECT" | "COMPLETE" | "NO_SHOW" | "CANCEL" | "NOTES" | "RESCHEDULE"
  ) {
    if (!selected) return;
    setMsg(null);
    const res = await fetch(`/api/appointments/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        ...(action === "NOTES" ? { internalNotes: notesDraft } : {}),
        ...(action === "RESCHEDULE" ? { newStartUtc: reschedUtc } : {}),
      }),
    });
    if (res.ok) {
      setShowResched(false);
      setMsg(`Action "${action}" completed.`);
      await loadAppointments();
    }
  }

  if (loading || !user) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading appointments...</div>;
  }

  return (
    <AppShell
      user={user}
      brandName={user.ownedBusiness?.name || user.staffProfile?.business?.name || "Workspace"}
      brandSubtitle="Appointment Management"
      navItems={getWorkspaceNavItems(user.role, user.staffProfile?.canEditServices)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Appointments</h1>
          <p className="text-xs text-slate-500 mt-1">
            Review, accept/reject, reschedule, complete, or mark no-show and inspect submitted forms.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer or #APT..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
          />
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs">
        {["ALL", "PENDING", "CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED", "REJECTED"].map(
          (st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg font-semibold border whitespace-nowrap ${
                statusFilter === st
                  ? "bg-primary text-white border-primary"
                  : "bg-white border-slate-200 text-slate-600"
              }`}
            >
              {st}
            </button>
          )
        )}
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-2">
          {appointments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
              No appointments match the current filter.
            </div>
          ) : (
            appointments.map((apt) => (
              <button
                key={apt.id}
                type="button"
                onClick={() => {
                  setSelected(apt);
                  setNotesDraft(apt.internalNotes || "");
                  setShowResched(false);
                }}
                className={`w-full text-left p-4 rounded-2xl border transition ${
                  selected?.id === apt.id
                    ? "border-primary bg-indigo-50/40 shadow-sm"
                    : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {apt.customerName}{" "}
                      <span className="font-mono text-xs text-slate-500">
                        {apt.referenceCode}
                      </span>
                    </div>
                    <div className="text-slate-600 mt-0.5">
                      {apt.service.name} ({apt.service.durationMin}m) ·{" "}
                      {new Date(apt.startUtc).toLocaleString()}
                    </div>
                  </div>
                  <StatusBadge
                    label={apt.status}
                    tone={
                      apt.status === "CONFIRMED" || apt.status === "COMPLETED"
                        ? "success"
                        : apt.status === "PENDING"
                        ? "warning"
                        : "danger"
                    }
                  />
                </div>
              </button>
            ))
          )}
        </div>

        {/* Detail Panel */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm">
          {!selected ? (
            <div className="text-xs text-slate-500 text-center py-8">
              Select an appointment to manage status, notes, and submitted form details.
            </div>
          ) : (
            <>
              <div className="border-b border-slate-200 pb-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-primary font-semibold">
                    {selected.referenceCode}
                  </span>
                  <StatusBadge label={selected.status} tone="primary" />
                </div>
                <h2 className="text-base font-bold text-slate-900 mt-1">
                  {selected.customerName}
                </h2>
                <div className="text-xs text-slate-500">
                  {selected.customerEmail}
                  {selected.customerPhone ? ` · ${selected.customerPhone}` : ""}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {selected.service.name} · {selected.staff?.user.name || "Business"}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-xs">
                {selected.status === "PENDING" && (
                  <>
                    <button
                      onClick={() => runAction("ACCEPT")}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => runAction("REJECT")}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-rose-600 font-semibold"
                    >
                      Reject
                    </button>
                  </>
                )}
                {selected.status === "CONFIRMED" && (
                  <>
                    <button
                      onClick={() => runAction("COMPLETE")}
                      className="px-3 py-1.5 rounded-lg bg-primary text-white font-semibold"
                    >
                      Mark Completed
                    </button>
                    <button
                      onClick={() => runAction("NO_SHOW")}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-amber-700 font-semibold"
                    >
                      No-Show
                    </button>
                  </>
                )}
                {!["CANCELLED", "REJECTED", "COMPLETED"].includes(selected.status) && (
                  <>
                    <button
                      onClick={() => setShowResched(!showResched)}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 font-medium"
                    >
                      Reschedule
                    </button>
                    <button
                      onClick={() => runAction("CANCEL")}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-rose-600 font-medium"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>

              {showResched && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="font-semibold">Pick New Slot</div>
                  <input
                    type="date"
                    value={reschedDate}
                    onChange={(e) => setReschedDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-white"
                  />
                  <select
                    value={reschedUtc}
                    onChange={(e) => setReschedUtc(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-white"
                  >
                    {reschedSlots.length === 0 ? (
                      <option value="">No available slots</option>
                    ) : (
                      reschedSlots.map((s) => (
                        <option key={s.startUtc} value={s.startUtc}>
                          {s.businessTimeLabel}
                        </option>
                      ))
                    )}
                  </select>
                  <button
                    disabled={!reschedUtc}
                    onClick={() => runAction("RESCHEDULE")}
                    className="w-full py-1.5 rounded-lg bg-primary text-white font-semibold disabled:opacity-40"
                  >
                    Confirm Reschedule
                  </button>
                </div>
              )}

              {selected.formFields.length > 0 && (
                <div className="space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-800">
                    Submitted Intake Form Responses
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    {selected.formFields
                      .filter((f) => f.type !== "instructions")
                      .map((f) => {
                        const val = selected.formResponses[f.id];
                        return (
                          <div key={f.id} className="flex justify-between gap-2">
                            <span className="text-slate-500">{f.label}:</span>
                            <span className="font-medium text-slate-900 text-right">
                              {Array.isArray(val)
                                ? val.join(", ")
                                : val && typeof val === "object" && "name" in val
                                ? (val as { name: string }).name
                                : val !== undefined && val !== null && val !== ""
                                ? String(val)
                                : "—"}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              <div className="space-y-2 text-xs">
                <label className="block font-semibold text-slate-800">
                  Internal Staff Notes
                </label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Private notes (never visible to customers)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
                <button
                  onClick={() => runAction("NOTES")}
                  className="px-4 py-1.5 rounded-lg border border-slate-200 font-semibold hover:bg-slate-50"
                >
                  Save Internal Notes
                </button>
              </div>
            </>
          )}
        </aside>
      </div>
    </AppShell>
  );
}
