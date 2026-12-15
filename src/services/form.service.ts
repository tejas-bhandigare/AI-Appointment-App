import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { AuthenticatedUser } from "@/lib/auth";
import {
  FormFieldSchema,
  parseSchemaJson,
  validateFormResponses,
} from "@/lib/form-schema";
import { APPOINTMENT_TEMPLATES } from "@/lib/form-templates";
import {
  assertSameBusiness,
  AuthorizationError,
  requireRoles,
  resolveTenantContext,
} from "@/lib/tenant";
import { assertWithinPlanLimit } from "./subscription.service";
import { recordAuditLog } from "./audit.service";

const APP_URL = process.env.APP_URL || "http://localhost:3000";

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "appointment-form"
  );
}

async function generateUniqueFormSlug(businessId: string, base: string): Promise<string> {
  const clean = slugify(base);
  let candidate = clean;
  let counter = 1;
  while (
    await prisma.appointmentForm.findUnique({
      where: { businessId_slug: { businessId, slug: candidate } },
    })
  ) {
    candidate = `${clean}-${counter++}`;
  }
  return candidate;
}

export async function buildFormShareMetadata(businessSlug: string, formSlug: string) {
  const relativePath = `/book/${businessSlug}/${formSlug}`;
  const shareUrl = `${APP_URL}${relativePath}`;
  const qrDataUrl = await QRCode.toDataURL(shareUrl, {
    width: 240,
    margin: 2,
    color: { dark: "#0F172A", light: "#FFFFFF" },
  });
  return { relativePath, shareUrl, qrDataUrl };
}

export async function listBusinessForms(user: AuthenticatedUser) {
  const tenant = resolveTenantContext(user);
  const forms = await prisma.appointmentForm.findMany({
    where: { businessId: tenant.businessId },
    include: {
      business: { select: { slug: true, name: true } },
      _count: { select: { services: true, submissions: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return forms.map((f) => ({
    ...f,
    fields: parseSchemaJson(f.schemaJson),
    sharePath: `/book/${f.business.slug}/${f.slug}`,
  }));
}

export async function createForm(
  user: AuthenticatedUser,
  input: {
    title: string;
    description?: string | null;
    slug?: string;
    templateId?: string | null;
    fields?: FormFieldSchema[];
  }
) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);
  await assertWithinPlanLimit(tenant.businessId, "FORMS");

  let fields: FormFieldSchema[] = input.fields ?? [];
  let templateName: string | null = null;

  if (input.templateId) {
    const tpl = APPOINTMENT_TEMPLATES.find((t) => t.id === input.templateId);
    if (!tpl) {
      throw new AuthorizationError("Selected template does not exist", 404);
    }
    fields = tpl.fields.map((f) => ({ ...f }));
    templateName = tpl.name;
  }

  const slug = input.slug
    ? await generateUniqueFormSlug(tenant.businessId, input.slug)
    : await generateUniqueFormSlug(tenant.businessId, input.title);

  const created = await prisma.appointmentForm.create({
    data: {
      businessId: tenant.businessId,
      title: input.title,
      description: input.description || null,
      slug,
      industryTemplate: templateName,
      schemaJson: JSON.stringify(fields),
      version: 1,
      isPublished: false,
    },
    include: {
      business: { select: { slug: true, name: true } },
      _count: { select: { services: true, submissions: true } },
    },
  });

  return {
    ...created,
    fields,
    sharePath: `/book/${created.business.slug}/${created.slug}`,
  };
}

export async function getFormById(user: AuthenticatedUser, formId: string) {
  const tenant = resolveTenantContext(user);
  const form = await prisma.appointmentForm.findUnique({
    where: { id: formId },
    include: {
      business: { select: { slug: true, name: true, brandColor: true } },
      services: { select: { id: true, name: true, durationMin: true, priceCents: true } },
      _count: { select: { submissions: true } },
    },
  });
  if (!form) throw new AuthorizationError("Form not found", 404);
  assertSameBusiness(tenant, form.businessId);

  const share = await buildFormShareMetadata(form.business.slug, form.slug);

  return {
    ...form,
    fields: parseSchemaJson(form.schemaJson),
    share,
  };
}

export async function updateForm(
  user: AuthenticatedUser,
  formId: string,
  input: {
    title?: string;
    description?: string | null;
    slug?: string;
    fields?: FormFieldSchema[];
  }
) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);

  const existing = await prisma.appointmentForm.findUnique({
    where: { id: formId },
    include: { business: { select: { slug: true } } },
  });
  if (!existing) throw new AuthorizationError("Form not found", 404);
  assertSameBusiness(tenant, existing.businessId);

  let nextSlug = existing.slug;
  if (input.slug && input.slug !== existing.slug) {
    const conflict = await prisma.appointmentForm.findUnique({
      where: {
        businessId_slug: { businessId: tenant.businessId, slug: input.slug },
      },
    });
    if (conflict) {
      throw new AuthorizationError("Another form in your business already uses this slug", 409);
    }
    nextSlug = input.slug;
  }

  const updated = await prisma.appointmentForm.update({
    where: { id: existing.id },
    data: {
      title: input.title ?? existing.title,
      description: input.description !== undefined ? input.description : existing.description,
      slug: nextSlug,
      schemaJson: input.fields ? JSON.stringify(input.fields) : existing.schemaJson,
    },
    include: {
      business: { select: { slug: true, name: true } },
      _count: { select: { services: true, submissions: true } },
    },
  });

  const share = await buildFormShareMetadata(updated.business.slug, updated.slug);
  return {
    ...updated,
    fields: parseSchemaJson(updated.schemaJson),
    share,
  };
}

export async function setFormPublishedState(
  user: AuthenticatedUser,
  formId: string,
  publish: boolean
) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);

  const existing = await prisma.appointmentForm.findUnique({
    where: { id: formId },
    include: { business: { select: { slug: true } } },
  });
  if (!existing) throw new AuthorizationError("Form not found", 404);
  assertSameBusiness(tenant, existing.businessId);

  const fields = parseSchemaJson(existing.schemaJson);
  if (publish && fields.length === 0) {
    throw new AuthorizationError("Add at least one field before publishing this form", 400);
  }

  const updated = await prisma.appointmentForm.update({
    where: { id: existing.id },
    data: {
      isPublished: publish,
      publishedAt: publish ? new Date() : existing.publishedAt,
      version: publish && existing.publishedAt ? existing.version + 1 : existing.version,
    },
    include: {
      business: { select: { slug: true, name: true } },
    },
  });

  const share = await buildFormShareMetadata(updated.business.slug, updated.slug);
  await recordAuditLog({
    businessId: tenant.businessId,
    actorUserId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    action: publish ? "FORM_PUBLISHED" : "FORM_UNPUBLISHED",
    resourceType: "AppointmentForm",
    resourceId: updated.id,
    details: { slug: updated.slug, version: updated.version },
  });
  return {
    ...updated,
    fields,
    share,
  };
}

