import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { listAuditLogs } from "@/services/audit.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const logs = await listAuditLogs(user);
    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}
