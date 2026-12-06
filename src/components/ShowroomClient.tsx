"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  Clock,
  MapPin,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { BRAND, formatInr } from "@/lib/brand";
import type { PriceBreakdown, PickupType } from "@/lib/pricing";
import type { Vehicle, VehicleCategory } from "@/lib/types";

interface ShowroomClientProps {
  initialVehicles: Vehicle[];
}

const CATEGORIES: Array<{ id: "ALL" | VehicleCategory; label: string }> = [
  { id: "ALL", label: "All (10)" },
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
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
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
      setMobileSearchOpen(false);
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

  const shortRangeSummary = useMemo(() => {
    const p = new Date(pickupInput);
    const r = new Date(returnInput);
    const fmt = (d: Date) =>
      d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    return `${fmt(p)} – ${fmt(r)} • ${pickupType === "hub" ? "Hub" : "Delivery"}`;
  }, [pickupInput, returnInput, pickupType]);

  return (
    <div>
      {/* Editorial Hero — Compact on mobile so cars show above the fold */}
      <section className="border-b border-[#e7e5e0] bg-gradient-to-b from-[#faf9f6] to-[#f4f2ee]">
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-6 sm:px-6 sm:pb-12 sm:pt-12 lg:px-8">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#0f4c3a]/20 bg-white px-3 py-1 text-[11px] font-medium text-[#0f4c3a] sm:text-xs">
              <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              10-Car Boutique Garage • {BRAND.city}
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#141414] sm:mt-4 sm:text-5xl sm:leading-[1.08]">
              Pick the exact car you see. Zero counters.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-stone-600 sm:mt-4 sm:text-lg">
              10 privately maintained cars with exact-vehicle guarantee, transparent INR pricing,
              and 2-minute digital KYC.
            </p>
          </div>

          {/* Mobile Compact Date Pill Trigger */}
          <div className="mt-4 md:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileSearchOpen((o) => !o)}
                className="flex flex-1 items-center justify-between rounded-2xl border border-[#e7e5e0] bg-white px-4 py-3 text-left shadow-xs"
              >
                <div className="flex items-center gap-2.5">
                  <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#0f4c3a]" />
                  <div>
                    <div className="text-xs font-semibold text-[#141414]">
                      {datesApplied ? shortRangeSummary : "Check Live Dates & Totals"}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      {datesApplied
                        ? `${availableCount} of ${filteredVehicles.length} cars ready`
                        : "Tap to select pickup & return"}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-stone-500 transition-transform ${
                    mobileSearchOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {datesApplied && (
                <button
                  type="button"
                  onClick={clearDates}
                  aria-label="Clear dates"
                  className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5 text-stone-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Availability Search Form (Collapsible on mobile, always open on md+) */}
          <form
            onSubmit={handleCheckAvailability}
            className={`${
              mobileSearchOpen ? "mt-3 block" : "hidden"
            } rounded-2xl border border-[#e7e5e0] bg-white p-4 shadow-sm sm:p-5 md:mt-8 md:block`}
          >
            <div className="grid gap-3.5 md:grid-cols-12 md:items-end md:gap-4">
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Pickup Date &amp; Time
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
                  Return Date &amp; Time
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
                    className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                      pickupType === "hub"
                        ? "bg-white text-[#141414] shadow-xs"
                        : "text-stone-500 hover:text-[#141414]"
                    }`}
                  >
                    Hub (Free)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickupType("delivery")}
                    className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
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
                  {loadingAvailability ? "Checking..." : "Check Live Dates"}
                </button>
                {datesApplied && (
                  <button
                    type="button"
                    onClick={clearDates}
                    title="Clear date filter"
                    className="hidden rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-3 text-stone-600 hover:bg-stone-200/70 md:inline-flex"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {dateError && (
              <p className="mt-2.5 text-xs font-medium text-red-600">{dateError}</p>
            )}

            <div className="mt-3 hidden flex-wrap items-center justify-between gap-2 border-t border-[#e7e5e0]/80 pt-3 text-xs text-stone-500 md:flex">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#0f4c3a]" />
                {BRAND.hubAddress} ({BRAND.hubHours})
              </span>
              {datesApplied ? (
                <span className="font-semibold text-[#0f4c3a]">
                  Showing live availability: {availableCount} of {filteredVehicles.length} cars ready
                </span>
              ) : (
                <span>Browsing all 10 vehicles • Enter dates for exact totals</span>
              )}
            </div>
          </form>
        </div>
      </section>

      {/* Fleet Showroom Grid */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-10 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[#141414] sm:text-2xl">
              The 10-Car Showroom
            </h2>
            <p className="mt-0.5 hidden text-sm text-stone-600 sm:block">
              Click any vehicle to inspect its real calendar, km plans, and protection tiers.
            </p>
          </div>

          {/* Single-row horizontal scroll on mobile */}
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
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

        <div className="mt-5 grid gap-4 sm:mt-7 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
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
                  isAvailable ? "border-[#e7e5e0]" : "border-stone-200/80 opacity-80"
                }`}
              >
                {/* Studio Car Image Frame */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#f4f2ee]">
                  <img
                    src={car.imageUrl}
                    alt={`${car.year} ${car.makeModel} ${car.trim}`}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />

                  <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#141414] shadow-xs">
                    {car.category}
                  </span>

                  <div className="absolute right-3 top-3">
                    {datesApplied ? (
                      isAvailable ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0f4c3a] px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs">
                          <CheckCircle2 className="h-3 w-3" />
                          Available
                        </span>
                      ) : (
                        <span className="rounded-full bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs">
                          Booked
                        </span>
                      )
                    ) : car.status === "maintenance" ? (
                      <span className="rounded-full bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                        Servicing
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-stone-700 shadow-xs">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {car.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Clean Card Body */}
                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div>
                    <h3 className="text-base font-semibold tracking-tight text-[#141414] group-hover:text-[#0f4c3a] sm:text-lg">
                      {car.makeModel}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-stone-500">
                      {car.trim} • {car.year}
                    </p>
                  </div>

                  {/* Single concise spec line instead of 3 boxed pills */}
                  <div className="mt-2.5 text-xs font-medium text-stone-600">
                    {car.transmission} • {car.fuelType} • {car.seats} Seats
                  </div>

                  <p className="mt-2 hidden line-clamp-2 text-xs leading-relaxed text-stone-500 sm:block">
                    {car.tagline}
                  </p>

                  {/* Conflict explanation if booked */}
                  {datesApplied && !isAvailable && availInfo?.reason && (
                    <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
                      {availInfo.reason}
                    </p>
                  )}

                  {/* Pricing Footer */}
                  <div className="mt-4 flex items-center justify-between border-t border-[#e7e5e0]/80 pt-3.5 sm:mt-auto sm:pt-4">
                    {tripPrice ? (
                      <div>
                        <div className="text-[11px] font-medium text-stone-500">
                          {tripPrice.billableDays}d total (incl. GST)
                        </div>
                        <div className="font-mono text-base font-bold text-[#141414] sm:text-lg">
                          {formatInr(tripPrice.rentalTotal)}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="text-[11px] font-medium text-stone-500">From</div>
                        <div className="font-mono text-base font-bold text-[#141414] sm:text-lg">
                          {formatInr(car.baseDailyRate)}
                          <span className="text-xs font-normal text-stone-500">/day</span>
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
                      {isAvailable ? "Book →" : "Calendar"}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3-Step Flow & Trust Band */}
      <section className="mx-auto mt-10 max-w-7xl px-4 sm:mt-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5 sm:p-10">
          <div className="grid gap-6 sm:gap-8 lg:grid-cols-3">
            <div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0f4c3a]/10 font-mono text-xs font-bold text-[#0f4c3a]">
                01
              </span>
              <h3 className="mt-2.5 text-sm font-semibold text-[#141414] sm:text-base">
                Choose Your Exact Vehicle
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
                Every listing is one specific car in our 10-car garage. Check its real calendar and
                km plan upfront.
              </p>
            </div>
            <div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0f4c3a]/10 font-mono text-xs font-bold text-[#0f4c3a]">
                02
              </span>
              <h3 className="mt-2.5 text-sm font-semibold text-[#141414] sm:text-base">
                2-Minute DL &amp; ID Upload
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
                Upload your Driving License &amp; Aadhaar/Passport right at checkout and hold your
                dates via UPI or Card.
              </p>
            </div>
            <div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0f4c3a]/10 font-mono text-xs font-bold text-[#0f4c3a]">
                03
              </span>
              <h3 className="mt-2.5 text-sm font-semibold text-[#141414] sm:text-base">
                Owner Verification &amp; Drive
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
                We verify your license quickly and send your digital Trip Pass. FASTag &amp; 24/7
                roadside cover included.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#e7e5e0] pt-5 text-xs text-stone-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ShieldCheck className="h-4 w-4 text-[#0f4c3a]" />
                Zero-Deductible Option
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Car className="h-4 w-4 text-[#0f4c3a]" />
                120-Min Cleaning Buffer
              </span>
            </div>
            <Link href="/how-it-works" className="font-semibold text-[#0f4c3a] hover:underline">
              Rules &amp; deposit SLA →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
