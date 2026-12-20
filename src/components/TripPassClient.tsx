"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  MessageCircle,
  Navigation,
  PlusCircle,
  ShieldCheck,
  Upload,
  XCircle,
} from "lucide-react";
import { BRAND, formatInr, getWhatsAppLink } from "@/lib/brand";
import { LiveGpsMap } from "@/components/LiveGpsMap";
import { TripPhotoGrid } from "@/components/TripPhotoGrid";
import type { BookingWithDetails, TripPhotoSet } from "@/lib/types";

export function TripPassClient({
  initialBooking,
  justCreated,
}: {
  initialBooking: BookingWithDetails;
  justCreated: boolean;
}) {
  const [booking, setBooking] = useState<BookingWithDetails>(initialBooking);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [extendHours, setExtendHours] = useState(4);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const [startPhotos, setStartPhotos] = useState<TripPhotoSet>(
    initialBooking.startPhotos ?? {
      front: "",
      rear: "",
      dashboardKm: "",
      fuelLevel: "",
    }
  );
  const [endPhotos, setEndPhotos] = useState<TripPhotoSet>(
    initialBooking.endPhotos ?? {
      front: "",
      rear: "",
      dashboardKm: "",
      fuelLevel: "",
    }
  );

  async function uploadTripPhoto(
    file: File | undefined,
    stage: "start" | "end",
    slot: keyof Omit<TripPhotoSet, "uploadedAt">
  ) {
    if (!file) return;
    setErr("");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
      if (stage === "start") {
        setStartPhotos((prev) => ({ ...prev, [slot]: data.url! }));
      } else {
        setEndPhotos((prev) => ({ ...prev, [slot]: data.url! }));
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  function fillSamplePhotos(stage: "start" | "end") {
    const sample: TripPhotoSet = {
      front: booking.vehicle.imageUrl,
      rear: booking.vehicle.imageUrl,
      dashboardKm: "/demo-kyc-dl.svg",
      fuelLevel: "/demo-kyc-id.svg",
    };
    if (stage === "start") setStartPhotos(sample);
    else setEndPhotos(sample);
  }

  async function runAction(payload: Record<string, unknown>, successText: string) {
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const res = await fetch(`/api/bookings/${booking.bookingCode}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { booking?: BookingWithDetails; error?: string };
      if (!res.ok || !json.booking) {
        throw new Error(json.error || "Action failed");
      }
      setBooking(json.booking);
      setMsg(successText);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });

  const statusMeta = {
    pending_hold: { label: "Payment Hold Pending", cls: "bg-amber-100 text-amber-800", icon: Clock },
    pending_approval: {
      label: "Pending Vendor/Admin Approval",
      cls: "bg-amber-100 text-amber-900",
      icon: Clock,
    },
    confirmed: { label: "Confirmed — Upload Start Photos", cls: "bg-emerald-100 text-[#147d73]", icon: CheckCircle2 },
    active: { label: "Active Trip • GPS Live", cls: "bg-[#147d73] text-white", icon: Navigation },
    completed: { label: "Completed • Invoice Ready", cls: "bg-stone-200 text-stone-800", icon: CheckCircle2 },
    cancelled: { label: "Cancelled", cls: "bg-rose-100 text-rose-800", icon: XCircle },
  }[booking.status];

  const StatusIcon = statusMeta.icon;
  const remainingHours = Math.max(
    0,
    Math.round((new Date(booking.returnAt).getTime() - nowMs) / (1000 * 60 * 60))
  );

  const photoSlots: Array<{ key: keyof Omit<TripPhotoSet, "uploadedAt">; label: string }> = [
    { key: "front", label: "1. Exterior Front" },
    { key: "rear", label: "2. Exterior Rear" },
    { key: "dashboardKm", label: "3. Dashboard KM" },
    { key: "fuelLevel", label: "4. Fuel Gauge" },
  ];

  const totalFinalBill =
    booking.rentalAmount +
    booking.extraKmCharge +
    booking.lateFeeCharge +
    booking.fuelDiffCharge +
    booking.finesCharge +
    booking.damageCharge;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      {justCreated && (
        <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-[#147d73] sm:text-sm">
          <strong>Booking submitted!</strong> Code{" "}
          <span className="font-mono font-bold">{booking.bookingCode}</span> is awaiting vendor/admin
          approval.
        </div>
      )}

      {msg && (
        <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-[#147d73]">
          {msg}
        </div>
      )}
      {err && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-[#e5e0d3] bg-white shadow-xs">
        {/* Header */}
        <div className="border-b border-[#e5e0d3] bg-[#faf7ee] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Digital Trip Pass
              </div>
              <h1 className="mt-0.5 font-mono text-2xl font-bold text-[#141414]">
                {booking.bookingCode}
              </h1>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${statusMeta.cls}`}
            >
              <StatusIcon className="h-3.5 w-3.5" />
              {statusMeta.label}
            </span>
          </div>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          {/* Vehicle + Vendor */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e5e0d3] p-4">
            <div className="flex items-center gap-4">
              <img
                src={booking.vehicle.imageUrl}
                alt={booking.vehicle.makeModel}
                className="h-16 w-24 rounded-xl bg-[#f3efe3] object-cover sm:h-20 sm:w-32"
              />
              <div>
                <div className="text-base font-semibold text-[#141414]">
                  {booking.vehicle.year} {booking.vehicle.makeModel}
                </div>
                <div className="text-xs text-stone-500">
                  {booking.vehicle.trim} • {booking.vendor.businessName}
                </div>
                <div className="mt-1 font-mono text-xs font-semibold text-[#147d73]">
                  {booking.vehicle.licensePlate}
                </div>
              </div>
            </div>

            {booking.status === "pending_approval" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => runAction({ action: "cancel" }, "Booking cancelled and refunded.")}
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                Cancel Booking
              </button>
            )}
          </div>

          {/* Schedule */}
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <div className="rounded-2xl bg-[#faf7ee] p-4 text-xs">
              <div className="font-semibold uppercase tracking-wider text-stone-500">Pickup</div>
              <div className="mt-1 text-sm font-semibold text-[#141414]">
                {fmt(booking.pickupAt)}
              </div>
              <div className="mt-1.5 flex items-start gap-1.5 text-stone-600">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#147d73]" />
                {booking.pickupType === "delivery"
                  ? `Delivery: ${booking.deliveryAddress}`
                  : `${booking.pickupHubLabel} (${BRAND.hubAddress})`}
              </div>
            </div>

            <div className="rounded-2xl bg-[#faf7ee] p-4 text-xs">
              <div className="font-semibold uppercase tracking-wider text-stone-500">
                Return {booking.extendedHours > 0 ? `(Extended +${booking.extendedHours}h)` : ""}
              </div>
              <div className="mt-1 text-sm font-semibold text-[#141414]">
                {fmt(booking.returnAt)}
              </div>
              <div className="mt-1.5 text-stone-600">
                Plan: {booking.pricingPlan.toUpperCase()} • {booking.paymentMethod}
              </div>
            </div>
          </div>

          {/* STEP 4: Mandatory 4 Start-Trip Photos (when confirmed & not yet active) */}
          {booking.status === "confirmed" && (
            <div className="rounded-2xl border border-[#147d73]/25 bg-[#147d73]/5 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-[#147d73]" />
                  <h2 className="text-sm font-semibold text-[#141414]">
                    Step 4: Upload 4 Mandatory Start-Trip Photos
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => fillSamplePhotos("start")}
                  className="rounded-lg border border-[#e5e0d3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#147d73]"
                >
                  Use Sample Photos
                </button>
              </div>
              <p className="mt-1 text-xs text-stone-600">
                Required before vendor/manager approves trip start and activates GPS tracking.
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {photoSlots.map((slot) => (
                  <label
                    key={slot.key}
                    className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-white p-3 text-center"
                  >
                    {startPhotos[slot.key] ? (
                      <CheckCircle2 className="h-5 w-5 text-[#147d73]" />
                    ) : (
                      <Upload className="h-5 w-5 text-stone-400" />
                    )}
                    <span className="mt-1 text-[11px] font-semibold text-[#141414]">
                      {slot.label}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => uploadTripPhoto(e.target.files?.[0], "start", slot.key)}
                    />
                  </label>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-stone-600">
                  {booking.startPhotos
                    ? "Start photos submitted — awaiting Vendor/Admin approval."
                    : "Upload all 4 angles to unlock your trip."}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      { action: "submit_start_photos", photos: startPhotos },
                      "4 start-trip photos submitted! Vendor/Admin can now approve trip start."
                    )
                  }
                  className="rounded-xl bg-[#147d73] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0e6159]"
                >
                  Submit Start Photos
                </button>
              </div>
            </div>
          )}

          {/* STEP 5 & 6: During Active Trip (Live GPS + Extend + 4 End Photos) */}
          {booking.status === "active" && (
            <div className="space-y-4">
              {/* Live GPS Tracking Card */}
              <div className="rounded-2xl border border-[#147d73]/25 bg-[#147d73]/5 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Navigation className="h-4 w-4 text-[#147d73]" />
                    <h2 className="text-sm font-semibold text-[#141414]">
                      Live Car GPS Tracking
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#147d73] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                    GPS ACTIVE
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl border border-[#e5e0d3] bg-white p-3">
                    <div className="text-[10px] text-stone-500">Distance Covered</div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-[#141414]">
                      {booking.gpsDistanceKm.toFixed(1)} km
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#e5e0d3] bg-white p-3">
                    <div className="text-[10px] text-stone-500">Time Remaining</div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-[#141414]">
                      {remainingHours} hrs
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#e5e0d3] bg-white p-3">
                    <div className="text-[10px] text-stone-500">Live Coordinates</div>
                    <div className="mt-0.5 font-mono text-[11px] font-semibold text-[#147d73]">
                      {booking.gpsLat.toFixed(4)}, {booking.gpsLng.toFixed(4)}
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  <LiveGpsMap
                    trail={booking.gpsHistory}
                    title="Trip Route & Live Checkpoints"
                  />
                </div>
              </div>

              {/* Extend Trip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5e0d3] bg-[#faf7ee] p-4">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#141414]">
                    <PlusCircle className="h-4 w-4 text-[#147d73]" />
                    Need more time? Extend Trip
                  </div>
                  <div className="text-[11px] text-stone-500">
                    Hourly: {formatInr(booking.vehicle.hourlyRate)}/hr • Daily:{" "}
                    {formatInr(booking.vehicle.baseDailyRate)}/24h
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={extendHours}
                    onChange={(e) => setExtendHours(Number(e.target.value))}
                    className="rounded-xl border border-[#e5e0d3] bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <option value={2}>+2 Hours</option>
                    <option value={4}>+4 Hours</option>
                    <option value={8}>+8 Hours</option>
                    <option value={24}>+1 Day (24h)</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        { action: "extend", extraHours: extendHours },
                        `Trip extended by ${extendHours} hours!`
                      )
                    }
                    className="rounded-xl bg-[#141414] px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                  >
                    Extend
                  </button>
                </div>
              </div>

              {/* End Trip 4 Photos */}
              <div className="rounded-2xl border border-[#e5e0d3] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Camera className="h-4 w-4 text-[#147d73]" />
                    <h2 className="text-sm font-semibold text-[#141414]">
                      Step 6: End Trip — Upload 4 Return Photos
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => fillSamplePhotos("end")}
                    className="rounded-lg border border-[#e5e0d3] bg-[#faf7ee] px-2.5 py-1 text-[11px] font-semibold text-[#147d73]"
                  >
                    Use Sample Photos
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {photoSlots.map((slot) => (
                    <label
                      key={slot.key}
                      className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-[#faf7ee] p-3 text-center"
                    >
                      {endPhotos[slot.key] ? (
                        <CheckCircle2 className="h-5 w-5 text-[#147d73]" />
                      ) : (
                        <Upload className="h-5 w-5 text-stone-400" />
                      )}
                      <span className="mt-1 text-[11px] font-semibold text-[#141414]">
                        {slot.label}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => uploadTripPhoto(e.target.files?.[0], "end", slot.key)}
                      />
                    </label>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-stone-500">
                    {booking.endPhotos
                      ? "End photos submitted — vendor/admin verifying KM & fuel."
                      : "Submit 4 return photos for final KM & damage check."}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        { action: "submit_end_photos", photos: endPhotos },
                        "4 end-trip photos uploaded! Vendor/Admin will finalize your bill."
                      )
                    }
                    className="rounded-xl bg-[#147d73] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Submit End Photos
                  </button>
                </div>
              </div>
            </div>
          )}

          {booking.startPhotos && (
            <TripPhotoGrid photos={booking.startPhotos} title="Start-Trip Verification Photos (4)" />
          )}

          {booking.endPhotos && (
            <TripPhotoGrid photos={booking.endPhotos} title="End-Trip Verification Photos (4)" />
          )}

          {/* STEP 7: Full Itemized Bill & Invoice */}
          <div className="rounded-2xl border border-[#e5e0d3] bg-[#faf7ee] p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#141414]">
                <ShieldCheck className="h-4 w-4 text-[#147d73]" />
                Payment &amp; Billing Breakdown
              </div>
              <Link
                href={`/trips/${booking.bookingCode}/invoice`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#147d73] hover:underline"
              >
                <FileText className="h-3.5 w-3.5" />
                Download / Print Invoice
              </Link>
            </div>

            <div className="mt-3 space-y-1.5 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>Base Fare + GST (incl. {booking.extendedHours}h extension)</span>
                <span className="font-mono font-semibold text-[#141414]">
                  {formatInr(booking.rentalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Refundable Deposit ({booking.paymentMode === "cod_deposit" ? "COD" : "Held"})</span>
                <span className="font-mono text-[#141414]">
                  {formatInr(booking.depositAmount)}
                </span>
              </div>
              {booking.extraKmCharge > 0 && (
                <div className="flex justify-between text-amber-800">
                  <span>Extra KM Charges</span>
                  <span className="font-mono font-semibold">{formatInr(booking.extraKmCharge)}</span>
                </div>
              )}
              {booking.lateFeeCharge > 0 && (
                <div className="flex justify-between text-amber-800">
                  <span>Late Return Fee</span>
                  <span className="font-mono font-semibold">{formatInr(booking.lateFeeCharge)}</span>
                </div>
              )}
              {booking.fuelDiffCharge > 0 && (
                <div className="flex justify-between text-amber-800">
                  <span>Fuel Level Difference</span>
                  <span className="font-mono font-semibold">{formatInr(booking.fuelDiffCharge)}</span>
                </div>
              )}
              {booking.finesCharge > 0 && (
                <div className="flex justify-between text-rose-700">
                  <span>Traffic Fines / Tolls</span>
                  <span className="font-mono font-semibold">{formatInr(booking.finesCharge)}</span>
                </div>
              )}
              {booking.damageCharge > 0 && (
                <div className="flex justify-between text-rose-700">
                  <span>Damage Charges</span>
                  <span className="font-mono font-semibold">{formatInr(booking.damageCharge)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#e5e0d3] pt-2 text-sm font-bold text-[#141414]">
                <span>Total Trip Bill</span>
                <span className="font-mono">{formatInr(totalFinalBill)}</span>
              </div>
              {booking.dueAmount > 0 && !booking.duePaid && (
                <div className="mt-3 flex items-center justify-between rounded-xl bg-amber-100/80 px-3 py-2 text-xs font-semibold text-amber-950">
                  <span>Pending Post-Trip Due: {formatInr(booking.dueAmount)}</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction({ action: "pay_due" }, "Post-trip due paid successfully!")
                    }
                    className="rounded-lg bg-[#147d73] px-3 py-1.5 text-white"
                  >
                    Pay Due Now
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e0d3] pt-4">
            <a
              href={getWhatsAppLink(
                `Hi ${BRAND.name}, checking on booking ${booking.bookingCode} (${booking.vehicle.makeModel}).`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#147d73] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0e6159]"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp Support
            </a>
            <div className="flex items-center gap-4 text-xs font-semibold text-stone-500">
              <Link href="/vendor" className="hover:text-[#141414]">
                Vendor Portal →
              </Link>
              <Link href="/admin" className="hover:text-[#141414]">
                Admin Portal →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
