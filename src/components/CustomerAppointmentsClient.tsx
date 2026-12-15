"use client";

import { useEffect, useState } from "react";
import { StatusBadge } from "./StatusBadge";

interface CustomerAppointment {
  id: string;
  referenceCode: string;
  serviceId: string;
  startUtc: string;
  endUtc: string;
  status: string;
  customerTimezone: string;
  cancelReason: string | null;
  business: {
    id: string;
    name: string;
    slug: string;
    industry: string;
    timezone: string;
    brandColor: string;
  };
  service: {
    id: string;
    name: string;
    durationMin: number;
    priceCents: number;
    currency: string;
    cancellationPolicyHours: number;
  };
  staffName: string;
}

interface SlotOpt {
  startUtc: string;
  customerTimeLabel: string;
  staffName: string;
}

export function CustomerAppointmentsClient() {
  const [appointments, setAppointments] = useState<CustomerAppointment[]>([]);
  const [tab, setTab] = useState<"upcoming" | "past" | "cancelled">("upcoming");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<CustomerAppointment | null>(null);
  const [reschedDate, setReschedDate] = useState(
    new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [reschedSlots, setReschedSlots] = useState<SlotOpt[]>([]);
  const [selectedSlotUtc, setSelectedSlotUtc] = useState("");

  async function load() {
    const res = await fetch("/api/customer/appointments");
    if (res.ok) {
      const data = await res.json();
      setAppointments(data.appointments || []);
    }
  }

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!rescheduleTarget || !reschedDate) return;
    const qs = new URLSearchParams({
      serviceId: rescheduleTarget.serviceId,
      date: reschedDate,
      tz: rescheduleTarget.customerTimezone,
      excludeId: rescheduleTarget.id,
    });
    fetch(`/api/public/businesses/${rescheduleTarget.business.slug}/availability?${qs}`)
      .then((r) => r.json())
      .then((d) => {
        setReschedSlots(d.slots || []);
        setSelectedSlotUtc(d.slots?.[0]?.startUtc || "");
      })
      .catch(() => setReschedSlots([]));
  }, [rescheduleTarget, reschedDate]);

  async function handleCancel(aptId: string) {
    setErr(null);
    setMsg(null);
    const res = await fetch(`/api/customer/appointments/${aptId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CANCEL", reason: "Cancelled via customer portal" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Could not cancel appointment");
      return;
    }
    setMsg("Appointment cancelled and notification sent.");
    await load();
  }

  async function handleRescheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduleTarget || !selectedSlotUtc) return;
    setErr(null);
    setMsg(null);
    const res = await fetch(`/api/customer/appointments/${rescheduleTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RESCHEDULE",
        newStartUtc: selectedSlotUtc,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Could not reschedule");
      return;
    }
    setRescheduleTarget(null);
    setMsg("Appointment rescheduled and confirmation sent.");
    await load();
  }

  const now = new Date();
  const filtered = appointments.filter((a) => {
    if (tab === "cancelled") return a.status === "CANCELLED" || a.status === "REJECTED";
    if (tab === "past") return a.status === "COMPLETED" || new Date(a.startUtc) < now;
    return (
      !["CANCELLED", "REJECTED", "COMPLETED"].includes(a.status) &&
      new Date(a.startUtc) >= now
    );
  });

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">Loading appointments...</div>;
  }

  return (
    <div className="space-y-4">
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

      <div className="flex gap-2 text-xs">
        {[
          ["upcoming", "Upcoming"],
          ["past", "Past / Completed"],
          ["cancelled", "Cancelled"],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as typeof tab)}
            className={`px-3.5 py-1.5 rounded-lg font-semibold border ${
              tab === k
                ? "bg-primary text-white border-primary"
                : "bg-white border-slate-200 text-slate-600"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No appointments in this category yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filtered.map((a) => (
              <div
                key={a.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-bold text-sm text-slate-900">
                    {a.business.name} — {a.service.name}
                  </div>
                  <div className="text-slate-600">
                    Ref: <span className="font-mono">{a.referenceCode}</span> · With{" "}
                    {a.staffName} · {new Date(a.startUtc).toLocaleString()}
                  </div>
                  <div className="text-slate-400">
                    Policy: {a.service.cancellationPolicyHours}h advance notice required
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={a.status}
                    tone={
                      a.status === "CONFIRMED" || a.status === "COMPLETED"
                        ? "success"
                        : a.status === "PENDING"
                        ? "warning"
                        : "danger"
                    }
                  />
                  {tab === "upcoming" && (
                    <>
                      <button
                        onClick={() => setRescheduleTarget(a)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 font-medium hover:bg-slate-50"
                      >
                        Reschedule
                      </button>
                      <button
                        onClick={() => handleCancel(a.id)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-rose-600 font-medium hover:bg-rose-50"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleRescheduleSubmit}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xl text-xs"
          >
            <h3 className="text-base font-bold text-slate-900">
              Reschedule {rescheduleTarget.service.name}
            </h3>
            <div>
              <label className="block font-medium text-slate-700 mb-1">New Date</label>
              <input
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={reschedDate}
                onChange={(e) => setReschedDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Available Time Slots
              </label>
              {reschedSlots.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-50 text-slate-500">
                  No open slots on this date.
                </div>
              ) : (
                <select
                  value={selectedSlotUtc}
                  onChange={(e) => setSelectedSlotUtc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  {reschedSlots.map((s) => (
                    <option key={s.startUtc} value={s.startUtc}>
                      {s.customerTimeLabel} ({s.staffName})
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={!selectedSlotUtc}
                className="px-4 py-2 rounded-lg bg-primary text-white font-semibold disabled:opacity-40"
              >
                Confirm Reschedule
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
