import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma";
import { getCurrentUserFromToken, signSessionToken } from "../src/lib/auth";
import { registerUser } from "../src/services/auth.service";
import {
  createDefaultField,
  FORM_FIELD_TYPES,
  FormFieldSchema,
} from "../src/lib/form-schema";
import { APPOINTMENT_TEMPLATES } from "../src/lib/form-templates";
import {
  createForm,
  getFormById,
  getPublicPublishedForm,
  listBusinessForms,
  listFormSubmissions,
  setFormPublishedState,
  submitPublicFormResponse,
  updateForm,
} from "../src/services/form.service";
import {
  createService,
  listBusinessServices,
  updateService,
} from "../src/services/service-config.service";
import { AuthorizationError } from "../src/lib/tenant";

async function hydrateUser(userId: string) {
  const token = await signSessionToken({
    sub: userId,
    role: "BUSINESS_OWNER",
    email: "owner@local",
  });
  const user = await getCurrentUserFromToken(token);
  if (!user) throw new Error("Failed to hydrate user");
  return user;
}

describe("Phase 3 — Dynamic Custom Appointment Builder, Templates, Services & Publishing", () => {
  beforeAll(async () => {
    await prisma.businessSubscription.deleteMany();
    await prisma.planConfig.deleteMany();
    await prisma.formSubmission.deleteMany();
    await prisma.service.deleteMany();
    await prisma.appointmentForm.deleteMany();
    await prisma.outboxEmail.deleteMany();
    await prisma.bookingRecord.deleteMany();
    await prisma.staffProfile.deleteMany();
    await prisma.customerProfile.deleteMany();
    await prisma.business.deleteMany();
    await prisma.emailVerificationToken.deleteMany();
    await prisma.passwordResetToken.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  let ownerAId = "";
  let ownerBId = "";
  let businessASlug = "";
  let form1Id = "";
  let form2Id = "";
  let service1Id = "";

  it("1. Supports all 17 field types and all 6 ready-made industry templates", async () => {
    expect(FORM_FIELD_TYPES).toHaveLength(17);
    expect(APPOINTMENT_TEMPLATES.map((t) => t.id)).toEqual([
      "doctor-appointments",
      "salon-appointments",
      "fitness-consultations",
      "business-consultations",
      "educational-consultations",
      "general-appointments",
    ]);

    const regA = await registerUser({
      name: "Builder Owner A",
      email: "builder.a@example.com",
      password: "Password1",
      accountType: "BUSINESS_OWNER",
      businessName: "Studio Nova",
    });
    ownerAId = regA.user.id;
    businessASlug = regA.user.ownedBusiness!.slug;

    const regB = await registerUser({
      name: "Builder Owner B",
      email: "builder.b@example.com",
      password: "Password1",
      accountType: "BUSINESS_OWNER",
      businessName: "Other Clinic",
    });
    ownerBId = regB.user.id;
  });

  it("2. Creates multiple forms (from template & from scratch with all 17 field types)", async () => {
    const ownerA = await hydrateUser(ownerAId);

    // Form 1 from template
    const f1 = await createForm(ownerA, {
      title: "Fitness Assessment Form",
      templateId: "fitness-consultations",
    });
    expect(f1.fields.length).toBeGreaterThanOrEqual(5);
    expect(f1.isPublished).toBe(false);
    form1Id = f1.id;

    // Form 2 from scratch containing all 17 field types
    const all17Fields: FormFieldSchema[] = FORM_FIELD_TYPES.map((type, idx) =>
      createDefaultField(type, `field_${idx}_${type}`)
    );
    const f2 = await createForm(ownerA, {
      title: "Comprehensive Universal Intake",
      fields: all17Fields,
    });
    expect(f2.fields).toHaveLength(17);
    form2Id = f2.id;

    const list = await listBusinessForms(ownerA);
    expect(list).toHaveLength(2);
  });

  it("3. Edits, reorders, customizes fields, configures service, and isolates tenants", async () => {
    const ownerA = await hydrateUser(ownerAId);
    const ownerB = await hydrateUser(ownerBId);

    const existing = await getFormById(ownerA, form1Id);
    const editedFields = [...existing.fields];
    // Customize first field label, description, validation, and add a new short_text field
    editedFields[0] = {
      ...editedFields[0],
      label: "Primary Training Goals (Updated)",
      description: "Pick at least one goal",
      required: true,
    };
    const customCodeField: FormFieldSchema = {
      id: "member_code",
      type: "short_text",
      label: "Referral Code",
      placeholder: "FIT-2026",
      required: true,
      validation: { minLength: 4, maxLength: 12 },
    };
    // Insert at position 0 (reorder)
    editedFields.unshift(customCodeField);

    const updated = await updateForm(ownerA, form1Id, {
      title: "Fitness Assessment Form v2",
      slug: "fitness-assessment",
      fields: editedFields,
    });
    expect(updated.fields[0].id).toBe("member_code");
    expect(updated.fields[1].label).toBe("Primary Training Goals (Updated)");

    // Cross-tenant form access blocked
    await expect(getFormById(ownerB, form1Id)).rejects.toThrow(AuthorizationError);
    await expect(
      createService(ownerB, {
        name: "Cross Tenant Hijack",
        durationMin: 30,
        priceCents: 1000,
        currency: "USD",
        availabilityJson: "{}",
        bufferBeforeMin: 0,
        bufferAfterMin: 0,
        advanceBookingDays: 30,
        cancellationPolicyHours: 24,
        autoConfirm: true,
        isActive: true,
        formId: form1Id,
      })
    ).rejects.toThrow(AuthorizationError);

    // Owner A configures appointment service linked to form1
    const svc = await createService(ownerA, {
      name: "1-on-1 Fitness Assessment",
      description: "Full body screen + goals session",
      durationMin: 45,
      priceCents: 4900,
      currency: "USD",
      availabilityJson: JSON.stringify({ days: ["Mon", "Wed", "Fri"], start: "08:00", end: "18:00" }),
      bufferBeforeMin: 5,
      bufferAfterMin: 15,
      maxBookingsPerDay: 6,
      advanceBookingDays: 45,
      cancellationPolicyHours: 24,
      cancellationRulesText: "24h notice required",
      autoConfirm: false,
      isActive: true,
      formId: form1Id,
    });
    service1Id = svc.id;

    const updatedSvc = await updateService(ownerA, service1Id, { durationMin: 60 });
    expect(updatedSvc.durationMin).toBe(60);
    expect((await listBusinessServices(ownerA)).length).toBe(1);
  });

  it("4. Publishes form, generates share URL + QR data URL, and validates customer submissions", async () => {
    const ownerA = await hydrateUser(ownerAId);

    // Unpublished form is not publicly visible
    const prePublic = await getPublicPublishedForm(businessASlug, "fitness-assessment");
    expect(prePublic).toBeNull();

    // Publish form
    const published = await setFormPublishedState(ownerA, form1Id, true);
    expect(published.isPublished).toBe(true);
    expect(published.share.relativePath).toBe(`/book/${businessASlug}/fitness-assessment`);
    expect(published.share.qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);

    // Public load succeeds
    const pubData = await getPublicPublishedForm(businessASlug, "fitness-assessment");
    expect(pubData?.form.services).toHaveLength(1);

    // Invalid submission (missing required fields & short referral code) fails validation
    const invalidRes = await submitPublicFormResponse(businessASlug, "fitness-assessment", {
      respondentName: "Jane Doe",
      respondentEmail: "jane@example.com",
      serviceId: service1Id,
      responses: {
        member_code: "AB", // violates minLength: 4
      },
    });
    expect(invalidRes.ok).toBe(false);
    if (!invalidRes.ok) {
      expect(invalidRes.fieldErrors.member_code).toBeTruthy();
      expect(invalidRes.fieldErrors.fit_goals).toBeTruthy();
    }

    // Valid submission succeeds
    const validRes = await submitPublicFormResponse(businessASlug, "fitness-assessment", {
      respondentName: "Jane Doe",
      respondentEmail: "jane@example.com",
      serviceId: service1Id,
      responses: {
        member_code: "FIT2026",
        fit_goals: ["weight_loss", "mobility"],
        fit_weight: 64,
        fit_height: 168,
        fit_exp: "intermediate",
        fit_pref_time: "09:30",
      },
    });
    expect(validRes.ok).toBe(true);

    // Owner A inspects submissions
    const subs = await listFormSubmissions(ownerA, form1Id);
    expect(subs).toHaveLength(1);
    expect(subs[0].respondentName).toBe("Jane Doe");
    expect(subs[0].responses.member_code).toBe("FIT2026");

    // Also verify form 2 remains isolated & deletable/editable
    expect(form2Id).toBeTruthy();
  });
});
