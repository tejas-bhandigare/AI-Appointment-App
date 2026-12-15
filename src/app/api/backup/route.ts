import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleApiError, requireAuthenticated } from "@/lib/tenant";
import { exportTenantBackup } from "@/services/backup.service";

export async function GET() {
  try {
    const user = await getSessionUser();
    requireAuthenticated(user);
    const backup = await exportTenantBackup(user);
    return NextResponse.json(backup);
  } catch (err) {
    return handleApiError(err);
  }
}
