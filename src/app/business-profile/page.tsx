"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getWorkspaceNavItems } from "@/lib/nav-config";

const OWNER_NAV = getWorkspaceNavItems("BUSINESS_OWNER");

export default function BusinessProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [form, setForm] = useState({
    name: "",
    slug: "",
    industry: "General",
    timezone: "UTC",
    currency: "USD",
    description: "",
    address: "",
    phone: "",
    contactEmail: "",
    brandColor: "#4F46E5",
    logoUrl: "",
  });

  useEffect(() => {
    Promise.all([fetch("/api/auth/me"), fetch("/api/business/profile")])
      .then(async ([meRes, profRes]) => {
        if (!meRes.ok) {
          router.push("/login");
          return;
        }
        const meData = await meRes.json();
        if (meData.user.role !== "BUSINESS_OWNER") {
          router.push("/dashboard");
          return;
        }
        setUser(meData.user);
        if (profRes.ok) {
          const { business } = await profRes.json();
          setForm({
            name: business.name || "",
            slug: business.slug || "",
            industry: business.industry || "General",
            timezone: business.timezone || "UTC",
            currency: business.currency || "USD",
            description: business.description || "",
            address: business.address || "",
            phone: business.phone || "",
            contactEmail: business.contactEmail || "",
            brandColor: business.brandColor || "#4F46E5",
            logoUrl: business.logoUrl || "",
          });
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/business/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "err", text: data.error || "Update failed" });
        return;
      }
      setMessage({ type: "ok", text: "Business profile updated successfully." });
    } finally {
      setSaving(false);
    }
  }

  if (loading || !user) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading profile...</div>;
  }

  return (
    <AppShell
      user={user}
      brandName={form.name || "Business Profile"}
      brandSubtitle="Owner Profile Settings"
      navItems={OWNER_NAV}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Business Profile</h1>
        <p className="text-xs text-slate-500 mt-1">
          Configure public branding, booking slug, timezone, and contact details.
        </p>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        <form
          onSubmit={handleSave}
          className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm"
        >
          {message && (
            <div
              className={`p-3 rounded-lg text-xs border ${
                message.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              {message.text}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Business Name
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Public Booking Slug
              </label>
              <input
                required
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })}
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Industry
              </label>
              <input
                required
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Timezone
              </label>
              <input
                required
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Contact Email
              </label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone
              </label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Address / Location
            </label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-700">Brand Color:</label>
              <input
                type="color"
                value={form.brandColor}
                onChange={(e) => setForm({ ...form, brandColor: e.target.value })}
                className="h-8 w-12 rounded border border-slate-200"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Business Profile"}
            </button>
          </div>
        </form>

        {/* Live Storefront Header Preview */}
        <div className="lg:col-span-2 space-y-3">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 py-3 border-b border-slate-200 text-xs font-semibold text-slate-700">
              Live Storefront Header Preview
            </div>
            <div
              className="h-20"
              style={{ backgroundColor: `${form.brandColor}22` }}
            />
            <div className="p-5 -mt-8 space-y-2">
              <div
                className="w-12 h-12 rounded-xl text-white flex items-center justify-center font-bold text-sm border-4 border-white shadow-sm"
                style={{ backgroundColor: form.brandColor }}
              >
                {(form.name || "B").slice(0, 2).toUpperCase()}
              </div>
              <h2 className="text-base font-bold text-slate-900">{form.name}</h2>
              <p className="text-xs text-slate-500">
                {form.industry} · {form.address || "Online & In-Person"}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {form.description || "Add a short business description to welcome customers."}
              </p>
              <div className="pt-2 text-[11px] font-mono text-slate-500">
                Public URL: /book/{form.slug}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
