import { NextRequest, NextResponse } from "next/server";
import {
  checkVehicleAvailability,
  getMasterData,
  getPlatformSettings,
  listVehicles,
} from "@/lib/db";
import { calculateTripPrice, type PriceBreakdown, type PricingPlanType } from "@/lib/pricing";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const pickupAt = searchParams.get("pickupAt");
  const returnAt = searchParams.get("returnAt");
  const pricingPlan = (searchParams.get("pricingPlan") as PricingPlanType) || "daily";

  const vehicles = listVehicles();
  const settings = getPlatformSettings();
  const availability: Record<string, { available: boolean; reason?: string }> = {};
  const pricing: Record<string, PriceBreakdown> = {};

  if (pickupAt && returnAt) {
    for (const v of vehicles) {
      const check = checkVehicleAvailability(v.id, pickupAt, returnAt);
      availability[v.id] = { available: check.available, reason: check.conflictReason };
      pricing[v.id] = calculateTripPrice({
        hourlyRate: v.hourlyRate,
        baseDailyRate: v.baseDailyRate,
        weekendDailyRate: v.weekendDailyRate,
        outstationDailyRate: v.outstationDailyRate,
        package8hrRate: v.package8hrRate,
        securityDeposit: v.securityDeposit,
        pickupAt,
        returnAt,
        pricingPlan,
        mileagePlan: "standard_250",
        protectionTier: "standard",
        pickupType: "hub",
        childSeat: false,
        deliveryFeeOverride: settings.defaultDeliveryFee,
      });
    }
  }

  return NextResponse.json({
    vehicles,
    availability,
    pricing,
    masterData: getMasterData(),
    settings,
  });
}
