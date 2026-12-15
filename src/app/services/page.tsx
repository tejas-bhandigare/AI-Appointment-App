"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { getWorkspaceNavItems } from "@/lib/nav-config";
import { Clock, DollarSign, Edit3, Plus, Trash2 } from "lucide-react";

interface ServiceItem {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  currency: string;
  availabilityJson: string;
  bufferBeforeMin: number;
  bufferAfterMin: number;
  maxBookingsPerDay: number | null;
  advanceBookingDays: number;
  cancellationPolicyHours: number;
  cancellationRulesText: string | null;
  autoConfirm: boolean;
  isActive: boolean;
  formId: string | null;
  form: { id: string; title: string; slug: string; isPublished: boolean } | null;
}

interface FormOption {
  id: string;
  title: string;
  isPublished: boolean;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function ServicesPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
    ownedBusiness?: { name: string; currency: string } | null;
  } | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [forms, setForms] = useState<FormOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [formState, setFormState] = useState({
    name: "",
    description: "",
    durationMin: 30,
    priceDollars: "0",
    currency: "USD",
    days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    startTime: "09:00",
    endTime: "18:00",
    bufferBeforeMin: 0,
    bufferAfterMin: 10,
    maxBookingsPerDay: "",
    advanceBookingDays: 30,
    cancellationPolicyHours: 24,
    cancellationRulesText: "Free cancellation or reschedule up to 24 hours before start.",
    autoConfirm: true,
    isActive: true,
    formId: "",
  });

  async function loadAll() {
    const [meRes, svcRes, frmRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/services"),
      fetch("/api/forms"),
    ]);
    if (!meRes.ok) {
      router.push("/login");
      return;
    }
    const me = await meRes.json();
    if (me.user.role !== "BUSINESS_OWNER" && !me.user.staffProfile?.canEditServices) {
      router.push("/dashboard");
      return;
    }
    setUser(me.user);
    if (svcRes.ok) setServices((await svcRes.json()).services || []);
    if (frmRes.ok) setForms((await frmRes.json()).forms || []);
  }

  useEffect(() => {
    loadAll().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function openCreate() {
    setEditingId(null);
    setError(null);
    setFormState({
      name: "",
      description: "",
      durationMin: 45,
      priceDollars: "50",
      currency: user?.ownedBusiness?.currency || "USD",
      days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
      startTime: "09:00",
      endTime: "18:00",
      bufferBeforeMin: 0,
      bufferAfterMin: 10,
      maxBookingsPerDay: "10",
      advanceBookingDays: 30,
      cancellationPolicyHours: 24,
      cancellationRulesText: "Free cancellation up to 24 hours before appointment.",
      autoConfirm: true,
      isActive: true,
      formId: forms[0]?.id || "",
    });
    setShowEditor(true);
  }

  function openEdit(s: ServiceItem) {
    setEditingId(s.id);
    setError(null);
    let avail = { days: ["Mon", "Tue", "Wed", "Thu", "Fri"], start: "09:00", end: "18:00" };
    try {
      avail = { ...avail, ...JSON.parse(s.availabilityJson) };
    } catch {
      // keep defaults
    }
    setFormState({
      name: s.name,
      description: s.description || "",
      durationMin: s.durationMin,
      priceDollars: String((s.priceCents / 100).toFixed(2)).replace(/\.00$/, ""),
      currency: s.currency,
      days: avail.days,
      startTime: avail.start,
      endTime: avail.end,
      bufferBeforeMin: s.bufferBeforeMin,
      bufferAfterMin: s.bufferAfterMin,
      maxBookingsPerDay: s.maxBookingsPerDay ? String(s.maxBookingsPerDay) : "",
      advanceBookingDays: s.advanceBookingDays,
      cancellationPolicyHours: s.cancellationPolicyHours,
      cancellationRulesText: s.cancellationRulesText || "",
      autoConfirm: s.autoConfirm,
      isActive: s.isActive,
      formId: s.formId || "",
    });
    setShowEditor(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    const payload = {
      name: formState.name,
      description: formState.description || null,
      durationMin: Number(formState.durationMin),
      priceCents: Math.round(Number(formState.priceDollars || 0) * 100),
      currency: formState.currency,
      availabilityJson: JSON.stringify({
        days: formState.days,
        start: formState.startTime,
        end: formState.endTime,
      }),
      bufferBeforeMin: Number(formState.bufferBeforeMin),
      bufferAfterMin: Number(formState.bufferAfterMin),
      maxBookingsPerDay: formState.maxBookingsPerDay
        ? Number(formState.maxBookingsPerDay)
        : null,
      advanceBookingDays: Number(formState.advanceBookingDays),
      cancellationPolicyHours: Number(formState.cancellationPolicyHours),
      cancellationRulesText: formState.cancellationRulesText || null,
      autoConfirm: formState.autoConfirm,
      isActive: formState.isActive,
      formId: formState.formId || null,
    };

    const res = await fetch(
      editingId ? `/api/services/${editingId}` : "/api/services",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not save service");
      return;
    }
    setShowEditor(false);
    setMsg(editingId ? "Service configuration updated." : "Service created.");
    await loadAll();
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/services/${id}`, { method: "DELETE" });
    if (res.ok) {
      setMsg("Service deleted.");
      await loadAll();
    }
  }

  if (loading || !user) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading services...</div>;
  }

  return (
    <AppShell
      user={user}
      brandName={user.ownedBusiness?.name || "Workspace"}
      brandSubtitle="Services & Appointment Configuration"
      navItems={getWorkspaceNavItems(user.role, true)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Services & Appointment Config</h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure appointment durations, pricing, buffers, limits, cancellation rules, confirmation mode, and linked custom forms.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover shadow-sm"
        >
          <Plus className="w-4 h-4" />
          New Appointment Service
        </button>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      {showEditor && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              {editingId ? "Edit Appointment Configuration" : "Create Appointment Service"}
            </h2>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="text-xs text-slate-500 hover:underline"
            >
              Cancel
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Appointment / Service Name *
              </label>
              <input
                required
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder="e.g., Initial Fitness Consultation"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Linked Custom Form
              </label>
              <select
                value={formState.formId}
                onChange={(e) => setFormState({ ...formState, formId: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
              >
                <option value="">No custom form linked</option>
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title} {f.isPublished ? "(Published)" : "(Draft)"}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={5}
                max={480}
                required
                value={formState.durationMin}
                onChange={(e) =>
                  setFormState({ ...formState, durationMin: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Service Price ({formState.currency})
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={formState.priceDollars}
                onChange={(e) =>
                  setFormState({ ...formState, priceDollars: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Max Bookings / Day (blank = unlimited)
              </label>
              <input
                type="number"
                min={1}
                value={formState.maxBookingsPerDay}
                onChange={(e) =>
                  setFormState({ ...formState, maxBookingsPerDay: e.target.value })
                }
                placeholder="Unlimited"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Buffer Before (min)
              </label>
              <input
                type="number"
                min={0}
                max={180}
                value={formState.bufferBeforeMin}
                onChange={(e) =>
                  setFormState({ ...formState, bufferBeforeMin: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Buffer After (min)
              </label>
              <input
                type="number"
                min={0}
                max={180}
                value={formState.bufferAfterMin}
                onChange={(e) =>
                  setFormState({ ...formState, bufferAfterMin: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Advance Booking Window (days)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={formState.advanceBookingDays}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    advanceBookingDays: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="text-xs font-semibold text-slate-800">
              Booking Availability Window
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((day) => {
                const active = formState.days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? formState.days.filter((d) => d !== day)
                        : [...formState.days, day];
                      setFormState({ ...formState, days: next });
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-medium border ${
                      active
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 max-w-xs gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">From</label>
                <input
                  type="time"
                  value={formState.startTime}
                  onChange={(e) =>
                    setFormState({ ...formState, startTime: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">To</label>
                <input
                  type="time"
                  value={formState.endTime}
                  onChange={(e) =>
                    setFormState({ ...formState, endTime: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                />
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cancellation Notice Cutoff (hours)
              </label>
              <input
                type="number"
                min={0}
                max={720}
                value={formState.cancellationPolicyHours}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    cancellationPolicyHours: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Cancellation Rules Policy Text
              </label>
              <input
                value={formState.cancellationRulesText}
                onChange={(e) =>
                  setFormState({ ...formState, cancellationRulesText: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs text-slate-700">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formState.autoConfirm}
                onChange={(e) =>
                  setFormState({ ...formState, autoConfirm: e.target.checked })
                }
              />
              <span>Auto-confirm bookings immediately (uncheck for manual approval)</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formState.isActive}
                onChange={(e) =>
                  setFormState({ ...formState, isActive: e.target.checked })
                }
              />
              <span>Service is active and bookable</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover"
            >
              {editingId ? "Save Changes" : "Create Service"}
            </button>
          </div>
        </form>
      )}

      {services.length === 0 && !showEditor ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <div className="text-sm font-bold text-slate-900">
            No appointment services configured yet
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Define your first appointment service with duration, pricing, buffer times, cancellation rules, and link it to a custom form.
          </p>
          <button
            onClick={openCreate}
            className="px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold"
          >
            + Create First Service
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {services.map((s) => (
            <div
              key={s.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{s.name}</h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {s.durationMin} min
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                      <DollarSign className="w-3.5 h-3.5" />
                      {s.priceCents === 0
                        ? "Free"
                        : `${(s.priceCents / 100).toFixed(2)} ${s.currency}`}
                    </span>
                    <span>
                      Buffer: {s.bufferBeforeMin}m / {s.bufferAfterMin}m
                    </span>
                  </div>
                </div>
                <StatusBadge
                  label={s.isActive ? "Active" : "Paused"}
                  tone={s.isActive ? "success" : "neutral"}
                />
              </div>

              <div className="text-xs text-slate-500 flex flex-wrap gap-2">
                <span>
                  {s.autoConfirm ? "Auto-Confirm" : "Manual Approval"}
                </span>
                <span>·</span>
                <span>{s.cancellationPolicyHours}h cancel cutoff</span>
                <span>·</span>
                <span>{s.advanceBookingDays}d advance window</span>
                {s.maxBookingsPerDay && (
                  <>
                    <span>·</span>
                    <span>Max {s.maxBookingsPerDay}/day</span>
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  {s.form ? (
                    <Link
                      href={`/forms/${s.form.id}`}
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 text-primary font-medium hover:underline"
                    >
                      Form: {s.form.title}
                    </Link>
                  ) : (
                    <span className="text-slate-400">No form linked</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openEdit(s)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(s.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
