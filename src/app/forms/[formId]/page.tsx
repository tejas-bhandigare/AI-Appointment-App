"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { DynamicFormRenderer } from "@/components/DynamicFormRenderer";
import { StatusBadge } from "@/components/StatusBadge";
import {
  createDefaultField,
  FIELD_PALETTE_META,
  FormFieldSchema,
  FormFieldType,
  validateFormResponses,
} from "@/lib/form-schema";
import { APPOINTMENT_TEMPLATES } from "@/lib/form-templates";
import { getWorkspaceNavItems } from "@/lib/nav-config";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  GripVertical,
  Monitor,
  Plus,
  QrCode,
  Save,
  Smartphone,
  Trash2,
  CopyPlus,
} from "lucide-react";

interface LoadedForm {
  id: string;
  title: string;
  description: string | null;
  slug: string;
  version: number;
  isPublished: boolean;
  fields: FormFieldSchema[];
  business: { slug: string; name: string; brandColor: string };
  share: { relativePath: string; shareUrl: string; qrDataUrl: string };
}

export default function FormBuilderEditorPage({
  params,
}: {
  params: Promise<{ formId: string }>;
}) {
  const { formId } = use(params);
  const router = useRouter();

  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
  } | null>(null);
  const [formMeta, setFormMeta] = useState<LoadedForm | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [slug, setSlug] = useState("");
  const [fields, setFields] = useState<FormFieldSchema[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [mode, setMode] = useState<"build" | "preview">("build");
  const [previewVp, setPreviewVp] = useState<"desktop" | "mobile">("desktop");
  const [mobileTab, setMobileTab] = useState<"palette" | "canvas" | "inspector">("canvas");

  const [dragFieldType, setDragFieldType] = useState<FormFieldType | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const [previewValues, setPreviewValues] = useState<Record<string, unknown>>({});
  const [previewErrors, setPreviewErrors] = useState<Record<string, string>>({});
  const [previewPassed, setPreviewPassed] = useState(false);

  const [showShareModal, setShowShareModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/auth/me"), fetch(`/api/forms/${formId}`)])
      .then(async ([meRes, frmRes]) => {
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
        if (!frmRes.ok) {
          router.push("/forms");
          return;
        }
        const { form } = (await frmRes.json()) as { form: LoadedForm };
        setFormMeta(form);
        setTitle(form.title);
        setDescription(form.description || "");
        setSlug(form.slug);
        setFields(form.fields);
        setSelectedId(form.fields[0]?.id ?? null);
      })
      .finally(() => setLoading(false));
  }, [formId, router]);

  const selectedField = fields.find((f) => f.id === selectedId) || null;

  function addField(type: FormFieldType, insertAtIndex?: number) {
    const uid = `fld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const created = createDefaultField(type, uid);
    setFields((prev) => {
      const next = [...prev];
      if (insertAtIndex !== undefined && insertAtIndex >= 0 && insertAtIndex <= next.length) {
        next.splice(insertAtIndex, 0, created);
      } else {
        next.push(created);
      }
      return next;
    });
    setSelectedId(created.id);
    setMobileTab("inspector");
  }

  function updateField(id: string, patch: Partial<FormFieldSchema>) {
    setFields((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }

  function duplicateField(id: string) {
    const idx = fields.findIndex((f) => f.id === id);
    if (idx === -1) return;
    const orig = fields[idx];
    const uid = `fld_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const copy: FormFieldSchema = {
      ...orig,
      id: uid,
      label: `${orig.label} (Copy)`,
      validation: orig.validation ? { ...orig.validation } : undefined,
      options: orig.options?.map((o, i) => ({ ...o, id: `${uid}_opt${i}` })),
    };
    const next = [...fields];
    next.splice(idx + 1, 0, copy);
    setFields(next);
    setSelectedId(copy.id);
  }

  function deleteField(id: string) {
    const next = fields.filter((f) => f.id !== id);
    setFields(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? null);
    }
  }

  function moveField(fromIdx: number, toIdx: number) {
    if (toIdx < 0 || toIdx >= fields.length || fromIdx === toIdx) return;
    const next = [...fields];
    const [item] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, item);
    setFields(next);
  }

  function applyTemplate(templateId: string) {
    if (!templateId) return;
    const tpl = APPOINTMENT_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const cloned = tpl.fields.map((f, idx) => ({
      ...f,
      id: `tpl_${Date.now().toString(36)}_${idx}`,
      options: f.options?.map((o) => ({ ...o })),
      validation: f.validation ? { ...f.validation } : undefined,
    }));
    setFields(cloned);
    setSelectedId(cloned[0]?.id ?? null);
    setToast({ type: "ok", text: `Loaded "${tpl.name}" template. Remember to Save.` });
  }

  async function saveChanges(): Promise<boolean> {
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch(`/api/forms/${formId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: description || null,
          slug,
          fields,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.error || "Could not save form" });
        return false;
      }
      setFormMeta(data.form);
      setToast({ type: "ok", text: "Form schema saved." });
      return true;
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishToggle(publish: boolean) {
    const saved = await saveChanges();
    if (!saved) return;

    setPublishing(true);
    try {
      const res = await fetch(`/api/forms/${formId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publish }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.error || "Publish failed" });
        return;
      }
      setFormMeta(data.form);
      setToast({
        type: "ok",
        text: publish
          ? `Published v${data.form.version}! Shareable link & QR ready.`
          : "Form unpublished (moved to Draft).",
      });
      if (publish) setShowShareModal(true);
    } finally {
      setPublishing(false);
    }
  }

  function handleValidatePreview() {
    setPreviewPassed(false);
    const errs = validateFormResponses(fields, previewValues);
    setPreviewErrors(errs);
    if (Object.keys(errs).length === 0) {
      setPreviewPassed(true);
    }
  }

  if (loading || !user || !formMeta) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading Form Builder...</div>;
  }

  const categories = ["Text & Contact", "Choices & Logic", "Date & Media", "Layout"] as const;

  return (
    <AppShell
      user={user}
      brandName={formMeta.business.name}
      brandSubtitle="Visual Appointment Form Builder"
      navItems={getWorkspaceNavItems(user.role)}
    >
      {/* Top Builder Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/forms"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              title="Back to Forms"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  aria-label="Form Title"
                  className="text-base font-bold text-slate-900 bg-transparent border-b border-transparent focus:border-primary focus:outline-none truncate"
                />
                <StatusBadge
                  label={formMeta.isPublished ? `Published v${formMeta.version}` : "Draft"}
                  tone={formMeta.isPublished ? "success" : "warning"}
                />
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                <span className="font-mono">/book/{formMeta.business.slug}/</span>
                <input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase())}
                  aria-label="Form URL Slug"
                  className="font-mono text-xs px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 w-40"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              onChange={(e) => applyTemplate(e.target.value)}
              defaultValue=""
              className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700"
            >
              <option value="" disabled>
                Load Industry Template...
              </option>
              {APPOINTMENT_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setMode(mode === "build" ? "preview" : "build");
                setPreviewPassed(false);
                setPreviewErrors({});
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border font-semibold ${
                mode === "preview"
                  ? "bg-indigo-50 border-primary text-primary"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {mode === "preview" ? "Back to Editor" : "Preview Form"}
            </button>

            <button
              type="button"
              onClick={saveChanges}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? "Saving..." : "Save"}
            </button>

            {formMeta.isPublished && (
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-primary font-semibold hover:bg-indigo-50"
              >
                <QrCode className="w-3.5 h-3.5" />
                Share & QR
              </button>
            )}

            <button
              type="button"
              disabled={publishing}
              onClick={() => handlePublishToggle(!formMeta.isPublished)}
              className={`px-4 py-2 rounded-lg font-semibold text-white disabled:opacity-50 ${
                formMeta.isPublished
                  ? "bg-slate-700 hover:bg-slate-800"
                  : "bg-primary hover:bg-primary-hover"
              }`}
            >
              {publishing
                ? "Updating..."
                : formMeta.isPublished
                ? "Unpublish"
                : "Publish Form"}
            </button>
          </div>
        </div>

        {toast && (
          <div
            className={`p-2.5 rounded-lg text-xs border ${
              toast.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-rose-50 border-rose-200 text-rose-700"
            }`}
          >
            {toast.text}
          </div>
        )}
      </div>

      {/* PREVIEW MODE */}
      {mode === "preview" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewVp("desktop")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                previewVp === "desktop"
                  ? "bg-primary text-white border-primary"
                  : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <Monitor className="w-3.5 h-3.5" /> Desktop Preview
            </button>
            <button
              type="button"
              onClick={() => setPreviewVp("mobile")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                previewVp === "mobile"
                  ? "bg-primary text-white border-primary"
                  : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> Mobile (375px)
            </button>
          </div>

          <div
            className={`mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5 ${
              previewVp === "mobile" ? "max-w-[375px]" : "max-w-2xl"
            }`}
          >
            <div className="border-b border-slate-200 pb-3">
              <div className="text-xs font-semibold text-primary uppercase">
                {formMeta.business.name}
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">{title}</h2>
              {description && (
                <p className="text-xs text-slate-600 mt-1">{description}</p>
              )}
            </div>

            <DynamicFormRenderer
              fields={fields}
              values={previewValues}
              onChange={(fid, v) => {
                setPreviewValues((prev) => ({ ...prev, [fid]: v }));
                setPreviewPassed(false);
              }}
              errors={previewErrors}
              brandColor={formMeta.business.brandColor}
            />

            {previewPassed && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
                ✓ All validation rules passed! Ready for customer submission.
              </div>
            )}

            <button
              type="button"
              onClick={handleValidatePreview}
              className="w-full py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover"
            >
              Test Form Validation
            </button>
          </div>
        </div>
      ) : (
        /* BUILD MODE */
        <div className="space-y-4">
          {/* Mobile Tab Switcher */}
          <div className="lg:hidden grid grid-cols-3 gap-1 p-1 rounded-xl bg-white border border-slate-200 text-xs font-semibold">
            {[
              ["palette", "17 Field Types"],
              ["canvas", `Canvas (${fields.length})`],
              ["inspector", "Field Settings"],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMobileTab(k as typeof mobileTab)}
                className={`py-2 rounded-lg ${
                  mobileTab === k ? "bg-primary text-white" : "text-slate-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-4 items-start">
            {/* LEFT PANEL: 17 Field Palette */}
            <aside
              className={`lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-sm ${
                mobileTab === "palette" ? "block" : "hidden lg:block"
              }`}
            >
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Field Palette (17 Types)
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Drag onto the canvas or click to add
                </p>
              </div>

              {categories.map((cat) => (
                <div key={cat} className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-500">{cat}</div>
                  <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {FIELD_PALETTE_META.filter((m) => m.category === cat).map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        draggable
                        onDragStart={() => {
                          setDragFieldType(item.type);
                          setDragIndex(null);
                        }}
                        onDragEnd={() => setDragFieldType(null)}
                        onClick={() => addField(item.type)}
                        className="flex items-center justify-between px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-indigo-50 hover:border-primary text-left text-xs font-medium text-slate-800 transition cursor-grab active:cursor-grabbing"
                      >
                        <span className="truncate">{item.label}</span>
                        <Plus className="w-3.5 h-3.5 text-primary shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </aside>

            {/* CENTER PANEL: Drag-and-Drop Form Canvas */}
            <section
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFieldType) {
                  addField(dragFieldType);
                  setDragFieldType(null);
                }
              }}
              className={`lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm min-h-[480px] ${
                mobileTab === "canvas" ? "block" : "hidden lg:block"
              }`}
            >
              <div className="space-y-2 pb-3 border-b border-slate-200">
                <div className="text-xs font-semibold text-slate-700">Form Description</div>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional instructions shown to customers at the top of the form..."
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200"
                />
              </div>

              {fields.length === 0 ? (
                <div className="p-10 rounded-xl border-2 border-dashed border-slate-300 text-center space-y-2">
                  <div className="text-sm font-semibold text-slate-700">
                    Drop fields here or click any field on the left
                  </div>
                  <p className="text-xs text-slate-500">
                    Build any appointment intake form from scratch or load a template.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {fields.map((fld, idx) => {
                    const selected = fld.id === selectedId;
                    return (
                      <div
                        key={fld.id}
                        draggable
                        onDragStart={() => {
                          setDragIndex(idx);
                          setDragFieldType(null);
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (dragFieldType) {
                            addField(dragFieldType, idx);
                            setDragFieldType(null);
                          } else if (dragIndex !== null) {
                            moveField(dragIndex, idx);
                            setDragIndex(null);
                          }
                        }}
                        onClick={() => {
                          setSelectedId(fld.id);
                        }}
                        className={`p-3 rounded-xl border transition cursor-pointer ${
                          selected
                            ? "border-primary bg-indigo-50/40 ring-1 ring-primary/20"
                            : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <GripVertical className="w-4 h-4 text-slate-400 mt-0.5 shrink-0 cursor-grab" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {idx + 1}. {fld.label}
                                {fld.required && (
                                  <span className="text-rose-500 ml-1">*</span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {FIELD_PALETTE_META.find((m) => m.type === fld.type)?.label}
                                {fld.description ? ` · ${fld.description}` : ""}
                              </div>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              title="Move up"
                              disabled={idx === 0}
                              onClick={() => moveField(idx, idx - 1)}
                              className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Move down"
                              disabled={idx === fields.length - 1}
                              onClick={() => moveField(idx, idx + 1)}
                              className="p-1 rounded hover:bg-slate-200 disabled:opacity-30"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Duplicate field"
                              onClick={() => duplicateField(fld.id)}
                              className="p-1 rounded hover:bg-slate-200 text-slate-600"
                            >
                              <CopyPlus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Delete field"
                              onClick={() => deleteField(fld.id)}
                              className="p-1 rounded hover:bg-rose-100 text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* RIGHT PANEL: Field Customization Inspector */}
            <aside
              className={`lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-sm ${
                mobileTab === "inspector" ? "block" : "hidden lg:block"
              }`}
            >
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Field Configuration
              </h2>

              {!selectedField ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Select a field on the canvas to customize its label, validation, options, and behavior.
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Field Name / Label *
                    </label>
                    <input
                      value={selectedField.label}
                      onChange={(e) =>
                        updateField(selectedField.id, { label: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200"
                    />
                  </div>

                  {selectedField.type === "instructions" ? (
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Instruction Content
                      </label>
                      <textarea
                        rows={4}
                        value={selectedField.content || ""}
                        onChange={(e) =>
                          updateField(selectedField.id, { content: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200"
                      />
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block font-medium text-slate-700 mb-1">
                          Description / Help Text
                        </label>
                        <input
                          value={selectedField.description || ""}
                          onChange={(e) =>
                            updateField(selectedField.id, { description: e.target.value })
                          }
                          placeholder="Helpful guidance shown under the label"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200"
                        />
                      </div>

                      {![
                        "checkbox",
                        "yes_no",
                        "single_select",
                        "multi_select",
                        "file_upload",
                        "image_upload",
                        "date",
                        "time",
                        "datetime",
                      ].includes(selectedField.type) && (
                        <div>
                          <label className="block font-medium text-slate-700 mb-1">
                            Placeholder Text
                          </label>
                          <input
                            value={selectedField.placeholder || ""}
                            onChange={(e) =>
                              updateField(selectedField.id, {
                                placeholder: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 rounded-lg border border-slate-200"
                          />
                        </div>
                      )}

                      <label className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <span className="font-medium text-slate-800">Mandatory Field</span>
                        <input
                          type="checkbox"
                          checked={selectedField.required}
                          onChange={(e) =>
                            updateField(selectedField.id, { required: e.target.checked })
                          }
                        />
                      </label>

                      {/* Options Editor for dropdown, single_select, multi_select */}
                      {(selectedField.type === "dropdown" ||
                        selectedField.type === "single_select" ||
                        selectedField.type === "multi_select") && (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-800">
                              Selection Options
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const cur = selectedField.options || [];
                                const n = cur.length + 1;
                                updateField(selectedField.id, {
                                  options: [
                                    ...cur,
                                    {
                                      id: `${selectedField.id}_opt_${Date.now()}`,
                                      label: `Option ${n}`,
                                      value: `option_${n}`,
                                    },
                                  ],
                                });
                              }}
                              className="text-primary font-semibold hover:underline"
                            >
                              + Add Option
                            </button>
                          </div>
                          <div className="space-y-1.5">
                            {(selectedField.options || []).map((opt, optIdx) => (
                              <div key={opt.id} className="flex items-center gap-1.5">
                                <input
                                  value={opt.label}
                                  onChange={(e) => {
                                    const nextOpts = [...(selectedField.options || [])];
                                    const lbl = e.target.value;
                                    nextOpts[optIdx] = {
                                      ...opt,
                                      label: lbl,
                                      value:
                                        lbl
                                          .toLowerCase()
                                          .replace(/[^a-z0-9]+/g, "_")
                                          .replace(/^_+|_+$/g, "") || opt.id,
                                    };
                                    updateField(selectedField.id, { options: nextOpts });
                                  }}
                                  className="flex-1 px-2.5 py-1.5 rounded border border-slate-200 bg-white"
                                />
                                <button
                                  type="button"
                                  disabled={(selectedField.options || []).length <= 1}
                                  onClick={() => {
                                    const nextOpts = (selectedField.options || []).filter(
                                      (o) => o.id !== opt.id
                                    );
                                    updateField(selectedField.id, { options: nextOpts });
                                  }}
                                  className="p-1 text-rose-600 hover:bg-rose-50 rounded disabled:opacity-30"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Validation Rules */}
                      {(selectedField.type === "short_text" ||
                        selectedField.type === "long_text" ||
                        selectedField.type === "address") && (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                          <div className="font-semibold text-slate-800">
                            Text Validation
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] text-slate-600">Min Length</label>
                              <input
                                type="number"
                                min={0}
                                value={selectedField.validation?.minLength ?? ""}
                                onChange={(e) =>
                                  updateField(selectedField.id, {
                                    validation: {
                                      ...selectedField.validation,
                                      minLength: e.target.value
                                        ? Number(e.target.value)
                                        : undefined,
                                    },
                                  })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-slate-600">Max Length</label>
                              <input
                                type="number"
                                min={1}
                                value={selectedField.validation?.maxLength ?? ""}
                                onChange={(e) =>
                                  updateField(selectedField.id, {
                                    validation: {
                                      ...selectedField.validation,
                                      maxLength: e.target.value
                                        ? Number(e.target.value)
                                        : undefined,
                                    },
                                  })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-600">
                              Regex Pattern (optional)
                            </label>
                            <input
                              value={selectedField.validation?.pattern ?? ""}
                              onChange={(e) =>
                                updateField(selectedField.id, {
                                  validation: {
                                    ...selectedField.validation,
                                    pattern: e.target.value || undefined,
                                  },
                                })
                              }
                              placeholder="e.g., ^[A-Z0-9-]+$"
                              className="w-full px-2 py-1 rounded border border-slate-200 bg-white font-mono"
                            />
                          </div>
                        </div>
                      )}

                      {selectedField.type === "number" && (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                          <div className="font-semibold text-slate-800">
                            Number Range Validation
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[11px] text-slate-600">Min Value</label>
                              <input
                                type="number"
                                value={selectedField.validation?.min ?? ""}
                                onChange={(e) =>
                                  updateField(selectedField.id, {
                                    validation: {
                                      ...selectedField.validation,
                                      min: e.target.value ? Number(e.target.value) : undefined,
                                    },
                                  })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] text-slate-600">Max Value</label>
                              <input
                                type="number"
                                value={selectedField.validation?.max ?? ""}
                                onChange={(e) =>
                                  updateField(selectedField.id, {
                                    validation: {
                                      ...selectedField.validation,
                                      max: e.target.value ? Number(e.target.value) : undefined,
                                    },
                                  })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-200 bg-white"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* Publish & Share QR Modal */}
      {showShareModal && formMeta && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xl text-center">
            <h3 className="text-base font-bold text-slate-900">
              Form Published & Shareable
            </h3>
            <p className="text-xs text-slate-600">
              Customers can open your public booking page via this link or by scanning the QR code.
            </p>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={formMeta.share.qrDataUrl}
              alt="Booking Form QR Code"
              className="w-44 h-44 mx-auto rounded-xl border border-slate-200 p-2 bg-white"
            />

            <div className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 bg-slate-50 text-xs">
              <span className="font-mono truncate flex-1 text-left">
                {formMeta.share.shareUrl}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(formMeta.share.shareUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-white font-medium"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>

            <div className="flex flex-wrap justify-center gap-2 text-xs pt-1">
              <a
                href={formMeta.share.qrDataUrl}
                download={`${formMeta.slug}-qr.png`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 font-medium hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" /> Download QR PNG
              </a>
              <Link
                href={formMeta.share.relativePath}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-white font-semibold hover:bg-primary-hover"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Open Public Page
              </Link>
            </div>

            <button
              type="button"
              onClick={() => setShowShareModal(false)}
              className="text-xs text-slate-500 hover:underline pt-1"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
