import { notFound } from "next/navigation";
import { getPublicPublishedForm } from "@/services/form.service";
import { PublicFormClient } from "@/components/PublicFormClient";

export default async function PublicFormPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessSlug: string; formSlug: string }>;
  searchParams: Promise<{ serviceId?: string }>;
}) {
  const { businessSlug, formSlug } = await params;
  const { serviceId } = await searchParams;
  const data = await getPublicPublishedForm(businessSlug, formSlug);
  if (!data) notFound();

  return (
    <div className="min-h-screen bg-canvas py-10 px-4">
      <PublicFormClient
        business={data.business}
        form={data.form}
        initialServiceId={serviceId}
      />
    </div>
  );
}
