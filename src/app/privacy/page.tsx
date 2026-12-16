import Link from "next/link";

export default function PrivacyPolicyPage() {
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
            <Link href="/terms" className="hover:underline">Terms</Link>
            <Link href="/delete-account" className="hover:underline">Delete Account</Link>
          </div>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">Privacy Policy</h1>
          <p className="text-xs text-slate-500 mt-1">Last updated: December 16, 2026</p>
        </div>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-semibold text-slate-900">1. Information We Collect</h2>
          <p>
            SlotCraft AI collects information you provide directly when creating an account, setting up a business profile, configuring services, inviting team members, or booking an appointment:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-slate-600">
            <li><strong>Account Information:</strong> Name, email address, hashed password, role, phone number, and timezone.</li>
            <li><strong>Business &amp; Staff Data:</strong> Business name, slug URL, industry, service pricing, schedules, and staff permissions.</li>
            <li><strong>Booking &amp; Form Submissions:</strong> Appointment dates/times, custom intake responses, and optional uploaded documents or images.</li>
            <li><strong>Session Cookies:</strong> Strictly necessary HTTP-only authentication cookie (<code>slotcraft_session</code>) to keep you securely signed in.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-semibold text-slate-900">2. How We Use Information</h2>
          <ul className="list-disc pl-5 space-y-1 text-slate-600">
            <li>Schedule and manage appointments, reminders, cancellations, and reschedules.</li>
            <li>Isolate business tenant data so each business only accesses its own records, and customers only view their own appointments.</li>
            <li>Power AI form suggestions and analytics strictly within the authenticated business scope.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-semibold text-slate-900">3. Data Sharing &amp; Security</h2>
          <p className="text-slate-600">
            We do not sell personal data. Customer booking details are shared only with the specific business and authorized staff handling that appointment. Passwords are stored using salted <code>scrypt</code> cryptographic hashes and sensitive sessions are protected by signed JWT HTTP-only cookies.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-semibold text-slate-900">4. Data Retention &amp; Account Deletion</h2>
          <p className="text-slate-600">
            You may export your business data as JSON from Settings &rarr; Data Backup or permanently delete your account and personal records at any time from your Profile / Settings screen or via our{" "}
            <Link href="/delete-account" className="text-primary font-semibold hover:underline">
              Account Deletion page
            </Link>.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="font-semibold text-slate-900">5. Contact</h2>
          <p className="text-slate-600">
            For privacy questions or support, contact the workspace administrator or platform support at <code>support@slotcraft.ai</code>.
          </p>
        </section>
      </div>
    </div>
  );
}
