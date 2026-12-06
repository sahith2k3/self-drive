"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  Lock,
  ShieldCheck,
  Smartphone,
  Upload,
} from "lucide-react";
import { BRAND, formatInr } from "@/lib/brand";
import {
  MILEAGE_PLANS,
  PROTECTION_TIERS,
  calculateTripPrice,
  type MileagePlanId,
  type PickupType,
  type ProtectionTierId,
} from "@/lib/pricing";
import type { Vehicle } from "@/lib/types";

interface BookingFunnelClientProps {
  vehicle: Vehicle;
  pickupAt: string;
  returnAt: string;
  initialPickupType: PickupType;
  initialMileagePlan: MileagePlanId;
  initialProtectionTier: ProtectionTierId;
  initialChildSeat: boolean;
}

export function BookingFunnelClient({
  vehicle,
  pickupAt,
  returnAt,
  initialPickupType,
  initialMileagePlan,
  initialProtectionTier,
  initialChildSeat,
}: BookingFunnelClientProps) {
  const router = useRouter();

  const [pickupType, setPickupType] = useState<PickupType>(initialPickupType);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");

  // Driver & KYC
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [govtIdType, setGovtIdType] = useState<"Aadhaar" | "Passport" | "Voter ID">("Aadhaar");
  const [licenseImagePath, setLicenseImagePath] = useState("");
  const [govtIdImagePath, setGovtIdImagePath] = useState("");
  const [licenseFileName, setLicenseFileName] = useState("");
  const [govtIdFileName, setGovtIdFileName] = useState("");
  const [uploadingField, setUploadingField] = useState<"dl" | "id" | null>(null);

  // Payment & Terms
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "Card" | "NetBanking">("UPI");
  const [upiId, setUpiId] = useState("");
  const [acceptedRules, setAcceptedRules] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const breakdown = useMemo(
    () =>
      calculateTripPrice({
        baseDailyRate: vehicle.baseDailyRate,
        weekendDailyRate: vehicle.weekendDailyRate,
        securityDeposit: vehicle.securityDeposit,
        pickupAt,
        returnAt,
        mileagePlan: initialMileagePlan,
        protectionTier: initialProtectionTier,
        pickupType,
        childSeat: initialChildSeat,
      }),
    [
      vehicle,
      pickupAt,
      returnAt,
      initialMileagePlan,
      initialProtectionTier,
      pickupType,
      initialChildSeat,
    ]
  );

  const mileageObj =
    MILEAGE_PLANS.find((m) => m.id === initialMileagePlan) ?? MILEAGE_PLANS[0];
  const protectionObj =
    PROTECTION_TIERS.find((p) => p.id === initialProtectionTier) ?? PROTECTION_TIERS[0];

  async function handleFileUpload(file: File | undefined, kind: "dl" | "id") {
    if (!file) return;
    setErrorMsg("");
    setUploadingField(kind);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: form });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Upload failed");
      }
      if (kind === "dl") {
        setLicenseImagePath(data.url);
        setLicenseFileName(file.name);
      } else {
        setGovtIdImagePath(data.url);
        setGovtIdFileName(file.name);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not upload document.");
    } finally {
      setUploadingField(null);
    }
  }

  async function handleSubmitBooking(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");

    if (!acceptedRules) {
      setErrorMsg("Please confirm you meet the 21+ age and valid Indian DL requirements.");
      return;
    }

    if (pickupType === "delivery" && !deliveryAddress.trim()) {
      setErrorMsg("Please enter a Bengaluru doorstep delivery address.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleId: vehicle.id,
          pickupAt,
          returnAt,
          pickupType,
          deliveryAddress,
          mileagePlan: initialMileagePlan,
          protectionTier: initialProtectionTier,
          childSeat: initialChildSeat,
          paymentMethod,
          notes,
          customer: {
            fullName,
            phone,
            email,
            licenseNumber,
            govtIdType,
            licenseImagePath,
            govtIdImagePath,
          },
        }),
      });

      const data = (await res.json()) as {
        booking?: { bookingCode: string };
        error?: string;
      };

      if (!res.ok || !data.booking) {
        throw new Error(data.error || "Could not complete booking.");
      }

      router.push(`/trips/${data.booking.bookingCode}?created=1`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Booking failed. Please try again.");
      setSubmitting(false);
    }
  }

  const fmtDateTime = (iso: string) =>
    new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
      <Link
        href={`/cars/${vehicle.slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-[#141414]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Edit dates or km/protection plan
      </Link>

      <div className="mt-3 sm:mt-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#141414] sm:text-3xl">
          Complete Booking &amp; KYC
        </h1>
        <p className="mt-1 text-xs text-stone-600 sm:text-sm">
          Dates are held on submission. Owner verifies Driving License before confirmation.
        </p>
      </div>

      {/* Mobile Top Trip Summary Pill */}
      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#e7e5e0] bg-white p-3.5 lg:hidden">
        <div className="flex items-center gap-3">
          <img
            src={vehicle.imageUrl}
            alt={vehicle.makeModel}
            className="h-12 w-16 rounded-lg bg-[#f4f2ee] object-cover"
          />
          <div>
            <div className="text-sm font-semibold text-[#141414]">{vehicle.makeModel}</div>
            <div className="text-[11px] text-stone-500">
              {breakdown.billableDays}d • {mileageObj.label} • {protectionObj.label}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-stone-500">Total Hold</div>
          <div className="font-mono text-sm font-bold text-[#0f4c3a]">
            {formatInr(breakdown.totalDueNow)}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmitBooking} className="mt-5 grid gap-6 sm:mt-8 lg:grid-cols-12 lg:gap-8">
        {/* Left 7 Cols: Form Sections */}
        <div className="space-y-5 sm:space-y-6 lg:col-span-7">
          {/* Step 1: Handover Details */}
          <section className="rounded-3xl border border-[#e7e5e0] bg-white p-4 sm:p-6">
            <h2 className="text-base font-semibold text-[#141414]">
              1. Handover &amp; Delivery Location
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPickupType("hub")}
                className={`rounded-2xl border p-3.5 text-left text-xs ${
                  pickupType === "hub"
                    ? "border-[#0f4c3a] bg-[#0f4c3a]/5 ring-1 ring-[#0f4c3a]"
                    : "border-[#e7e5e0]"
                }`}
              >
                <div className="font-semibold text-[#141414]">Indiranagar Hub Pickup</div>
                <div className="mt-1 text-stone-500">Free • {BRAND.hubHours}</div>
              </button>
              <button
                type="button"
                onClick={() => setPickupType("delivery")}
                className={`rounded-2xl border p-3.5 text-left text-xs ${
                  pickupType === "delivery"
                    ? "border-[#0f4c3a] bg-[#0f4c3a]/5 ring-1 ring-[#0f4c3a]"
                    : "border-[#e7e5e0]"
                }`}
              >
                <div className="font-semibold text-[#141414]">Doorstep Delivery</div>
                <div className="mt-1 text-stone-500">
                  +{formatInr(BRAND.deliveryFeeInr)} • Within {BRAND.deliveryRadiusKm} km
                </div>
              </button>
            </div>

            {pickupType === "delivery" ? (
              <div className="mt-4">
                <label className="block text-xs font-semibold text-stone-700">
                  Full Delivery Address in {BRAND.city} *
                </label>
                <textarea
                  rows={2}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Flat / House No., Building, Street, Landmark, PIN"
                  className="mt-1.5 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                  required
                />
              </div>
            ) : (
              <div className="mt-4 rounded-xl bg-[#faf9f6] px-3.5 py-2.5 text-xs text-stone-600">
                Pickup Hub: <span className="font-semibold text-[#141414]">{BRAND.hubAddress}</span>
              </div>
            )}
          </section>

          {/* Step 2: Driver Info & KYC */}
          <section className="rounded-3xl border border-[#e7e5e0] bg-white p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#141414]">
                2. Driver Details &amp; Digital KYC
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0f4c3a]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0f4c3a]">
                <Lock className="h-3 w-3" /> Private Encrypted Storage
              </span>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700">
                  Full Name (as on Driving License) *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Siddharth Verma"
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  WhatsApp / Mobile Number *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98450 XXXXX"
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Indian Driving License Number *
                </label>
                <input
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="KA03 20190045128"
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-[#0f4c3a]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Secondary Govt ID Type
                </label>
                <select
                  value={govtIdType}
                  onChange={(e) =>
                    setGovtIdType(e.target.value as "Aadhaar" | "Passport" | "Voter ID")
                  }
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                >
                  <option value="Aadhaar">Aadhaar Card</option>
                  <option value="Passport">Passport</option>
                  <option value="Voter ID">Voter ID</option>
                </select>
              </div>
            </div>

            {/* File Uploads */}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#faf9f6] p-4 text-center hover:border-[#0f4c3a]">
                {licenseImagePath ? (
                  <FileCheck2 className="h-6 w-6 text-[#0f4c3a]" />
                ) : (
                  <Upload className="h-6 w-6 text-stone-400" />
                )}
                <span className="mt-2 text-xs font-semibold text-[#141414]">
                  {uploadingField === "dl"
                    ? "Uploading DL..."
                    : licenseFileName || "Upload Driving License (Front)"}
                </span>
                <span className="mt-0.5 text-[11px] text-stone-500">
                  JPG, PNG, or PDF (Max 5 MB)
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], "dl")}
                />
              </label>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#faf9f6] p-4 text-center hover:border-[#0f4c3a]">
                {govtIdImagePath ? (
                  <FileCheck2 className="h-6 w-6 text-[#0f4c3a]" />
                ) : (
                  <Upload className="h-6 w-6 text-stone-400" />
                )}
                <span className="mt-2 text-xs font-semibold text-[#141414]">
                  {uploadingField === "id"
                    ? "Uploading ID..."
                    : govtIdFileName || `Upload ${govtIdType} Photo`}
                </span>
                <span className="mt-0.5 text-[11px] text-stone-500">
                  Used solely for owner KYC approval
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], "id")}
                />
              </label>
            </div>

            <div className="mt-4">
              <label className="block text-xs font-semibold text-stone-700">
                Trip Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Driving to Coorg, need FASTag balance check"
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2 text-sm outline-none focus:border-[#0f4c3a]"
              />
            </div>
          </section>

          {/* Step 3: Razorpay / UPI Checkout Simulation */}
          <section className="rounded-3xl border border-[#e7e5e0] bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#141414]">
                3. Payment &amp; Security Deposit Hold (Razorpay / UPI)
              </h2>
              <span className="font-mono text-[11px] font-semibold text-stone-500">
                TEST MODE
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: "UPI", label: "UPI / QR", icon: Smartphone },
                  { id: "Card", label: "Debit / Credit", icon: CreditCard },
                  { id: "NetBanking", label: "NetBanking", icon: ShieldCheck },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex flex-col items-center justify-center rounded-2xl border p-3 text-xs font-semibold ${
                      active
                        ? "border-[#0f4c3a] bg-[#0f4c3a]/8 text-[#0f4c3a]"
                        : "border-[#e7e5e0] text-stone-600"
                    }`}
                  >
                    <Icon className="mb-1.5 h-4 w-4" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            {paymentMethod === "UPI" && (
              <div className="mt-4">
                <label className="block text-xs font-semibold text-stone-700">
                  UPI ID (optional for demo authorization)
                </label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@okicici / PhonePe / GPay"
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                />
              </div>
            )}

            <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-xs text-stone-600">
              <input
                type="checkbox"
                checked={acceptedRules}
                onChange={(e) => setAcceptedRules(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#0f4c3a]"
              />
              <span>
                I confirm I am {BRAND.minDriverAge}+ years old with a valid Indian Driving License
                held for at least {BRAND.minLicenseYears} year, and agree to the Full-to-Full fuel
                policy &amp; refundable deposit terms.
              </span>
            </label>

            {errorMsg && (
              <div className="mt-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || uploadingField !== null}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f4c3a] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#0a382b] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? "Securing Vehicle & Submitting KYC..."
                : `Submit Booking Request (${formatInr(breakdown.totalDueNow)})`}
            </button>
          </section>
        </div>

        {/* Right 5 Cols: Sticky Trip Summary (desktop) */}
        <div className="hidden lg:col-span-5 lg:block">
          <div className="sticky top-24 rounded-3xl border border-[#e7e5e0] bg-white p-6">
            <div className="flex items-center gap-4 border-b border-[#e7e5e0] pb-4">
              <img
                src={vehicle.imageUrl}
                alt={vehicle.makeModel}
                className="h-20 w-28 rounded-xl bg-[#f4f2ee] object-cover"
              />
              <div>
                <div className="text-base font-semibold text-[#141414]">
                  {vehicle.year} {vehicle.makeModel}
                </div>
                <div className="text-xs text-stone-500">{vehicle.trim}</div>
                <div className="mt-1 font-mono text-[11px] font-semibold text-[#0f4c3a]">
                  {vehicle.licensePlate}
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-b border-[#e7e5e0] pb-4 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500">Pickup</span>
                <span className="font-semibold text-[#141414]">{fmtDateTime(pickupAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Return</span>
                <span className="font-semibold text-[#141414]">{fmtDateTime(returnAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Kilometre Plan</span>
                <span className="font-semibold text-[#141414]">{mileageObj.kmPerDayLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Protection</span>
                <span className="font-semibold text-[#141414]">{protectionObj.label}</span>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>Trip Rental ({breakdown.billableDays} days + 5% GST)</span>
                <span className="font-mono font-semibold text-[#141414]">
                  {formatInr(breakdown.rentalTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Refundable Security Deposit</span>
                <span className="font-mono font-semibold text-[#141414]">
                  {formatInr(breakdown.securityDeposit)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#e7e5e0] pt-3 text-sm font-bold text-[#141414]">
                <span>Total Authorization</span>
                <span className="font-mono">{formatInr(breakdown.totalDueNow)}</span>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-[#faf9f6] p-3.5 text-[11px] leading-relaxed text-stone-600">
              <strong className="text-[#141414]">How Owner Approval works:</strong> If your
              license verification is rejected or unavailable, 100% of the authorization is
              refunded automatically. Security deposit is refunded within 24 hours of clean return.
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
