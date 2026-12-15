"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, MailCheck, XCircle } from "lucide-react";

interface OutboxEmail {
  id: string;
  toEmail: string;
  subject: string;
  type: string;
  actionUrl: string | null;
}

function VerifyEmailContent() {
  const params = useSearchParams();
  const token = params.get("token");
  const [status, setStatus] = useState<"idle" | "verifying" | "verified" | "error">(
    token ? "verifying" : "idle"
  );
  const [message, setMessage] = useState<string>("");
  const [outbox, setOutbox] = useState<OutboxEmail[]>([]);

  useEffect(() => {
    if (!token) {
      fetch("/api/outbox")
        .then((r) => (r.ok ? r.json() : { emails: [] }))
        .then((d) => setOutbox(d.emails || []))
        .catch(() => {});
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setStatus("error");
          setMessage(data.error || "Verification link is invalid or expired.");
        } else {
          setStatus("verified");
          setMessage(`Email (${data.email}) verified successfully!`);
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Unable to verify email right now.");
      });
  }, [token]);

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 md:p-8 space-y-4 shadow-sm text-center">
        {status === "verifying" && (
          <p className="text-sm text-slate-600">Verifying your email token...</p>
        )}
        {status === "verified" && (
          <>
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h1 className="text-xl font-bold text-slate-900">Email Verified</h1>
            <p className="text-xs text-slate-600">{message}</p>
            <Link
              href="/login"
              className="block w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold"
            >
              Continue to Dashboard
            </Link>
          </>
        )}
        {status === "error" && (
          <>
            <XCircle className="w-12 h-12 text-rose-600 mx-auto" />
            <h1 className="text-xl font-bold text-slate-900">Verification Failed</h1>
            <p className="text-xs text-rose-700">{message}</p>
            <Link href="/login" className="text-xs text-primary underline">
              Return to Sign in
            </Link>
          </>
        )}
        {status === "idle" && (
          <>
            <MailCheck className="w-12 h-12 text-primary mx-auto" />
            <h1 className="text-xl font-bold text-slate-900">Dev Email Verification Outbox</h1>
            <p className="text-xs text-slate-600">
              Click a recent verification email link generated for your signed-in account:
            </p>
            <div className="text-left space-y-2">
              {outbox.length === 0 ? (
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                  No outbox emails for the current session.
                </div>
              ) : (
                outbox
                  .filter((e) => e.type === "VERIFY_EMAIL" && e.actionUrl)
                  .map((item) => (
                    <a
                      key={item.id}
                      href={new URL(item.actionUrl!).pathname + new URL(item.actionUrl!).search}
                      className="block p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs"
                    >
                      <div className="font-semibold text-slate-800">{item.subject}</div>
                      <div className="text-primary underline mt-1">Verify {item.toEmail} →</div>
                    </a>
                  ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
