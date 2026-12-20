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
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  X,
} from "lucide-react";
import { BRAND, formatInr } from "@/lib/brand";
import { BrandLogo } from "@/components/BrandLogo";
import {
  PRICING_PLAN_OPTIONS,
  type PickupType,
  type PriceBreakdown,
  type PricingPlanType,
} from "@/lib/pricing";
import type { MasterData, Vehicle, VehicleCategory } from "@/lib/types";

interface ShowroomClientProps {
  initialVehicles: Vehicle[];
  masterData: MasterData;
}

const CATEGORIES: Array<{ id: "ALL" | VehicleCategory; label: string }> = [
  { id: "ALL", label: "All" },
  { id: "SUV", label: "SUVs" },
  { id: "MPV", label: "7-Seater MPVs" },
  { id: "Hatchback", label: "Hatchbacks" },
  { id: "Sedan", label: "Sedans" },
];

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:00`;
}

export function ShowroomClient({ initialVehicles, masterData }: ShowroomClientProps) {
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

  const [selectedCity, setSelectedCity] = useState<string>("Bengaluru");
  const [category, setCategory] = useState<"ALL" | VehicleCategory>("ALL");
  const [brandFilter, setBrandFilter] = useState<string>("ALL");
  const [transmissionFilter, setTransmissionFilter] = useState<string>("ALL");
  const [fuelFilter, setFuelFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [pricingPlan, setPricingPlan] = useState<PricingPlanType>("daily");

  const [pickupInput, setPickupInput] = useState(defaultDates.pickup);
  const [returnInput, setReturnInput] = useState(defaultDates.return);
  const [pickupType, setPickupType] = useState<PickupType>("hub");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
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
        pricingPlan,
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
    const q = searchQuery.trim().toLowerCase();
    const list = initialVehicles.filter((v) => {
      if (selectedCity !== "ALL" && v.city !== selectedCity) return false;
      if (category !== "ALL" && v.category !== category) return false;
      if (brandFilter !== "ALL" && v.brand !== brandFilter) return false;
      if (transmissionFilter !== "ALL" && v.transmission !== transmissionFilter) return false;
      if (fuelFilter !== "ALL" && v.fuelType !== fuelFilter) return false;
      if (q) {
        const hay = `${v.makeModel} ${v.trim} ${v.brand} ${v.licensePlate} ${v.vendorName || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!datesApplied) return list;

    return [...list].sort((a, b) => {
      const aAvail = availabilityMap[a.id]?.available ? 1 : 0;
      const bAvail = availabilityMap[b.id]?.available ? 1 : 0;
      return bAvail - aAvail;
    });
  }, [
    initialVehicles,
    selectedCity,
    category,
    brandFilter,
    transmissionFilter,
    fuelFilter,
    searchQuery,
    datesApplied,
    availabilityMap,
  ]);

  const availableCount = datesApplied
    ? filteredVehicles.filter((v) => availabilityMap[v.id]?.available).length
    : filteredVehicles.length;

  const querySuffix = datesApplied
    ? `?pickupAt=${encodeURIComponent(new Date(pickupInput).toISOString())}&returnAt=${encodeURIComponent(
        new Date(returnInput).toISOString()
      )}&pickupType=${pickupType}&pricingPlan=${pricingPlan}`
    : `?pricingPlan=${pricingPlan}`;

  const shortRangeSummary = useMemo(() => {
    const p = new Date(pickupInput);
    const r = new Date(returnInput);
    const fmt = (d: Date) =>
      d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    return `${fmt(p)} – ${fmt(r)} • ${selectedCity}`;
  }, [pickupInput, returnInput, selectedCity]);

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-[#e5e0d3] bg-gradient-to-b from-[#faf6ea] via-[#f7f3e7] to-[#f3efe3]">
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-6 sm:px-6 sm:pb-10 sm:pt-11 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#147d73]/25 bg-white px-3 py-1 text-[11px] font-medium text-[#147d73] sm:text-xs">
                <Sparkles className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                {BRAND.name} • {BRAND.motto} • {selectedCity === "ALL" ? "All Cities" : selectedCity}
              </div>
              <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#141414] sm:mt-4 sm:text-4xl lg:text-5xl sm:leading-[1.08]">
                Book verified self-drive cars by hour, day, or trip.
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-stone-600 sm:mt-3 sm:text-base">
                Browse exact cars with RC, Insurance &amp; PUC verified, 4-photo digital trip
                handovers, and live GPS tracking.
              </p>
            </div>
            <BrandLogo variant="stacked" className="hidden lg:inline-flex" />
          </div>

          {/* Mobile Compact Date Trigger */}
          <div className="mt-4 md:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileSearchOpen((o) => !o)}
                className="flex flex-1 items-center justify-between rounded-2xl border border-[#e5e0d3] bg-white px-4 py-3 text-left shadow-xs"
              >
                <div className="flex items-center gap-2.5">
                  <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#147d73]" />
                  <div>
                    <div className="text-xs font-semibold text-[#141414]">
                      {datesApplied ? shortRangeSummary : "Dates, City & Pricing Plan"}
                    </div>
                    <div className="text-[11px] text-stone-500">
                      {datesApplied
                        ? `${availableCount} of ${filteredVehicles.length} ready`
                        : "Tap to check live availability"}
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
                  className="rounded-2xl border border-[#e5e0d3] bg-white p-3.5 text-stone-600"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Unified Availability & City Context Bar */}
          <form
            onSubmit={handleCheckAvailability}
            className={`${
              mobileSearchOpen ? "mt-3 block" : "hidden"
            } rounded-2xl border border-[#e5e0d3] bg-white p-4 shadow-sm sm:p-5 md:mt-7 md:block`}
          >
            <div className="grid gap-3.5 md:grid-cols-12 md:items-end md:gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  City
                </label>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2.5 text-sm font-medium outline-none"
                >
                  <option value="ALL">All Cities</option>
                  {masterData.cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Pickup
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2.5">
                  <Calendar className="h-4 w-4 shrink-0 text-[#147d73]" />
                  <input
                    type="datetime-local"
                    value={pickupInput}
                    onChange={(e) => setPickupInput(e.target.value)}
                    className="w-full bg-transparent text-xs font-medium text-[#141414] outline-none sm:text-sm"
                    required
                  />
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Return
                </label>
                <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#147d73]" />
                  <input
                    type="datetime-local"
                    value={returnInput}
                    onChange={(e) => setReturnInput(e.target.value)}
                    className="w-full bg-transparent text-xs font-medium text-[#141414] outline-none sm:text-sm"
                    required
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  Plan
                </label>
                <select
                  value={pricingPlan}
                  onChange={(e) => setPricingPlan(e.target.value as PricingPlanType)}
                  className="mt-1.5 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2.5 text-sm font-medium outline-none"
                >
                  {PRICING_PLAN_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 md:col-span-2">
                <button
                  type="submit"
                  disabled={loadingAvailability}
                  className="flex-1 rounded-xl bg-[#147d73] px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0e6159] disabled:opacity-60"
                >
                  {loadingAvailability ? "..." : "Check Dates"}
                </button>
                {datesApplied && (
                  <button
                    type="button"
                    onClick={clearDates}
                    title="Clear date filter"
                    className="hidden rounded-xl border border-[#e5e0d3] bg-[#faf7ee] p-2.5 text-stone-600 md:inline-flex"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {dateError && <p className="mt-2 text-xs font-medium text-red-600">{dateError}</p>}

            <div className="mt-3 hidden items-center justify-between gap-2 border-t border-[#e5e0d3]/80 pt-3 text-xs text-stone-500 md:flex">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#147d73]" />
                  Handover:
                </span>
                <button
                  type="button"
                  onClick={() => setPickupType("hub")}
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    pickupType === "hub" ? "bg-[#147d73] text-white" : "bg-[#faf7ee]"
                  }`}
                >
                  Hub Pickup (Free)
                </button>
                <button
                  type="button"
                  onClick={() => setPickupType("delivery")}
                  className={`rounded-full px-2.5 py-0.5 font-semibold ${
                    pickupType === "delivery" ? "bg-[#147d73] text-white" : "bg-[#faf7ee]"
                  }`}
                >
                  Doorstep (+₹{BRAND.deliveryFeeInr})
                </button>
              </div>
              {datesApplied ? (
                <span className="font-semibold text-[#147d73]">
                  {availableCount} of {filteredVehicles.length} cars ready
                </span>
              ) : (
                <span>Hourly, Daily, 8h Package &amp; Outstation rates available</span>
              )}
            </div>
          </form>
        </div>
      </section>

      {/* Fleet Showroom & Clean Search/Filter Controls */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-9 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[#141414] sm:text-2xl">
              Available Fleet ({filteredVehicles.length})
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-[#e5e0d3] bg-white px-3 py-2 sm:w-64 sm:flex-none">
              <Search className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search model or plate (KA-03...)"
                className="w-full bg-transparent text-xs outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setMoreFiltersOpen((o) => !o)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                moreFiltersOpen ||
                brandFilter !== "ALL" ||
                transmissionFilter !== "ALL" ||
                fuelFilter !== "ALL"
                  ? "border-[#147d73] bg-[#147d73]/8 text-[#147d73]"
                  : "border-[#e5e0d3] bg-white text-stone-700"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </button>
          </div>
        </div>

        {/* Expandable Brand / Transmission / Fuel Filters */}
        {moreFiltersOpen && (
          <div className="mt-3 grid gap-3 rounded-2xl border border-[#e5e0d3] bg-white p-4 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-stone-500">Brand</label>
              <select
                value={brandFilter}
                onChange={(e) => setBrandFilter(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2 text-xs font-medium"
              >
                <option value="ALL">All Brands</option>
                {masterData.brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-stone-500">Transmission</label>
              <select
                value={transmissionFilter}
                onChange={(e) => setTransmissionFilter(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2 text-xs font-medium"
              >
                <option value="ALL">Any Transmission</option>
                <option value="Automatic">Automatic</option>
                <option value="Manual">Manual</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-stone-500">Fuel Type</label>
              <select
                value={fuelFilter}
                onChange={(e) => setFuelFilter(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2 text-xs font-medium"
              >
                <option value="ALL">Any Fuel</option>
                {masterData.fuelTypes.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Single-row Category Pills */}
        <div className="no-scrollbar -mx-4 mt-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 sm:pb-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                category === cat.id
                  ? "bg-[#141414] text-white"
                  : "border border-[#e5e0d3] bg-white text-stone-600 hover:border-stone-400 hover:text-[#141414]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Vehicle Cards */}
        {filteredVehicles.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-[#e5e0d3] bg-white p-8 text-center text-sm text-stone-600">
            No cars match your current filters. Try clearing city, brand, or plate search.
          </div>
        ) : (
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
                    isAvailable ? "border-[#e5e0d3]" : "border-stone-200/80 opacity-80"
                  }`}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#f3efe3]">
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
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#147d73] px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs">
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

                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold tracking-tight text-[#141414] group-hover:text-[#147d73] sm:text-lg">
                          {car.makeModel}
                        </h3>
                        <p className="mt-0.5 text-xs font-medium text-stone-500">
                          {car.trim} • <span className="font-mono">{car.licensePlate}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5 text-xs font-medium text-stone-600">
                      {car.transmission} • {car.fuelType} • {car.seats} Seats • {car.kmLimitDaily} km/d
                    </div>

                    <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-500">
                      <Store className="h-3 w-3 text-[#147d73]" />
                      <span>{car.vendorName || "OWNCARS Flagship Garage"}</span>
                    </div>

                    {datesApplied && !isAvailable && availInfo?.reason && (
                      <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
                        {availInfo.reason}
                      </p>
                    )}

                    <div className="mt-4 flex items-center justify-between border-t border-[#e5e0d3]/80 pt-3.5 sm:mt-auto sm:pt-4">
                      {tripPrice ? (
                        <div>
                          <div className="text-[11px] font-medium text-stone-500">
                            {pricingPlan.replace("_", " ").toUpperCase()} ({tripPrice.billableDays}d)
                          </div>
                          <div className="font-mono text-base font-bold text-[#141414] sm:text-lg">
                            {formatInr(tripPrice.rentalTotal)}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="text-[11px] font-medium text-stone-500">
                            {formatInr(car.hourlyRate)}/hr • Day from
                          </div>
                          <div className="flex items-baseline gap-1.5 font-mono text-base font-bold text-[#141414] sm:text-lg">
                            <span>
                              {formatInr(car.baseDailyRate)}
                              <span className="text-xs font-normal text-stone-500">/day</span>
                            </span>
                            {car.weekendDailyRate > car.baseDailyRate && (
                              <span className="text-xs font-normal text-stone-400 line-through">
                                {formatInr(car.weekendDailyRate)}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      <span
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                          isAvailable
                            ? "bg-[#141414] text-white group-hover:bg-[#147d73]"
                            : "border border-[#e5e0d3] bg-[#faf7ee] text-stone-600"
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
        )}
      </section>

      {/* 3-Step Flow */}
      <section className="mx-auto mt-10 max-w-7xl px-4 sm:mt-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#e5e0d3] bg-white p-5 sm:p-9">
          <div className="grid gap-6 sm:gap-8 lg:grid-cols-3">
            <div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#147d73]/10 font-mono text-xs font-bold text-[#147d73]">
                01
              </span>
              <h3 className="mt-2.5 text-sm font-semibold text-[#141414] sm:text-base">
                OTP Verify &amp; Pick Your Plan
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
                Book by Hour, Day, 8h Package, or Outstation from verified local vendors.
              </p>
            </div>
            <div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#147d73]/10 font-mono text-xs font-bold text-[#147d73]">
                02
              </span>
              <h3 className="mt-2.5 text-sm font-semibold text-[#141414] sm:text-base">
                4-Photo Start &amp; Live GPS
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
                Snap 4 quick start photos (front, rear, dash KM, fuel) so vendor approves handover
                and activates GPS tracking.
              </p>
            </div>
            <div>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#147d73]/10 font-mono text-xs font-bold text-[#147d73]">
                03
              </span>
              <h3 className="mt-2.5 text-sm font-semibold text-[#141414] sm:text-base">
                Extend Anytime &amp; Instant Bill
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
                Extend active trips by hour/day and settle extra KM or fees with a downloadable GST
                invoice.
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#e5e0d3] pt-5 text-xs text-stone-600">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ShieldCheck className="h-4 w-4 text-[#147d73]" />
                RC, Insurance &amp; PUC Verified
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Car className="h-4 w-4 text-[#147d73]" />
                List your own car on <Link href="/vendor" className="underline">Vendor Portal</Link>
              </span>
            </div>
            <Link href="/how-it-works" className="font-semibold text-[#147d73] hover:underline">
              Rules &amp; deposit SLA →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
