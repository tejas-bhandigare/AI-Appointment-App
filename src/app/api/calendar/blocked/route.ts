import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import {
  createBlockedTime,
  deleteBlockedTime,
  listBlockedTimes,
} from "@/services/availability.service";

const blockedSchema = z.object({
  staffId: z.string().nullable().optional(),
  title: z.string().trim().min(2).max(120),
  kind: z.enum(["HOLIDAY", "BLOCKED_DATE", "TIME_OFF"]).default("BLOCKED_DATE"),
  startUtc: z.string().min(10),
  endUtc: z.string().min(10),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const blockedTimes = await listBlockedTimes(user);
    return NextResponse.json({ blockedTimes });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = blockedSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid blocked time" },
        { status: 400 }
      );
    }
    const blocked = await createBlockedTime(user, parsed.data);
    return NextResponse.json({ blocked }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing blocked id" }, { status: 400 });
    }
    const result = await deleteBlockedTime(user, id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
