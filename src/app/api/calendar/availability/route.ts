import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import {
  getScheduleForTenant,
  upsertWeeklySchedule,
} from "@/services/availability.service";

const scheduleSchema = z.object({
  staffId: z.string().nullable().optional(),
  days: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        isAvailable: z.boolean(),
        startTime: z.string().regex(/^\d{2}:\d{2}$/),
        endTime: z.string().regex(/^\d{2}:\d{2}$/),
        breakStart: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
        breakEnd: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
      })
    )
    .min(1)
    .max(7),
});

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const staffId = req.nextUrl.searchParams.get("staffId") || null;
    const schedule = await getScheduleForTenant(user, staffId);
    return NextResponse.json({ schedule });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = scheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid schedule" },
        { status: 400 }
      );
    }
    const schedule = await upsertWeeklySchedule(user, parsed.data);
    return NextResponse.json({ schedule });
  } catch (err) {
    return handleApiError(err);
  }
}
