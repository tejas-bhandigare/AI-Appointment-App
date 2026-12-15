import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { createFormSchema } from "@/lib/phase3-validation";
import { createForm, listBusinessForms } from "@/services/form.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const forms = await listBusinessForms(user);
    return NextResponse.json({ forms });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = createFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid form data" },
        { status: 400 }
      );
    }
    const form = await createForm(user, parsed.data);
    return NextResponse.json({ form }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
