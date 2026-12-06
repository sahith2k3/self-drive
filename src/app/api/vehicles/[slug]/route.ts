import { NextRequest, NextResponse } from "next/server";
import { checkVehicleAvailability, getVehicleBusyWindows, getVehicleBySlug } from "@/lib/db";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const vehicle = getVehicleBySlug(slug);
  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const pickupAt = searchParams.get("pickupAt");
  const returnAt = searchParams.get("returnAt");

  const busyWindows = getVehicleBusyWindows(vehicle.id);
  const availability =
    pickupAt && returnAt ? checkVehicleAvailability(vehicle.id, pickupAt, returnAt) : null;

  return NextResponse.json({ vehicle, busyWindows, availability });
}
