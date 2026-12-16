"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { DeleteAccountCard } from "@/components/DeleteAccountCard";
import { StatusBadge } from "@/components/StatusBadge";
import { getWorkspaceNavItems } from "@/lib/nav-config";

interface StaffItem {
  id: string;
  title: string;
  inviteStatus: "INVITED" | "ACTIVE" | "DISABLED";
  canViewAllAppointments: boolean;
  canViewCustomerContact: boolean;
  canManageAvailability: boolean;
  canEditServices: boolean;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export default function StaffManagementPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
    ownedBusiness?: { name: string } | null;
    staffProfile?: { business: { name: string }; canManageAvailability: boolean } | null;
  } | null>(null);
  const [staffList, setStaffList] = useState<StaffItem[]>([]);
  const [selfForm, setSelfForm] = useState({
    name: "",
    phone: "",
    timezone: "UTC",
    title: "",
    bio: "",
    availabilityJson: "{}",
  });
  const [inviteForm, setInviteForm] = useState({
    name: "",
    email: "",
    title: "Specialist",
    canViewAllAppointments: false,
    canViewCustomerContact: true,
    canManageAvailability: true,
    canEditServices: false,
  });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function loadOwnerStaff() {
    const res = await fetch("/api/staff");
    if (res.ok) {
      const data = await res.json();
      setStaffList(data.staff || []);
    }
  }

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          router.push("/login");
          return;
        }
        const { user: u } = await res.json();
        setUser(u);
        if (u.role === "BUSINESS_OWNER") {
          await loadOwnerStaff();
        } else if (u.role === "STAFF") {
          const meRes = await fetch("/api/staff/me");
          if (meRes.ok) {
            const { profile } = await meRes.json();
            setSelfForm({
              name: profile.user.name || "",
              phone: profile.user.phone || "",
              timezone: profile.user.timezone || "UTC",
              title: profile.title || "",
              bio: profile.bio || "",
              availabilityJson: profile.availabilityJson || "{}",
            });
          }
        } else {
          router.push("/login");
        }
      })
      .finally(() => setLoading(false));
  }, [router]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(inviteForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Failed to invite staff");
      return;
    }
    setMsg(`Invitation created for ${inviteForm.email} (logged in Dev Outbox).`);
    setInviteForm({ ...inviteForm, name: "", email: "" });
    await loadOwnerStaff();
  }

  async function togglePermission(
    staffId: string,
    field:
      | "canViewAllAppointments"
      | "canViewCustomerContact"
      | "canManageAvailability"
      | "canEditServices",
    value: boolean
  ) {
    const res = await fetch(`/api/staff/${staffId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    });
    if (res.ok) {
      await loadOwnerStaff();
    }
  }

  async function toggleStatus(staffId: string, nextStatus: "ACTIVE" | "DISABLED") {
    const res = await fetch(`/api/staff/${staffId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteStatus: nextStatus }),
    });
    if (res.ok) {
      await loadOwnerStaff();
    }
  }

  async function handleSaveSelfProfile(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/staff/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: selfForm.name,
        phone: selfForm.phone,
        timezone: selfForm.timezone,
        title: selfForm.title,
        bio: selfForm.bio,
        ...(user?.staffProfile?.canManageAvailability
          ? { availabilityJson: selfForm.availabilityJson }
          : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Failed to update profile");
      return;
    }
    setMsg("Staff profile updated successfully.");
  }

  if (loading || !user) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading...</div>;
  }

  const isOwner = user.role === "BUSINESS_OWNER";
  const navItems = getWorkspaceNavItems(user.role);

  return (
    <AppShell
      user={user}
      brandName={
        user.ownedBusiness?.name || user.staffProfile?.business?.name || "Workspace"
      }
      brandSubtitle={isOwner ? "Staff & Permissions" : "Staff Self-Profile"}
      navItems={navItems}
    >
      {isOwner ? (
        <>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Staff Management</h1>
            <p className="text-xs text-slate-500 mt-1">
              Invite team members and control exactly what customer and appointment data they can access.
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

          <div className="grid lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleInvite}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm h-fit"
            >
              <h2 className="text-sm font-semibold text-slate-900">Invite Staff Member</h2>
              <input
                required
                placeholder="Full Name"
                value={inviteForm.name}
                onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
              <input
                required
                type="email"
                placeholder="staff@company.com"
                value={inviteForm.email}
                onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
              <input
                required
                placeholder="Job Title (e.g., Stylist, Trainer)"
                value={inviteForm.title}
                onChange={(e) => setInviteForm({ ...inviteForm, title: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
              <div className="space-y-2 pt-1 text-xs text-slate-700">
                {[
                  ["canViewAllAppointments", "View all business appointments"],
                  ["canViewCustomerContact", "View customer email & phone"],
                  ["canManageAvailability", "Manage own availability"],
                  ["canEditServices", "Edit business services"],
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(inviteForm[key as keyof typeof inviteForm])}
                      onChange={(e) =>
                        setInviteForm({ ...inviteForm, [key]: e.target.checked })
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover"
              >
                Send Staff Invitation
              </button>
            </form>

            <div className="lg:col-span-2 space-y-3">
              {staffList.map((s) => (
                <div
                  key={s.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm text-slate-900">
                        {s.user.name}{" "}
                        <span className="font-normal text-slate-500">· {s.title}</span>
                      </div>
                      <div className="text-xs text-slate-500">{s.user.email}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        label={s.inviteStatus}
                        tone={
                          s.inviteStatus === "ACTIVE"
                            ? "success"
                            : s.inviteStatus === "INVITED"
                            ? "warning"
                            : "danger"
                        }
                      />
                      {s.inviteStatus !== "DISABLED" ? (
                        <button
                          onClick={() => toggleStatus(s.id, "DISABLED")}
                          className="px-2.5 py-1 rounded border border-slate-200 text-xs text-rose-600 hover:bg-rose-50"
                        >
                          Disable
                        </button>
                      ) : (
                        <button
                          onClick={() => toggleStatus(s.id, "ACTIVE")}
                          className="px-2.5 py-1 rounded border border-slate-200 text-xs text-emerald-700 hover:bg-emerald-50"
                        >
                          Re-enable
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                    {[
                      ["canViewAllAppointments", "View all appointments"],
                      ["canViewCustomerContact", "View customer contact"],
                      ["canManageAvailability", "Manage own availability"],
                      ["canEditServices", "Edit services"],
                    ].map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2 text-slate-700">
                        <input
                          type="checkbox"
                          checked={Boolean(s[key as keyof StaffItem])}
                          onChange={(e) =>
                            togglePermission(
                              s.id,
                              key as
                                | "canViewAllAppointments"
                                | "canViewCustomerContact"
                                | "canManageAvailability"
                                | "canEditServices",
                              e.target.checked
                            )
                          }
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="max-w-xl space-y-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Staff Profile</h1>
            <p className="text-xs text-slate-500 mt-1">
              Update your profile details and permitted availability preferences.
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

          <form
            onSubmit={handleSaveSelfProfile}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm"
          >
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  required
                  value={selfForm.name}
                  onChange={(e) => setSelfForm({ ...selfForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Title
                </label>
                <input
                  required
                  value={selfForm.title}
                  onChange={(e) => setSelfForm({ ...selfForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Phone
                </label>
                <input
                  value={selfForm.phone}
                  onChange={(e) => setSelfForm({ ...selfForm, phone: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Timezone
                </label>
                <input
                  required
                  value={selfForm.timezone}
                  onChange={(e) => setSelfForm({ ...selfForm, timezone: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bio</label>
              <textarea
                rows={3}
                value={selfForm.bio}
                onChange={(e) => setSelfForm({ ...selfForm, bio: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Availability Preferences (JSON)
                {!user.staffProfile?.canManageAvailability && (
                  <span className="ml-2 text-amber-600">(Locked by Owner)</span>
                )}
              </label>
              <textarea
                rows={2}
                disabled={!user.staffProfile?.canManageAvailability}
                value={selfForm.availabilityJson}
                onChange={(e) =>
                  setSelfForm({ ...selfForm, availabilityJson: e.target.value })
                }
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 disabled:bg-slate-50"
              />
            </div>

            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover"
            >
              Save My Profile
            </button>
          </form>

          <DeleteAccountCard userRole={user.role} />
        </div>
      )}
    </AppShell>
  );
}
