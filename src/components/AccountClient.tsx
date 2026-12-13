"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  LogOut,
  Phone,
  ShieldAlert,
  Upload,
  UserCheck,
} from "lucide-react";
import { formatInr } from "@/lib/brand";
import type { BookingWithDetails, Customer } from "@/lib/types";

interface AccountClientProps {
  initialCustomer: Customer | null;
  initialBookings: BookingWithDetails[];
  cities: string[];
}

export function AccountClient({
  initialCustomer,
  initialBookings,
  cities,
}: AccountClientProps) {
  const [customer, setCustomer] = useState<Customer | null>(initialCustomer);
  const [bookings, setBookings] = useState<BookingWithDetails[]>(initialBookings);

  // OTP Login state
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [authMsg, setAuthMsg] = useState("");
  const [authErr, setAuthErr] = useState("");

  // Profile form state
  const [fullName, setFullName] = useState(initialCustomer?.fullName || "");
  const [email, setEmail] = useState(initialCustomer?.email || "");
  const [city, setCity] = useState(initialCustomer?.city || cities[0] || "Bengaluru");
  const [licenseNumber, setLicenseNumber] = useState(initialCustomer?.licenseNumber || "");
  const [govtIdType, setGovtIdType] = useState<"Aadhaar" | "Passport" | "Voter ID">(
    initialCustomer?.govtIdType || "Aadhaar"
  );
  const [licensePath, setLicensePath] = useState(initialCustomer?.licenseImagePath || "");
  const [govtIdPath, setGovtIdPath] = useState(initialCustomer?.govtIdImagePath || "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"dl" | "id" | null>(null);
  const [historyFilter, setHistoryFilter] = useState<
    "all" | "active" | "pending" | "completed" | "cancelled"
  >("all");

  async function refreshUser() {
    const res = await fetch("/api/auth/user");
    const json = (await res.json()) as {
      authenticated: boolean;
      customer: Customer | null;
      bookings: BookingWithDetails[];
    };
    setCustomer(json.customer);
    setBookings(json.bookings || []);
    if (json.customer) {
      setFullName(json.customer.fullName);
      setEmail(json.customer.email);
      setCity(json.customer.city);
      setLicenseNumber(json.customer.licenseNumber);
      setGovtIdType(json.customer.govtIdType);
      setLicensePath(json.customer.licenseImagePath);
      setGovtIdPath(json.customer.govtIdImagePath);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    setAuthErr("");
    setAuthMsg("");
    const res = await fetch("/api/auth/user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send_otp", phone }),
    });
    const json = (await res.json()) as { demoHint?: string; error?: string };
    if (!res.ok) {
      setAuthErr(json.error || "Could not send OTP");
      return;
    }
    setOtpSent(true);
    setAuthMsg(json.demoHint || "Demo OTP: 123456");
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setAuthErr("");
    const res = await fetch("/api/auth/user", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "verify_otp", phone, otp }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setAuthErr(json.error || "OTP verification failed");
      return;
    }
    await refreshUser();
  }

  function fillDemoCustomer() {
    setPhone("+91 98801 44210");
    setOtpSent(true);
    setOtp("123456");
    setAuthMsg("Demo verified user ready (Arjun Deshmukh). Tap Verify & Sign In.");
    setAuthErr("");
  }

  async function handleUploadDoc(file: File | undefined, kind: "dl" | "id") {
    if (!file) return;
    setUploading(kind);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        if (kind === "dl") setLicensePath(data.url);
        else setGovtIdPath(data.url);
      }
    } finally {
      setUploading(null);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setAuthMsg("");
    try {
      const res = await fetch("/api/auth/user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          city,
          licenseNumber,
          govtIdType,
          licenseImagePath: licensePath,
          govtIdImagePath: govtIdPath,
        }),
      });
      if (res.ok) {
        await refreshUser();
        setAuthMsg("Profile & KYC documents saved!");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/user", { method: "DELETE" });
    setCustomer(null);
    setBookings([]);
    setOtpSent(false);
    setOtp("");
  }

  if (!customer) {
    return (
      <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
        <div className="rounded-3xl border border-[#e7e5e0] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0f4c3a]/10 text-[#0f4c3a]">
            <Phone className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-[#141414] sm:text-2xl">
            Driver Mobile OTP Login
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
            Sign in with your mobile number to upload Driving License &amp; ID once, check KYC
            status, and manage all trips.
          </p>

          <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="mt-5 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700">Mobile Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98450 XXXXX"
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                required
              />
            </div>

            {otpSent && (
              <div>
                <label className="block text-xs font-semibold text-stone-700">
                  6-Digit OTP (Demo: 123456)
                </label>
                <input
                  type="text"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 font-mono text-sm outline-none focus:border-[#0f4c3a]"
                  required
                />
              </div>
            )}

            {authMsg && <p className="text-xs font-medium text-[#0f4c3a]">{authMsg}</p>}
            {authErr && <p className="text-xs font-medium text-rose-600">{authErr}</p>}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#0f4c3a] py-3 text-sm font-semibold text-white hover:bg-[#0a382b]"
            >
              {otpSent ? "Verify & Sign In" : "Send OTP"}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between gap-2 rounded-xl bg-[#faf9f6] p-3 text-xs text-stone-600">
            <span>Test Demo Driver (+91 98801 44210)</span>
            <button
              type="button"
              onClick={fillDemoCustomer}
              className="rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f4c3a]"
            >
              Auto-fill
            </button>
          </div>
        </div>
      </div>
    );
  }

  const filteredBookings = bookings.filter((b) => {
    if (historyFilter === "all") return true;
    if (historyFilter === "pending")
      return b.status === "pending_approval" || b.status === "pending_hold" || b.status === "confirmed";
    return b.status === historyFilter;
  });

  const kycBadge =
    customer.kycStatus === "verified"
      ? { cls: "bg-emerald-100 text-[#0f4c3a]", icon: CheckCircle2, label: "KYC Verified" }
      : customer.kycStatus === "rejected"
        ? { cls: "bg-rose-100 text-rose-800", icon: ShieldAlert, label: "KYC Rejected" }
        : { cls: "bg-amber-100 text-amber-900", icon: Clock, label: "KYC Pending" };

  const KycIcon = kycBadge.icon;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold text-[#141414] sm:text-3xl">
              {customer.fullName}
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${kycBadge.cls}`}
            >
              <KycIcon className="h-3.5 w-3.5" />
              {kycBadge.label}
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-500 sm:text-sm">
            {customer.phone} • {customer.city}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e5e0] bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:text-rose-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Profile & KYC Upload */}
        <form
          onSubmit={handleSaveProfile}
          className="space-y-4 rounded-3xl border border-[#e7e5e0] bg-white p-5 lg:col-span-5"
        >
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#0f4c3a]" />
            <h2 className="text-base font-semibold text-[#141414]">Profile &amp; KYC Docs</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">Govt ID</label>
              <select
                value={govtIdType}
                onChange={(e) =>
                  setGovtIdType(e.target.value as "Aadhaar" | "Passport" | "Voter ID")
                }
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
              >
                <option value="Aadhaar">Aadhaar</option>
                <option value="Passport">Passport</option>
                <option value="Voter ID">Voter ID</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
              Driving License Number
            </label>
            <input
              type="text"
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              placeholder="KA03 20190045128"
              className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 font-mono text-sm uppercase"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#faf9f6] p-3 text-center">
              {licensePath ? (
                <FileCheck2 className="h-5 w-5 text-[#0f4c3a]" />
              ) : (
                <Upload className="h-5 w-5 text-stone-400" />
              )}
              <span className="mt-1 text-[11px] font-semibold text-[#141414]">
                {uploading === "dl" ? "Uploading..." : licensePath ? "DL Uploaded" : "Upload DL"}
              </span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => handleUploadDoc(e.target.files?.[0], "dl")}
              />
            </label>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#faf9f6] p-3 text-center">
              {govtIdPath ? (
                <FileCheck2 className="h-5 w-5 text-[#0f4c3a]" />
              ) : (
                <Upload className="h-5 w-5 text-stone-400" />
              )}
              <span className="mt-1 text-[11px] font-semibold text-[#141414]">
                {uploading === "id"
                  ? "Uploading..."
                  : govtIdPath
                    ? `${govtIdType} Saved`
                    : `Upload ${govtIdType}`}
              </span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => handleUploadDoc(e.target.files?.[0], "id")}
              />
            </label>
          </div>

          {authMsg && <p className="text-xs font-semibold text-[#0f4c3a]">{authMsg}</p>}

          <button
            type="submit"
            disabled={saving || uploading !== null}
            className="w-full rounded-xl bg-[#141414] py-2.5 text-xs font-semibold text-white hover:bg-stone-800"
          >
            {saving ? "Saving..." : "Save Profile & Documents"}
          </button>
        </form>

        {/* Booking History */}
        <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#141414]">Booking History</h2>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {(["all", "active", "pending", "completed", "cancelled"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setHistoryFilter(tab)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${
                    historyFilter === tab
                      ? "bg-[#141414] text-white"
                      : "border border-[#e7e5e0] text-stone-600"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {filteredBookings.length === 0 ? (
              <div className="rounded-2xl bg-[#faf9f6] p-6 text-center text-xs text-stone-500">
                No bookings in this category.{" "}
                <Link href="/" className="font-semibold text-[#0f4c3a] underline">
                  Browse cars →
                </Link>
              </div>
            ) : (
              filteredBookings.map((b) => (
                <Link
                  key={b.id}
                  href={`/trips/${b.bookingCode}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#e7e5e0] p-3.5 hover:border-[#0f4c3a]"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={b.vehicle.imageUrl}
                      alt={b.vehicle.makeModel}
                      className="h-12 w-16 rounded-lg bg-[#f4f2ee] object-cover"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#141414]">
                          {b.bookingCode}
                        </span>
                        <span className="rounded-full bg-[#faf9f6] px-2 py-0.5 text-[10px] font-semibold uppercase text-stone-700">
                          {b.status.replace("_", " ")}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#141414]">
                        {b.vehicle.makeModel}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {new Date(b.pickupAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}{" "}
                        • {b.pricingPlan.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold text-[#141414]">
                      {formatInr(b.rentalAmount)}
                    </div>
                    <div className="text-[11px] font-semibold text-[#0f4c3a]">Manage →</div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
