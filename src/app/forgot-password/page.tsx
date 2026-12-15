"use client";

import { useState } from "react";
import Link from "next/link";

interface OutboxItem {
  id: string;
  subject: string;
  actionUrl: string | null;
  createdAt: string;
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [outbox, setOutbox] = useState<OutboxItem[]>([]);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      setMessage(data.message || "Reset instructions sent if account exists.");
      const outRes = await fetch(`/api/outbox?email=${encodeURIComponent(email)}`);
      if (outRes.ok) {
        const outData = await outRes.json();
        setOutbox(outData.emails || []);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-4 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Forgot your password?</h1>
        <p className="text-xs text-slate-500">
          Enter your account email and we will generate a secure 1-hour password reset link.
        </p>

        {message && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-slate-700 mb-1">
              Email address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              placeholder="you@example.com"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary-hover disabled:opacity-50"
          >
            {loading ? "Sending..." : "Send Reset Link"}
          </button>
        </form>

        {outbox.length > 0 && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="font-semibold text-slate-700">Dev Outbox Preview:</div>
            {outbox
              .filter((e) => e.actionUrl?.includes("/reset-password"))
              .slice(0, 1)
              .map((item) => (
                <Link
                  key={item.id}
                  href={new URL(item.actionUrl!).pathname + new URL(item.actionUrl!).search}
                  className="block text-primary font-medium underline break-all"
                >
                  Open Reset Password Link →
                </Link>
              ))}
          </div>
        )}

        <div className="text-center text-xs">
          <Link href="/login" className="text-slate-600 hover:underline">
            Back to Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
