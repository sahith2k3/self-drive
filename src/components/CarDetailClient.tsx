"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Fuel,
  Gauge,
  Luggage,
  MapPin,
  Shield,
  Star,
  Users,
} from "lucide-react";
import { BRAND, formatInr } from "@/lib/brand";
import {
  CHILD_SEAT_PER_DAY_INR,
  MILEAGE_PLANS,
  PROTECTION_TIERS,
  calculateTripPrice,
  type MileagePlanId,
  type PickupType,
  type ProtectionTierId,
} from "@/lib/pricing";
import type { Vehicle } from "@/lib/types";

interface BusyWindow {
  startAt: string;
  endAt: string;
  type: "booking" | "blocked";
  label: string;
}

interface CarDetailClientProps {
  vehicle: Vehicle;
  busyWindows: BusyWindow[];
  initialPickupAt?: string;
  initialReturnAt?: string;
  initialPickupType?: PickupType;
}

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:00`;
}

function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function CarDetailClient({
  vehicle,
  busyWindows,
  initialPickupAt,
  initialReturnAt,
  initialPickupType,
}: CarDetailClientProps) {
  const router = useRouter();

  const defaults = useMemo(() => {
    if (initialPickupAt && initialReturnAt) {
      return {
        pickup: toLocalInputValue(new Date(initialPickupAt)),
        return: toLocalInputValue(new Date(initialReturnAt)),
      };
    }
    const s = new Date();
    s.setDate(s.getDate() + 1);
    s.setHours(10, 0, 0, 0);
    const e = new Date(s);
    e.setDate(e.getDate() + 2);
    e.setHours(10, 0, 0, 0);
    return {
      pickup: toLocalInputValue(s),
      return: toLocalInputValue(e),
    };
  }, [initialPickupAt, initialReturnAt]);

  const [pickupInput, setPickupInput] = useState(defaults.pickup);
  const [returnInput, setReturnInput] = useState(defaults.return);
  const [pickupType, setPickupType] = useState<PickupType>(initialPickupType ?? "hub");
  const [mileagePlan, setMileagePlan] = useState<MileagePlanId>("standard_250");
  const [protectionTier, setProtectionTier] = useState<ProtectionTierId>("standard");
  const [childSeat, setChildSeat] = useState(false);

  const [availability, setAvailability] = useState<{
    checking: boolean;
    available: boolean;
    reason?: string;
  }>({ checking: false, available: vehicle.status === "active" });

  const dateRangeInvalid = useMemo(() => {
    const p = new Date(pickupInput);
    const r = new Date(returnInput);
    return Number.isNaN(p.getTime()) || Number.isNaN(r.getTime()) || r <= p;
  }, [pickupInput, returnInput]);

  const pickupIso = useMemo(() => {
    const d = new Date(pickupInput);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }, [pickupInput]);

  const returnIso = useMemo(() => {
    const d = new Date(returnInput);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }, [returnInput]);

  useEffect(() => {
    if (dateRangeInvalid) return;
    const p = new Date(pickupInput);
    const r = new Date(returnInput);

    let cancelled = false;
    const qs = new URLSearchParams({
      pickupAt: p.toISOString(),
      returnAt: r.toISOString(),
    });
    fetch(`/api/vehicles/${vehicle.slug}?${qs.toString()}`)
      .then((res) => res.json())
      .then((data: { availability?: { available: boolean; conflictReason?: string } }) => {
        if (cancelled) return;
        setAvailability({
          checking: false,
          available: Boolean(data.availability?.available),
          reason: data.availability?.conflictReason,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setAvailability({
            checking: false,
            available: false,
            reason: "Unable to verify slot.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pickupInput, returnInput, dateRangeInvalid, vehicle.slug]);

  const effectiveAvailability = dateRangeInvalid
    ? {
        checking: false,
        available: false,
        reason: "Return time must be after pickup time.",
      }
    : availability;

  const breakdown = useMemo(
    () =>
      calculateTripPrice({
        baseDailyRate: vehicle.baseDailyRate,
        weekendDailyRate: vehicle.weekendDailyRate,
        securityDeposit: vehicle.securityDeposit,
        pickupAt: pickupIso,
        returnAt: returnIso,
        mileagePlan,
        protectionTier,
        pickupType,
        childSeat,
      }),
    [vehicle, pickupIso, returnIso, mileagePlan, protectionTier, pickupType, childSeat]
  );

  // 14-day visual availability calendar pills
  const next14Days = useMemo(() => {
    const days: Array<{ dateStr: string; label: string; dayNum: number; busy: boolean }> = [];
    const base = new Date();
    base.setHours(0, 0, 0, 0);

    for (let i = 0; i < 14; i++) {
      const d = new Date(base);
      d.setDate(d.getDate() + i);
      const dayStart = d.getTime();
      const dayEnd = dayStart + 24 * 60 * 60 * 1000;

      const busy = busyWindows.some((w) => {
        const ws = new Date(w.startAt).getTime();
        const we = new Date(w.endAt).getTime();
        return ws < dayEnd && we > dayStart;
      });

      days.push({
        dateStr: d.toISOString(),
        label: d.toLocaleDateString("en-IN", { weekday: "short" }),
        dayNum: d.getDate(),
        busy,
      });
    }
    return days;
  }, [busyWindows]);

  function handleProceedToCheckout() {
    const params = new URLSearchParams({
      pickupAt: pickupIso,
      returnAt: returnIso,
      pickupType,
      mileagePlan,
      protectionTier,
      childSeat: childSeat ? "1" : "0",
    });
    router.push(`/book/${vehicle.slug}?${params.toString()}`);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-[#141414]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to all 10 cars
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-12">
        {/* Left 7 Columns: Showcase, Specs, Calendar, Options */}
        <div className="space-y-8 lg:col-span-7">
          {/* Studio Hero Card */}
          <div className="overflow-hidden rounded-3xl border border-[#e7e5e0] bg-white">
            <div className="relative aspect-[16/10] bg-[#f4f2ee]">
              <img
                src={vehicle.imageUrl}
                alt={`${vehicle.year} ${vehicle.makeModel}`}
                className="h-full w-full object-cover"
              />
              <div className="absolute left-4 top-4 flex items-center gap-2">
                <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#141414]">
                  {vehicle.category}
                </span>
                <span className="rounded-full bg-[#141414] px-3 py-1 font-mono text-xs font-medium text-white">
                  {vehicle.licensePlate}
                </span>
              </div>
            </div>

            <div className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-[#141414] sm:text-3xl">
                    {vehicle.year} {vehicle.makeModel}
                  </h1>
                  <p className="mt-1 text-sm font-medium text-stone-500">
                    {vehicle.trim} • {vehicle.color} • Exact Vehicle Guaranteed
                  </p>
                </div>
                <div className="flex items-center gap-1.5 rounded-full bg-[#faf9f6] px-3 py-1.5 text-xs font-semibold text-stone-800">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {vehicle.rating.toFixed(2)} • {vehicle.tripCount} verified trips
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-stone-600">{vehicle.tagline}</p>

              {/* Specs Grid */}
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-[#faf9f6] p-3">
                  <Gauge className="h-4 w-4 text-[#0f4c3a]" />
                  <div className="mt-1.5 text-[11px] text-stone-500">Transmission</div>
                  <div className="text-xs font-semibold text-[#141414]">{vehicle.transmission}</div>
                </div>
                <div className="rounded-2xl bg-[#faf9f6] p-3">
                  <Fuel className="h-4 w-4 text-[#0f4c3a]" />
                  <div className="mt-1.5 text-[11px] text-stone-500">Fuel / Power</div>
                  <div className="text-xs font-semibold text-[#141414]">{vehicle.fuelType}</div>
                </div>
                <div className="rounded-2xl bg-[#faf9f6] p-3">
                  <Users className="h-4 w-4 text-[#0f4c3a]" />
                  <div className="mt-1.5 text-[11px] text-stone-500">Seating</div>
                  <div className="text-xs font-semibold text-[#141414]">{vehicle.seats} Adults</div>
                </div>
                <div className="rounded-2xl bg-[#faf9f6] p-3">
                  <Luggage className="h-4 w-4 text-[#0f4c3a]" />
                  <div className="mt-1.5 text-[11px] text-stone-500">Luggage</div>
                  <div className="text-xs font-semibold text-[#141414]">
                    {vehicle.luggageBags} Suitcases
                  </div>
                </div>
              </div>

              {/* Feature Pills */}
              <div className="mt-5 flex flex-wrap gap-2">
                {vehicle.highlights.map((feat) => (
                  <span
                    key={feat}
                    className="inline-flex items-center gap-1 rounded-full border border-[#e7e5e0] bg-white px-3 py-1 text-xs font-medium text-stone-700"
                  >
                    <Check className="h-3 w-3 text-[#0f4c3a]" />
                    {feat}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Live 14-Day Availability Calendar */}
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#0f4c3a]" />
                <h2 className="text-base font-semibold text-[#141414]">
                  Live 14-Day Vehicle Calendar
                </h2>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Open
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Reserved / Buffer
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-2">
              {next14Days.map((day) => (
                <div
                  key={day.dateStr}
                  className={`rounded-xl border p-2.5 text-center ${
                    day.busy
                      ? "border-rose-200 bg-rose-50 text-rose-800"
                      : "border-emerald-200/80 bg-emerald-50/50 text-[#141414]"
                  }`}
                >
                  <div className="text-[10px] font-medium uppercase text-stone-500">
                    {day.label}
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold">{day.dayNum}</div>
                </div>
              ))}
            </div>

            {busyWindows.length > 0 && (
              <div className="mt-4 space-y-1.5 border-t border-[#e7e5e0] pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Upcoming Reserved / Maintenance Windows (+{vehicle.turnaroundBufferMins} min
                  sanitization buffer)
                </div>
                {busyWindows.map((w, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-lg bg-[#faf9f6] px-3 py-1.5 text-xs text-stone-700"
                  >
                    <span>
                      {formatShortDate(w.startAt)} → {formatShortDate(w.endAt)}
                    </span>
                    <span className="font-semibold text-rose-700">{w.label}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Mileage Plan Selector */}
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-6">
            <h2 className="text-base font-semibold text-[#141414]">1. Choose Kilometre Plan</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {MILEAGE_PLANS.map((plan) => {
                const selected = mileagePlan === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setMileagePlan(plan.id)}
                    className={`rounded-2xl border p-4 text-left transition-all ${
                      selected
                        ? "border-[#0f4c3a] bg-[#0f4c3a]/5 ring-1 ring-[#0f4c3a]"
                        : "border-[#e7e5e0] bg-white hover:border-stone-400"
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#141414]">{plan.label}</div>
                    <div className="mt-1 text-xs font-medium text-[#0f4c3a]">
                      {plan.kmPerDayLabel}
                    </div>
                    <div className="mt-2 font-mono text-xs font-bold text-stone-800">
                      {plan.extraPerDayInr === 0
                        ? "Included"
                        : `+${formatInr(plan.extraPerDayInr)} / day`}
                    </div>
                    <p className="mt-1.5 text-[11px] text-stone-500">{plan.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Protection Tier Selector */}
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-6">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#0f4c3a]" />
              <h2 className="text-base font-semibold text-[#141414]">
                2. Choose Damage Protection Tier
              </h2>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {PROTECTION_TIERS.map((tier) => {
                const selected = protectionTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setProtectionTier(tier.id)}
                    className={`rounded-2xl border p-4 text-left transition-all ${
                      selected
                        ? "border-[#0f4c3a] bg-[#0f4c3a]/5 ring-1 ring-[#0f4c3a]"
                        : "border-[#e7e5e0] bg-white hover:border-stone-400"
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#141414]">{tier.label}</div>
                    <div className="mt-1 font-mono text-xs font-bold text-[#0f4c3a]">
                      {tier.extraPerDayInr === 0
                        ? "Included"
                        : `+${formatInr(tier.extraPerDayInr)} / day`}
                    </div>
                    <p className="mt-2 text-[11px] leading-relaxed text-stone-600">
                      {tier.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right 5 Columns: Sticky Trip Configurator & Summary */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-[#e7e5e0] bg-white p-6 shadow-sm">
            <div className="flex items-baseline justify-between border-b border-[#e7e5e0] pb-4">
              <div>
                <span className="font-mono text-2xl font-bold text-[#141414]">
                  {formatInr(vehicle.baseDailyRate)}
                </span>
                <span className="text-xs text-stone-500"> / weekday</span>
              </div>
              <span className="text-xs font-medium text-stone-500">
                Weekend: {formatInr(vehicle.weekendDailyRate)}/day
              </span>
            </div>

            {/* Dates & Handover */}
            <div className="mt-5 space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Pickup Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={pickupInput}
                  onChange={(e) => setPickupInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5 text-sm font-medium outline-none focus:border-[#0f4c3a]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Return Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={returnInput}
                  onChange={(e) => setReturnInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5 text-sm font-medium outline-none focus:border-[#0f4c3a]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Pickup Location
                </label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPickupType("hub")}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      pickupType === "hub"
                        ? "border-[#0f4c3a] bg-[#0f4c3a]/8 text-[#0f4c3a]"
                        : "border-[#e7e5e0] text-stone-600"
                    }`}
                  >
                    Indiranagar Hub (Free)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickupType("delivery")}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      pickupType === "delivery"
                        ? "border-[#0f4c3a] bg-[#0f4c3a]/8 text-[#0f4c3a]"
                        : "border-[#e7e5e0] text-stone-600"
                    }`}
                  >
                    Doorstep (+₹{BRAND.deliveryFeeInr})
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-xs">
                <span className="font-medium text-stone-700">
                  Add Child Safety Seat (+{formatInr(CHILD_SEAT_PER_DAY_INR)}/day)
                </span>
                <input
                  type="checkbox"
                  checked={childSeat}
                  onChange={(e) => setChildSeat(e.target.checked)}
                  className="h-4 w-4 accent-[#0f4c3a]"
                />
              </label>
            </div>

            {/* Live Availability Banner */}
            <div className="mt-4">
              {effectiveAvailability.checking ? (
                <div className="rounded-xl bg-stone-100 px-3.5 py-2.5 text-xs font-medium text-stone-600">
                  Checking exact car availability...
                </div>
              ) : effectiveAvailability.available ? (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-[#0f4c3a]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Selected dates are open! Includes 120-min sanitization buffer.
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{effectiveAvailability.reason || "These dates are unavailable."}</span>
                </div>
              )}
            </div>

            {/* Transparent Price Breakdown */}
            <div className="mt-5 space-y-2 border-t border-[#e7e5e0] pt-4 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>
                  Base rental ({breakdown.billableDays} day
                  {breakdown.billableDays > 1 ? "s" : ""})
                </span>
                <span className="font-mono font-medium text-[#141414]">
                  {formatInr(breakdown.baseRentalTotal + breakdown.multiDayDiscountAmount)}
                </span>
              </div>

              {breakdown.multiDayDiscountAmount > 0 && (
                <div className="flex justify-between text-[#0f4c3a]">
                  <span>Multi-day discount ({breakdown.multiDayDiscountPercent}% off)</span>
                  <span className="font-mono font-semibold">
                    −{formatInr(breakdown.multiDayDiscountAmount)}
                  </span>
                </div>
              )}

              {breakdown.mileageFee > 0 && (
                <div className="flex justify-between">
                  <span>Upgraded km plan</span>
                  <span className="font-mono text-[#141414]">
                    {formatInr(breakdown.mileageFee)}
                  </span>
                </div>
              )}

              {breakdown.protectionFee > 0 && (
                <div className="flex justify-between">
                  <span>Damage protection upgrade</span>
                  <span className="font-mono text-[#141414]">
                    {formatInr(breakdown.protectionFee)}
                  </span>
                </div>
              )}

              {breakdown.deliveryFee > 0 && (
                <div className="flex justify-between">
                  <span>Doorstep delivery &amp; pickup</span>
                  <span className="font-mono text-[#141414]">
                    {formatInr(breakdown.deliveryFee)}
                  </span>
                </div>
              )}

              {breakdown.childSeatFee > 0 && (
                <div className="flex justify-between">
                  <span>Child safety seat</span>
                  <span className="font-mono text-[#141414]">
                    {formatInr(breakdown.childSeatFee)}
                  </span>
                </div>
              )}

              <div className="flex justify-between">
                <span>GST (5%)</span>
                <span className="font-mono text-[#141414]">{formatInr(breakdown.gstAmount)}</span>
              </div>

              <div className="flex justify-between border-t border-[#e7e5e0] pt-2.5 text-sm font-semibold text-[#141414]">
                <span>Trip Rental Total</span>
                <span className="font-mono">{formatInr(breakdown.rentalTotal)}</span>
              </div>

              <div className="flex justify-between text-xs text-stone-500">
                <span>Refundable Security Deposit</span>
                <span className="font-mono font-medium text-stone-700">
                  {formatInr(breakdown.securityDeposit)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={!effectiveAvailability.available || effectiveAvailability.checking}
              onClick={handleProceedToCheckout}
              className="mt-5 w-full rounded-xl bg-[#0f4c3a] px-4 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#0a382b] disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              Continue to KYC &amp; Booking →
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
              <MapPin className="h-3.5 w-3.5 text-[#0f4c3a]" />
              Owner verifies Driving License before final confirmation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
