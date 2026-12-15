import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/tenant";
import { queryBookingAssistant } from "@/services/ai.service";

const schema = z.object({
  businessSlug: z.string().min(1),
  question: z.string().trim().min(2).max(500),
  customerTimezone: z.string().optional(),
  dateStr: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid question" },
        { status: 400 }
      );
    }
    const ip = req.headers.get("x-forwarded-for") || "local-client";
    const result = await queryBookingAssistant({
      ...parsed.data,
      rateKey: ip,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
