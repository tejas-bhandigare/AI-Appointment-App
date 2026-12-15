import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { getAIRecommendations } from "@/services/ai.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const data = await getAIRecommendations(user);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}
