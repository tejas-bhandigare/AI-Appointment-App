import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { queryBusinessInsights } from "@/services/ai.service";

const schema = z.object({
  question: z.string().trim().min(2).max(500),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a question" }, { status: 400 });
    }
    const result = await queryBusinessInsights(user, parsed.data.question);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
