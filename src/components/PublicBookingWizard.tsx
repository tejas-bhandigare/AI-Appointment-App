"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DynamicFormRenderer } from "./DynamicFormRenderer";
import {
  FormFieldSchema,
  UploadedFileValue,
  validateFormResponses,
} from "@/lib/form-schema";
import { formatIcsUtc } from "@/lib/timezone";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Globe,
  UserCheck,
} from "lucide-react";

interface WizardService {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  currency: string;
  cancellationPolicyHours: number;
  cancellationRulesText: string | null;
  autoConfirm: boolean;
  form: {
    id: string;
    title: string;
    description: string | null;
    fields: FormFieldSchema[];
  } | null;
}

interface WizardStaff {
  id: string;
  title: string;
  user: { name: string };
}

interface AvailableSlot {
  startUtc: string;
  endUtc: string;
  staffId: string | null;
  staffName: string;
  customerTimeLabel: string;
  businessTimeLabel: string;
}

interface ConfirmedBooking {
  id: string;
  referenceCode: string;
  status: string;
  startUtc: string;
  endUtc: string;
  customerName: string;
  customerEmail: string;
  service: { name: string; durationMin: number };
  staff: { user: { name: string } } | null;
}

const COMMON_TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Australia/Sydney",
];

export function PublicBookingWizard({
  business,
  services,
  staff,
  initialUser,
}: {
  business: {
    name: string;
    slug: string;
    industry: string;
    timezone: string;
    brandColor: string;
  };
  services: WizardService[];
  staff: WizardStaff[];
  initialUser?: { name: string; email: string; phone?: string | null; timezone?: string } | null;
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [selectedServiceId, setSelectedServiceId] = useState(services[0]?.id || "");
  const [selectedStaffId, setSelectedStaffId] = useState<string>(""); // "" = Any Available

  const [customerName, setCustomerName] = useState(initialUser?.name || "");
  const [customerEmail, setCustomerEmail] = useState(initialUser?.email || "");
  const [customerPhone, setCustomerPhone] = useState(initialUser?.phone || "");
  const [customerTimezone, setCustomerTimezone] = useState(
    initialUser?.timezone ||
      (typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : business.timezone) ||
      business.timezone
  );

  const [responses, setResponses] = useState<Record<string, unknown>>({});
  const [uploadedFiles, setUploadedFiles] = useState<
    Array<UploadedFileValue & { fieldId: string }>
  >([]);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(tomorrow);
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [slotsReason, setSlotsReason] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [payOnline, setPayOnline] = useState(true);
  const [paymentReceipt, setPaymentReceipt] = useState<{
    externalPaymentId: string;
    amountCents: number;
    currency: string;
    status: string;
  } | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking | null>(null);

  const selectedService = services.find((s) => s.id === selectedServiceId) || null;

  useEffect(() => {
    if (step !== 3 || !selectedServiceId || !selectedDate) return;
    setLoadingSlots(true);
    setSelectedSlot(null);
    setSlotsReason(null);
    const qs = new URLSearchParams({
      serviceId: selectedServiceId,
      date: selectedDate,
      tz: customerTimezone,
      ...(selectedStaffId ? { staffId: selectedStaffId } : {}),
    });
    fetch(`/api/public/businesses/${business.slug}/availability?${qs}`)
      .then((r) => r.json())
      .then((d) => {
        setSlots(d.slots || []);
        setSlotsReason(d.reason || null);
      })
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [step, selectedServiceId, selectedDate, selectedStaffId, customerTimezone, business.slug]);

  function handleContinueFromForm(e: React.FormEvent) {
    e.preventDefault();
    const fields = selectedService?.form?.fields || [];
    const errs = validateFormResponses(fields, responses);
    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }
    setFormErrors({});
    setStep(3);
  }

  async function handleConfirmBooking() {
    if (!selectedService || !selectedSlot) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch(`/api/public/businesses/${business.slug}/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: selectedService.id,
          staffId: selectedSlot.staffId,
          startUtc: selectedSlot.startUtc,
          customerName,
          customerEmail,
          customerPhone: customerPhone || null,
          customerTimezone,
          responses,
          uploadedFiles,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Booking failed. Please try another slot.");
        if (res.status === 409) {
          setStep(3);
        }
        return;
      }
      if (payOnline && selectedService.priceCents > 0) {
        const payRes = await fetch("/api/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            businessSlug: business.slug,
            appointmentId: data.appointment.id,
          }),
        });
        if (payRes.ok) {
          const payData = await payRes.json();
          setPaymentReceipt(payData.payment);
        }
      }
      setConfirmed(data.appointment);
      setStep(5);
    } finally {
      setSubmitting(false);
    }
  }

  function downloadIcs() {
    if (!confirmed) return;
    const start = new Date(confirmed.startUtc);
    const end = new Date(confirmed.endUtc);
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//SlotCraft AI//Booking//EN",
      "BEGIN:VEVENT",
      `UID:${confirmed.referenceCode}@slotcraft.ai`,
      `DTSTAMP:${formatIcsUtc(new Date())}`,
      `DTSTART:${formatIcsUtc(start)}`,
      `DTEND:${formatIcsUtc(end)}`,
      `SUMMARY:${confirmed.service.name} - ${business.name}`,
      `DESCRIPTION:Reference ${confirmed.referenceCode}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${confirmed.referenceCode}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (services.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
        This business has not configured active bookable services yet.
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-7 shadow-sm space-y-6">
      {/* Progress Stepper */}
      {step < 5 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-3 border-b border-slate-200 text-xs">
          {[
            [1, "1. Service"],
            [2, "2. Details Form"],
            [3, "3. Date & Time"],
            [4, "4. Review & Confirm"],
          ].map(([num, label]) => {
            const active = step === num;
            const done = step > Number(num);
            return (
              <span
                key={String(num)}
                className={`px-3 py-1.5 rounded-full whitespace-nowrap font-semibold ${
                  active
                    ? "text-white"
                    : done
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
                }`}
                style={active ? { backgroundColor: business.brandColor } : undefined}
              >
                {done ? "✓ " : ""}
                {label}
              </span>
            );
          })}
        </div>
      )}

      {/* STEP 1: Service & Optional Staff Selection */}
      {step === 1 && (
        <div className="space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Select an Appointment Service</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose the service and preferred specialist
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {services.map((svc) => {
              const active = svc.id === selectedServiceId;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => setSelectedServiceId(svc.id)}
                  className={`p-4 rounded-xl border text-left space-y-1.5 transition ${
                    active
                      ? "border-primary bg-indigo-50/40 ring-1 ring-primary/20"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{svc.name}</span>
                    <span className="text-sm font-bold tabular-nums text-slate-900">
                      {svc.priceCents === 0
                        ? "Free"
                        : `${(svc.priceCents / 100).toFixed(2)} ${svc.currency}`}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5" /> {svc.durationMin} min ·{" "}
                    {svc.autoConfirm ? "Instant Confirmation" : "Manual Approval"}
                  </div>
                  {svc.description && (
                    <p className="text-xs text-slate-600">{svc.description}</p>
                  )}
                </button>
              );
            })}
          </div>

          {staff.length > 0 && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                Preferred Specialist (Optional)
              </label>
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedStaffId("")}
                  className={`px-3 py-2 rounded-lg border font-medium ${
                    selectedStaffId === ""
                      ? "border-primary bg-indigo-50 text-primary"
                      : "border-slate-200 text-slate-700"
                  }`}
                >
                  Any Available Specialist
                </button>
                {staff.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStaffId(st.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border font-medium ${
                      selectedStaffId === st.id
                        ? "border-primary bg-indigo-50 text-primary"
                        : "border-slate-200 text-slate-700"
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {st.user.name} ({st.title})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={!selectedService}
              onClick={() => setStep(2)}
              className="px-6 py-2.5 rounded-xl text-white text-xs font-semibold"
              style={{ backgroundColor: business.brandColor }}
            >
              Continue to Details Form →
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: Custom Intake Form */}
      {step === 2 && selectedService && (
        <form onSubmit={handleContinueFromForm} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
            <span>
              Service: <strong>{selectedService.name}</strong> ({selectedService.durationMin}m)
            </span>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-primary font-semibold hover:underline"
            >
              Change
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Full Name *
              </label>
              <input
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+1 555 000 0000"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
              />
            </div>
          </div>

          {selectedService.form && selectedService.form.fields.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                {selectedService.form.title}
              </div>
              <DynamicFormRenderer
                fields={selectedService.form.fields}
                values={responses}
                onChange={(fid, val) => setResponses((prev) => ({ ...prev, [fid]: val }))}
                onFileUploaded={(fieldId, file) =>
                  setUploadedFiles((prev) => [
                    ...prev.filter((p) => p.fieldId !== fieldId),
                    { ...file, fieldId },
                  ])
                }
                errors={formErrors}
                brandColor={business.brandColor}
              />
            </div>
          )}

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-medium"
            >
              ← Back
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl text-white text-xs font-semibold"
              style={{ backgroundColor: business.brandColor }}
            >
              Select Date & Time →
            </button>
          </div>
        </form>
      )}

      {/* STEP 3: Real-Time Date & Time Selection */}
      {step === 3 && selectedService && (
        <div className="space-y-5">
          {submitError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {submitError}
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-5">
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  <Calendar className="w-3.5 h-3.5 inline mr-1" /> Select Date
                </label>
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  <Globe className="w-3.5 h-3.5 inline mr-1" /> Your Timezone
                </label>
                <select
                  value={
                    COMMON_TIMEZONES.includes(customerTimezone)
                      ? customerTimezone
                      : "UTC"
                  }
                  onChange={(e) => setCustomerTimezone(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
                >
                  {Array.from(new Set([customerTimezone, ...COMMON_TIMEZONES])).map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
              <div className="text-xs font-semibold text-slate-800">
                Available Time Slots ({customerTimezone})
              </div>
              {loadingSlots ? (
                <div className="grid grid-cols-2 gap-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-10 rounded-lg bg-slate-200 animate-pulse" />
                  ))}
                </div>
              ) : slots.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 bg-white rounded-xl border border-slate-200">
                  {slotsReason || "No open time slots on this date. Please select another day."}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                  {slots.map((sl) => {
                    const active = selectedSlot?.startUtc === sl.startUtc;
                    return (
                      <button
                        key={sl.startUtc}
                        type="button"
                        onClick={() => setSelectedSlot(sl)}
                        className={`p-2.5 rounded-xl border text-center text-xs transition ${
                          active
                            ? "text-white border-transparent font-semibold"
                            : "bg-white border-slate-200 text-slate-800 hover:border-primary"
                        }`}
                        style={active ? { backgroundColor: business.brandColor } : undefined}
                      >
                        <div className="tabular-nums">{sl.customerTimeLabel}</div>
                        <div
                          className={`text-[10px] truncate ${
                            active ? "text-white/80" : "text-slate-400"
                          }`}
                        >
                          {sl.staffName}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-medium"
            >
              ← Back
            </button>
            <button
              type="button"
              disabled={!selectedSlot}
              onClick={() => setStep(4)}
              className="px-6 py-2.5 rounded-xl text-white text-xs font-semibold disabled:opacity-40"
              style={{ backgroundColor: business.brandColor }}
            >
              Review Booking →
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: Review & Confirm */}
      {step === 4 && selectedService && selectedSlot && (
        <div className="space-y-5 max-w-xl mx-auto">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Review & Confirm Appointment</h2>
            <p className="text-xs text-slate-500">
              Please verify your appointment details before confirming.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Business</span>
              <span className="font-semibold text-slate-900">{business.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Service</span>
              <span className="font-semibold text-slate-900">
                {selectedService.name} ({selectedService.durationMin} min)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Specialist</span>
              <span className="font-semibold text-slate-900">{selectedSlot.staffName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Date & Time</span>
              <span className="font-semibold text-slate-900">
                {selectedDate} at {selectedSlot.customerTimeLabel} ({customerTimezone})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Customer</span>
              <span className="font-semibold text-slate-900">
                {customerName} ({customerEmail})
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 text-slate-600">
              <strong>Cancellation Policy:</strong>{" "}
              {selectedService.cancellationRulesText ||
                `Notice required at least ${selectedService.cancellationPolicyHours} hours before appointment.`}
            </div>
            {selectedService.priceCents > 0 && (
              <label className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2 cursor-pointer">
                <span className="font-semibold text-slate-800">
                  Pay Online Now ({(selectedService.priceCents / 100).toFixed(2)}{" "}
                  {selectedService.currency})
                </span>
                <input
                  type="checkbox"
                  checked={payOnline}
                  onChange={(e) => setPayOnline(e.target.checked)}
                />
              </label>
            )}
          </div>

          {submitError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {submitError}
            </div>
          )}

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-medium"
            >
              ← Change Time
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmBooking}
              className="px-6 py-2.5 rounded-xl text-white text-xs font-semibold disabled:opacity-50"
              style={{ backgroundColor: business.brandColor }}
            >
              {submitting ? "Confirming..." : "Confirm Appointment"}
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: Confirmation Receipt */}
      {step === 5 && confirmed && (
        <div className="max-w-lg mx-auto text-center space-y-4 py-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
          <h2 className="text-xl font-bold text-slate-900">
            {confirmed.status === "CONFIRMED"
              ? "Your appointment is confirmed!"
              : "Booking request received!"}
          </h2>
          <p className="text-xs text-slate-600">
            Reference <span className="font-mono font-bold">{confirmed.referenceCode}</span> ·{" "}
            Confirmation sent to <strong>{confirmed.customerEmail}</strong>
          </p>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1.5">
            <div>
              <strong>Service:</strong> {confirmed.service.name} ({confirmed.service.durationMin}m)
            </div>
            <div>
              <strong>When:</strong> {new Date(confirmed.startUtc).toLocaleString()} ({customerTimezone})
            </div>
            <div>
              <strong>Specialist:</strong> {confirmed.staff?.user.name ?? business.name}
            </div>
            <div>
              <strong>Status:</strong> {confirmed.status}
            </div>
            {paymentReceipt && (
              <div className="text-emerald-700 font-medium">
                <strong>Payment ({paymentReceipt.status}):</strong>{" "}
                {(paymentReceipt.amountCents / 100).toFixed(2)} {paymentReceipt.currency} ·{" "}
                <span className="font-mono">{paymentReceipt.externalPaymentId}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-2 pt-2 text-xs">
            <button
              type="button"
              onClick={downloadIcs}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 font-semibold hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" /> Add to Calendar (.ics)
            </button>
            <Link
              href="/customer/dashboard"
              className="px-4 py-2 rounded-xl text-white font-semibold"
              style={{ backgroundColor: business.brandColor }}
            >
              View My Appointments
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
