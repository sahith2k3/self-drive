import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  addMasterItem,
  adjustBookingExtraCharges,
  approveTripStart,
  completeTripEndSettlement,
  createVehicleListing,
  deleteOrRetireVehicle,
  markCodCollected,
  removeMasterItem,
  settleVendorBooking,
  updateCustomerAdmin,
  updatePlatformSettings,
  updateVehicleAdmin,
  updateVendorAdmin,
} from "@/lib/db";
import type {
  ApprovalStatus,
  KycStatus,
  PlatformSettings,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
} from "@/lib/types";

export async function POST(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    action?: string;
    customerId?: string;
    kycStatus?: KycStatus;
    isBlocked?: boolean;
    vendorId?: string;
    commissionPercent?: number;
    canManagePricing?: boolean;
    vehicleId?: string;
    approvalStatus?: ApprovalStatus;
    carUpdates?: {
      status?: VehicleStatus;
      makeModel?: string;
      trim?: string;
      city?: string;
      brand?: string;
      category?: VehicleCategory;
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
    bookingId?: string;
    startOdometerKm?: number;
    endOdometerKm?: number;
    startFuelPercent?: number;
    endFuelPercent?: number;
    extraKmCharge?: number;
    lateFeeCharge?: number;
    damageCharge?: number;
    finesCharge?: number;
    fuelDiffCharge?: number;
    allowWithoutPhotos?: boolean;
    notes?: string;
    settings?: Partial<PlatformSettings>;
    masterKind?: "city" | "brand" | "model" | "category" | "fuel";
    masterValue?: string;
    newCar?: {
      vendorId?: string;
      city?: string;
      brand?: string;
      makeModel: string;
      trim?: string;
      year?: number;
      color?: string;
      licensePlate: string;
      category?: VehicleCategory;
      transmission?: Vehicle["transmission"];
      fuelType?: Vehicle["fuelType"];
      seats?: number;
      hourlyRate?: number;
      baseDailyRate: number;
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
  };

  switch (body.action) {
    case "verify_user":
    case "block_user": {
      if (!body.customerId) {
        return NextResponse.json({ error: "customerId required" }, { status: 400 });
      }
      const customer = updateCustomerAdmin(body.customerId, {
        kycStatus: body.kycStatus,
        isBlocked: body.isBlocked,
      });
      return NextResponse.json({ customer });
    }

    case "approve_vendor":
    case "set_vendor_commission":
    case "set_vendor_permissions": {
      if (!body.vendorId) {
        return NextResponse.json({ error: "vendorId required" }, { status: 400 });
      }
      const vendor = updateVendorAdmin(body.vendorId, {
        kycStatus: body.kycStatus,
        commissionPercent: body.commissionPercent,
        canManagePricing: body.canManagePricing,
      });
      return NextResponse.json({ vendor });
    }

    case "approve_car": {
      if (!body.vehicleId || !body.approvalStatus) {
        return NextResponse.json(
          { error: "vehicleId and approvalStatus required" },
          { status: 400 }
        );
      }
      const vehicle = updateVehicleAdmin(body.vehicleId, {
        approvalStatus: body.approvalStatus,
      });
      return NextResponse.json({ vehicle });
    }

    case "edit_car": {
      if (!body.vehicleId) {
        return NextResponse.json({ error: "vehicleId required" }, { status: 400 });
      }
      const vehicle = updateVehicleAdmin(body.vehicleId, body.carUpdates || {});
      return NextResponse.json({ vehicle });
    }

    case "delete_car": {
      if (!body.vehicleId) {
        return NextResponse.json({ error: "vehicleId required" }, { status: 400 });
      }
      const res = deleteOrRetireVehicle(body.vehicleId);
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 409 });
      return NextResponse.json({ deleted: true, mode: res.mode });
    }

    case "add_car": {
      if (!body.newCar?.makeModel || !body.newCar.licensePlate || !body.newCar.baseDailyRate) {
        return NextResponse.json({ error: "Missing newCar fields" }, { status: 400 });
      }
      const c = body.newCar;
      const res = createVehicleListing({
        vendorId: c.vendorId || "vnd-1",
        city: c.city || "Bengaluru",
        brand: c.brand || c.makeModel.split(" ")[0],
        makeModel: c.makeModel,
        trim: c.trim || "Automatic",
        year: Number(c.year || 2025),
        color: c.color || "White",
        licensePlate: c.licensePlate,
        category: c.category || "SUV",
        transmission: c.transmission || "Automatic",
        fuelType: c.fuelType || "Petrol",
        seats: Number(c.seats || 5),
        hourlyRate: Number(c.hourlyRate || Math.round(c.baseDailyRate / 8)),
        baseDailyRate: Number(c.baseDailyRate),
        weekendDailyRate: Number(c.weekendDailyRate || Math.round(c.baseDailyRate * 1.15)),
        outstationDailyRate: Number(c.outstationDailyRate || Math.round(c.baseDailyRate * 1.15)),
        package8hrRate: Number(c.package8hrRate || Math.round(c.baseDailyRate * 0.65)),
        kmLimitDaily: Number(c.kmLimitDaily || 250),
        extraKmRate: Number(c.extraKmRate || 12),
        securityDeposit: Number(c.securityDeposit || 7500),
        rcBookPath: c.rcBookPath,
        insurancePath: c.insurancePath,
        pucPath: c.pucPath,
        imageUrl: c.imageUrl,
        interiorImageUrl: c.interiorImageUrl,
        approvalStatus: "approved",
      });
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 409 });
      return NextResponse.json({ vehicle: res.vehicle }, { status: 201 });
    }

    case "approve_trip_start": {
      if (!body.bookingId) return NextResponse.json({ error: "bookingId required" }, { status: 400 });
      const res = approveTripStart(
        body.bookingId,
        body.startOdometerKm,
        Boolean(body.allowWithoutPhotos)
      );
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
      return NextResponse.json({ booking: res.booking });
    }

    case "end_trip_settle": {
      if (!body.bookingId) return NextResponse.json({ error: "bookingId required" }, { status: 400 });
      const res = completeTripEndSettlement({
        bookingId: body.bookingId,
        endOdometerKm: Number(body.endOdometerKm || 0),
        startFuelPercent: body.startFuelPercent ?? 100,
        endFuelPercent: body.endFuelPercent ?? 100,
        damageCharge: Number(body.damageCharge || 0),
        finesCharge: Number(body.finesCharge || 0),
        notes: body.notes,
      });
      if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
      return NextResponse.json({ booking: res.booking });
    }

    case "adjust_charges": {
      if (!body.bookingId) return NextResponse.json({ error: "bookingId required" }, { status: 400 });
      const booking = adjustBookingExtraCharges({
        bookingId: body.bookingId,
        extraKmCharge: Number(body.extraKmCharge || 0),
        lateFeeCharge: Number(body.lateFeeCharge || 0),
        damageCharge: Number(body.damageCharge || 0),
        finesCharge: Number(body.finesCharge || 0),
        fuelDiffCharge: Number(body.fuelDiffCharge || 0),
      });
      return NextResponse.json({ booking });
    }

    case "mark_cod_collected": {
      if (!body.bookingId) return NextResponse.json({ error: "bookingId required" }, { status: 400 });
      const booking = markCodCollected(body.bookingId);
      return NextResponse.json({ booking });
    }

    case "settle_vendor_booking": {
      if (!body.bookingId) return NextResponse.json({ error: "bookingId required" }, { status: 400 });
      const booking = settleVendorBooking(body.bookingId);
      return NextResponse.json({ booking });
    }

    case "update_settings": {
      const settings = updatePlatformSettings(body.settings || {});
      return NextResponse.json({ settings });
    }

    case "add_master": {
      if (!body.masterKind || !body.masterValue?.trim()) {
        return NextResponse.json({ error: "masterKind and masterValue required" }, { status: 400 });
      }
      const masterData = addMasterItem(body.masterKind, body.masterValue);
      return NextResponse.json({ masterData });
    }

    case "remove_master": {
      if (!body.masterKind || !body.masterValue) {
        return NextResponse.json({ error: "masterKind and masterValue required" }, { status: 400 });
      }
      const masterData = removeMasterItem(body.masterKind, body.masterValue);
      return NextResponse.json({ masterData });
    }

    default:
      return NextResponse.json({ error: "Unsupported admin action" }, { status: 400 });
  }
}
