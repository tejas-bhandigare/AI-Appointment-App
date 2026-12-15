import { NextResponse } from "next/server";
import { APPOINTMENT_TEMPLATES } from "@/lib/form-templates";

export async function GET() {
  return NextResponse.json({ templates: APPOINTMENT_TEMPLATES });
}
