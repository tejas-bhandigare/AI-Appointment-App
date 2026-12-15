import { NextRequest, NextResponse } from "next/server";
import { getPublicPublishedForm } from "@/services/form.service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ businessSlug: string; formSlug: string }> }
) {
  const { businessSlug, formSlug } = await context.params;
  const data = await getPublicPublishedForm(businessSlug, formSlug);
  if (!data) {
    return NextResponse.json(
      { error: "Published booking form not found" },
      { status: 404 }
    );
  }
  return NextResponse.json(data);
}
