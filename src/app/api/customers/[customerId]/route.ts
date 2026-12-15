import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import {
  getBusinessCustomerDetail,
  updateCustomerNotes,
} from "@/services/crm.service";

const notesSchema = z.object({ notes: z.string().max(2000) });

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ customerId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { customerId } = await context.params;
    const detail = await getBusinessCustomerDetail(user, customerId);
    return NextResponse.json(detail);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ customerId: string }> }
) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const { customerId } = await context.params;
    const body = await req.json();
    const parsed = notesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid notes" }, { status: 400 });
    }
    const customer = await updateCustomerNotes(user, customerId, parsed.data.notes);
    return NextResponse.json({ customer });
  } catch (err) {
    return handleApiError(err);
  }
}
