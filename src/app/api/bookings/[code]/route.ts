import { NextRequest, NextResponse } from "next/server";
import {
  cancelBookingByCustomer,
  extendActiveBooking,
  getBookingByCode,
  payBookingDue,
  submitTripEndPhotos,
  submitTripStartPhotos,
} from "@/lib/db";
import type { TripPhotoSet } from "@/lib/types";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const booking = getBookingByCode(code);
  if (!booking) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }
  return NextResponse.json({ booking });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const body = (await req.json()) as {
    action?: "cancel" | "submit_start_photos" | "extend" | "submit_end_photos" | "pay_due";
    photos?: TripPhotoSet;
    extraHours?: number;
  };

  if (body.action === "cancel") {
    const res = cancelBookingByCustomer(code);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ booking: res.booking });
  }

  if (body.action === "submit_start_photos") {
    const p = body.photos;
    if (!p?.front || !p?.rear || !p?.dashboardKm || !p?.fuelLevel) {
      return NextResponse.json(
        {
          error:
            "All 4 mandatory start-trip photos (Front, Rear, Dashboard KM, Fuel Level) are required.",
        },
        { status: 400 }
      );
    }
    const res = submitTripStartPhotos(code, p);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ booking: res.booking });
  }

  if (body.action === "extend") {
    const hrs = Number(body.extraHours ?? 0);
    const res = extendActiveBooking(code, hrs);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 409 });
    return NextResponse.json({ booking: res.booking });
  }

  if (body.action === "submit_end_photos") {
    const p = body.photos;
    if (!p?.front || !p?.rear || !p?.dashboardKm || !p?.fuelLevel) {
      return NextResponse.json(
        {
          error:
            "All 4 mandatory end-trip photos (Front, Rear, Dashboard KM, Fuel Level) are required.",
        },
        { status: 400 }
      );
    }
    const res = submitTripEndPhotos(code, p);
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: 400 });
    return NextResponse.json({ booking: res.booking });
  }

  if (body.action === "pay_due") {
    const updated = payBookingDue(code);
    if (!updated) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    return NextResponse.json({ booking: updated });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
