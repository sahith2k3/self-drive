import { NextRequest, NextResponse } from "next/server";
import {
  createBookingAtomic,
  findBookingsByLookup,
  getBookingByCode,
  getPlatformSettings,
  getVehicleById,
} from "@/lib/db";
import {
  calculateTripPrice,
  type MileagePlanId,
  type PickupType,
  type PricingPlanType,
  type ProtectionTierId,
} from "@/lib/pricing";
import type { PaymentMode } from "@/lib/types";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const query = searchParams.get("q");

  if (code) {
    const booking = getBookingByCode(code);
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }
    return NextResponse.json({ booking });
  }

  if (query) {
    const bookings = findBookingsByLookup(query);
    return NextResponse.json({ bookings });
  }

  return NextResponse.json({ error: "Provide ?code= or ?q=" }, { status: 400 });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      vehicleId?: string;
      pickupAt?: string;
      returnAt?: string;
      pickupType?: PickupType;
      pickupHubLabel?: string;
      deliveryAddress?: string;
      pricingPlan?: PricingPlanType;
      mileagePlan?: MileagePlanId;
      protectionTier?: ProtectionTierId;
      childSeat?: boolean;
      paymentMode?: PaymentMode;
      paymentMethod?: "UPI" | "Card" | "NetBanking" | "COD Deposit" | "Cash/Offline";
      notes?: string;
      customer?: {
        fullName?: string;
        phone?: string;
        email?: string;
        licenseNumber?: string;
        govtIdType?: "Aadhaar" | "Passport" | "Voter ID";
        licenseImagePath?: string;
        govtIdImagePath?: string;
      };
    };

    if (!body.vehicleId || !body.pickupAt || !body.returnAt || !body.customer) {
      return NextResponse.json({ error: "Missing required booking fields." }, { status: 400 });
    }

    const { fullName, phone, email, licenseNumber } = body.customer;
    if (!fullName?.trim() || !phone?.trim() || !email?.trim() || !licenseNumber?.trim()) {
      return NextResponse.json(
        { error: "Full name, phone, email, and driving license number are required." },
        { status: 400 }
      );
    }

    const vehicle = getVehicleById(body.vehicleId);
    if (!vehicle) {
      return NextResponse.json({ error: "Selected vehicle not found." }, { status: 404 });
    }

    const pickupType: PickupType = body.pickupType === "delivery" ? "delivery" : "hub";
    if (pickupType === "delivery" && !body.deliveryAddress?.trim()) {
      return NextResponse.json(
        { error: "Please provide a doorstep delivery address." },
        { status: 400 }
      );
    }

    const pricingPlan: PricingPlanType = body.pricingPlan ?? "daily";
    const mileagePlan: MileagePlanId = body.mileagePlan ?? "standard_250";
    const protectionTier: ProtectionTierId = body.protectionTier ?? "standard";
    const childSeat = Boolean(body.childSeat);
    const paymentMode: PaymentMode = body.paymentMode === "cod_deposit" ? "cod_deposit" : "online";
    const settings = getPlatformSettings();
    if (paymentMode === "cod_deposit" && !settings.codEnabled) {
      return NextResponse.json(
        { error: "COD pre-booking deposit is currently disabled by Admin." },
        { status: 400 }
      );
    }

    const price = calculateTripPrice({
      hourlyRate: vehicle.hourlyRate,
      baseDailyRate: vehicle.baseDailyRate,
      weekendDailyRate: vehicle.weekendDailyRate,
      outstationDailyRate: vehicle.outstationDailyRate,
      package8hrRate: vehicle.package8hrRate,
      securityDeposit: vehicle.securityDeposit,
      pickupAt: body.pickupAt,
      returnAt: body.returnAt,
      pricingPlan,
      mileagePlan,
      protectionTier,
      pickupType,
      childSeat,
      deliveryFeeOverride: settings.defaultDeliveryFee,
    });

    const result = createBookingAtomic({
      vehicleId: vehicle.id,
      pickupAt: body.pickupAt,
      returnAt: body.returnAt,
      pickupType,
      pickupHubLabel: body.pickupHubLabel,
      deliveryAddress: body.deliveryAddress ?? "",
      pricingPlan,
      mileagePlan,
      protectionTier,
      childSeat,
      rentalAmount: price.rentalTotal,
      depositAmount: price.securityDeposit,
      paymentMode,
      paymentMethod:
        paymentMode === "cod_deposit" ? "COD Deposit" : (body.paymentMethod ?? "UPI"),
      source: "web",
      notes: body.notes ?? "",
      customer: {
        fullName,
        phone,
        email,
        licenseNumber,
        govtIdType: body.customer.govtIdType ?? "Aadhaar",
        licenseImagePath: body.customer.licenseImagePath ?? "",
        govtIdImagePath: body.customer.govtIdImagePath ?? "",
      },
      initialStatus: "pending_approval",
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    return NextResponse.json({ booking: result.booking, price }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid booking request." },
      { status: 400 }
    );
  }
}
