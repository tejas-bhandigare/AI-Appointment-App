import type { NavItem } from "@/components/AppShell";

export function getWorkspaceNavItems(
  role: string,
  canEditServices = false
): NavItem[] {
  if (role === "BUSINESS_OWNER") {
    return [
      { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
      { label: "Appointments", href: "/appointments", icon: "bookings" },
      { label: "Calendar", href: "/calendar", icon: "calendar" },
      { label: "Services", href: "/services", icon: "services" },
      { label: "Form Builder", href: "/forms", icon: "forms" },
      { label: "Customers", href: "/customers", icon: "customers" },
      { label: "AI Assistant", href: "/ai-assistant", icon: "ai" },
      { label: "Analytics", href: "/analytics", icon: "analytics" },
      { label: "Staff Management", href: "/staff", icon: "staff" },
      { label: "Business Profile", href: "/business-profile", icon: "business" },
      { label: "Settings & Billing", href: "/settings", icon: "settings" },
    ];
  }

  return [
    { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
    { label: "Appointments", href: "/appointments", icon: "bookings" },
    { label: "Calendar", href: "/calendar", icon: "calendar" },
    { label: "Customers", href: "/customers", icon: "customers" },
    ...(canEditServices
      ? [{ label: "Services", href: "/services", icon: "services" as const }]
      : []),
    { label: "My Staff Profile", href: "/staff", icon: "profile" },
  ];
}
