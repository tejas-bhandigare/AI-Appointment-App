import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { listBusinessCustomers } from "@/services/crm.service";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const search = req.nextUrl.searchParams.get("search") || undefined;
    const repeatOnly = req.nextUrl.searchParams.get("repeat") === "true";
    const customers = await listBusinessCustomers(user, search, repeatOnly);
    return NextResponse.json({ customers });
  } catch (err) {
    return handleApiError(err);
  }
}
