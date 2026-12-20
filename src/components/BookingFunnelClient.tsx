"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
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
  type PricingPlanType,
  type ProtectionTierId,
} from "@/lib/pricing";
import type { Customer, PaymentMode, Vehicle } from "@/lib/types";

interface BookingFunnelClientProps {
  vehicle: Vehicle;
  loggedInCustomer: Customer | null;
  codEnabled: boolean;
  deliveryFeeOverride: number;
  pickupAt: string;
  returnAt: string;
  initialPickupType: PickupType;
  initialPricingPlan: PricingPlanType;
  initialMileagePlan: MileagePlanId;
  initialProtectionTier: ProtectionTierId;
  initialChildSeat: boolean;
}

export function BookingFunnelClient({
  vehicle,
  loggedInCustomer,
  codEnabled,
  deliveryFeeOverride,
  pickupAt,
  returnAt,
  initialPickupType,
  initialPricingPlan,
  initialMileagePlan,
  initialProtectionTier,
  initialChildSeat,
}: BookingFunnelClientProps) {
  const router = useRouter();

  const [pickupType, setPickupType] = useState<PickupType>(initialPickupType);
  const [pickupHubLabel, setPickupHubLabel] = useState("Indiranagar 100ft Hub");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");

  // Driver & KYC (auto-populated if signed in via OTP)
  const [fullName, setFullName] = useState(loggedInCustomer?.fullName || "");
  const [phone, setPhone] = useState(loggedInCustomer?.phone || "");
  const [email, setEmail] = useState(loggedInCustomer?.email || "");
  const [licenseNumber, setLicenseNumber] = useState(loggedInCustomer?.licenseNumber || "");
  const [govtIdType, setGovtIdType] = useState<"Aadhaar" | "Passport" | "Voter ID">(
    loggedInCustomer?.govtIdType || "Aadhaar"
  );
  const [licenseImagePath, setLicenseImagePath] = useState(
    loggedInCustomer?.licenseImagePath || ""
  );
  const [govtIdImagePath, setGovtIdImagePath] = useState(loggedInCustomer?.govtIdImagePath || "");
  const [licenseFileName, setLicenseFileName] = useState(
    loggedInCustomer?.licenseImagePath ? "Saved on Profile" : ""
  );
  const [govtIdFileName, setGovtIdFileName] = useState(
    loggedInCustomer?.govtIdImagePath ? "Saved on Profile" : ""
  );
  const [uploadingField, setUploadingField] = useState<"dl" | "id" | null>(null);

  // Payment & Terms
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("online");
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "Card" | "NetBanking">("UPI");
  const [upiId, setUpiId] = useState("");
  const [acceptedRules, setAcceptedRules] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const breakdown = useMemo(
    () =>
      calculateTripPrice({
        hourlyRate: vehicle.hourlyRate,
        baseDailyRate: vehicle.baseDailyRate,
        weekendDailyRate: vehicle.weekendDailyRate,
        outstationDailyRate: vehicle.outstationDailyRate,
        package8hrRate: vehicle.package8hrRate,
        securityDeposit: vehicle.securityDeposit,
        pickupAt,
        returnAt,
        pricingPlan: initialPricingPlan,
        mileagePlan: initialMileagePlan,
        protectionTier: initialProtectionTier,
        pickupType,
        childSeat: initialChildSeat,
        deliveryFeeOverride,
      }),
    [
      vehicle,
      pickupAt,
      returnAt,
      initialPricingPlan,
      initialMileagePlan,
      initialProtectionTier,
      pickupType,
      initialChildSeat,
      deliveryFeeOverride,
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
      setErrorMsg("Please enter a doorstep delivery address.");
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
          pickupHubLabel,
          deliveryAddress,
          pricingPlan: initialPricingPlan,
          mileagePlan: initialMileagePlan,
          protectionTier: initialProtectionTier,
          childSeat: initialChildSeat,
          paymentMode,
          paymentMethod: paymentMode === "cod_deposit" ? "COD Deposit" : paymentMethod,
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
        Edit dates or plan
      </Link>

      <div className="mt-3 sm:mt-4">
        <h1 className="text-xl font-semibold tracking-tight text-[#141414] sm:text-3xl">
          Complete Booking &amp; KYC
        </h1>
        <p className="mt-1 text-xs text-stone-600 sm:text-sm">
          Slot locks on submit. {loggedInCustomer ? "Profile KYC pre-filled from your OTP account." : "Upload DL & ID for quick approval."}
        </p>
      </div>

      {/* Mobile Top Trip Summary Pill */}
      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#e5e0d3] bg-white p-3.5 lg:hidden">
        <div className="flex items-center gap-3">
          <img
            src={vehicle.imageUrl}
            alt={vehicle.makeModel}
            className="h-12 w-16 rounded-lg bg-[#f3efe3] object-cover"
          />
          <div>
            <div className="text-sm font-semibold text-[#141414]">{vehicle.makeModel}</div>
            <div className="text-[11px] text-stone-500">
              {initialPricingPlan.toUpperCase()} • {breakdown.billableDays}d • {protectionObj.label}
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-stone-500">Total Hold</div>
          <div className="font-mono text-sm font-bold text-[#147d73]">
            {formatInr(breakdown.totalDueNow)}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmitBooking} className="mt-5 grid gap-6 sm:mt-8 lg:grid-cols-12 lg:gap-8">
        {/* Left 7 Cols */}
        <div className="space-y-5 sm:space-y-6 lg:col-span-7">
          {/* Handover */}
          <section className="rounded-3xl border border-[#e5e0d3] bg-white p-4 sm:p-6">
            <h2 className="text-base font-semibold text-[#141414]">
              1. Handover &amp; Delivery Location
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPickupType("hub")}
                className={`rounded-2xl border p-3.5 text-left text-xs ${
                  pickupType === "hub"
                    ? "border-[#147d73] bg-[#147d73]/5 ring-1 ring-[#147d73]"
                    : "border-[#e5e0d3]"
                }`}
              >
                <div className="font-semibold text-[#141414]">Hub Pickup</div>
                <div className="mt-1 text-stone-500">Free • {vehicle.city}</div>
              </button>
              <button
                type="button"
                onClick={() => setPickupType("delivery")}
                className={`rounded-2xl border p-3.5 text-left text-xs ${
                  pickupType === "delivery"
                    ? "border-[#147d73] bg-[#147d73]/5 ring-1 ring-[#147d73]"
                    : "border-[#e5e0d3]"
                }`}
              >
                <div className="font-semibold text-[#141414]">Doorstep Delivery</div>
                <div className="mt-1 text-stone-500">
                  +{formatInr(deliveryFeeOverride)} • Within {BRAND.deliveryRadiusKm} km
                </div>
              </button>
            </div>

            {pickupType === "delivery" ? (
              <div className="mt-4">
                <label className="block text-xs font-semibold text-stone-700">
                  Full Delivery Address in {vehicle.city} *
                </label>
                <textarea
                  rows={2}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Flat / House No., Building, Street, Landmark"
                  className="mt-1.5 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2.5 text-sm outline-none focus:border-[#147d73]"
                  required
                />
              </div>
            ) : (
              <div className="mt-4">
                <label className="block text-xs font-semibold text-stone-700">
                  Select Pickup Hub Point
                </label>
                <select
                  value={pickupHubLabel}
                  onChange={(e) => setPickupHubLabel(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2.5 text-sm outline-none focus:border-[#147d73]"
                >
                  <option value="Indiranagar 100ft Hub">Indiranagar 100ft Road Hub (Main)</option>
                  <option value="Koramangala 4th Block Hub">Koramangala 4th Block Parking Lot</option>
                  <option value="Kempegowda Airport Meet-Point">Airport Express Meet-Point</option>
                </select>
              </div>
            )}
          </section>

          {/* Driver Info & KYC */}
          <section className="rounded-3xl border border-[#e5e0d3] bg-white p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#141414]">
                2. Driver Details &amp; KYC
              </h2>
              {loggedInCustomer ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#147d73]/10 px-2.5 py-1 text-[11px] font-semibold text-[#147d73]">
                  OTP Signed In ({loggedInCustomer.kycStatus.toUpperCase()})
                </span>
              ) : (
                <Link
                  href="/account"
                  className="inline-flex items-center gap-1 rounded-full bg-[#faf7ee] px-2.5 py-1 text-[11px] font-semibold text-[#147d73] hover:underline"
                >
                  <Lock className="h-3 w-3" /> Have OTP account? Sign in
                </Link>
              )}
            </div>

            <div className="mt-4 grid gap-3.5 sm:grid-cols-2 sm:gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700">
                  Full Name (as on Driving License) *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Siddharth Verma"
                  className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2.5 text-sm outline-none focus:border-[#147d73]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98450 XXXXX"
                  className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2.5 text-sm outline-none focus:border-[#147d73]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">Email *</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2.5 text-sm outline-none focus:border-[#147d73]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  Driving License Number *
                </label>
                <input
                  type="text"
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="KA03 20190045128"
                  className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-[#147d73]"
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
                  className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2.5 text-sm outline-none focus:border-[#147d73]"
                >
                  <option value="Aadhaar">Aadhaar Card</option>
                  <option value="Passport">Passport</option>
                  <option value="Voter ID">Voter ID</option>
                </select>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#faf7ee] p-3.5 text-center hover:border-[#147d73]">
                {licenseImagePath ? (
                  <FileCheck2 className="h-5 w-5 text-[#147d73]" />
                ) : (
                  <Upload className="h-5 w-5 text-stone-400" />
                )}
                <span className="mt-1.5 text-xs font-semibold text-[#141414]">
                  {uploadingField === "dl"
                    ? "Uploading DL..."
                    : licenseFileName || "Upload Driving License"}
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], "dl")}
                />
              </label>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#faf7ee] p-3.5 text-center hover:border-[#147d73]">
                {govtIdImagePath ? (
                  <FileCheck2 className="h-5 w-5 text-[#147d73]" />
                ) : (
                  <Upload className="h-5 w-5 text-stone-400" />
                )}
                <span className="mt-1.5 text-xs font-semibold text-[#141414]">
                  {uploadingField === "id"
                    ? "Uploading ID..."
                    : govtIdFileName || `Upload ${govtIdType}`}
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
                placeholder="e.g. Driving to Coorg"
                className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2 text-sm outline-none focus:border-[#147d73]"
              />
            </div>
          </section>

          {/* Payment Mode: Online vs COD Deposit */}
          <section className="rounded-3xl border border-[#e5e0d3] bg-white p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#141414]">
                3. Payment Mode
              </h2>
              <span className="font-mono text-[11px] font-semibold text-stone-500">
                DEMO GATEWAY
              </span>
            </div>

            <div className={`mt-3.5 grid gap-2.5 ${codEnabled ? "grid-cols-2" : "grid-cols-1"}`}>
              <button
                type="button"
                onClick={() => setPaymentMode("online")}
                className={`rounded-2xl border p-3 text-left text-xs ${
                  paymentMode === "online"
                    ? "border-[#147d73] bg-[#147d73]/8 ring-1 ring-[#147d73]"
                    : "border-[#e5e0d3]"
                }`}
              >
                <div className="font-semibold text-[#141414]">Online Payment</div>
                <div className="mt-0.5 text-[11px] text-stone-500">UPI, Card, NetBanking</div>
              </button>
              {codEnabled && (
                <button
                  type="button"
                  onClick={() => setPaymentMode("cod_deposit")}
                  className={`rounded-2xl border p-3 text-left text-xs ${
                    paymentMode === "cod_deposit"
                      ? "border-[#147d73] bg-[#147d73]/8 ring-1 ring-[#147d73]"
                      : "border-[#e5e0d3]"
                  }`}
                >
                  <div className="flex items-center gap-1 font-semibold text-[#141414]">
                    <Banknote className="h-3.5 w-3.5 text-[#147d73]" /> COD Deposit
                  </div>
                  <div className="mt-0.5 text-[11px] text-stone-500">Pay deposit at handover</div>
                </button>
              )}
            </div>

            {paymentMode === "online" && (
              <>
                <div className="mt-3.5 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "UPI", label: "UPI / QR", icon: Smartphone },
                      { id: "Card", label: "Card", icon: CreditCard },
                      { id: "NetBanking", label: "NetBank", icon: ShieldCheck },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    const active = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`flex flex-col items-center justify-center rounded-2xl border p-2.5 text-xs font-semibold ${
                          active
                            ? "border-[#147d73] bg-[#147d73]/8 text-[#147d73]"
                            : "border-[#e5e0d3] text-stone-600"
                        }`}
                      >
                        <Icon className="mb-1 h-4 w-4" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>

                {paymentMethod === "UPI" && (
                  <div className="mt-3">
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@okicici (optional in demo)"
                      className="w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2.5 text-sm outline-none focus:border-[#147d73]"
                    />
                  </div>
                )}
              </>
            )}

            <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-xs text-stone-600">
              <input
                type="checkbox"
                checked={acceptedRules}
                onChange={(e) => setAcceptedRules(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#147d73]"
              />
              <span>
                I confirm I am {BRAND.minDriverAge}+ with a valid Driving License and agree to
                upload 4 start/end trip photos at handover.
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
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#147d73] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#0e6159] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? "Submitting Booking..."
                : `Submit Booking Request (${formatInr(breakdown.totalDueNow)})`}
            </button>
          </section>
        </div>

        {/* Desktop Sticky Trip Summary */}
        <div className="hidden lg:col-span-5 lg:block">
          <div className="sticky top-24 rounded-3xl border border-[#e5e0d3] bg-white p-6">
            <div className="flex items-center gap-4 border-b border-[#e5e0d3] pb-4">
              <img
                src={vehicle.imageUrl}
                alt={vehicle.makeModel}
                className="h-20 w-28 rounded-xl bg-[#f3efe3] object-cover"
              />
              <div>
                <div className="text-base font-semibold text-[#141414]">
                  {vehicle.year} {vehicle.makeModel}
                </div>
                <div className="text-xs text-stone-500">{vehicle.trim}</div>
                <div className="mt-1 font-mono text-[11px] font-semibold text-[#147d73]">
                  {vehicle.licensePlate}
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-b border-[#e5e0d3] pb-4 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500">Pickup</span>
                <span className="font-semibold text-[#141414]">{fmtDateTime(pickupAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Return</span>
                <span className="font-semibold text-[#141414]">{fmtDateTime(returnAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Plan</span>
                <span className="font-semibold uppercase text-[#141414]">
                  {initialPricingPlan.replace("_", " ")} • {mileageObj.label}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Protection</span>
                <span className="font-semibold text-[#141414]">{protectionObj.label}</span>
              </div>
            </div>

            <div className="mt-4 space-y-2 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>Trip Rental ({breakdown.billableDays}d + 5% GST)</span>
                <span className="font-mono font-semibold text-[#141414]">
                  {formatInr(breakdown.rentalTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Refundable Deposit</span>
                <span className="font-mono font-semibold text-[#141414]">
                  {formatInr(breakdown.securityDeposit)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#e5e0d3] pt-3 text-sm font-bold text-[#141414]">
                <span>Total Authorization</span>
                <span className="font-mono">{formatInr(breakdown.totalDueNow)}</span>
              </div>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
