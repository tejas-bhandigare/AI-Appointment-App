"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Sparkles } from "lucide-react";

const INDUSTRIES = [
  "Healthcare Professionals",
  "Beauty Salons & Spas",
  "Fitness Trainers & Gyms",
  "Consultants & Freelancers",
  "Educational Institutions",
  "Business Service Providers",
  "Repair & Maintenance Services",
  "Other Appointment Businesses",
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [timezone, setTimezone] = useState("UTC");
  const [currency, setCurrency] = useState("USD");
  const [brandColor, setBrandColor] = useState("#4F46E5");
  const [description, setDescription] = useState("");
  const [hoursStart, setHoursStart] = useState("09:00");
  const [hoursEnd, setHoursEnd] = useState("18:00");

  useEffect(() => {
    fetch("/api/onboarding")
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) {
          router.push("/login");
          return;
        }
        const data = await res.json();
        const b = data.business;
        if (b) {
          setName(b.name);
          setSlug(b.slug);
          setIndustry(b.industry || INDUSTRIES[0]);
          setTimezone(b.timezone || "UTC");
          setCurrency(b.currency || "USD");
          setBrandColor(b.brandColor || "#4F46E5");
          setDescription(b.description || "");
          setStep(Math.min(Math.max(b.onboardingStep || 1, 1), 4));
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function saveStep(nextStep: number, complete = false) {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          step: nextStep,
          complete,
          name,
          slug,
          industry,
          timezone,
          currency,
          brandColor,
          description,
          workingHoursJson: JSON.stringify({
            monFri: { start: hoursStart, end: hoursEnd },
          }),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save onboarding step");
        return;
      }
      if (complete) {
        router.push("/dashboard");
        router.refresh();
      } else {
        setStep(nextStep);
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-2xl h-80 bg-white border border-slate-200 rounded-2xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas py-10 px-4">
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm p-6 md:p-8 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-xs">
              SC
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">Business Onboarding</h1>
              <p className="text-xs text-slate-500">Step {step} of 4</p>
            </div>
          </div>
          <button
            onClick={() => router.push("/dashboard")}
            className="text-xs text-slate-500 hover:underline"
          >
            Skip to Dashboard
          </button>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-4 gap-2 text-xs">
          {["Business Info", "Link & Brand", "Hours & Bio", "Finish"].map((label, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step;
            return (
              <div
                key={label}
                className={`px-3 py-2 rounded-lg border text-center font-medium ${
                  active
                    ? "border-primary bg-primary-soft text-primary"
                    : done
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                {done ? "✓ " : `${num}. `}
                {label}
              </div>
            );
          })}
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Business Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Select Industry Category
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {INDUSTRIES.map((ind) => (
                  <button
                    key={ind}
                    type="button"
                    onClick={() => setIndustry(ind)}
                    className={`p-2.5 rounded-xl border text-left text-xs font-medium transition ${
                      industry === ind
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    {ind}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unique Public Booking Slug
              </label>
              <div className="flex rounded-lg border border-slate-200 overflow-hidden">
                <span className="px-3 py-2 bg-slate-50 border-r border-slate-200 text-xs text-slate-500 font-mono">
                  /book/
                </span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  className="flex-1 px-3 py-2 text-sm font-mono focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Timezone
                </label>
                <input
                  type="text"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
                >
                  <option value="USD">USD ($)</option>
                  <option value="INR">INR (₹)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Brand Accent Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  className="h-9 w-14 rounded border border-slate-200"
                />
                <span className="text-xs font-mono text-slate-600">{brandColor}</span>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Opening Time
                </label>
                <input
                  type="time"
                  value={hoursStart}
                  onChange={(e) => setHoursStart(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Default Closing Time
                </label>
                <input
                  type="time"
                  value={hoursEnd}
                  onChange={(e) => setHoursEnd(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Business Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell customers about your services and booking experience..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="p-5 rounded-xl bg-indigo-50 border border-indigo-200 space-y-3 text-center">
            <Sparkles className="w-8 h-8 text-primary mx-auto" />
            <h2 className="text-base font-bold text-slate-900">
              {name} is ready for Phase 2 operations!
            </h2>
            <p className="text-xs text-slate-600">
              Your multi-tenant workspace, profile, and staff controls are configured. Custom Form
              Builder and the live Booking Engine will unlock in Phases 3 & 4.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono">
              /book/{slug}
            </div>
          </div>
        )}

        <div className="flex justify-between pt-4 border-t border-slate-200">
          <button
            type="button"
            disabled={step === 1 || saving}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 disabled:opacity-40"
          >
            Back
          </button>
          {step < 4 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => saveStep(step + 1)}
              className="px-5 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save & Continue →"}
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => saveStep(4, true)}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {saving ? "Finishing..." : "Complete Onboarding"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
