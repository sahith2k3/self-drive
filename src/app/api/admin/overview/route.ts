import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  createBookingAtomic,
  listAllBookings,
  listBlockedSlots,
  listVehicles,
} from "@/lib/db";
import { calculateTripPrice } from "@/lib/pricing";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    vehicles: listVehicles(),
    bookings: listAllBookings(),
    blockedSlots: listBlockedSlots(),
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    vehicleId?: string;
    pickupAt?: string;
    returnAt?: string;
    fullName?: string;
    phone?: string;
    email?: string;
    licenseNumber?: string;
    notes?: string;
  };

  if (!body.vehicleId || !body.pickupAt || !body.returnAt || !body.fullName || !body.phone) {
    return NextResponse.json({ error: "Missing manual booking fields" }, { status: 400 });
  }

  const vehicle = listVehicles().find((v) => v.id === body.vehicleId);
  if (!vehicle) {
    return NextResponse.json({ error: "Vehicle not found" }, { status: 404 });
  }

  const price = calculateTripPrice({
    baseDailyRate: vehicle.baseDailyRate,
    weekendDailyRate: vehicle.weekendDailyRate,
    securityDeposit: vehicle.securityDeposit,
    pickupAt: body.pickupAt,
    returnAt: body.returnAt,
    mileagePlan: "standard_250",
    protectionTier: "standard",
    pickupType: "hub",
    childSeat: false,
  });

  const res = createBookingAtomic({
    vehicleId: vehicle.id,
    pickupAt: body.pickupAt,
    returnAt: body.returnAt,
    pickupType: "hub",
    deliveryAddress: "",
    mileagePlan: "standard_250",
    protectionTier: "standard",
    childSeat: false,
    rentalAmount: price.rentalTotal,
    depositAmount: price.securityDeposit,
    paymentMethod: "Cash/Offline",
    source: "admin_manual",
    notes: body.notes ?? "Logged manually by owner",
    customer: {
      fullName: body.fullName,
      phone: body.phone,
      email: body.email || "walkin@koradrive.in",
      licenseNumber: body.licenseNumber || "VERIFIED-OFFLINE",
      govtIdType: "Aadhaar",
      licenseImagePath: "",
      govtIdImagePath: "",
    },
    initialStatus: "confirmed",
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 409 });
  }

  return NextResponse.json({ booking: res.booking }, { status: 201 });
}
