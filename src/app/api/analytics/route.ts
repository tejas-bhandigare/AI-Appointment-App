import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { getBusinessAnalytics } from "@/services/ai.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const analytics = await getBusinessAnalytics(user);
    return NextResponse.json(analytics);
  } catch (err) {
    return handleApiError(err);
  }
}
