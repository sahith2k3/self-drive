import { notFound } from "next/navigation";
import Link from "next/link";
import { getBookingByCode } from "@/lib/db";
import { BRAND, formatInr } from "@/lib/brand";
import { BrandLogo } from "@/components/BrandLogo";
import { PrintInvoiceButton } from "@/components/PrintInvoiceButton";

export const dynamic = "force-dynamic";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const b = getBookingByCode(code);
  if (!b) notFound();

  const totalBill =
    b.rentalAmount +
    b.extraKmCharge +
    b.lateFeeCharge +
    b.fuelDiffCharge +
    b.finesCharge +
    b.damageCharge;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link
          href={`/trips/${b.bookingCode}`}
          className="text-xs font-semibold text-stone-600 hover:text-[#141414]"
        >
          ← Back to Trip Pass
        </Link>
        <PrintInvoiceButton />
      </div>

      <div className="rounded-3xl border border-[#e5e0d3] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e5e0d3] pb-5">
          <div className="space-y-2">
            <BrandLogo variant="navbar" />
            <div className="text-sm font-bold text-[#141414]">{BRAND.name} Tax Invoice</div>
            <div className="text-xs text-stone-500">{BRAND.hubAddress}</div>
            <div className="text-xs text-stone-500">Vendor: {b.vendor.businessName}</div>
          </div>
          <div className="text-right">
            <div className="font-mono text-sm font-bold text-[#141414]">INV-{b.bookingCode}</div>
            <div className="text-xs text-stone-500">
              {new Date(b.createdAt).toLocaleDateString("en-IN")}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-4 text-xs sm:grid-cols-2">
          <div>
            <div className="font-semibold uppercase text-stone-500">Billed To</div>
            <div className="mt-1 font-semibold text-[#141414]">{b.customer.fullName}</div>
            <div className="text-stone-600">{b.customer.phone}</div>
            <div className="font-mono text-stone-600">DL: {b.customer.licenseNumber}</div>
          </div>
          <div>
            <div className="font-semibold uppercase text-stone-500">Vehicle &amp; Odometer</div>
            <div className="mt-1 font-semibold text-[#141414]">
              {b.vehicle.year} {b.vehicle.makeModel} ({b.vehicle.licensePlate})
            </div>
            <div className="text-stone-600">
              Start: {b.startOdometerKm} km • End:{" "}
              {b.endOdometerKm > 0 ? `${b.endOdometerKm} km` : "Active / Pending"}
            </div>
          </div>
        </div>

        <table className="mt-6 w-full text-left text-xs">
          <thead>
            <tr className="border-y border-[#e5e0d3] bg-[#faf7ee] text-stone-500">
              <th className="py-2.5 pl-2 font-semibold">Line Item</th>
              <th className="py-2.5 pr-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5e0d3]">
            <tr>
              <td className="py-3 pl-2">
                Trip Fare ({b.pricingPlan.toUpperCase()} • incl. 5% GST &amp; {b.extendedHours}h ext.)
              </td>
              <td className="py-3 pr-2 text-right font-mono">{formatInr(b.rentalAmount)}</td>
            </tr>
            <tr>
              <td className="py-3 pl-2">Extra KM Charges</td>
              <td className="py-3 pr-2 text-right font-mono">{formatInr(b.extraKmCharge)}</td>
            </tr>
            <tr>
              <td className="py-3 pl-2">Late Return Fee</td>
              <td className="py-3 pr-2 text-right font-mono">{formatInr(b.lateFeeCharge)}</td>
            </tr>
            <tr>
              <td className="py-3 pl-2">Fuel Level Difference</td>
              <td className="py-3 pr-2 text-right font-mono">{formatInr(b.fuelDiffCharge)}</td>
            </tr>
            <tr>
              <td className="py-3 pl-2">Fines / Challans</td>
              <td className="py-3 pr-2 text-right font-mono">{formatInr(b.finesCharge)}</td>
            </tr>
            <tr>
              <td className="py-3 pl-2">Damage / Penalty Charges</td>
              <td className="py-3 pr-2 text-right font-mono">{formatInr(b.damageCharge)}</td>
            </tr>
            <tr>
              <td className="py-3 pl-2 text-stone-500">Refundable Security Deposit</td>
              <td className="py-3 pr-2 text-right font-mono text-stone-500">
                {formatInr(b.depositAmount)} ({b.paymentMode === "cod_deposit" ? "COD" : "Hold"})
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[#141414] text-sm font-bold text-[#141414]">
              <td className="py-3 pl-2">Total Trip Invoice</td>
              <td className="py-3 pr-2 text-right font-mono">{formatInr(totalBill)}</td>
            </tr>
          </tfoot>
        </table>

        <div className="mt-5 rounded-2xl bg-[#faf7ee] p-3.5 text-[11px] text-stone-600">
          Payment collected by Platform Admin • Vendor Net Payable:{" "}
          <span className="font-mono font-semibold">{formatInr(b.vendorPayableAmount)}</span> (
          {b.settlementStatus.toUpperCase()}).
        </div>
      </div>
    </div>
  );
}
