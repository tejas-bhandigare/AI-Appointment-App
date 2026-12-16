"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Business Owner (PeakFit)", email: "owner@peakfit.studio", pass: "Owner1234" },
  { label: "Business Owner (VitalCare)", email: "owner@vitalcare.com", pass: "Owner1234" },
  { label: "Staff (Vikram - Assigned Only)", email: "vikram@peakfit.studio", pass: "Staff1234" },
  { label: "Staff (Kabir - No Contact Access)", email: "kabir@peakfit.studio", pass: "Staff1234" },
  { label: "Customer (Rohan)", email: "rohan@example.com", pass: "Customer1234" },
  { label: "Platform Admin", email: "admin@slotcraft.ai", pass: "Admin1234" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("deleted") === "1") {
      setNotice("Your account and personal data have been permanently deleted.");
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden grid md:grid-cols-2">
        <div className="bg-indigo-50/70 p-8 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <Link href="/" className="inline-flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-xs">
                SC
              </div>
              <span className="font-bold text-slate-900">SlotCraft AI</span>
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 pt-2">
              Welcome back to your booking workspace
            </h1>
            <p className="text-sm text-slate-600">
              Sign in to access your role-isolated dashboard, business profile, or customer bookings.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
            <div className="text-xs font-semibold text-slate-800">
              Quick Fill Seeded Role Accounts (Testing)
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    setError(null);
                  }}
                  className="text-left px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs flex items-center justify-between"
                >
                  <span className="font-medium text-slate-800">{acc.label}</span>
                  <span className="font-mono text-[11px] text-slate-500">{acc.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-8 flex flex-col justify-center">
          <h2 className="text-xl font-bold text-slate-900">Sign in</h2>
          <p className="text-xs text-slate-500 mt-1">
            Enter your email and password to continue
          </p>

          {notice && (
            <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
              {notice}
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-slate-700 mb-1">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="password" className="text-xs font-medium text-slate-700">
                  Password
                </label>
                <Link href="/forgot-password" className="text-xs text-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  id="password"
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-9 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
                <button
                  type="button"
                  aria-label={showPass ? "Hide password" : "Show password"}
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover disabled:opacity-50 transition"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-600">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-primary font-semibold hover:underline">
              Create account
            </Link>
          </p>
          <div className="mt-4 pt-4 border-t border-slate-100 flex justify-center gap-4 text-[11px] text-slate-500">
            <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
            <Link href="/terms" className="hover:underline">Terms</Link>
            <Link href="/delete-account" className="hover:underline">Delete Account</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
