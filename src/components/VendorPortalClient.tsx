"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  CalendarOff,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileCheck2,
  LogOut,
  Navigation,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  Store,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { formatInr } from "@/lib/brand";
import { LiveGpsMap } from "@/components/LiveGpsMap";
import { TripPhotoGrid } from "@/components/TripPhotoGrid";
import type {
  BlockedSlot,
  BookingWithDetails,
  MasterData,
  Vehicle,
  VehicleCategory,
  Vendor,
} from "@/lib/types";

interface VendorOverview {
  vendor: Vendor;
  vehicles: Vehicle[];
  bookings: BookingWithDetails[];
  blockedSlots: BlockedSlot[];
  masterData: MasterData;
  earnings: {
    completedTrips: number;
    grossEarnings: number;
    adminCommission: number;
    netPayable: number;
    settledAmount: number;
    pendingAmount: number;
  };
}

export function VendorPortalClient({ initialAuthed }: { initialAuthed: boolean }) {
  const [authed, setAuthed] = useState(initialAuthed);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // Vendor Signup fields
  const [regBusiness, setRegBusiness] = useState("");
  const [regOwner, setRegOwner] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regCity, setRegCity] = useState("Bengaluru");
  const [regBankAcct, setRegBankAcct] = useState("");
  const [regIfsc, setRegIfsc] = useState("");
  const [regIdPath, setRegIdPath] = useState("");
  const [regAddrPath, setRegAddrPath] = useState("");
  const [authErr, setAuthErr] = useState("");

  const [data, setData] = useState<VendorOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<
    "bookings" | "cars" | "add_car" | "availability" | "gps" | "earnings"
  >("bookings");
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // End trip verification inline state
  const [endVerifyId, setEndVerifyId] = useState<string | null>(null);
  const [endOdo, setEndOdo] = useState("");
  const [startFuel, setStartFuel] = useState("100");
  const [endFuel, setEndFuel] = useState("100");
  const [finesCharge, setFinesCharge] = useState("0");
  const [damageCharge, setDamageCharge] = useState("0");

  // Edit Car state
  const [editingCarId, setEditingCarId] = useState<string | null>(null);
  const [editHourly, setEditHourly] = useState("");
  const [editDaily, setEditDaily] = useState("");
  const [editWeekend, setEditWeekend] = useState("");
  const [editOutstation, setEditOutstation] = useState("");
  const [editPack, setEditPack] = useState("");
  const [editKmLimit, setEditKmLimit] = useState("");
  const [editExtraKm, setEditExtraKm] = useState("");

  // Block Dates state
  const [blkVehicleId, setBlkVehicleId] = useState("");
  const [blkStart, setBlkStart] = useState("");
  const [blkEnd, setBlkEnd] = useState("");
  const [blkReason, setBlkReason] = useState<"maintenance" | "cleaning" | "owner_use">(
    "maintenance"
  );
  const [blkNotes, setBlkNotes] = useState("");

  // GPS History selection
  const [selectedTrailBookingId, setSelectedTrailBookingId] = useState<string>("");

  // Add Car Form
  const [carModel, setCarModel] = useState("");
  const [carBrand, setCarBrand] = useState("Hyundai");
  const [carTrim, setCarTrim] = useState("SX(O) Automatic");
  const [carYear, setCarYear] = useState("2025");
  const [carPlate, setCarPlate] = useState("");
  const [carCat, setCarCat] = useState<VehicleCategory>("SUV");
  const [carFuel, setCarFuel] = useState<Vehicle["fuelType"]>("Petrol");
  const [carDaily, setCarDaily] = useState("3200");
  const [carWeekend, setCarWeekend] = useState("3600");
  const [carOutstation, setCarOutstation] = useState("3700");
  const [carPack8hr, setCarPack8hr] = useState("2100");
  const [carHourly, setCarHourly] = useState("420");
  const [carKmLimit, setCarKmLimit] = useState("250");
  const [carExtraKm, setCarExtraKm] = useState("12");
  const [carDeposit, setCarDeposit] = useState("7500");
  const [extImgPath, setExtImgPath] = useState("");
  const [intImgPath, setIntImgPath] = useState("");
  const [rcPath, setRcPath] = useState("");
  const [insPath, setInsPath] = useState("");
  const [pucPath, setPucPath] = useState("");

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/vendor/overview");
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      const json = (await res.json()) as VendorOverview;
      setData(json);
      if (json.vehicles.length > 0 && !blkVehicleId) {
        setBlkVehicleId(json.vehicles[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [blkVehicleId]);

  useEffect(() => {
    if (!authed) return;
    let active = true;
    fetch("/api/vendor/overview")
      .then(async (res) => {
        if (res.status === 401) {
          if (active) setAuthed(false);
          return;
        }
        const json = (await res.json()) as VendorOverview;
        if (active) {
          setData(json);
          if (json.vehicles.length > 0) setBlkVehicleId(json.vehicles[0].id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authed]);

  async function uploadDoc(file: File | undefined, setter: (url: string) => void) {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/uploads", { method: "POST", body: fd });
    const json = (await res.json()) as { url?: string };
    if (json.url) setter(json.url);
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthErr("");
    const res = await fetch("/api/auth/vendor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login", identifier, password }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setAuthErr(json.error || "Login failed");
      return;
    }
    setAuthed(true);
    setPassword("");
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setAuthErr("");
    const res = await fetch("/api/auth/vendor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "register",
        businessName: regBusiness,
        ownerName: regOwner,
        phone: regPhone,
        email: regEmail,
        city: regCity,
        bankAccountNumber: regBankAcct,
        bankIfsc: regIfsc,
        idProofPath: regIdPath,
        addressProofPath: regAddrPath,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setAuthErr(json.error || "Registration failed");
      return;
    }
    setAuthed(true);
  }

  async function handleLogout() {
    await fetch("/api/auth/vendor", { method: "DELETE" });
    setAuthed(false);
    setData(null);
  }

  async function runVendorPatch(payload: Record<string, unknown>, okText: string) {
    setBanner(null);
    const res = await fetch("/api/vendor/overview", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setBanner({ type: "err", text: json.error || "Action failed" });
      return;
    }
    setBanner({ type: "ok", text: okText });
    setEndVerifyId(null);
    setEditingCarId(null);
    fetchOverview();
  }

  async function handleAddCar(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    const res = await fetch("/api/vendor/overview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brand: carBrand,
        makeModel: carModel,
        trim: carTrim,
        year: Number(carYear),
        licensePlate: carPlate,
        category: carCat,
        fuelType: carFuel,
        baseDailyRate: Number(carDaily),
        weekendDailyRate: Number(carWeekend),
        outstationDailyRate: Number(carOutstation),
        package8hrRate: Number(carPack8hr),
        hourlyRate: Number(carHourly),
        kmLimitDaily: Number(carKmLimit),
        extraKmRate: Number(carExtraKm),
        securityDeposit: Number(carDeposit),
        imageUrl: extImgPath || undefined,
        interiorImageUrl: intImgPath || undefined,
        rcBookPath: rcPath,
        insurancePath: insPath,
        pucPath: pucPath,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setBanner({ type: "err", text: json.error || "Could not submit car" });
      return;
    }
    setBanner({
      type: "ok",
      text: "Car submitted with RC/Insurance/PUC! Awaiting Admin approval before going live.",
    });
    setCarModel("");
    setCarPlate("");
    setTab("cars");
    fetchOverview();
  }

  function downloadVendorCsv() {
    if (!data) return;
    const csv = [
      ["Code", "Car", "Driver", "Status", "Rental", "Extras", "AdminComm", "Payable", "Settlement"].join(","),
      ...data.bookings.map((b) =>
        [
          b.bookingCode,
          `"${b.vehicle.makeModel}"`,
          `"${b.customer.fullName}"`,
          b.status,
          b.rentalAmount,
          b.extraKmCharge + b.lateFeeCharge + b.fuelDiffCharge + b.finesCharge + b.damageCharge,
          b.adminCommissionAmount,
          b.vendorPayableAmount,
          b.settlementStatus,
        ].join(",")
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `own-cars-vendor-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!authed) {
    return (
      <div className="mx-auto max-w-lg px-4 py-10 sm:py-14">
        <div className="rounded-3xl border border-[#e7e5e0] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0f4c3a]/10 text-[#0f4c3a]">
              <Store className="h-5 w-5" />
            </div>
            <div className="flex rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                className={`rounded-lg px-3 py-1 ${
                  authMode === "login" ? "bg-white text-[#141414] shadow-xs" : "text-stone-500"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("register")}
                className={`rounded-lg px-3 py-1 ${
                  authMode === "register" ? "bg-white text-[#141414] shadow-xs" : "text-stone-500"
                }`}
              >
                Register Partner
              </button>
            </div>
          </div>

          {authMode === "login" ? (
            <>
              <h1 className="mt-4 text-xl font-semibold text-[#141414] sm:text-2xl">
                Vendor Partner Portal
              </h1>
              <p className="mt-1 text-xs text-stone-600 sm:text-sm">
                Manage your fleet, verify start/end trip photos, track live GPS, and view payouts.
              </p>

              <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-700">
                    Email or Mobile
                  </label>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="vendor@owncars.in"
                    className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                    required
                  />
                </div>
                {authErr && <p className="text-xs font-medium text-rose-600">{authErr}</p>}
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#0f4c3a] py-3 text-sm font-semibold text-white hover:bg-[#0a382b]"
                >
                  Sign In as Vendor
                </button>
              </form>

              <div className="mt-5 flex items-center justify-between gap-2 rounded-xl bg-[#faf9f6] p-3 text-xs text-stone-600">
                <div className="font-mono text-[11px]">vendor@owncars.in / vendor1234</div>
                <button
                  type="button"
                  onClick={() => {
                    setIdentifier("vendor@owncars.in");
                    setPassword("vendor1234");
                    setAuthErr("");
                  }}
                  className="rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f4c3a]"
                >
                  Auto-fill
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="mt-4 text-xl font-semibold text-[#141414]">
                Vendor Onboarding &amp; KYC
              </h1>
              <p className="mt-1 text-xs text-stone-600">
                Submit business details, bank account, and KYC for Admin approval.
              </p>

              <form onSubmit={handleRegister} className="mt-4 space-y-3 text-xs">
                <input
                  type="text"
                  value={regBusiness}
                  onChange={(e) => setRegBusiness(e.target.value)}
                  placeholder="Business / Garage Name *"
                  className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5 text-sm"
                  required
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={regOwner}
                    onChange={(e) => setRegOwner(e.target.value)}
                    placeholder="Owner Name *"
                    className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5 text-sm"
                    required
                  />
                  <input
                    type="text"
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    placeholder="City *"
                    className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5 text-sm"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="Mobile *"
                    className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5 text-sm"
                    required
                  />
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="Email *"
                    className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5 text-sm"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={regBankAcct}
                    onChange={(e) => setRegBankAcct(e.target.value)}
                    placeholder="Bank Account Number"
                    className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    value={regIfsc}
                    onChange={(e) => setRegIfsc(e.target.value)}
                    placeholder="IFSC Code"
                    className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5 text-sm uppercase"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 bg-[#faf9f6] p-2.5 font-semibold">
                    <Upload className="h-3.5 w-3.5" />
                    {regIdPath ? "ID Saved" : "ID Proof"}
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => uploadDoc(e.target.files?.[0], setRegIdPath)}
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 bg-[#faf9f6] p-2.5 font-semibold">
                    <Upload className="h-3.5 w-3.5" />
                    {regAddrPath ? "Address Saved" : "Address Proof"}
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => uploadDoc(e.target.files?.[0], setRegAddrPath)}
                    />
                  </label>
                </div>
                {authErr && <p className="font-medium text-rose-600">{authErr}</p>}
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#0f4c3a] py-3 text-sm font-semibold text-white"
                >
                  Submit Vendor Application
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    );
  }

  const trailCandidates =
    data?.bookings.filter((b) => b.gpsHistory && b.gpsHistory.length > 0) ?? [];
  const activeTrailBooking =
    trailCandidates.find((b) => b.id === selectedTrailBookingId) ?? trailCandidates[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-[#141414] sm:text-3xl">
              {data?.vendor.businessName || "Vendor Portal"}
            </h1>
            {data?.vendor && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                  data.vendor.kycStatus === "verified"
                    ? "bg-emerald-100 text-[#0f4c3a]"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {data.vendor.kycStatus}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-stone-600 sm:text-sm">
            {data?.vendor.ownerName} • {data?.vendor.city} • Commission:{" "}
            {data?.vendor.commissionPercent}%
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e5e0] bg-white px-3 py-2 text-xs font-semibold text-stone-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e5e0] bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`mt-4 flex items-center justify-between rounded-2xl px-4 py-3 text-xs font-semibold ${
            banner.type === "ok"
              ? "border border-emerald-200 bg-emerald-50 text-[#0f4c3a]"
              : "border border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {data && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5 sm:p-5">
            <div className="text-[11px] font-medium text-stone-500">Completed Trips</div>
            <div className="mt-1 font-mono text-lg font-bold text-[#141414] sm:text-2xl">
              {data.earnings.completedTrips}
            </div>
          </div>
          <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5 sm:p-5">
            <div className="text-[11px] font-medium text-stone-500">Gross Earnings</div>
            <div className="mt-1 font-mono text-lg font-bold text-[#141414] sm:text-2xl">
              {formatInr(data.earnings.grossEarnings)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5 sm:p-5">
            <div className="text-[11px] font-medium text-stone-500">Net Payable</div>
            <div className="mt-1 font-mono text-lg font-bold text-[#0f4c3a] sm:text-2xl">
              {formatInr(data.earnings.netPayable)}
            </div>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3.5 sm:p-5">
            <div className="text-[11px] font-medium text-amber-800">Pending Payout</div>
            <div className="mt-1 font-mono text-lg font-bold text-amber-950 sm:text-2xl">
              {formatInr(data.earnings.pendingAmount)}
            </div>
          </div>
        </div>
      )}

      <div className="no-scrollbar -mx-4 mt-6 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {(
          [
            { id: "bookings", label: `Bookings & Trips (${data?.bookings.length ?? 0})` },
            { id: "cars", label: `My Cars (${data?.vehicles.length ?? 0})` },
            { id: "add_car", label: "+ List Car" },
            { id: "availability", label: "Block Dates" },
            { id: "gps", label: "Live GPS & History" },
            { id: "earnings", label: "Earnings & Reports" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${
              tab === t.id
                ? "bg-[#141414] text-white"
                : "border border-[#e7e5e0] bg-white text-stone-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Bookings & 4+4 Photo Verification */}
      {tab === "bookings" && data && (
        <div className="mt-4 space-y-4">
          {data.bookings.map((b) => (
            <div key={b.id} className="rounded-3xl border border-[#e7e5e0] bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#141414]">
                      {b.bookingCode}
                    </span>
                    <span className="rounded-full bg-[#faf9f6] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-stone-700">
                      {b.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#141414]">
                    {b.vehicle.makeModel} ({b.vehicle.licensePlate})
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span>
                      {b.customer.fullName} • DL: {b.customer.licenseNumber} ({b.customer.kycStatus})
                    </span>
                    {b.customer.licenseImagePath && (
                      <a
                        href={b.customer.licenseImagePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-[#e7e5e0] bg-[#faf9f6] px-2 py-0.5 font-semibold text-[#0f4c3a] hover:underline"
                      >
                        View DL
                      </a>
                    )}
                    {b.customer.govtIdImagePath && (
                      <a
                        href={b.customer.govtIdImagePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-[#e7e5e0] bg-[#faf9f6] px-2 py-0.5 font-semibold text-[#0f4c3a] hover:underline"
                      >
                        View {b.customer.govtIdType}
                      </a>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-base font-bold text-[#141414]">
                    {formatInr(b.rentalAmount)}
                  </div>
                  <div className="text-[11px] text-stone-500">
                    Your share: {formatInr(b.vendorPayableAmount)}
                  </div>
                </div>
              </div>

              {b.startPhotos && (
                <TripPhotoGrid photos={b.startPhotos} title="Start-Trip Photos (4)" />
              )}
              {b.endPhotos && (
                <TripPhotoGrid photos={b.endPhotos} title="End-Trip Photos (4)" />
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {b.status === "pending_approval" && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        runVendorPatch(
                          { action: "approve_booking", bookingId: b.id },
                          "Booking approved!"
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-[#0f4c3a] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      <Check className="h-3.5 w-3.5" /> Accept Booking
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runVendorPatch(
                          { action: "reject_booking", bookingId: b.id },
                          "Booking rejected."
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" /> Reject
                    </button>
                  </>
                )}

                {b.status === "confirmed" && (
                  <button
                    type="button"
                    onClick={() =>
                      runVendorPatch(
                        { action: "approve_start", bookingId: b.id },
                        "Trip start approved & GPS tracking activated!"
                      )
                    }
                    className="rounded-xl bg-[#0f4c3a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0a382b]"
                  >
                    Approve Trip Start (Activate GPS)
                  </button>
                )}

                {b.status === "active" && (
                  <button
                    type="button"
                    onClick={() => {
                      setEndVerifyId(endVerifyId === b.id ? null : b.id);
                      setEndOdo(String((b.startOdometerKm || b.vehicle.odometerKm) + 180));
                    }}
                    className="rounded-xl bg-[#141414] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    Verify End Trip &amp; Calculate Charges
                  </button>
                )}

                <Link
                  href={`/trips/${b.bookingCode}`}
                  className="rounded-xl border border-[#e7e5e0] px-3.5 py-2 text-xs font-semibold text-stone-700"
                >
                  Trip Pass
                </Link>
              </div>

              {endVerifyId === b.id && (
                <div className="mt-3 grid gap-3 rounded-2xl border border-[#e7e5e0] bg-[#faf9f6] p-4 text-xs sm:grid-cols-5">
                  <div>
                    <label className="font-semibold text-stone-700">
                      End Odo (Start: {b.startOdometerKm})
                    </label>
                    <input
                      type="number"
                      value={endOdo}
                      onChange={(e) => setEndOdo(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-stone-700">Start Fuel %</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={startFuel}
                      onChange={(e) => setStartFuel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-stone-700">End Fuel %</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={endFuel}
                      onChange={(e) => setEndFuel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-stone-700">Fines / Damage (₹)</label>
                    <div className="mt-1 flex gap-1.5">
                      <input
                        type="number"
                        value={finesCharge}
                        onChange={(e) => setFinesCharge(e.target.value)}
                        placeholder="Fines"
                        className="w-1/2 rounded-lg border border-[#e7e5e0] bg-white px-2 py-2"
                      />
                      <input
                        type="number"
                        value={damageCharge}
                        onChange={(e) => setDamageCharge(e.target.value)}
                        placeholder="Dmg"
                        className="w-1/2 rounded-lg border border-[#e7e5e0] bg-white px-2 py-2"
                      />
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() =>
                        runVendorPatch(
                          {
                            action: "complete_end",
                            bookingId: b.id,
                            endOdometerKm: Number(endOdo),
                            startFuelPercent: Number(startFuel),
                            endFuelPercent: Number(endFuel),
                            finesCharge: Number(finesCharge),
                            damageCharge: Number(damageCharge),
                          },
                          "Trip completed & extra KM, fuel, late fees & fines billed!"
                        )
                      }
                      className="w-full rounded-xl bg-[#0f4c3a] px-4 py-2 font-semibold text-white"
                    >
                      Complete &amp; Bill
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* My Cars (Edit + Delete + Toggle) */}
      {tab === "cars" && data && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.vehicles.map((v) => (
            <div key={v.id} className="rounded-3xl border border-[#e7e5e0] bg-white p-4">
              <div className="flex items-center gap-3">
                <img
                  src={v.imageUrl}
                  alt={v.makeModel}
                  className="h-16 w-24 rounded-xl bg-[#f4f2ee] object-cover"
                />
                <div>
                  <div className="text-sm font-semibold text-[#141414]">{v.makeModel}</div>
                  <div className="font-mono text-xs text-stone-500">{v.licensePlate}</div>
                  <span
                    className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      v.approvalStatus === "approved"
                        ? "bg-emerald-100 text-[#0f4c3a]"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    Admin: {v.approvalStatus}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e7e5e0] pt-3 text-xs">
                <span className="font-mono font-semibold">
                  {formatInr(v.hourlyRate)}/h • {formatInr(v.baseDailyRate)}/d
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (editingCarId === v.id) {
                        setEditingCarId(null);
                      } else {
                        setEditingCarId(v.id);
                        setEditHourly(String(v.hourlyRate));
                        setEditDaily(String(v.baseDailyRate));
                        setEditWeekend(String(v.weekendDailyRate));
                        setEditOutstation(String(v.outstationDailyRate));
                        setEditPack(String(v.package8hrRate));
                        setEditKmLimit(String(v.kmLimitDaily));
                        setEditExtraKm(String(v.extraKmRate));
                      }
                    }}
                    className="rounded-lg border border-[#e7e5e0] p-1.5 text-stone-700 hover:border-[#0f4c3a]"
                    title="Edit rates"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runVendorPatch(
                        { action: "toggle_car", vehicleId: v.id },
                        "Vehicle status toggled."
                      )
                    }
                    className="rounded-lg border border-[#e7e5e0] px-2.5 py-1 font-semibold"
                  >
                    {v.status === "active" ? "Pause" : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runVendorPatch(
                        { action: "delete_car", vehicleId: v.id },
                        "Vehicle removed/retired."
                      )
                    }
                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700"
                    title="Remove car"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {editingCarId === v.id && (
                <div className="mt-3 space-y-2 rounded-2xl bg-[#faf9f6] p-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      Hourly ₹
                      <input
                        type="number"
                        value={editHourly}
                        onChange={(e) => setEditHourly(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-[#e7e5e0] bg-white px-2 py-1"
                      />
                    </label>
                    <label>
                      Daily ₹
                      <input
                        type="number"
                        value={editDaily}
                        onChange={(e) => setEditDaily(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-[#e7e5e0] bg-white px-2 py-1"
                      />
                    </label>
                    <label>
                      Weekend ₹
                      <input
                        type="number"
                        value={editWeekend}
                        onChange={(e) => setEditWeekend(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-[#e7e5e0] bg-white px-2 py-1"
                      />
                    </label>
                    <label>
                      Outstation ₹
                      <input
                        type="number"
                        value={editOutstation}
                        onChange={(e) => setEditOutstation(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-[#e7e5e0] bg-white px-2 py-1"
                      />
                    </label>
                    <label>
                      8h Pack ₹
                      <input
                        type="number"
                        value={editPack}
                        onChange={(e) => setEditPack(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-[#e7e5e0] bg-white px-2 py-1"
                      />
                    </label>
                    <label>
                      KM/Day / Extra ₹
                      <div className="mt-0.5 flex gap-1">
                        <input
                          type="number"
                          value={editKmLimit}
                          onChange={(e) => setEditKmLimit(e.target.value)}
                          className="w-1/2 rounded-lg border border-[#e7e5e0] bg-white px-1.5 py-1"
                        />
                        <input
                          type="number"
                          value={editExtraKm}
                          onChange={(e) => setEditExtraKm(e.target.value)}
                          className="w-1/2 rounded-lg border border-[#e7e5e0] bg-white px-1.5 py-1"
                        />
                      </div>
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runVendorPatch(
                        {
                          action: "edit_car",
                          vehicleId: v.id,
                          carUpdates: {
                            hourlyRate: Number(editHourly),
                            baseDailyRate: Number(editDaily),
                            weekendDailyRate: Number(editWeekend),
                            outstationDailyRate: Number(editOutstation),
                            package8hrRate: Number(editPack),
                            kmLimitDaily: Number(editKmLimit),
                            extraKmRate: Number(editExtraKm),
                          },
                        },
                        "Car rates updated!"
                      )
                    }
                    className="w-full rounded-xl bg-[#0f4c3a] py-2 font-semibold text-white"
                  >
                    Save Rates
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* List New Car */}
      {tab === "add_car" && data && (
        <form
          onSubmit={handleAddCar}
          className="mt-4 max-w-2xl rounded-3xl border border-[#e7e5e0] bg-white p-5 sm:p-6"
        >
          <div className="flex items-center gap-2">
            <PlusCircle className="h-4 w-4 text-[#0f4c3a]" />
            <h2 className="text-base font-semibold text-[#141414]">
              List New Car (Admin Approval Required)
            </h2>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={carBrand}
              onChange={(e) => setCarBrand(e.target.value)}
              placeholder="Brand (e.g. Hyundai)"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
              required
            />
            <input
              type="text"
              value={carModel}
              onChange={(e) => setCarModel(e.target.value)}
              placeholder="Model (e.g. Hyundai Verna) *"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
              required
            />
            <input
              type="text"
              value={carTrim}
              onChange={(e) => setCarTrim(e.target.value)}
              placeholder="Trim"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={carPlate}
              onChange={(e) => setCarPlate(e.target.value)}
              placeholder="Plate (KA-03-XX-9999) *"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 font-mono text-sm uppercase"
              required
            />
            <select
              value={carCat}
              onChange={(e) => setCarCat(e.target.value as VehicleCategory)}
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            >
              {data.masterData.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={carFuel}
              onChange={(e) => setCarFuel(e.target.value as Vehicle["fuelType"])}
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            >
              {data.masterData.fuelTypes.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={carHourly}
              onChange={(e) => setCarHourly(e.target.value)}
              placeholder="Hourly Rate ₹"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
              required
            />
            <input
              type="number"
              value={carDaily}
              onChange={(e) => setCarDaily(e.target.value)}
              placeholder="Daily Rate ₹"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
              required
            />
            <input
              type="number"
              value={carWeekend}
              onChange={(e) => setCarWeekend(e.target.value)}
              placeholder="Weekend Rate ₹"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={carOutstation}
              onChange={(e) => setCarOutstation(e.target.value)}
              placeholder="Outstation Rate ₹"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={carPack8hr}
              onChange={(e) => setCarPack8hr(e.target.value)}
              placeholder="8h Package Rate ₹"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={carDeposit}
              onChange={(e) => setCarDeposit(e.target.value)}
              placeholder="Deposit ₹"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={carKmLimit}
              onChange={(e) => setCarKmLimit(e.target.value)}
              placeholder="Daily KM Limit"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={carExtraKm}
              onChange={(e) => setCarExtraKm(e.target.value)}
              placeholder="Extra KM Rate ₹"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={carYear}
              onChange={(e) => setCarYear(e.target.value)}
              placeholder="Year"
              className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm"
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
            <label className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-stone-300 bg-[#faf9f6] p-3 text-center">
              <Upload className="h-4 w-4 text-[#0f4c3a]" />
              <span className="mt-1 font-semibold">{extImgPath ? "Ext OK" : "Exterior"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => uploadDoc(e.target.files?.[0], setExtImgPath)}
              />
            </label>
            <label className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-stone-300 bg-[#faf9f6] p-3 text-center">
              <Upload className="h-4 w-4 text-[#0f4c3a]" />
              <span className="mt-1 font-semibold">{intImgPath ? "Int OK" : "Interior"}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => uploadDoc(e.target.files?.[0], setIntImgPath)}
              />
            </label>
            <label className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-stone-300 bg-[#faf9f6] p-3 text-center">
              <FileCheck2 className="h-4 w-4 text-[#0f4c3a]" />
              <span className="mt-1 font-semibold">{rcPath ? "RC OK" : "RC Book"}</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => uploadDoc(e.target.files?.[0], setRcPath)}
              />
            </label>
            <label className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-stone-300 bg-[#faf9f6] p-3 text-center">
              <FileCheck2 className="h-4 w-4 text-[#0f4c3a]" />
              <span className="mt-1 font-semibold">{insPath ? "Ins OK" : "Insurance"}</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => uploadDoc(e.target.files?.[0], setInsPath)}
              />
            </label>
            <label className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-stone-300 bg-[#faf9f6] p-3 text-center">
              <FileCheck2 className="h-4 w-4 text-[#0f4c3a]" />
              <span className="mt-1 font-semibold">{pucPath ? "PUC OK" : "PUC"}</span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => uploadDoc(e.target.files?.[0], setPucPath)}
              />
            </label>
          </div>

          <button
            type="submit"
            className="mt-5 rounded-xl bg-[#0f4c3a] px-5 py-3 text-sm font-semibold text-white"
          >
            Submit Car for Admin Approval
          </button>
        </form>
      )}

      {/* Vendor Availability / Block Dates */}
      {tab === "availability" && data && (
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5">
            <div className="flex items-center gap-2">
              <CalendarOff className="h-4 w-4 text-[#0f4c3a]" />
              <h2 className="text-base font-semibold text-[#141414]">
                Block Dates on Your Cars
              </h2>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <select
                value={blkVehicleId}
                onChange={(e) => setBlkVehicleId(e.target.value)}
                className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2.5"
              >
                {data.vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.makeModel} ({v.licensePlate})
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="datetime-local"
                  value={blkStart}
                  onChange={(e) => setBlkStart(e.target.value)}
                  className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                />
                <input
                  type="datetime-local"
                  value={blkEnd}
                  onChange={(e) => setBlkEnd(e.target.value)}
                  className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                />
              </div>
              <select
                value={blkReason}
                onChange={(e) =>
                  setBlkReason(e.target.value as "maintenance" | "cleaning" | "owner_use")
                }
                className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
              >
                <option value="maintenance">Servicing / Maintenance</option>
                <option value="cleaning">Detailing / Cleaning</option>
                <option value="owner_use">Personal Use</option>
              </select>
              <input
                type="text"
                value={blkNotes}
                onChange={(e) => setBlkNotes(e.target.value)}
                placeholder="Reason note..."
                className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
              />
              <button
                type="button"
                onClick={() => {
                  if (!blkStart || !blkEnd) return;
                  runVendorPatch(
                    {
                      action: "block_dates",
                      vehicleId: blkVehicleId,
                      startAt: new Date(blkStart).toISOString(),
                      endAt: new Date(blkEnd).toISOString(),
                      reason: blkReason,
                      notes: blkNotes,
                    },
                    "Car dates blocked!"
                  );
                }}
                className="rounded-xl bg-[#0f4c3a] px-4 py-2.5 font-semibold text-white"
              >
                Block Car Dates
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5">
            <h3 className="text-base font-semibold text-[#141414]">Active Blocked Slots</h3>
            <div className="mt-3 space-y-2 text-xs">
              {data.blockedSlots.length === 0 ? (
                <p className="text-stone-500">No blocked windows on your cars.</p>
              ) : (
                data.blockedSlots.map((blk) => {
                  const v = data.vehicles.find((x) => x.id === blk.vehicleId);
                  return (
                    <div
                      key={blk.id}
                      className="flex items-center justify-between rounded-xl bg-[#faf9f6] p-3"
                    >
                      <div>
                        <div className="font-semibold text-[#141414]">
                          {v?.makeModel} • {blk.reason.toUpperCase()}
                        </div>
                        <div className="text-stone-500">
                          {new Date(blk.startAt).toLocaleDateString("en-IN")} →{" "}
                          {new Date(blk.endAt).toLocaleDateString("en-IN")}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          runVendorPatch(
                            { action: "unblock_dates", blockId: blk.id },
                            "Block removed."
                          )
                        }
                        className="font-semibold text-rose-700"
                      >
                        Unblock
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* GPS Live & Route History */}
      {tab === "gps" && data && (
        <div className="mt-4 space-y-4">
          <LiveGpsMap
            title="Your Fleet Live GPS Map"
            pins={data.vehicles.map((v) => {
              const active = data.bookings.find((b) => b.vehicleId === v.id && b.status === "active");
              return {
                id: v.id,
                label: v.makeModel,
                plate: v.licensePlate,
                lat: active?.gpsLat ?? v.gpsLat,
                lng: active?.gpsLng ?? v.gpsLng,
                active: Boolean(active),
              };
            })}
          />

          {activeTrailBooking && (
            <div className="rounded-3xl border border-[#e7e5e0] bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#141414]">
                  <Navigation className="h-4 w-4 text-[#0f4c3a]" />
                  Trip GPS History (Dispute Resolution)
                </span>
                <select
                  value={activeTrailBooking.id}
                  onChange={(e) => setSelectedTrailBookingId(e.target.value)}
                  className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-1.5 font-mono"
                >
                  {trailCandidates.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bookingCode} — {b.vehicle.makeModel}
                    </option>
                  ))}
                </select>
              </div>
              <LiveGpsMap
                trail={activeTrailBooking.gpsHistory}
                title={`Route History: ${activeTrailBooking.bookingCode}`}
              />
            </div>
          )}
        </div>
      )}

      {/* Earnings & Car Usage Reports */}
      {tab === "earnings" && data && (
        <div className="mt-4 space-y-5">
          {/* Car Usage Breakdown */}
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#0f4c3a]" />
                <h2 className="text-base font-semibold text-[#141414]">
                  Car Usage &amp; Revenue Report
                </h2>
              </div>
              <button
                type="button"
                onClick={downloadVendorCsv}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#141414] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {data.vehicles.map((v) => {
                const vBookings = data.bookings.filter((b) => b.vehicleId === v.id && b.status !== "cancelled");
                const vRev = vBookings.reduce((s, b) => s + b.vendorPayableAmount, 0);
                return (
                  <div key={v.id} className="rounded-2xl bg-[#faf9f6] p-3.5 text-xs">
                    <div className="font-semibold text-[#141414]">{v.makeModel}</div>
                    <div className="font-mono text-[11px] text-stone-500">
                      {vBookings.length} bookings • {v.tripCount} total trips
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-[#0f4c3a]">
                      {formatInr(vRev)} net
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5">
            <h3 className="text-base font-semibold text-[#141414]">
              Weekly / Monthly Settlement Ledger
            </h3>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e7e5e0] text-stone-500">
                    <th className="py-2 font-semibold">Booking</th>
                    <th className="py-2 font-semibold">Car</th>
                    <th className="py-2 font-semibold">Gross</th>
                    <th className="py-2 font-semibold">Admin Comm.</th>
                    <th className="py-2 font-semibold">Your Payable</th>
                    <th className="py-2 font-semibold">Settlement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e7e5e0]">
                  {data.bookings
                    .filter((b) => b.status === "completed")
                    .map((b) => (
                      <tr key={b.id}>
                        <td className="py-3 font-mono font-semibold">{b.bookingCode}</td>
                        <td className="py-3">{b.vehicle.makeModel}</td>
                        <td className="py-3 font-mono">
                          {formatInr(
                            b.rentalAmount + b.extraKmCharge + b.lateFeeCharge + b.fuelDiffCharge + b.finesCharge + b.damageCharge
                          )}
                        </td>
                        <td className="py-3 font-mono text-stone-500">
                          −{formatInr(b.adminCommissionAmount)} ({b.commissionPercent}%)
                        </td>
                        <td className="py-3 font-mono font-bold text-[#0f4c3a]">
                          {formatInr(b.vendorPayableAmount)}
                        </td>
                        <td className="py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                              b.settlementStatus === "settled"
                                ? "bg-emerald-100 text-[#0f4c3a]"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {b.settlementStatus === "settled" ? (
                              <span className="inline-flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" /> Paid
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" /> Pending
                              </span>
                            )}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
