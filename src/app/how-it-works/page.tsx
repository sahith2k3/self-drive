import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { CheckCircle2, FileText, Fuel, ShieldAlert, Clock } from "lucide-react";

export default function HowItWorksPage() {
  const rules = [
    {
      icon: FileText,
      title: "Driver Eligibility & KYC",
      items: [
        `Minimum age ${BRAND.minDriverAge} years with a valid original Indian Driving License (LMV) held for at least ${BRAND.minLicenseYears} year.`,
        "Upload DL + Aadhaar/Passport at checkout; present original DL physically at car handover.",
        "First-time renters undergo a quick owner KYC approval before final trip confirmation.",
      ],
    },
    {
      icon: Fuel,
      title: "Fuel, FASTag & Interstate Travel",
      items: [
        "Full-to-Full fuel policy: pick up with a full tank (or 90%+ EV charge) and return at the same level.",
        "All 10 vehicles carry an active FASTag. Highway toll deductions are settled transparently against the security deposit.",
        "Outstation / interstate travel across Karnataka, Kerala, Tamil Nadu, and Goa is permitted with prior note at booking.",
      ],
    },
    {
      icon: Clock,
      title: "Turnaround Buffer & Late Returns",
      items: [
        "Every booking automatically enforces a 120-minute sanitization & inspection buffer before the next guest.",
        "30-minute complimentary return grace period. Delays beyond 30 mins incur hourly pro-rata charges; please notify on WhatsApp if running late.",
      ],
    },
    {
      icon: ShieldAlert,
      title: "Security Deposit & Cancellation",
      items: [
        "Refundable security deposit (₹5,000–₹15,000 depending on vehicle) is returned within 24 hours of a clean post-trip inspection.",
        "Free cancellation up to 24 hours before pickup; 50% rental charge within 24 hours; 100% refund if owner declines KYC.",
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-[#141414] sm:text-4xl">
          How It Works &amp; Transparent Rules
        </h1>
        <p className="mt-3 text-base text-stone-600">
          No fine-print traps or counter surprises. Everything you need to know before driving one
          of our 10 vehicles.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {rules.map((section) => {
          const Icon = section.icon;
          return (
            <div
              key={section.title}
              className="rounded-3xl border border-[#e7e5e0] bg-white p-6"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f4c3a]/10 text-[#0f4c3a]">
                  <Icon className="h-4 w-4" />
                </span>
                <h2 className="text-base font-semibold text-[#141414]">{section.title}</h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-stone-600">
                {section.items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-1 h-3.5 w-3.5 shrink-0 text-[#0f4c3a]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#141414] p-7 text-white">
        <div>
          <h3 className="text-lg font-semibold">Ready to pick your car?</h3>
          <p className="mt-1 text-sm text-stone-300">
            Browse all 10 vehicles and check live dates in {BRAND.city}.
          </p>
        </div>
        <Link
          href="/"
          className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#141414] hover:bg-stone-200"
        >
          View All 10 Cars →
        </Link>
      </div>
    </div>
  );
}
