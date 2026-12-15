import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import {
  getAutomationSettings,
  runAutomationSweep,
  updateAutomationSettings,
} from "@/services/ai.service";

const putSchema = z.object({
  smartRemindersEnabled: z.boolean().optional(),
  reminderHoursBefore: z.number().int().min(1).max(168).optional(),
  autoFollowUpEnabled: z.boolean().optional(),
  followUpDelayHours: z.number().int().min(1).max(168).optional(),
  reengagementEnabled: z.boolean().optional(),
  reengagementDaysInactive: z.number().int().min(7).max(365).optional(),
  suggestedSlotsEnabled: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const data = await getAutomationSettings(user);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = putSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid automation config" }, { status: 400 });
    }
    const rule = await updateAutomationSettings(user, parsed.data);
    return NextResponse.json({ rule });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const result = await runAutomationSweep(user);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
