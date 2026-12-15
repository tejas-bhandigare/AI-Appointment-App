"use client";

import { useState } from "react";
import Link from "next/link";
import { DynamicFormRenderer } from "./DynamicFormRenderer";
import { FormFieldSchema, UploadedFileValue, validateFormResponses } from "@/lib/form-schema";
import { CheckCircle2 } from "lucide-react";

interface PublicService {
  id: string;
  name: string;
  durationMin: number;
  priceCents: number;
  currency: string;
  cancellationRulesText: string | null;
}

export function PublicFormClient({
  business,
  form,
  initialServiceId,
}: {
  business: { name: string; slug: string; industry: string; brandColor: string };
  form: {
    id: string;
    title: string;
    description: string | null;
    slug: string;
    version: number;
    fields: FormFieldSchema[];
    services: PublicService[];
  };
  initialServiceId?: string;
}) {
  const [selectedServiceId, setSelectedServiceId] = useState(
    initialServiceId || form.services[0]?.id || ""
  );
  const [respondentName, setRespondentName] = useState("");
  const [respondentEmail, setRespondentEmail] = useState("");
  const [responses, setResponses] = useState<Record<string, unknown>>({});
  const [uploadedFiles, setUploadedFiles] = useState<
    Array<UploadedFileValue & { fieldId: string }>
  >([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submissionId, setSubmissionId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGlobalError(null);
    const localErrors = validateFormResponses(form.fields, responses);
    if (Object.keys(localErrors).length > 0) {
      setErrors(localErrors);
      setGlobalError("Please complete all required fields.");
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/public/forms/${business.slug}/${form.slug}/submit`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            respondentName,
            respondentEmail,
            serviceId: selectedServiceId || null,
            responses,
            uploadedFiles,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setErrors(data.fieldErrors);
        setGlobalError(data.error || "Could not submit form");
        return;
      }
      setSubmissionId(data.submissionId);
    } finally {
      setSubmitting(false);
    }
  }

  if (submissionId) {
    return (
      <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 shadow-sm">
        <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
        <h2 className="text-xl font-bold text-slate-900">Response Submitted!</h2>
        <p className="text-xs text-slate-600">
          Thank you, <strong>{respondentName}</strong>. Your custom form response for{" "}
          <strong>{business.name}</strong> has been saved (Ref:{" "}
          <span className="font-mono">{submissionId}</span>).
        </p>
        <div className="flex justify-center gap-3 pt-2 text-xs">
          <Link
            href={`/book/${business.slug}`}
            className="px-4 py-2 rounded-lg border border-slate-200 font-medium"
          >
            Back to {business.name}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-6 shadow-sm"
    >
      <div className="border-b border-slate-200 pb-4 space-y-1">
        <Link
          href={`/book/${business.slug}`}
          className="text-xs font-semibold hover:underline"
          style={{ color: business.brandColor }}
        >
          ← {business.name} · {business.industry}
        </Link>
        <h1 className="text-2xl font-bold text-slate-900">{form.title}</h1>
        {form.description && (
          <p className="text-xs text-slate-600">{form.description}</p>
        )}
      </div>

      {form.services.length > 0 && (
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-800">
            Select Appointment Service
          </label>
          <div className="grid sm:grid-cols-2 gap-2">
            {form.services.map((svc) => {
              const active = selectedServiceId === svc.id;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => setSelectedServiceId(svc.id)}
                  className={`p-3 rounded-xl border text-left text-xs transition ${
                    active
                      ? "border-primary bg-indigo-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="font-semibold text-slate-900">{svc.name}</div>
                  <div className="text-slate-500 mt-0.5 tabular-nums">
                    {svc.durationMin} min ·{" "}
                    {svc.priceCents === 0
                      ? "Free"
                      : `${(svc.priceCents / 100).toFixed(2)} ${svc.currency}`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
        <div>
          <label className="block text-xs font-semibold text-slate-800 mb-1">
            Your Full Name *
          </label>
          <input
            required
            value={respondentName}
            onChange={(e) => setRespondentName(e.target.value)}
            placeholder="Alex Johnson"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-800 mb-1">
            Your Email *
          </label>
          <input
            type="email"
            required
            value={respondentEmail}
            onChange={(e) => setRespondentEmail(e.target.value)}
            placeholder="alex@example.com"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
          />
        </div>
      </div>

      <DynamicFormRenderer
        fields={form.fields}
        values={responses}
        onChange={(fid, val) => setResponses((prev) => ({ ...prev, [fid]: val }))}
        onFileUploaded={(fieldId, file) =>
          setUploadedFiles((prev) => [
            ...prev.filter((p) => p.fieldId !== fieldId),
            { ...file, fieldId },
          ])
        }
        errors={errors}
        brandColor={business.brandColor}
      />

      {globalError && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
          {globalError}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 rounded-xl text-white text-sm font-semibold disabled:opacity-50 transition"
        style={{ backgroundColor: business.brandColor }}
      >
        {submitting ? "Submitting..." : "Submit Appointment Form"}
      </button>
    </form>
  );
}
