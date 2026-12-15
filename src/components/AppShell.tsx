"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  Contact,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCircle,
  Users,
  X,
  MailWarning,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon:
    | "dashboard"
    | "business"
    | "staff"
    | "profile"
    | "admin"
    | "onboarding"
    | "bookings"
    | "services"
    | "forms"
    | "calendar"
    | "customers"
    | "ai"
    | "analytics"
    | "settings";
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

interface AppShellProps {
  user: {
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | Date | null;
  };
  brandName: string;
  brandSubtitle: string;
  navItems: NavItem[];
  children: React.ReactNode;
}

const ICONS = {
  dashboard: LayoutDashboard,
  business: Building2,
  staff: Users,
  profile: UserCircle,
  admin: ShieldCheck,
  onboarding: Sparkles,
  bookings: CalendarClock,
  services: Briefcase,
  forms: FileSpreadsheet,
  calendar: Calendar,
  customers: Contact,
  ai: Bot,
  analytics: BarChart3,
  settings: Settings,
};

export function AppShell({
  user,
  brandName,
  brandSubtitle,
  navItems,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    fetch("/api/notifications")
      .then((r) => (r.ok ? r.json() : { notifications: [] }))
      .then((d) => setNotifications(d.notifications || []))
      .catch(() => {});
  }, [pathname]);

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  async function markRead(id: string) {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n))
    );
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleResendVerification() {
    setResending(true);
    setResendMessage(null);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resend" }),
      });
      if (res.ok) {
        setResendMessage("Verification link dispatched to Dev Outbox (/verify-email).");
      }
    } finally {
      setResending(false);
    }
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-slate-200 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-xs shrink-0">
          SC
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 truncate">{brandName}</div>
          <div className="text-xs text-slate-500 truncate">{brandSubtitle}</div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = ICONS[item.icon];
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" &&
              item.href !== "/admin" &&
              pathname.startsWith(item.href + "/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
                active
                  ? "bg-primary-soft text-primary"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 space-y-2">
        <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
          <div className="text-xs font-semibold text-slate-900 truncate">{user.name}</div>
          <div className="text-xs text-slate-500 truncate">{user.email}</div>
          <div className="mt-1 text-[11px] font-mono uppercase text-primary">
            {user.role.replace("_", " ")}
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas">
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 bg-white h-full z-10 shadow-xl">
            <button
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 md:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-slate-800 truncate">
              {brandName}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs relative">
            <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium">
              Phase 6 · SaaS Production Ready
            </span>
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => setNotifOpen(!notifOpen)}
              className="relative p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-11 w-80 max-w-[90vw] bg-white border border-slate-200 rounded-2xl shadow-xl p-3 space-y-2 z-50">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="font-semibold text-slate-900">In-App Notifications</span>
                  <button
                    onClick={() => setNotifOpen(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <div className="py-6 text-center text-slate-500">No notifications yet.</div>
                ) : (
                  <div className="max-h-72 overflow-y-auto space-y-1.5">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        onClick={() => !n.readAt && markRead(n.id)}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                          n.readAt
                            ? "border-slate-100 bg-white text-slate-500"
                            : "border-indigo-200 bg-indigo-50/50 text-slate-900"
                        }`}
                      >
                        <div className="font-semibold">{n.title}</div>
                        <div className="mt-0.5 text-[11px]">{n.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {!user.emailVerifiedAt && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <MailWarning className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Your email address is not verified yet. Verify your account to unlock full notifications.
              </span>
            </div>
            <div className="flex items-center gap-2">
              {resendMessage && <span className="text-emerald-700 font-medium">{resendMessage}</span>}
              <button
                onClick={handleResendVerification}
                disabled={resending}
                className="px-3 py-1 rounded-md bg-amber-600 text-white font-medium hover:bg-amber-700 disabled:opacity-50"
              >
                {resending ? "Sending..." : "Resend Verification"}
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
