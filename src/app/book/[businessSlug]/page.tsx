import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { parseSchemaJson } from "@/lib/form-schema";
import { PublicBookingWizard } from "@/components/PublicBookingWizard";
import { BookingAssistantWidget } from "@/components/BookingAssistantWidget";
import { MapPin } from "lucide-react";

export default async function PublicBusinessLandingPage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;

  const business = await prisma.business.findUnique({
    where: { slug: businessSlug },
    include: {
      staff: {
        where: { inviteStatus: "ACTIVE" },
        select: { id: true, title: true, user: { select: { name: true } } },
      },
      services: {
        where: { isActive: true },
        include: {
          form: {
            select: {
              id: true,
              title: true,
              description: true,
              slug: true,
              isPublished: true,
              schemaJson: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
      forms: {
        where: { isPublished: true },
        select: { id: true, title: true, slug: true },
      },
    },
  });

  if (!business || business.status === "SUSPENDED") notFound();

  const currentUser = await getSessionUser();
  const initialUser =
    currentUser?.role === "CUSTOMER"
      ? {
          name: currentUser.name,
          email: currentUser.email,
          phone: currentUser.phone,
          timezone: currentUser.timezone,
        }
      : null;

  const wizardServices = business.services.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    durationMin: s.durationMin,
    priceCents: s.priceCents,
    currency: s.currency,
    cancellationPolicyHours: s.cancellationPolicyHours,
    cancellationRulesText: s.cancellationRulesText,
    autoConfirm: s.autoConfirm,
    form: s.form
      ? {
          id: s.form.id,
          title: s.form.title,
          description: s.form.description,
          fields: parseSchemaJson(s.form.schemaJson),
        }
      : null,
  }));

  return (
    <div className="min-h-screen bg-canvas">
      <div
        className="h-32 w-full"
        style={{ backgroundColor: `${business.brandColor}24` }}
      />
      <div className="max-w-4xl mx-auto px-4 -mt-12 pb-16 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-2xl text-white flex items-center justify-center font-bold text-xl border-4 border-white shadow-sm"
                style={{ backgroundColor: business.brandColor }}
              >
                {business.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wider text-primary">
                  {business.industry}
                </div>
                <h1 className="text-2xl font-bold text-slate-900">{business.name}</h1>
                {business.address && (
                  <div className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5" /> {business.address} · {business.timezone}
                  </div>
                )}
              </div>
            </div>
            <Link
              href="/customer/dashboard"
              className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              My Appointments
            </Link>
          </div>
          {business.description && (
            <p className="text-sm text-slate-600 leading-relaxed">{business.description}</p>
          )}
        </div>

        <BookingAssistantWidget
          businessSlug={business.slug}
          businessName={business.name}
          brandColor={business.brandColor}
        />

        <PublicBookingWizard
          business={{
            name: business.name,
            slug: business.slug,
            industry: business.industry,
            timezone: business.timezone,
            brandColor: business.brandColor,
          }}
          services={wizardServices}
          staff={business.staff}
          initialUser={initialUser}
        />
      </div>
    </div>
  );
}
