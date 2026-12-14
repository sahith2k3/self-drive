"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, ArrowRight } from "lucide-react";
import { formatInr } from "@/lib/brand";
import type { BookingWithDetails } from "@/lib/types";

export function TripLookupClient() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<BookingWithDetails[] | null>(null);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "pending" | "completed" | "cancelled"
  >("all");
  const [loading, setLoading] = useState(false);

  async function handleSearch(e: React.FormEvent, override?: string) {
    e.preventDefault();
    const q = (override ?? query).trim();
    if (!q) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/bookings?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as { bookings?: BookingWithDetails[] };
      setResults(data.bookings ?? []);
    } finally {
      setLoading(false);
    }
  }

  const filtered = (results ?? []).filter((b) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "pending")
      return (
        b.status === "pending_approval" ||
        b.status === "pending_hold" ||
        b.status === "confirmed"
      );
    return b.status === statusFilter;
  });

  return (
    <div>
      <form
        onSubmit={(e) => handleSearch(e)}
        className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#e7e5e0] bg-white p-4 sm:flex-row"
      >
        <div className="flex flex-1 items-center gap-2.5 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5">
          <Search className="h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Booking Code (e.g. OC-2040) or Phone Number"
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-[#0f4c3a] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#0a382b]"
        >
          {loading ? "Searching..." : "Find Trip"}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone-500">
        <span>Demo trips:</span>
        {[
          { code: "OC-2042", hint: "Pending" },
          { code: "OC-2041", hint: "Confirmed" },
          { code: "OC-2040", hint: "Active GPS" },
          { code: "OC-2038", hint: "Completed" },
        ].map((item) => (
          <Link
            key={item.code}
            href={`/trips/${item.code}`}
            className="rounded-full border border-[#e7e5e0] bg-white px-2.5 py-1 font-mono font-semibold text-[#0f4c3a] hover:border-[#0f4c3a]"
          >
            {item.code} ({item.hint})
          </Link>
        ))}
      </div>

      {results !== null && (
        <div className="mt-6 space-y-3">
          {results.length > 0 && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {(["all", "active", "pending", "completed", "cancelled"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${
                    statusFilter === st
                      ? "bg-[#141414] text-white"
                      : "border border-[#e7e5e0] bg-white text-stone-600"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#e7e5e0] bg-white p-6 text-center text-sm text-stone-600">
              No bookings matched your filter.
            </div>
          ) : (
            filtered.map((b) => (
              <Link
                key={b.id}
                href={`/trips/${b.bookingCode}`}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e7e5e0] bg-white p-4 hover:border-[#0f4c3a] sm:p-5"
              >
                <div className="flex items-center gap-3.5">
                  <img
                    src={b.vehicle.imageUrl}
                    alt={b.vehicle.makeModel}
                    className="h-14 w-20 rounded-xl bg-[#f4f2ee] object-cover"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#141414]">
                        {b.bookingCode}
                      </span>
                      <span className="rounded-full bg-[#faf9f6] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-stone-700">
                        {b.status.replace("_", " ")}
                      </span>
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-[#141414]">
                      {b.vehicle.year} {b.vehicle.makeModel}
                    </div>
                    <div className="text-xs text-stone-500">
                      {b.customer.fullName} • {formatInr(b.rentalAmount)}
                    </div>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c3a]">
                  Manage Trip <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
