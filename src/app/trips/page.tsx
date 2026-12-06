import { TripLookupClient } from "@/components/TripLookupClient";

export default function TripsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight text-[#141414]">
        Track Your Trip &amp; KYC Status
      </h1>
      <p className="mt-2 text-sm text-stone-600">
        No password needed—enter your Booking Code or the mobile number used during checkout.
      </p>
      <TripLookupClient />
    </div>
  );
}
