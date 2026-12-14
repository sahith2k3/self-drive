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
  FileCheck2,
  Fuel,
  Gauge,
  Luggage,
  MapPin,
  Shield,
  Star,
  Store,
  Users,
} from "lucide-react";
import { BRAND, formatInr } from "@/lib/brand";
import {
  CHILD_SEAT_PER_DAY_INR,
  MILEAGE_PLANS,
  PRICING_PLAN_OPTIONS,
  PROTECTION_TIERS,
  calculateTripPrice,
  type MileagePlanId,
  type PickupType,
  type PricingPlanType,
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
  initialPricingPlan?: PricingPlanType;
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
  initialPricingPlan,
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
  const [pricingPlan, setPricingPlan] = useState<PricingPlanType>(initialPricingPlan ?? "daily");
  const [mileagePlan, setMileagePlan] = useState<MileagePlanId>("standard_250");
  const [protectionTier, setProtectionTier] = useState<ProtectionTierId>("standard");
  const [childSeat, setChildSeat] = useState(false);
  const [activePhoto, setActivePhoto] = useState<"exterior" | "interior">("exterior");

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
        hourlyRate: vehicle.hourlyRate,
        baseDailyRate: vehicle.baseDailyRate,
        weekendDailyRate: vehicle.weekendDailyRate,
        outstationDailyRate: vehicle.outstationDailyRate,
        package8hrRate: vehicle.package8hrRate,
        securityDeposit: vehicle.securityDeposit,
        pickupAt: pickupIso,
        returnAt: returnIso,
        pricingPlan,
        mileagePlan,
        protectionTier,
        pickupType,
        childSeat,
      }),
    [vehicle, pickupIso, returnIso, pricingPlan, mileagePlan, protectionTier, pickupType, childSeat]
  );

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
      pricingPlan,
      mileagePlan,
      protectionTier,
      childSeat: childSeat ? "1" : "0",
    });
    router.push(`/book/${vehicle.slug}?${params.toString()}`);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-28 pt-5 sm:px-6 sm:pt-8 lg:px-8 lg:pb-12">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-[#141414]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to fleet
      </Link>

      <div className="mt-4 grid gap-6 lg:mt-5 lg:grid-cols-12 lg:gap-8">
        {/* Left 7 Columns */}
        <div className="space-y-6 lg:col-span-7 lg:space-y-7">
          <div className="overflow-hidden rounded-3xl border border-[#e7e5e0] bg-white">
            <div className="relative aspect-[16/10] bg-[#f4f2ee]">
              <img
                src={
                  activePhoto === "interior"
                    ? vehicle.interiorImageUrl || "/cars/interior-preview.svg"
                    : vehicle.imageUrl
                }
                alt={`${vehicle.year} ${vehicle.makeModel} ${activePhoto}`}
                className="h-full w-full object-cover"
              />
              <div className="absolute left-3 top-3 flex items-center gap-1.5 sm:left-4 sm:top-4">
                <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#141414]">
                  {vehicle.category}
                </span>
                <span className="rounded-full bg-[#141414] px-2.5 py-1 font-mono text-[10px] font-medium text-white sm:text-xs">
                  {vehicle.licensePlate}
                </span>
              </div>
              <div className="absolute bottom-3 right-3 flex rounded-full border border-[#e7e5e0] bg-white/95 p-0.5 text-[11px] font-semibold shadow-xs">
                <button
                  type="button"
                  onClick={() => setActivePhoto("exterior")}
                  className={`rounded-full px-3 py-1 ${
                    activePhoto === "exterior" ? "bg-[#141414] text-white" : "text-stone-600"
                  }`}
                >
                  Exterior
                </button>
                <button
                  type="button"
                  onClick={() => setActivePhoto("interior")}
                  className={`rounded-full px-3 py-1 ${
                    activePhoto === "interior" ? "bg-[#141414] text-white" : "text-stone-600"
                  }`}
                >
                  Interior
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-[#141414] sm:text-3xl">
                    {vehicle.year} {vehicle.makeModel}
                  </h1>
                  <p className="mt-0.5 text-xs font-medium text-stone-500 sm:mt-1 sm:text-sm">
                    {vehicle.trim} • {vehicle.color} • {vehicle.city}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 rounded-full bg-[#faf9f6] px-2.5 py-1 text-xs font-semibold text-stone-800">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {vehicle.rating.toFixed(1)} ({vehicle.tripCount})
                </div>
              </div>

              {/* Vendor & Compliance Strip */}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0f4c3a]/8 px-3 py-1 font-semibold text-[#0f4c3a]">
                  <Store className="h-3.5 w-3.5" />
                  {vehicle.vendorName || "Own Cars Flagship Garage"} ({(vehicle.vendorRating ?? 4.9).toFixed(1)}★)
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#faf9f6] px-3 py-1 font-medium text-stone-700">
                  <FileCheck2 className="h-3.5 w-3.5 text-[#0f4c3a]" />
                  RC • Insurance • PUC Verified
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-stone-600 sm:mt-4 sm:text-sm">
                {vehicle.tagline}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:grid-cols-4 sm:gap-3">
                <div className="rounded-2xl bg-[#faf9f6] p-3">
                  <Gauge className="h-4 w-4 text-[#0f4c3a]" />
                  <div className="mt-1 text-[10px] text-stone-500">Gearbox</div>
                  <div className="text-xs font-semibold text-[#141414]">{vehicle.transmission}</div>
                </div>
                <div className="rounded-2xl bg-[#faf9f6] p-3">
                  <Fuel className="h-4 w-4 text-[#0f4c3a]" />
                  <div className="mt-1 text-[10px] text-stone-500">Fuel</div>
                  <div className="text-xs font-semibold text-[#141414]">{vehicle.fuelType}</div>
                </div>
                <div className="rounded-2xl bg-[#faf9f6] p-3">
                  <Users className="h-4 w-4 text-[#0f4c3a]" />
                  <div className="mt-1 text-[10px] text-stone-500">Seats</div>
                  <div className="text-xs font-semibold text-[#141414]">{vehicle.seats} Adults</div>
                </div>
                <div className="rounded-2xl bg-[#faf9f6] p-3">
                  <Luggage className="h-4 w-4 text-[#0f4c3a]" />
                  <div className="mt-1 text-[10px] text-stone-500">KM Limit</div>
                  <div className="text-xs font-semibold text-[#141414]">
                    {vehicle.kmLimitDaily}/d (₹{vehicle.extraKmRate}/km)
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5 sm:mt-5 sm:gap-2">
                {vehicle.highlights.map((feat) => (
                  <span
                    key={feat}
                    className="inline-flex items-center gap-1 rounded-full border border-[#e7e5e0] bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700"
                  >
                    <Check className="h-3 w-3 text-[#0f4c3a]" />
                    {feat}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Pricing Plan Selector (Hourly / Daily / Package / Outstation) */}
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-4 sm:p-6">
            <h2 className="text-sm font-semibold text-[#141414] sm:text-base">
              1. Pricing Plan (Hourly / Daily / Outstation / Pack)
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:grid-cols-4">
              {PRICING_PLAN_OPTIONS.map((opt) => {
                const active = pricingPlan === opt.id;
                const displayRate =
                  opt.id === "hourly"
                    ? `${formatInr(vehicle.hourlyRate)}/hr`
                    : opt.id === "package_8hr"
                      ? `${formatInr(vehicle.package8hrRate)}`
                      : opt.id === "outstation"
                        ? `${formatInr(vehicle.outstationDailyRate)}/d`
                        : `${formatInr(vehicle.baseDailyRate)}/d`;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPricingPlan(opt.id)}
                    className={`rounded-2xl border p-3 text-left transition-all ${
                      active
                        ? "border-[#0f4c3a] bg-[#0f4c3a]/5 ring-1 ring-[#0f4c3a]"
                        : "border-[#e7e5e0] bg-white hover:border-stone-400"
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#141414]">{opt.label}</div>
                    <div className="mt-1 font-mono text-xs font-bold text-[#0f4c3a]">
                      {displayRate}
                    </div>
                    <div className="mt-1 text-[10px] text-stone-500">{opt.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mobile Quick Trip Dates Card */}
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-4 lg:hidden">
            <div className="mt-1 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Pickup Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  value={pickupInput}
                  onChange={(e) => setPickupInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm font-medium outline-none"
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
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm font-medium outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPickupType("hub")}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    pickupType === "hub"
                      ? "border-[#0f4c3a] bg-[#0f4c3a]/8 text-[#0f4c3a]"
                      : "border-[#e7e5e0] text-stone-600"
                  }`}
                >
                  Hub Pickup (Free)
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
                  Delivery (+₹{BRAND.deliveryFeeInr})
                </button>
              </div>
            </div>

            <div className="mt-3">
              {effectiveAvailability.available ? (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-[#0f4c3a]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Available for selected dates
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{effectiveAvailability.reason || "Dates unavailable."}</span>
                </div>
              )}
            </div>
          </div>

          {/* 14-Day Calendar */}
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#0f4c3a]" />
                <h2 className="text-sm font-semibold text-[#141414] sm:text-base">
                  14-Day Live Calendar
                </h2>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" /> Open
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-rose-400" /> Busy
                </span>
              </div>
            </div>

            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1 sm:mt-4 sm:grid sm:grid-cols-7 sm:overflow-visible sm:pb-0">
              {next14Days.map((day) => (
                <div
                  key={day.dateStr}
                  className={`min-w-[52px] shrink-0 rounded-xl border p-2 text-center sm:min-w-0 sm:p-2.5 ${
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
                  Reserved Windows (+{vehicle.turnaroundBufferMins}m buffer)
                </div>
                {busyWindows.map((w, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-1 rounded-lg bg-[#faf9f6] px-3 py-1.5 text-xs text-stone-700"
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

          {/* Mileage Plan Selector (relevant for Daily / Outstation) */}
          {(pricingPlan === "daily" || pricingPlan === "outstation") && (
            <div className="rounded-3xl border border-[#e7e5e0] bg-white p-4 sm:p-6">
              <h2 className="text-sm font-semibold text-[#141414] sm:text-base">
                2. Kilometre Plan
              </h2>
              <div className="mt-3 grid gap-2.5 sm:mt-4 sm:grid-cols-3 sm:gap-3">
                {MILEAGE_PLANS.map((plan) => {
                  const selected = mileagePlan === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setMileagePlan(plan.id)}
                      className={`rounded-2xl border p-3.5 text-left transition-all sm:p-4 ${
                        selected
                          ? "border-[#0f4c3a] bg-[#0f4c3a]/5 ring-1 ring-[#0f4c3a]"
                          : "border-[#e7e5e0] bg-white hover:border-stone-400"
                      }`}
                    >
                      <div className="flex items-center justify-between sm:block">
                        <div className="text-xs font-semibold text-[#141414]">{plan.label}</div>
                        <div className="font-mono text-xs font-bold text-stone-800 sm:mt-1.5">
                          {plan.extraPerDayInr === 0
                            ? "Included"
                            : `+${formatInr(plan.extraPerDayInr)}/d`}
                        </div>
                      </div>
                      <div className="mt-1 text-xs font-medium text-[#0f4c3a]">
                        {plan.kmPerDayLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Protection Tier Selector */}
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-4 sm:p-6">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#0f4c3a]" />
              <h2 className="text-sm font-semibold text-[#141414] sm:text-base">
                3. Damage Protection
              </h2>
            </div>
            <div className="mt-3 grid gap-2.5 sm:mt-4 sm:grid-cols-3 sm:gap-3">
              {PROTECTION_TIERS.map((tier) => {
                const selected = protectionTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setProtectionTier(tier.id)}
                    className={`rounded-2xl border p-3.5 text-left transition-all sm:p-4 ${
                      selected
                        ? "border-[#0f4c3a] bg-[#0f4c3a]/5 ring-1 ring-[#0f4c3a]"
                        : "border-[#e7e5e0] bg-white hover:border-stone-400"
                    }`}
                  >
                    <div className="flex items-center justify-between sm:block">
                      <div className="text-xs font-semibold text-[#141414]">{tier.label}</div>
                      <div className="font-mono text-xs font-bold text-[#0f4c3a] sm:mt-1">
                        {tier.extraPerDayInr === 0
                          ? "Included"
                          : `+${formatInr(tier.extraPerDayInr)}/d`}
                      </div>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-stone-600">
                      {tier.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Desktop Sticky Right Sidebar */}
        <div className="hidden lg:col-span-5 lg:block">
          <div className="sticky top-24 rounded-3xl border border-[#e7e5e0] bg-white p-6 shadow-sm">
            <div className="flex items-baseline justify-between border-b border-[#e7e5e0] pb-4">
              <div>
                <span className="font-mono text-2xl font-bold text-[#141414]">
                  {formatInr(vehicle.baseDailyRate)}
                </span>
                <span className="text-xs text-stone-500"> / day</span>
              </div>
              <span className="font-mono text-xs font-medium text-stone-500">
                Hourly: {formatInr(vehicle.hourlyRate)}/hr
              </span>
            </div>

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
                    Hub Pickup (Free)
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

            <div className="mt-4">
              {effectiveAvailability.checking ? (
                <div className="rounded-xl bg-stone-100 px-3.5 py-2.5 text-xs font-medium text-stone-600">
                  Checking exact car availability...
                </div>
              ) : effectiveAvailability.available ? (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-[#0f4c3a]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Selected dates are open! Includes {vehicle.turnaroundBufferMins}-min buffer.
                </div>
              ) : (
                <div className="flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{effectiveAvailability.reason || "These dates are unavailable."}</span>
                </div>
              )}
            </div>

            <div className="mt-5 space-y-2 border-t border-[#e7e5e0] pt-4 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>
                  Base ({pricingPlan.replace("_", " ").toUpperCase()} • {breakdown.totalHours}h /{" "}
                  {breakdown.billableDays}d)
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
                  <span>Doorstep delivery</span>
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
              Vendor/Admin verifies Driving License before handover.
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Checkout Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#e7e5e0] bg-white/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-stone-500">
              {pricingPlan.replace("_", " ").toUpperCase()} + {formatInr(breakdown.securityDeposit)} dep
            </div>
            <div className="font-mono text-lg font-bold text-[#141414]">
              {formatInr(breakdown.rentalTotal)}
            </div>
          </div>
          <button
            type="button"
            disabled={!effectiveAvailability.available || effectiveAvailability.checking}
            onClick={handleProceedToCheckout}
            className="rounded-xl bg-[#0f4c3a] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0a382b] disabled:cursor-not-allowed disabled:bg-stone-300"
          >
            {effectiveAvailability.available ? "Book Now →" : "Unavailable"}
          </button>
        </div>
      </div>
    </div>
  );
}
