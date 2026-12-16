"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, NavItem } from "@/components/AppShell";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";

const CUSTOMER_NAV: NavItem[] = [
  { label: "My Dashboard", href: "/customer/dashboard", icon: "dashboard" },
  { label: "My Profile", href: "/customer/profile", icon: "profile" },
];

export default function CustomerProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
  } | null>(null);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    timezone: "UTC",
    defaultAddress: "",
    emailReminders: true,
    inAppReminders: true,
  });
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetch("/api/auth/me"), fetch("/api/customer/profile")])
      .then(async ([meRes, profRes]) => {
        if (!meRes.ok) {
          router.push("/login");
          return;
        }
        const me = await meRes.json();
        if (me.user.role !== "CUSTOMER") {
          router.push("/");
          return;
        }
        setUser(me.user);
        if (profRes.ok) {
          const { profile } = await profRes.json();
          setForm({
            name: profile.name || "",
            phone: profile.phone || "",
            timezone: profile.timezone || "UTC",
            defaultAddress: profile.customerProfile?.defaultAddress || "",
            emailReminders: profile.customerProfile?.emailReminders ?? true,
            inAppReminders: profile.customerProfile?.inAppReminders ?? true,
          });
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/customer/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Update failed");
      return;
    }
    setMsg("Customer profile updated.");
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pwForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Password change failed");
      return;
    }
    setPwForm({ currentPassword: "", newPassword: "" });
    setMsg("Password updated successfully.");
  }

  if (loading || !user) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading...</div>;
  }

  return (
    <AppShell
      user={user}
      brandName="SlotCraft Customer"
      brandSubtitle="Account & Preferences"
      navItems={CUSTOMER_NAV}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Customer Profile</h1>
        <p className="text-xs text-slate-500 mt-1">
          Manage your contact details, timezone, notification preferences, and password.
        </p>
      </div>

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

      <div className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={saveProfile}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm"
        >
          <h2 className="text-sm font-semibold text-slate-900">Personal Details</h2>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Default Address
            </label>
            <input
              value={form.defaultAddress}
              onChange={(e) => setForm({ ...form, defaultAddress: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
            />
          </div>
          <div className="space-y-2 text-xs text-slate-700 pt-1">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.emailReminders}
                onChange={(e) => setForm({ ...form, emailReminders: e.target.checked })}
              />
              <span>Receive email booking reminders</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.inAppReminders}
                onChange={(e) => setForm({ ...form, inAppReminders: e.target.checked })}
              />
              <span>Receive in-app notifications</span>
            </label>
          </div>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover"
          >
            Save Profile
          </button>
        </form>

        <form
          onSubmit={changePassword}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm h-fit"
        >
          <h2 className="text-sm font-semibold text-slate-900">Change Password</h2>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) =>
                setPwForm({ ...pwForm, currentPassword: e.target.value })
              }
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              New Password
            </label>
            <input
              type="password"
              required
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              placeholder="Min 8 chars, letters & numbers"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-50"
          >
            Update Password
          </button>
        </form>
      </div>

      <DeleteAccountCard userRole={user.role} />
    </AppShell>
  );
}
