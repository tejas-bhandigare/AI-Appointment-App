"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { getWorkspaceNavItems } from "@/lib/nav-config";
import { APPOINTMENT_TEMPLATES } from "@/lib/form-templates";
import {
  ExternalLink,
  FilePlus2,
  Inbox,
  LayoutTemplate,
  Pencil,
  Trash2,
} from "lucide-react";

interface FormListItem {
  id: string;
  title: string;
  description: string | null;
  slug: string;
  industryTemplate: string | null;
  version: number;
  isPublished: boolean;
  sharePath: string;
  fields: Array<{ id: string; label: string; type: string }>;
  _count: { services: number; submissions: number };
}

interface SubmissionItem {
  id: string;
  formVersion: number;
  respondentName: string;
  respondentEmail: string;
  responses: Record<string, unknown>;
  createdAt: string;
  service: { name: string } | null;
}

export default function FormsDirectoryPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
    ownedBusiness?: { name: string; slug: string } | null;
  } | null>(null);
  const [forms, setForms] = useState<FormListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submissionsForm, setSubmissionsForm] = useState<FormListItem | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);

  async function loadAll() {
    const [meRes, frmRes] = await Promise.all([
      fetch("/api/auth/me"),
      fetch("/api/forms"),
    ]);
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
    if (frmRes.ok) setForms((await frmRes.json()).forms || []);
  }

  useEffect(() => {
    loadAll().finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreateForm(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const tpl = APPOINTMENT_TEMPLATES.find((t) => t.id === selectedTemplateId);
      const res = await fetch("/api/forms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim() || tpl?.name || "Custom Appointment Form",
          description: tpl?.description || null,
          templateId: selectedTemplateId || null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        router.push(`/forms/${data.form.id}`);
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteForm(formId: string) {
    const res = await fetch(`/api/forms/${formId}`, { method: "DELETE" });
    if (res.ok) await loadAll();
  }

  async function openSubmissions(form: FormListItem) {
    setSubmissionsForm(form);
    const res = await fetch(`/api/forms/${form.id}/submissions`);
    if (res.ok) {
      const data = await res.json();
      setSubmissions(data.submissions || []);
    }
  }

  if (loading || !user) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading forms...</div>;
  }

  return (
    <AppShell
      user={user}
      brandName={user.ownedBusiness?.name || "Workspace"}
      brandSubtitle="Dynamic Appointment Forms"
      navItems={getWorkspaceNavItems(user.role)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Custom Form Builder</h1>
          <p className="text-xs text-slate-500 mt-1">
            Create forms from scratch or start from an industry template, customize all 17 field types, preview, and publish with a shareable link & QR code.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/ai-assistant"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs font-semibold text-aiAccent hover:bg-purple-100"
          >
            ✨ Generate with AI
          </Link>
          {user.ownedBusiness?.slug && (
            <Link
              href={`/book/${user.ownedBusiness.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Public Business Page
            </Link>
          )}
          <button
            onClick={() => {
              setSelectedTemplateId("");
              setNewTitle("");
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-hover shadow-sm"
          >
            <FilePlus2 className="w-4 h-4" />
            New Appointment Form
          </button>
        </div>
      </div>

      {/* Ready-made Industry Templates Strip */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 uppercase tracking-wider">
          <LayoutTemplate className="w-4 h-4 text-primary" />
          Quick-Start Appointment Templates (6 Industries + Blank)
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {APPOINTMENT_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setSelectedTemplateId(tpl.id);
                setNewTitle(tpl.name);
                setShowCreateModal(true);
              }}
              className="text-left bg-white border border-slate-200 hover:border-primary rounded-xl p-4 space-y-1.5 transition shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-900">{tpl.name}</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-50 text-primary font-medium">
                  {tpl.fields.length} fields
                </span>
              </div>
              <div className="text-[11px] font-medium text-slate-500">{tpl.industry}</div>
              <p className="text-xs text-slate-600 line-clamp-2">{tpl.description}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Create Form Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateForm}
            className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-base font-bold text-slate-900">Create Appointment Form</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Form Title
              </label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Patient Intake & Booking Form"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Starting Template
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
              >
                <option value="">Start from Scratch (Blank Form)</option>
                {APPOINTMENT_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.fields.length} fields)
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover disabled:opacity-50"
              >
                {creating ? "Creating..." : "Open Visual Builder →"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Existing Forms List */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-800">
          Your Business Forms ({forms.length})
        </h2>

        {forms.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500">
            No custom forms created yet. Click any template above or &ldquo;New Appointment Form&rdquo; to build your first form.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {forms.map((f) => (
              <div
                key={f.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{f.title}</div>
                    <div className="text-xs text-slate-500 font-mono mt-0.5">
                      {f.sharePath} · v{f.version}
                    </div>
                  </div>
                  <StatusBadge
                    label={f.isPublished ? "Published" : "Draft"}
                    tone={f.isPublished ? "success" : "warning"}
                  />
                </div>

                <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                  <span>{f.fields.length} custom fields</span>
                  <span>·</span>
                  <span>{f._count.services} linked services</span>
                  <span>·</span>
                  <span>{f._count.submissions} customer submissions</span>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/forms/${f.id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-white font-semibold hover:bg-primary-hover"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Open Builder
                    </Link>
                    <button
                      onClick={() => openSubmissions(f)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                      <Inbox className="w-3.5 h-3.5" /> Responses ({f._count.submissions})
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    {f.isPublished && (
                      <Link
                        href={f.sharePath}
                        target="_blank"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-primary hover:bg-indigo-50"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Public
                      </Link>
                    )}
                    <button
                      onClick={() => handleDeleteForm(f.id)}
                      className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                      title="Delete form"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Submissions Drawer Modal */}
      {submissionsForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Submissions: {submissionsForm.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Customer responses collected via the dynamic schema engine
                </p>
              </div>
              <button
                onClick={() => setSubmissionsForm(null)}
                className="text-xs text-slate-500 hover:underline"
              >
                Close
              </button>
            </div>
            {submissions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No customer responses submitted for this form yet.
              </div>
            ) : (
              <div className="space-y-3">
                {submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <div>
                        <span className="font-bold text-slate-900">{sub.respondentName}</span>{" "}
                        <span className="text-slate-500">({sub.respondentEmail})</span>
                      </div>
                      <span className="text-slate-500 tabular-nums">
                        v{sub.formVersion} · {new Date(sub.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {sub.service && (
                      <div className="text-primary font-medium">
                        Selected Service: {sub.service.name}
                      </div>
                    )}
                    <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1">
                      {submissionsForm.fields
                        .filter((fld) => fld.type !== "instructions")
                        .map((fld) => {
                          const rawVal = sub.responses[fld.id];
                          let display = "—";
                          if (Array.isArray(rawVal)) display = rawVal.join(", ") || "—";
                          else if (rawVal && typeof rawVal === "object" && "name" in rawVal)
                            display = `File: ${(rawVal as { name: string }).name}`;
                          else if (typeof rawVal === "boolean")
                            display = rawVal ? "Checked" : "Unchecked";
                          else if (rawVal !== undefined && rawVal !== null && rawVal !== "")
                            display = String(rawVal);

                          return (
                            <div key={fld.id} className="flex justify-between gap-3">
                              <span className="text-slate-500">{fld.label}:</span>
                              <span className="font-medium text-slate-900 text-right">
                                {display}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
