import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AppShell, NavItem } from "@/components/AppShell";
import { CustomerAppointmentsClient } from "@/components/CustomerAppointmentsClient";

const CUSTOMER_NAV: NavItem[] = [
  { label: "My Appointments", href: "/customer/dashboard", icon: "bookings" },
  { label: "My Profile", href: "/customer/profile", icon: "profile" },
];

export default async function CustomerDashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "CUSTOMER") redirect("/");

  return (
    <AppShell
      user={user}
      brandName="SlotCraft Customer"
      brandSubtitle="My Appointments & Booking History"
      navItems={CUSTOMER_NAV}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            My Appointments
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            View upcoming and past appointments, reschedule, or cancel within business policy windows.
          </p>
        </div>
        <Link
          href="/customer/profile"
          className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Manage Profile
        </Link>
      </div>

      <CustomerAppointmentsClient />
    </AppShell>
  );
}
