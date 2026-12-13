"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CarFront, Menu, MessageCircle, X } from "lucide-react";
import { BRAND, getWhatsAppLink } from "@/lib/brand";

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
    <header className="sticky top-0 z-40 border-b border-[#e7e5e0] bg-[#faf9f6]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="group flex items-center gap-2.5"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0f4c3a] text-white transition-transform group-hover:scale-105 sm:h-9 sm:w-9">
            <CarFront className="h-4 w-4 sm:h-5 sm:w-5" />
          </span>
          <div>
            <div className="text-sm font-semibold tracking-tight text-[#141414] sm:text-base">
              {BRAND.name}
            </div>
            <div className="text-[10px] font-medium uppercase tracking-wider text-stone-500 sm:text-[11px]">
              Self-Drive &amp; Vendor Portal
            </div>
          </div>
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
                    ? "bg-[#141414] text-white"
                    : "text-stone-600 hover:bg-stone-200/60 hover:text-[#141414]"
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
            className="inline-flex items-center gap-1.5 rounded-full border border-[#0f4c3a]/25 bg-[#0f4c3a]/8 px-3 py-1.5 text-xs font-semibold text-[#0f4c3a] transition-colors hover:bg-[#0f4c3a] hover:text-white"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Concierge</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#e7e5e0] bg-white text-[#141414] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#e7e5e0] bg-white px-4 py-3 md:hidden">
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
                      ? "bg-[#141414] text-white"
                      : "text-stone-700 hover:bg-[#faf9f6]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/how-it-works"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-600 hover:bg-[#faf9f6]"
            >
              Rules &amp; FAQ
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
