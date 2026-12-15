import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { setFormPublishedState } from "@/services/form.service";

const schema = z.object({ publish: z.boolean() });

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ formId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { formId } = await context.params;
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid publish payload" }, { status: 400 });
    }
    const form = await setFormPublishedState(user, formId, parsed.data.publish);
    return NextResponse.json({ form });
  } catch (err) {
    return handleApiError(err);
  }
}