export async function deleteForm(user: AuthenticatedUser, formId: string) {
  requireRoles(user, ["BUSINESS_OWNER"]);
  const tenant = resolveTenantContext(user);
  const existing = await prisma.appointmentForm.findUnique({ where: { id: formId } });
  if (!existing) throw new AuthorizationError("Form not found", 404);
  assertSameBusiness(tenant, existing.businessId);

  await prisma.appointmentForm.delete({ where: { id: existing.id } });
  return { deleted: true };
}

export async function getPublicBusinessLanding(businessSlug: string) {
  const business = await prisma.business.findUnique({
    where: { slug: businessSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      industry: true,
      timezone: true,
      currency: true,
      description: true,
      address: true,
      phone: true,
      contactEmail: true,
      brandColor: true,
      status: true,
      services: {
        where: { isActive: true },
        include: {
          form: { select: { id: true, slug: true, title: true, isPublished: true } },
        },
        orderBy: { createdAt: "asc" },
      },
      forms: {
        where: { isPublished: true },
        select: {
          id: true,
          title: true,
          description: true,
          slug: true,
          version: true,
        },
        orderBy: { publishedAt: "desc" },
      },
    },
  });

  if (!business || business.status === "SUSPENDED") {
    return null;
  }
  return business;
}

export async function getPublicPublishedForm(businessSlug: string, formSlug: string) {
  const business = await prisma.business.findUnique({
    where: { slug: businessSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      industry: true,
      timezone: true,
      currency: true,
      description: true,
      address: true,
      brandColor: true,
      status: true,
    },
  });
  if (!business || business.status === "SUSPENDED") return null;

  const form = await prisma.appointmentForm.findUnique({
    where: { businessId_slug: { businessId: business.id, slug: formSlug } },
    include: {
      services: {
        where: { isActive: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!form || !form.isPublished) return null;

  return {
    business,
    form: {
      id: form.id,
      title: form.title,
      description: form.description,
      slug: form.slug,
      version: form.version,
      fields: parseSchemaJson(form.schemaJson),
      services: form.services,
    },
  };
}

export async function submitPublicFormResponse(
  businessSlug: string,
  formSlug: string,
  input: {
    respondentName: string;
    respondentEmail: string;
    serviceId?: string | null;
    responses: Record<string, unknown>;
    uploadedFiles?: Array<{
      fieldId: string;
      name: string;
      url: string;
      mimeType: string;
      sizeBytes: number;
    }>;
  },
  customerUserId?: string | null
) {
  const loaded = await getPublicPublishedForm(businessSlug, formSlug);
  if (!loaded) {
    throw new AuthorizationError("Published booking form not found", 404);
  }

  const fieldErrors = validateFormResponses(loaded.form.fields, input.responses);
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false as const, fieldErrors };
  }

  if (input.serviceId) {
    const validService = loaded.form.services.find((s) => s.id === input.serviceId);
    if (!validService) {
      throw new AuthorizationError("Selected service is not linked to this form", 400);
    }
  }

  const submission = await prisma.formSubmission.create({
    data: {
      businessId: loaded.business.id,
      formId: loaded.form.id,
      serviceId: input.serviceId || null,
      customerId: customerUserId || null,
      formVersion: loaded.form.version,
      respondentName: input.respondentName,
      respondentEmail: input.respondentEmail,
      responsesJson: JSON.stringify(input.responses),
      uploadedFilesJson: JSON.stringify(input.uploadedFiles || []),
    },
  });

  return { ok: true as const, submission };
}

export async function listFormSubmissions(user: AuthenticatedUser, formId: string) {
  const tenant = resolveTenantContext(user);
  const form = await prisma.appointmentForm.findUnique({ where: { id: formId } });
  if (!form) throw new AuthorizationError("Form not found", 404);
  assertSameBusiness(tenant, form.businessId);

  const submissions = await prisma.formSubmission.findMany({
    where: { businessId: tenant.businessId, formId: form.id },
    include: {
      service: { select: { name: true, durationMin: true, priceCents: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return submissions.map((s) => ({
    ...s,
    respondentEmail: tenant.permissions.canViewCustomerContact
      ? s.respondentEmail
      : "Masked by owner",
    responses: JSON.parse(s.responsesJson) as Record<string, unknown>,
    uploadedFiles: JSON.parse(s.uploadedFilesJson) as Array<{
      fieldId: string;
      name: string;
      url: string;
      mimeType: string;
      sizeBytes: number;
    }>,
  }));
}
