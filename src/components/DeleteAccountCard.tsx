"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";

export function DeleteAccountCard({ userRole }: { userRole?: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (userRole === "PLATFORM_ADMIN") {
    return null;
  }

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmation }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not delete account");
        return;
      }
      router.push("/login?deleted=1");
      router.refresh();
    } catch {
      setErr("Network error while deleting account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleDelete}
      className="bg-white border border-rose-200 rounded-2xl p-6 space-y-4 shadow-sm"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-bold text-rose-900">Delete Account Permanently</h2>
          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
            Permanently deletes your user account and associated data ({userRole === "BUSINESS_OWNER" ? "including your business workspace, services, forms, staff invites, and bookings" : "your profile, reminders, and personal account details"}). This action cannot be undone.
          </p>
        </div>
      </div>

      {err && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {err}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Confirm Password
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your current password"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Type <span className="font-mono font-bold">DELETE</span> to confirm
          </label>
          <input
            required
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            placeholder="DELETE"
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 font-mono"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
      >
        {loading ? "Deleting..." : "Permanently Delete Account"}
      </button>
    </form>
  );
}
