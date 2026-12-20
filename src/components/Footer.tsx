import Link from "next/link";
import { MapPin, Clock, Phone, Mail } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { BrandLogo } from "@/components/BrandLogo";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-[#e5e0d3] bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <BrandLogo variant="navbar" />
          <p className="mt-3 max-w-md text-sm leading-relaxed text-stone-600">
            Keep Moving — a curated 10-car self-drive garage in {BRAND.city}. No generic &ldquo;or similar&rdquo;
            fleet roulette—you pick the exact car, verify your license in 2 minutes, and drive away.
          </p>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#147d73]" />
              {BRAND.hubAddress}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#147d73]" />
              {BRAND.hubHours}
            </span>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Explore
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-stone-700">
            <li>
              <Link href="/" className="hover:text-[#147d73]">
                Browse Fleet
              </Link>
            </li>
            <li>
              <Link href="/account" className="hover:text-[#147d73]">
                Driver OTP Account
              </Link>
            </li>
            <li>
              <Link href="/trips" className="hover:text-[#147d73]">
                Track My Trip
              </Link>
            </li>
            <li>
              <Link href="/vendor" className="hover:text-[#147d73]">
                Vendor Portal
              </Link>
            </li>
            <li>
              <Link href="/admin" className="hover:text-[#147d73]">
                Super Admin Portal
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            24/7 Concierge
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-stone-700">
            <li className="inline-flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-[#147d73]" />
              {BRAND.supportPhoneDisplay}
            </li>
            <li className="inline-flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-[#147d73]" />
              {BRAND.supportEmail}
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#e5e0d3] bg-[#faf7ee] px-4 py-4 text-center text-xs text-stone-500">
        © {new Date().getFullYear()} {BRAND.name} • Demo OTP:{" "}
        <span className="font-mono font-semibold text-stone-700">123456</span> • Vendor:{" "}
        <span className="font-mono font-semibold text-stone-700">vendor@owncars.in / vendor1234</span> • Admin:{" "}
        <span className="font-mono font-semibold text-stone-700">admin / owncars1234</span>
      </div>
    </footer>
  );
}
