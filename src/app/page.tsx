import Link from "next/link";
import { redirect } from "next/navigation";
import { getHomeRouteForRole, getSessionUser } from "@/lib/auth";
import { ArrowRight, Building2, CalendarCheck2, ShieldCheck, Sparkles, Users } from "lucide-react";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect(getHomeRouteForRole(user));
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-xs">
            SC
          </div>
          <span className="font-bold text-slate-900">SlotCraft AI</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/login" className="px-3.5 py-2 rounded-lg text-slate-700 hover:bg-slate-100 font-medium">
            Sign in
          </Link>
          <Link href="/register" className="px-4 py-2 rounded-lg bg-primary text-white font-semibold hover:bg-primary-hover">
            Get Started
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto px-6 py-14 space-y-12">
        <section className="text-center max-w-3xl mx-auto space-y-5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-soft text-primary text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            Phase 2 Foundation · Multi-Tenant Auth, Profiles & Dashboards
          </span>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-slate-900">
            AI-Powered Customizable Appointment Booking SaaS
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Built for healthcare clinics, salons, fitness studios, consultants, educators, and service teams.
            Register as a Business Owner or Customer, or sign in with role-isolated dashboards.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/register?type=BUSINESS_OWNER"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary-hover shadow-sm"
            >
              Create Business Account
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/register?type=CUSTOMER"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold hover:bg-slate-50"
            >
              Create Customer Account
            </Link>
          </div>
        </section>

        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: Building2, title: "Business Owner", desc: "Guided onboarding, business profile, staff permissions & isolated tenant data." },
            { icon: Users, title: "Staff Member", desc: "Invite-based onboarding, scoped schedules & permission-gated customer access." },
            { icon: CalendarCheck2, title: "Customer Portal", desc: "Personal profile, notification preferences & isolated booking history." },
            { icon: ShieldCheck, title: "Platform Admin", desc: "Multi-tenant oversight, subscription tiers & account governance." },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.title} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2 shadow-sm">
                <div className="w-9 h-9 rounded-lg bg-primary-soft text-primary flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-semibold text-slate-900 text-sm">{card.title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-3">
        <span>SlotCraft AI · Multi-Tenant Appointment Booking SaaS</span>
        <div className="flex items-center gap-4">
          <Link href="/privacy" className="hover:text-slate-800">Privacy Policy</Link>
          <Link href="/terms" className="hover:text-slate-800">Terms of Service</Link>
          <Link href="/delete-account" className="hover:text-slate-800">Delete Account</Link>
        </div>
      </footer>
    </div>
  );
}
