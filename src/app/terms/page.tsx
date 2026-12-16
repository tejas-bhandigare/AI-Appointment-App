import Link from "next/link";

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-canvas py-10 px-4">
      <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-xs">
              SC
            </div>
            <span className="font-bold text-slate-900">SlotCraft AI</span>
          </Link>
          <div className="flex items-center gap-3 text-xs font-medium text-primary">
            <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
            <Link href="/delete-account" className="hover:underline">Delete Account</Link>
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">Terms of Service</h1>
          <p className="text-xs text-slate-500 mt-1">Last updated: December 16, 2026</p>
        </div>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-semibold text-slate-900">1. Platform Usage</h2>
          <p className="text-slate-600">
            SlotCraft AI provides multi-tenant appointment scheduling, custom booking forms, staff permissions, and AI workflow tools. You are responsible for maintaining the confidentiality of your credentials and complying with applicable laws regarding customer data collected through your forms.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-semibold text-slate-900">2. Appointments &amp; Cancellations</h2>
          <p className="text-slate-600">
            Service pricing, duration, buffer rules, and cancellation cutoffs are configured independently by each business owner on the platform. Customers agree to review a business&apos;s published cancellation policy before confirming a booking.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-semibold text-slate-900">3. Prohibited Content</h2>
          <p className="text-slate-600">
            Users may not upload malicious files, impersonate other businesses, attempt unauthorized cross-tenant access, or abuse automated booking/AI endpoints. Platform administrators may suspend accounts that violate security or usage policies.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-semibold text-slate-900">4. Account Termination</h2>
          <p className="text-slate-600">
            You may stop using SlotCraft AI and permanently remove your account anytime via your in-app settings or{" "}
            <Link href="/delete-account" className="text-primary font-semibold hover:underline">
              /delete-account
            </Link>.
          </p>
        </section>
      </div>
    </div>
  );
}
