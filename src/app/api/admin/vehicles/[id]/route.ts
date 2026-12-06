import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { updateVehicleAdmin } from "@/lib/db";
import type { VehicleStatus } from "@/lib/types";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as {
    status?: VehicleStatus;
    baseDailyRate?: number;
    weekendDailyRate?: number;
    securityDeposit?: number;
    turnaroundBufferMins?: number;
  };

  const vehicle = updateVehicleAdmin(id, body);
  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  return NextResponse.json({ vehicle });
}
