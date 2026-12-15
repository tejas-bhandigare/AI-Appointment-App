import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { updateFormSchema } from "@/lib/phase3-validation";
import { deleteForm, getFormById, updateForm } from "@/services/form.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ formId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { formId } = await context.params;
    const form = await getFormById(user, formId);
    return NextResponse.json({ form });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ formId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { formId } = await context.params;
    const body = await req.json();
    const parsed = updateFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid form schema update" },
        { status: 400 }
      );
    }
    const form = await updateForm(user, formId, parsed.data);
    return NextResponse.json({ form });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ formId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { formId } = await context.params;
    const result = await deleteForm(user, formId);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
