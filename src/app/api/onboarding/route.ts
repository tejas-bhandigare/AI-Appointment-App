import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { onboardingSchema } from "@/lib/validation";
import { getOnboardingState, updateOnboardingState } from "@/services/profile.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const business = await getOnboardingState(user);
    return NextResponse.json({ business });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const body = await req.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid onboarding input" },
        { status: 400 }
      );
    }
    const business = await updateOnboardingState(user, parsed.data);
    return NextResponse.json({ business });
  } catch (err) {
    return handleApiError(err);
  }
}
