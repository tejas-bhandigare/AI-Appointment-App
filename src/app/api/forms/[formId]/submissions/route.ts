import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { listFormSubmissions } from "@/services/form.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ formId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { formId } = await context.params;
    const submissions = await listFormSubmissions(user, formId);
    return NextResponse.json({ submissions });
  } catch (err) {
    return handleApiError(err);
  }
}
