"use client";

import { useState } from "react";
import { FormFieldSchema, UploadedFileValue } from "@/lib/form-schema";
import { Info, UploadCloud, CheckCircle2 } from "lucide-react";

interface DynamicFormRendererProps {
  fields: FormFieldSchema[];
  values: Record<string, unknown>;
  onChange: (fieldId: string, value: unknown) => void;
  onFileUploaded?: (fieldId: string, file: UploadedFileValue) => void;
  errors?: Record<string, string>;
  brandColor?: string;
  disabled?: boolean;
}

export function DynamicFormRenderer({
  fields,
  values,
  onChange,
  onFileUploaded,
  errors = {},
  brandColor = "#4F46E5",
  disabled = false,
}: DynamicFormRendererProps) {
  const [uploadingFieldId, setUploadingFieldId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<Record<string, string>>({});

  async function handleFileInput(field: FormFieldSchema, file: File | undefined) {
    if (!file) return;
    setUploadingFieldId(field.id);
    setUploadError((prev) => ({ ...prev, [field.id]: "" }));
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setUploadError((prev) => ({
          ...prev,
          [field.id]: data.error || "Upload failed",
        }));
        return;
      }
      onChange(field.id, data.file);
      onFileUploaded?.(field.id, data.file);
    } catch {
      setUploadError((prev) => ({ ...prev, [field.id]: "Upload request failed" }));
    } finally {
      setUploadingFieldId(null);
    }
  }

  if (fields.length === 0) {
    return (
      <div className="p-8 rounded-xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
        No custom fields configured yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {fields.map((field) => {
        const val = values[field.id];
        const errMsg = errors[field.id] || uploadError[field.id];

        if (field.type === "instructions") {
          return (
            <div
              key={field.id}
              className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex items-start gap-2.5 text-xs text-indigo-950"
            >
              <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold">{field.label}</div>
                <p className="text-indigo-900/80 whitespace-pre-line">
                  {field.content || field.description}
                </p>
              </div>
            </div>
          );
        }

        const inputClass = `w-full px-3 py-2 text-sm rounded-lg border bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 ${
          errMsg ? "border-rose-400" : "border-slate-200 focus:border-primary"
        }`;

        return (
          <div key={field.id} className="space-y-1.5">
            {field.type !== "checkbox" && (
              <label
                htmlFor={`dyn_${field.id}`}
                className="block text-xs font-semibold text-slate-800"
              >
                {field.label}
                {field.required && <span className="text-rose-500 ml-1">*</span>}
              </label>
            )}
            {field.description && field.type !== "checkbox" && (
              <p className="text-xs text-slate-500">{field.description}</p>
            )}

            {(field.type === "short_text" ||
              field.type === "email" ||
              field.type === "phone") && (
              <input
                id={`dyn_${field.id}`}
                disabled={disabled}
                type={
                  field.type === "email"
                    ? "email"
                    : field.type === "phone"
                    ? "tel"
                    : "text"
                }
                placeholder={field.placeholder || ""}
                value={typeof val === "string" ? val : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={inputClass}
              />
            )}

            {field.type === "long_text" && (
              <textarea
                id={`dyn_${field.id}`}
                disabled={disabled}
                rows={3}
                placeholder={field.placeholder || ""}
                value={typeof val === "string" ? val : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={inputClass}
              />
            )}

            {field.type === "address" && (
              <textarea
                id={`dyn_${field.id}`}
                disabled={disabled}
                rows={2}
                placeholder={field.placeholder || "Street, City, State, Postal Code"}
                value={typeof val === "string" ? val : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={inputClass}
              />
            )}

            {field.type === "number" && (
              <input
                id={`dyn_${field.id}`}
                disabled={disabled}
                type="number"
                min={field.validation?.min}
                max={field.validation?.max}
                placeholder={field.placeholder || ""}
                value={val === undefined || val === null ? "" : String(val)}
                onChange={(e) =>
                  onChange(field.id, e.target.value === "" ? "" : Number(e.target.value))
                }
                className={inputClass}
              />
            )}

            {field.type === "date" && (
              <input
                id={`dyn_${field.id}`}
                disabled={disabled}
                type="date"
                value={typeof val === "string" ? val : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={inputClass}
              />
            )}

            {field.type === "time" && (
              <input
                id={`dyn_${field.id}`}
                disabled={disabled}
                type="time"
                value={typeof val === "string" ? val : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={inputClass}
              />
            )}

            {field.type === "datetime" && (
              <input
                id={`dyn_${field.id}`}
                disabled={disabled}
                type="datetime-local"
                value={typeof val === "string" ? val : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={inputClass}
              />
            )}

            {field.type === "dropdown" && (
              <select
                id={`dyn_${field.id}`}
                disabled={disabled}
                value={typeof val === "string" ? val : ""}
                onChange={(e) => onChange(field.id, e.target.value)}
                className={inputClass}
              >
                <option value="">{field.placeholder || "Select an option..."}</option>
                {(field.options || []).map((opt) => (
                  <option key={opt.id} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}

            {field.type === "single_select" && (
              <div className="space-y-1.5">
                {(field.options || []).map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs cursor-pointer transition ${
                      val === opt.value
                        ? "border-primary bg-indigo-50/50 text-slate-900 font-medium"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      disabled={disabled}
                      name={`radio_${field.id}`}
                      checked={val === opt.value}
                      onChange={() => onChange(field.id, opt.value)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            )}

            {field.type === "multi_select" && (
              <div className="flex flex-wrap gap-2">
                {(field.options || []).map((opt) => {
                  const arr = Array.isArray(val) ? (val as string[]) : [];
                  const checked = arr.includes(opt.value);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        const next = checked
                          ? arr.filter((v) => v !== opt.value)
                          : [...arr, opt.value];
                        onChange(field.id, next);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                        checked
                          ? "text-white border-transparent"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                      style={checked ? { backgroundColor: brandColor } : undefined}
                    >
                      {checked ? "✓ " : ""}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {field.type === "yes_no" && (
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Yes", value: "yes" },
                  { label: "No", value: "no" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={disabled}
                    onClick={() => onChange(field.id, opt.value)}
                    className={`py-2 rounded-lg border text-xs font-semibold transition ${
                      val === opt.value
                        ? "text-white border-transparent"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                    style={val === opt.value ? { backgroundColor: brandColor } : undefined}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {field.type === "checkbox" && (
              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={Boolean(val)}
                  onChange={(e) => onChange(field.id, e.target.checked)}
                  className="mt-0.5"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-800">
                    {field.label}
                    {field.required && <span className="text-rose-500 ml-1">*</span>}
                  </span>
                  {field.description && (
                    <div className="text-slate-500 mt-0.5">{field.description}</div>
                  )}
                </div>
              </label>
            )}

            {(field.type === "file_upload" || field.type === "image_upload") && (
              <div className="space-y-2">
                <label className="flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-50 cursor-pointer text-xs text-slate-600">
                  <UploadCloud className="w-5 h-5 text-slate-400 mb-1" />
                  <span>
                    {uploadingFieldId === field.id
                      ? "Uploading..."
                      : field.type === "image_upload"
                      ? "Click to upload image (PNG, JPG, WEBP · max 5MB)"
                      : "Click to upload file (PDF, DOC, TXT, Image · max 5MB)"}
                  </span>
                  <input
                    type="file"
                    disabled={disabled || uploadingFieldId === field.id}
                    accept={
                      field.type === "image_upload"
                        ? "image/png,image/jpeg,image/webp"
                        : ".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
                    }
                    className="hidden"
                    onChange={(e) => handleFileInput(field, e.target.files?.[0])}
                  />
                </label>

                {Boolean(val && typeof val === "object" && "url" in val) && (
                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="truncate font-medium text-emerald-900">
                        {(val as UploadedFileValue).name}
                      </span>
                    </div>
                    {field.type === "image_upload" && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={(val as UploadedFileValue).url}
                        alt="Uploaded preview"
                        className="w-10 h-10 rounded object-cover border border-emerald-200"
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            {errMsg && <p className="text-xs text-rose-600 font-medium">{errMsg}</p>}
          </div>
        );
      })}
    </div>
  );
}
