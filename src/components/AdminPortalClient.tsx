"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Ban,
  CalendarRange,
  Check,
  ChevronDown,
  ClipboardCheck,
  Database,
  Download,
  Edit3,
  FileCheck2,
  Lock,
  LogOut,
  Navigation,
  PlusCircle,
  RefreshCw,
  Settings,
  ShieldAlert,
  Store,
  Trash2,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { formatInr } from "@/lib/brand";
import { LiveGpsMap } from "@/components/LiveGpsMap";
import { TripPhotoGrid } from "@/components/TripPhotoGrid";
import type {
  BlockedSlot,
  BookingWithDetails,
  Customer,
  MasterData,
  PlatformSettings,
  Vehicle,
  VehicleCategory,
  VehicleStatus,
  Vendor,
} from "@/lib/types";

interface AdminOverview {
  vehicles: Vehicle[];
  bookings: BookingWithDetails[];
  blockedSlots: BlockedSlot[];
  customers: Customer[];
  vendors: Vendor[];
  settings: PlatformSettings;
  masterData: MasterData;
}

type AdminTab =
  | "queue"
  | "users"
  | "vendors"
  | "fleet"
  | "gps"
  | "settlements"
  | "master"
  | "manual";

export function AdminPortalClient({ initialAuthed }: { initialAuthed: boolean }) {
  const [authed, setAuthed] = useState(initialAuthed);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<AdminTab>("queue");
  const [mobileGanttOpen, setMobileGanttOpen] = useState(false);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const defaultDatePair = useMemo(() => {
    const d1 = new Date();
    d1.setDate(d1.getDate() + 4);
    d1.setHours(10, 0, 0, 0);
    const d2 = new Date(d1);
    d2.setDate(d2.getDate() + 1);
    const fmt = (d: Date) => {
      const p = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(
        d.getHours()
      )}:00`;
    };
    return { start: fmt(d1), end: fmt(d2) };
  }, []);

  // Manual booking form
  const [manVehicleId, setManVehicleId] = useState("veh-1");
  const [manPickup, setManPickup] = useState(defaultDatePair.start);
  const [manReturn, setManReturn] = useState(defaultDatePair.end);
  const [manName, setManName] = useState("");
  const [manPhone, setManPhone] = useState("");
  const [manDl, setManDl] = useState("");
  const [manNotes, setManNotes] = useState("");

  // Block slot form
  const [blkVehicleId, setBlkVehicleId] = useState("veh-3");
  const [blkStart, setBlkStart] = useState(defaultDatePair.start);
  const [blkEnd, setBlkEnd] = useState(defaultDatePair.end);
  const [blkReason, setBlkReason] = useState<"maintenance" | "cleaning" | "owner_use">(
    "maintenance"
  );
  const [blkNotes, setBlkNotes] = useState("");

  // End trip verification & Adjust charges
  const [endVerifyId, setEndVerifyId] = useState<string | null>(null);
  const [endOdo, setEndOdo] = useState("");
  const [startFuel, setStartFuel] = useState("100");
  const [endFuel, setEndFuel] = useState("100");
  const [finesCharge, setFinesCharge] = useState("0");
  const [damageCharge, setDamageCharge] = useState("0");

  const [adjustId, setAdjustId] = useState<string | null>(null);
  const [adjKm, setAdjKm] = useState("0");
  const [adjLate, setAdjLate] = useState("0");
  const [adjFuel, setAdjFuel] = useState("0");
  const [adjFines, setAdjFines] = useState("0");
  const [adjDmg, setAdjDmg] = useState("0");

  // Inspection
  const [inspectBookingId, setInspectBookingId] = useState<string | null>(null);
  const [inspStage, setInspStage] = useState<"pickup" | "return">("pickup");
  const [inspOdo, setInspOdo] = useState("");
  const [inspFuel, setInspFuel] = useState("100");
  const [inspNotes, setInspNotes] = useState("");

  // Drilldowns
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [expandedVendorId, setExpandedVendorId] = useState<string | null>(null);

  // Admin Add / Edit Car
  const [showAddCar, setShowAddCar] = useState(false);
  const [newCarModel, setNewCarModel] = useState("");
  const [newCarPlate, setNewCarPlate] = useState("");
  const [newCarCat, setNewCarCat] = useState<VehicleCategory>("SUV");
  const [newCarFuel, setNewCarFuel] = useState<Vehicle["fuelType"]>("Petrol");
  const [newCarDaily, setNewCarDaily] = useState("3200");
  const [newCarVendorId, setNewCarVendorId] = useState("vnd-1");

  const [editCarId, setEditCarId] = useState<string | null>(null);
  const [editCarDaily, setEditCarDaily] = useState("");
  const [editCarHourly, setEditCarHourly] = useState("");
  const [editCarDeposit, setEditCarDeposit] = useState("");

  // GPS Trail selector
  const [selectedTrailId, setSelectedTrailId] = useState<string>("");

  // Global Pricing Settings
  const [setComm, setSetComm] = useState("15");
  const [setExtraKm, setSetExtraKm] = useState("12");
  const [setLateFee, setSetLateFee] = useState("250");
  const [setDelivFee, setSetDelivFee] = useState("499");
  const [setFuelRate, setSetFuelRate] = useState("60");
  const [setDmgMin, setSetDmgMin] = useState("1500");
  const [setCodEnabled, setSetCodEnabled] = useState(true);

  // Master Data Add
  const [masterKind, setMasterKind] = useState<
    "city" | "brand" | "model" | "category" | "fuel"
  >("city");
  const [masterVal, setMasterVal] = useState("");

  const syncSettingsFields = (s?: PlatformSettings) => {
    if (!s) return;
    setSetComm(String(s.globalCommissionPercent));
    setSetExtraKm(String(s.defaultExtraKmRate));
    setSetLateFee(String(s.defaultLateFeePerHour));
    setSetDelivFee(String(s.defaultDeliveryFee));
    setSetFuelRate(String(s.fuelDiffRatePerPercent));
    setSetDmgMin(String(s.damagePenaltyMin));
    setSetCodEnabled(s.codEnabled);
  };

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview");
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      const json = (await res.json()) as AdminOverview;
      setData(json);
      syncSettingsFields(json.settings);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    let active = true;
    fetch("/api/admin/overview")
      .then(async (res) => {
        if (res.status === 401) {
          if (active) setAuthed(false);
          return;
        }
        const json = (await res.json()) as AdminOverview;
        if (active) {
          setData(json);
          syncSettingsFields(json.settings);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authed]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setAuthError(json.error || "Invalid username or password.");
      return;
    }
    setAuthed(true);
    setPassword("");
  }

  async function handleLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthed(false);
    setData(null);
  }

  async function runManage(payload: Record<string, unknown>, okText: string) {
    setBanner(null);
    const res = await fetch("/api/admin/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setBanner({ type: "err", text: json.error || "Action failed." });
      return;
    }
    setBanner({ type: "ok", text: okText });
    setEndVerifyId(null);
    setAdjustId(null);
    setEditCarId(null);
    fetchOverview();
  }

  async function handleBookingAction(
    bookingId: string,
    action: "approve" | "reject" | "pickup" | "complete" | "cancel"
  ) {
    setBanner(null);
    const res = await fetch(`/api/admin/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) {
      setBanner({ type: "err", text: "Failed to update booking status." });
      return;
    }
    setBanner({ type: "ok", text: `Booking updated (${action}).` });
    fetchOverview();
  }

  async function handleSaveInspection(e: React.FormEvent) {
    e.preventDefault();
    if (!inspectBookingId) return;
    const res = await fetch(`/api/admin/bookings/${inspectBookingId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        stage: inspStage,
        odometerKm: Number(inspOdo),
        fuelPercent: Number(inspFuel),
        damageNotes: inspNotes,
      }),
    });
    if (res.ok) {
      setBanner({ type: "ok", text: `${inspStage.toUpperCase()} inspection logged.` });
      setInspectBookingId(null);
      setInspOdo("");
      setInspNotes("");
      fetchOverview();
    }
  }

  async function handleCreateManualBooking(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    const res = await fetch("/api/admin/overview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vehicleId: manVehicleId,
        pickupAt: new Date(manPickup).toISOString(),
        returnAt: new Date(manReturn).toISOString(),
        fullName: manName,
        phone: manPhone,
        licenseNumber: manDl,
        notes: manNotes,
      }),
    });
    const json = (await res.json()) as { error?: string; booking?: { bookingCode: string } };
    if (!res.ok) {
      setBanner({ type: "err", text: json.error || "Could not log manual booking." });
      return;
    }
    setBanner({ type: "ok", text: `Logged booking ${json.booking?.bookingCode}.` });
    setManName("");
    setManPhone("");
    setManDl("");
    setManNotes("");
    fetchOverview();
  }

  async function handleCreateBlock(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    const res = await fetch("/api/admin/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vehicleId: blkVehicleId,
        startAt: new Date(blkStart).toISOString(),
        endAt: new Date(blkEnd).toISOString(),
        reason: blkReason,
        notes: blkNotes,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setBanner({ type: "err", text: json.error || "Could not block dates." });
      return;
    }
    setBanner({ type: "ok", text: "Vehicle slot blocked." });
    setBlkNotes("");
    fetchOverview();
  }

  async function handleDeleteBlock(id: string) {
    await fetch(`/api/admin/blocks?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    fetchOverview();
  }

  async function handleUpdateVehicle(
    vehicleId: string,
    updates: { status?: VehicleStatus }
  ) {
    const res = await fetch(`/api/admin/vehicles/${vehicleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (res.ok) {
      setBanner({ type: "ok", text: "Vehicle updated." });
      fetchOverview();
    }
  }

  function downloadCsvReport(mode: "bookings" | "gst") {
    if (!data) return;
    const rows =
      mode === "bookings"
        ? [
            [
              "Code",
              "Car",
              "Vendor",
              "Customer",
              "Status",
              "Rental",
              "ExtraKM",
              "LateFee",
              "FuelDiff",
              "Fines",
              "Damage",
              "AdminComm",
              "VendorPayable",
              "Settlement",
            ].join(","),
            ...data.bookings.map((b) =>
              [
                b.bookingCode,
                `"${b.vehicle.makeModel}"`,
                `"${b.vendor.businessName}"`,
                `"${b.customer.fullName}"`,
                b.status,
                b.rentalAmount,
                b.extraKmCharge,
                b.lateFeeCharge,
                b.fuelDiffCharge,
                b.finesCharge,
                b.damageCharge,
                b.adminCommissionAmount,
                b.vendorPayableAmount,
                b.settlementStatus,
              ].join(",")
            ),
          ].join("\n")
        : [
            ["Invoice", "Date", "TaxableBase", "GST5Percent", "TotalRental", "AdminCommission", "VendorPayable"].join(","),
            ...data.bookings
              .filter((b) => b.status !== "cancelled")
              .map((b) => {
                const taxable = Math.round(b.rentalAmount / 1.05);
                const gst = b.rentalAmount - taxable;
                return [
                  `INV-${b.bookingCode}`,
                  b.createdAt.slice(0, 10),
                  taxable,
                  gst,
                  b.rentalAmount,
                  b.adminCommissionAmount,
                  b.vendorPayableAmount,
                ].join(",");
              }),
          ].join("\n");

    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `own-cars-${mode}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const ganttDays = useMemo(() => {
    const arr: Array<{ date: Date; label: string; dayStart: number; dayEnd: number }> = [];
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    for (let i = 0; i < 14; i++) {
      const d = new Date(base);
      d.setDate(d.getDate() + i);
      const dayStart = d.getTime();
      arr.push({
        date: d,
        label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        dayStart,
        dayEnd: dayStart + 24 * 60 * 60 * 1000,
      });
    }
    return arr;
  }, []);

  if (!authed) {
    return (
      <div className="mx-auto max-w-md px-4 py-10 sm:py-16">
        <div className="rounded-3xl border border-[#e5e0d3] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#147d73]/10 text-[#147d73]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-[#141414] sm:text-2xl">
            Super Admin Login
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
            Manage users, vendor KYC, car approvals, commissions, settlements, GPS, and master data.
          </p>

          <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700">Username</label>
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2.5 text-sm outline-none focus:border-[#147d73]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700">Password</label>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3.5 py-2.5 text-sm outline-none focus:border-[#147d73]"
                required
              />
            </div>

            {authError && <p className="text-xs font-medium text-rose-600">{authError}</p>}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#147d73] py-3 text-sm font-semibold text-white hover:bg-[#0e6159]"
            >
              Sign In as Super Admin
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between gap-2 rounded-xl bg-[#faf7ee] p-3 text-xs text-stone-600">
            <div>
              Demo: <span className="font-mono font-bold text-[#141414]">admin</span> /{" "}
              <span className="font-mono font-bold text-[#141414]">owncars1234</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setUsername("admin");
                setPassword("owncars1234");
                setAuthError("");
              }}
              className="rounded-lg border border-[#e5e0d3] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#147d73]"
            >
              Auto-fill
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeBookings =
    data?.bookings.filter(
      (b) => b.status === "confirmed" || b.status === "active" || b.status === "completed"
    ) ?? [];

  const confirmedRevenue = activeBookings.reduce(
    (acc, b) =>
      acc + b.rentalAmount + b.extraKmCharge + b.lateFeeCharge + b.fuelDiffCharge + b.finesCharge + b.damageCharge,
    0
  );
  const adminCommTotal = activeBookings.reduce((acc, b) => acc + b.adminCommissionAmount, 0);
  const totalGstCollected = activeBookings.reduce(
    (acc, b) => acc + (b.rentalAmount - Math.round(b.rentalAmount / 1.05)),
    0
  );

  const trailBookings =
    data?.bookings.filter((b) => b.gpsHistory && b.gpsHistory.length > 0) ?? [];
  const activeTrailBooking =
    trailBookings.find((b) => b.id === selectedTrailId) ?? trailBookings[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141414] sm:text-3xl">
            Super Admin Portal
          </h1>
          <p className="mt-0.5 text-xs text-stone-600 sm:mt-1 sm:text-sm">
            Fleet approvals, User &amp; Vendor KYC, Commissions, GST, Refunds &amp; Master Data.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5e0d3] bg-white px-3 py-2 text-xs font-semibold text-stone-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5e0d3] bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:text-rose-700"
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
              ? "border border-emerald-200 bg-emerald-50 text-[#147d73]"
              : "border border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPIs */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-[#e5e0d3] bg-white p-3.5">
          <div className="text-[11px] text-stone-500">Active Cars</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414]">
            {data?.vehicles.filter((v) => v.status === "active" && v.approvalStatus === "approved").length ?? 0}/
            {data?.vehicles.length ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e5e0d3] bg-white p-3.5">
          <div className="text-[11px] text-stone-500">Bookings</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414]">
            {data?.bookings.length ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e5e0d3] bg-white p-3.5">
          <div className="text-[11px] text-stone-500">Users</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414]">
            {data?.customers.length ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e5e0d3] bg-white p-3.5">
          <div className="text-[11px] text-stone-500">Vendors</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414]">
            {data?.vendors.length ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e5e0d3] bg-white p-3.5">
          <div className="text-[11px] text-stone-500">Gross Revenue</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414]">
            {formatInr(confirmedRevenue)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
          <div className="text-[11px] text-[#147d73]">Admin Commission</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#147d73]">
            {formatInr(adminCommTotal)}
          </div>
        </div>
      </div>

      {/* Master Gantt Calendar */}
      {data && (
        <div className="mt-5 rounded-3xl border border-[#e5e0d3] bg-white p-4 sm:mt-7 sm:p-5">
          <button
            type="button"
            onClick={() => setMobileGanttOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 md:hidden"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-[#141414]">
              <CalendarRange className="h-4 w-4 text-[#147d73]" />
              Fleet Master Calendar (14d)
            </span>
            <ChevronDown
              className={`h-4 w-4 text-stone-500 transition-transform ${
                mobileGanttOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <div className={`${mobileGanttOpen ? "mt-4 block" : "hidden"} md:block`}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="hidden items-center gap-2 md:flex">
                <CalendarRange className="h-4 w-4 text-[#147d73]" />
                <h2 className="text-base font-semibold text-[#141414]">
                  Master Fleet Availability (14 Days)
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-stone-600">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Pending
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#147d73]" /> Confirmed
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#141414]" /> Active
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Blocked
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-y border-[#e5e0d3] bg-[#faf7ee]">
                    <th className="w-48 px-3 py-2 font-semibold text-stone-600">Vehicle</th>
                    {ganttDays.map((d) => (
                      <th
                        key={d.dayStart}
                        className="px-1 py-2 text-center font-mono text-[10px] font-semibold text-stone-500"
                      >
                        {d.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e0d3]">
                  {data.vehicles
                    .filter((v) => v.status !== "retired")
                    .map((veh) => (
                      <tr key={veh.id}>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-[#141414]">{veh.makeModel}</div>
                          <div className="font-mono text-[10px] text-stone-500">
                            {veh.licensePlate}
                          </div>
                        </td>
                        {ganttDays.map((day) => {
                          const booking = data.bookings.find(
                            (b) =>
                              b.vehicleId === veh.id &&
                              b.status !== "cancelled" &&
                              b.status !== "completed" &&
                              new Date(b.pickupAt).getTime() < day.dayEnd &&
                              new Date(b.returnAt).getTime() > day.dayStart
                          );
                          const block = data.blockedSlots.find(
                            (blk) =>
                              blk.vehicleId === veh.id &&
                              new Date(blk.startAt).getTime() < day.dayEnd &&
                              new Date(blk.endAt).getTime() > day.dayStart
                          );

                          let cellClass = "bg-emerald-50/40";
                          let cellLabel = "";
                          if (booking) {
                            cellLabel = booking.bookingCode.replace(/^(KD|OC)-/, "");
                            cellClass =
                              booking.status === "pending_approval"
                                ? "bg-amber-400 text-amber-950 font-bold"
                                : booking.status === "active"
                                  ? "bg-[#141414] text-white font-bold"
                                  : "bg-[#147d73] text-white font-bold";
                          } else if (block) {
                            cellLabel = "BLK";
                            cellClass = "bg-rose-500 text-white font-bold";
                          }

                          return (
                            <td key={day.dayStart} className="p-1">
                              <div
                                className={`flex h-7 items-center justify-center rounded-md font-mono text-[10px] ${cellClass}`}
                              >
                                {cellLabel}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="no-scrollbar -mx-4 mt-6 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {(
          [
            { id: "queue", label: `Bookings (${data?.bookings.length ?? 0})` },
            { id: "users", label: `Users (${data?.customers.length ?? 0})` },
            { id: "vendors", label: `Vendors (${data?.vendors.length ?? 0})` },
            { id: "fleet", label: `Cars & Docs (${data?.vehicles.length ?? 0})` },
            { id: "gps", label: "GPS Map" },
            { id: "settlements", label: "Pricing, GST & Refunds" },
            { id: "master", label: "Master Data & CSV" },
            { id: "manual", label: "+ Walk-in / Block" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold ${
              tab === t.id
                ? "bg-[#141414] text-white"
                : "border border-[#e5e0d3] bg-white text-stone-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Bookings Queue */}
      {tab === "queue" && data && (
        <div className="mt-4 space-y-4">
          {data.bookings.map((b) => (
            <div key={b.id} className="rounded-3xl border border-[#e5e0d3] bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#141414]">
                      {b.bookingCode}
                    </span>
                    <span className="rounded-full bg-[#faf7ee] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-stone-700">
                      {b.status.replace("_", " ")}
                    </span>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-medium text-stone-600">
                      {b.vendor.businessName}
                    </span>
                    {b.paymentMode === "cod_deposit" && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        {b.codCollected ? "COD Collected" : "COD Due"}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#141414]">
                    {b.vehicle.makeModel} ({b.vehicle.licensePlate})
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span>
                      {b.customer.fullName} • {b.customer.phone} • DL: {b.customer.licenseNumber}
                    </span>
                    {b.customer.licenseImagePath && (
                      <a
                        href={b.customer.licenseImagePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#147d73] hover:underline"
                      >
                        DL Photo
                      </a>
                    )}
                    {b.customer.govtIdImagePath && (
                      <a
                        href={b.customer.govtIdImagePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#147d73] hover:underline"
                      >
                        {b.customer.govtIdType}
                      </a>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-base font-bold text-[#141414]">
                    {formatInr(
                      b.rentalAmount +
                        b.extraKmCharge +
                        b.lateFeeCharge +
                        b.fuelDiffCharge +
                        b.finesCharge +
                        b.damageCharge
                    )}
                  </div>
                  <div className="text-[11px] text-stone-500">
                    Comm: {formatInr(b.adminCommissionAmount)} ({b.commissionPercent}%)
                  </div>
                </div>
              </div>

              {b.startPhotos && (
                <TripPhotoGrid photos={b.startPhotos} title="Start-Trip Photos (4)" />
              )}
              {b.endPhotos && (
                <TripPhotoGrid photos={b.endPhotos} title="End-Trip Photos (4)" />
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                {b.status === "pending_approval" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleBookingAction(b.id, "approve")}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#147d73] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve Booking
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBookingAction(b.id, "reject")}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" /> Reject
                    </button>
                  </>
                )}

                {b.status === "confirmed" && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        runManage(
                          { action: "approve_trip_start", bookingId: b.id, allowWithoutPhotos: true },
                          "Trip started & GPS activated."
                        )
                      }
                      className="rounded-xl bg-[#147d73] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0e6159]"
                    >
                      Approve Trip Start
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBookingAction(b.id, "cancel")}
                      className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700"
                    >
                      Cancel Booking
                    </button>
                  </>
                )}

                {b.paymentMode === "cod_deposit" && !b.codCollected && b.status !== "cancelled" && (
                  <button
                    type="button"
                    onClick={() =>
                      runManage({ action: "mark_cod_collected", bookingId: b.id }, "COD deposit marked collected.")
                    }
                    className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900"
                  >
                    Mark COD Collected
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
                    End Trip &amp; Add Charges
                  </button>
                )}

                {b.status === "completed" && (
                  <button
                    type="button"
                    onClick={() => {
                      if (adjustId === b.id) {
                        setAdjustId(null);
                      } else {
                        setAdjustId(b.id);
                        setAdjKm(String(b.extraKmCharge));
                        setAdjLate(String(b.lateFeeCharge));
                        setAdjFuel(String(b.fuelDiffCharge));
                        setAdjFines(String(b.finesCharge));
                        setAdjDmg(String(b.damageCharge));
                      }
                    }}
                    className="rounded-xl border border-[#e5e0d3] px-3 py-2 text-xs font-semibold text-stone-700"
                  >
                    Adjust Charges
                  </button>
                )}

                {(b.status === "confirmed" || b.status === "active") && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectBookingId(inspectBookingId === b.id ? null : b.id);
                      setInspStage(b.status === "confirmed" ? "pickup" : "return");
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#e5e0d3] px-3 py-2 text-xs font-semibold"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5 text-[#147d73]" /> Inspection
                  </button>
                )}

                <Link
                  href={`/trips/${b.bookingCode}`}
                  className="rounded-xl border border-[#e5e0d3] px-3 py-2 text-xs font-semibold text-stone-700"
                >
                  Trip Pass
                </Link>
              </div>

              {endVerifyId === b.id && (
                <div className="mt-3 grid gap-3 rounded-2xl border border-[#e5e0d3] bg-[#faf7ee] p-4 text-xs sm:grid-cols-5">
                  <div>
                    <label className="font-semibold">End Odo (Start: {b.startOdometerKm})</label>
                    <input
                      type="number"
                      value={endOdo}
                      onChange={(e) => setEndOdo(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2.5 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">Start Fuel %</label>
                    <input
                      type="number"
                      value={startFuel}
                      onChange={(e) => setStartFuel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2.5 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">End Fuel %</label>
                    <input
                      type="number"
                      value={endFuel}
                      onChange={(e) => setEndFuel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2.5 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">Fines / Damage (₹)</label>
                    <div className="mt-1 flex gap-1">
                      <input
                        type="number"
                        value={finesCharge}
                        onChange={(e) => setFinesCharge(e.target.value)}
                        className="w-1/2 rounded-lg border border-[#e5e0d3] bg-white px-2 py-2"
                      />
                      <input
                        type="number"
                        value={damageCharge}
                        onChange={(e) => setDamageCharge(e.target.value)}
                        className="w-1/2 rounded-lg border border-[#e5e0d3] bg-white px-2 py-2"
                      />
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() =>
                        runManage(
                          {
                            action: "end_trip_settle",
                            bookingId: b.id,
                            endOdometerKm: Number(endOdo),
                            startFuelPercent: Number(startFuel),
                            endFuelPercent: Number(endFuel),
                            finesCharge: Number(finesCharge),
                            damageCharge: Number(damageCharge),
                          },
                          "Trip completed & charges billed!"
                        )
                      }
                      className="w-full rounded-xl bg-[#147d73] px-4 py-2 font-semibold text-white"
                    >
                      Complete &amp; Bill
                    </button>
                  </div>
                </div>
              )}

              {adjustId === b.id && (
                <div className="mt-3 grid gap-2 rounded-2xl border border-[#e5e0d3] bg-[#faf7ee] p-4 text-xs sm:grid-cols-6">
                  <label>
                    Extra KM ₹
                    <input
                      type="number"
                      value={adjKm}
                      onChange={(e) => setAdjKm(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2 py-1.5"
                    />
                  </label>
                  <label>
                    Late Fee ₹
                    <input
                      type="number"
                      value={adjLate}
                      onChange={(e) => setAdjLate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2 py-1.5"
                    />
                  </label>
                  <label>
                    Fuel Diff ₹
                    <input
                      type="number"
                      value={adjFuel}
                      onChange={(e) => setAdjFuel(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2 py-1.5"
                    />
                  </label>
                  <label>
                    Fines ₹
                    <input
                      type="number"
                      value={adjFines}
                      onChange={(e) => setAdjFines(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2 py-1.5"
                    />
                  </label>
                  <label>
                    Damage ₹
                    <input
                      type="number"
                      value={adjDmg}
                      onChange={(e) => setAdjDmg(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2 py-1.5"
                    />
                  </label>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() =>
                        runManage(
                          {
                            action: "adjust_charges",
                            bookingId: b.id,
                            extraKmCharge: Number(adjKm),
                            lateFeeCharge: Number(adjLate),
                            fuelDiffCharge: Number(adjFuel),
                            finesCharge: Number(adjFines),
                            damageCharge: Number(adjDmg),
                          },
                          "Extra charges & commission updated."
                        )
                      }
                      className="w-full rounded-lg bg-[#147d73] py-2 font-semibold text-white"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}

              {inspectBookingId === b.id && (
                <form
                  onSubmit={handleSaveInspection}
                  className="mt-3 grid gap-3 rounded-2xl border border-[#147d73]/30 bg-[#147d73]/5 p-4 text-xs sm:grid-cols-4"
                >
                  <select
                    value={inspStage}
                    onChange={(e) => setInspStage(e.target.value as "pickup" | "return")}
                    className="rounded-lg border border-[#e5e0d3] bg-white px-2.5 py-2"
                  >
                    <option value="pickup">Pickup</option>
                    <option value="return">Return</option>
                  </select>
                  <input
                    type="number"
                    value={inspOdo}
                    onChange={(e) => setInspOdo(e.target.value)}
                    placeholder="Odometer km"
                    className="rounded-lg border border-[#e5e0d3] bg-white px-2.5 py-2"
                    required
                  />
                  <input
                    type="number"
                    value={inspFuel}
                    onChange={(e) => setInspFuel(e.target.value)}
                    placeholder="Fuel %"
                    className="rounded-lg border border-[#e5e0d3] bg-white px-2.5 py-2"
                    required
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#147d73] px-4 py-2 font-semibold text-white"
                  >
                    Save Log
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: User Management (Verify / Reject / Block / History) */}
      {tab === "users" && data && (
        <div className="mt-4 space-y-3">
          {data.customers.map((u) => {
            const uBookings = data.bookings.filter((b) => b.customerId === u.id);
            return (
              <div
                key={u.id}
                className="rounded-2xl border border-[#e5e0d3] bg-white p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Users className="h-4 w-4 text-[#147d73]" />
                      <span className="text-sm font-semibold text-[#141414]">{u.fullName}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          u.kycStatus === "verified"
                            ? "bg-emerald-100 text-[#147d73]"
                            : u.kycStatus === "rejected"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {u.kycStatus}
                      </span>
                      {u.isBlocked && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                          BLOCKED
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-stone-600">
                      <span>
                        {u.phone} • {u.email} • DL:{" "}
                        <span className="font-mono">{u.licenseNumber || "N/A"}</span>
                      </span>
                      {u.licenseImagePath && (
                        <a
                          href={u.licenseImagePath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#147d73] hover:underline"
                        >
                          DL Photo
                        </a>
                      )}
                      {u.govtIdImagePath && (
                        <a
                          href={u.govtIdImagePath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#147d73] hover:underline"
                        >
                          {u.govtIdType}
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedUserId(expandedUserId === u.id ? null : u.id)
                      }
                      className="rounded-xl border border-[#e5e0d3] px-3 py-1.5 font-semibold"
                    >
                      History ({uBookings.length})
                    </button>
                    {u.kycStatus !== "verified" && (
                      <button
                        type="button"
                        onClick={() =>
                          runManage(
                            { action: "verify_user", customerId: u.id, kycStatus: "verified" },
                            `${u.fullName} KYC verified.`
                          )
                        }
                        className="rounded-xl bg-[#147d73] px-3 py-1.5 font-semibold text-white"
                      >
                        Verify
                      </button>
                    )}
                    {u.kycStatus !== "rejected" && (
                      <button
                        type="button"
                        onClick={() =>
                          runManage(
                            { action: "verify_user", customerId: u.id, kycStatus: "rejected" },
                            `${u.fullName} KYC rejected.`
                          )
                        }
                        className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 font-semibold text-amber-900"
                      >
                        Reject Docs
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        runManage(
                          { action: "block_user", customerId: u.id, isBlocked: !u.isBlocked },
                          u.isBlocked ? "User unblocked." : "User blocked."
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700"
                    >
                      <Ban className="h-3 w-3" />
                      {u.isBlocked ? "Unblock" : "Block"}
                    </button>
                  </div>
                </div>

                {expandedUserId === u.id && (
                  <div className="mt-3 space-y-1.5 border-t border-[#e5e0d3] pt-3">
                    {uBookings.length === 0 ? (
                      <div className="text-stone-500">No bookings yet.</div>
                    ) : (
                      uBookings.map((ub) => (
                        <div
                          key={ub.id}
                          className="flex items-center justify-between rounded-xl bg-[#faf7ee] px-3 py-2"
                        >
                          <span>
                            <strong className="font-mono">{ub.bookingCode}</strong> •{" "}
                            {ub.vehicle.makeModel} ({ub.status})
                          </span>
                          <span className="font-mono font-semibold">
                            {formatInr(ub.rentalAmount)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: Vendor Management */}
      {tab === "vendors" && data && (
        <div className="mt-4 space-y-3">
          {data.vendors.map((vn) => {
            const vCars = data.vehicles.filter((c) => c.vendorId === vn.id);
            const vBookings = data.bookings.filter((b) => b.vendorId === vn.id);
            const vPayable = vBookings
              .filter((b) => b.status === "completed")
              .reduce((s, b) => s + b.vendorPayableAmount, 0);

            return (
              <div
                key={vn.id}
                className="rounded-2xl border border-[#e5e0d3] bg-white p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Store className="h-4 w-4 text-[#147d73]" />
                      <span className="text-sm font-semibold text-[#141414]">
                        {vn.businessName}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          vn.kycStatus === "verified"
                            ? "bg-emerald-100 text-[#147d73]"
                            : vn.kycStatus === "rejected"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {vn.kycStatus}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-stone-600">
                      <span>
                        {vn.ownerName} ({vn.city}) • {vn.phone} • Bank: {vn.bankAccountNumber} (
                        {vn.bankIfsc})
                      </span>
                      {vn.idProofPath && (
                        <a
                          href={vn.idProofPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#147d73] hover:underline"
                        >
                          ID Proof
                        </a>
                      )}
                      {vn.addressProofPath && (
                        <a
                          href={vn.addressProofPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#147d73] hover:underline"
                        >
                          Address Proof
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-1.5 rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-2.5 py-1">
                      <span>Comm %:</span>
                      <input
                        type="number"
                        defaultValue={vn.commissionPercent}
                        onBlur={(e) =>
                          runManage(
                            {
                              action: "set_vendor_commission",
                              vendorId: vn.id,
                              commissionPercent: Number(e.target.value),
                            },
                            `Commission updated for ${vn.businessName}.`
                          )
                        }
                        className="w-12 bg-transparent font-mono font-bold outline-none"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() =>
                        runManage(
                          {
                            action: "set_vendor_permissions",
                            vendorId: vn.id,
                            canManagePricing: !vn.canManagePricing,
                          },
                          `Pricing permission ${!vn.canManagePricing ? "enabled" : "locked"} for ${vn.businessName}.`
                        )
                      }
                      className="rounded-xl border border-[#e5e0d3] px-2.5 py-1.5 font-semibold"
                    >
                      Pricing: {vn.canManagePricing ? "Allowed" : "Locked"}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedVendorId(expandedVendorId === vn.id ? null : vn.id)
                      }
                      className="rounded-xl border border-[#e5e0d3] px-2.5 py-1.5 font-semibold"
                    >
                      Fleet ({vCars.length})
                    </button>

                    {vn.kycStatus !== "verified" && (
                      <button
                        type="button"
                        onClick={() =>
                          runManage(
                            { action: "approve_vendor", vendorId: vn.id, kycStatus: "verified" },
                            `${vn.businessName} approved!`
                          )
                        }
                        className="rounded-xl bg-[#147d73] px-3 py-1.5 font-semibold text-white"
                      >
                        Approve
                      </button>
                    )}

                    {vn.kycStatus !== "rejected" && (
                      <button
                        type="button"
                        onClick={() =>
                          runManage(
                            { action: "approve_vendor", vendorId: vn.id, kycStatus: "rejected" },
                            `${vn.businessName} rejected.`
                          )
                        }
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                </div>

                {expandedVendorId === vn.id && (
                  <div className="mt-3 rounded-2xl bg-[#faf7ee] p-3">
                    <div className="flex flex-wrap gap-4 font-semibold text-[#141414]">
                      <span>Cars: {vCars.length}</span>
                      <span>Bookings: {vBookings.length}</span>
                      <span className="text-[#147d73]">
                        Completed Payable: {formatInr(vPayable)}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {vCars.map((vc) => (
                        <span
                          key={vc.id}
                          className="rounded-full border border-[#e5e0d3] bg-white px-2.5 py-1"
                        >
                          {vc.makeModel} ({vc.licensePlate})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: Cars & Docs (Add / Edit / Delete / Approve / Reject / RC-Ins-PUC) */}
      {tab === "fleet" && data && (
        <div className="mt-4 space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowAddCar((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#147d73] px-4 py-2 text-xs font-semibold text-white"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              {showAddCar ? "Close Form" : "Admin Add Fallback Car"}
            </button>
          </div>

          {showAddCar && (
            <div className="rounded-3xl border border-[#e5e0d3] bg-white p-5 text-xs">
              <h3 className="text-sm font-semibold text-[#141414]">Add Car Directly (Auto-Approved)</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={newCarModel}
                  onChange={(e) => setNewCarModel(e.target.value)}
                  placeholder="Model (e.g. Tata Safari)"
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                />
                <input
                  type="text"
                  value={newCarPlate}
                  onChange={(e) => setNewCarPlate(e.target.value)}
                  placeholder="Plate (KA-03-XX-1111)"
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2 font-mono uppercase"
                />
                <input
                  type="number"
                  value={newCarDaily}
                  onChange={(e) => setNewCarDaily(e.target.value)}
                  placeholder="Daily Rate ₹"
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                />
                <select
                  value={newCarCat}
                  onChange={(e) => setNewCarCat(e.target.value as VehicleCategory)}
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                >
                  {data.masterData.categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={newCarFuel}
                  onChange={(e) => setNewCarFuel(e.target.value as Vehicle["fuelType"])}
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                >
                  {data.masterData.fuelTypes.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                <select
                  value={newCarVendorId}
                  onChange={(e) => setNewCarVendorId(e.target.value)}
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                >
                  {data.vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.businessName}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => {
                  runManage(
                    {
                      action: "add_car",
                      newCar: {
                        vendorId: newCarVendorId,
                        makeModel: newCarModel,
                        licensePlate: newCarPlate,
                        category: newCarCat,
                        fuelType: newCarFuel,
                        baseDailyRate: Number(newCarDaily),
                      },
                    },
                    "Car added & approved live!"
                  );
                  setShowAddCar(false);
                  setNewCarModel("");
                  setNewCarPlate("");
                }}
                className="mt-3 rounded-xl bg-[#147d73] px-4 py-2 font-semibold text-white"
              >
                Add Car Live
              </button>
            </div>
          )}

          {data.vehicles.map((v) => {
            const onActiveTrip = data.bookings.some(
              (b) => b.vehicleId === v.id && b.status === "active"
            );
            return (
              <div
                key={v.id}
                className="rounded-2xl border border-[#e5e0d3] bg-white p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#141414]">{v.makeModel}</span>
                      <span className="font-mono text-stone-500">{v.licensePlate}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          v.approvalStatus === "approved"
                            ? "bg-emerald-100 text-[#147d73]"
                            : v.approvalStatus === "rejected"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {v.approvalStatus}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          onActiveTrip
                            ? "bg-[#141414] text-white"
                            : v.status === "active"
                              ? "bg-[#147d73]/12 text-[#147d73]"
                              : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {onActiveTrip ? "On Trip" : v.status === "active" ? "Available" : v.status}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-stone-500">
                      <span>
                        {v.vendorName} • {formatInr(v.hourlyRate)}/h • {formatInr(v.baseDailyRate)}/d
                      </span>
                      {v.rcBookPath && (
                        <a
                          href={v.rcBookPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 font-semibold text-[#147d73] hover:underline"
                        >
                          <FileCheck2 className="h-3 w-3" /> RC
                        </a>
                      )}
                      {v.insurancePath && (
                        <a
                          href={v.insurancePath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#147d73] hover:underline"
                        >
                          Insurance
                        </a>
                      )}
                      {v.pucPath && (
                        <a
                          href={v.pucPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#147d73] hover:underline"
                        >
                          PUC
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {v.approvalStatus !== "approved" && (
                      <button
                        type="button"
                        onClick={() =>
                          runManage(
                            { action: "approve_car", vehicleId: v.id, approvalStatus: "approved" },
                            `${v.makeModel} approved & live!`
                          )
                        }
                        className="rounded-xl bg-[#147d73] px-3 py-1.5 font-semibold text-white"
                      >
                        Approve Live
                      </button>
                    )}
                    {v.approvalStatus !== "rejected" && (
                      <button
                        type="button"
                        onClick={() =>
                          runManage(
                            { action: "approve_car", vehicleId: v.id, approvalStatus: "rejected" },
                            `${v.makeModel} rejected.`
                          )
                        }
                        className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700"
                      >
                        Reject
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (editCarId === v.id) setEditCarId(null);
                        else {
                          setEditCarId(v.id);
                          setEditCarDaily(String(v.baseDailyRate));
                          setEditCarHourly(String(v.hourlyRate));
                          setEditCarDeposit(String(v.securityDeposit));
                        }
                      }}
                      className="rounded-xl border border-[#e5e0d3] p-1.5"
                      title="Edit rates"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateVehicle(v.id, {
                          status: v.status === "active" ? "maintenance" : "active",
                        })
                      }
                      className="rounded-xl border border-[#e5e0d3] px-2.5 py-1.5 font-semibold"
                    >
                      {v.status === "active" ? "Maintenance" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        runManage({ action: "delete_car", vehicleId: v.id }, "Car removed/retired.")
                      }
                      className="rounded-xl border border-rose-200 bg-rose-50 p-1.5 text-rose-700"
                      title="Delete / Retire"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {editCarId === v.id && (
                  <div className="mt-3 grid gap-2 rounded-xl bg-[#faf7ee] p-3 sm:grid-cols-4">
                    <label>
                      Daily ₹
                      <input
                        type="number"
                        value={editCarDaily}
                        onChange={(e) => setEditCarDaily(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2 py-1"
                      />
                    </label>
                    <label>
                      Hourly ₹
                      <input
                        type="number"
                        value={editCarHourly}
                        onChange={(e) => setEditCarHourly(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2 py-1"
                      />
                    </label>
                    <label>
                      Deposit ₹
                      <input
                        type="number"
                        value={editCarDeposit}
                        onChange={(e) => setEditCarDeposit(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#e5e0d3] bg-white px-2 py-1"
                      />
                    </label>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() =>
                          runManage(
                            {
                              action: "edit_car",
                              vehicleId: v.id,
                              carUpdates: {
                                baseDailyRate: Number(editCarDaily),
                                hourlyRate: Number(editCarHourly),
                                securityDeposit: Number(editCarDeposit),
                              },
                            },
                            "Vehicle rates updated."
                          )
                        }
                        className="w-full rounded-lg bg-[#147d73] py-1.5 font-semibold text-white"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 5: Live GPS Fleet Map + Route History */}
      {tab === "gps" && data && (
        <div className="mt-4 space-y-4">
          <LiveGpsMap
            title="All Fleet Units — Real-Time Telemetry"
            pins={data.vehicles.map((v) => {
              const activeTrip = data.bookings.find(
                (b) => b.vehicleId === v.id && b.status === "active"
              );
              return {
                id: v.id,
                label: `${v.makeModel}${activeTrip ? ` (${activeTrip.bookingCode})` : ""}`,
                plate: v.licensePlate,
                lat: activeTrip?.gpsLat ?? v.gpsLat,
                lng: activeTrip?.gpsLng ?? v.gpsLng,
                active: Boolean(activeTrip),
              };
            })}
          />

          {activeTrailBooking && (
            <div className="rounded-3xl border border-[#e5e0d3] bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#141414]">
                  <Navigation className="h-4 w-4 text-[#147d73]" />
                  Inspect Trip GPS Route Breadcrumbs
                </span>
                <select
                  value={activeTrailBooking.id}
                  onChange={(e) => setSelectedTrailId(e.target.value)}
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-1.5 font-mono"
                >
                  {trailBookings.map((b) => (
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

      {/* TAB 6: Pricing, Settlements, GST & Refunds */}
      {tab === "settlements" && data && (
        <div className="mt-4 space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-[#e5e0d3] bg-white p-5 lg:col-span-4">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-[#147d73]" />
                <h2 className="text-base font-semibold text-[#141414]">
                  Global Charges &amp; Policies
                </h2>
              </div>
              <div className="mt-4 space-y-3 text-xs">
                <label className="block font-semibold text-stone-700">
                  Global Commission %
                  <input
                    type="number"
                    value={setComm}
                    onChange={(e) => setSetComm(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                  />
                </label>
                <label className="block font-semibold text-stone-700">
                  Extra KM Rate (₹)
                  <input
                    type="number"
                    value={setExtraKm}
                    onChange={(e) => setSetExtraKm(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                  />
                </label>
                <label className="block font-semibold text-stone-700">
                  Late Fee / Hour (₹)
                  <input
                    type="number"
                    value={setLateFee}
                    onChange={(e) => setSetLateFee(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                  />
                </label>
                <label className="block font-semibold text-stone-700">
                  Delivery / Pickup Fee (₹)
                  <input
                    type="number"
                    value={setDelivFee}
                    onChange={(e) => setSetDelivFee(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                  />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block font-semibold text-stone-700">
                    Fuel Diff ₹/%
                    <input
                      type="number"
                      value={setFuelRate}
                      onChange={(e) => setSetFuelRate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                    />
                  </label>
                  <label className="block font-semibold text-stone-700">
                    Min Damage ₹
                    <input
                      type="number"
                      value={setDmgMin}
                      onChange={(e) => setSetDmgMin(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                    />
                  </label>
                </div>
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2.5 font-semibold text-stone-700">
                  <span>Allow COD Deposit Mode</span>
                  <input
                    type="checkbox"
                    checked={setCodEnabled}
                    onChange={(e) => setSetCodEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#147d73]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    runManage(
                      {
                        action: "update_settings",
                        settings: {
                          globalCommissionPercent: Number(setComm),
                          defaultExtraKmRate: Number(setExtraKm),
                          defaultLateFeePerHour: Number(setLateFee),
                          defaultDeliveryFee: Number(setDelivFee),
                          fuelDiffRatePerPercent: Number(setFuelRate),
                          damagePenaltyMin: Number(setDmgMin),
                          codEnabled: setCodEnabled,
                        },
                      },
                      "Platform pricing & COD policy saved."
                    )
                  }
                  className="w-full rounded-xl bg-[#147d73] py-2.5 font-semibold text-white"
                >
                  Save Global Rules
                </button>
              </div>
            </div>

            <div className="space-y-6 lg:col-span-8">
              {/* Vendor Settlements */}
              <div className="rounded-3xl border border-[#e5e0d3] bg-white p-5">
                <h2 className="text-base font-semibold text-[#141414]">
                  Vendor Settlement Payout Queue
                </h2>
                <div className="mt-4 space-y-2.5 text-xs">
                  {data.bookings
                    .filter((b) => b.status === "completed")
                    .map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#faf7ee] p-3.5"
                      >
                        <div>
                          <div className="font-mono font-bold text-[#141414]">
                            {b.bookingCode} • {b.vendor.businessName}
                          </div>
                          <div className="text-stone-500">
                            Admin: {formatInr(b.adminCommissionAmount)} • Payable:{" "}
                            <strong className="text-[#147d73]">
                              {formatInr(b.vendorPayableAmount)}
                            </strong>
                          </div>
                        </div>
                        {b.settlementStatus === "settled" ? (
                          <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-[#147d73]">
                            Settled ✓
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              runManage(
                                { action: "settle_vendor_booking", bookingId: b.id },
                                `Payout released for ${b.bookingCode}.`
                              )
                            }
                            className="rounded-xl bg-[#147d73] px-3.5 py-1.5 font-semibold text-white"
                          >
                            Release Settlement
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              </div>

              {/* GST & Refund Summary */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-3xl border border-[#e5e0d3] bg-white p-5 text-xs">
                  <h3 className="text-sm font-semibold text-[#141414]">GST &amp; Tax Summary (5%)</h3>
                  <div className="mt-3 space-y-1.5 text-stone-600">
                    <div className="flex justify-between">
                      <span>Taxable Base Fare</span>
                      <span className="font-mono font-semibold text-[#141414]">
                        {formatInr(confirmedRevenue - totalGstCollected)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>GST Collected (5%)</span>
                      <span className="font-mono font-bold text-[#147d73]">
                        {formatInr(totalGstCollected)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-[#e5e0d3] bg-white p-5 text-xs">
                  <h3 className="text-sm font-semibold text-[#141414]">Refunds Log</h3>
                  <div className="mt-3 space-y-1.5">
                    {data.bookings.filter((b) => b.paymentStatus === "refunded").length === 0 ? (
                      <p className="text-stone-500">No refunded cancellations.</p>
                    ) : (
                      data.bookings
                        .filter((b) => b.paymentStatus === "refunded")
                        .map((rb) => (
                          <div key={rb.id} className="flex justify-between">
                            <span className="font-mono font-semibold">{rb.bookingCode}</span>
                            <span className="font-mono text-rose-700">
                              {formatInr(rb.rentalAmount)} refunded
                            </span>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: Master Data & Reports */}
      {tab === "master" && data && (
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#e5e0d3] bg-white p-5">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#147d73]" />
              <h2 className="text-base font-semibold text-[#141414]">Master Data</h2>
            </div>
            <div className="mt-4 flex gap-2 text-xs">
              <select
                value={masterKind}
                onChange={(e) =>
                  setMasterKind(
                    e.target.value as "city" | "brand" | "model" | "category" | "fuel"
                  )
                }
                className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
              >
                <option value="city">City</option>
                <option value="brand">Brand</option>
                <option value="model">Model</option>
                <option value="category">Category</option>
                <option value="fuel">Fuel Type</option>
              </select>
              <input
                type="text"
                value={masterVal}
                onChange={(e) => setMasterVal(e.target.value)}
                placeholder="New value..."
                className="flex-1 rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
              />
              <button
                type="button"
                onClick={() => {
                  if (!masterVal.trim()) return;
                  runManage(
                    { action: "add_master", masterKind, masterValue: masterVal },
                    "Added to master data."
                  );
                  setMasterVal("");
                }}
                className="rounded-xl bg-[#147d73] px-4 py-2 font-semibold text-white"
              >
                Add
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              {(
                [
                  { kind: "city", label: "Cities", items: data.masterData.cities },
                  { kind: "brand", label: "Brands", items: data.masterData.brands },
                  { kind: "model", label: "Models", items: data.masterData.models },
                  { kind: "category", label: "Categories", items: data.masterData.categories },
                  { kind: "fuel", label: "Fuel Types", items: data.masterData.fuelTypes },
                ] as const
              ).map((grp) => (
                <div key={grp.kind}>
                  <div className="font-semibold text-stone-500">{grp.label}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {grp.items.map((val) => (
                      <span
                        key={val}
                        className="inline-flex items-center gap-1 rounded-full bg-[#faf7ee] px-2.5 py-1 font-medium"
                      >
                        {val}
                        <button
                          type="button"
                          onClick={() =>
                            runManage(
                              { action: "remove_master", masterKind: grp.kind, masterValue: val },
                              `Removed ${val}.`
                            )
                          }
                          className="text-stone-400 hover:text-rose-700"
                          title={`Delete ${val}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#e5e0d3] bg-white p-5">
            <h2 className="text-base font-semibold text-[#141414]">
              Revenue, GST &amp; Settlement Exports
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Download bookings, extra charges, GST 5% tax ledgers, and vendor settlement sheets.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => downloadCsvReport("bookings")}
                className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-4 py-2.5 text-xs font-semibold text-white"
              >
                <Download className="h-4 w-4" />
                Bookings &amp; Settlements CSV
              </button>
              <button
                type="button"
                onClick={() => downloadCsvReport("gst")}
                className="inline-flex items-center gap-2 rounded-xl border border-[#147d73] bg-[#147d73]/8 px-4 py-2.5 text-xs font-semibold text-[#147d73]"
              >
                <Download className="h-4 w-4" />
                GST &amp; Tax Report CSV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: Walk-in & Maintenance Block */}
      {tab === "manual" && data && (
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreateManualBooking}
            className="rounded-3xl border border-[#e5e0d3] bg-white p-5"
          >
            <div className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-[#147d73]" />
              <h2 className="text-base font-semibold text-[#141414]">
                Log Walk-in / WhatsApp Booking
              </h2>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <select
                value={manVehicleId}
                onChange={(e) => setManVehicleId(e.target.value)}
                className="w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2.5"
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
                  value={manPickup}
                  onChange={(e) => setManPickup(e.target.value)}
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                  required
                />
                <input
                  type="datetime-local"
                  value={manReturn}
                  onChange={(e) => setManReturn(e.target.value)}
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                  required
                />
              </div>
              <input
                type="text"
                value={manName}
                onChange={(e) => setManName(e.target.value)}
                placeholder="Customer Name"
                className="w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                required
              />
              <input
                type="tel"
                value={manPhone}
                onChange={(e) => setManPhone(e.target.value)}
                placeholder="Mobile Number"
                className="w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                required
              />
              <input
                type="text"
                value={manDl}
                onChange={(e) => setManDl(e.target.value)}
                placeholder="DL Number"
                className="w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2 font-mono"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#147d73] px-4 py-2.5 font-semibold text-white"
              >
                Confirm &amp; Block Calendar
              </button>
            </div>
          </form>

          <div className="rounded-3xl border border-[#e5e0d3] bg-white p-5">
            <form onSubmit={handleCreateBlock} className="space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-[#147d73]" />
                <h2 className="text-base font-semibold text-[#141414]">Maintenance Blocker</h2>
              </div>
              <select
                value={blkVehicleId}
                onChange={(e) => setBlkVehicleId(e.target.value)}
                className="w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2.5"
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
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                  required
                />
                <input
                  type="datetime-local"
                  value={blkEnd}
                  onChange={(e) => setBlkEnd(e.target.value)}
                  className="rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
                  required
                />
              </div>
              <select
                value={blkReason}
                onChange={(e) =>
                  setBlkReason(e.target.value as "maintenance" | "cleaning" | "owner_use")
                }
                className="w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
              >
                <option value="maintenance">Scheduled Servicing</option>
                <option value="cleaning">Deep Detailing</option>
                <option value="owner_use">Owner Personal Use</option>
              </select>
              <input
                type="text"
                value={blkNotes}
                onChange={(e) => setBlkNotes(e.target.value)}
                placeholder="Notes"
                className="w-full rounded-xl border border-[#e5e0d3] bg-[#faf7ee] px-3 py-2"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#141414] px-4 py-2 font-semibold text-white"
              >
                Add Block
              </button>
            </form>

            <div className="mt-4 space-y-2 border-t border-[#e5e0d3] pt-3 text-xs">
              {data.blockedSlots.map((blk) => {
                const veh = data.vehicles.find((v) => v.id === blk.vehicleId);
                return (
                  <div
                    key={blk.id}
                    className="flex items-center justify-between rounded-xl bg-[#faf7ee] p-2.5"
                  >
                    <span>
                      <strong>{veh?.makeModel}</strong> ({blk.reason})
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteBlock(blk.id)}
                      className="font-semibold text-rose-700"
                    >
                      Unblock
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
