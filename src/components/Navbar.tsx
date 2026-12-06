"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CarFront, MessageCircle, ShieldCheck } from "lucide-react";
import { BRAND, getWhatsAppLink } from "@/lib/brand";

export function Navbar() {
  const pathname = usePathname();

  const navLinks = [
    { href: "/", label: "The Fleet (10)" },
    { href: "/how-it-works", label: "How It Works & Rules" },
    { href: "/trips", label: "My Trip" },
    { href: "/admin", label: "Owner Portal" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#e7e5e0] bg-[#faf9f6]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0f4c3a] text-white transition-transform group-hover:scale-105">
            <CarFront className="h-5 w-5" />
          </span>
          <div>
            <div className="text-base font-semibold tracking-tight text-[#141414]">
              {BRAND.name}
            </div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-stone-500">
              {BRAND.city} • Self-Drive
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
            className="inline-flex items-center gap-1.5 rounded-full border border-[#0f4c3a]/25 bg-[#0f4c3a]/8 px-3.5 py-1.5 text-xs font-semibold text-[#0f4c3a] transition-colors hover:bg-[#0f4c3a] hover:text-white"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">WhatsApp Concierge</span>
            <span className="sm:hidden">Help</span>
          </a>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1 rounded-full border border-[#e7e5e0] bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-400 md:hidden"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Owner
          </Link>
        </div>
      </div>

      {/* Mobile quick tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-[#e7e5e0]/70 px-4 py-2 md:hidden">
        {navLinks.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/" || pathname.startsWith("/cars/")
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                active ? "bg-[#141414] text-white" : "text-stone-600"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
