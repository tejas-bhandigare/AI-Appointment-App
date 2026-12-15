import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { generateAIFormDraft } from "@/services/ai.service";

const schema = z.object({
  prompt: z.string().trim().min(8, "Please describe your form requirements (min 8 chars)").max(1500),
  saveAsDraft: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid AI prompt" },
        { status: 400 }
      );
    }
    const result = await generateAIFormDraft(user, parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
