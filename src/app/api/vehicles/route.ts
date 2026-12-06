import { NextRequest, NextResponse } from "next/server";
import { checkVehicleAvailability, listVehicles } from "@/lib/db";
import { calculateTripPrice, type PriceBreakdown } from "@/lib/pricing";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const pickupAt = searchParams.get("pickupAt");
  const returnAt = searchParams.get("returnAt");

  const vehicles = listVehicles();
  const availability: Record<string, { available: boolean; reason?: string }> = {};
  const pricing: Record<string, PriceBreakdown> = {};

  if (pickupAt && returnAt) {
    for (const v of vehicles) {
      const check = checkVehicleAvailability(v.id, pickupAt, returnAt);
      availability[v.id] = { available: check.available, reason: check.conflictReason };
      pricing[v.id] = calculateTripPrice({
        baseDailyRate: v.baseDailyRate,
        weekendDailyRate: v.weekendDailyRate,
        securityDeposit: v.securityDeposit,
        pickupAt,
        returnAt,
        mileagePlan: "standard_250",
        protectionTier: "standard",
        pickupType: "hub",
        childSeat: false,
      });
    }
  }

  return NextResponse.json({ vehicles, availability, pricing });
}
