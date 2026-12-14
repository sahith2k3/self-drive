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
  Lock,
  LogOut,
  Navigation,
  PlusCircle,
  RefreshCw,
  Settings,
  ShieldAlert,
  Store,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { formatInr } from "@/lib/brand";
import type {
  BlockedSlot,
  BookingWithDetails,
  Customer,
  MasterData,
  PlatformSettings,
  Vehicle,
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

  // End trip verification
  const [endVerifyId, setEndVerifyId] = useState<string | null>(null);
  const [endOdo, setEndOdo] = useState("");
  const [damageCharge, setDamageCharge] = useState("0");

  // Inspection
  const [inspectBookingId, setInspectBookingId] = useState<string | null>(null);
  const [inspStage, setInspStage] = useState<"pickup" | "return">("pickup");
  const [inspOdo, setInspOdo] = useState("");
  const [inspFuel, setInspFuel] = useState("100");
  const [inspNotes, setInspNotes] = useState("");

  // Global Pricing Settings
  const [setComm, setSetComm] = useState("15");
  const [setExtraKm, setSetExtraKm] = useState("12");
  const [setLateFee, setSetLateFee] = useState("250");
  const [setDelivFee, setSetDelivFee] = useState("499");

  // Master Data Add
  const [masterKind, setMasterKind] = useState<"city" | "brand" | "category" | "fuel">("city");
  const [masterVal, setMasterVal] = useState("");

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
      if (json.settings) {
        setSetComm(String(json.settings.globalCommissionPercent));
        setSetExtraKm(String(json.settings.defaultExtraKmRate));
        setSetLateFee(String(json.settings.defaultLateFeePerHour));
        setSetDelivFee(String(json.settings.defaultDeliveryFee));
      }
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
          if (json.settings) {
            setSetComm(String(json.settings.globalCommissionPercent));
            setSetExtraKm(String(json.settings.defaultExtraKmRate));
            setSetLateFee(String(json.settings.defaultLateFeePerHour));
            setSetDelivFee(String(json.settings.defaultDeliveryFee));
          }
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
    updates: { status?: VehicleStatus; baseDailyRate?: number; weekendDailyRate?: number }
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

  function downloadCsvReport() {
    if (!data) return;
    const rows = [
      ["Code", "Car", "Vendor", "Customer", "Status", "Rental", "ExtraKM", "LateFee", "AdminComm", "VendorPayable", "Settlement"].join(","),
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
          b.adminCommissionAmount,
          b.vendorPayableAmount,
          b.settlementStatus,
        ].join(",")
      ),
    ].join("\n");

    const blob = new Blob([rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `own-cars-report-${new Date().toISOString().slice(0, 10)}.csv`;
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
        <div className="rounded-3xl border border-[#e7e5e0] bg-white p-6 shadow-xs sm:p-8">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0f4c3a]/10 text-[#0f4c3a]">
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
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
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
                className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2.5 text-sm outline-none focus:border-[#0f4c3a]"
                required
              />
            </div>

            {authError && <p className="text-xs font-medium text-rose-600">{authError}</p>}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#0f4c3a] py-3 text-sm font-semibold text-white hover:bg-[#0a382b]"
            >
              Sign In as Super Admin
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between gap-2 rounded-xl bg-[#faf9f6] p-3 text-xs text-stone-600">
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
              className="rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f4c3a]"
            >
              Auto-fill
            </button>
          </div>
        </div>
      </div>
    );
  }

  const confirmedRevenue =
    data?.bookings
      .filter((b) => b.status === "confirmed" || b.status === "active" || b.status === "completed")
      .reduce((acc, b) => acc + b.rentalAmount + b.extraKmCharge + b.lateFeeCharge + b.damageCharge, 0) ?? 0;

  const adminCommTotal =
    data?.bookings
      .filter((b) => b.status === "confirmed" || b.status === "active" || b.status === "completed")
      .reduce((acc, b) => acc + b.adminCommissionAmount, 0) ?? 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#141414] sm:text-3xl">
            Super Admin Portal
          </h1>
          <p className="mt-0.5 text-xs text-stone-600 sm:mt-1 sm:text-sm">
            Fleet approvals, User &amp; Vendor KYC, Commissions, GPS &amp; Master Data.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchOverview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e7e5e0] bg-white px-3 py-2 text-xs font-semibold text-stone-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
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

      {/* KPIs */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5">
          <div className="text-[11px] text-stone-500">Active Cars</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414]">
            {data?.vehicles.filter((v) => v.status === "active" && v.approvalStatus === "approved").length ?? 0}/
            {data?.vehicles.length ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5">
          <div className="text-[11px] text-stone-500">Bookings</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414]">
            {data?.bookings.length ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5">
          <div className="text-[11px] text-stone-500">Users</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414]">
            {data?.customers.length ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5">
          <div className="text-[11px] text-stone-500">Vendors</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414]">
            {data?.vendors.length ?? 0}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e7e5e0] bg-white p-3.5">
          <div className="text-[11px] text-stone-500">Gross Revenue</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#141414]">
            {formatInr(confirmedRevenue)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5">
          <div className="text-[11px] text-[#0f4c3a]">Admin Commission</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#0f4c3a]">
            {formatInr(adminCommTotal)}
          </div>
        </div>
      </div>

      {/* Collapsible Master Timeline */}
      {data && (
        <div className="mt-5 rounded-3xl border border-[#e7e5e0] bg-white p-4 sm:mt-7 sm:p-5">
          <button
            type="button"
            onClick={() => setMobileGanttOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 md:hidden"
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-[#141414]">
              <CalendarRange className="h-4 w-4 text-[#0f4c3a]" />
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
                <CalendarRange className="h-4 w-4 text-[#0f4c3a]" />
                <h2 className="text-base font-semibold text-[#141414]">
                  Master Fleet Availability (14 Days)
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-stone-600">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Pending
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#0f4c3a]" /> Confirmed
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
                  <tr className="border-y border-[#e7e5e0] bg-[#faf9f6]">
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
                <tbody className="divide-y divide-[#e7e5e0]">
                  {data.vehicles.map((veh) => (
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
                                : "bg-[#0f4c3a] text-white font-bold";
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
            { id: "fleet", label: `Cars & Approvals (${data?.vehicles.length ?? 0})` },
            { id: "gps", label: "GPS Map" },
            { id: "settlements", label: "Pricing & Settlements" },
            { id: "master", label: "Master Data & Reports" },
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
                : "border border-[#e7e5e0] bg-white text-stone-600"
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
            <div key={b.id} className="rounded-3xl border border-[#e7e5e0] bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-[#141414]">
                      {b.bookingCode}
                    </span>
                    <span className="rounded-full bg-[#faf9f6] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-stone-700">
                      {b.status.replace("_", " ")}
                    </span>
                    <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-medium text-stone-600">
                      {b.vendor.businessName}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[#141414]">
                    {b.vehicle.makeModel} ({b.vehicle.licensePlate})
                  </div>
                  <div className="text-xs text-stone-500">
                    {b.customer.fullName} • {b.customer.phone} • DL: {b.customer.licenseNumber}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-base font-bold text-[#141414]">
                    {formatInr(b.rentalAmount + b.extraKmCharge + b.lateFeeCharge + b.damageCharge)}
                  </div>
                  <div className="text-[11px] text-stone-500">
                    Comm: {formatInr(b.adminCommissionAmount)} ({b.commissionPercent}%)
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {b.status === "pending_approval" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleBookingAction(b.id, "approve")}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#0f4c3a] px-3.5 py-2 text-xs font-semibold text-white"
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
                  <button
                    type="button"
                    onClick={() =>
                      runManage(
                        { action: "approve_trip_start", bookingId: b.id },
                        "Trip started & GPS activated."
                      )
                    }
                    className="rounded-xl bg-[#0f4c3a] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0a382b]"
                  >
                    Approve Trip Start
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

                {(b.status === "confirmed" || b.status === "active") && (
                  <button
                    type="button"
                    onClick={() => {
                      setInspectBookingId(inspectBookingId === b.id ? null : b.id);
                      setInspStage(b.status === "confirmed" ? "pickup" : "return");
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#e7e5e0] px-3 py-2 text-xs font-semibold"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5 text-[#0f4c3a]" /> Inspection
                  </button>
                )}

                <Link
                  href={`/trips/${b.bookingCode}`}
                  className="rounded-xl border border-[#e7e5e0] px-3 py-2 text-xs font-semibold text-stone-700"
                >
                  Trip Pass / Invoice
                </Link>
              </div>

              {endVerifyId === b.id && (
                <div className="mt-3 grid gap-3 rounded-2xl border border-[#e7e5e0] bg-[#faf9f6] p-4 text-xs sm:grid-cols-3">
                  <div>
                    <label className="font-semibold">End Odometer (Start: {b.startOdometerKm})</label>
                    <input
                      type="number"
                      value={endOdo}
                      onChange={(e) => setEndOdo(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                    />
                  </div>
                  <div>
                    <label className="font-semibold">Damage Charge (₹)</label>
                    <input
                      type="number"
                      value={damageCharge}
                      onChange={(e) => setDamageCharge(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                    />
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
                            damageCharge: Number(damageCharge),
                          },
                          "Trip completed & extra KM/late fees auto-calculated!"
                        )
                      }
                      className="w-full rounded-xl bg-[#0f4c3a] px-4 py-2 font-semibold text-white"
                    >
                      Complete &amp; Calculate
                    </button>
                  </div>
                </div>
              )}

              {inspectBookingId === b.id && (
                <form
                  onSubmit={handleSaveInspection}
                  className="mt-3 grid gap-3 rounded-2xl border border-[#0f4c3a]/30 bg-[#0f4c3a]/5 p-4 text-xs sm:grid-cols-4"
                >
                  <select
                    value={inspStage}
                    onChange={(e) => setInspStage(e.target.value as "pickup" | "return")}
                    className="rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                  >
                    <option value="pickup">Pickup</option>
                    <option value="return">Return</option>
                  </select>
                  <input
                    type="number"
                    value={inspOdo}
                    onChange={(e) => setInspOdo(e.target.value)}
                    placeholder="Odometer km"
                    className="rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                    required
                  />
                  <input
                    type="number"
                    value={inspFuel}
                    onChange={(e) => setInspFuel(e.target.value)}
                    placeholder="Fuel %"
                    className="rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-2"
                    required
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#0f4c3a] px-4 py-2 font-semibold text-white"
                  >
                    Save Log
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: User Management */}
      {tab === "users" && data && (
        <div className="mt-4 space-y-3">
          {data.customers.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7e5e0] bg-white p-4 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#0f4c3a]" />
                  <span className="text-sm font-semibold text-[#141414]">{u.fullName}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      u.kycStatus === "verified"
                        ? "bg-emerald-100 text-[#0f4c3a]"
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
                <div className="mt-1 text-stone-600">
                  {u.phone} • {u.email} • DL: <span className="font-mono">{u.licenseNumber || "N/A"}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {u.kycStatus !== "verified" && (
                  <button
                    type="button"
                    onClick={() =>
                      runManage(
                        { action: "verify_user", customerId: u.id, kycStatus: "verified" },
                        `${u.fullName} KYC verified.`
                      )
                    }
                    className="rounded-xl bg-[#0f4c3a] px-3 py-1.5 font-semibold text-white"
                  >
                    Verify Docs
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
                  {u.isBlocked ? "Unblock" : "Block User"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: Vendor Management */}
      {tab === "vendors" && data && (
        <div className="mt-4 space-y-3">
          {data.vendors.map((vn) => (
            <div
              key={vn.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e7e5e0] bg-white p-4 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Store className="h-4 w-4 text-[#0f4c3a]" />
                  <span className="text-sm font-semibold text-[#141414]">{vn.businessName}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      vn.kycStatus === "verified"
                        ? "bg-emerald-100 text-[#0f4c3a]"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {vn.kycStatus}
                  </span>
                </div>
                <div className="mt-1 text-stone-600">
                  {vn.ownerName} ({vn.city}) • {vn.phone} • Bank: {vn.bankAccountNumber} (
                  {vn.bankIfsc})
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-2.5 py-1">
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

                {vn.kycStatus !== "verified" && (
                  <button
                    type="button"
                    onClick={() =>
                      runManage(
                        { action: "approve_vendor", vendorId: vn.id, kycStatus: "verified" },
                        `${vn.businessName} approved!`
                      )
                    }
                    className="rounded-xl bg-[#0f4c3a] px-3 py-1.5 font-semibold text-white"
                  >
                    Approve Vendor
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: Cars & Approvals */}
      {tab === "fleet" && data && (
        <div className="mt-4 space-y-3">
          {data.vehicles.map((v) => (
            <div
              key={v.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7e5e0] bg-white p-4 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#141414]">{v.makeModel}</span>
                  <span className="font-mono text-stone-500">{v.licensePlate}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      v.approvalStatus === "approved"
                        ? "bg-emerald-100 text-[#0f4c3a]"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {v.approvalStatus}
                  </span>
                </div>
                <div className="mt-1 text-stone-500">
                  Vendor: {v.vendorName} • {formatInr(v.hourlyRate)}/h •{" "}
                  {formatInr(v.baseDailyRate)}/d • RC/Ins/PUC attached
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {v.approvalStatus !== "approved" && (
                  <button
                    type="button"
                    onClick={() =>
                      runManage(
                        { action: "approve_car", vehicleId: v.id, approvalStatus: "approved" },
                        `${v.makeModel} approved & live!`
                      )
                    }
                    className="rounded-xl bg-[#0f4c3a] px-3 py-1.5 font-semibold text-white"
                  >
                    Approve Car Live
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateVehicle(v.id, {
                      status: v.status === "active" ? "maintenance" : "active",
                    })
                  }
                  className={`rounded-xl px-3 py-1.5 font-semibold ${
                    v.status === "active"
                      ? "bg-emerald-100 text-[#0f4c3a]"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {v.status === "active" ? "Active (Pause)" : "Maintenance (Activate)"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 5: Live GPS Fleet */}
      {tab === "gps" && data && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.vehicles.map((v) => {
            const activeTrip = data.bookings.find(
              (b) => b.vehicleId === v.id && b.status === "active"
            );
            return (
              <div key={v.id} className="rounded-2xl border border-[#e7e5e0] bg-white p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#141414]">{v.makeModel}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      activeTrip
                        ? "bg-[#0f4c3a]/12 text-[#0f4c3a]"
                        : "bg-stone-100 text-stone-600"
                    }`}
                  >
                    <Navigation className="h-2.5 w-2.5" />
                    {activeTrip ? `Trip ${activeTrip.bookingCode}` : "Parked"}
                  </span>
                </div>
                <div className="mt-1 font-mono text-stone-500">
                  {v.licensePlate} • {v.city}
                </div>
                <div className="mt-2.5 rounded-xl bg-[#faf9f6] p-2.5 font-mono text-[11px]">
                  GPS: {(activeTrip?.gpsLat ?? v.gpsLat).toFixed(4)},{" "}
                  {(activeTrip?.gpsLng ?? v.gpsLng).toFixed(4)}
                  <div>Odo: {v.odometerKm} km</div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 6: Pricing, Commissions & Vendor Settlements */}
      {tab === "settlements" && data && (
        <div className="mt-4 grid gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5 lg:col-span-4">
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-[#0f4c3a]" />
              <h2 className="text-base font-semibold text-[#141414]">
                Global Charges &amp; Commission
              </h2>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-semibold text-stone-700">Global Commission %</label>
                <input
                  type="number"
                  value={setComm}
                  onChange={(e) => setSetComm(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-stone-700">Default Extra KM Rate (₹)</label>
                <input
                  type="number"
                  value={setExtraKm}
                  onChange={(e) => setSetExtraKm(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-stone-700">Late Fee / Hour (₹)</label>
                <input
                  type="number"
                  value={setLateFee}
                  onChange={(e) => setSetLateFee(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold text-stone-700">Delivery / Pickup Fee (₹)</label>
                <input
                  type="number"
                  value={setDelivFee}
                  onChange={(e) => setSetDelivFee(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                />
              </div>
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
                      },
                    },
                    "Platform pricing & commission rules saved."
                  )
                }
                className="w-full rounded-xl bg-[#0f4c3a] py-2.5 font-semibold text-white"
              >
                Save Global Rules
              </button>
            </div>
          </div>

          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5 lg:col-span-8">
            <h2 className="text-base font-semibold text-[#141414]">
              Vendor Settlement Payout Queue
            </h2>
            <div className="mt-4 space-y-2.5 text-xs">
              {data.bookings
                .filter((b) => b.status === "completed")
                .map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#faf9f6] p-3.5"
                  >
                    <div>
                      <div className="font-mono font-bold text-[#141414]">
                        {b.bookingCode} • {b.vendor.businessName}
                      </div>
                      <div className="text-stone-500">
                        Admin: {formatInr(b.adminCommissionAmount)} • Payable:{" "}
                        <strong className="text-[#0f4c3a]">
                          {formatInr(b.vendorPayableAmount)}
                        </strong>
                      </div>
                    </div>
                    {b.settlementStatus === "settled" ? (
                      <span className="rounded-full bg-emerald-100 px-3 py-1 font-semibold text-[#0f4c3a]">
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
                        className="rounded-xl bg-[#0f4c3a] px-3.5 py-1.5 font-semibold text-white"
                      >
                        Release Settlement
                      </button>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: Master Data & Reports */}
      {tab === "master" && data && (
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#0f4c3a]" />
              <h2 className="text-base font-semibold text-[#141414]">Master Data</h2>
            </div>
            <div className="mt-4 flex gap-2 text-xs">
              <select
                value={masterKind}
                onChange={(e) =>
                  setMasterKind(e.target.value as "city" | "brand" | "category" | "fuel")
                }
                className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
              >
                <option value="city">City</option>
                <option value="brand">Brand</option>
                <option value="category">Category</option>
                <option value="fuel">Fuel Type</option>
              </select>
              <input
                type="text"
                value={masterVal}
                onChange={(e) => setMasterVal(e.target.value)}
                placeholder="New value..."
                className="flex-1 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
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
                className="rounded-xl bg-[#0f4c3a] px-4 py-2 font-semibold text-white"
              >
                Add
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <div className="font-semibold text-stone-500">Cities</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {data.masterData.cities.map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center gap-1 rounded-full bg-[#faf9f6] px-2.5 py-1 font-medium"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <div className="font-semibold text-stone-500">Brands</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {data.masterData.brands.map((b) => (
                    <span
                      key={b}
                      className="rounded-full bg-[#faf9f6] px-2.5 py-1 font-medium"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5">
            <h2 className="text-base font-semibold text-[#141414]">
              Revenue, GST &amp; Settlement Reports
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Export full bookings, GST, admin commissions, and vendor payables as CSV.
            </p>
            <button
              type="button"
              onClick={downloadCsvReport}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#141414] px-4 py-2.5 text-xs font-semibold text-white"
            >
              <Download className="h-4 w-4" />
              Export CSV Report
            </button>
          </div>
        </div>
      )}

      {/* TAB 8: Walk-in & Maintenance Block */}
      {tab === "manual" && data && (
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreateManualBooking}
            className="rounded-3xl border border-[#e7e5e0] bg-white p-5"
          >
            <div className="flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-[#0f4c3a]" />
              <h2 className="text-base font-semibold text-[#141414]">
                Log Walk-in / WhatsApp Booking
              </h2>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <select
                value={manVehicleId}
                onChange={(e) => setManVehicleId(e.target.value)}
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
                  value={manPickup}
                  onChange={(e) => setManPickup(e.target.value)}
                  className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                  required
                />
                <input
                  type="datetime-local"
                  value={manReturn}
                  onChange={(e) => setManReturn(e.target.value)}
                  className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                  required
                />
              </div>
              <input
                type="text"
                value={manName}
                onChange={(e) => setManName(e.target.value)}
                placeholder="Customer Name"
                className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                required
              />
              <input
                type="tel"
                value={manPhone}
                onChange={(e) => setManPhone(e.target.value)}
                placeholder="Mobile Number"
                className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                required
              />
              <input
                type="text"
                value={manDl}
                onChange={(e) => setManDl(e.target.value)}
                placeholder="DL Number"
                className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 font-mono"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#0f4c3a] px-4 py-2.5 font-semibold text-white"
              >
                Confirm &amp; Block Calendar
              </button>
            </div>
          </form>

          <div className="rounded-3xl border border-[#e7e5e0] bg-white p-5">
            <form onSubmit={handleCreateBlock} className="space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-[#0f4c3a]" />
                <h2 className="text-base font-semibold text-[#141414]">Maintenance Blocker</h2>
              </div>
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
                  required
                />
                <input
                  type="datetime-local"
                  value={blkEnd}
                  onChange={(e) => setBlkEnd(e.target.value)}
                  className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
                  required
                />
              </div>
              <select
                value={blkReason}
                onChange={(e) =>
                  setBlkReason(e.target.value as "maintenance" | "cleaning" | "owner_use")
                }
                className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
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
                className="w-full rounded-xl border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#141414] px-4 py-2 font-semibold text-white"
              >
                Add Block
              </button>
            </form>

            <div className="mt-4 space-y-2 border-t border-[#e7e5e0] pt-3 text-xs">
              {data.blockedSlots.map((blk) => {
                const veh = data.vehicles.find((v) => v.id === blk.vehicleId);
                return (
                  <div
                    key={blk.id}
                    className="flex items-center justify-between rounded-xl bg-[#faf9f6] p-2.5"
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
