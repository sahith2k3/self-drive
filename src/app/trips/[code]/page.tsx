import { notFound } from "next/navigation";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { getBookingByCode } from "@/lib/db";
import { BRAND, formatInr, getWhatsAppLink } from "@/lib/brand";
import { MILEAGE_PLANS, PROTECTION_TIERS } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function TripPassPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  const booking = getBookingByCode(code);

  if (!booking) {
    notFound();
  }

  const mileage = MILEAGE_PLANS.find((m) => m.id === booking.mileagePlan);
  const protection = PROTECTION_TIERS.find((p) => p.id === booking.protectionTier);

  const statusConfig = {
    pending_hold: {
      label: "Payment Hold Pending",
      badgeClass: "bg-amber-100 text-amber-800",
      icon: Clock,
      message: "Awaiting payment authorization.",
    },
    pending_approval: {
      label: "Pending Owner KYC Approval",
      badgeClass: "bg-amber-100 text-amber-900",
      icon: Clock,
      message:
        "Your dates are held! Our owner is verifying your Driving License and ID. You will receive final WhatsApp confirmation shortly.",
    },
    confirmed: {
      label: "Confirmed & Ready",
      badgeClass: "bg-emerald-100 text-[#0f4c3a]",
      icon: CheckCircle2,
      message:
        "KYC verified and vehicle reserved! Present your original Driving License at handover.",
    },
    active: {
      label: "Trip In Progress",
      badgeClass: "bg-blue-100 text-blue-900",
      icon: ShieldCheck,
      message: "Drive safe! 24/7 roadside assistance is active for your trip.",
    },
    completed: {
      label: "Trip Completed",
      badgeClass: "bg-stone-200 text-stone-800",
      icon: CheckCircle2,
      message: "Thank you for driving with us. Deposit refund is processed within 24 hours.",
    },
    cancelled: {
      label: "Cancelled & Refunded",
      badgeClass: "bg-rose-100 text-rose-800",
      icon: XCircle,
      message: "This booking was cancelled. Any authorized amount has been released.",
    },
  }[booking.status];

  const StatusIcon = statusConfig.icon;
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      {query.created === "1" && (
        <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-[#0f4c3a]">
          <strong>Booking request submitted!</strong> Your slot is reserved under code{" "}
          <span className="font-mono font-bold">{booking.bookingCode}</span> while we verify your
          Driving License.
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border border-[#e7e5e0] bg-white shadow-xs">
        <div className="border-b border-[#e7e5e0] bg-[#faf9f6] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Digital Trip Pass
              </div>
              <h1 className="mt-1 font-mono text-2xl font-bold text-[#141414]">
                {booking.bookingCode}
              </h1>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${statusConfig.badgeClass}`}
            >
              <StatusIcon className="h-3.5 w-3.5" />
              {statusConfig.label}
            </span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-stone-600">{statusConfig.message}</p>
        </div>

        <div className="space-y-6 p-6">
          {/* Vehicle Card */}
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#e7e5e0] p-4">
            <img
              src={booking.vehicle.imageUrl}
              alt={booking.vehicle.makeModel}
              className="h-20 w-32 rounded-xl bg-[#f4f2ee] object-cover"
            />
            <div>
              <div className="text-base font-semibold text-[#141414]">
                {booking.vehicle.year} {booking.vehicle.makeModel}
              </div>
              <div className="text-xs text-stone-500">
                {booking.vehicle.trim} • {booking.vehicle.color}
              </div>
              <div className="mt-1 font-mono text-xs font-semibold text-[#0f4c3a]">
                Plate: {booking.vehicle.licensePlate}
              </div>
            </div>
          </div>

          {/* Schedule & Location */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-[#faf9f6] p-4 text-xs">
              <div className="font-semibold uppercase tracking-wider text-stone-500">Pickup</div>
              <div className="mt-1 text-sm font-semibold text-[#141414]">
                {fmt(booking.pickupAt)}
              </div>
              <div className="mt-2 flex items-start gap-1.5 text-stone-600">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0f4c3a]" />
                {booking.pickupType === "delivery"
                  ? `Doorstep Delivery: ${booking.deliveryAddress}`
                  : `Hub Pickup: ${BRAND.hubAddress}`}
              </div>
            </div>

            <div className="rounded-2xl bg-[#faf9f6] p-4 text-xs">
              <div className="font-semibold uppercase tracking-wider text-stone-500">Return</div>
              <div className="mt-1 text-sm font-semibold text-[#141414]">
                {fmt(booking.returnAt)}
              </div>
              <div className="mt-2 text-stone-600">
                Plan: {mileage?.kmPerDayLabel} • {protection?.label}
              </div>
            </div>
          </div>

          {/* Driver & Payment */}
          <div className="grid gap-4 border-t border-[#e7e5e0] pt-5 text-xs sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="font-semibold uppercase tracking-wider text-stone-500">
                Driver &amp; KYC
              </div>
              <div className="text-sm font-semibold text-[#141414]">
                {booking.customer.fullName}
              </div>
              <div className="text-stone-600">{booking.customer.phone}</div>
              <div className="font-mono text-stone-700">
                DL: {booking.customer.licenseNumber} ({booking.customer.kycStatus.toUpperCase()})
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold uppercase tracking-wider text-stone-500">
                Payment Summary
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Rental Total (incl. GST)</span>
                <span className="font-mono font-semibold text-[#141414]">
                  {formatInr(booking.rentalAmount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Refundable Security Deposit</span>
                <span className="font-mono font-semibold text-[#141414]">
                  {formatInr(booking.depositAmount)}
                </span>
              </div>
              <div className="flex justify-between text-stone-500">
                <span>Method / Status</span>
                <span className="font-semibold uppercase">
                  {booking.paymentMethod} • {booking.paymentStatus}
                </span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e7e5e0] pt-5">
            <a
              href={getWhatsAppLink(
                `Hi ${BRAND.name}, checking on my booking ${booking.bookingCode} (${booking.vehicle.makeModel}).`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0f4c3a] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0a382b]"
            >
              <MessageCircle className="h-4 w-4" />
              Message Owner on WhatsApp
            </a>
            <Link
              href="/admin"
              className="text-xs font-semibold text-stone-500 hover:text-[#141414]"
            >
              Owner? Review in Portal →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
