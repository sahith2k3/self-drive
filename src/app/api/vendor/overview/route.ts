import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedVendorId } from "@/lib/auth";
import {
  approveTripStart,
  completeTripEndSettlement,
  createVehicleListing,
  getBookingById,
  getMasterData,
  getVehicleById,
  getVendorById,
  listAllBookings,
  listVehicles,
  updateBookingStatusAdmin,
  updateVehicleAdmin,
} from "@/lib/db";
import type { Vehicle, VehicleCategory, VehicleStatus } from "@/lib/types";

export async function GET() {
  const vendorId = await getAuthenticatedVendorId();
  if (!vendorId) {
    return NextResponse.json({ error: "Vendor authentication required" }, { status: 401 });
  }

  const vendor = getVendorById(vendorId);
  if (!vendor) {
    return NextResponse.json({ error: "Vendor not found" }, { status: 404 });
  }

  const vehicles = listVehicles({ includeUnapproved: true, vendorId });
  const bookings = listAllBookings(vendorId);

  const completedBookings = bookings.filter((b) => b.status === "completed");
  const grossEarnings = completedBookings.reduce((s, b) => s + b.rentalAmount + b.extraKmCharge + b.lateFeeCharge + b.damageCharge, 0);
  const adminCommission = completedBookings.reduce((s, b) => s + b.adminCommissionAmount, 0);
  const netPayable = completedBookings.reduce((s, b) => s + b.vendorPayableAmount, 0);
  const settledAmount = completedBookings
    .filter((b) => b.settlementStatus === "settled")
    .reduce((s, b) => s + b.vendorPayableAmount, 0);

  return NextResponse.json({
    vendor,
    vehicles,
    bookings,
    masterData: getMasterData(),
    earnings: {
      completedTrips: completedBookings.length,
      grossEarnings,
      adminCommission,
      netPayable,
      settledAmount,
      pendingAmount: Math.max(0, netPayable - settledAmount),
    },
  });
}

export async function POST(req: NextRequest) {
  const vendorId = await getAuthenticatedVendorId();
  if (!vendorId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const vendor = getVendorById(vendorId);
  if (!vendor || vendor.kycStatus !== "verified") {
    return NextResponse.json(
      { error: "Your vendor KYC must be approved by Admin before adding cars." },
      { status: 403 }
    );
  }

  const body = (await req.json()) as {
    city?: string;
    brand?: string;
    makeModel?: string;
    trim?: string;
    year?: number;
    color?: string;
    licensePlate?: string;
    category?: VehicleCategory;
    transmission?: Vehicle["transmission"];
    fuelType?: Vehicle["fuelType"];
    seats?: number;
    hourlyRate?: number;
    baseDailyRate?: number;
    weekendDailyRate?: number;
    outstationDailyRate?: number;
    package8hrRate?: number;
    kmLimitDaily?: number;
    extraKmRate?: number;
    securityDeposit?: number;
    rcBookPath?: string;
    insurancePath?: string;
    pucPath?: string;
    imageUrl?: string;
  };

  if (!body.makeModel || !body.licensePlate || !body.baseDailyRate) {
    return NextResponse.json(
      { error: "Model, license plate, and daily rate are required." },
      { status: 400 }
    );
  }

  const created = createVehicleListing({
    vendorId,
    city: body.city || vendor.city,
    brand: body.brand || body.makeModel.split(" ")[0],
    makeModel: body.makeModel,
    trim: body.trim || "Automatic",
    year: Number(body.year || 2025),
    color: body.color || "Pearl White",
    licensePlate: body.licensePlate,
    category: body.category || "SUV",
    transmission: body.transmission || "Automatic",
    fuelType: body.fuelType || "Petrol",
    seats: Number(body.seats || 5),
    hourlyRate: Number(body.hourlyRate || Math.round(Number(body.baseDailyRate) / 8)),
    baseDailyRate: Number(body.baseDailyRate),
    weekendDailyRate: Number(body.weekendDailyRate || Math.round(Number(body.baseDailyRate) * 1.15)),
    outstationDailyRate: Number(body.outstationDailyRate || Math.round(Number(body.baseDailyRate) * 1.15)),
    package8hrRate: Number(body.package8hrRate || Math.round(Number(body.baseDailyRate) * 0.65)),
    kmLimitDaily: Number(body.kmLimitDaily || 250),
    extraKmRate: Number(body.extraKmRate || 12),
    securityDeposit: Number(body.securityDeposit || 7500),
    rcBookPath: body.rcBookPath,
    insurancePath: body.insurancePath,
    pucPath: body.pucPath,
    imageUrl: body.imageUrl,
    approvalStatus: "pending",
  });

  if (!created.ok) {
    return NextResponse.json({ error: created.error }, { status: 409 });
  }
  return NextResponse.json({ vehicle: created.vehicle }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const vendorId = await getAuthenticatedVendorId();
  if (!vendorId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    action?: "toggle_car" | "approve_booking" | "reject_booking" | "approve_start" | "complete_end";
    vehicleId?: string;
    status?: VehicleStatus;
    bookingId?: string;
    startOdometerKm?: number;
    endOdometerKm?: number;
    damageCharge?: number;
    notes?: string;
  };

  if (body.action === "toggle_car" && body.vehicleId) {
    const veh = getVehicleById(body.vehicleId);
    if (!veh || veh.vendorId !== vendorId) {
      return NextResponse.json({ error: "Vehicle not found in your fleet" }, { status: 404 });
    }
    const updated = updateVehicleAdmin(veh.id, {
      status: body.status || (veh.status === "active" ? "maintenance" : "active"),
    });
    return NextResponse.json({ vehicle: updated });
  }

  if (body.bookingId) {
    const b = getBookingById(body.bookingId);
    if (!b || b.vendorId !== vendorId) {
      return NextResponse.json({ error: "Booking not found for your fleet" }, { status: 404 });
    }

    if (body.action === "approve_booking") {
      return NextResponse.json({ booking: updateBookingStatusAdmin(b.id, "approve") });
    }
    if (body.action === "reject_booking") {
      return NextResponse.json({ booking: updateBookingStatusAdmin(b.id, "reject") });
    }
    if (body.action === "approve_start") {
      const res = approveTripStart(b.id, body.startOdometerKm);
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
      return NextResponse.json({ booking: res.booking });
    }
    if (body.action === "complete_end") {
      const res = completeTripEndSettlement({
        bookingId: b.id,
        endOdometerKm: Number(body.endOdometerKm || b.startOdometerKm + 120),
        damageCharge: Number(body.damageCharge || 0),
        notes: body.notes,
      });
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
      return NextResponse.json({ booking: res.booking });
    }
  }

  return NextResponse.json({ error: "Invalid vendor action" }, { status: 400 });
}
