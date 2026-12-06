"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Fuel,
  Gauge,
  MapPin,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";
import { BRAND, formatInr } from "@/lib/brand";
import type { PriceBreakdown, PickupType } from "@/lib/pricing";
import type { Vehicle, VehicleCategory } from "@/lib/types";

interface ShowroomClientProps {
  initialVehicles: Vehicle[];
}

const CATEGORIES: Array<{ id: "ALL" | VehicleCategory; label: string }> = [
  { id: "ALL", label: "All Cars (10)" },
  { id: "SUV", label: "SUVs" },
  { id: "Sedan", label: "Sedans" },
  { id: "Hatchback", label: "Hatchbacks" },
  { id: "EV", label: "Electric" },
  { id: "Luxury", label: "Luxury" },
];

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:00`;
}

export function ShowroomClient({ initialVehicles }: ShowroomClientProps) {
  const defaultDates = useMemo(() => {
    const start = new Date();
    start.setDate(start.getDate() + 1);
    start.setHours(10, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 2);
    end.setHours(10, 0, 0, 0);
    return {
      pickup: toLocalInputValue(start),
      return: toLocalInputValue(end),
    };
  }, []);

  const [category, setCategory] = useState<"ALL" | VehicleCategory>("ALL");
  const [pickupInput, setPickupInput] = useState(defaultDates.pickup);
  const [returnInput, setReturnInput] = useState(defaultDates.return);
  const [pickupType, setPickupType] = useState<PickupType>("hub");
  const [datesApplied, setDatesApplied] = useState(false);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [dateError, setDateError] = useState("");
  const [availabilityMap, setAvailabilityMap] = useState<
    Record<string, { available: boolean; reason?: string }>
  >({});
  const [pricingMap, setPricingMap] = useState<Record<string, PriceBreakdown>>({});

  async function handleCheckAvailability(e: React.FormEvent) {
    e.preventDefault();
    setDateError("");

    const pDate = new Date(pickupInput);
    const rDate = new Date(returnInput);
    if (Number.isNaN(pDate.getTime()) || Number.isNaN(rDate.getTime()) || rDate <= pDate) {
      setDateError("Return date & time must be after pickup date & time.");
      return;
    }

    setLoadingAvailability(true);
    try {
      const qs = new URLSearchParams({
        pickupAt: pDate.toISOString(),
        returnAt: rDate.toISOString(),
      });
      const res = await fetch(`/api/vehicles?${qs.toString()}`);
      const data = (await res.json()) as {
        availability: Record<string, { available: boolean; reason?: string }>;
        pricing: Record<string, PriceBreakdown>;
      };
      setAvailabilityMap(data.availability || {});
      setPricingMap(data.pricing || {});
      setDatesApplied(true);
    } catch {
      setDateError("Could not check live availability. Please try again.");
    } finally {
      setLoadingAvailability(false);
    }
  }

  function clearDates() {
    setDatesApplied(false);
    setAvailabilityMap({});
    setPricingMap({});
    setDateError("");
  }

  const filteredVehicles = useMemo(() => {
    const list =
      category === "ALL"
        ? initialVehicles
        : initialVehicles.filter((v) => v.category === category);

    if (!datesApplied) return list;

    return [...list].sort((a, b) => {
      const aAvail = availabilityMap[a.id]?.available ? 1 : 0;
      const bAvail = availabilityMap[b.id]?.available ? 1 : 0;
      return bAvail - aAvail;
    });
  }, [category, initialVehicles, datesApplied, availabilityMap]);

  const availableCount = datesApplied
    ? filteredVehicles.filter((v) => availabilityMap[v.id]?.available).length
    : filteredVehicles.length;

  const querySuffix = datesApplied
    ? `?pickupAt=${encodeURIComponent(new Date(pickupInput).toISOString())}&returnAt=${encodeURIComponent(
        new Date(returnInput).toISOString()
      )}&pickupType=${pickupType}`
    : "";

  return (
    <div>
      {/* Editorial Hero */}
      <section className="border-b border-[#e7e5e0] bg-gradient-to-b from-[#faf9f6] to-[#f4f2ee]">
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-10 sm:px-6 lg:px-8 lg:pt-14">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#0f4c3a]/20 bg-white px-3.5 py-1 text-xs font-medium text-[#0f4c3a]">
              <Sparkles className="h-3.5 w-3.5" />
              Boutique 10-Car Self-Drive Garage • {BRAND.city}
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#141414] sm:text-5xl sm:leading-[1.08]">
              Pick the exact car you see. Zero counters, zero &ldquo;or similar&rdquo;.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-stone-600 sm:text-lg">
              Every one of our 10 privately maintained vehicles is photographed as-is, sanitized
              with a 2-hour turnaround buffer, and handed over with transparent INR pricing and fast
              2-minute digital KYC.
            </p>
          </div>

          {/* Search / Availability Context Bar */}
          <form
            onSubmit={handleCheckAvailability}
            className="mt-8 rounded-2xl border border-[#e7e5e0] bg-white p-4 shadow-sm sm:p-5"
          >
            <div className="grid gap-4 md:grid-cols-12 md:items-end">
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Pickup Date & Time
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5">
                  <Calendar className="h-4 w-4 shrink-0 text-[#0f4c3a]" />
                  <input
                    type="datetime-local"
                    value={pickupInput}
                    onChange={(e) => setPickupInput(e.target.value)}
                    className="w-full bg-transparent text-sm font-medium text-[#141414] outline-none"
                    required
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Return Date & Time
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#0f4c3a]" />
                  <input
                    type="datetime-local"
                    value={returnInput}
                    onChange={(e) => setReturnInput(e.target.value)}
                    className="w-full bg-transparent text-sm font-medium text-[#141414] outline-none"
                    required
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Handover Mode
                </label>
                <div className="mt-1.5 grid grid-cols-2 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-1">
                  <button
                    type="button"
                    onClick={() => setPickupType("hub")}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      pickupType === "hub"
                        ? "bg-white text-[#141414] shadow-xs"
                        : "text-stone-500 hover:text-[#141414]"
                    }`}
                  >
                    Hub Pickup (Free)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickupType("delivery")}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      pickupType === "delivery"
                        ? "bg-white text-[#141414] shadow-xs"
                        : "text-stone-500 hover:text-[#141414]"
                    }`}
                  >
                    Delivery (+₹{BRAND.deliveryFeeInr})
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 md:col-span-3">
                <button
                  type="submit"
                  disabled={loadingAvailability}
                  className="flex-1 rounded-xl bg-[#0f4c3a] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0a382b] disabled:opacity-60"
                >
                  {loadingAvailability ? "Checking Fleet..." : "Check Live Dates"}
                </button>
                {datesApplied && (
                  <button
                    type="button"
                    onClick={clearDates}
                    title="Clear date filter"
                    className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-3 text-stone-600 hover:bg-stone-200/70"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {dateError && (
              <p className="mt-2.5 text-xs font-medium text-red-600">{dateError}</p>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e7e5e0]/80 pt-3 text-xs text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#0f4c3a]" />
                {BRAND.hubAddress} ({BRAND.hubHours})
              </span>
              {datesApplied ? (
                <span className="font-semibold text-[#0f4c3a]">
                  Showing live availability: {availableCount} of {filteredVehicles.length} cars ready
                  for your dates
                </span>
              ) : (
                <span>
                  Browsing all 10 vehicles • Enter dates above to see exact multi-day totals &amp;
                  live slots
                </span>
              )}
            </div>
          </form>
        </div>
      </section>

      {/* Fleet Showroom Grid */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#141414]">
              The 10-Car Showroom
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Click any vehicle to inspect its real calendar, km plans, and protection tiers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  category === cat.id
                    ? "bg-[#141414] text-white"
                    : "border border-[#e7e5e0] bg-white text-stone-600 hover:border-stone-400 hover:text-[#141414]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredVehicles.map((car) => {
            const availInfo = datesApplied ? availabilityMap[car.id] : undefined;
            const isAvailable = datesApplied
              ? Boolean(availInfo?.available)
              : car.status === "active";
            const tripPrice = datesApplied ? pricingMap[car.id] : undefined;

            return (
              <Link
                key={car.id}
                href={`/cars/${car.slug}${querySuffix}`}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all hover:-translate-y-0.5 hover:shadow-md ${
                  isAvailable
                    ? "border-[#e7e5e0]"
                    : "border-stone-200/80 opacity-80"
                }`}
              >
                {/* Studio Car Image Frame */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#f4f2ee]">
                  <img
                    src={car.imageUrl}
                    alt={`${car.year} ${car.makeModel} ${car.trim}`}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />

                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#141414] shadow-xs">
                      {car.category}
                    </span>
                    <span className="rounded-full bg-[#141414]/85 px-2.5 py-1 font-mono text-[10px] font-medium text-white">
                      {car.year}
                    </span>
                  </div>

                  <div className="absolute right-3 top-3">
                    {datesApplied ? (
                      isAvailable ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0f4c3a] px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs">
                          <CheckCircle2 className="h-3 w-3" />
                          Available
                        </span>
                      ) : (
                        <span className="rounded-full bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs">
                          Booked / Buffer
                        </span>
                      )
                    ) : car.status === "maintenance" ? (
                      <span className="rounded-full bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                        In Servicing
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-stone-700 shadow-xs">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {car.rating.toFixed(1)} ({car.tripCount})
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold tracking-tight text-[#141414] group-hover:text-[#0f4c3a]">
                        {car.makeModel}
                      </h3>
                      <p className="text-xs font-medium text-stone-500">
                        {car.trim} • {car.color}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-stone-600">
                    {car.tagline}
                  </p>

                  {/* Spec Strip */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#faf9f6] p-2.5 text-[11px] font-medium text-stone-700">
                    <span className="inline-flex items-center gap-1.5">
                      <Gauge className="h-3.5 w-3.5 text-stone-400" />
                      {car.transmission}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Fuel className="h-3.5 w-3.5 text-stone-400" />
                      {car.fuelType}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-stone-400" />
                      {car.seats} Seats
                    </span>
                  </div>

                  {/* Conflict explanation if booked */}
                  {datesApplied && !isAvailable && availInfo?.reason && (
                    <p className="mt-2.5 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
                      {availInfo.reason}
                    </p>
                  )}

                  {/* Pricing Footer */}
                  <div className="mt-auto flex items-end justify-between border-t border-[#e7e5e0]/80 pt-4 mt-4">
                    {tripPrice ? (
                      <div>
                        <div className="text-[11px] font-medium text-stone-500">
                          {tripPrice.billableDays} day{tripPrice.billableDays > 1 ? "s" : ""} est.
                          total (incl. GST)
                        </div>
                        <div className="font-mono text-lg font-bold text-[#141414]">
                          {formatInr(tripPrice.rentalTotal)}
                        </div>
                        {tripPrice.multiDayDiscountPercent > 0 && (
                          <div className="text-[11px] font-semibold text-[#0f4c3a]">
                            Includes {tripPrice.multiDayDiscountPercent}% multi-day off
                          </div>
                        )}
                      </div>
                    ) : (
                      <div>
                        <div className="text-[11px] font-medium text-stone-500">
                          Weekday rate from
                        </div>
                        <div className="font-mono text-lg font-bold text-[#141414]">
                          {formatInr(car.baseDailyRate)}
                          <span className="text-xs font-normal text-stone-500"> /day</span>
                        </div>
                      </div>
                    )}

                    <span
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                        isAvailable
                          ? "bg-[#141414] text-white group-hover:bg-[#0f4c3a]"
                          : "border border-[#e7e5e0] bg-[#faf9f6] text-stone-600"
                      }`}
                    >
                      {isAvailable ? "Inspect & Book →" : "View Calendar"}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3-Step Flow & Trust Band */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#e7e5e0] bg-white p-6 sm:p-10">
          <div className="grid gap-8 lg:grid-cols-3">
            <div>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0f4c3a]/10 font-mono text-xs font-bold text-[#0f4c3a]">
                01
              </span>
              <h3 className="mt-3 text-base font-semibold text-[#141414]">
                Choose Your Exact Vehicle
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                Every listing is one specific car in our 10-car Bengaluru garage. Check its real
                calendar, pickup mode, and km plan upfront.
              </p>
            </div>
            <div>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0f4c3a]/10 font-mono text-xs font-bold text-[#0f4c3a]">
                02
              </span>
              <h3 className="mt-3 text-base font-semibold text-[#141414]">
                2-Minute DL &amp; ID Upload
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                No tedious pre-browsing signups. Upload your Indian Driving License &amp; Aadhaar/Passport
                at checkout and hold your dates via UPI or Card.
              </p>
            </div>
            <div>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0f4c3a]/10 font-mono text-xs font-bold text-[#0f4c3a]">
                03
              </span>
              <h3 className="mt-3 text-base font-semibold text-[#141414]">
                Owner Verification &amp; Drive
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                We verify your license quickly and send your digital Trip Pass + WhatsApp handover
                PIN. Every car includes FASTag and 24/7 roadside cover.
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#e7e5e0] pt-6 text-xs text-stone-600">
            <div className="flex flex-wrap items-center gap-5">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ShieldCheck className="h-4 w-4 text-[#0f4c3a]" />
                Comprehensive Insurance + Zero-Deductible Option
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Car className="h-4 w-4 text-[#0f4c3a]" />
                120-Min Cleaning &amp; Inspection Buffer Between Trips
              </span>
            </div>
            <Link
              href="/how-it-works"
              className="font-semibold text-[#0f4c3a] hover:underline"
            >
              Read full rental &amp; deposit rules →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
