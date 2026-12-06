import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { addInspectionLog, updateBookingStatusAdmin } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as {
    action?: "approve" | "reject" | "pickup" | "complete" | "cancel";
  };

  if (!body.action) {
    return NextResponse.json({ error: "Action is required" }, { status: 400 });
  }

  const updated = updateBookingStatusAdmin(id, body.action);
  if (!updated) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  return NextResponse.json({ booking: updated });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as {
    stage?: "pickup" | "return";
    odometerKm?: number;
    fuelPercent?: number;
    damageNotes?: string;
  };

  if (!body.stage || body.odometerKm === undefined || body.fuelPercent === undefined) {
    return NextResponse.json({ error: "Missing inspection fields" }, { status: 400 });
  }

  const inspection = addInspectionLog({
    bookingId: id,
    stage: body.stage,
    odometerKm: Number(body.odometerKm),
    fuelPercent: Number(body.fuelPercent),
    damageNotes: body.damageNotes ?? "",
  });

  return NextResponse.json({ inspection }, { status: 201 });
}
