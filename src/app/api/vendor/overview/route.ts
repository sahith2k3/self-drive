import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedVendorId } from "@/lib/auth";
import {
  approveTripStart,
  completeTripEndSettlement,
  createBlockedSlot,
  createVehicleListing,
  deleteBlockedSlot,
  deleteOrRetireVehicle,
  getBookingById,
  getMasterData,
  getPlatformSettings,
  getVehicleById,
  getVendorById,
  listAllBookings,
  listBlockedSlots,
  listVehicles,
  updateBookingStatusAdmin,
  updateVehicleAdmin,
} from "@/lib/db";
import type { BlockedSlot, Vehicle, VehicleCategory, VehicleStatus } from "@/lib/types";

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
  const vehicleIds = new Set(vehicles.map((v) => v.id));
  const bookings = listAllBookings(vendorId);
  const blockedSlots = listBlockedSlots().filter((b) => vehicleIds.has(b.vehicleId));

  const completedBookings = bookings.filter((b) => b.status === "completed");
  const grossEarnings = completedBookings.reduce(
    (s, b) =>
      s + b.rentalAmount + b.extraKmCharge + b.lateFeeCharge + b.damageCharge + b.finesCharge + b.fuelDiffCharge,
    0
  );
  const adminCommission = completedBookings.reduce((s, b) => s + b.adminCommissionAmount, 0);
  const netPayable = completedBookings.reduce((s, b) => s + b.vendorPayableAmount, 0);
  const settledAmount = completedBookings
    .filter((b) => b.settlementStatus === "settled")
    .reduce((s, b) => s + b.vendorPayableAmount, 0);

  return NextResponse.json({
    vendor,
    vehicles,
    bookings,
    blockedSlots,
    masterData: getMasterData(),
    settings: getPlatformSettings(),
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
    interiorImageUrl?: string;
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
    outstationDailyRate: Number(
      body.outstationDailyRate || Math.round(Number(body.baseDailyRate) * 1.15)
    ),
    package8hrRate: Number(body.package8hrRate || Math.round(Number(body.baseDailyRate) * 0.65)),
    kmLimitDaily: Number(body.kmLimitDaily || 250),
    extraKmRate: Number(body.extraKmRate || 12),
    securityDeposit: Number(body.securityDeposit || 7500),
    rcBookPath: body.rcBookPath,
    insurancePath: body.insurancePath,
    pucPath: body.pucPath,
    imageUrl: body.imageUrl,
    interiorImageUrl: body.interiorImageUrl,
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
  const vendor = getVendorById(vendorId);

  const body = (await req.json()) as {
    action?:
      | "toggle_car"
      | "edit_car"
      | "delete_car"
      | "block_dates"
      | "unblock_dates"
      | "approve_booking"
      | "reject_booking"
      | "approve_start"
      | "complete_end";
    vehicleId?: string;
    status?: VehicleStatus;
    carUpdates?: {
      makeModel?: string;
      trim?: string;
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
      interiorImageUrl?: string;
    };
    blockId?: string;
    startAt?: string;
    endAt?: string;
    reason?: BlockedSlot["reason"];
    notes?: string;
    bookingId?: string;
    startOdometerKm?: number;
    endOdometerKm?: number;
    startFuelPercent?: number;
    endFuelPercent?: number;
    damageCharge?: number;
    finesCharge?: number;
  };

  if (body.vehicleId && (body.action === "toggle_car" || body.action === "edit_car" || body.action === "delete_car" || body.action === "block_dates")) {
    const veh = getVehicleById(body.vehicleId);
    if (!veh || veh.vendorId !== vendorId) {
      return NextResponse.json({ error: "Vehicle not found in your fleet" }, { status: 404 });
    }

    if (body.action === "toggle_car") {
      const updated = updateVehicleAdmin(veh.id, {
        status: body.status || (veh.status === "active" ? "maintenance" : "active"),
      });
      return NextResponse.json({ vehicle: updated });
    }

    if (body.action === "edit_car") {
      if (vendor && !vendor.canManagePricing) {
        return NextResponse.json(
          { error: "Admin has locked pricing edits for this vendor account." },
          { status: 403 }
        );
      }
      const updated = updateVehicleAdmin(veh.id, body.carUpdates || {});
      return NextResponse.json({ vehicle: updated });
    }

    if (body.action === "delete_car") {
      const res = deleteOrRetireVehicle(veh.id);
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 409 });
      return NextResponse.json({ deleted: true, mode: res.mode });
    }

    if (body.action === "block_dates") {
      if (!body.startAt || !body.endAt) {
        return NextResponse.json({ error: "Start and end dates required" }, { status: 400 });
      }
      const res = createBlockedSlot({
        vehicleId: veh.id,
        startAt: body.startAt,
        endAt: body.endAt,
        reason: body.reason || "maintenance",
        notes: body.notes,
      });
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 409 });
      return NextResponse.json({ slot: res.slot });
    }
  }

  if (body.action === "unblock_dates" && body.blockId) {
    const vendorVehIds = new Set(
      listVehicles({ includeUnapproved: true, vendorId }).map((v) => v.id)
    );
    const target = listBlockedSlots().find((s) => s.id === body.blockId);
    if (!target || !vendorVehIds.has(target.vehicleId)) {
      return NextResponse.json({ error: "Block not found in your fleet" }, { status: 404 });
    }
    deleteBlockedSlot(body.blockId);
    return NextResponse.json({ unblocked: true });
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
      const res = approveTripStart(b.id, body.startOdometerKm, false);
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
      return NextResponse.json({ booking: res.booking });
    }
    if (body.action === "complete_end") {
      const res = completeTripEndSettlement({
        bookingId: b.id,
        endOdometerKm: Number(body.endOdometerKm || b.startOdometerKm + 120),
        startFuelPercent: body.startFuelPercent ?? 100,
        endFuelPercent: body.endFuelPercent ?? 100,
        damageCharge: Number(body.damageCharge || 0),
        finesCharge: Number(body.finesCharge || 0),
        notes: body.notes,
      });
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
      return NextResponse.json({ booking: res.booking });
    }
  }

  return NextResponse.json({ error: "Invalid vendor action" }, { status: 400 });
}
