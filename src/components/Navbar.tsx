"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, MessageCircle, X } from "lucide-react";
import { BRAND, getWhatsAppLink } from "@/lib/brand";
import { BrandLogo } from "@/components/BrandLogo";

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "Cars" },
    { href: "/trips", label: "My Trips" },
    { href: "/account", label: "Account (OTP)" },
    { href: "/vendor", label: "Vendor Portal" },
    { href: "/admin", label: "Admin" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#e5e0d3] bg-[#faf7ee]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6 lg:px-8">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="group flex items-center"
        >
          <BrandLogo variant="navbar" />
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/cars/")
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#147d73] text-white shadow-xs"
                    : "text-stone-600 hover:bg-[#e5e0d3]/60 hover:text-[#141414]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={getWhatsAppLink(`Hi ${BRAND.name}, I have a question about renting a self-drive car.`)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp Concierge"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#147d73]/30 bg-[#147d73]/10 px-3 py-1.5 text-xs font-semibold text-[#147d73] transition-colors hover:bg-[#147d73] hover:text-white"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Concierge</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#e5e0d3] bg-white text-[#141414] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#e5e0d3] bg-white px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1">
            {navLinks.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/cars/")
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#147d73] text-white"
                      : "text-stone-700 hover:bg-[#faf7ee]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/how-it-works"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-600 hover:bg-[#faf7ee]"
            >
              Rules &amp; FAQ
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
